# System facts
_Generated 2026-12-22 14:43_

## Environment
- Python: 3.11.9
- OS: Windows-10-10.0.26100-SP0 (AMD64)
- CPU: Intel64 Family 6 Model 78 Stepping 3, GenuineIntel, logical cores: 4
- RAM / hosting plan / database region: fill in by hand

## Software versions
| Package | Version |
|---|---|
| fastapi | 0.165.1 |
| uvicorn | 0.55.0 |
| starlette | 1.10.0 |
| pydantic | 2.14.4 |
| sqlalchemy | 2.1.9 |
| psycopg2-binary | 2.9.13 |
| argon2-cffi | 25.1.0 |
| pyjwt | 2.15.1 |
| email-validator | 2.4.0 |
| torch | 2.16.0+cpu |
| transformers | 5.27.1 |
| scikit-learn | 1.9.1 |
| pandas | 3.1.2 |

## Database
- Server: PostgreSQL 18.7 (70668ff2) on aarch64-unknown-linux-gnu, compiled by gcc (Ubuntu 13.3.0-6ubuntu2~24.04.2) 13.3.0, 64-bit

| Table | Rows |
|---|---|
| checkins | 2 |
| comment_votes | 0 |
| comments | 1 |
| follow_groups | 10 |
| follow_users | 0 |
| groups | 7 |
| journal_entries | 2 |
| post_votes | 5 |
| posts | 22 |
| reports | 0 |
| users | 10 |

## Components
- Client: Next.js (App Router), React, Tailwind CSS
- API: FastAPI served by uvicorn; JSON over HTTP; JWT session in an HTTP-only cookie
- Database: Neon serverless PostgreSQL, accessed through SQLAlchemy
- Analyser: ml/baseline.py, called in-process by the API (no separate model service)
- Optional trained model: loaded once at startup when ENABLE_MODEL=1 (ml/bert_encoder.py)

## Endpoints
| Method | Path | Access | Request body | Response |
|---|---|---|---|---|
| POST | /auth/deactivate | - | PasswordIn | 204  |
| POST | /auth/delete | - | PasswordIn | 204  |
| POST | /auth/login | - | LoginIn | 200 MeOut |
| POST | /auth/logout | - | - | 204  |
| GET | /auth/me | - | - | 200 MeOut |
| POST | /auth/register | - | RegisterIn | 201 MeOut |
| POST | /checkins | - | CheckinIn | 201 CheckinOut |
| DELETE | /comments/{comment_id} | - | - | 204  |
| POST | /comments/{comment_id}/report | - | ReportIn | 204  |
| POST | /comments/{comment_id}/upvote | - | - | 200  |
| GET | /dashboard/clusters | - | - | 200  |
| GET | /dashboard/models | - | - | 200  |
| GET | /dashboard/sentiment | - | - | 200  |
| GET | /groups | - | - | 200 list[GroupOut] |
| POST | /groups/{slug}/follow | - | - | 200  |
| GET | /health | - | - | 200  |
| GET | /journal | - | - | 200 list[JournalOut] |
| POST | /journal | - | JournalIn | 201 JournalOut |
| DELETE | /journal/{entry_id} | - | - | 204  |
| POST | /journal/{entry_id}/publish | - | PublishIn | 201 PostOut |
| GET | /posts | - | - | 200 list[PostOut] |
| POST | /posts | - | PostIn | 201 PostOut |
| GET | /posts/{post_id} | - | - | 200 PostOut |
| DELETE | /posts/{post_id} | - | - | 204  |
| GET | /posts/{post_id}/comments | - | - | 200 list[CommentOut] |
| POST | /posts/{post_id}/comments | - | CommentIn | 201 CommentOut |
| POST | /posts/{post_id}/report | - | ReportIn | 204  |
| POST | /posts/{post_id}/repost | - | RepostIn | 201 PostOut |
| POST | /posts/{post_id}/upvote | - | - | 200  |
| GET | /users/{username} | - | - | 200 ProfileOut |
| POST | /users/{username}/follow | - | - | 200  |
| GET | /users/{username}/posts | - | - | 200 list[PostOut] |

## Keyword analyser (always on)
- File: baseline.py, 3428 bytes, modified 2026-12-19
- Version: sha256 d7bb99329570, git commit 56311e3
- Lexicon sizes: 24 negative words, 14 positive words, 17 crisis phrases
- The support-link flag (distress_flag) comes only from these keyword rules.

## Trained model (run 20261219-144441)
```json
{
  "run_id": "20261219-144441",
  "encoder": "Davlan/afro-xlmr-base",
  "encoder_frozen": true,
  "head": "logistic regression",
  "task": "Swahili negative sentiment (AfriSenti tweets; a sentiment proxy, not clinical distress)",
  "classes": [
    "not_negative",
    "negative"
  ],
  "positive_class": "negative",
  "seed": 42,
  "created": "2026-12-19T14:45:17",
  "datasets": [
    "afrisenti_swa"
  ],
  "rows": {
    "total": 2999,
    "train": 2099,
    "validation": 450,
    "test": 450
  },
  "chosen_C": {
    "tfidf": 0.1,
    "bert_text": 1.0
  },
  "versions": {
    "scikit-learn": "1.9.1",
    "torch": "2.16.0+cpu",
    "transformers": "5.27.1",
    "pandas": "3.1.2",
    "numpy": "2.4.6"
  },
  "hardware": {
    "platform": "Windows-10-10.0.26100-SP0",
    "cpu_cores": 4,
    "gpu": false
  },
  "seconds": {
    "encoding": 0.0,
    "total": 36.5
  }
}
```
| File | Size (MB) |
|---|---|
| meta.json | 0.00 |
| metrics.json | 0.00 |
| predictions_test.csv | 0.02 |
| report.md | 0.00 |
| split_counts.csv | 0.00 |
| text_clf.joblib | 0.02 |

The encoder weights are downloaded from the Hugging Face Hub and cached on first use; only the classification head is stored in the run folder.