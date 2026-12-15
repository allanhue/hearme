from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class CheckinIn(BaseModel):
    mood: int = Field(ge=1, le=5)
    text: str | None = Field(default=None, max_length=1000)


class CheckinOut(BaseModel):
    analysis: dict | None = None
    support_message: str


class JournalIn(BaseModel):
    text: str = Field(min_length=1, max_length=5000)


class JournalOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    text: str
    created_at: datetime
    analysis: dict | None = None
    posted_post_id: str | None = None
    