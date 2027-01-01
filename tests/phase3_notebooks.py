"""Execute every Phase III notebook in isolated fresh kernels and temporary directories."""
from pathlib import Path
from tempfile import TemporaryDirectory

import nbformat
from nbclient import NotebookClient

ROOT = Path(__file__).resolve().parents[1] / "public/linear-algebra/notebooks"


def execute(name, expected):
    path = ROOT / (name + ".ipynb")
    nb = nbformat.read(path, as_version=4)
    nbformat.validate(nb)
    for cell in nb.cells:
        assert not cell.get("outputs") and cell.get("execution_count") is None, f"Saved output in {name}"
    with TemporaryDirectory() as folder:
        NotebookClient(nb, timeout=120, kernel_name="python3",
                       resources={"metadata": {"path": folder}}).execute()
    outputs = [o for c in nb.cells for o in c.get("outputs", [])]
    text = "\n".join(o.get("text", "") for o in outputs)
    for snippet in expected:
        assert snippet in text, (name, snippet, text)
    print(name, "passed", flush=True)


if __name__ == "__main__":
    execute("projections-qr", ["10/3", "16/3", "26/3", "Lauchli", "Hilbert6"])
    execute("least-squares", ["QR x_hat", "rank-def b_hat match True"])
    execute("eigen-dynamics", ["scalar diag True, defective diag False", "Converged to", "Alternating after 5 steps"])
    execute("spectral-quadratic", ["Repeated symmetric eigenvalues", "Cholesky L"])
    execute("svd-pseudoinverse", ["k=10 stored=330/256", "Four Moore-Penrose conditions passed"])
    execute("pca-reduction", ["Unscaled centered EVR", "Standardized EVR", "Reconstruction MSEs"])
