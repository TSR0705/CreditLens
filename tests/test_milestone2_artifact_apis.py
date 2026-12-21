"""Tests for Milestone 2 read-only backend artifact endpoints."""

import json
import pytest
from starlette.testclient import TestClient

from api.app.main import app


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as c:
        yield c


# ------------------------------------------------------------------ 1. Decision curves
def test_decision_curves_full_and_filtered(client):
    r = client.get("/api/research/decision-curves")
    assert r.status_code == 200
    d = r.json()
    assert d["available_cost_ratios"] == ["5:1", "10:1", "20:1"]
    assert len(d["threshold_rows"]) == 297
    assert len(d["cost_matrix_rows"]) == 91
    assert set(d["optimal_by_ratio"]) == {"5:1", "10:1", "20:1"}
    assert "assumed" in d["cost_assumption_disclosure"].lower()
    assert len(d["risk_bands_validation"]) == 3
    assert len(d["risk_bands_test"]) == 3

    r_5 = client.get("/api/research/decision-curves?cost_ratio=5:1")
    assert r_5.status_code == 200
    d5 = r_5.json()
    assert d5["selected_cost_ratio"] == "5:1"
    assert len(d5["threshold_rows"]) == 99
    assert all(row["cost_ratio"] == "5:1" for row in d5["threshold_rows"])

    assert client.get("/api/research/decision-curves?cost_ratio=99:1").status_code == 422


# ------------------------------------------------------------------ 2. Experiments
def test_experiments_registry_filters_and_pagination(client):
    r = client.get("/api/research/experiments?limit=10&offset=0")
    assert r.status_code == 200
    d = r.json()
    assert d["total_experiments"] == 32
    assert d["status_counts"] == {"COMPLETED": 32}
    assert len(d["experiments"]) == 10
    assert len(d["ablation_results"]) == 13
    assert len(d["shap_stability"]) == 2
    assert d["shap_stability"][0]["mean_kendall_tau"] == pytest.approx(0.7182, abs=1e-4)

    r_page2 = client.get("/api/research/experiments?limit=10&offset=10")
    assert r_page2.status_code == 200
    ids_p1 = {x["experiment_id"] for x in d["experiments"]}
    ids_p2 = {x["experiment_id"] for x in r_page2.json()["experiments"]}
    assert ids_p1.isdisjoint(ids_p2)

    r_abl = client.get("/api/research/experiments?experiment_name=Ablation")
    assert r_abl.status_code == 200
    assert r_abl.json()["filtered_count"] == 13


# ------------------------------------------------------------------ 3. Subgroups
def test_subgroups_returns_cis_and_disclaimer(client):
    r = client.get("/api/research/subgroups")
    assert r.status_code == 200
    d = r.json()
    assert len(d["subgroups"]) == 8
    assert "not constitute legal fairness certification" in d["fairness_disclaimer"].lower()
    female = next(s for s in d["subgroups"] if s["subgroup_name"] == "Female (F)")
    assert female["sample_size"] == 30268
    assert female["roc_auc"] == pytest.approx(0.7965, abs=1e-4)
    assert female["roc_auc_ci"] is not None
    assert female["flag_rate_at_016"] is not None

    unknown = next(s for s in d["subgroups"] if "Unknown" in s["subgroup_name"])
    assert unknown["sample_size"] == 1
    assert unknown["roc_auc"] is None

    r_gender = client.get("/api/research/subgroups?dimension=Gender")
    assert r_gender.status_code == 200
    assert len(r_gender.json()["subgroups"]) == 3


# ------------------------------------------------------------------ 4. Pipeline metrics
def test_pipeline_metrics_and_no_local_paths(client):
    r = client.get("/api/data/pipeline-metrics")
    assert r.status_code == 200
    d = r.json()
    assert d["bronze_tables_count"] == 8
    assert d["bronze_all_passed"] is True
    assert d["bronze_total_rows"] == 58489893
    assert len(d["bronze_tables"]) == 8
    assert d["silver_tables_cleaned"] == 8
    assert d["silver_transformations_count"] == 22
    assert len(d["gold_joins"]) == 10
    assert d["gold_zero_row_explosion"] is True
    assert d["spark_execution"]["master"] == "local[*]"
    assert "not a distributed" in d["spark_execution"]["execution_note"].lower()
    # Ensure no Windows machine paths leak
    raw_text = json.dumps(d)
    assert "C:\\" not in raw_text
    assert "java_home" not in raw_text.lower()
    assert "hadoop_home" not in raw_text.lower()


