from datetime import datetime

from pydantic import BaseModel, Field


class PostIn(BaseModel):
    title: str = Field(min_length=1, max_length=140)
    body: str = Field(default="", max_length=5000)
    group: str
    mood: int | None = Field(default=None, ge=1, le=5)


class PublishIn(BaseModel):
    title: str = Field(min_length=1, max_length=140)
    group: str
    body: str | None = Field(default=None, max_length=5000)  # lets the user edit before posting


class RepostIn(BaseModel):
    note: str = Field(default="", max_length=1000)


class CommentIn(BaseModel):
    body: str = Field(min_length=1, max_length=2000)
    parent_id: str | None = None


class ReportIn(BaseModel):
    reason: str = Field(min_length=1, max_length=200)


class RepostOut(BaseModel):
    id: str
    title: str
    body: str
    author: str
    group_slug: str


class PostOut(BaseModel):
    id: str
    title: str
    body: str
    group_slug: str
    group_name: str
    author: str
    created_at: datetime
    upvotes: int
    comments: int
    upvoted: bool
    is_mine: bool
    mood: int | None = None
    is_repost: bool = False
    repost_of: RepostOut | None = None
    needs_support: bool = False


class CommentOut(BaseModel):
    id: str
    post_id: str
    parent_id: str | None
    body: str
    author: str
    created_at: datetime
    upvotes: int
    upvoted: bool
    is_mine: bool


class GroupOut(BaseModel):
    slug: str
    name: str
    description: str
    followers: int
    following: bool


class ProfileOut(BaseModel):
    username: str
    Hearts: int
    joined: datetime
    posts: int
    comments: int
    followers: int
    following: int
    is_me: bool
    is_following: bool