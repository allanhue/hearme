import re

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from database import SessionLocal, get_db
from guard import require_roles
from ml.baseline import analyze
from models.community import (
    Comment, CommentVote, FollowGroup, FollowUser, Group, Post, PostVote, Report,
)
from models.user import User
from models.youth import JournalEntry
from schemas.community import (
    CommentIn, CommentOut, GroupOut, PostIn, PostOut, ProfileOut, PublishIn,
    ReportIn, RepostIn, RepostOut,
)

router = APIRouter(tags=["community"])
member = require_roles("youth", "admin")  # counsellors/researchers never browse the feed

GROUPS = [
    ("general", "General", "Anything on your mind"),
    ("school", "School & Campus", "Exams, deadlines and campus life"),
    ("stress", "Stress & Anxiety", "When your mind won't slow down"),
    ("relationships", "Relationships", "Family, friends and love"),
    ("work", "Work & Money", "Jobs, hustle and finances"),
    ("faith", "Faith & Hope", "Strength, purpose and belief"),
    ("wins", "Small Wins", "Celebrate the good days"),
]


def seed_groups() -> None:
    with SessionLocal() as db:
        have = set(db.scalars(select(Group.slug)))
        for slug, name, desc in GROUPS:
            if slug not in have:
                db.add(Group(slug=slug, name=name, description=desc))
        db.commit()


# ---------- helpers ----------
def audience_of(user: User) -> str:
    return "minor" if user.age_band == "13-17" else "adult"


_EMAIL = re.compile(r"[\w.+-]+@[\w-]+\.[\w.]+")
_PHONE = re.compile(r"\+?\d[\d\s\-]{7,}\d")


def clean(text: str | None) -> str:
    text = (text or "").strip()
    has_phone = any(len(re.sub(r"\D", "", m.group())) >= 9 for m in _PHONE.finditer(text))
    if has_phone or _EMAIL.search(text):
        raise HTTPException(422, "For your safety, please don't share phone numbers or email addresses")
    return text


def _n(db: Session, stmt) -> int:
    return db.scalar(stmt) or 0


def _group(db: Session, slug: str) -> Group:
    g = db.get(Group, slug)
    if not g:
        raise HTTPException(404, "Group not found")
    return g


def _visible_post(db: Session, user: User, post_id: str) -> Post:
    p = db.get(Post, post_id)
    if not p or p.is_hidden or p.audience != audience_of(user):
        raise HTTPException(404, "Post not found")
    return p


def _member(db: Session, me: User, username: str) -> User:
    target = db.scalar(select(User).where(User.username == username.lower(), User.is_active.is_(True)))
    if not target or audience_of(target) != audience_of(me):
        raise HTTPException(404, "User not found")
    return target


def _posts_out(db: Session, me: User, posts: list[Post]) -> list[PostOut]:
    if not posts:
        return []
    ids = [p.id for p in posts]
    upvotes = dict(db.execute(
        select(PostVote.post_id, func.count()).where(PostVote.post_id.in_(ids)).group_by(PostVote.post_id)
    ).all())
    comments = dict(db.execute(
        select(Comment.post_id, func.count())
        .where(Comment.post_id.in_(ids), Comment.is_hidden.is_(False)).group_by(Comment.post_id)
    ).all())
    mine = set(db.scalars(select(PostVote.post_id).where(PostVote.user_id == me.id, PostVote.post_id.in_(ids))))
    orig_ids = {p.repost_of_id for p in posts if p.repost_of_id}
    originals = {
        o.id: o for o in db.scalars(select(Post).where(Post.id.in_(orig_ids), Post.is_hidden.is_(False)))
    } if orig_ids else {}
    uids = {p.user_id for p in posts} | {o.user_id for o in originals.values()}
    names = dict(db.execute(select(User.id, User.username).where(User.id.in_(uids))).all())
    group_names = dict(db.execute(select(Group.slug, Group.name)).all())

    out = []
    for p in posts:
        o = originals.get(p.repost_of_id) if p.repost_of_id else None
        out.append(PostOut(
            id=p.id, title=p.title, body=p.body, group_slug=p.group_slug,
            group_name=group_names.get(p.group_slug, p.group_slug),
            author=names.get(p.user_id, "deleted"), created_at=p.created_at,
            upvotes=upvotes.get(p.id, 0), comments=comments.get(p.id, 0),
            upvoted=p.id in mine, is_mine=p.user_id == me.id, mood=p.mood,
            is_repost=p.repost_of_id is not None,
            repost_of=RepostOut(
                id=o.id, title=o.title, body=o.body[:300],
                author=names.get(o.user_id, "deleted"), group_slug=o.group_slug,
            ) if o else None,
        ))
    return out


