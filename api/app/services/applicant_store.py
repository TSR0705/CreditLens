"""Read-only access to the model-ready applicant tables (Phase 5 output).

Uses single-threaded fragment/row-group Parquet scans so the API fits cleanly
within 512 MB RAM containers without loading the entire 142 MB table.
"""

from functools import lru_cache
import gc
import pathlib
import threading
from typing import List, Optional

import pandas as pd
import pyarrow as pa
import pyarrow.parquet as pq

from api.app.core.config import MODEL_INPUT_PATH, MODEL_INPUT_TEST_PATH, SPLITS_DIR

pa.set_cpu_count(1)
pa.set_io_thread_count(1)

ID_COL = "SK_ID_CURR"
_SCAN_LOCK = threading.Lock()


def _parquet_files(path: pathlib.Path) -> List[pathlib.Path]:
    if not path.exists():
        return []
    return sorted(path.glob("*.parquet")) if path.is_dir() else [path]


def _ids_from_parquet(path, column: str = ID_COL) -> List[int]:
    files = _parquet_files(path)
    if not files:
        return []
    out: List[int] = []
    with _SCAN_LOCK:
        for fp in files:
            pf = pq.ParquetFile(fp)
            for rg in range(pf.num_row_groups):
                out.extend(pf.read_row_group(rg, columns=[column], use_threads=False).column(0).to_pylist())
        pa.default_memory_pool().release_unused()
    return out


def scan_rows_by_id(path: pathlib.Path, ids: List[int]) -> pd.DataFrame:
    """Read only matching rows by SK_ID_CURR fragment-by-fragment (bounded memory)."""
    target = set(ids)
    files = _parquet_files(path)
    if not target or not files:
        return pd.DataFrame()
    found = []
    with _SCAN_LOCK:
        for fp in files:
            if not target:
                break
            pf = pq.ParquetFile(fp)
            for rg in range(pf.num_row_groups):
                if not target:
                    break
                rg_ids = pf.read_row_group(rg, columns=[ID_COL], use_threads=False).column(0).to_pylist()
                hit_indices = [i for i, val in enumerate(rg_ids) if val in target]
                if hit_indices:
                    tbl = pf.read_row_group(rg, use_threads=False).take(hit_indices)
                    found.append(tbl.to_pandas())
                    for i in hit_indices:
                        target.discard(rg_ids[i])
        pa.default_memory_pool().release_unused()
        gc.collect()
    if not found:
        return pd.DataFrame()
    return pd.concat(found, ignore_index=True)


@lru_cache(maxsize=1)
def labelled_ids() -> frozenset:
    """All applicant IDs in the labelled model-input table (application_train population)."""
    return frozenset(_ids_from_parquet(MODEL_INPUT_PATH))


@lru_cache(maxsize=1)
def inference_ids() -> frozenset:
    """All applicant IDs in the unlabelled inference table (application_test population)."""
    return frozenset(_ids_from_parquet(MODEL_INPUT_TEST_PATH))


@lru_cache(maxsize=1)
def test_split_ids() -> List[int]:
    """Frozen test-partition IDs (Phase 6 split, seed 42) in stored order."""
    return _ids_from_parquet(SPLITS_DIR / "test_indices.parquet")


def partition_of(applicant_id: int) -> Optional[str]:
    """Return 'labelled' or 'inference' depending on which table holds the applicant, else None."""
    if applicant_id in labelled_ids():
        return "labelled"
    if applicant_id in inference_ids():
        return "inference"
    return None


def load_applicants(ids: List[int]) -> pd.DataFrame:
    """Load full feature rows for the given applicant IDs from whichever table holds them."""
    frames = []
    remaining = set(ids)
    for path in (MODEL_INPUT_PATH, MODEL_INPUT_TEST_PATH):
        if not remaining or not path.exists():
            continue
        df_part = scan_rows_by_id(path, list(remaining))
        if not df_part.empty:
            frames.append(df_part)
            remaining -= set(df_part[ID_COL].tolist())
    if not frames:
        return pd.DataFrame()
    df = pd.concat(frames, ignore_index=True)
    # preserve the requested order
    order = {aid: i for i, aid in enumerate(ids)}
    df["_order"] = df[ID_COL].map(order)
    return df.sort_values("_order").drop(columns="_order").reset_index(drop=True)


def load_columns(columns: List[str], path=MODEL_INPUT_PATH) -> pd.DataFrame:
    """Load a few columns of a whole table (used for dataset-level statistics)."""
    return pq.read_table(path, columns=columns).to_pandas()


def search_ids(query: str, limit: int = 8) -> List[dict]:
    """Prefix search over applicant IDs (labelled and inference tables)."""
    q = query.strip().upper().replace("APP-", "")
    if not q.isdigit():
        return []
    hits = []
    for pool, source in ((labelled_ids(), "labelled"), (inference_ids(), "inference")):
        for aid in pool:
            if str(aid).startswith(q):
                hits.append({"sk_id_curr": aid, "applicant_id": f"APP-{aid}", "source": source})
                if len(hits) >= limit:
                    return sorted(hits, key=lambda h: h["sk_id_curr"])
    return sorted(hits, key=lambda h: h["sk_id_curr"])
