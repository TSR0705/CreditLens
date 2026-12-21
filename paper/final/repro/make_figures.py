"""Figures for the manuscript. Every number is read from the project's saved reports or from the
re-scoring outputs produced by rescore_frozen_models.py and shap_from_artifacts.py.

Usage: python make_figures.py <project_root> <evidence_dir> <figure_dir>
"""
import json
import os
import pathlib
import re
import sys

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
from matplotlib import font_manager as fm

ROOT, EV, FIG = (pathlib.Path(a) for a in sys.argv[1:4])
REP = ROOT / "reports"
FIG.mkdir(parents=True, exist_ok=True)

for f in fm.findSystemFonts():
    if "tinos" in f.lower():
        fm.fontManager.addfont(f)
plt.rcParams.update({
    "font.family": "Tinos", "mathtext.fontset": "stix", "font.size": 8, "axes.titlesize": 8,
    "axes.labelsize": 8, "xtick.labelsize": 7, "ytick.labelsize": 7, "legend.fontsize": 7,
    "axes.linewidth": 0.6, "xtick.major.width": 0.6, "ytick.major.width": 0.6, "xtick.major.size": 2.5,
    "ytick.major.size": 2.5, "lines.linewidth": 1.1, "axes.spines.top": False, "axes.spines.right": False,
    "legend.frameon": False, "pdf.fonttype": 42, "savefig.bbox": "tight", "savefig.pad_inches": 0.02,
    "axes.grid": True, "grid.linewidth": 0.35, "grid.color": "#d9d9d9", "axes.axisbelow": True,
})
# Okabe-Ito palette (colour-vision-deficiency safe)
BLUE, ORANGE, GREEN, VERM, SKY, PURPLE, GREY, BLACK = ("#0072B2", "#E69F00", "#009E73", "#D55E00", "#56B4E9",
                                                       "#CC79A7", "#7a7a7a", "#222222")
W1, W2 = 3.45, 7.1


def save(fig, name):
    fig.savefig(FIG / f"{name}.pdf")
    plt.close(fig)
    print("wrote", name)


def ci_pair(s):
    m = re.search(r"\[([-\d.]+),\s*([-\d.]+)\]", str(s))
    return (float(m.group(1)), float(m.group(2))) if m else (np.nan, np.nan)


# ----------------------------------------------------------------------------------------------
def fig_silver():
    d = json.load(open(REP / "silver/cleaning_summary.json"))["transformations"]
    short = {"application_train": "app_train", "application_test": "app_test", "previous_application": "prev_app",
             "POS_CASH_balance": "POS_CASH"}
    rows = [(f"{short[t['table']]}.{t['column']}", t["affected_rows"], "sentinel" if "365243" in t["transformation"] else "XNA")
            for t in d]
    order = {"app_train": 0, "app_test": 1, "prev_app": 2, "POS_CASH": 3}
    rows.sort(key=lambda r: (order[r[0].split(".")[0]], -r[1]))
    rows = rows[::-1]
    fig, ax = plt.subplots(figsize=(W1, 3.55))
    y = np.arange(len(rows))
    vals = [max(r[1], 0.6) for r in rows]
    ax.barh(y, vals, color=[BLUE if r[2] == "sentinel" else ORANGE for r in rows], height=0.68,
            hatch=None, edgecolor="white", linewidth=0.3)
    for yi, r in zip(y, rows):
        ax.text(max(r[1], 0.6) * 1.25, yi, f"{r[1]:,}", va="center", fontsize=5.6, color=BLACK)
    ax.set_xscale("log"); ax.set_xlim(0.5, 4e7)
    ax.set_yticks(y); ax.set_yticklabels([r[0] for r in rows], fontsize=5.4, family="monospace")
    ax.set_xlabel("Values replaced by null (log scale)")
    ax.grid(axis="y", visible=False)
    ax.legend(handles=[plt.Rectangle((0, 0), 1, 1, color=BLUE), plt.Rectangle((0, 0), 1, 1, color=ORANGE)],
              labels=["365243 day-offset sentinel", "XNA category placeholder"], loc="lower right", fontsize=6.2)
    save(fig, "fig_silver_fixes")


