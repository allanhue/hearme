# Hear Me: Developer Guide

**Version:** 0.1 (prototype)  
**Status:** In development

## Project overview

Hear Me is a pseudonymous wellbeing and peer-support application for Kenyan youth. It provides mood check-ins, private journal entries, wellbeing resources, and a community feed with groups, posts, comments, and member profiles. Community posts and comments are shown under a username to members in the same age group. Journal entries remain private; publishing a draft creates a separate community post from it.

This project is a research and capstone prototype. It must not be presented as a clinical diagnosis or replace professional mental-health support.

## Technology

| Part | Technology |
|---|---|
| Frontend | Next.js 16, React 19, TypeScript, Tailwind CSS |
| Backend | Python, FastAPI |
| Database | PostgreSQL through SQLAlchemy |
| Authentication | HTTP-only session cookie and signed JWT |
| Planned analysis | BERT embeddings, behavioural features, K-Means and fusion classification |

## Repository structure

```text
hearme/
  app/                  Next.js pages, components and UI views
  server/
    main.py             FastAPI application and router setup
    database.py         Database engine and session handling
    secure.py           Password hashing, session tokens and cookie settings
    guard.py            Authentication and role guards
    routes/             Auth, youth, community, health and dashboard routes
    models/             SQLAlchemy models
    schemas/            Pydantic request and response models
    requirements.txt    Python dependencies
    .env                Local backend environment variables
  middleware.ts         Frontend route protection
  package.json          Frontend scripts and dependencies
```

## Prerequisites

Install:

- Node.js and npm
- Python 3.11 or newer
- PostgreSQL access or a Neon PostgreSQL database

## Start the frontend

From the repository root:

```powershell
npm install
npm run dev
```

The frontend normally runs at:

```text
http://localhost:3000
```

The frontend API base URL is `NEXT_PUBLIC_API_URL`. Its fallback is `http://localhost:8000`.

## Start the backend

Open a terminal in the backend directory:

```powershell
cd C:\hearme\server
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

Create or verify `server/.env`:

```dotenv
DATABASE_URL=postgresql://USER:PASSWORD@HOST/DBNAME?sslmode=require
FRONTEND_ORIGIN=http://localhost:3000
SECRET_KEY=replace-with-a-long-random-secret
SESSION_DAYS=7
COOKIE_SECURE=false
```

For production, configure the backend environment with the exact deployed frontend origin (scheme and hostname only, with no trailing slash) and set `COOKIE_SECURE=true`. The session cookie is issued with `Secure`, `HttpOnly`, and `SameSite=None`.

In production, the frontend sends API requests to its own `/api` path. The Next.js rewrite proxies these requests to `BACKEND_URL` (or `NEXT_PUBLIC_API_URL` as a fallback), so the browser stores the session cookie on the frontend origin and the frontend route middleware can read it. Configure the backend URL as an origin without a trailing slash. Locally, `NEXT_PUBLIC_API_URL` can point directly to `http://localhost:8000`.

CORS must allow the exact frontend origin and credentials; do not use a wildcard origin with credentials. Never put real secrets in documentation or commit `.env` files.

Generate a local secret key:

```powershell
python -c "import secrets; print(secrets.token_urlsafe(48))"
```

Start FastAPI:

```powershell
uvicorn main:app --reload --port 8000
```

The API is available at:

```text
http://localhost:8000
```

The API does not define a root (`/`) route, so opening the base URL may return 404. Check the backend using:

```text
http://localhost:8000/health
```

Interactive API documentation is available at:

```text
http://localhost:8000/docs
```

## Run the complete application

Use two terminals:

```powershell
# Terminal 1: backend
cd C:\hearme\server
.\venv\Scripts\Activate.ps1
uvicorn main:app --reload --port 8000
```

```powershell
# Terminal 2: frontend
cd C:\hearme
npm run dev
```

Then open `http://localhost:3000`.

## Available API areas

