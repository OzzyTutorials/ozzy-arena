import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { load, source } from "./render.mjs";

const { phase3Cases, phase3Books } = load("@/lib/phase3Applications");
const tasks = existsSync("tools/phase3_tasks.json")
  ? JSON.parse(readFileSync("tools/phase3_tasks.json", "utf8"))
  : null;
const registry = existsSync("resources/phase3.json")
  ? JSON.parse(readFileSync("resources/phase3.json", "utf8"))
  : null;
const forbidden = /https?:|ozzy|dmns|university|moodle|localStorage|sessionStorage|analytics|fetch\(|import requests|urlopen|student.id/i;

test("Eight Phase III applications are original, valid, and separated from instructor solutions", () => {
  assert.deepEqual(phase3Cases.map((c) => c.slug), [
    "sensor-noise",
    "qr-fitting",
    "polynomial-fit",
    "graphics-eigen",
    "markov-spectral",
    "quadratic-axes",
    "svd-compression",
    "pca-reduction",
  ]);
  assert.doesNotMatch(source("content/phase3-applications.json"), forbidden);
  for (const c of phase3Cases) {
    assert.equal(c.steps.length, 3);
    assert.equal(c.options.length, 3);
    if (registry) {
      assert.ok(registry.resources.some((r) => r.id === c.slug && r.localReview === true));
    }
    if (tasks) {
      assert.ok(!source("content/phase3-applications.json").includes(tasks[c.slug].solution));
      assert.ok(tasks[c.slug].notes && tasks[c.slug].transfer && tasks[c.slug].solution);
    }
  }
});

test("Six Phase III notebooks have no outputs, contain assertions, and stay isolated from private answers", () => {
  assert.equal(phase3Books.length, 6);
  for (const book of phase3Books) {
    const file = book.id + ".ipynb";
    if (registry) {
      assert.ok(registry.resources.some((r) => r.id === file && r.localReview === true));
    }
    const nb = JSON.parse(readFileSync("public/linear-algebra/notebooks/" + file, "utf8"));
    const content = nb.cells.map((c) => c.source.join("")).join("\n");
    assert.doesNotMatch(content, forbidden);
    if (tasks) {
      for (const task of Object.values(tasks)) {
        assert.ok(!content.includes(task.solution));
      }
    }
    const code = nb.cells.filter((c) => c.cell_type === "code");
    assert.ok(code.length >= 1);
    for (const cell of code) {
      assert.deepEqual(cell.outputs, []);
      assert.equal(cell.execution_count, null);
      assert.match(cell.source.join(""), /assert /);
    }
  }
});

test("Public Phase III application modules never reference instructor task files", () => {
  for (const file of ["lib/phase3Applications.ts", "components/math/ApplicationStudio.tsx"]) {
    assert.doesNotMatch(source(file), /phase3_tasks|instructor|local-only|moodle/i);
  }
});
