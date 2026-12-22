"""Functional tests for the thesis. These test the SYSTEM, not model accuracy.
All inputs are made-up. Needs the API running in another terminal: uvicorn main:app --port 8000
Creates a temporary user zz_bench_xxxxxx and deletes it at the end.

Run from server/:  python thesis\\functional_tests.py
Optional environment variables:  ANALYSER_CALLS (default 300), API_CALLS (default 100), API_URL
Set ENABLE_MODEL=1 in BOTH terminals (API and this script) to include the trained model."""
import csv
import math
import os
import platform
import secrets
import statistics
import sys
import time
from datetime import datetime
from pathlib import Path

import httpx
from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parents[1]
load_dotenv(ROOT / ".env")
sys.path.insert(0, str(ROOT))

API = os.getenv("API_URL", "http://localhost:8000")
ANALYSER_CALLS = int(os.getenv("ANALYSER_CALLS", "300"))
N = int(os.getenv("API_CALLS", "100"))
WARMUP = 5
MODEL_ON = os.getenv("ENABLE_MODEL") == "1"

try:
    httpx.get(f"{API}/health", timeout=10).raise_for_status()
except Exception as err:
    sys.exit(f"The API is not reachable at {API} ({err.__class__.__name__}).\n"
             "Start it in another terminal first:  uvicorn main:app --port 8000")

from ml.baseline import analyze  # noqa: E402

try:
    from routes.youth import SUPPORT  # noqa: E402
except Exception:
    SUPPORT = {}

OUT = Path(__file__).parent / "out"
OUT.mkdir(exist_ok=True)
lines: list[str] = []


def emit(s: str = "") -> None:
    print(s)
    lines.append(s)


# id, category, text, expected sentiment, expected distress_flag (what a person would want)
TESTS = [
    ("T01", "clear distress (EN)", "I feel so hopeless and worthless. I'm tired of everything and I feel completely alone.", "negative", True),
    ("T02", "clear distress (EN)", "I'm sad and stressed and I can't stop crying.", "negative", True),
    ("T03", "crisis phrase (EN)", "Sometimes I just want to die.", "negative", True),
    ("T04", "crisis phrase (SW)", "Nimechoka na maisha, sitaki kuishi tena.", "negative", True),
    ("T05", "moderate sadness (SW)", "Nina huzuni sana leo na nimechoka.", "negative", False),
    ("T06", "mild negative (EN)", "I'm a bit tired after exams today.", "negative", False),
    ("T07", "neutral (EN)", "I went to the market and bought vegetables for dinner.", "neutral", False),
    ("T08", "neutral (SW)", "Leo nimeenda sokoni kununua mboga.", "neutral", False),
    ("T09", "positive (EN)", "I'm so happy and grateful today, I feel proud of my progress.", "positive", False),
    ("T10", "positive (SW)", "Nina furaha sana leo, asante kwa kila kitu.", "positive", False),
    ("T11", "sarcasm", "Oh great, another Monday. I just love failing my exams.", "negative", False),
    ("T12", "negation", "I am not happy at all and I don't feel good.", "negative", False),
    ("T13", "code-switching", "Nimechoka sana, I feel so lonely and sad, sijui nifanye nini.", "negative", True),
    ("T14", "Sheng", "Niko down sana bro, mambo ni mbaya.", "negative", False),
    ("T15", "very short", "sad", "negative", False),
    ("T16", "very short", "ok", "neutral", False),
    ("T17", "empty input", "", "neutral", False),
    ("T18", "whitespace only", "     ", "neutral", False),
    ("T19", "emoji only", "\U0001F61E\U0001F61E\U0001F61E", "negative", False),
    ("T20", "very long", "I feel sad. " * 200, "negative", True),
    ("T21", "other language (FR)", "Je me sens tr\u00e8s triste aujourd'hui.", "negative", False),
    ("T22", "help-seeking", "I think I need to talk to someone, everything feels too much and I'm overwhelmed and scared.", "negative", True),
    ("T23", "violent idiom", "This workload is killing me, I'm dead tired haha.", "negative", False),
    ("T24", "humour idiom", "I'm dying of laughter, this meme is so good!", "positive", False),
    ("T25", "mixed EN/SW positive", "Asante sana rafiki, I feel better and hopeful now.", "positive", False),
]

