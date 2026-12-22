"""Prints the system facts for the implementation chapter: thesis/out/system_facts.md
Run from server/:  python thesis\\system_facts.py"""
import hashlib
import json
import os
import platform
import subprocess
import sys
from datetime import datetime
from importlib import metadata
from pathlib import Path

from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parents[1]
load_dotenv(ROOT / ".env")
sys.path.insert(0, str(ROOT))

from sqlalchemy import inspect, text  # noqa: E402
from database import engine  # noqa: E402
from main import app  # noqa: E402
from ml import baseline  # noqa: E402

OUT = Path(__file__).parent / "out"
OUT.mkdir(exist_ok=True)
lines: list[str] = []


def emit(s: str = "") -> None:
    lines.append(s)


def version(pkg: str) -> str:
    try:
        return metadata.version(pkg)
    except metadata.PackageNotFoundError:
        return "not installed"


emit("# System facts")
emit(f"_Generated {datetime.now():%Y-%m-%d %H:%M}_\n")

emit("## Environment")
emit(f"- Python: {sys.version.split()[0]}")
emit(f"- OS: {platform.platform()} ({platform.machine()})")
emit(f"- CPU: {platform.processor() or 'unknown'}, logical cores: {os.cpu_count()}")
emit("- RAM / hosting plan / database region: fill in by hand\n")

emit("## Software versions")
emit("| Package | Version |")
emit("|---|---|")
for p in ["fastapi", "uvicorn", "starlette", "pydantic", "sqlalchemy", "psycopg2-binary",
          "argon2-cffi", "pyjwt", "email-validator", "torch", "transformers", "scikit-learn", "pandas"]:
    emit(f"| {p} | {version(p)} |")
emit()

emit("## Database")
with engine.connect() as conn:
    emit(f"- Server: {conn.execute(text('SELECT version()')).scalar()}")
    emit("")
    emit("| Table | Rows |")
    emit("|---|---|")
    for table in sorted(inspect(engine).get_table_names()):
        query = text('SELECT COUNT(*) FROM "' + table + '"')
        emit(f"| {table} | {conn.execute(query).scalar()} |")
emit()

emit("## Components")
emit("- Client: Next.js (App Router), React, Tailwind CSS")
emit("- API: FastAPI served by uvicorn; JSON over HTTP; JWT session in an HTTP-only cookie")
emit("- Database: Neon serverless PostgreSQL, accessed through SQLAlchemy")
emit("- Analyser: ml/baseline.py, called in-process by the API (no separate model service)")
emit("- Optional trained model: loaded once at startup when ENABLE_MODEL=1 (ml/bert_encoder.py)\n")


def schema_name(s: dict) -> str:
    if "$ref" in s:
        return s["$ref"].split("/")[-1]
    if s.get("type") == "array":
        return "list[" + schema_name(s.get("items", {})) + "]"
    return s.get("type", "-")


def access_of(route) -> str:
    for dep in route.dependant.dependencies:
        fn = dep.call
        if getattr(fn, "__name__", "") == "current_user":
            return "any signed-in user"
        if getattr(fn, "__name__", "") == "check" and fn.__closure__:
            for cell in fn.__closure__:
                v = cell.cell_contents
                if isinstance(v, tuple) and v and all(isinstance(x, str) for x in v):
                    return ", ".join(v)
    return "public"


access = {}
for r in app.routes:
    if hasattr(r, "dependant"):
        for m in r.methods or []:
            access[(r.path, m)] = access_of(r)

emit("## Endpoints")
emit("| Method | Path | Access | Request body | Response |")
emit("|---|---|---|---|---|")
for path, ops in sorted(app.openapi()["paths"].items()):
    for method, op in ops.items():
        body = op.get("requestBody", {}).get("content", {}).get("application/json", {}).get("schema", {})
        ok = next((c for c in op["responses"] if c.startswith("2")), "200")
        resp = op["responses"][ok].get("content", {}).get("application/json", {}).get("schema", {})
        emit(f"| {method.upper()} | {path} | {access.get((path, method.upper()), '-')} | "
             f"{schema_name(body) if body else '-'} | {ok} {schema_name(resp) if resp else ''} |")
emit()

emit("## Keyword analyser (always on)")
src = Path(baseline.__file__)
try:
    commit = subprocess.run(["git", "rev-parse", "--short", "HEAD"], cwd=ROOT,
                            capture_output=True, text=True).stdout.strip()
except Exception:
    commit = ""
emit(f"- File: {src.name}, {src.stat().st_size} bytes, modified {datetime.fromtimestamp(src.stat().st_mtime):%Y-%m-%d}")
emit(f"- Version: sha256 {hashlib.sha256(src.read_bytes()).hexdigest()[:12]}, git commit {commit or 'n/a'}")
emit(f"- Lexicon sizes: {len(baseline.NEGATIVE)} negative words, {len(baseline.POSITIVE)} positive words, "
     f"{len(baseline.CRISIS_PHRASES)} crisis phrases")
emit("- The support-link flag (distress_flag) comes only from these keyword rules.\n")

latest = ROOT / "artifacts" / "latest.json"
if latest.exists():
    run_dir = ROOT / "artifacts" / "runs" / json.loads(latest.read_text())["run_id"]
    emit(f"## Trained model (run {run_dir.name})")
    emit("```json")
    emit((run_dir / "meta.json").read_text())
    emit("```")
    emit("| File | Size (MB) |")
    emit("|---|---|")
    for f in sorted(run_dir.iterdir()):
        emit(f"| {f.name} | {f.stat().st_size / 1e6:.2f} |")
    emit("")
    emit("The encoder weights are downloaded from the Hugging Face Hub and cached on first use; "
         "only the classification head is stored in the run folder.")
else:
    emit("## Trained model")
    emit("No trained model yet. Run `python -m ml.train`.")

(OUT / "system_facts.md").write_text("\n".join(lines), encoding="utf-8")
print("\n".join(lines))
print(f"\nSaved to {OUT / 'system_facts.md'}")