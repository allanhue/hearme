from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from database import get_db
from guard import require_roles
from ml.baseline import analyze
from models.user import User
from models.youth import Checkin, JournalEntry
from schemas.youth import CheckinIn, CheckinOut, JournalIn, JournalOut

router = APIRouter(tags=["youth"])
youth_only = require_roles("youth", "admin")

# Pre-defined replies only. The model's output is never shown to the user as a label.
SUPPORT = {
    1: "Pole sana. Today sounds really heavy, and thank you for being honest about it. You don't have to carry this alone. Reaching out to someone you trust can help.",
    2: "Sounds like things are tough right now. That's okay to feel, and checking in was a good step. Is there someone you could talk to today?",
    3: "Thanks for checking in. Okay days count too, and noticing how you feel is a good habit.",
    4: "Glad to hear you're feeling good. Hold on to what's going well, and come back any time.",
    5: "Great to hear! Enjoy it, and thanks for sharing.",
}


@router.post("/checkins", response_model=CheckinOut, status_code=201)
def create_checkin(data: CheckinIn, user: User = Depends(youth_only), db: Session = Depends(get_db)):
    text = (data.text or "").strip() or None
    analysis = analyze(text) if text else None
    db.add(Checkin(user_id=user.id, mood=data.mood, text=text, analysis=analysis))
    db.commit()
    return {"analysis": analysis, "support_message": SUPPORT[data.mood]}


@router.get("/journal", response_model=list[JournalOut])
def list_journal(user: User = Depends(youth_only), db: Session = Depends(get_db)):
    stmt = (
        select(JournalEntry)
        .where(JournalEntry.user_id == user.id)  # users only ever see their own entries
        .order_by(JournalEntry.created_at.desc())
        .limit(200)
    )
    return db.scalars(stmt).all()


@router.post("/journal", response_model=JournalOut, status_code=201)
def create_journal(data: JournalIn, user: User = Depends(youth_only), db: Session = Depends(get_db)):
    text = data.text.strip()
    if not text:
        raise HTTPException(422, "Write something first")
    entry = JournalEntry(user_id=user.id, text=text, analysis=analyze(text))
    db.add(entry)
    db.commit()
    db.refresh(entry)
    return entry

@router.delete("/journal/{entry_id}", status_code=204)
def delete_journal(entry_id: str, user: User = Depends(youth_only), db: Session = Depends(get_db)):
    entry = db.get(JournalEntry, entry_id)
    if not entry or entry.user_id != user.id:
        raise HTTPException(404, "Entry not found")
    db.delete(entry)
    db.commit()