# ----------------------------------------------------------------------------------------------
def fig_curves():
    c = json.load(open(EV / "frozen_model_curves.json"))["test"]
    r = json.load(open(EV / "frozen_model_rescoring.json"))["partitions"]["test"]["models"]
    spec = [("lr_baseline", "Logistic regression", GREEN, (0, (4, 1.5))), ("lgbm_baseline", "LightGBM", ORANGE, (0, (1, 1))),
            ("xgb_baseline", "XGBoost (baseline)", SKY, "-"), ("tuned_xgb", "XGBoost (tuned)", BLUE, "-")]
    fig, axs = plt.subplots(1, 2, figsize=(W2, 2.55))
    for k, lab, col, ls in spec:
        o = r[k]["overall"]
        axs[0].plot(c[k]["fpr"], c[k]["tpr"], color=col, ls=ls, label=f"{lab} ({o['roc_auc']:.4f})")
        axs[1].plot(c[k]["recall"], c[k]["precision"], color=col, ls=ls, label=f"{lab} ({o['pr_auc']:.4f})")
    axs[0].plot([0, 1], [0, 1], color=GREY, lw=0.7, ls=(0, (5, 3)), label="no skill (0.5000)")
    axs[1].axhline(0.0807, color=GREY, lw=0.7, ls=(0, (5, 3)), label="no skill (0.0807)")
    axs[0].set(xlabel="False-positive rate", ylabel="True-positive rate", xlim=(0, 1), ylim=(0, 1.01), title="(a) ROC, test partition")
    axs[1].set(xlabel="Recall", ylabel="Precision", xlim=(0, 1), ylim=(0, 1.0), title="(b) Precision-recall, test partition")
    axs[0].legend(loc="lower right", title="Model (ROC-AUC)", title_fontsize=7)
    axs[1].legend(loc="upper right", title="Model (PR-AUC)", title_fontsize=7)
    fig.tight_layout(w_pad=2.0)
    save(fig, "fig_roc_pr_test")


# ----------------------------------------------------------------------------------------------
def fig_ablation():
    a = pd.read_csv(REP / "ablation_results.csv").set_index("config_key")
    inc = [("app_credit_card", "+ credit card (21)"), ("app_bureau", "+ bureau (26)"), ("app_prev", "+ previous applications (25)"),
           ("app_pos_cash", "+ POS/cash (14)"), ("app_installments", "+ instalments (16)"), ("full_all_tables", "all tables (+109)")]
    logo = [("logo_credit_card", "credit card"), ("logo_derived", "cross-table derived"), ("logo_prev", "previous applications"),
            ("logo_bureau", "bureau"), ("logo_installments", "instalments"), ("logo_pos_cash", "POS/cash")]
    fig, axs = plt.subplots(1, 2, figsize=(W2, 2.2), gridspec_kw={"width_ratios": [1.25, 1]})
    ax = axs[0]
    y = np.arange(len(inc))
    d = np.array([a.loc[k, "delta_roc_auc_vs_app"] for k, _ in inc])
    lo = np.array([a.loc[k, "delta_roc_vs_app_ci_lower"] for k, _ in inc]); hi = np.array([a.loc[k, "delta_roc_vs_app_ci_upper"] for k, _ in inc])
    cols = [SKY] * 5 + [BLUE]
    ax.barh(y, d, color=cols, height=0.62)
    ax.errorbar(d, y, xerr=[d - lo, hi - d], fmt="none", ecolor=BLACK, elinewidth=0.7, capsize=1.8, capthick=0.7)
    for yi, v, h in zip(y, d, hi):
        ax.text(h + 0.0006, yi, f"+{v:.4f}", va="center", fontsize=6.3)
    ax.set_yticks(y); ax.set_yticklabels([l for _, l in inc])
    ax.set_xlim(0, 0.029); ax.set_xlabel(r"$\Delta$ ROC-AUC over application-only (0.7726), validation")
    ax.set_title("(a) Adding one history family to the application form"); ax.grid(axis="y", visible=False)
    ax = axs[1]
    y = np.arange(len(logo))
    d = np.array([a.loc[k, "delta_roc_auc_vs_full"] for k, _ in logo])
    dp = np.array([a.loc[k, "delta_pr_auc_vs_full"] for k, _ in logo])
    ax.barh(y + 0.19, d, color=BLUE, height=0.36, label=r"$\Delta$ ROC-AUC")
    ax.barh(y - 0.19, dp, color=ORANGE, height=0.36, label=r"$\Delta$ PR-AUC")
    ax.axvline(0, color=BLACK, lw=0.6)
    ax.set_yticks(y); ax.set_yticklabels([l for _, l in logo])
    ax.set_xlim(-0.0062, 0.0012); ax.set_xlabel("Change when the family is removed from the full model")
    ax.set_title("(b) Leave-one-family-out"); ax.legend(loc="lower left", fontsize=6.3); ax.grid(axis="y", visible=False)
    fig.tight_layout(w_pad=1.2)
    save(fig, "fig_ablation")


