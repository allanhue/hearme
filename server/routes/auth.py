from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy import select
from sqlalchemy.orm import Session

from database import get_db
from guard import current_user
from models.user import User
from schemas.auth import LoginIn, MeOut, PasswordIn, RegisterIn
from secure import check_password, end_session, hash_password, start_session

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/register", response_model=MeOut, status_code=201)
def register(data: RegisterIn, response: Response, db: Session = Depends(get_db)):
    if db.scalar(select(User).where(User.username == data.username)):
        raise HTTPException(409, "That username is taken")
    if db.scalar(select(User).where(User.email == data.email)):
        raise HTTPException(409, "An account with that email already exists")

    user = User(
        username=data.username,
        email=data.email,
        password_hash=hash_password(data.password),
        role="youth",  # never taken from the client
        age_band=data.age_band,
        consent=data.consent,
        guardian_consent=data.guardian_consent,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    start_session(response, user)
    return user


@router.post("/login", response_model=MeOut)
def login(data: LoginIn, response: Response, db: Session = Depends(get_db)):
    ident = data.identifier.strip().lower()
    column = User.email if "@" in ident else User.username
    user = db.scalar(select(User).where(column == ident))
    if not user or not check_password(data.password, user.password_hash):
        raise HTTPException(401, "Invalid username/email or password")

    if not user.is_active:  # signing in reactivates a deactivated account
        user.is_active = True
        user.deactivated_at = None
        db.commit()

    start_session(response, user)
    return user


@router.post("/logout", status_code=204)
def logout(response: Response):
    end_session(response)


@router.get("/me", response_model=MeOut)
def me(user: User = Depends(current_user)):
    return user


@router.post("/deactivate", status_code=204)
def deactivate(
    data: PasswordIn,
    response: Response,
    user: User = Depends(current_user),
    db: Session = Depends(get_db),
):
    if not check_password(data.password, user.password_hash):
        raise HTTPException(401, "Incorrect password")
    user.is_active = False
    user.deactivated_at = datetime.now(timezone.utc)
    db.commit()
    end_session(response)


@router.post("/delete", status_code=204)
def delete_account(
    data: PasswordIn,
    response: Response,
    user: User = Depends(current_user),
    db: Session = Depends(get_db),
):
    if not check_password(data.password, user.password_hash):
        raise HTTPException(401, "Incorrect password")
    db.delete(user)  # check-ins/journal cascade is added in Step 4
    db.commit()
    end_session(response)