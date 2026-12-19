"""Trains and evaluates the models on the datasets in server/data (see ml/data.py).
Run from server/:  python -m ml.train --max-per-class 2000     (quick test)
                   python -m ml.train                            (all rows)
Writes artifacts/runs/<run_id>/ and points artifacts/latest.json at it."""
import argparse
import hashlib
import json
import platform
import sys
import time
from datetime import datetime
from importlib import metadata
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from scipy.stats import binomtest
from sklearn.cluster import KMeans
from sklearn.decomposition import PCA
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    accuracy_score, adjusted_rand_score, confusion_matrix, davies_bouldin_score,
    f1_score, precision_score, recall_score, silhouette_score,
)
from sklearn.model_selection import GroupKFold, cross_val_predict
from sklearn.preprocessing import StandardScaler

from ml import bert_encoder
from ml import data as D
from ml.baseline import analyze_baseline

BEH_COLS = ["posts_per_week", "late_night_ratio", "frequency_drift"]
ART = D.ROOT / "artifacts"


def log(msg: str) -> None:
    print(f"[{datetime.now():%H:%M:%S}] {msg}", flush=True)


def version(pkg: str) -> str:
    try:
        return metadata.version(pkg)
    except metadata.PackageNotFoundError:
        return "n/a"


def scores(y, pred) -> dict:
    tn, fp, fn, tp = confusion_matrix(y, pred, labels=[0, 1]).ravel()
    return {
        "n": int(len(y)),
        "accuracy": float(accuracy_score(y, pred)),
        "precision": float(precision_score(y, pred, zero_division=0)),
        "recall": float(recall_score(y, pred, zero_division=0)),
        "f1": float(f1_score(y, pred, zero_division=0)),
        "macro_f1": float(f1_score(y, pred, average="macro", zero_division=0)),
        "tn": int(tn), "fp": int(fp), "fn": int(fn), "tp": int(tp),
    }


def with_ci(name: str, y, pred, seed: int, n_boot: int = 500) -> dict:
    y, pred = np.asarray(y), np.asarray(pred)
    rng = np.random.default_rng(seed)
    f1s = []
    for _ in range(n_boot):
        i = rng.integers(0, len(y), len(y))
        f1s.append(f1_score(y[i], pred[i], zero_division=0))
    out = scores(y, pred)
    out["name"] = name
    out["f1_ci95"] = [float(np.percentile(f1s, 2.5)), float(np.percentile(f1s, 97.5))]
    return out


def mcnemar(y, p1, p2) -> dict:
    y, p1, p2 = np.asarray(y), np.asarray(p1), np.asarray(p2)
    b = int(((p1 == y) & (p2 != y)).sum())  # only the first model is right
    c = int(((p1 != y) & (p2 == y)).sum())  # only the second model is right
    p = float(binomtest(min(b, c), b + c, 0.5).pvalue) if b + c else 1.0
    return {"only_first_correct": b, "only_second_correct": c, "p_value": p}


def fit_lr(Xtr, ytr, Xva, yva):
    """Picks C on the validation set. class_weight=balanced favours recall (proposal 3.3.5.1)."""
    best = None
    for C in (0.1, 1.0, 10.0):
        clf = LogisticRegression(C=C, max_iter=3000, class_weight="balanced").fit(Xtr, ytr)
        f1 = f1_score(yva, clf.predict(Xva), zero_division=0)
        if best is None or f1 > best[0]:
            best = (f1, C, clf)
    return best[2], best[1]


def encode_cached(texts: list[str], encoder: str) -> np.ndarray:
    key = hashlib.sha1((encoder + "\n" + "\n".join(texts)).encode("utf-8")).hexdigest()[:16]
    f = ART / "cache" / f"emb_{key}.npy"
    if f.exists():
        log("Using cached embeddings")
        return np.load(f)
    tok, mdl = bert_encoder.load_encoder(encoder)
    emb = bert_encoder.encode(texts, tok, mdl)
    np.save(f, emb)
    return emb


