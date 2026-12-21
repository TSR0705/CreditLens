"""Cross-check the manuscript tables against the project's reports and the re-scoring outputs."""
import json, re, sys, pathlib, os
import pandas as pd, numpy as np
ROOT=pathlib.Path(sys.argv[1]); EV=pathlib.Path(sys.argv[2]); TEX=pathlib.Path(sys.argv[3])
tex=" ".join(open(f).read() for f in sorted(TEX.glob("*.tex"))); tex=re.sub(r"\s+"," ",tex); tex=re.sub(r"\\tb\{([^}]*)\}", r"\1", tex)
ok=0; bad=[]
def need(label, s):
    global ok
    if re.sub(r"\s+"," ",s) in tex: ok+=1
    else: bad.append((label,s))
REP=ROOT/"reports"
f4=lambda x:f"{x:.4f}"; f3=lambda x:f"{x:.3f}"
# baselines
b=pd.read_csv(REP/"baseline_model_comparison.csv").set_index("model")
names={"Logistic Regression":"Logistic regression","Random Forest":"Random forest","LightGBM":"LightGBM","XGBoost":"XGBoost"}
for m,n in names.items():
    r=b.loc[m]
    need("val "+m, f"{f4(r.validation_roc_auc)}" ); need("val pr "+m, f4(r.validation_pr_auc)); need("val ll "+m, f4(r.validation_log_loss))
    need("val pr/rec "+m, f"{f3(r.validation_precision)} / {f3(r.validation_recall)}"); need("test pr/rec "+m, f"{f3(r.test_precision)} / {f3(r.test_recall)}")
    need("fit "+m, f"{r.training_time_seconds:.1f} \\\\")
mc=pd.read_csv(REP/"model_comparison.csv")
print(mc[["model","strategy","threshold","roc_auc","pr_auc","log_loss","brier_score","ece","precision","recall","f1","tp","fp","fn"]].round(4).to_string())
R=json.load(open(EV/"frozen_model_rescoring.json"))["partitions"]
T=R["test"]; V=R["val"]
for m,lab in [("lr_baseline","LR"),("lgbm_baseline","LGBM"),("xgb_baseline","XGB")]:
    o=T["models"][m]["overall"]; c=T["bootstrap_ci"][m]
    need("ci roc "+lab, f"{f4(o['roc_auc'])}"); need("ci roc int "+lab, f"[{f4(c['roc_auc'][0])}, {f4(c['roc_auc'][1])}]"); need("ci pr int "+lab, f"[{f4(c['pr_auc'][0])}, {f4(c['pr_auc'][1])}]")
# ablation
a=pd.read_csv(REP/"ablation_results.csv").set_index("config_key")
for k in a.index:
    r=a.loc[k]; need("abl "+k, f"& {int(r.feature_count)} & "); need("abl roc "+k, f4(r.roc_auc)); need("abl pr "+k, f4(r.pr_auc))
    if r.experiment_type=="incremental" and k!="app_only": need("abl d "+k, f"$+{r.delta_roc_auc_vs_app:.4f}$ & $+{r.delta_pr_auc_vs_app:.4f}$")
    if r.experiment_type=="leave_one_group_out":
        d1=r.delta_roc_auc_vs_full; d2=r.delta_pr_auc_vs_full
        need("abl logo "+k, f"${'+' if d1>0 else '-'}{abs(d1):.4f}$ & ${'+' if d2>0 else '-'}{abs(d2):.4f}$")
# grid
g=pd.read_csv(REP/"calibration_results.csv", keep_default_na=False)
for _,r in g.iterrows():
    need("grid "+r.config_id, f"{f4(r.uncal_roc_auc)} & " ); need("grid row "+r.config_id, f"{f4(r.uncal_brier_score)} & {f4(r.uncal_ece)} & {f3(r.uncal_precision)} & {f3(r.uncal_recall)}")
    need("grid cal "+r.config_id, f"{f4(r.cal_brier_score)} & ")
    for v in [r.uncal_pr_auc, r.cal_pr_auc, r.cal_ece]: need("grid v "+r.config_id, f4(v))
    need("grid calrec "+r.config_id, f"{f3(r.cal_recall)} \\\\")
# thresholds (phase 8)
t=pd.read_csv(REP/"threshold_analysis.csv")
for th in [0.50,0.17,0.16,0.09,0.08]:
    r=t.loc[(t.threshold-th).abs().idxmin()]
    need(f"opp {th}", f"{th:.2f} & {f3(r.precision)} & {f3(r.recall)} & ")
    need(f"opp cnt {th}", f"{int(r.tp):,} / {int(r.fp):,} / {int(r.fn):,}")
# cost
c=pd.read_csv(REP/"cost_analysis.csv"); d=pd.read_csv(REP/"decision_threshold_analysis.csv")
for ratio,col in [("1:1","cost_1_1"),("2:1","cost_1_2"),("5:1","cost_1_5"),("10:1","cost_1_10")]:
    i=c[col].idxmin(); at=c.loc[(c.threshold-0.5).abs().idxmin(),col]
    need("cost "+ratio, f"{c.threshold[i]:.2f} & {c[col][i]:.4f} & {at:.4f} & ")
    need("cost fpfn "+ratio, f"{int(c.fp[i]):,} & {int(c.fn[i]):,} \\\\")
