from fastapi import Depends, HTTPException, Request
from sqlalchemy.orm import Session

from database import get_db
from models.user import User
from secure import read_token


def current_user(request: Request, db: Session = Depends(get_db)) -> User:
    token = request.cookies.get("session")
    data = read_token(token) if token else None
    user = db.get(User, data["sub"]) if data else None
    if not user or not user.is_active:
        raise HTTPException(401, "Not signed in")
    return user


def require_roles(*roles: str):
    def check(user: User = Depends(current_user)) -> User:
        if user.role not in roles:
            raise HTTPException(403, "You do not have access to this")
        return user

    return check