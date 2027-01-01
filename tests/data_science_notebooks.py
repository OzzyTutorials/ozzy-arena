"""Execute every Data Science & ML Math notebook in isolated fresh kernels and temporary directories."""
import json
import re
from pathlib import Path
from tempfile import TemporaryDirectory

import nbformat
from nbclient import NotebookClient

ROOT = Path(__file__).resolve().parents[1] / "public/data-science/notebooks"

FORBIDDEN_PATTERNS = [
    re.compile(r"C:\\\\", re.IGNORECASE),
    re.compile(r"/Users/", re.IGNORECASE),
    re.compile(r"file://", re.IGNORECASE),
    re.compile(r"https?://", re.IGNORECASE),
    re.compile(r"\bmoodle\b", re.IGNORECASE),
]


def verify_clean_on_disk(path: Path, name: str) -> dict:
    raw = path.read_text(encoding="utf-8")
    data = json.loads(raw)
    assert data.get("nbformat") == 4, f"{name}: expected nbformat == 4, got {data.get('nbformat')}"
    assert data.get("nbformat_minor") == 5, f"{name}: expected nbformat_minor == 5, got {data.get('nbformat_minor')}"
    for idx, cell in enumerate(data.get("cells", [])):
        if cell.get("cell_type") == "code":
            assert cell.get("outputs") == [], f"{name} cell {idx}: saved outputs found on disk"
            assert cell.get("execution_count") is None, f"{name} cell {idx}: execution_count is not None on disk"
        src = "".join(cell.get("source", []))
        for pat in FORBIDDEN_PATTERNS:
            assert not pat.search(src), f"{name} cell {idx}: forbidden pattern {pat.pattern!r} found"
    return data


def execute(name: str, expected: list[str]) -> None:
    path = ROOT / f"{name}.ipynb"
    assert path.is_file(), f"Missing notebook: {path}"
    verify_clean_on_disk(path, name)

    nb = nbformat.read(path, as_version=4)
    nbformat.validate(nb)
    for idx, cell in enumerate(nb.cells):
        if cell.cell_type == "code":
            assert cell.get("outputs") == [] and cell.get("execution_count") is None, (
                f"Saved output in {name} cell {idx}"
            )

    with TemporaryDirectory() as folder:
        NotebookClient(
            nb,
            timeout=120,
            kernel_name="python3",
            resources={"metadata": {"path": folder}},
        ).execute()

    outputs = [o for c in nb.cells for o in c.get("outputs", [])]
    text = "\n".join(o.get("text", "") for o in outputs)
    for snippet in expected:
        assert snippet in text, f"{name}: missing expected output {snippet!r}\n--- output ---\n{text}"

    # Confirm the notebook file on disk remains completely clean after execution.
    verify_clean_on_disk(path, name)
    print(f"{name} passed", flush=True)


if __name__ == "__main__":
    execute(
        "bayesian-ab-fdr",
        [
            "Exact posterior: 9.0%",
            "A/A peeking false-positive rate",
            "Wald 0/20 CI: (0.0, 0.0)",
            "Wilson 0/20 CI:",
            "FWER (m=20, alpha=0.05): 0.6415",
            "BH gap rescue:",
            "ALL ASSERTIONS PASSED",
        ],
    )
    execute(
        "logistic-roc-pr",
        [
            "Overflow-safe sigmoid verified at z = +/-1000",
            "ROC-AUC 50% vs 1%:",
            "PR-AUC (Average Precision) 50% vs 1%:",
            "Bayes cost-optimal threshold",
            "ALL ASSERTIONS PASSED",
        ],
    )
    execute(
        "optimization-conditioning",
        [
            "Condition number kappa = 20.0",
            "Divergence cliff (lr=0.105 > 0.100)",
            "Optimal GD rate 2/(l1+l2):",
            "Contraction factor (k-1)/(k+1):",
            "Heavy-Ball Momentum speedup:",
            "ALL ASSERTIONS PASSED",
        ],
    )
    execute(
        "regularization-bias-variance",
        [
            "QR polynomial Bias^2 + Variance + sigma^2 identity verified",
            "Orthonormal Q=I Ridge & Lasso soft-threshold KKT passed",
            "Correlated Lasso sparse corner lock verified",
            "Clean Pipeline CV R^2:",
            "Leaky pre-split SelectKBest CV R^2:",
            "ALL ASSERTIONS PASSED",
        ],
    )
