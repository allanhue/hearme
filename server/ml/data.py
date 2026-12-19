"""Loads zipped datasets from server/data/raw using a manifest. Run `python -m ml.data` to inspect the zips."""
import hashlib
import json
import re
import zipfile
from pathlib import Path

import pandas as pd
from sklearn.model_selection import GroupShuffleSplit

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "data" / "raw"
MANIFEST = ROOT / "data" / "manifest.json"
EXT = (".csv", ".tsv", ".json", ".jsonl", ".ndjson")
MIN_POSTS = 3  # a user needs this many posts before behaviour features are computed

_URL = re.compile(r"https?://\S+|www\.\S+")
_EMAIL = re.compile(r"[\w.+-]+@[\w-]+\.[\w.]+")
_PHONE = re.compile(r"\+?\d[\d\s\-]{7,}\d")
_MENTION = re.compile(r"@\w+")
_SPACE = re.compile(r"\s+")


def anonymise(text: str) -> str:
    text = _URL.sub("<url>", text)
    text = _EMAIL.sub("<email>", text)
    text = _PHONE.sub("<phone>", text)
    text = _MENTION.sub("<user>", text)
    return _SPACE.sub(" ", text).strip()


def _hash(value: str) -> str:
    return hashlib.sha1(value.encode("utf-8")).hexdigest()[:12]


def _members(zf: zipfile.ZipFile) -> list[str]:
    return [n for n in zf.namelist() if n.lower().endswith(EXT) and "__MACOSX" not in n]


def _read_member(zf: zipfile.ZipFile, member: str, sep: str | None, nrows: int | None = None) -> pd.DataFrame:
    low = member.lower()
    with zf.open(member) as f:
        if low.endswith((".jsonl", ".ndjson")):
            return pd.read_json(f, lines=True, nrows=nrows)
        if low.endswith(".json"):
            return pd.read_json(f)
        sep = sep or ("\t" if low.endswith(".tsv") else ",")
        return pd.read_csv(f, sep=sep, nrows=nrows, on_bad_lines="skip", encoding_errors="replace")


def inspect() -> None:
    """Prints files, columns and small-category values. Never prints post text."""
    for z in sorted(RAW.glob("*.zip")):
        print(f"\n== {z.name}")
        with zipfile.ZipFile(z) as zf:
            for member in _members(zf):
                print(f"  -- {member}")
                try:
                    df = _read_member(zf, member, None, nrows=2000)
                except Exception as e:
                    print(f"     could not read: {e}")
                    continue
                for col in df.columns:
                    s = df[col]
                    if s.dtype == object and s.astype(str).str.len().mean() > 40:
                        print(f"     {col}: text-like")
                    elif s.nunique() <= 12:
                        print(f"     {col}: values {s.value_counts().to_dict()}")
                    elif pd.api.types.is_numeric_dtype(s):
                        print(f"     {col}: numeric, {s.min()} to {s.max()}")
                    else:
                        print(f"     {col}: {s.dtype}, {s.nunique()} distinct in first 2000 rows")


def load_all(manifest_path: Path = MANIFEST):
    manifest = json.loads(Path(manifest_path).read_text(encoding="utf-8"))
    classes = manifest["classes"]
    if len(classes) != 2:
        raise SystemExit("Only two-class tasks are supported for now: classes must list exactly 2 names.")

    parts = []
    for ds in manifest["datasets"]:
        with zipfile.ZipFile(RAW / ds["zip"]) as zf:
            member = ds.get("member")
            if not member:
                names = _members(zf)
                if len(names) != 1:
                    raise SystemExit(f'{ds["name"]}: set "member" in the manifest. Files in the zip: {names}')
                member = names[0]
            raw = _read_member(zf, member, ds.get("sep"))
        for col in ("text_col", "label_col"):
            if ds[col] not in raw.columns:
                raise SystemExit(f'{ds["name"]}: column "{ds[col]}" not found. Columns: {list(raw.columns)}')

        label_map = {str(k).strip().lower(): v for k, v in ds["label_map"].items()}
        key = raw[ds["label_col"]].astype(str).str.strip().str.lower().str.replace(r"\.0$", "", regex=True)
        part = pd.DataFrame({
            "text": raw[ds["text_col"]].fillna("").astype(str).map(anonymise),
            "label": key.map(label_map),
            "lang": ds.get("lang", "unknown"),
            "source": ds["name"],
        })
        part["user"] = (ds["name"] + ":" + raw[ds["user_col"]].astype(str).map(_hash)) if ds.get("user_col") else None
        part["time"] = (
            pd.to_datetime(raw[ds["time_col"]], unit=ds.get("time_unit"), errors="coerce", utc=True)
            if ds.get("time_col")
            else pd.Series(pd.NaT, index=part.index, dtype="datetime64[ns, UTC]")
        )
        parts.append(part)

    df = pd.concat(parts, ignore_index=True)
    df = df[df["label"].isin(classes)].copy()  # unmapped labels are dropped
    df["label"] = df["label"].map({c: i for i, c in enumerate(classes)}).astype(int)
    df = df[df["text"].str.len() >= 3].drop_duplicates(subset="text").reset_index(drop=True)
    df["group"] = df["user"].where(df["user"].notna(), pd.Series("row" + df.index.astype(str), index=df.index))
    return df, manifest


def split(df: pd.DataFrame, seed: int = 42):
    """About 70/15/15, kept at user level so one person never appears in two splits."""
    train_i, rest_i = next(GroupShuffleSplit(n_splits=1, test_size=0.30, random_state=seed).split(df, groups=df["group"]))
    rest = df.iloc[rest_i]
    val_i, test_i = next(GroupShuffleSplit(n_splits=1, test_size=0.50, random_state=seed).split(rest, groups=rest["group"]))
    return df.iloc[train_i], rest.iloc[val_i], rest.iloc[test_i]


def behaviour_features(df: pd.DataFrame, tz: str = "Africa/Nairobi") -> pd.DataFrame:
    """One row per user from that user's own timestamps only (no labels). Needs user and time columns."""
    d = df.dropna(subset=["user", "time"]).copy()
    if d.empty:
        return pd.DataFrame(columns=["posts_per_week", "late_night_ratio", "frequency_drift"])
    d["hour"] = d["time"].dt.tz_convert(tz).dt.hour
    rows = []
    for user, g in d.groupby("user"):
        if len(g) < MIN_POSTS:
            continue
        span_days = max((g["time"].max() - g["time"].min()).total_seconds() / 86400, 1.0)
        per_week = len(g) / max(span_days / 7, 1.0)
        late = float((g["hour"] <= 4).mean())  # 00:00-04:59 local time
        last7 = int((g["time"] > g["time"].max() - pd.Timedelta(days=7)).sum())
        rows.append((user, per_week, late, last7 / per_week))  # drift > 1: busier than usual in the final week
    return pd.DataFrame(rows, columns=["user", "posts_per_week", "late_night_ratio", "frequency_drift"]).set_index("user")


if __name__ == "__main__":
    inspect()