# ----------------------------------------------------------------------------------------------
def fig_imbalance():
    c = pd.read_csv(REP / "calibration_results.csv", keep_default_na=False)
    name = {"Logistic Regression": "LR", "Random Forest": "RF", "XGBoost": "XGB", "LightGBM": "LGBM"}
    strat = {"None": "none", "Class Weight": "class weight", "Positive-Class Weight": "pos. weight", "SMOTE": "SMOTE"}
    order = ["None", "Class Weight", "Positive-Class Weight", "SMOTE"]
    c["s"] = c.imbalance_strategy.map({k: i for i, k in enumerate(order)})
    c = c.sort_values(["s", "model_name"]).reset_index(drop=True)
    labs = [f"{name[m]} · {strat[s]}" for m, s in zip(c.model_name, c.imbalance_strategy)]
    fig, axs = plt.subplots(1, 2, figsize=(W2, 2.5), gridspec_kw={"width_ratios": [1.35, 1]}, sharey=True)
    y = np.arange(len(c))[::-1]
    ax = axs[0]
    ax.hlines(y, c.cal_ece, c.uncal_ece, color="#bdbdbd", lw=1.0, zorder=1)
    ax.scatter(c.uncal_ece, y, s=20, color=VERM, marker="o", label="before calibration", zorder=3)
    ax.scatter(c.cal_ece, y, s=20, facecolor="white", edgecolor=BLUE, marker="s", linewidth=0.9, label="after isotonic calibration", zorder=3)
    ax.set_xscale("log"); ax.set_xlim(8e-4, 0.6); ax.set_yticks(y); ax.set_yticklabels(labs, fontsize=6.6)
    ax.set_xlabel("Expected calibration error on validation (log scale)"); ax.set_title("(a) Probability quality")
    ax.legend(loc="upper right", fontsize=6.3); ax.grid(axis="y", visible=False)
    ax = axs[1]
    ax.scatter(c.uncal_pr_auc, y, s=20, color=BLACK, marker="D", zorder=3)
    for yi, v in zip(y, c.uncal_pr_auc):
        ax.text(v + 0.0035, yi, f"{v:.4f}", va="center", fontsize=6)
    ax.axvline(0.0807, color=GREY, lw=0.7, ls=(0, (5, 3))); ax.text(0.084, y.min() - 0.35, "no skill", fontsize=6, color=GREY, va="top")
    ax.set_xlim(0.06, 0.325); ax.set_ylim(y.min() - 0.9, y.max() + 0.6)
    ax.set_xlabel("PR-AUC on validation (uncalibrated)"); ax.set_title("(b) Ranking quality"); ax.grid(axis="y", visible=False)
    fig.tight_layout(w_pad=0.8)
    save(fig, "fig_imbalance_calibration")


