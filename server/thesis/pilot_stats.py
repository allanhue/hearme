"""Runs pilot_stats.sql and writes thesis/out/pilot_stats.md.
Counts between 1 and 4 are shown as "<5" so small groups cannot be singled out.
Run from server/:  python thesis\\pilot_stats.py"""
import re
import sys
from decimal import Decimal
from pathlib import Path

from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parents[1]
load_dotenv(ROOT / ".env")
sys.path.insert(0, str(ROOT))

from sqlalchemy import text  # noqa: E402
from database import engine  # noqa: E402

MIN_CELL = 5
OUT = Path(__file__).parent / "out"
OUT.mkdir(exist_ok=True)


def show(value, masked: bool) -> str:
    if value is None:
        return "-"
    if masked and isinstance(value, int) and 0 < value < MIN_CELL:
        return f"<{MIN_CELL}"
    if isinstance(value, (Decimal, float)):
        return str(round(float(value), 2))
    return str(value)


sql = (Path(__file__).parent / "pilot_stats.sql").read_text(encoding="utf-8")
blocks = re.split(r"^-- name: ", sql, flags=re.M)[1:]

lines = ["# Pilot usage statistics (descriptive only)", ""]
for block in blocks:
    header, _, body = block.partition("\n")
    name, _, counts = header.partition("| counts:")
    count_cols = {c.strip() for c in counts.split(",") if c.strip()}
    # drop SQL comment lines so apostrophes and colons in them cannot confuse the parser
    body = "\n".join(line for line in body.splitlines() if not line.strip().startswith("--"))
    with engine.connect() as conn:
        result = conn.execute(text(body.strip().rstrip(";")))
        cols, rows = list(result.keys()), result.fetchall()

    lines += [f"### {name.strip()}", "", "| " + " | ".join(cols) + " |", "|" + "---|" * len(cols)]
    for row in rows:
        lines.append("| " + " | ".join(show(v, c in count_cols) for c, v in zip(cols, row)) + " |")
    lines.append("")

lines.append(f"_Pilot demonstration only. Counts of 1 to {MIN_CELL - 1} are hidden. Not evidence of model accuracy._")
(OUT / "pilot_stats.md").write_text("\n".join(lines), encoding="utf-8")
print("\n".join(lines))
print(f"\nSaved to {OUT / 'pilot_stats.md'}")