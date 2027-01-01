"""Execute each standalone notebook in a new kernel without changing its source."""
from pathlib import Path
from tempfile import TemporaryDirectory
import nbformat
from nbclient import NotebookClient

ROOT = Path(__file__).resolve().parents[1] / "public" / "linear-algebra" / "notebooks"
EXPECTED = {
    "vectors": ["[3 4]", "Reached.", "Two columns require two coefficients"],
    "scanner": ["[4, 3, 2]", "exact solutions infinite", "exact solutions none",
                "exact solutions one", "[161/40, 121/40, 79/40]"],
    "transformations": ["[1 1]", "[0 1]", "Exact change [-1, 1]"],
}

def run(name, edits=(), checks=()):
    nb = nbformat.read(ROOT / (name + ".ipynb"), as_version=4)
    nbformat.validate(nb)
    code = [cell for cell in nb.cells if cell.cell_type == "code"]
    assert all(not cell.outputs and cell.execution_count is None for cell in code)
    for old, new in edits:
        cell, = [cell for cell in code if old in cell.source]
        cell.source = cell.source.replace(old, new)
    with TemporaryDirectory() as folder:
        client = NotebookClient(nb, timeout=90, kernel_name="python3",
                                resources={"metadata": {"path": folder}})
        client.execute()
    outputs = [out for cell in code for out in cell.outputs]
    text = "\n".join(out.get("text", "") for out in outputs)
    for snippet in checks or EXPECTED[name]:
        assert snippet in text, (name, snippet, text)
    if name != "scanner":
        assert any("image/png" in out.get("data", {}) for out in outputs), name
    print(name, "passed", edits or "default", flush=True)

if __name__ == "__main__":
    for lab in EXPECTED:
        run(lab)
    run("vectors", [("parallel = False", "parallel = True")], ["Both columns lie"])
    run("scanner", [('offset = "0.1"', 'offset = "0"')], ["[0, 0, 0]", "estimate [4. 3. 2.]"])
    run("transformations", [('gap = "1/1000000"', 'gap = "0"'), ("k = 1 ", "k = 0 ")],
        ["Identical rows", "These maps commute"])
    run("transformations", [('gap = "1/1000000"', 'gap = "1/100000000000000000"')],
        ["Rounding erased the gap"])