gg=d[d.cost_ratio=="20:1"]; i=gg.cost_per_applicant.idxmin(); at=gg.loc[(gg.threshold-0.5).abs().idxmin(),"cost_per_applicant"]
need("cost 20", f"{gg.threshold[i]:.2f} & {gg.cost_per_applicant[i]:.4f} & {at:.4f} & {20*3724/46127:.4f} & {int(gg.fp[i]):,} & {int(gg.fn[i]):,}")
# held-out operating points
for m,ths in [("tuned_xgb",["0.5","0.17","0.16","0.09"]),("tuned_xgb_iso_oof",["0.16","0.09"]),("xgb_baseline",["0.5"]),("tuned_xgb_iso_val_fit",["0.16"])]:
    for th in ths:
        x=T["models"][m]["at"][th]
        need(f"held {m} {th}", f"{f3(x['precision'])} & {f3(x['recall'])} & {f3(x['f1'])} & {x['tp']:,} / {x['fp']:,} / {x['fn']:,}")
o=T["models"]["tuned_xgb_iso_oof"]["overall"]; need("oof test", f"{f4(o['roc_auc'])} & {f4(o['pr_auc'])} & {f4(o['log_loss'])} & {f4(o['brier'])}")
need("oof test ece", f4(o["ece"])); need("oof brier5", f"{o['brier']:.5f}")
for part,P in [("val",V),("test",T)]:
    u=P["models"]["tuned_xgb"]["overall"]; need("uncal brier5 "+part, f"{u['brier']:.5f}"); need("uncal ece "+part, f4(u["ece"]))
ov=V["models"]["tuned_xgb_iso_oof"]["overall"]; need("oof val", f"{ov['brier']:.5f} & {f4(ov['log_loss'])} & {f4(ov['ece'])} & {f4(ov['roc_auc'])} & {f4(ov['pr_auc'])}")
# paired
P=T["paired_differences"]
def pm(x,nd=4): return f"{'+' if x>=0 else '-'}{abs(x):.{nd}f}"
for key in ["xgb_baseline__minus__lr_baseline","xgb_baseline__minus__lgbm_baseline","tuned_xgb__minus__xgb_baseline","tuned_xgb__minus__lgbm_baseline","tuned_xgb_iso_oof__minus__tuned_xgb"]:
    for mk,nd in [("roc_auc",4),("pr_auc",4),("log_loss",4),("brier",5)]:
        x=P[key][mk]; s=f"${pm(x['point'],nd)}$ $[{pm(x['ci'][0],nd)},{pm(x['ci'][1],nd)}]$"
        s=s.replace("[+0.0000,","[\\phantom{+}0.0000,")
        need(f"paired {key} {mk}", s)
x=P["tuned_xgb_iso_val_fit__minus__tuned_xgb"]
need("paired valfit ll", f"${pm(x['log_loss']['point'])}$ $[{pm(x['log_loss']['ci'][0])},{pm(x['log_loss']['ci'][1])}]$"); need("paired valfit brier", f"${pm(x['brier']['point'],5)}$ $[{pm(x['brier']['ci'][0],5)},{pm(x['brier']['ci'][1],5)}]$")
# bands
Bd=json.load(open(EV/"frozen_model_rescoring.json"))["risk_bands"]
for part in ["val","test"]:
    for r in Bd[part]["tuned_xgb_iso_oof"]:
        need(f"band {part} {r['band']}", f"{r['n']:,} & {r['share']*100:.1f}\\% & {r['default_rate']*100:.2f}\\% & {r['mean_pred']*100:.2f}\\%")
# subgroup
s=pd.read_csv(REP/"subgroup_analysis.csv"); fr=json.load(open(EV/"subgroup_flag_rates_validation.json"))
key={"Full Population":"All","Female (F)":"Female","Male (M)":"Male","Under 25":"Age <25","25-40":"Age 25-40","40-55":"Age 40-55","55 and above":"Age 55+"}
def ci(sx,nd): 
    from decimal import Decimal, ROUND_HALF_UP
    m=re.search(r"\[([\d.]+), ([\d.]+)\]",sx); q=Decimal(10)**-nd
    return f"[{Decimal(m.group(1)).quantize(q, rounding=ROUND_HALF_UP)}, {Decimal(m.group(2)).quantize(q, rounding=ROUND_HALF_UP)}]"
for _,r in s.iterrows():
    if r.sample_size<2: continue
    f=fr[key[r.subgroup_name]]
    need("sub "+r.subgroup_name, f"{int(r.sample_size):,} & {r.default_rate:.2f}\\% & {r.roc_auc:.4f} {ci(r.roc_auc_ci,4)} & {r.ece:.4f} & {r.precision_at_016:.3f} {ci(r.precision_ci,3)} & {r.recall_at_016:.3f} {ci(r.recall_ci,3)} & {f['flag_rate']*100:.1f}\\% & {f['fpr']*100:.1f}\\%")
# stability
e=pd.read_csv(REP/"e5_shap_stability.csv").set_index("strategy"); S_,M_=e.loc["Standard XGBoost"],e.loc["SMOTE XGBoost"]
for k in ["mean_kendall_tau","top10_overlap","jaccard_k3_mean","jaccard_k4_mean","jaccard_k5_mean"]: need("stab "+k, f"& {S_[k]:.4f} & {M_[k]:.4f} \\\\")
need("stab band", f"{S_.low_band_retention:.1f} / {S_.med_band_retention:.1f} / {S_.high_band_retention:.1f} & {M_.low_band_retention:.1f} / {M_.med_band_retention:.1f} / {M_.high_band_retention:.1f}")
need("stab change", f"{S_.risk_band_change_pct:.1f}\\% & {M_.risk_band_change_pct:.1f}\\%")
print("checks passed:",ok,"failed:",len(bad))
for l,s_ in bad: print("  MISSING:",l,"|",s_)
sys.stdout.flush(); os._exit(0)
