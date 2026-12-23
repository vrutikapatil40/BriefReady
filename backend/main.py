from datetime import date, datetime, time, timezone
from pathlib import Path
import io
from uuid import UUID
from typing import Annotated
from fastapi import FastAPI, HTTPException, Request, Depends, Query
from fastapi.responses import FileResponse, PlainTextResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field, ConfigDict
from engine import plan
from ai_engine import analyze, mode, MODEL
import database as db
from security import setup_security, require_user, Identity, PUBLIC, config

ROOT = Path(__file__).resolve().parent.parent
app = FastAPI(title="BriefReady API", version="2.0.0", docs_url=None if PUBLIC else "/docs",
              redoc_url=None if PUBLIC else "/redoc", openapi_url=None if PUBLIC else "/openapi.json")
setup_security(app)
Account = Annotated[Identity, Depends(require_user)]

class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")

class Create(Strict):
    name: str = Field(min_length=1,max_length=80)
    category: str = Field(min_length=1,max_length=80)
    brief: str = Field(default="",max_length=40000)
    due: int | None = Field(default=None,ge=0,le=4102444800000)

class Revision(Strict):
    revision: int = Field(ge=0)

class Edit(Revision):
    name: str | None = Field(default=None,min_length=1,max_length=80)
    requirements: str | None = Field(default=None,max_length=40000)
    tasks: list[bool] | None = Field(default=None,min_length=3,max_length=3)
    reviewed: list[int] | None = Field(default=None,max_length=200)
    plan_tasks: list[bool] | None = Field(default=None,max_length=200)

class Revise(Revision):
    answers: dict[str,str] = Field(default_factory=dict,max_length=6)

class Finalize(Revision):
    requirement_ids: list[str] = Field(min_length=1,max_length=500)
    suggestion_ids: list[str] = Field(default_factory=list,max_length=50)
    deadline: date | None = None
    team_size: int = Field(default=2,ge=1,le=20)
    hourly_rate: float = Field(default=500,ge=0,le=100000,allow_inf_nan=False)

def current(pid, revision, account):
    row = db.get(pid, account)
    if row["revision"] != revision:
        raise HTTPException(409,"Project changed elsewhere. Reload and retry.")
    return row["content"]

def meaningful(text):
    if not isinstance(text,str) or len(text.strip()) < 10:
        raise HTTPException(422,"Enter at least 10 characters of project requirements.")
    if len(text)>40000 or PUBLIC and len(text)>12000:
        raise HTTPException(422,"The brief exceeds the permitted length.")
    return text.strip()

def analysis_findings(result):
    findings=[]
    if not result.get("requirements"):
        findings.append({"kind":0,"text":"No actionable candidate requirements were identified. Add clearer project requirements before approval."})
    for kind,key in [(1,"ambiguities"),(2,"conflicts"),(3,"review_queue")]:
        for index,item in enumerate(result.get(key,[])):
            findings.append({"kind":kind,"text":item["text"]+" — "+item["reason"],"source":item.get("source"),"key":f"{key}:{index}"})
    for q in result.get("gaps",[]):
        findings.append({"kind":4,"text":q["question"],"questionId":q["id"]})
    return findings

def perform_analysis(content, account, answers):
    # Access and revision are checked BEFORE spending AI credits.
    text = meaningful(content.get("requirements") or content.get("brief") or "")
    if mode()=="adaption":
        db.reserve_ai_call(account.user_id)
    result=analyze(text,answers)
    content.update(analysis=result,findings=analysis_findings(result),answers=answers,
                   stage=3 if answers else 2,tasks=[True,False,False])
    for key in ("completedBrief","final","plan_tasks"):
        content.pop(key,None)
    return content

@app.get("/api/health")
def health():
    config()
    return {"status":"ok","analysis":mode(),"database":"supabase","database_check":"configuration only",
            "ai_model":MODEL if mode()=="adaption" else None,"workspace":"verified-user","public_demo":PUBLIC}

@app.get("/api/projects")
def listing(account:Account, offset: int=Query(0,ge=0), limit: int=Query(100,ge=1,le=100)):
    return db.list_projects(account,offset,limit)