# ------------------------------------------------------------------ 5. Feature dictionary
def test_feature_dictionary_search_filter_and_pagination(client):
    r = client.get("/api/data/dictionary?limit=20&offset=0")
    assert r.status_code == 200
    d = r.json()
    assert d["total_features"] == 256
    assert d["data_type_counts"]["numeric"] == 240
    assert d["data_type_counts"]["categorical"] == 16
    assert len(d["features"]) == 20
    assert sum(d["family_counts"].values()) == 256

    r_cat = client.get("/api/data/dictionary?data_type=categorical&limit=50")
    assert r_cat.status_code == 200
    assert r_cat.json()["filtered_count"] == 16
    assert all(f["data_type"] == "categorical" for f in r_cat.json()["features"])

    r_q = client.get("/api/data/dictionary?q=EXT_SOURCES_MEAN")
    assert r_q.status_code == 200
    assert r_q.json()["filtered_count"] >= 1
    assert r_q.json()["features"][0]["description_status"] == "curated"

    assert client.get("/api/data/dictionary?data_type=boolean").status_code == 422


# ------------------------------------------------------------------ 6. Prediction history
def test_prediction_history_pagination_and_classification(client):
    r = client.get("/api/predictions/history?limit=10&offset=0")
    assert r.status_code == 200
    d = r.json()
    assert d["total"] >= 199
    assert len(d["items"]) == 10
    assert d["counts_by_type"]["SEEDED_SAMPLE"] == 10
    assert d["counts_by_type"]["ILLUSTRATIVE_ESTIMATE"] >= 130
    assert d["counts_by_type"]["GENUINE_MODEL"] >= 59

    r_sample = client.get("/api/predictions/history?inference_type=SEEDED_SAMPLE&limit=50")
    assert r_sample.status_code == 200
    assert all(i["inference_type"] == "SEEDED_SAMPLE" for i in r_sample.json()["items"])

    r_heur = client.get("/api/predictions/history?inference_type=ILLUSTRATIVE_ESTIMATE&limit=50")
    assert r_heur.status_code == 200
    assert all(i["inference_type"] == "ILLUSTRATIVE_ESTIMATE" for i in r_heur.json()["items"])


# ------------------------------------------------------------------ 7. Model card
def test_model_card_sanitizes_paths_and_includes_evidence_ledger(client):
    r = client.get("/api/model/card")
    assert r.status_code == 200
    d = r.json()
    assert "model_card" in d
    assert len(d["evidence_ledger"]) == 5
    assert all(e["exists"] for e in d["evidence_ledger"])
    raw_text = json.dumps(d)
    assert "c:/Users/" not in raw_text
    assert "C:\\Users\\" not in raw_text


# ------------------------------------------------------------------ 8. Calibration bins
@pytest.mark.parametrize("partition", ["val", "test"])
def test_calibration_bins_matches_rescoring(client, partition):
    r = client.get(f"/api/model/calibration-bins?partition={partition}&model_key=tuned_xgb_iso_oof")
    assert r.status_code == 200
    d = r.json()
    assert d["partition"] == partition
    assert d["model_key"] == "tuned_xgb_iso_oof"
    assert d["sample_size"] == 46127
    assert len(d["bins"]) >= 5
    assert sum(b["count"] for b in d["bins"]) == 46127
    for b in d["bins"]:
        assert 0.0 <= b["mean_predicted"] <= 1.0
        assert 0.0 <= b["observed_rate"] <= 1.0
        assert b["abs_gap"] == pytest.approx(abs(b["observed_rate"] - b["mean_predicted"]), abs=1e-6)
    assert len(d["historical_comparison_rows"]) == 3

    assert client.get("/api/model/calibration-bins?partition=invalid").status_code == 422
    assert client.get("/api/model/calibration-bins?partition=val&model_key=unknown").status_code == 404


# ------------------------------------------------------------------ Missing & malformed artifact validation
def test_artifact_service_missing_and_malformed_validation(tmp_path, monkeypatch):
    from fastapi import HTTPException
    from api.app.services import artifact_service

    missing = tmp_path / "does_not_exist.json"
    with pytest.raises(HTTPException) as exc404:
        artifact_service._load_json(missing, "test missing")
    assert exc404.value.status_code == 404

    bad_json = tmp_path / "bad.json"
    bad_json.write_text("{not valid json", encoding="utf-8")
    with pytest.raises(HTTPException) as exc500:
        artifact_service._load_json(bad_json, "test bad json")
    assert exc500.value.status_code == 500

    monkeypatch.setattr(artifact_service, "EXPERIMENT_REGISTRY_PATH", missing)
    with pytest.raises(HTTPException) as exc_reg:
        artifact_service.get_experiments()
    assert exc_reg.value.status_code == 404