# ----------------------------------------------------------------------------------------------
def fig_decision():
    t = pd.read_csv(REP / "threshold_analysis.csv")
    d = pd.read_csv(REP / "decision_threshold_analysis.csv")
    fig, axs = plt.subplots(1, 2, figsize=(W2, 2.5))
    ax = axs[0]
    ax.plot(t.threshold, t.precision.where(t.tp + t.fp > 0), color=BLUE, label="Precision")
    ax.plot(t.threshold, t.recall, color=VERM, ls=(0, (4, 1.5)), label="Recall")
    ax.plot(t.threshold, t.f1, color=GREEN, ls=(0, (1, 1)), label=r"$F_1$")
    ax.plot(t.threshold, t.f2, color=ORANGE, ls="-.", label=r"$F_2$")
    for x, lab, yy in [(0.09, "0.09", 0.93), (0.16, "0.16", 0.84), (0.50, "0.50", 0.93)]:
        ax.axvline(x, color=GREY, lw=0.6, ls=":"); ax.text(x + 0.008, yy, lab, fontsize=6.3, color=GREY)
    ax.set(xlim=(0.05, 0.95), ylim=(0, 1.0), xlabel=r"Decision threshold $\tau$", ylabel="Metric value",
           title="(a) Operating characteristics, validation")
    ax.legend(loc="center right")
    ax = axs[1]
    for ratio, col, ls, bayes in [("5:1", SKY, "-", 1 / 6), ("10:1", BLUE, (0, (4, 1.5)), 1 / 11), ("20:1", BLACK, (0, (1, 1)), 1 / 21)]:
        g = d[d.cost_ratio == ratio].sort_values("threshold")
        ax.plot(g.threshold, g.cost_per_applicant, color=col, ls=ls, label=f"{ratio}")
        i = g.cost_per_applicant.idxmin()
        ax.scatter([g.threshold[i]], [g.cost_per_applicant[i]], s=18, color=col, zorder=4, edgecolor="white", linewidth=0.5)
        ax.scatter([bayes], [np.interp(bayes, g.threshold, g.cost_per_applicant)], s=22, marker="x", color=VERM, zorder=5, linewidth=0.9)
    ax.scatter([], [], s=18, color=GREY, label="empirical minimum"); ax.scatter([], [], s=22, marker="x", color=VERM, label=r"$1/(1+C_{FN}/C_{FP})$")
    ax.set(xlim=(0.0, 0.7), ylim=(0.2, 1.65), xlabel=r"Decision threshold $\tau$", ylabel="Expected cost per applicant",
           title="(b) Cost under assumed FN:FP ratios, validation")
    ax.legend(loc="lower right", ncol=2, columnspacing=1.0, title=r"$C_{FN}:C_{FP}$", title_fontsize=7)
    fig.tight_layout(w_pad=2.0)
    save(fig, "fig_threshold_cost")


# ----------------------------------------------------------------------------------------------
def fig_reliability():
    c = json.load(open(EV / "frozen_model_curves.json"))
    spec = [("tuned_xgb", "uncalibrated", BLUE, "o", "-"), ("tuned_xgb_iso_val_fit", "isotonic fitted on validation", VERM, "s", (0, (4, 1.5))),
            ("tuned_xgb_iso_oof", "isotonic fitted out-of-fold on train", GREEN, "^", (0, (1, 1)))]
    fig, axs = plt.subplots(2, 2, figsize=(W2, 3.15), gridspec_kw={"height_ratios": [3.2, 1]}, sharex="col")
    for j, (part, ttl) in enumerate([("val", "(a) Validation partition"), ("test", "(b) Test partition")]):
        ax = axs[0, j]
        ax.plot([0, 1], [0, 1], color=GREY, lw=0.7, ls=(0, (5, 3)))
        for k, lab, col, mk, ls in spec:
            r = np.array(c[part][k]["reliability"])
            ax.plot(r[:, 0], r[:, 1], color=col, marker=mk, ms=3, ls=ls, label=lab, markerfacecolor="white", markeredgewidth=0.8)
        ax.set(xlim=(0, 1), ylim=(0, 1.02), ylabel="Observed default rate", title=ttl)
        if j == 0:
            ax.legend(loc="upper left", fontsize=6.4)
        ax = axs[1, j]
        h = np.array(c[part]["tuned_xgb"]["hist"]); edges = np.linspace(0, 1, 51)
        ax.bar(edges[:-1], h / h.sum(), width=0.02, align="edge", color=BLUE, alpha=0.75)
        ax.set_yscale("log"); ax.set(xlabel="Mean predicted probability (ten equal-width bins)", ylabel="Share")
    fig.tight_layout(h_pad=0.3, w_pad=1.8)
    save(fig, "fig_reliability")