@app.post("/api/projects",status_code=201)
def create(body:Create, account:Account):
    name=body.name.strip()
    if not name: raise HTTPException(422,"Enter a project name.")
    brief=body.brief.strip()
    return db.create({"name":name,"category":body.category.strip(),"brief":brief,"requirements":brief,
                      "due":body.due,"stage":1 if brief else 0,"icon":"folder","tone":"purple",
                      "findings":[],"tasks":[bool(brief),False,False],"answers":{}},account)

@app.get("/api/projects/{pid}")
def project(pid:UUID, account:Account):
    return db.get(pid,account)

@app.patch("/api/projects/{pid}")
def edit(pid:UUID, body:Edit, account:Account):
    content=current(pid,body.revision,account)
    if body.name is not None:
        if not body.name.strip(): raise HTTPException(422,"Enter a project name.")
        content["name"]=body.name.strip()
    if body.requirements is not None and body.requirements.strip()!=content.get("requirements",""):
        text=body.requirements.strip()
        content.update(requirements=text, stage=1 if text else 0, findings=[], answers={}, tasks=[bool(text),False,False])
        for key in ("analysis","completedBrief","final","plan_tasks"): content.pop(key,None)
    if body.tasks is not None: content["tasks"]=body.tasks
    if body.reviewed is not None:
        findings=content.get("findings",[])
        if any(i<0 or i>=len(findings) or findings[i].get("kind")==4 for i in body.reviewed):
            raise HTTPException(422,"Invalid finding selection.")
        for i,f in enumerate(findings):
            if f.get("kind")!=4: f["resolved"]=i in body.reviewed
        if content.get("analysis") and not content.get("final"):
            content["stage"]=4 if all(f.get("resolved") for f in findings) else 3
    if body.plan_tasks is not None:
        tasks=(content.get("final") or {}).get("plan",{}).get("tasks",[])
        if len(body.plan_tasks)!=len(tasks): raise HTTPException(422,"Task list changed.")
        content["plan_tasks"]=body.plan_tasks
    return db.save(pid,content,body.revision,account)

@app.delete("/api/projects/{pid}",status_code=200)
def delete(pid:UUID,account:Account,revision:int=Query(ge=0)):
    db.delete(pid,revision,account)
    return {"deleted":True}

@app.post("/api/projects/{pid}/analyze")
def run_analysis(pid:UUID,body:Revision,account:Account):
    content=current(pid,body.revision,account)
    return db.save(pid,perform_analysis(content,account,content.get("answers",{})),body.revision,account)

@app.post("/api/projects/{pid}/clarify")
def clarify(pid:UUID,body:Revise,account:Account):
    content=current(pid,body.revision,account)
    if not content.get("analysis"): raise HTTPException(409,"Run analysis first.")
    allowed={"audience","goal","scope","data","acceptance","security"}
    offered={q["id"] for q in content["analysis"].get("gaps",[])}
    answers=content.get("answers",{}).copy()
    for key,value in body.answers.items():
        if key not in allowed or key not in offered or not value.strip() or len(value)>2000:
            raise HTTPException(422,"Enter valid clarification answers (up to 2,000 characters each).")
        answers[key]=value.strip()
    if not body.answers: raise HTTPException(422,"Enter at least one clarification answer.")
    return db.save(pid,perform_analysis(content,account,answers),body.revision,account)

def brief_text(content):
    final=content["final"]; pl=final["plan"]
    lines=[f"# {content['name']} — Project brief","## Original brief",content.get("brief") or content.get("requirements",""),
           "## Requirements submitted for analysis",content.get("requirements",""),"## Clarifications"]
    lines += [f"- {key}: {value}" for key,value in content.get("answers",{}).items()]
    lines += ["## Approved requirements"]+[f"- {r['id']} [{r['type']}] {r['title']} — evidence: {r['evidence']}" for r in final["requirements"]]
    lines += ["## Approved improvements"]+[f"- {s['title']}: {s['reason']}" for s in final["suggestions"]]
    lines += ["## Schedule"]+[f"- {t['name']}: {t['start']} to {t['end']} ({t['hours']}h)" for t in pl["tasks"]]
    lines += [f"Total estimated effort: {pl['hours']}h",f"Illustrative cost: INR {pl['cost']:,.2f}",
              f"Deadline risk: {'Yes' if pl['risk'] else 'Not flagged'}",pl["assumptions"],"## Open questions"]
    lines += [f"- {q['question']}" for q in final["open_questions"]]
    lines += ["## Review warnings"]+[f"- {r['text']}: {r['reason']}" for r in final["review_items"]]
    return "\n\n".join(lines)

