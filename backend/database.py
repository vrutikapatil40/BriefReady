"""One canonical project table. All project operations use the caller's JWT and RLS."""
import os
from fastapi import HTTPException
from security import Identity, config, request, jwt_payload

TABLE = "briefready_projects"
FIELDS = "id,created_at,revision,content"

def _call(method, identity: Identity, params=None, body=None, prefer=None):
    _, key = config()
    headers = {"apikey": key, "Authorization": "Bearer " + identity.token}
    if prefer:
        headers["Prefer"] = prefer
    response = request(method, "/rest/v1/" + TABLE, headers=headers, params=params, body=body)
    if response.status_code == 401:
        raise HTTPException(401, "Session expired. Sign in again.")
    if response.status_code == 403:
        raise HTTPException(403, "Project access denied.")
    if not response.is_success:
        raise HTTPException(503, "Project storage unavailable. Check that the BriefReady migration is applied.")
    try:
        return response.json() if response.content else None
    except ValueError:
        raise HTTPException(503, "Invalid response from project storage.") from None

def _owner(user):
    return {"owner_id": "eq." + user.user_id}

def list_projects(user, offset=0, limit=100):
    return _call("GET", user, {**_owner(user), "select": FIELDS, "order": "created_at.desc,id", "offset": offset, "limit": limit})

def get(pid, user):
    rows = _call("GET", user, {**_owner(user), "id": "eq." + str(pid), "select": FIELDS, "limit": 1})
    if not rows:
        raise HTTPException(404, "Project not found.")
    return rows[0]

def create(content, user):
    # owner_id is set by auth.uid(); clients cannot override it.
    rows = _call("POST", user, {"select": FIELDS}, {"content": content}, "return=representation")
    if not rows:
        raise HTTPException(503, "Project was not returned by storage.")
    return rows[0]

def save(pid, content, revision, user):
    rows = _call("PATCH", user, {**_owner(user), "id": "eq." + str(pid), "revision": "eq." + str(revision), "select": FIELDS},
                 {"content": content, "revision": revision + 1}, "return=representation")
    if not rows:
        raise HTTPException(409, "Project changed elsewhere or no longer exists. Reload and retry.")
    return rows[0]

def delete(pid, revision, user):
    # Read first so an unknown or foreign ID returns the same 404.
    get(pid, user)
    rows = _call("DELETE", user, {**_owner(user), "id": "eq." + str(pid), "revision": "eq." + str(revision), "select": "id"},
                 prefer="return=representation")
    if not rows:
        raise HTTPException(409, "Project changed elsewhere. Reload and retry.")

def reserve_ai_call(owner):
    """Service credential ONLY for the existing private, atomic quota RPC."""
    key = os.getenv("SUPABASE_SECRET_KEY", "").strip()
    if key.startswith("sb_secret_"):
        headers = {"apikey": key}
    else:
        try:
            if jwt_payload(key).get("role") != "service_role":
                raise ValueError()
        except (ValueError, IndexError, TypeError, AttributeError):
            raise HTTPException(503, "Set the Supabase server secret key in backend/.env.") from None
        headers = {"apikey": key, "Authorization": "Bearer " + key}
    global_limit = max(1, min(200, int(os.getenv("BRIEFREADY_DAILY_AI_LIMIT", "50"))))
    user_limit = max(1, min(30, int(os.getenv("BRIEFREADY_WORKSPACE_AI_LIMIT", "12"))))
    response = request("POST", "/rest/v1/rpc/reserve_briefready_call", headers=headers,
                       body={"workspace_id": owner, "global_limit": global_limit, "workspace_limit": user_limit})
    if not response.is_success:
        raise HTTPException(503, "AI usage quota unavailable. Apply the quota migration and check the server key.")
    if response.json() is not True:
        raise HTTPException(429, "Daily AI analysis limit reached. Try again tomorrow.")
