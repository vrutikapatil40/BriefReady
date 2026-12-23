"""Offline contract tests. Fake Auth/Data API, real FastAPI routes and rule-based engine.
The mock does NOT establish that deployed Supabase RLS or email delivery works.
"""
import base64
import json
import os
from pathlib import Path
import sys
import time
import unittest
import uuid
from unittest.mock import patch
import httpx
from fastapi.testclient import TestClient

ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/"backend"))
os.environ["BRIEFREADY_AI"]="rules"
os.environ["BRIEFREADY_PUBLIC_DEMO"]="0"
import main, database, security
URL,KEY=security.config()
A=str(uuid.uuid4()); B=str(uuid.uuid4())

def token(uid, **overrides):
    def enc(x):return base64.urlsafe_b64encode(json.dumps(x).encode()).decode().rstrip("=")
    claims={"iss":URL+"/auth/v1","aud":"authenticated","sub":uid,"role":"authenticated","exp":time.time()+3600}
    claims.update(overrides)
    return enc({"alg":"test"})+"."+enc(claims)+".not-a-real-signature"

class Integration(unittest.TestCase):
    def setUp(self):
        self.rows={}
        self.tokens={token(A):A,token(B):B}
        self.a,self.b=list(self.tokens)
        self.unverified=token(str(uuid.uuid4()))
        self.tokens[self.unverified]=security.jwt_payload(self.unverified)["sub"]
        self.expired=token(A,exp=time.time()-5); self.tokens[self.expired]=A
        self.foreign=token(A,iss="https://example.supabase.co/auth/v1"); self.tokens[self.foreign]=A
        self.bad_audience=token(A,aud="wrong"); self.tokens[self.bad_audience]=A
        self.mock_auth=patch("security.request",side_effect=self.remote);self.mock_db=patch("database.request",side_effect=self.remote)
        self.mock_auth.start();self.mock_db.start()
        self.addCleanup(self.mock_auth.stop);self.addCleanup(self.mock_db.stop)
        self.client=TestClient(main.app)

    def remote(self,method,path,*,headers,params=None,body=None,**kwargs):
        assert headers["apikey"]==KEY, "Project operations must never use the server secret"
        tok=headers["Authorization"].removeprefix("Bearer ")
        if tok not in self.tokens:return httpx.Response(401)
        uid=self.tokens[tok]
        if path=="/auth/v1/user":
            return httpx.Response(200,json={"id":uid,"email_confirmed_at":None if tok==self.unverified else "2026-12-21T00:00:00Z"})
        assert path=="/rest/v1/briefready_projects"
        params=params or {}
        if method=="POST":
            assert set(body)=={"content"},"Do not send owner_id or id"
            row={"id":str(uuid.uuid4()),"created_at":"2026-12-21T00:00:00Z","revision":0,"content":body["content"]}
            self.rows[row["id"]]=(uid,json.loads(json.dumps(row)))
            return httpx.Response(201,json=[row])
        # Assert explicit ownership filter, and also simulate RLS.
        assert params["owner_id"]=="eq."+uid
        selected=[(k,r) for k,(owner,r) in self.rows.items() if owner==uid and
                  ("id" not in params or params["id"]=="eq."+k) and
                  ("revision" not in params or params["revision"]=="eq."+str(r["revision"]))]
        if method=="PATCH":
            for k,r in selected:r.update(json.loads(json.dumps(body)))
        if method=="DELETE":
            for k,r in selected:del self.rows[k]
        return httpx.Response(200,json=json.loads(json.dumps([r for _,r in selected])))

    def call(self,method,path,token_value=None,**kwargs):
        return self.client.request(method,"/api"+path,headers={"Authorization":"Bearer "+token_value} if token_value else {},**kwargs)

    def new(self,tok):
        r=self.call("POST","/projects",tok,json={"name":"College portal","category":"Web Design","brief":"Students must register for events. The portal must be fast."})
        self.assertEqual(r.status_code,201,r.text)
        return r.json()

    def test_auth_required_and_validated(self):
        for bad in [None,"garbage",self.expired,self.foreign,self.bad_audience]:
            self.assertEqual(self.call("GET","/projects",bad).status_code,401)
        self.assertEqual(self.call("GET","/projects",self.unverified).status_code,403)
        self.assertEqual(self.client.get("/api/health").status_code,200)
        self.assertEqual(self.client.get("/").status_code,200)
        self.assertEqual(self.client.get("/backend/.env").status_code,404)

    def test_user_isolation_full_workflow(self):
        row=self.new(self.a); pid=row["id"]; path="/projects/"+pid
        self.assertEqual(self.call("GET","/projects",self.a).json()[0]["id"],pid)
        self.assertEqual(self.call("GET","/projects",self.b).json(),[])
        for method,suffix,body in [("GET","",None),("PATCH","",{"revision":0,"name":"Unauthorized"}),
          ("DELETE","?revision=0",None),("POST","/analyze",{"revision":0}),
          ("POST","/clarify",{"revision":0,"answers":{"goal":"Unauthorized"}}),
          ("POST","/finalize",{"revision":0,"requirement_ids":["R1"]}),("GET","/export",None)]:
            self.assertEqual(self.call(method,path+suffix,self.b,**({"json":body} if body else {})).status_code,404,(method,suffix))
        r=self.call("POST",path+"/analyze",self.a,json={"revision":0})
        self.assertEqual(r.status_code,200,r.text); row=r.json()
        self.assertTrue(row["content"]["analysis"]["requirements"])
        self.assertEqual(row["content"]["stage"],2)
        q=row["content"]["analysis"]["gaps"][0]
        r=self.call("POST",path+"/clarify",self.a,json={"revision":1,"answers":{q["id"]:"Students and administrators use the portal."}})
        self.assertEqual(r.status_code,200,r.text);row=r.json()
        self.assertTrue(row["content"]["answers"])
        req=row["content"]["analysis"]["requirements"][0]["id"]
        r=self.call("POST",path+"/finalize",self.a,json={"revision":2,"requirement_ids":[req],"deadline":"2030-01-01","team_size":2,"hourly_rate":500})
        self.assertEqual(r.status_code,200,r.text);row=r.json()
        self.assertEqual(row["content"]["stage"],5)
        self.assertGreater(row["content"]["final"]["plan"]["cost"],0)
        self.assertIn("Approved requirements",self.call("GET",path+"/export",self.a).text)
        self.assertEqual(self.call("GET",path,self.a).json()["revision"],3)
        self.assertEqual(self.call("PATCH",path,self.a,json={"revision":1,"name":"Stale"}).status_code,409)
        self.assertEqual(self.new(self.b)["content"]["name"],"College portal")
        self.assertEqual(len(self.call("GET","/projects",self.b).json()),1)
        self.assertEqual(self.call("DELETE",path+"?revision=3",self.a).status_code,200)
        self.assertEqual(self.call("GET",path,self.a).status_code,404)

    def test_client_cannot_set_owner_or_forge_request_origin(self):
        r=self.call("POST","/projects",self.a,json={"name":"Bad","category":"Web","owner_id":B})
        self.assertEqual(r.status_code,422)
        r=self.client.post("/api/projects",headers={"Authorization":"Bearer "+self.a,"Origin":"https://unapproved.example"},json={"name":"Test","category":"Web"})
        self.assertEqual(r.status_code,403)
        r=self.client.options("/api/projects",headers={"Origin":"http://localhost:8443","Access-Control-Request-Method":"POST","Access-Control-Request-Headers":"authorization,content-type"})
        self.assertEqual(r.status_code,200)
        self.assertEqual(r.headers["access-control-allow-origin"],"http://localhost:8443")

    def test_extract_and_edit(self):
        r=self.call("POST","/extract?filename=brief.txt",self.a,content=b"Students need registration.")
        self.assertEqual(r.status_code,200,r.text)
        self.assertEqual(r.json()["text"],"Students need registration.")
        self.assertEqual(self.call("POST","/extract?filename=brief.txt",None,content=b"Test").status_code,401)
        row=self.new(self.a);path="/projects/"+row["id"]
        r=self.call("PATCH",path,self.a,json={"revision":0,"requirements":"A user needs a dashboard."})
        self.assertEqual(r.status_code,200,r.text)
        self.assertEqual(r.json()["content"]["stage"],1)

if __name__=="__main__":unittest.main(verbosity=2)