@app.post("/api/projects/{pid}/finalize")
def finalize(pid:UUID,body:Finalize,account:Account):
    content=current(pid,body.revision,account)
    analysis=content.get("analysis")
    if not analysis: raise HTTPException(409,"Run analysis and review the candidates first.")
    try:
        reqs=[r for r in analysis["requirements"] if r["id"] in body.requirement_ids]
        suggestions=[s for s in analysis["suggestions"] if s["id"] in body.suggestion_ids]
        if not reqs or set(body.requirement_ids)!={r["id"] for r in reqs} or set(body.suggestion_ids)!={s["id"] for s in suggestions}:
            raise HTTPException(422,"Select at least one valid requirement and only offered suggestions.")
        approved=[dict(r,status="Approved") for r in reqs]
        deadline=body.deadline.isoformat() if body.deadline else None
        schedule=plan(approved,suggestions,deadline,body.team_size,body.hourly_rate)
        content["final"]={"requirements":approved,"suggestions":suggestions,"plan":schedule,
                          "open_questions":analysis["gaps"],"review_items":analysis["conflicts"]+analysis["ambiguities"]+analysis["review_queue"]}
        content["completedBrief"]=brief_text(content)
        content.update(stage=5,tasks=[True,True,True],plan_tasks=[False]*len(schedule["tasks"]),
                       due=int(datetime.combine(body.deadline,time(12),timezone.utc).timestamp()*1000) if body.deadline else None)
    except (KeyError,TypeError,ValueError,AttributeError):
        raise HTTPException(409,"Saved analysis is invalid. Run a fresh analysis.") from None
    return db.save(pid,content,body.revision,account)

@app.get("/api/projects/{pid}/export",response_class=PlainTextResponse)
def export(pid:UUID,account:Account):
    content=db.get(pid,account)["content"]
    if not content.get("final") or not content.get("completedBrief"):
        raise HTTPException(409,"Approve the project brief first.")
    return PlainTextResponse(content["completedBrief"],headers={"Content-Disposition":'attachment; filename="briefready.md"'})

@app.post("/api/extract")
async def extract(request: Request, account:Account, filename: str=Query(min_length=1,max_length=200)):
    payload=bytearray()
    limit=1_000_000 if PUBLIC else 5_000_000
    async for chunk in request.stream():
        payload.extend(chunk)
        if len(payload)>limit: raise HTTPException(413,"File exceeds the upload limit.")
    try:
        ext=Path(filename).suffix.lower()
        if PUBLIC and ext not in {".txt",".md",".csv"}:
            raise HTTPException(400,"Public mode accepts TXT, Markdown and CSV only.")
        if ext in {".txt",".md",".csv"}: content=payload.decode("utf-8-sig")
        elif ext==".pdf":
            import pypdf
            pdf=pypdf.PdfReader(io.BytesIO(payload))
            content="\n".join(page.extract_text() or "" for page in pdf.pages[:50])
        elif ext==".docx":
            from docx import Document
            content="\n".join(p.text for p in Document(io.BytesIO(payload)).paragraphs)
        else: raise HTTPException(400,"Use TXT, Markdown, CSV, PDF or DOCX.")
        if not content.strip(): raise HTTPException(422,"No readable text. Scanned PDFs need OCR.")
        return {"text":content[:40000],"truncated":len(content)>40000}
    except HTTPException: raise
    except ImportError: raise HTTPException(503,"Install the document libraries from requirements.txt.") from None
    except Exception: raise HTTPException(422,"Could not read that file.") from None

# Serve ONLY production build assets. Do not expose source, credentials, or node_modules.
DIST=ROOT/"frontend"/"dist"
if DIST.is_dir() and (DIST/"index.html").is_file():
    app.mount("/", StaticFiles(directory=DIST,html=True),name="frontend")
else:
    @app.get("/", response_class=PlainTextResponse)
    def home():
        return "BriefReady API is running. Open http://localhost:8443 for the Vite frontend."