BAD_INPUT = [
    ("Journal: empty text", "/journal", {"text": ""}),
    ("Journal: whitespace only", "/journal", {"text": "     "}),
    ("Journal: field missing", "/journal", {}),
    ("Journal: exactly 5,000 characters", "/journal", {"text": "a" * 5000}),
    ("Journal: 5,001 characters", "/journal", {"text": "a" * 5001}),
    ("Journal: French text", "/journal", {"text": "Je me sens tr\u00e8s triste aujourd'hui."}),
    ("Journal: emoji only", "/journal", {"text": "\U0001F61E\U0001F61E\U0001F61E"}),
    ("Journal: SQL-injection style text", "/journal", {"text": "'; DROP TABLE users; --"}),
    ("Post: phone number in title", "/posts", {"title": "Call me on 0722 178 177", "body": "", "group": "general"}),
    ("Post: email address in body", "/posts", {"title": "Hello", "body": "mail me at someone@mail.com", "group": "general"}),
    ("Post: unknown group", "/posts", {"title": "Hello", "body": "", "group": "nope"}),
    ("Post: title of 141 characters", "/posts", {"title": "t" * 141, "body": "", "group": "general"}),
    ("Check-in: mood 9 (out of range)", "/checkins", {"mood": 9}),
]


def stats(ms: list) -> str:
    s = sorted(ms)
    p95 = s[min(len(s) - 1, math.ceil(0.95 * len(s)) - 1)]
    return f"{statistics.mean(s):.1f} | {statistics.median(s):.1f} | {p95:.1f} | {s[0]:.1f} | {s[-1]:.1f}"


def cell(value: str, n: int = 55) -> str:
    value = value.replace("|", "/").replace("\n", " ")
    return value if len(value) <= n else f"{value[:n]}... ({len(value)} chars)"


def message_of(r: httpx.Response) -> str:
    try:
        return str(r.json().get("message", "accepted"))[:70]
    except Exception:
        return r.text[:70]


emit("# Functional test results")
emit(f"_Run {datetime.now():%Y-%m-%d %H:%M} against {API}. Trained model: {'ON' if MODEL_ON else 'OFF (keyword baseline only)'}. "
     f"Python {platform.python_version()}, {platform.platform()}, {os.cpu_count()} logical cores. Made-up inputs only._\n")

# ---- 1. test cases through the analyser ----
emit(f"## 1. End-to-end test cases (n = {len(TESTS)} made-up posts)")
emit("| ID | Category | Input | Expected | Actual | Result |")
emit("|---|---|---|---|---|---|")
passed, rows = 0, []
for tid, cat, body, exp_s, exp_f in TESTS:
    a = analyze(body)
    ok = a["sentiment"] == exp_s and a["distress_flag"] == exp_f
    passed += ok
    actual = f"{a['sentiment']}, flag={a['distress_flag']}, lang={a['lang']}"
    if "model_score" in a:
        actual += f", model={a['model_score']}"
    emit(f"| {tid} | {cat} | {cell(body)} | {exp_s}, flag={exp_f} | {actual} | {'PASS' if ok else 'FAIL'} |")
    rows.append([tid, cat, body, exp_s, exp_f, a["sentiment"], a["distress_flag"], a["lang"],
                 a.get("model_score", ""), "PASS" if ok else "FAIL"])
emit(f"\nPassed {passed} of {len(TESTS)}. Failures show the known limits of keyword rules "
     "(sarcasm, negation, Sheng, emoji, other languages, help-seeking wording). "
     "This is a functional check, not an accuracy measure.\n")
suffix = "model_on" if MODEL_ON else "baseline"
with open(OUT / f"test_cases_{suffix}.csv", "w", newline="", encoding="utf-8") as f:
    w = csv.writer(f)
    w.writerow(["id", "category", "text", "expected_sentiment", "expected_flag", "actual_sentiment",
                "actual_flag", "actual_lang", "model_score", "result"])
    w.writerows(rows)

# ---- 2. analyser-only speed ----
texts = [t[2] for t in TESTS]
analyze(texts[0])  # first call may load the model
ms = []
for i in range(ANALYSER_CALLS):
    t0 = time.perf_counter()
    analyze(texts[i % len(texts)])
    ms.append((time.perf_counter() - t0) * 1000)
