"""Frozen multilingual encoder + trained head. Used by ml/train.py (training) and ml/baseline.py (serving)."""
import json
import threading
from pathlib import Path

import numpy as np

ARTIFACTS = Path(__file__).resolve().parents[1] / "artifacts"
_lock = threading.Lock()
_cache: dict = {}


def load_encoder(name: str):
    from transformers import AutoModel, AutoTokenizer

    return AutoTokenizer.from_pretrained(name), AutoModel.from_pretrained(name).eval()


def encode(texts: list[str], tok, mdl, batch: int = 32, max_len: int = 128) -> np.ndarray:
    """Mean-pooled sentence embeddings."""
    import torch

    order = np.argsort([len(t) for t in texts])  # similar lengths per batch is faster
    chunks = []
    with torch.no_grad():
        for i in range(0, len(texts), batch):
            idx = order[i:i + batch]
            enc = tok([texts[j] for j in idx], padding=True, truncation=True, max_length=max_len, return_tensors="pt")
            hidden = mdl(**enc).last_hidden_state
            mask = enc["attention_mask"].unsqueeze(-1)
            chunks.append(((hidden * mask).sum(1) / mask.sum(1)).numpy())
    out = np.zeros((len(texts), chunks[0].shape[1]), dtype=np.float32)
    out[order] = np.vstack(chunks)
    return out


def _bundle():
    if "b" in _cache:
        return _cache["b"]
    with _lock:
        if "b" in _cache:
            return _cache["b"]
        bundle = None
        try:
            import joblib

            run_id = json.loads((ARTIFACTS / "latest.json").read_text())["run_id"]
            run_dir = ARTIFACTS / "runs" / run_id
            meta = json.loads((run_dir / "meta.json").read_text())
            head = joblib.load(run_dir / "text_clf.joblib")
            tok, mdl = load_encoder(meta["encoder"])
            bundle = {"tok": tok, "mdl": mdl, "head": head, "meta": meta}
        except Exception as e:  # no trained model yet: callers fall back to the keyword baseline
            print(f"[ml] trained model not loaded ({e})")
        _cache["b"] = bundle
        return bundle


def predict(text: str):
    """Returns (probability of the positive class, run_id, threshold), or None when no model is available."""
    b = _bundle()
    if not b or len(text.strip()) < 3:
        return None
    x = b["head"]["scaler"].transform(encode([text[:2000]], b["tok"], b["mdl"]))
    return float(b["head"]["clf"].predict_proba(x)[0, 1]), b["meta"]["run_id"], b["head"]["threshold"]