def _comments_out(db: Session, me: User, rows: list[Comment]) -> list[CommentOut]:
    if not rows:
        return []
    ids = [c.id for c in rows]
    ups = dict(db.execute(
        select(CommentVote.comment_id, func.count())
        .where(CommentVote.comment_id.in_(ids)).group_by(CommentVote.comment_id)
    ).all())
    mine = set(db.scalars(
        select(CommentVote.comment_id).where(CommentVote.user_id == me.id, CommentVote.comment_id.in_(ids))
    ))
    names = dict(db.execute(select(User.id, User.username).where(User.id.in_({c.user_id for c in rows}))).all())
    return [
        CommentOut(
            id=c.id, post_id=c.post_id, parent_id=c.parent_id, body=c.body,
            author=names.get(c.user_id, "deleted"), created_at=c.created_at,
            upvotes=ups.get(c.id, 0), upvoted=c.id in mine, is_mine=c.user_id == me.id,
        )
        for c in rows
    ]


# ---------- groups ----------
@router.get("/groups", response_model=list[GroupOut])
def list_groups(user: User = Depends(member), db: Session = Depends(get_db)):
    counts = dict(db.execute(
        select(FollowGroup.group_slug, func.count()).group_by(FollowGroup.group_slug)
    ).all())
    mine = set(db.scalars(select(FollowGroup.group_slug).where(FollowGroup.user_id == user.id)))
    return [
        GroupOut(slug=g.slug, name=g.name, description=g.description,
                 followers=counts.get(g.slug, 0), following=g.slug in mine)
        for g in db.scalars(select(Group).order_by(Group.name))
    ]


@router.post("/groups/{slug}/follow")
def follow_group(slug: str, user: User = Depends(member), db: Session = Depends(get_db)):
    _group(db, slug)
    row = db.get(FollowGroup, (user.id, slug))
    if row:
        db.delete(row)
    else:
        db.add(FollowGroup(user_id=user.id, group_slug=slug))
    db.commit()
    return {
        "following": row is None,
        "followers": _n(db, select(func.count()).select_from(FollowGroup).where(FollowGroup.group_slug == slug)),
    }


# ---------- posts ----------
@router.get("/posts", response_model=list[PostOut])
def list_posts(
    feed: str = "all",
    group: str | None = None,
    offset: int = 0,
    limit: int = Query(30, le=50),
    user: User = Depends(member),
    db: Session = Depends(get_db),
):
    stmt = select(Post).where(Post.is_hidden.is_(False), Post.audience == audience_of(user))
    if group:
        stmt = stmt.where(Post.group_slug == group)
    if feed == "following":
        people = select(FollowUser.followed_id).where(FollowUser.follower_id == user.id)
        groups = select(FollowGroup.group_slug).where(FollowGroup.user_id == user.id)
        stmt = stmt.where(or_(Post.user_id.in_(people), Post.group_slug.in_(groups)))
    posts = db.scalars(stmt.order_by(Post.created_at.desc()).offset(offset).limit(limit)).all()
    return _posts_out(db, user, list(posts))


@router.post("/posts", response_model=PostOut, status_code=201)
def create_post(data: PostIn, user: User = Depends(member), db: Session = Depends(get_db)):
    _group(db, data.group)
    title, body = clean(data.title), clean(data.body)
    analysis = analyze(f"{title}. {body}")
    post = Post(
        user_id=user.id, group_slug=data.group, title=title, body=body, mood=data.mood,
        audience=audience_of(user), analysis=analysis,
    )
    db.add(post)
    db.commit()
    db.refresh(post)
    out = _posts_out(db, user, [post])[0]
    out.needs_support = bool(analysis["distress_flag"])
    return out


@router.get("/posts/{post_id}", response_model=PostOut)
def get_post(post_id: str, user: User = Depends(member), db: Session = Depends(get_db)):
    return _posts_out(db, user, [_visible_post(db, user, post_id)])[0]