# ----------------------------------------------------------------------------------------------
def fig_shap_global():
    s = pd.read_csv(REP / "shap_vs_native_importance.csv")
    st = pd.read_csv(REP / "shap_stability.csv")[["feature", "number_of_appearances_in_top20"]].dropna()
    st = st[st.feature != "ALL_MODEL_FEATURES"].set_index("feature").number_of_appearances_in_top20
    s = s.sort_values("shap_rank")
    fig, ax = plt.subplots(figsize=(W1, 3.7))
    y = np.arange(len(s))[::-1]
    ax.barh(y, s.shap_mean_abs, color=BLUE, height=0.66)
    for yi, v in zip(y, s.shap_mean_abs):
        ax.text(v + 0.006, yi, f"{v:.3f}", va="center", fontsize=5.8)
    ax.set_yticks(y); ax.set_yticklabels(s.feature, fontsize=5.3, family="monospace")
    ax.set_xlim(0, 0.69); ax.set_xticks([0, 0.1, 0.2, 0.3, 0.4])
    ax.set_xlabel(r"Mean $|\mathrm{SHAP}|$ (log-odds), validation sample $n=5{,}000$", x=0.36)
    ax.grid(axis="y", visible=False)
    ax.text(0.565, len(s) - 0.15, "gain\nrank", ha="center", va="bottom", fontsize=5.8)
    ax.text(0.652, len(s) - 0.15, "top-20\nof 10", ha="center", va="bottom", fontsize=5.8)
    for yi, f, nr in zip(y, s.feature, s.native_rank):
        ax.text(0.565, yi, f"{int(nr)}", ha="center", va="center", fontsize=5.8, color=(VERM if abs(nr - s.set_index('feature').shap_rank[f]) >= 10 else BLACK))
        ax.text(0.652, yi, f"{int(st.get(f, 0))}", ha="center", va="center", fontsize=5.8)
    ax.set_ylim(-0.7, len(s) + 0.9)
    save(fig, "fig_shap_global")


# ----------------------------------------------------------------------------------------------
def fig_shap_dependence():
    d = json.load(open(EV / "shap_test_split_summary.json"))
    x = np.array(d["dependence"]["x"], dtype=float); y = np.array(d["dependence"]["shap"], dtype=float)
    m = ~np.isnan(x)
    fig, ax = plt.subplots(figsize=(W1, 2.25))
    ax.scatter(x[m], y[m], s=2.2, color=SKY, alpha=0.35, linewidths=0, rasterized=True)
    b = np.array(d["dependence_binned"])
    ax.plot(b[:, 0], b[:, 1], color=BLACK, marker="o", ms=2.4, lw=1.0, label="bin mean (all 46,127 applicants)")
    ax.axhline(0, color=GREY, lw=0.6, ls=(0, (5, 3)))
    ax.set(xlabel="APP_EXT_SOURCES_MEAN (mean of the available external scores)", ylabel="SHAP value (log-odds)", xlim=(0, 0.9))
    ax.legend(loc="upper right", fontsize=6.4)
    fig.savefig(FIG / "fig_shap_dependence.pdf", dpi=400); plt.close(fig); print("wrote fig_shap_dependence")


