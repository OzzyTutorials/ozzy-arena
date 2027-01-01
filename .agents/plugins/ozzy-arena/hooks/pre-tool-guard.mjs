import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const DESTRUCTIVE_GIT_RE =
  /\bgit\s+(reset\s+--hard|clean\s+-[a-zA-Z]*f|checkout\s+--\s+\.|restore\s+(--staged\s+)?\.)(\s|;|$)/i;
const BLIND_GIT_ADD_RE = /\bgit\s+add\s+(-A|--all|\.)(\s|;|$)/i;
const GIT_PUSH_RE = /\bgit\s+push\b/i;
const VERCEL_CLI_RE = /\b(vercel|vc)\b(?!\s+(--version|--help|-v|-h))/i;
const NPM_INSTALL_RE =
  /\bnpm(\.cmd)?\s+(install|i|add)\s+(?!(--ignore-scripts|--frozen-lockfile)\b)\S+/i;
const PIP_INSTALL_RE = /\bpip3?\s+install\s+(?!-r\s+(public[\\/]|tools[\\/]))\S+/i;

const EDIT_WRITE_TOOLS = new Set([
  "edit_file",
  "write_file",
  "write_to_file",
  "replace_file_content",
  "multi_replace_file_content",
]);

const PUBLIC_FORBIDDEN_FILE_RE =
  /(\.local-only|application_tasks\.json|phase3_tasks\.json|questions\.xml)/i;
const PROTECTED_CONFIG_RE =
  /(^|\/)(resources\/(register|applications|phase3)\.json|vercel\.json)$/i;

export function evaluateToolCall(payload) {
  const toolName = String(payload?.toolCall?.name ?? "");
  const args = payload?.toolCall?.args ?? {};

  if (toolName === "run_command") {
    const cmd = String(args?.CommandLine ?? "");

    if (DESTRUCTIVE_GIT_RE.test(cmd)) {
      return {
        decision: "deny",
        reason: "Blocked destructive Git command per Ozzy Arena AGENTS.md safety rules.",
      };
    }

    if (BLIND_GIT_ADD_RE.test(cmd)) {
      return {
        decision: "deny",
        reason:
          "Blocked blind 'git add . / -A'. Stage only explicitly reviewed public release files.",
      };
    }

    if (GIT_PUSH_RE.test(cmd)) {
      return {
        decision: "force_ask",
        reason: "Owner approval required before pushing to remote repository.",
      };
    }

    if (VERCEL_CLI_RE.test(cmd)) {
      return {
        decision: "force_ask",
        reason: "Owner approval required before Vercel CLI operations or deployments.",
      };
    }

    if (NPM_INSTALL_RE.test(cmd) || PIP_INSTALL_RE.test(cmd)) {
      return {
        decision: "force_ask",
        reason: "Owner approval required before adding new npm or Python dependencies.",
      };
    }

    return {};
  }

  if (EDIT_WRITE_TOOLS.has(toolName)) {
    const targetPath = String(args?.Path ?? args?.TargetFile ?? "").replace(/\\/g, "/");

    if (/(^|\/)(src|public)\//i.test(targetPath) && PUBLIC_FORBIDDEN_FILE_RE.test(targetPath)) {
      return {
        decision: "deny",
        reason: "Blocked writing private or local-only artifact inside src/ or public/.",
      };
    }

    if (PROTECTED_CONFIG_RE.test(targetPath)) {
      return {
        decision: "force_ask",
        reason: "Owner approval required before modifying rights registers or vercel.json.",
      };
    }

    return {};
  }

  return {};
}

const isEntrypoint =
  typeof process.argv[1] === "string" &&
  pathToFileURL(resolve(process.argv[1])).href === import.meta.url;

if (isEntrypoint) {
  try {
    const raw = readFileSync(0, "utf8");
    const payload = JSON.parse(raw);
    process.stdout.write(JSON.stringify(evaluateToolCall(payload)));
  } catch {
    process.stdout.write("{}");
  }
  process.exit(0);
}