@router.delete("/posts/{post_id}", status_code=204)
def delete_post(post_id: str, user: User = Depends(member), db: Session = Depends(get_db)):
    post = db.get(Post, post_id)
    if not post or post.user_id != user.id:
        raise HTTPException(404, "Post not found")
    db.delete(post)
    db.commit()


@router.post("/posts/{post_id}/upvote")
def upvote_post(post_id: str, user: User = Depends(member), db: Session = Depends(get_db)):
    post = _visible_post(db, user, post_id)
    if post.user_id == user.id:
        raise HTTPException(400, "You can't upvote your own post")
    vote = db.get(PostVote, (user.id, post_id))
    if vote:
        db.delete(vote)
    else:
        db.add(PostVote(user_id=user.id, post_id=post_id))
    db.commit()
    count = _n(db, select(func.count()).select_from(PostVote).where(PostVote.post_id == post_id))
    return {"upvoted": vote is None, "upvotes": count}


@router.post("/posts/{post_id}/repost", response_model=PostOut, status_code=201)
def repost(post_id: str, data: RepostIn, user: User = Depends(member), db: Session = Depends(get_db)):
    orig = _visible_post(db, user, post_id)
    if orig.repost_of_id:
        raise HTTPException(400, "Repost the original post instead")
    if orig.user_id == user.id:
        raise HTTPException(400, "You can't repost your own post")
    note = clean(data.note)
    post = Post(
        user_id=user.id, group_slug=orig.group_slug, title="", body=note, repost_of_id=orig.id,
        audience=audience_of(user), analysis=analyze(note) if note else None,
    )
    db.add(post)
    db.commit()
    db.refresh(post)
    return _posts_out(db, user, [post])[0]


# ---------- comments ----------
@router.get("/posts/{post_id}/comments", response_model=list[CommentOut])
def list_comments(post_id: str, user: User = Depends(member), db: Session = Depends(get_db)):
    _visible_post(db, user, post_id)
    rows = db.scalars(
        select(Comment).where(Comment.post_id == post_id, Comment.is_hidden.is_(False))
        .order_by(Comment.created_at)
    ).all()
    return _comments_out(db, user, list(rows))


@router.post("/posts/{post_id}/comments", response_model=CommentOut, status_code=201)
def create_comment(post_id: str, data: CommentIn, user: User = Depends(member), db: Session = Depends(get_db)):
    _visible_post(db, user, post_id)
    if data.parent_id:
        parent = db.get(Comment, data.parent_id)
        if not parent or parent.post_id != post_id or parent.is_hidden:
            raise HTTPException(404, "Comment not found")
    body = clean(data.body)
    if not body:
        raise HTTPException(422, "Write something first")
    comment = Comment(post_id=post_id, user_id=user.id, parent_id=data.parent_id, body=body, analysis=analyze(body))
    db.add(comment)
    db.commit()
    db.refresh(comment)
    return _comments_out(db, user, [comment])[0]


@router.delete("/comments/{comment_id}", status_code=204)
def delete_comment(comment_id: str, user: User = Depends(member), db: Session = Depends(get_db)):
    c = db.get(Comment, comment_id)
    if not c or c.user_id != user.id:
        raise HTTPException(404, "Comment not found")
    db.delete(c)
    db.commit()


@router.post("/comments/{comment_id}/upvote")
def upvote_comment(comment_id: str, user: User = Depends(member), db: Session = Depends(get_db)):
    c = db.get(Comment, comment_id)
    if not c or c.is_hidden:
        raise HTTPException(404, "Comment not found")
    _visible_post(db, user, c.post_id)
    if c.user_id == user.id:
        raise HTTPException(400, "You can't upvote your own comment")
    vote = db.get(CommentVote, (user.id, comment_id))
    if vote:
        db.delete(vote)
    else:
        db.add(CommentVote(user_id=user.id, comment_id=comment_id))
    db.commit()
    count = _n(db, select(func.count()).select_from(CommentVote).where(CommentVote.comment_id == comment_id))
    return {"upvoted": vote is None, "upvotes": count}