# ----------------------------------------------------------------------------------------------
def fig_stability():
    e = pd.read_csv(REP / "e5_shap_stability.csv").set_index("strategy")
    S, M = e.loc["Standard XGBoost"], e.loc["SMOTE XGBoost"]
    fig, axs = plt.subplots(1, 2, figsize=(W2, 2.15), gridspec_kw={"width_ratios": [1.45, 1]})
    ax = axs[0]
    labs = [r"Kendall $\tau$" + "\n(global ranking)", "Top-10\noverlap", "Jaccard,\ntop-3 factors", "Jaccard,\ntop-4 factors", "Jaccard,\ntop-5 factors"]
    keys = ["mean_kendall_tau", "top10_overlap", "jaccard_k3_mean", "jaccard_k4_mean", "jaccard_k5_mean"]
    x = np.arange(len(keys)); w = 0.37
    b1 = ax.bar(x - w / 2, [S[k] for k in keys], w, color=BLUE, label="standard retraining")
    b2 = ax.bar(x + w / 2, [M[k] for k in keys], w, color=ORANGE, hatch="///", edgecolor="white", linewidth=0.3, label="SMOTE retraining")
    for bars in (b1, b2):
        for r in bars:
            ax.text(r.get_x() + r.get_width() / 2, r.get_height() + 0.012, f"{r.get_height():.2f}", ha="center", fontsize=6)
    ax.set_xticks(x); ax.set_xticklabels(labs, fontsize=6.5); ax.set_ylim(0, 1.0); ax.set_ylabel("Mean over 105 model pairs")
    ax.set_title("(a) Agreement of explanations across 15 bootstrap retrains"); ax.legend(loc="upper right"); ax.grid(axis="x", visible=False)
    ax = axs[1]
    keys = ["low_band_retention", "med_band_retention", "high_band_retention"]; x = np.arange(3)
    b1 = ax.bar(x - w / 2, [S[k] for k in keys], w, color=BLUE); b2 = ax.bar(x + w / 2, [M[k] for k in keys], w, color=ORANGE, hatch="///", edgecolor="white", linewidth=0.3)
    for bars in (b1, b2):
        for r in bars:
            ax.text(r.get_x() + r.get_width() / 2, r.get_height() + 1.2, f"{r.get_height():.0f}", ha="center", fontsize=6)
    ax.set_xticks(x); ax.set_xticklabels(["LOW\n(<0.09)", "MEDIUM\n(0.09-0.25)", "HIGH\n" + r"($\geq$0.25)"], fontsize=6.5)
    ax.set_ylim(0, 112); ax.set_ylabel("Applicants keeping their band (%)"); ax.set_title("(b) Raw-score band retention"); ax.grid(axis="x", visible=False)
    fig.tight_layout(w_pad=1.6)
    save(fig, "fig_shap_stability")


# ----------------------------------------------------------------------------------------------
def fig_subgroup():
    s = pd.read_csv(REP / "subgroup_analysis.csv")
    s = s[s.sample_size > 1].reset_index(drop=True)
    lab = {"Full Population": "All applicants", "Female (F)": "Female", "Male (M)": "Male", "Under 25": "Age < 25", "25-40": "Age 25-40",
           "40-55": "Age 40-55", "55 and above": "Age 55+"}
    names = [f"{lab[n]}  (n = {k:,}; {r:.1f}%)" for n, k, r in zip(s.subgroup_name, s.sample_size, s.default_rate)]
    y = np.arange(len(s))[::-1]
    fig, axs = plt.subplots(1, 3, figsize=(W2, 2.2), sharey=True, gridspec_kw={"width_ratios": [1, 1, 1]})
    for ax, col, cicol, ttl, xl, c in [(axs[0], "roc_auc", "roc_auc_ci", "(a) ROC-AUC", (0.70, 0.82), BLUE),
                                       (axs[1], "recall_at_016", "recall_ci", r"(b) Recall at $\tau=0.16$", (0.2, 0.65), VERM),
                                       (axs[2], "precision_at_016", "precision_ci", r"(c) Precision at $\tau=0.16$", (0.2, 0.65), GREEN)]:
        v = s[col].values; ci = np.array([ci_pair(x) for x in s[cicol]])
        ax.errorbar(v, y, xerr=[v - ci[:, 0], ci[:, 1] - v], fmt="o", ms=3.2, color=c, ecolor=c, elinewidth=0.9, capsize=2, capthick=0.8)
        ax.axvline(v[0], color=GREY, lw=0.6, ls=(0, (5, 3)))
        ax.set_xlim(*xl); ax.set_title(ttl); ax.grid(axis="y", visible=False)
        ax.axhline(y[0] - 0.5, color="#bdbdbd", lw=0.5); ax.axhline(y[2] - 0.5, color="#bdbdbd", lw=0.5)
    axs[0].set_yticks(y); axs[0].set_yticklabels(names, fontsize=6.6)
    fig.tight_layout(w_pad=1.0)
    save(fig, "fig_subgroup")


if __name__ == "__main__":
    for f in [fig_silver, fig_curves, fig_ablation, fig_imbalance, fig_decision, fig_reliability, fig_shap_global,
              fig_shap_dependence, fig_stability, fig_subgroup]:
        f()
    sys.stdout.flush()
    os._exit(0)
