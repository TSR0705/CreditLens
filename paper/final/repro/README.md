# Reproducing the paper's re-scored numbers and figures

These scripts fit nothing. They load the model files, split indices and reports already saved in the project and write the JSON files in this folder.

Run from an environment with scikit-learn 1.6.1, XGBoost, LightGBM, pandas, pyarrow and matplotlib:

    python rescore_frozen_models.py   <project_root> <output_dir>   # metrics, bootstrap intervals, paired differences, curves, risk bands
    python shap_from_artifacts.py     <project_root> <output_dir>   # summaries of the saved test-split SHAP matrix
    python subgroup_rates.py          <project_root> <output_dir>   # flag rate and false-positive rate by group (validation)
    python make_figures.py            <project_root> <output_dir> <figure_dir>
    python check_numbers.py           <project_root> <output_dir> <latex_dir>   # 251 table cells checked against the sources

`<project_root>` is the repository folder that contains `artifacts/`, `data/` and `reports/`.

The saved random forest (618 MB) is not re-scored, so the paper gives no bootstrap intervals for it.
The bootstrap uses 1,000 resamples with seed 42; expect small differences in the last digit of an interval if the library versions differ.