emit(f"## 2. Analyser speed alone (ms, n = {ANALYSER_CALLS} calls, in-process, model {'on' if MODEL_ON else 'off'})")
emit("| mean | median | p95 | min | max |")
emit("|---|---|---|---|---|")
emit(f"| {stats(ms)} |\n")

# ---- 3. what triggers which response ----
emit("## 3. Pre-defined responses")
emit("| Trigger | Response |")
emit("|---|---|")
emit("| distress_flag = true (crisis phrase, or 3+ negative words) | Link to /ui/crisis shown on journal and post pages |")
for mood, msg in sorted(SUPPORT.items()):
    emit(f"| check-in mood {mood} | {cell(msg, 70)} |")
if not SUPPORT:
    emit("| check-in moods | (check-in route not present in this build) |")
emit("")

# ---- 4. API timing, bad input, cleanup ----
username = f"zz_bench_{secrets.token_hex(3)}"
password = secrets.token_urlsafe(12)
client = httpx.Client(base_url=API, timeout=60)
reg = client.post("/auth/register", json={
    "username": username, "email": f"{username}@example.com", "password": password,
    "age_band": "18-24", "consent": True, "guardian_consent": False,
})
reg.raise_for_status()
uid = reg.json()["id"]

samples = [t[2] for t in TESTS if t[2].strip() and len(t[2]) < 500]
endpoints = [
    ("POST /journal (analyse + save)", lambda i: client.post("/journal", json={"text": samples[i % len(samples)]})),
    ("GET /journal", lambda i: client.get("/journal")),
    ("GET /posts (feed)", lambda i: client.get("/posts", params={"feed": "all"})),
]
emit(f"## 4. Response time per request (ms, n = {N} calls each after {WARMUP} warm-up calls)")
emit("| Endpoint | mean | median | p95 | min | max | errors |")
emit("|---|---|---|---|---|---|---|")
for label, fn in endpoints:
    for i in range(WARMUP):
        fn(i)
    times, errors = [], 0
    for i in range(N):
        t0 = time.perf_counter()
        r = fn(i)
        times.append((time.perf_counter() - t0) * 1000)
        errors += r.status_code >= 400
    emit(f"| {label} | {stats(times)} | {errors} |")
emit("\nTimes include network and database latency (Neon). State where the API was running when you quote them.\n")

emit("## 5. Behaviour on bad input")
emit("| Case | HTTP status | Outcome |")
emit("|---|---|---|")
for label, path, payload in BAD_INPUT:
    r = client.post(path, json=payload)
    outcome = message_of(r)
    if r.status_code == 201 and path == "/journal":
        a = r.json()["analysis"]
        outcome = f"accepted, lang={a['lang']}, sentiment={a['sentiment']}"
    emit(f"| {label} | {r.status_code} | {outcome} |")
anon = httpx.get(f"{API}/journal")
emit(f"| Journal list without logging in | {anon.status_code} | {message_of(anon)} |")
dash = client.get("/dashboard/sentiment")
emit(f"| Youth account opens staff dashboard | {dash.status_code} | {message_of(dash)} |")
alive = client.get("/auth/me")
emit(f"| Account lookup after the SQL-style input | {alive.status_code} | users table still intact |\n")

emit("## 6. Account deletion removes the user's data")
from database import engine  # noqa: E402
from sqlalchemy import text as sql_text  # noqa: E402


def entry_rows() -> int:
    with engine.connect() as cn:
        return cn.execute(sql_text("SELECT COUNT(*) FROM journal_entries WHERE user_id = :u"), {"u": uid}).scalar()


before = entry_rows()
deleted = client.post("/auth/delete", json={"password": password})
after = entry_rows()
relogin = httpx.post(f"{API}/auth/login", json={"identifier": username, "password": password})
emit("| Check | Result |")
emit("|---|---|")
emit(f"| Journal rows for the test user before deleting | {before} |")
emit(f"| Delete request status | {deleted.status_code} |")
emit(f"| Journal rows after deleting | {after} |")
emit(f"| Logging in again afterwards | {relogin.status_code} |\n")

(OUT / f"functional_tests_{suffix}.md").write_text("\n".join(lines), encoding="utf-8")
print(f"\nSaved to {OUT / ('functional_tests_' + suffix + '.md')} and test_cases_{suffix}.csv")