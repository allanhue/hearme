import os
from collections import Counter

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
    by_emotion = Counter(
        max(r.analysis["emotion_probs"], key=r.analysis["emotion_probs"].get)
        for r in rows if r.analysis.get("emotion_probs")
    )

    weekly: dict[str, Counter] = {}
    for r in rows:
        wk = r.created_at.strftime("%G-W%V")
        weekly.setdefault(wk, Counter())[r.analysis.get("sentiment", "neutral")] += 1

    return {
        "total": len(rows),
        "by_sentiment": {k: by_sentiment.get(k, 0) for k in ("positive", "neutral", "negative")},
        "by_lang": dict(by_lang),
        "by_emotion": dict(by_emotion),
        "weekly": [
            {"week": wk, "positive": c["positive"], "neutral": c["neutral"], "negative": c["negative"]}
            for wk, c in sorted(weekly.items())
        ],
    }


@router.get("/clusters")
def clusters(_: User = Depends(staff_only)):
    raise HTTPException(404, "Clusters appear after the K-Means step has been run.")


@router.get("/models")
def models(_: User = Depends(staff_only)):
    raise HTTPException(404, "Model results appear after the models have been trained and evaluated.")