# ---------- reports ----------
def _report(db: Session, user: User, kind: str, model, target_id: str, reason: str) -> None:
    target = db.get(model, target_id)
    if not target or target.is_hidden:
        raise HTTPException(404, "Not found")
    already = db.scalar(select(Report.id).where(
        Report.reporter_id == user.id, Report.target_type == kind, Report.target_id == target_id
    ))
    if not already:
        db.add(Report(reporter_id=user.id, target_type=kind, target_id=target_id, reason=reason.strip()[:200]))
        db.flush()
        total = _n(db, select(func.count()).select_from(Report).where(
            Report.target_type == kind, Report.target_id == target_id
        ))
        if total >= 3:  # auto-hide until a person reviews it
            target.is_hidden = True
    db.commit()


@router.post("/posts/{post_id}/report", status_code=204)
def report_post(post_id: str, data: ReportIn, user: User = Depends(member), db: Session = Depends(get_db)):
    _report(db, user, "posts", Post, post_id, data.reason)


@router.post("/comments/{comment_id}/report", status_code=204)
def report_comment(comment_id: str, data: ReportIn, user: User = Depends(member), db: Session = Depends(get_db)):
    _report(db, user, "comments", Comment, comment_id, data.reason)


# ---------- people and profiles ----------
@router.get("/users/{username}", response_model=ProfileOut)
def profile(username: str, user: User = Depends(member), db: Session = Depends(get_db)):
    t = _member(db, user, username)
    post_votes = _n(db, select(func.count()).select_from(PostVote)
                    .join(Post, Post.id == PostVote.post_id).where(Post.user_id == t.id))
    comment_votes = _n(db, select(func.count()).select_from(CommentVote)
                       .join(Comment, Comment.id == CommentVote.comment_id).where(Comment.user_id == t.id))
    return ProfileOut(
        username=t.username,
        Hearts=post_votes + 2 * comment_votes,  # helping others (comments) counts double
        joined=t.created_at,
        posts=_n(db, select(func.count()).select_from(Post).where(Post.user_id == t.id, Post.is_hidden.is_(False))),
        comments=_n(db, select(func.count()).select_from(Comment).where(Comment.user_id == t.id, Comment.is_hidden.is_(False))),
        followers=_n(db, select(func.count()).select_from(FollowUser).where(FollowUser.followed_id == t.id)),
        following=_n(db, select(func.count()).select_from(FollowUser).where(FollowUser.follower_id == t.id)),
        is_me=t.id == user.id,
        is_following=db.get(FollowUser, (user.id, t.id)) is not None,
    )


@router.get("/users/{username}/posts", response_model=list[PostOut])
def user_posts(username: str, user: User = Depends(member), db: Session = Depends(get_db)):
    t = _member(db, user, username)
    posts = db.scalars(
        select(Post).where(Post.user_id == t.id, Post.is_hidden.is_(False)).order_by(Post.created_at.desc()).limit(50)
    ).all()
    return _posts_out(db, user, list(posts))


@router.post("/users/{username}/follow")
def follow_user(username: str, user: User = Depends(member), db: Session = Depends(get_db)):
    t = _member(db, user, username)
    if t.id == user.id:
        raise HTTPException(400, "You can't follow yourself")
    row = db.get(FollowUser, (user.id, t.id))
    if row:
        db.delete(row)
    else:
        db.add(FollowUser(follower_id=user.id, followed_id=t.id))
    db.commit()
    return {
        "following": row is None,
        "followers": _n(db, select(func.count()).select_from(FollowUser).where(FollowUser.followed_id == t.id)),
    }


# ---------- journal draft -> post ----------
@router.post("/journal/{entry_id}/publish", response_model=PostOut, status_code=201)
def publish_journal(entry_id: str, data: PublishIn, user: User = Depends(member), db: Session = Depends(get_db)):
    entry = db.get(JournalEntry, entry_id)
    if not entry or entry.user_id != user.id:
        raise HTTPException(404, "Entry not found")
    if entry.posted_post_id:
        raise HTTPException(409, "This entry is already posted")
    _group(db, data.group)
    title = clean(data.title)
    body = clean(data.body if data.body is not None else entry.text)
    post = Post(
        user_id=user.id, group_slug=data.group, title=title, body=body,
        audience=audience_of(user), analysis=analyze(f"{title}. {body}"),
    )
    db.add(post)
    db.flush()
    entry.posted_post_id = post.id
    db.commit()
    db.refresh(post)
    out = _posts_out(db, user, [post])[0]
    out.needs_support = bool(post.analysis and post.analysis["distress_flag"])
    return out