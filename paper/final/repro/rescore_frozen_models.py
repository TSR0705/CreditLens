"""Re-score the project's frozen model files on the saved validation and test partitions.

Nothing is trained, tuned or selected here. The script loads the model files written by
Phases 7, 8 and 11, applies them to the saved split indices, and writes:

  * point metrics for every configuration (to compare with reports/model_comparison.csv),
  * percentile bootstrap intervals (B = 1000) for the test partition,
  * paired bootstrap intervals for differences between configurations on the test partition,
  * ROC, precision-recall and reliability curve points used for the paper's figures.

Usage:  python rescore_frozen_models.py <project_root> <output_dir>
"""
import json
import pathlib
import sys
import warnings

import joblib
import numpy as np
import pandas as pd
from sklearn.metrics import (average_precision_score, brier_score_loss, confusion_matrix,
                             log_loss, precision_recall_curve, roc_auc_score, roc_curve)

warnings.filterwarnings("ignore")
ROOT = pathlib.Path(sys.argv[1])
OUT = pathlib.Path(sys.argv[2])
OUT.mkdir(parents=True, exist_ok=True)
B = 1000
SEED = 42


def ece10(y, p, bins=10):
    """Expected calibration error with ten equal-width bins (the project's definition)."""
    edges = np.linspace(0.0, 1.0, bins + 1)
    e = 0.0
    for lo, hi in zip(edges[:-1], edges[1:]):
        m = (p > lo) & (p <= hi) if lo > 0 else (p >= lo) & (p <= hi)
        if m.sum():
            e += m.mean() * abs(y[m].mean() - p[m].mean())
    return float(e)


def point(y, p, t=None):
    d = dict(roc_auc=roc_auc_score(y, p), pr_auc=average_precision_score(y, p),
             brier=brier_score_loss(y, p), log_loss=log_loss(y, p), ece=ece10(y, p))
    if t is not None:
        tn, fp, fn, tp = confusion_matrix(y, (p >= t).astype(int)).ravel()
        d.update(threshold=t, tp=int(tp), fp=int(fp), tn=int(tn), fn=int(fn),
                 precision=tp / (tp + fp) if tp + fp else float("nan"), recall=tp / (tp + fn),
                 f1=2 * tp / (2 * tp + fp + fn), specificity=tn / (tn + fp),
                 flag_rate=(tp + fp) / len(y))
    return {k: (float(v) if not isinstance(v, int) else v) for k, v in d.items()}


