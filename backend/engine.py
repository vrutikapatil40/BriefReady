"""Transparent baseline analysis: deterministic rules, not an LLM."""
import re
from datetime import date, timedelta

FEATURES = {
    "accounts": ("User registration and authentication", "login sign-in signin registration signup account password authentication"),
    "payments": ("Payment and transaction workflow", "payment checkout billing transaction purchase"),
    "search": ("Search and filtering", "search filter find"),
    "dashboard": ("Dashboard and reporting", "dashboard report analytics chart"),
    "uploads": ("File upload and document management", "upload document attachment file"),
    "notifications": ("Notifications and reminders", "notification reminder alert email"),
    "admin": ("Administration and role management", "admin role permission moderation"),
    "booking": ("Booking and scheduling", "booking reservation appointment schedule"),
    "inventory": ("Catalog and inventory management", "inventory catalog product stock"),
    "profiles": ("User profiles", "profile portfolio"),
    "chat": ("Messaging or collaboration", "chat message collaboration"),
    "export": ("Export and download", "export download pdf"),
}
QUESTIONS = [
    ("audience", "Who will use this product, and what are their roles?"),
    ("goal", "What is the main outcome users should achieve?"),
    ("scope", "Which features are essential for the first release?"),
    ("data", "What information will be collected and stored?"),
    ("acceptance", "What measurable result will demonstrate success?"),
    ("security", "What privacy, access control or security constraints apply?"),
]
AMBIGUOUS = re.compile(r"\b(fast|easy|simple|modern|secure|user.friendly|scalable|etc|asap|best|efficient|quickly)\b", re.I)

def sentences(text):
    return [s.strip(" \t-•") for s in re.split(r"\n+|(?<=[.!?])\s+", text) if s.strip(" \t-•")]

def analyze(brief, answers=None):
    answers = answers or {}
    reqs, rejected, ambiguities, suggestions, gaps, conflicts = [], [], [], [], [], []
    for i, s in enumerate(sentences(brief), 1):
        lower = s.lower()
        if re.search(r"\b(ignore previous|ignore all|system prompt|unrelated|off.topic)\b", lower):
            rejected.append({"text": s, "reason": "Possibly unrelated or instruction-like; human review required.", "source": i})
            continue
        if AMBIGUOUS.search(s):
            ambiguities.append({"text": s, "reason": "Define measurable criteria for: " + ", ".join(sorted(set(x.lower() for x in AMBIGUOUS.findall(s)))), "source": i})
        matched = False
        for _, (label, words) in FEATURES.items():
            if any(re.search(r"\b"+re.escape(w)+r"\b", lower) for w in words.split()):
                kind = "Functional"
                if not any(r["title"] == label for r in reqs):
                    reqs.append({"id": "R"+str(len(reqs)+1), "title": label, "type": kind, "evidence": s, "source": i, "status": "Candidate"})
                if re.search(r"\b(no|not|without|never)\b", lower):
                    conflicts.append({"text": s, "reason": "Contains a negative constraint; confirm whether the candidate is excluded.", "source": i})
                matched = True
        if re.search(r"\b(must|should|need|require|allow|enable|support)\b", lower) and not matched:
            kind = "Non-functional" if re.search(r"\b(performance|security|privacy|availability|accessible|latency|reliable)\b", lower) else "Functional"
            reqs.append({"id": "R"+str(len(reqs)+1), "title": s[:180], "type": kind, "evidence": s, "source": i, "status": "Candidate"})
        elif not matched:
            rejected.append({"text": s, "reason": "No clear actionable requirement detected; keep as context or review.", "source": i})
    for key, question in QUESTIONS:
        if not str(answers.get(key, "")).strip():
            gaps.append({"id": key, "question": question})
    for title, rationale in [
        ("Define acceptance tests", "Make each approved requirement testable."),
        ("Add accessible error and loading states", "Improve usability and handling of failures."),
        ("Review privacy and permissions", "Avoid collecting unnecessary data and define who can access it."),
    ]:
        suggestions.append({"id": "S"+str(len(suggestions)+1), "title": title, "reason": rationale})
    return {"requirements": reqs, "review_queue": rejected, "ambiguities": ambiguities, "conflicts": conflicts, "gaps": gaps, "suggestions": suggestions, "method": "Rule-based prototype; candidate results require review."}

def plan(requirements, accepted_suggestions, deadline, team_size, hourly_rate):
    start = date.today()
    phases = [("Scope and acceptance criteria", 4), ("Project setup and design", 6)]
    phases += [(r["title"], 8 if r["type"] == "Functional" else 5) for r in requirements]
    phases += [(s["title"], 4) for s in accepted_suggestions]
    phases += [("Integration and testing", max(6, len(requirements)*2)), ("Documentation and deployment", 4)]
    total = sum(hours for _, hours in phases)
    capacity = team_size * 6
    elapsed = 0
    tasks = []
    for name, hours in phases:
        begin = start + timedelta(days=elapsed // capacity)
        elapsed += hours
        finish = start + timedelta(days=max(0, (elapsed-1)//capacity))
        tasks.append({"name":name,"hours":hours,"start":begin.isoformat(),"end":finish.isoformat()})
    finish = tasks[-1]["end"]
    return {"tasks":tasks,"hours":total,"cost":round(total*hourly_rate,2),"currency":"INR","finish":finish,"deadline":deadline,"risk":bool(deadline and finish > deadline),"assumptions":f"Illustrative estimate: {team_size} person(s), 6 productive hours per day each, sequential effort allocated by aggregate capacity; no allowance for holidays, dependencies, infrastructure, or taxes."}
