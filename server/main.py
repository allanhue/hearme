from pathlib import Path

from dotenv import load_dotenv

load_dotenv(Path(__file__).parent / ".env")

import os  # noqa: E402

from fastapi import FastAPI, Request  # noqa: E402
from fastapi.exceptions import RequestValidationError  # noqa: E402
from fastapi.middleware.cors import CORSMiddleware  # noqa: E402
from fastapi.responses import JSONResponse  # noqa: E402
from starlette.exceptions import HTTPException as StarletteHTTPException  # noqa: E402

import models  # noqa: E402,F401 
from database import Base, engine  # noqa: E402
from routes import auth, community, dashboard, health, youth  # noqa: E402

app = FastAPI(title="Hear Me API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[os.getenv("FRONTEND_ORIGIN", "http://localhost:3000")],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# The frontend reads { message }, not FastAPI's default { detail }
@app.exception_handler(StarletteHTTPException)
async def http_error(request: Request, exc: StarletteHTTPException):
    return JSONResponse({"message": str(exc.detail)}, status_code=exc.status_code)


@app.exception_handler(RequestValidationError)
async def validation_error(request: Request, exc: RequestValidationError):
    msg = exc.errors()[0].get("msg", "Invalid input").removeprefix("Value error, ")
    return JSONResponse({"message": msg}, status_code=422)


Base.metadata.create_all(bind=engine)

if os.getenv("ENABLE_MODEL") == "1":
    from ml import bert_encoder

    bert_encoder._bundle()  # load once at startup

community.seed_groups()

app.include_router(community.router)
app.include_router(health.router)
app.include_router(auth.router)
app.include_router(youth.router)
app.include_router(dashboard.router)
