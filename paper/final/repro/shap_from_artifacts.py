"""Summaries of the project's saved test-split SHAP matrix (no model is run here)."""
import json, os, sys, pathlib
import numpy as np, pandas as pd
ROOT = pathlib.Path(sys.argv[1]); OUT = pathlib.Path(sys.argv[2])
S = pd.read_parquet(ROOT / "artifacts/explainability/test_split_shap_values.parquet")
idc = [c for c in S.columns if "SK_ID" in c.upper()]
if idc: S = S.set_index(idc[0])
df = pd.read_parquet(ROOT / "data/model_input/model_input.parquet").set_index("SK_ID_CURR").loc[S.index]
feats = list(S.columns)
mabs = S.abs().mean().sort_values(ascending=False)
out = {"n": int(len(S)), "n_features": len(feats), "top20_test": [[k, float(v)] for k, v in mabs.head(20).items()]}
g = df["CODE_GENDER"].astype(str)
res = {}
for lab in ["F", "M"]:
    m = (g == lab).values
    sub = S[m]
    res[lab] = {"n": int(m.sum()), "mean_abs": {k: float(sub[k].abs().mean()) for k in mabs.head(12).index},
                "rank": {k: int(r) for k, r in sub.abs().mean().rank(ascending=False).astype(int).items() if k in mabs.head(12).index},
                "code_gender_signed": {"min": float(sub["CODE_GENDER"].min()), "max": float(sub["CODE_GENDER"].max()),
                                        "mean": float(sub["CODE_GENDER"].mean()), "p05": float(sub["CODE_GENDER"].quantile(.05)),
                                        "p95": float(sub["CODE_GENDER"].quantile(.95)), "share_positive": float((sub["CODE_GENDER"] > 0).mean())}}
out["by_gender"] = res
out["code_gender_overall_mean"] = float(S["CODE_GENDER"].mean())
# family shares of total mean |SHAP|
fam = pd.read_csv(ROOT / "reports/feature_family_reconciliation.csv")
print(fam.columns.tolist()); print(fam.head(3).to_string())
rng = np.random.default_rng(42); idx = rng.choice(len(S), 6000, replace=False)
x = df["APP_EXT_SOURCES_MEAN"].values[idx]; y = S["APP_EXT_SOURCES_MEAN"].values[idx]
rngcol = "APP_EXT_SOURCES_RANGE" if "APP_EXT_SOURCES_RANGE" in df.columns else None
c = df[rngcol].values[idx] if rngcol else np.zeros(len(idx))
out["dependence"] = {"feature": "APP_EXT_SOURCES_MEAN", "x": np.round(x, 4).tolist(), "shap": np.round(y, 4).tolist(), "color": np.round(c.astype(float), 4).tolist(), "color_feature": rngcol}
out["dependence_missing_share"] = float(np.isnan(df["APP_EXT_SOURCES_MEAN"].values).mean())
# binned mean of the dependence
b = pd.DataFrame({"x": df["APP_EXT_SOURCES_MEAN"].values, "s": S["APP_EXT_SOURCES_MEAN"].values}).dropna()
b["bin"] = pd.cut(b.x, np.linspace(0, 0.9, 19))
out["dependence_binned"] = [[float(i.mid), float(v)] for i, v in b.groupby("bin", observed=True).s.mean().items()]
json.dump(out, open(OUT / "shap_test_split_summary.json", "w"))
print("top10 test:", [(k, round(v, 4)) for k, v in mabs.head(10).items()])
for lab in ["F", "M"]:
    print(lab, res[lab]["n"], {k: round(v, 4) for k, v in list(res[lab]["mean_abs"].items())[:12]}); print("   ", res[lab]["code_gender_signed"])
print("overall signed mean CODE_GENDER", out["code_gender_overall_mean"]); print("binned", [(round(a,2), round(b_,3)) for a,b_ in out["dependence_binned"]])
sys.stdout.flush(); os._exit(0)