def md_table(rows: list[dict]) -> list[str]:
    out = ["| Model | n | Accuracy | Precision | Recall | F1 (95% CI) | Macro-F1 | TN | FP | FN | TP |",
           "|---|---|---|---|---|---|---|---|---|---|---|"]
    for r in rows:
        lo, hi = r["f1_ci95"]
        out.append(f"| {r['name']} | {r['n']} | {r['accuracy']:.3f} | {r['precision']:.3f} | {r['recall']:.3f} | "
                   f"{r['f1']:.3f} ({lo:.3f}-{hi:.3f}) | {r['macro_f1']:.3f} | {r['tn']} | {r['fp']} | {r['fn']} | {r['tp']} |")
    return out


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--manifest", default=str(D.MANIFEST))
    ap.add_argument("--encoder", default="distilbert-base-multilingual-cased")
    ap.add_argument("--max-per-class", type=int, default=0, help="cap rows per class for a quick run")
    ap.add_argument("--k-max", type=int, default=8)
    ap.add_argument("--seed", type=int, default=42)
    args = ap.parse_args()
    seed = args.seed
    np.random.seed(seed)

    t0 = time.time()
    run_id = datetime.now().strftime("%Y%m%d-%H%M%S")
    run_dir = ART / "runs" / run_id
    run_dir.mkdir(parents=True)
    (ART / "cache").mkdir(exist_ok=True)

    df, manifest = D.load_all(Path(args.manifest))
    classes = manifest["classes"]
    beh = D.behaviour_features(df, manifest.get("timezone", "Africa/Nairobi"))  # from full histories, before any cap
    df["has_beh"] = df["user"].isin(beh.index)
    if args.max_per_class:
        df = pd.concat([g.sample(min(len(g), args.max_per_class), random_state=seed)
                        for _, g in df.groupby("label")]).reset_index(drop=True)
    log(f"{len(df)} rows from {df['source'].nunique()} dataset(s); {len(beh)} users have enough history for behaviour features")

    train, val, test = D.split(df, seed)
    split_rows = []
    for name, part in (("train", train), ("validation", val), ("test", test)):
        if part["label"].nunique() < 2:
            sys.exit(f"The {name} split has only one class. Add more data or raise --max-per-class.")
        for (lang, lab), n in part.groupby(["lang", "label"]).size().items():
            split_rows.append({"split": name, "lang": lang, "class": classes[lab], "n": int(n),
                               "users_in_split": int(part["user"].nunique())})
    pd.DataFrame(split_rows).to_csv(run_dir / "split_counts.csv", index=False)
    ytr, yva, yte = (x["label"].to_numpy() for x in (train, val, test))

    # ---- baselines on the full test set ----
    rule = manifest.get("lexicon_rule", "distress_flag")
    lex = np.array([int(analyze_baseline(t)["distress_flag"] if rule == "distress_flag"
                        else analyze_baseline(t)["sentiment"] == "negative") for t in test["text"]])
    all_rows = [with_ci(f"Keyword baseline ({rule})", yte, lex, seed)]

    tfidf = TfidfVectorizer(ngram_range=(1, 2), min_df=2, max_features=50000, sublinear_tf=True)
    Ttr = tfidf.fit_transform(train["text"])
    tf_clf, C_tf = fit_lr(Ttr, ytr, tfidf.transform(val["text"]), yva)
    p_tf = tf_clf.predict(tfidf.transform(test["text"]))
    all_rows.append(with_ci("TF-IDF + logistic regression", yte, p_tf, seed))
    tf_prob_va = tf_clf.predict_proba(tfidf.transform(val["text"]))[:, 1]
    tf_prob_te = tf_clf.predict_proba(tfidf.transform(test["text"]))[:, 1]
    tf_thr = float(max(np.linspace(0.05, 0.95, 91),
                       key=lambda t: f1_score(yva, (tf_prob_va >= t).astype(int), zero_division=0)))
    all_rows.append(with_ci(f"TF-IDF + logistic regression, validation-tuned threshold {tf_thr:.2f}",
                            yte, (tf_prob_te >= tf_thr).astype(int), seed))

    # ---- text-only BERT (frozen encoder + logistic-regression head) ----
    t_enc = time.time()
    log(f"Encoding {len(df)} texts with {args.encoder} (first run downloads the model, then it is cached)")
    emb = encode_cached(df["text"].tolist(), args.encoder)
    enc_seconds = time.time() - t_enc
    scaler = StandardScaler().fit(emb[train.index.to_numpy()])
    Etr, Eva, Ete = (scaler.transform(emb[x.index.to_numpy()]) for x in (train, val, test))
    txt_clf, C_txt = fit_lr(Etr, ytr, Eva, yva)
    p_txt = txt_clf.predict(Ete)
    prob_va, prob_te = txt_clf.predict_proba(Eva)[:, 1], txt_clf.predict_proba(Ete)[:, 1]
    # threshold chosen on the validation split only (maximise F1), then applied once to the test split
    grid = np.linspace(0.05, 0.95, 91)
    thr = float(max(grid, key=lambda t: f1_score(yva, (prob_va >= t).astype(int), zero_division=0)))
    p_txt_thr = (prob_te >= thr).astype(int)
    val_rows = {
        "TF-IDF + logistic regression": scores(yva, tf_clf.predict(tfidf.transform(val["text"]))),
        f"TF-IDF + logistic regression (threshold {tf_thr:.2f})": scores(yva, (tf_prob_va >= tf_thr).astype(int)),
        "BERT text-only (threshold 0.50)": scores(yva, txt_clf.predict(Eva)),
        f"BERT text-only (threshold {thr:.2f})": scores(yva, (prob_va >= thr).astype(int)),
    }
    cv = GroupKFold(n_splits=min(5, train["group"].nunique()))
    oof_tr = cross_val_predict(LogisticRegression(C=C_txt, max_iter=3000, class_weight="balanced"),
                               Etr, ytr, cv=cv, groups=train["group"], method="predict_proba")[:, 1]
    all_rows.append(with_ci(f"BERT text-only ({args.encoder})", yte, p_txt, seed))
    all_rows.append(with_ci(f"BERT text-only, validation-tuned threshold {thr:.2f} ({args.encoder})", yte, p_txt_thr, seed))

    per_lang = [{"lang": lang, **scores(yte[(test['lang'] == lang).to_numpy()], p_txt[(test['lang'] == lang).to_numpy()])}
                for lang in sorted(test["lang"].unique())]
    mc = {"tfidf_vs_bert_all_rows": mcnemar(yte, p_tf, p_txt)}

    # ---- behaviour-only and combined, on rows whose user has history ----
    tr_m, va_m, te_m = (x["has_beh"].to_numpy() for x in (train, val, test))
    users_tr = train.loc[tr_m, "user"].unique()
    can = (len(users_tr) >= 30 and te_m.sum() >= 30
           and all(len(set(y[m])) == 2 for y, m in ((ytr, tr_m), (yva, va_m), (yte, te_m))))
    ablation, cluster_json = [], None
    if not can:
        log("Skipping behaviour-only and combined: the datasets need user and timestamp columns, "
            "at least 30 users with 3+ posts, and both classes in every split")
    else:
        def beh_matrix(users):
            b = beh.loc[list(users), BEH_COLS].copy()
            b["posts_per_week"] = np.log1p(b["posts_per_week"])
            b["frequency_drift"] = np.log1p(b["frequency_drift"])
            return b.to_numpy()

        U = beh_matrix(users_tr)
        bscaler = StandardScaler().fit(U)
        Us = bscaler.transform(U)
        sil, inertia = {}, {}
        for k in range(2, min(args.k_max, len(Us) - 1) + 1):
            km_k = KMeans(n_clusters=k, n_init=10, random_state=seed).fit(Us)
            inertia[k] = float(km_k.inertia_)
            sil[k] = float(silhouette_score(Us, km_k.labels_, sample_size=min(5000, len(Us)), random_state=seed))
        k = max(sil, key=sil.get)
        km = KMeans(n_clusters=k, n_init=10, random_state=seed).fit(Us)
        db = float(davies_bouldin_score(Us, km.labels_))
        stability = float(np.mean([adjusted_rand_score(km.labels_, KMeans(n_clusters=k, n_init=10, random_state=s).fit_predict(Us))
                                   for s in range(1, 6)]))

        def bfeat(part):
            X = bscaler.transform(beh_matrix(part["user"]))
            lab = km.predict(X)
            dist = km.transform(X)[np.arange(len(X)), lab][:, None]
            return np.hstack([X, np.eye(k)[lab], dist]), lab

        Btr, lab_tr = bfeat(train[tr_m])
        Bva, _ = bfeat(val[va_m])
        Bte, _ = bfeat(test[te_m])
        b_clf, _ = fit_lr(Btr, ytr[tr_m], Bva, yva[va_m])
        p_b = b_clf.predict(Bte)

        pca = PCA(n_components=min(50, Etr.shape[1], int(tr_m.sum()) - 1), random_state=seed).fit(Etr[tr_m])

        def comb(E, prob, B, m):
            return np.hstack([pca.transform(E[m]), prob[m][:, None], B])

        c_scaler = StandardScaler().fit(comb(Etr, oof_tr, Btr, tr_m))
        Ctr = c_scaler.transform(comb(Etr, oof_tr, Btr, tr_m))
        Cva = c_scaler.transform(comb(Eva, prob_va, Bva, va_m))
        Cte = c_scaler.transform(comb(Ete, prob_te, Bte, te_m))
        c_clf, _ = fit_lr(Ctr, ytr[tr_m], Cva, yva[va_m])
        p_c = c_clf.predict(Cte)

        ablation = [
            with_ci("Text-only (BERT)", yte[te_m], p_txt[te_m], seed),
            with_ci("Behaviour-only (K-Means + behaviour)", yte[te_m], p_b, seed),
            with_ci("Combined (BERT + K-Means + behaviour)", yte[te_m], p_c, seed),
        ]
        mc["text_vs_combined_behaviour_subset"] = mcnemar(yte[te_m], p_txt[te_m], p_c)

        raw = beh.loc[list(train.loc[tr_m, "user"]), BEH_COLS].to_numpy()
        ysub = ytr[tr_m]
        cluster_json = {
            "k": k, "silhouette": sil[k], "davies_bouldin": db, "stability_ari": stability,
            "silhouette_by_k": sil, "inertia_by_k": inertia, "users_clustered": int(len(users_tr)),
            "features": BEH_COLS,
            "clusters": [{
                "id": c, "size": int((lab_tr == c).sum()),
                "avg_posts_per_week": float(raw[lab_tr == c, 0].mean()) if (lab_tr == c).any() else 0.0,
                "late_night_ratio": float(raw[lab_tr == c, 1].mean()) if (lab_tr == c).any() else 0.0,
                "avg_negative": float(ysub[lab_tr == c].mean()) if (lab_tr == c).any() else 0.0,
                "sample_texts": [],  # never expose external posts
            } for c in range(k)],
        }
        (run_dir / "clusters.json").write_text(json.dumps(cluster_json, indent=2), encoding="utf-8")
        joblib.dump({"bscaler": bscaler, "kmeans": km, "pca": pca, "scaler": c_scaler, "clf": c_clf, "k": k},
                    run_dir / "combined.joblib")

    # ---- save everything ----
    joblib.dump({"scaler": scaler, "clf": txt_clf, "threshold": thr}, run_dir / "text_clf.joblib")
    try:
        import torch
        gpu = bool(torch.cuda.is_available())
    except Exception:
        gpu = False
    meta = {
        "run_id": run_id, "encoder": args.encoder, "encoder_frozen": True, "head": "logistic regression",
        "task": manifest.get("task"), "classes": classes, "positive_class": classes[1], "seed": seed,
        "created": datetime.now().isoformat(timespec="seconds"),
        "datasets": sorted(df["source"].unique().tolist()),
        "rows": {"total": int(len(df)), "train": int(len(train)), "validation": int(len(val)), "test": int(len(test))},
        "chosen_C": {"tfidf": C_tf, "bert_text": C_txt},
        "versions": {p: version(p) for p in ("scikit-learn", "torch", "transformers", "pandas", "numpy")},
        "hardware": {"platform": platform.platform(), "cpu_cores": __import__("os").cpu_count(), "gpu": gpu},
        "seconds": {"encoding": round(enc_seconds, 1), "total": round(time.time() - t0, 1)},
    }
    (run_dir / "meta.json").write_text(json.dumps(meta, indent=2), encoding="utf-8")
    (run_dir / "metrics.json").write_text(json.dumps(
        {"run_id": run_id, "all_rows": all_rows, "validation": val_rows, "ablation_subset": ablation, "per_language": per_lang, "mcnemar": mc},
        indent=2), encoding="utf-8")
    pd.DataFrame({  # ids and labels only: no text, no users
        "row": test.index, "label": yte, "lang": test["lang"].to_numpy(), "source": test["source"].to_numpy(),
        "keyword": lex, "tfidf": p_tf, "bert": p_txt, "bert_prob": prob_te.round(4), "in_behaviour_subset": te_m,
    }).to_csv(run_dir / "predictions_test.csv", index=False)

    rep = [f"# Training run {run_id}", "",
           f"Task: {manifest.get('task')}. Positive class: **{classes[1]}**. Encoder: `{args.encoder}` (frozen) with a logistic-regression head.",
           f"Rows: {len(df)} total, {len(train)} train / {len(val)} validation / {len(test)} test (split at user level where users exist).",
           f"Hardware: {meta['hardware']['platform']}, {meta['hardware']['cpu_cores']} cores, GPU: {gpu}. Total time {meta['seconds']['total']} s.", "",
           "## Test set, all rows", *md_table(all_rows), ""]
    rep += ["## Validation split (used to choose the head's C and the threshold)",
            "| Model | n | Precision | Recall | F1 |", "|---|---|---|---|---|"]
    rep += [f"| {k} | {v['n']} | {v['precision']:.3f} | {v['recall']:.3f} | {v['f1']:.3f} |" for k, v in val_rows.items()]
    rep.append("")
    if ablation:
        rep += [f"## Ablation, rows whose user has {D.MIN_POSTS}+ posts", *md_table(ablation), "",
                f"McNemar, text-only vs combined: {mc['text_vs_combined_behaviour_subset']}", "",
                "## K-Means", f"k = {cluster_json['k']} (chosen by silhouette), silhouette = {cluster_json['silhouette']:.3f}, "
                f"Davies-Bouldin = {cluster_json['davies_bouldin']:.3f}, stability (mean ARI over 5 reseeds) = {cluster_json['stability_ari']:.3f}, "
                f"users clustered = {cluster_json['users_clustered']}", ""]
    else:
        rep += ["## Behaviour-only and combined", "Not run: the datasets lack user and timestamp columns, or have too few users with history.", ""]
    rep += ["## BERT text-only by language", "| Language | n | F1 | Recall |", "|---|---|---|---|"]
    rep += [f"| {r['lang']} | {r['n']} | {r['f1']:.3f} | {r['recall']:.3f} |" for r in per_lang]
    rep += ["", f"McNemar, TF-IDF vs BERT (all rows): {mc['tfidf_vs_bert_all_rows']}", "",
            "## Limits", "- Labels come from the datasets (or the manifest's label_map), not from clinicians.",
            "- The encoder is frozen; full fine-tuning is not done here.",
            "- Metrics are for the held-out test split of these datasets only, not for the app's live users."]
    (run_dir / "report.md").write_text("\n".join(rep), encoding="utf-8")
    (ART / "latest.json").write_text(json.dumps({"run_id": run_id}), encoding="utf-8")
    print("\n" + "\n".join(rep))
    log(f"Saved to {run_dir}")


if __name__ == "__main__":
    main()