def main():
    df = pd.read_parquet(ROOT / "data/model_input/model_input.parquet").set_index("SK_ID_CURR")
    ids = {k: pd.read_parquet(ROOT / f"data/splits/{k}_indices.parquet")["SK_ID_CURR"].values
           for k in ["train", "val", "test"]}
    A = ROOT / "artifacts"
    tuned = joblib.load(A / "models/phase8_best_xgboost.joblib")
    cal8 = joblib.load(A / "models/phase8_calibrated_model.joblib")
    cal11 = joblib.load(A / "models/phase11_independent_calibrator.joblib")
    tree_pre = joblib.load(A / "models/tree_preprocessor.joblib")
    xgb0 = joblib.load(A / "models/xgboost.joblib")
    lgb0 = joblib.load(A / "models/lightgbm.joblib")
    lr0 = joblib.load(A / "models/logistic_regression.joblib")
    lr_pre = joblib.load(A / "preprocessing/fitted_logistic_preprocessor.joblib")
    feats = list(tuned.feature_names_in_)
    cats = list(tree_pre.feature_names_in_)

    out = {"n_bootstrap": B, "seed": SEED, "features": len(feats), "categorical": len(cats), "partitions": {}}
    preds = {}
    for part in ["val", "test"]:
        sub = df.loc[ids[part]]
        y = sub["TARGET"].values.astype(int)
        Xt = sub[feats].copy()
        Xt[cats] = tree_pre.transform(Xt[cats])
        Xt = Xt.astype(np.float32)
        P = {
            "tuned_xgb": tuned.predict_proba(Xt)[:, 1],
            "tuned_xgb_iso_val_fit": cal8.predict_proba(Xt)[:, 1],
            "tuned_xgb_iso_oof": cal11.predict_proba(Xt)[:, 1],
        }
        for name, mdl in [("xgb_baseline", xgb0), ("lgbm_baseline", lgb0)]:
            cols = list(getattr(mdl, "feature_names_in_", feats))
            P[name] = mdl.predict_proba(Xt[cols])[:, 1]
        try:
            raw_cols = list(lr_pre.feature_names_in_)
            P["lr_baseline"] = lr0.predict_proba(lr_pre.transform(sub[raw_cols]))[:, 1]
        except Exception as exc:  # noqa: BLE001
            print("LR baseline could not be re-scored:", exc)
        preds[part] = (y, P)
        res = {"n": int(len(y)), "defaults": int(y.sum()), "models": {}}
        for name, p in P.items():
            res["models"][name] = {"overall": point(y, p),
                                   "at": {str(t): point(y, p, t) for t in [0.5, 0.17, 0.16, 0.09]}}
        out["partitions"][part] = res
        np.savez_compressed(OUT / f"frozen_predictions_{part}.npz", y=y, sk_id_curr=sub.index.values,
                            **{k: v.astype(np.float64) for k, v in P.items()})

    # ---- bootstrap on the test partition ----------------------------------------------------
    rng = np.random.default_rng(SEED)
    for part in ["test"]:
        y, P = preds[part]
        n = len(y)
        names = list(P)
        stats = {m: {k: [] for k in ["roc_auc", "pr_auc", "brier", "log_loss", "ece"]} for m in names}
        idxs = [rng.integers(0, n, n) for _ in range(B)]
        for idx in idxs:
            yb = y[idx]
            for m in names:
                pb = P[m][idx]
                stats[m]["roc_auc"].append(roc_auc_score(yb, pb))
                stats[m]["pr_auc"].append(average_precision_score(yb, pb))
                stats[m]["brier"].append(brier_score_loss(yb, pb))
                stats[m]["log_loss"].append(log_loss(yb, pb))
                stats[m]["ece"].append(ece10(yb, pb))
        ci = {m: {k: [float(np.percentile(v, 2.5)), float(np.percentile(v, 97.5))] for k, v in d.items()}
              for m, d in stats.items()}
        pairs = [("xgb_baseline", "lgbm_baseline"), ("xgb_baseline", "lr_baseline"),
                 ("tuned_xgb", "xgb_baseline"), ("tuned_xgb", "lgbm_baseline"),
                 ("tuned_xgb_iso_oof", "tuned_xgb"), ("tuned_xgb_iso_val_fit", "tuned_xgb")]
        diffs = {}
        for a, b in pairs:
            if a not in stats or b not in stats:
                continue
            d = {}
            for k in ["roc_auc", "pr_auc", "brier", "log_loss", "ece"]:
                delta = np.array(stats[a][k]) - np.array(stats[b][k])
                pt = out["partitions"][part]["models"][a]["overall"][k] - out["partitions"][part]["models"][b]["overall"][k]
                d[k] = {"point": float(pt), "ci": [float(np.percentile(delta, 2.5)), float(np.percentile(delta, 97.5))],
                        "share_positive": float((delta > 0).mean())}
            diffs[f"{a}__minus__{b}"] = d
        out["partitions"][part]["bootstrap_ci"] = ci
        out["partitions"][part]["paired_differences"] = diffs

    # ---- curves for figures ---------------------------------------------------------------
    curves = {}
    for part in ["val", "test"]:
        y, P = preds[part]
        curves[part] = {}
        for m, p in P.items():
            fpr, tpr, _ = roc_curve(y, p)
            prec, rec, _ = precision_recall_curve(y, p)
            ki = np.unique(np.linspace(0, len(fpr) - 1, 400).astype(int))
            kj = np.unique(np.linspace(0, len(rec) - 1, 600).astype(int))
            edges = np.linspace(0, 1, 11)
            rel = []
            for lo, hi in zip(edges[:-1], edges[1:]):
                msk = (p > lo) & (p <= hi) if lo > 0 else (p >= lo) & (p <= hi)
                if msk.sum():
                    rel.append([float(p[msk].mean()), float(y[msk].mean()), int(msk.sum())])
            curves[part][m] = {"fpr": fpr[ki].round(5).tolist(), "tpr": tpr[ki].round(5).tolist(),
                               "recall": rec[kj].round(5).tolist(), "precision": prec[kj].round(5).tolist(),
                               "reliability": rel,
                               "hist": np.histogram(p, bins=np.linspace(0, 1, 51))[0].tolist()}
    # ---- risk bands of the deployed chain and of the uncalibrated model --------------------
    bands = {}
    for part in ["val", "test"]:
        y, P = preds[part]
        bands[part] = {}
        for m in ["tuned_xgb", "tuned_xgb_iso_val_fit", "tuned_xgb_iso_oof"]:
            p = P[m]
            rows = []
            for lab, lo, hi in [("LOW", 0.0, 0.09), ("MEDIUM", 0.09, 0.25), ("HIGH", 0.25, 1.0000001)]:
                msk = (p >= lo) & (p < hi)
                rows.append({"band": lab, "n": int(msk.sum()), "share": float(msk.mean()), "defaults": int(y[msk].sum()),
                             "default_rate": float(y[msk].mean()), "mean_pred": float(p[msk].mean())})
            bands[part][m] = rows
    out["risk_bands"] = bands
    json.dump(out, open(OUT / "frozen_model_rescoring.json", "w"), indent=1)
    json.dump(curves, open(OUT / "frozen_model_curves.json", "w"))
    for part in ["val", "test"]:
        print("==", part)
        for m, r in out["partitions"][part]["models"].items():
            o = r["overall"]
            print(f"  {m:24s} roc {o['roc_auc']:.6f} pr {o['pr_auc']:.6f} brier {o['brier']:.6f} ll {o['log_loss']:.6f} ece {o['ece']:.6f}")


if __name__ == "__main__":
    main()
    sys.stdout.flush()
    import os
    os._exit(0)
