import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const PLUGIN_ROOT = ".agents/plugins/ozzy-arena";
const GUARD_SCRIPT = join(PLUGIN_ROOT, "hooks/pre-tool-guard.mjs");

function parseFrontmatter(markdown) {
  const match = markdown.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  assert.ok(match, "Missing YAML frontmatter block");
  const fields = {};
  for (const line of match[1].split(/\r?\n/)) {
    const kv = line.match(/^([A-Za-z0-9_]+):\s*(.*)$/);
    if (kv) fields[kv[1]] = kv[2].trim();
  }
  return fields;
}

function runGuard(payload) {
  const res = spawnSync(process.execPath, [GUARD_SCRIPT], {
    input: JSON.stringify(payload),
    encoding: "utf8",
  });
  assert.equal(res.status, 0, `Guard exited ${res.status}: ${res.stderr}`);
  return JSON.parse(res.stdout);
}

test("Plugin manifest, hooks.json, and AGENTS.md are valid, clean, and within size limits", () => {
  const manifest = JSON.parse(readFileSync(join(PLUGIN_ROOT, "plugin.json"), "utf8"));
  assert.equal(manifest.name, "ozzy-arena");
  assert.equal(manifest.version, "1.2.0");

  const hooks = JSON.parse(readFileSync(join(PLUGIN_ROOT, "hooks.json"), "utf8"));
  assert.ok(Array.isArray(hooks["ozzy-safety-guard"]?.PreToolUse));
  assert.ok(hooks["ozzy-safety-guard"].PreToolUse.length >= 1);

  const rulesPath = join(PLUGIN_ROOT, "rules/AGENTS.md");
  const rulesSize = statSync(rulesPath).size;
  assert.ok(rulesSize > 0 && rulesSize < 24576, `AGENTS.md size out of bounds: ${rulesSize}`);

  const rulesText = readFileSync(rulesPath, "utf8");
  assert.doesNotMatch(rulesText, /azmat\.hussain|pakistan-feasibility|sk_[A-Za-z0-9]{10,}/i);
});

test("Custom agents and skills have valid frontmatter and zero stale AppShell instructions", () => {
  const agentDir = join(PLUGIN_ROOT, "agents");
  const agentFiles = readdirSync(agentDir).filter((f) => f.endsWith(".md"));
  assert.ok(agentFiles.length >= 3);
  assert.ok(agentFiles.includes("growth-and-telemetry-analyst.md"));

  for (const file of agentFiles) {
    const text = readFileSync(join(agentDir, file), "utf8");
    const fm = parseFrontmatter(text);
    assert.ok(fm.name?.length > 0, `${file} missing frontmatter name`);
    assert.ok(fm.description?.length > 0, `${file} missing frontmatter description`);
    assert.doesNotMatch(text, /^\s*inheritMcp\s*:/m, `${file} uses unsupported inheritMcp key`);
    assert.doesNotMatch(text, /azmat\.hussain|pakistan-feasibility/i);
  }

  const mleText = readFileSync(join(agentDir, "math-lab-engineer.md"), "utf8");
  assert.doesNotMatch(mleText, /AppShell\.tsx\s+`?isGuide`?/i);
  assert.doesNotMatch(mleText, /\bisGuide\b/);

  const skillsDir = join(PLUGIN_ROOT, "skills");
  const skillNames = readdirSync(skillsDir);
  assert.ok(skillNames.length >= 4);
  assert.ok(skillNames.includes("audit-seo-and-growth"));

  for (const skill of skillNames) {
    const skillText = readFileSync(join(skillsDir, skill, "SKILL.md"), "utf8");
    const fm = parseFrontmatter(skillText);
    assert.ok(fm.name?.length > 0, `${skill}/SKILL.md missing frontmatter name`);
    assert.ok(fm.description?.length > 0, `${skill}/SKILL.md missing frontmatter description`);
  }
});

test("PreToolUse safety guard enforces deny, force_ask, and allow contracts accurately", () => {
  const allowedCommands = ["npm.cmd test", "git status --short", "npm ci"];
  for (const CommandLine of allowedCommands) {
    assert.deepEqual(
      runGuard({ toolCall: { name: "run_command", args: { CommandLine } } }),
      {},
      `Expected allow for: ${CommandLine}`
    );
  }

  const deniedCommands = ["git reset --hard", "git add .", "git add -A"];
  for (const CommandLine of deniedCommands) {
    const out = runGuard({ toolCall: { name: "run_command", args: { CommandLine } } });
    assert.equal(out.decision, "deny", `Expected deny for: ${CommandLine}`);
    assert.ok(typeof out.reason === "string" && out.reason.length > 0);
  }

  const gatedCommands = ["git push origin main", "vercel --prod", "npm install @vercel/analytics"];
  for (const CommandLine of gatedCommands) {
    const out = runGuard({ toolCall: { name: "run_command", args: { CommandLine } } });
    assert.equal(out.decision, "force_ask", `Expected force_ask for: ${CommandLine}`);
    assert.ok(typeof out.reason === "string" && out.reason.length > 0);
  }

  for (const Path of ["resources/register.json", "vercel.json"]) {
    const out = runGuard({ toolCall: { name: "edit_file", args: { Path } } });
    assert.equal(out.decision, "force_ask", `Expected force_ask for edit_file on ${Path}`);
  }

  assert.deepEqual(
    runGuard({ toolCall: { name: "edit_file", args: { Path: "src/lib/catalog.ts" } } }),
    {}
  );
  assert.equal(
    runGuard({
      toolCall: { name: "write_file", args: { Path: "public/data/phase3_tasks.json" } },
    }).decision,
    "deny"
  );
});
