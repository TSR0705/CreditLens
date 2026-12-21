"""Flag rate and false-positive rate by group for the deployed chain on validation (re-scored predictions)."""
import json, os, sys, pathlib
import numpy as np, pandas as pd
ROOT = pathlib.Path(sys.argv[1]); EV = pathlib.Path(sys.argv[2])
z = np.load(EV / "frozen_predictions_val.npz")
df = pd.read_parquet(ROOT / "data/model_input/model_input.parquet", columns=["SK_ID_CURR", "CODE_GENDER", "DAYS_BIRTH"]).set_index("SK_ID_CURR").loc[z["sk_id_curr"]]
y = z["y"]; p = z["tuned_xgb_iso_oof"]; flag = p >= 0.16
age = -df["DAYS_BIRTH"].values / 365.25
groups = {"All": np.ones(len(y), bool), "Female": (df.CODE_GENDER.astype(str) == "F").values, "Male": (df.CODE_GENDER.astype(str) == "M").values,
          "Age <25": age < 25, "Age 25-40": (age >= 25) & (age < 40), "Age 40-55": (age >= 40) & (age < 55), "Age 55+": age >= 55}
out = {}
for k, m in groups.items():
    yy, ff = y[m], flag[m]
    tp = int((ff & (yy == 1)).sum()); fp = int((ff & (yy == 0)).sum()); fn = int((~ff & (yy == 1)).sum()); tn = int((~ff & (yy == 0)).sum())
    out[k] = dict(n=int(m.sum()), defaults=int(yy.sum()), tp=tp, fp=fp, fn=fn, tn=tn, flag_rate=(tp + fp) / m.sum(), fpr=fp / (fp + tn), recall=tp / (tp + fn), precision=tp / (tp + fp), mean_pred=float(p[m].mean()), base=float(yy.mean()))
    print(k, {a: (round(b, 4) if isinstance(b, float) else b) for a, b in out[k].items()})
json.dump(out, open(EV / "subgroup_flag_rates_validation.json", "w"), indent=1)
sys.stdout.flush(); os._exit(0)