| Area | Main routes |
|---|---|
| Health | `GET /health` |
| Authentication | `POST /auth/register`, `POST /auth/login`, `POST /auth/logout`, `GET /auth/me` |
| Account | `POST /auth/deactivate`, `POST /auth/delete` |
| Check-ins | `POST /checkins` |
| Private journal | `GET/POST /journal`, `DELETE /journal/{entry_id}` |
| Community | Groups, feed/posts, comments, reposts, votes, reports, follows and member profiles under `/groups`, `/posts`, `/comments`, and `/users` |
| Journal publishing | `POST /journal/{entry_id}/publish` |
| Staff dashboard | `GET /dashboard/sentiment`, `/dashboard/clusters`, `/dashboard/models` |

The clusters and models endpoints are placeholders and currently return 404 until those analyses are implemented. The sentiment endpoint aggregates analyzed entries and does not return results until the configured minimum number of contributors is reached.

## Development conventions

- Keep route modules in `server/routes/`.
- Keep database models in `server/models/`.
- Keep API request and response schemas in `server/schemas/`.
- Keep frontend API calls in `app/lib/api.ts`.
- Keep reusable UI views under `app/ui/`.
- Do not return passwords or password hashes in API responses.
- Do not commit `.env` files or real database credentials.
- Use pseudonymous or synthetic data for local testing.

## Authentication

Registration and login create a signed HTTP-only session cookie named `session`. Local HTTP uses `SameSite=Lax`; when `COOKIE_SECURE=true`, the cookie uses `Secure` and `SameSite=None` for cross-site frontend/API deployments.

The frontend sends requests with credentials enabled. Set `FRONTEND_ORIGIN` to the exact frontend origin and keep CORS credentials enabled. A successful login followed by an unauthenticated `/auth/me` usually means the browser did not send the session cookie; inspect the login response's `Set-Cookie` header and the subsequent request's `Cookie` header.

The frontend uses the session for routing, while the backend verifies the cookie before allowing protected operations. Backend role checks remain authoritative.

The expected roles are:

- `youth`
- `counsellor`
- `researcher`
- `admin`

Role checks must always be enforced by the backend.

## Planned features

- Multilingual transformer-based distress analysis
- BERT-based text embeddings
- K-Means behavioural clustering
- Fusion model evaluation
- Further privacy, consent and data-retention improvements

## Roadmap

| Phase | Work | Status |
|---|---|---|
| 1 | Next.js application and FastAPI server skeleton | Implemented |
| 2 | PostgreSQL connection and health endpoint | Implemented |
| 3 | Pseudonymous registration, login and account actions | Implemented |
| 4 | Mood check-in API and youth interface | Implemented |
| 5 | Private journal storage and draft-to-post publishing | Implemented |
| 6 | Baseline text analysis; multilingual BERT analysis | In progress |
| 7 | Behavioural feature extraction and K-Means clustering | Planned |
| 8 | Combined model and evaluation | Planned |
| 9 | Community features and staff dashboard | In progress; sentiment summary is available, clusters/models are placeholders |
| 10 | Crisis resources, consent, ethics review and final testing | In progress |

## Verification before a pull request

Run the frontend checks:

```powershell
npm run lint
npm run build
```

On Windows, if the installed Next.js Turbopack native binding is unavailable, try `npx next build --webpack`.
In the current environment, that Webpack build passes compilation, TypeScript, and static page generation but exits afterward because the installed Next.js version triggers a security advisory. Upgrade Next.js to a patched release to clear that final build blocker.

Verify the backend:

```powershell
cd C:\hearme\server
.\venv\Scripts\Activate.ps1
uvicorn main:app --reload --port 8000
```

Then confirm:

- `GET /health` returns a successful response.
- Registration and login work with test data.
- Protected routes reject unauthenticated requests.
- Environment secrets are not committed.

## Safety note

Automated distress-related analysis is only a research feature. It must not make clinical decisions or trigger automated actions against an individual. Human review, informed consent and appropriate crisis-response procedures are required before processing real youth data.
