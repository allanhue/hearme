# Hear Me: Developer Guide

**Version:** 0.1 (prototype)  
**Status:** In development

## Project overview

Hear Me is a pseudonymous wellness application for Kenyan youth. It provides mood check-ins, private journal entries and wellbeing resources. The prototype also explores whether language features and behavioural patterns can help identify possible distress trends.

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
    secure.py           Password hashing and session token helpers
    guard.py            Authentication and role guards
    routes/             API route modules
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

Check the backend:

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

Additional check-in, journal and dashboard routes are planned or under development.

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

Registration and login create a signed HTTP-only session cookie named `session`.

The frontend uses the session for routing, while the backend verifies the cookie before allowing protected operations.

The expected roles are:

- `youth`
- `counsellor`
- `researcher`
- `admin`

Role checks must always be enforced by the backend.

## Planned features

- Youth check-in and journal APIs
- Journal and check-in database relationships
- Aggregated counsellor dashboard
- Multilingual distress analysis
- BERT-based text embeddings
- K-Means behavioural clustering
- Fusion model evaluation
- Privacy, consent and data-retention improvements

## Roadmap

| Phase | Work | Status |
|---|---|---|
| 1 | Next.js application and FastAPI server skeleton | In progress |
| 2 | PostgreSQL connection and health endpoint | In progress |
| 3 | Pseudonymous registration, login and account actions | Implemented |
| 4 | Mood check-in API and youth interface | Planned |
| 5 | Journal storage and private entry API | Planned |
| 6 | Text preprocessing and multilingual BERT analysis | Planned |
| 7 | Behavioural feature extraction and K-Means clustering | Planned |
| 8 | Combined model and evaluation | Planned |
| 9 | Staff dashboard and aggregated reporting | Planned |
| 10 | Crisis resources, ethics review and final testing | Planned |

## Verification before a pull request

Run the frontend checks:

```powershell
npm run lint
npm run build
```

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
