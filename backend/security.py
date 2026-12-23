"""Verified, email-confirmed Supabase identities. No anonymous-workspace fallback."""
import base64
import json
import os
import time
import uuid
from dataclasses import dataclass, field
from pathlib import Path
from urllib.parse import urlsplit
import httpx
from dotenv import load_dotenv
from fastapi import HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from starlette.responses import JSONResponse

BACKEND = Path(__file__).resolve().parent
load_dotenv(BACKEND / ".env")
PUBLIC = os.getenv("BRIEFREADY_PUBLIC_DEMO", "0") == "1"

@dataclass(frozen=True)
class Identity:
    user_id: str
    token: str = field(repr=False)

def jwt_payload(token):
    """Decode claims only. This is NOT signature verification."""
    segment = token.split(".")[1]
    return json.loads(base64.urlsafe_b64decode(segment + "=" * (-len(segment) % 4)))

def config():
    default = json.loads((BACKEND / "supabase_public.json").read_text())
    url = os.getenv("SUPABASE_URL", default["url"]).strip().rstrip("/")
    parsed = urlsplit(url)
    if (parsed.scheme != "https" or not parsed.hostname or not parsed.hostname.endswith(".supabase.co")
        or parsed.netloc != parsed.hostname or parsed.path or parsed.query or parsed.fragment):
        raise HTTPException(503, "Configure a valid Supabase project URL in backend/.env.")
    key = os.getenv("SUPABASE_PUBLISHABLE_KEY", default["publishable_key"] if url == default["url"] else "").strip()
    try:
        public = key.startswith("sb_publishable_") or jwt_payload(key).get("role") == "anon"
    except (ValueError, IndexError, TypeError, AttributeError):
        public = False
    if not public:
        raise HTTPException(503, "Configure the Supabase publishable (or legacy anon) key, not a secret key.")
    return url, key

def request(method, path, *, headers, params=None, body=None, timeout=15):
    url, _ = config()
    try:
        with httpx.Client(timeout=timeout, follow_redirects=False, trust_env=False) as client:
            return client.request(method, url + path, headers=headers, params=params, json=body)
    except httpx.HTTPError:
        raise HTTPException(503, "Could not reach Supabase. Try again.") from None

def require_user(request_obj: Request) -> Identity:
    authorization = request_obj.headers.get("Authorization", "")
    parts = authorization.split()
    if len(parts) != 2 or parts[0].lower() != "bearer" or len(parts[1]) > 8192:
        raise HTTPException(401, "Sign in to BriefReady first.")
    token = parts[1]
    url, key = config()
    # The trusted project's Auth service verifies the token signature and session identity.
    response = request("GET", "/auth/v1/user", headers={"apikey": key, "Authorization": "Bearer " + token})
    if response.status_code in (400, 401, 403, 404):
        raise HTTPException(401, "Your session is invalid or expired. Sign in again.")
    if not response.is_success:
        raise HTTPException(503, "Supabase authentication is temporarily unavailable.")
    try:
        user = response.json()
        claims = jwt_payload(token)
        uid = str(uuid.UUID(user["id"]))
        audience = claims.get("aud")
        valid = (claims.get("iss") == url + "/auth/v1" and
                 (audience == "authenticated" or isinstance(audience, list) and "authenticated" in audience) and
                 claims.get("sub") == uid and claims.get("role") == "authenticated" and
                 isinstance(claims.get("exp"), (int, float)) and claims["exp"] > time.time() and
                 not claims.get("is_anonymous") and not user.get("is_anonymous"))
        if not valid:
            raise ValueError("Invalid identity claims")
    except (ValueError, KeyError, IndexError, TypeError, AttributeError):
        raise HTTPException(401, "Invalid account session.") from None
    if not user.get("email_confirmed_at"):
        raise HTTPException(403, "Verify your email before accessing projects.")
    return Identity(uid, token)

def setup_security(app):
    origins = ["http://localhost:8443", "http://127.0.0.1:8443",
               "http://localhost:8000", "http://127.0.0.1:8000"]
    origins += [x.strip() for x in os.getenv("BRIEFREADY_ALLOWED_ORIGINS", "").split(",") if x.strip()]
    if "*" in origins:
        raise RuntimeError("Specify exact approved frontend origins, not a wildcard.")

    @app.middleware("http")
    async def protect(request_obj, call_next):
        if request_obj.url.path.startswith("/api/") and request_obj.method in {"POST", "PATCH", "PUT", "DELETE"}:
            origin = request_obj.headers.get("origin")
            if origin and origin not in origins:
                return JSONResponse({"detail": "Unapproved frontend origin."}, status_code=403)
            limit = (1_000_000 if PUBLIC else 5_000_000) if request_obj.url.path == "/api/extract" else 400_000
            length = request_obj.headers.get("content-length")
            if length is not None:
                try:
                    if not 0 <= int(length) <= limit:
                        return JSONResponse({"detail": "Request too large."}, status_code=413)
                except ValueError:
                    return JSONResponse({"detail": "Invalid body length."}, status_code=400)
            # Count the real bytes, including chunked requests; bounded before parsing.
            if request_obj.url.path != "/api/extract":
                chunks = []
                size = 0
                async for chunk in request_obj.stream():
                    size += len(chunk)
                    if size > limit:
                        return JSONResponse({"detail": "Request too large."}, status_code=413)
                    chunks.append(chunk)
                request_obj._body = b"".join(chunks)
        response = await call_next(request_obj)
        if request_obj.url.path.startswith("/api/") or request_obj.url.path == "/":
            response.headers["Cache-Control"] = "no-store"
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["Referrer-Policy"] = "no-referrer"
        response.headers["X-Frame-Options"] = "DENY"
        return response

    app.add_middleware(CORSMiddleware, allow_origins=origins, allow_credentials=False,
                       allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
                       allow_headers=["Authorization", "Content-Type"],
                       expose_headers=["Content-Disposition"])
