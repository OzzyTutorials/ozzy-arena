import {spawnSync} from "node:child_process";
import {homedir} from "node:os";
import {join} from "node:path";

const runtimes=[process.env.EXPORT_PYTHON,"python",
  join(homedir(),".cache/codex-runtimes/codex-primary-runtime/dependencies/python/python.exe")].filter(Boolean);
const python=runtimes.find(exe=>spawnSync(exe,["-c","import reportlab, pypdf"]).status===0);
if(!python)throw Error("Install the export dependencies with python -m pip install -r tools/export-requirements.txt");
const run=spawnSync(python,["tools/export_lessons.py",...process.argv.slice(2)],{stdio:"inherit"});
process.exitCode=run.status??1;
