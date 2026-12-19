import json
import os
from collections import Counter
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from database import get_db
from guard import require_roles
from models.user import User
from models.youth import Checkin, JournalEntry
from models.community import Comment, Post


router = APIRouter(prefix="/dashboard", tags=["dashboard"])
staff_only = require_roles("counsellor", "researcher", "admin")

# Privacy: show nothing until enough different people contributed, so a small group can't be singled out.
MIN_USERS = int(os.getenv("DASHBOARD_MIN_USERS", "5"))

ARTIFACTS = Path(__file__).resolve().parents[1] / "artifacts"
MOOD_LABELS = {1: "Very low", 2: "Low", 3: "Okay", 4: "Good", 5: "Great"}



@router.get("/sentiment")
def sentiment(_: User = Depends(staff_only), db: Session = Depends(get_db)):
    rows = []
    for model in (Post, Comment, Checkin):
        rows += db.execute(select(model.user_id, model.created_at, model.analysis)).all()
    rows += db.execute(
        select(JournalEntry.user_id, JournalEntry.created_at, JournalEntry.analysis)
        .where(JournalEntry.posted_post_id.is_(None))
    ).all()
    rows = [r for r in rows if r.analysis]

    if len({r.user_id for r in rows}) < MIN_USERS:
        raise HTTPException(
            404, f"Results appear once at least {MIN_USERS} people have written entries (privacy protection)."
        )

    by_sentiment = Counter(r.analysis.get("sentiment", "neutral") for r in rows)
    by_lang = Counter(r.analysis.get("lang", "en") for r in rows)
    moods = Counter(m for m in [*db.scalars(select(Post.mood)), *db.scalars(select(Checkin.mood))] if m)
    scored = [r for r in rows if r.analysis.get("model_run")]

    weekly: dict[str, Counter] = {}
    for r in rows:
        wk = r.created_at.strftime("%G-W%V")
        weekly.setdefault(wk, Counter())[r.analysis.get("sentiment", "neutral")] += 1

    return {
        "total": len(rows),
        "by_sentiment": {k: by_sentiment.get(k, 0) for k in ("positive", "neutral", "negative")},
        "by_lang": dict(by_lang),
        "by_mood": {label: moods.get(n, 0) for n, label in MOOD_LABELS.items()},
        "model": {
            "scored": len(scored),
            "negative": sum(1 for r in scored if r.analysis.get("model_negative")),
        } if scored else None,
        "weekly": [
            {"week": wk, "positive": c["positive"], "neutral": c["neutral"], "negative": c["negative"]}
            for wk, c in sorted(weekly.items())
        ],
    }


def _latest_run() -> Path:
    try:
        run_id = json.loads((ARTIFACTS / "latest.json").read_text())["run_id"]
        return ARTIFACTS / "runs" / run_id
    except Exception:
        raise HTTPException(404, "Run `python -m ml.train` first. Results appear here after a training run.")


@router.get("/clusters")
def clusters(_: User = Depends(staff_only)):
    f = _latest_run() / "clusters.json"
    if not f.exists():
        raise HTTPException(404, "This run had no behaviour clusters (the datasets need user and timestamp columns).")
    return json.loads(f.read_text())


@router.get("/models")
def models(_: User = Depends(staff_only)):
    m = json.loads((_latest_run() / "metrics.json").read_text())
    rows = [{**{k: r[k] for k in ("accuracy", "precision", "recall", "f1")}, "name": f"{r['name']} [all test rows]"}
            for r in m["all_rows"]]
    rows += [{**{k: r[k] for k in ("accuracy", "precision", "recall", "f1")}, "name": f"{r['name']} [behaviour subset]"}
             for r in m["ablation_subset"]]
    return {"models": rows}
