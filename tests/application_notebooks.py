"""Run every application and a contrasting case in isolated temporary kernels."""
from pathlib import Path
from tempfile import TemporaryDirectory

import nbformat
from nbclient import NotebookClient

ROOT = Path(__file__).resolve().parents[1] / "public/linear-algebra/notebooks"

def execute(name, changes, expected):
    path = ROOT / (name + ".ipynb")
    nb = nbformat.read(path, as_version=4)
    nbformat.validate(nb)
    for cell in nb.cells:
        assert not cell.get("outputs") and cell.get("execution_count") is None
    for old, new in changes.items():
        cell, = [c for c in nb.cells if c.cell_type == "code" and old in c.source]
        cell.source = cell.source.replace(old, new)
    with TemporaryDirectory() as folder:
        NotebookClient(nb, timeout=120, kernel_name="python3",
                       resources={"metadata":{"path":folder}}).execute()
    outputs = [o for c in nb.cells for o in c.get("outputs", [])]
    text = "\n".join(o.get("text", "") for o in outputs)
    for result in expected:
        assert result in text, (name, result, text)
    if name in ("geometry", "computing"):
        assert any("image/png" in o.get("data", {}) for o in outputs)
    print(name, changes or "default", "passed", flush=True)

if __name__ == "__main__":
    execute("geometry", {}, ["signed area -2 ordinary area 2", "clockwise", "exact True"])
    execute("geometry", {"k = -2":"k = 0","error = 0":"error = 1"}, ["collapsed", "exact False","[-1/3, -1/3, 1/3]"])
    execute("networks", {}, ["balances [-2, 1, 1] feasible True", "mismatch 1 consistent False","[10/3, 16/3]"])
    execute("networks", {"t = 2":"t = -2","observed = 9":"observed = 8"}, ["feasible False","mismatch 0 consistent True"])
    execute("features", {}, ["prediction 6 observed rank 1", "training predictions [11, 8, 13]", "gap 0"])
    execute("features", {"measured = 6":"measured = 7","shift = 1":"shift = 3","reporting_error = 0":"reporting_error = 1"}, ["observed rank 2","gap 3"])
    execute("computing", {}, ["stationary [1/3, 2/3]", "solution change [-1/10, 1/10]","floating residual"])
    execute("computing", {"q = sp.Rational(1, 2)":"q = sp.Integer(1)", "gap = sp.Rational(1, 100)":"gap = sp.Integer(0)"}, ["stationary [1/2, 1/2] step 12 [1, 0]", "singular original rank 1 new augmented rank 2"])
    execute("computing", {"gap = sp.Rational(1, 100)":"gap = sp.Rational(1, 10**18)"}, ["solution change [-1000000000000000, 1000000000000000]", "floating matrix became singular"])
