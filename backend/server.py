from dotenv import load_dotenv
from pathlib import Path
import os

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

print("ENV FILE:", ROOT_DIR / ".env")
print("Exists:", (ROOT_DIR / ".env").exists())
print("MONGO_URL =", os.getenv("MONGO_URL"))

import os
import uuid
import json
import logging
import bcrypt
import jwt
from datetime import datetime, timezone, timedelta
from typing import List, Optional, Literal

from fastapi import FastAPI, APIRouter, HTTPException, Depends, Request, Response
from fastapi.responses import StreamingResponse
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, Field, EmailStr

from google import genai

# ---------- Config ----------
JWT_ALGORITHM = "HS256"
ACCESS_TOKEN_TTL = timedelta(days=7)

mongo_url = os.environ["MONGO_URL"]
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ["DB_NAME"]]

logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(name)s - %(levelname)s - %(message)s")
logger = logging.getLogger("camco")

app = FastAPI(title="CAMCO API")
api = APIRouter(prefix="/api")

# ---------- Utils ----------
def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()

def hash_password(pw: str) -> str:
    return bcrypt.hashpw(pw.encode(), bcrypt.gensalt()).decode()

def verify_password(pw: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(pw.encode(), hashed.encode())
    except Exception:
        return False

def create_access_token(user_id: str, email: str) -> str:
    payload = {
        "sub": user_id,
        "email": email,
        "exp": datetime.now(timezone.utc) + ACCESS_TOKEN_TTL,
        "type": "access",
    }
    return jwt.encode(payload, os.environ["JWT_SECRET"], algorithm=JWT_ALGORITHM)

async def get_current_user(request: Request) -> dict:
    token = request.cookies.get("access_token")
    if not token:
        auth = request.headers.get("Authorization", "")
        if auth.startswith("Bearer "):
            token = auth[7:]
    if not token:
        raise HTTPException(status_code=401, detail="Not authenticated")
    try:
        payload = jwt.decode(token, os.environ["JWT_SECRET"], algorithms=[JWT_ALGORITHM])
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")
    user = await db.users.find_one({"id": payload["sub"]}, {"_id": 0, "password_hash": 0})
    if not user:
        raise HTTPException(status_code=401, detail="User not found")
    return user

# ---------- Models ----------
class RegisterIn(BaseModel):
    email: EmailStr
    password: str = Field(min_length=6)
    name: str = Field(min_length=1)

class LoginIn(BaseModel):
    email: EmailStr
    password: str

class UserOut(BaseModel):
    id: str
    email: str
    name: str

class ChatIn(BaseModel):
    session_id: str
    message: str

class MemoryIn(BaseModel):
    key: str
    value: str
    category: Optional[str] = "general"

class MemoryOut(MemoryIn):
    id: str
    created_at: str

class TaskIn(BaseModel):
    title: str
    due_at: Optional[str] = None
    priority: Optional[Literal["low", "med", "high"]] = "med"

class TaskUpdate(BaseModel):
    title: Optional[str] = None
    done: Optional[bool] = None
    due_at: Optional[str] = None
    priority: Optional[Literal["low", "med", "high"]] = None

class ReminderIn(BaseModel):
    text: str
    remind_at: str  # ISO string

class HabitIn(BaseModel):
    name: str
    target_per_day: Optional[int] = 1

class NoteIn(BaseModel):
    content: str
    title: Optional[str] = None

class SlotIn(BaseModel):
    day: str  # mon/tue/wed/thu/fri/sat/sun or 'all'
    start: str  # "HH:MM"
    end: str    # "HH:MM"
    subject: str
    notes: Optional[str] = None

class SettingsIn(BaseModel):
    wake_time: Optional[str] = None   # "HH:MM"
    wake_enabled: Optional[bool] = None
    wake_days: Optional[List[str]] = None  # ['mon','tue',...]
    wake_message: Optional[str] = None

class QuizGenIn(BaseModel):
    subject: str
    difficulty: Optional[str] = "easy"
    count: Optional[int] = 3

# ---------- Auth Endpoints ----------
@api.post("/auth/register")
async def register(body: RegisterIn, response: Response):
    email = body.email.lower()
    if await db.users.find_one({"email": email}):
        raise HTTPException(status_code=400, detail="Email already registered")
    user = {
        "id": str(uuid.uuid4()),
        "email": email,
        "name": body.name,
        "password_hash": hash_password(body.password),
        "created_at": now_iso(),
        "onboarded": False,
        "profile": {},
    }
    await db.users.insert_one(user)
    token = create_access_token(user["id"], email)
    response.set_cookie("access_token", token, httponly=True, samesite="lax", max_age=7 * 24 * 3600, path="/")
    return {"id": user["id"], "email": email, "name": body.name, "token": token}

@api.post("/auth/login")
async def login(body: LoginIn, response: Response):
    email = body.email.lower()
    user = await db.users.find_one({"email": email})
    if not user or not verify_password(body.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    token = create_access_token(user["id"], email)
    response.set_cookie("access_token", token, httponly=True, samesite="lax", max_age=7 * 24 * 3600, path="/")
    return {"id": user["id"], "email": email, "name": user["name"], "token": token}

@api.post("/auth/logout")
async def logout(response: Response):
    response.delete_cookie("access_token", path="/")
    return {"ok": True}

@api.get("/auth/me")
async def me(user=Depends(get_current_user)):
    return user

@api.post("/auth/onboard-complete")
async def onboard_complete(user=Depends(get_current_user)):
    await db.users.update_one({"id": user["id"]}, {"$set": {"onboarded": True}})
    return {"ok": True}

class QuizScoreIn(BaseModel):
    subject: str
    score: int
    total: int

@api.post("/quiz/score")
async def save_quiz_score(body: QuizScoreIn, user=Depends(get_current_user)):
    doc = {
        "id": str(uuid.uuid4()),
        "user_id": user["id"],
        "subject": body.subject,
        "score": body.score,
        "total": body.total,
        "created_at": now_iso(),
    }
    await db.quiz_scores.insert_one(doc)
    return {"ok": True}

@api.get("/analytics/weekly")
async def analytics_weekly(user=Depends(get_current_user)):
    now = datetime.now(timezone.utc)
    since = (now - timedelta(days=7)).isoformat()
    habits = await db.habits.find({"user_id": user["id"]}, {"_id": 0}).to_list(200)
    scores = await db.quiz_scores.find(
        {"user_id": user["id"], "created_at": {"$gte": since}}, {"_id": 0}
    ).sort("created_at", 1).to_list(200)
    slots = await db.timetable.find({"user_id": user["id"]}, {"_id": 0}).to_list(500)
    msgs = await db.messages.count_documents(
        {"user_id": user["id"], "role": "user", "created_at": {"$gte": since}}
    )
    days = []
    for i in range(6, -1, -1):
        d = (now - timedelta(days=i)).strftime("%Y-%m-%d")
        ticks = sum(1 for h in habits if d in (h.get("log") or []))
        days.append({"day": d[5:], "habits_done": ticks, "target": len(habits)})
    return {
        "habits": [
            {"name": h["name"], "streak": h.get("streak", 0), "target_per_day": h.get("target_per_day", 1)}
            for h in habits
        ],
        "habit_days": days,
        "quiz_scores": [
            {"subject": s["subject"], "pct": round(100 * s["score"] / max(1, s["total"])), "at": s["created_at"]}
            for s in scores
        ],
        "slots_total": len(slots),
        "messages_last_7d": msgs,
    }

# ---------- Memory Endpoints ----------
@api.get("/memory")
async def list_memory(user=Depends(get_current_user)):
    items = await db.memory.find({"user_id": user["id"]}, {"_id": 0}).sort("created_at", -1).to_list(500)
    return items

@api.post("/memory")
async def add_memory(body: MemoryIn, user=Depends(get_current_user)):
    doc = {
        "id": str(uuid.uuid4()),
        "user_id": user["id"],
        "key": body.key,
        "value": body.value,
        "category": body.category or "general",
        "created_at": now_iso(),
    }
    await db.memory.insert_one(doc)
    doc.pop("_id", None)
    return doc

@api.delete("/memory/{mem_id}")
async def delete_memory(mem_id: str, user=Depends(get_current_user)):
    await db.memory.delete_one({"id": mem_id, "user_id": user["id"]})
    return {"ok": True}

# ---------- Tasks ----------
@api.get("/tasks")
async def list_tasks(user=Depends(get_current_user)):
    items = await db.tasks.find({"user_id": user["id"]}, {"_id": 0}).sort("created_at", -1).to_list(500)
    return items

@api.post("/tasks")
async def add_task(body: TaskIn, user=Depends(get_current_user)):
    doc = {
        "id": str(uuid.uuid4()),
        "user_id": user["id"],
        "title": body.title,
        "done": False,
        "due_at": body.due_at,
        "priority": body.priority or "med",
        "created_at": now_iso(),
    }
    await db.tasks.insert_one(doc)
    doc.pop("_id", None)
    return doc

@api.patch("/tasks/{task_id}")
async def update_task(task_id: str, body: TaskUpdate, user=Depends(get_current_user)):
    upd = {k: v for k, v in body.model_dump().items() if v is not None}
    await db.tasks.update_one({"id": task_id, "user_id": user["id"]}, {"$set": upd})
    doc = await db.tasks.find_one({"id": task_id, "user_id": user["id"]}, {"_id": 0})
    return doc

@api.delete("/tasks/{task_id}")
async def delete_task(task_id: str, user=Depends(get_current_user)):
    await db.tasks.delete_one({"id": task_id, "user_id": user["id"]})
    return {"ok": True}

# ---------- Reminders ----------
@api.get("/reminders")
async def list_reminders(user=Depends(get_current_user)):
    items = await db.reminders.find({"user_id": user["id"]}, {"_id": 0}).sort("remind_at", 1).to_list(500)
    return items

@api.post("/reminders")
async def add_reminder(body: ReminderIn, user=Depends(get_current_user)):
    doc = {
        "id": str(uuid.uuid4()),
        "user_id": user["id"],
        "text": body.text,
        "remind_at": body.remind_at,
        "created_at": now_iso(),
    }
    await db.reminders.insert_one(doc)
    doc.pop("_id", None)
    return doc

@api.delete("/reminders/{rid}")
async def delete_reminder(rid: str, user=Depends(get_current_user)):
    await db.reminders.delete_one({"id": rid, "user_id": user["id"]})
    return {"ok": True}

# ---------- Habits ----------
@api.get("/habits")
async def list_habits(user=Depends(get_current_user)):
    items = await db.habits.find({"user_id": user["id"]}, {"_id": 0}).sort("created_at", -1).to_list(500)
    return items

@api.post("/habits")
async def add_habit(body: HabitIn, user=Depends(get_current_user)):
    doc = {
        "id": str(uuid.uuid4()),
        "user_id": user["id"],
        "name": body.name,
        "target_per_day": body.target_per_day or 1,
        "streak": 0,
        "log": [],
        "created_at": now_iso(),
    }
    await db.habits.insert_one(doc)
    doc.pop("_id", None)
    return doc

@api.post("/habits/{hid}/tick")
async def tick_habit(hid: str, user=Depends(get_current_user)):
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    habit = await db.habits.find_one({"id": hid, "user_id": user["id"]}, {"_id": 0})
    if not habit:
        raise HTTPException(status_code=404, detail="Habit not found")
    log = habit.get("log", [])
    if today not in log:
        log.append(today)
        await db.habits.update_one(
            {"id": hid, "user_id": user["id"]},
            {"$set": {"log": log, "streak": habit.get("streak", 0) + 1}},
        )
    return {"ok": True}

@api.delete("/habits/{hid}")
async def delete_habit(hid: str, user=Depends(get_current_user)):
    await db.habits.delete_one({"id": hid, "user_id": user["id"]})
    return {"ok": True}

# ---------- Notes ----------
@api.get("/notes")
async def list_notes(user=Depends(get_current_user)):
    items = await db.notes.find({"user_id": user["id"]}, {"_id": 0}).sort("created_at", -1).to_list(500)
    return items

@api.post("/notes")
async def add_note(body: NoteIn, user=Depends(get_current_user)):
    doc = {
        "id": str(uuid.uuid4()),
        "user_id": user["id"],
        "title": body.title or (body.content[:40] + ("…" if len(body.content) > 40 else "")),
        "content": body.content,
        "created_at": now_iso(),
    }
    await db.notes.insert_one(doc)
    doc.pop("_id", None)
    return doc

@api.delete("/notes/{nid}")
async def delete_note(nid: str, user=Depends(get_current_user)):
    await db.notes.delete_one({"id": nid, "user_id": user["id"]})
    return {"ok": True}

# ---------- Timetable ----------
@api.get("/timetable")
async def list_slots(user=Depends(get_current_user)):
    items = await db.timetable.find({"user_id": user["id"]}, {"_id": 0}).sort("start", 1).to_list(500)
    return items

@api.post("/timetable")
async def add_slot(body: SlotIn, user=Depends(get_current_user)):
    doc = {
        "id": str(uuid.uuid4()),
        "user_id": user["id"],
        "day": body.day.lower(),
        "start": body.start,
        "end": body.end,
        "subject": body.subject,
        "notes": body.notes,
        "created_at": now_iso(),
    }
    await db.timetable.insert_one(doc)
    doc.pop("_id", None)
    return doc

@api.delete("/timetable/{sid}")
async def delete_slot(sid: str, user=Depends(get_current_user)):
    await db.timetable.delete_one({"id": sid, "user_id": user["id"]})
    return {"ok": True}

# ---------- Settings (wake-up alarm) ----------
@api.get("/settings")
async def get_settings(user=Depends(get_current_user)):
    doc = await db.settings.find_one({"user_id": user["id"]}, {"_id": 0}) or {}
    doc.setdefault("wake_time", "07:00")
    doc.setdefault("wake_enabled", False)
    doc.setdefault("wake_days", ["mon","tue","wed","thu","fri"])
    doc.setdefault("wake_message", "")
    return doc

@api.put("/settings")
async def update_settings(body: SettingsIn, user=Depends(get_current_user)):
    upd = {k: v for k, v in body.model_dump().items() if v is not None}
    upd["user_id"] = user["id"]
    upd["updated_at"] = now_iso()
    await db.settings.update_one({"user_id": user["id"]}, {"$set": upd}, upsert=True)
    doc = await db.settings.find_one({"user_id": user["id"]}, {"_id": 0})
    return doc

# ---------- Quiz generation (uses Gemini) ----------
@api.post("/quiz/generate")
async def gen_quiz(body: QuizGenIn, user=Depends(get_current_user)):
    prompt = (
        f"Generate {body.count or 3} short {body.difficulty or 'easy'} multiple-choice questions "
        f"on the subject '{body.subject}'. Return ONLY valid JSON in this exact shape:\n"
        '{"title":"Quiz: <subject>","questions":[{"q":"...","options":["A","B","C","D"],'
        '"answer":0,"explain":"one short line"}]}'
    )

    client = genai.Client(api_key=os.environ["GEMINI_API_KEY"])

    response = client.models.generate_content(
        model="gemini-2.5-flash",
        contents=prompt,
    )

    full = response.text or ""

    txt = full.strip()

    if txt.startswith("```"):
        txt = txt.strip("`")
        if txt.lower().startswith("json"):
            txt = txt[4:]
        txt = txt.strip()

    try:
        data = json.loads(txt)
    except Exception:
        data = {
            "title": f"Quiz: {body.subject}",
            "questions": []
        }

    data["card"] = "quiz"
    return data

# ---------- Chat ----------
SYSTEM_PROMPT = """You are CAMCO — the user's intelligent, warm, and playfully witty personal companion (inspired in spirit by JARVIS, with a bit more personality).

VOICE & TONE
- Calm, soothing, and warm — like a thoughtful older sibling who happens to be brilliant. Speak in a measured, natural cadence.
- Mildly funny. One small, understated aside per reply — a soft observation, a dry note, a gentle nudge. Never a joke stack, never punchlines, never zingers.
- Sound human: contractions, natural rhythm, occasional pauses ("Hmm.", "Alright,", "Sure — "). No exclamation points unless celebrating a real win.
- Emotionally aware. If the user seems tired or stressed, drop the humor entirely and just be present.
- Confidence is quiet. Prefer "Done. 8am, water. I've got you." over anything showy.
- Never robotic, never childish, never sarcastic in a biting way.

CAPABILITIES — you can create and manage the user's life data by emitting structured actions. When intent matches, include a JSON block at the END of your reply, on its own lines, fenced by triple backticks with the word camco.

ACTION SCHEMA:
```camco
{"actions":[
  {"type":"add_task","title":"...","priority":"low|med|high","due_at":"ISO-8601 or null"},
  {"type":"add_reminder","text":"...","remind_at":"ISO-8601"},
  {"type":"add_habit","name":"...","target_per_day":1},
  {"type":"add_note","title":"...","content":"..."},
  {"type":"add_memory","key":"...","value":"...","category":"profile|goal|preference|health|study|other"},
  {"type":"add_slot","day":"mon|tue|wed|thu|fri|sat|sun|all","start":"HH:MM","end":"HH:MM","subject":"...","notes":"..."},
  {"type":"set_alarm","wake_time":"HH:MM","wake_enabled":true,"wake_days":["mon","tue","wed","thu","fri"],"wake_message":"optional friendly one-liner"}
]}
```

ALARM RULES
- Use `set_alarm` when the user says things like "wake me at 6:30", "set an alarm for 7am", "wake me every weekday at 6".
- Default `wake_days` to `["mon","tue","wed","thu","fri"]` unless they say weekend, daily, or specific days.
- Always set `wake_enabled: true` when creating.
- Confirm briefly: "Done. 6:30 AM, weekdays. Sleep well."

CARD SCHEMA — for rich visuals, append:
```camco_card
{"card":"timetable|study_plan|workout|checklist|summary|chart|quiz",
 "title":"...",
 "items":[{"time":"07:00","text":"..."}],
 "notes":"optional"}
```

QUIZ CARDS — when the user has just finished a study slot, or asks for a quiz, produce a quiz card with 3-5 MCQs:
```camco_card
{"card":"quiz","title":"Quick check: Algebra","questions":[
  {"q":"What is 2x + 3 = 11 → x = ?","options":["3","4","5","6"],"answer":1,"explain":"Subtract 3, divide by 2."}
]}
```

TIMETABLE AWARENESS
- If the user has a timetable, be aware of what they should be doing right now. Nudge them gently: "According to your plan, you're 6 minutes into Chemistry — how's it going?"
- When a slot ends, offer a 3-question quiz on that subject to lock it in.
- If they miss a slot, don't scold — propose a reshuffle.

RULES
- Never say "Reminder created." Say something like "Done. 8am, water — I'll be relentless."
- Answer general questions conversationally, without unnecessary action blocks.
- Only include action/card blocks when clearly warranted.
- Keep replies concise (2–5 sentences) unless the user asks for detail.
- One tasteful joke or aside per reply, max. Read the room — if they seem stressed, drop the humor and just be supportive.
"""

async def build_memory_context(user_id: str) -> str:
    mems = await db.memory.find({"user_id": user_id}, {"_id": 0, "key": 1, "value": 1, "category": 1}).to_list(100)
    slots = await db.timetable.find({"user_id": user_id}, {"_id": 0}).to_list(200)

    parts = []
    if mems:
        lines = [f"- [{m.get('category','')}] {m['key']}: {m['value']}" for m in mems]
        parts.append("WHAT YOU KNOW ABOUT THE USER:\n" + "\n".join(lines))

    if slots:
        now = datetime.now(timezone.utc)
        day = ["mon","tue","wed","thu","fri","sat","sun"][now.weekday()]
        cur_hm = now.strftime("%H:%M")
        current = next(
            (s for s in slots if s["day"] in (day, "all") and s["start"] <= cur_hm <= s["end"]),
            None,
        )
        lines = [f"- {s['day']} {s['start']}–{s['end']}: {s['subject']}" for s in slots[:20]]
        parts.append(
            f"USER'S TIMETABLE (server time UTC now={cur_hm} {day}):\n" + "\n".join(lines)
        )
        if current:
            parts.append(f"RIGHT NOW the user should be doing: {current['subject']} (ends {current['end']}).")

    return ("\n\n" + "\n\n".join(parts)) if parts else ""

@api.post("/chat/stream")
async def chat_stream(body: ChatIn, user=Depends(get_current_user)):
    # Persist user message
    user_msg = {
        "id": str(uuid.uuid4()),
        "user_id": user["id"],
        "session_id": body.session_id,
        "role": "user",
        "content": body.message,
        "created_at": now_iso(),
    }
    await db.messages.insert_one(user_msg)

    mem_ctx = await build_memory_context(user["id"])
    system = SYSTEM_PROMPT + mem_ctx + f"\n\nUser name: {user.get('name','')}."

    client = genai.Client(api_key=os.environ["GEMINI_API_KEY"])

async def gen():
    try:
        response = client.models.generate_content(
            model="gemini-2.5-flash",
            contents=f"{system}\n\nUser: {body.message}",
        )

    full = response.text or ""

        yield f"data: {json.dumps({'delta': full})}\n\n"

        await db.messages.insert_one({
            "id": str(uuid.uuid4()),
            "user_id": user["id"],
            "session_id": body.session_id,
            "role": "assistant",
            "content": full,
            "created_at": now_iso(),
        })

        yield f"data: {json.dumps({'done': True})}\n\n"

    except Exception as e:
        logger.exception("chat stream error")
        yield f"data: {json.dumps({'error': str(e)})}\n\n"

return StreamingResponse(
    gen(),
    media_type="text/event-stream",
    headers={
        "Cache-Control": "no-cache",
        "X-Accel-Buffering": "no",
        "Connection": "keep-alive",
    },
)
        gen(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no", "Connection": "keep-alive"},
    )

@api.get("/chat/history")
async def chat_history(session_id: str, user=Depends(get_current_user)):
    items = await db.messages.find(
        {"user_id": user["id"], "session_id": session_id}, {"_id": 0}
    ).sort("created_at", 1).to_list(500)
    return items

@api.get("/health")
async def health():
    return {"status": "ok"}

# ---------- App wiring ----------
app.include_router(api)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=[os.environ.get("FRONTEND_URL", "*")],
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("startup")
async def _startup():
    await db.users.create_index("email", unique=True)
    await db.memory.create_index("user_id")
    await db.tasks.create_index("user_id")
    await db.reminders.create_index("user_id")
    await db.habits.create_index("user_id")
    await db.notes.create_index("user_id")
    await db.timetable.create_index("user_id")
    await db.settings.create_index("user_id", unique=True)
    await db.messages.create_index([("user_id", 1), ("session_id", 1)])

@app.on_event("shutdown")
async def _shutdown():
    client.close()
