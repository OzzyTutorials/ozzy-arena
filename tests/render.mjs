import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { compileFunction } from "node:vm";
import { createContext, createElement } from "react";
import ts from "typescript";


const require = createRequire(import.meta.url);
export const source = file => readFileSync(new URL("../src/" + file,import.meta.url),"utf8");
let params;
export function setParams(next) { params = next; }
// Render the restored client snapshot explicitly for classroom URL tests.
export function restoreQueryStages(){
  const common=load("@/components/pilot/Common");
  common.QueryStage=({component})=>createElement(component,{params});
}
const modules = new Map([
  ["next/navigation", {useSearchParams: () => params}],
  ["next/link", props => createElement("a",props)],
  ["./AppShell", {EmbedPath:createContext(null)}],
  ["@vercel/analytics", { track: () => {} }],
  ["@vercel/analytics/react", { Analytics: () => null }],
  ["@vercel/analytics/next", { Analytics: () => null }],
]);

export function load(id) {
  if (modules.has(id)) return modules.get(id);
  if (!id.startsWith("@/")) return require(id);
  if(id.endsWith(".json"))return JSON.parse(source(id.slice(2)));
  const base = id.slice(2);
  const file = base + (existsSync(new URL("../src/" + base + ".ts", import.meta.url)) ? ".ts" :
    existsSync(new URL("../src/" + base + ".js", import.meta.url)) ? ".js" : ".tsx");
  const {outputText} = ts.transpileModule(source(file), {
    fileName:file, compilerOptions: {module:ts.ModuleKind.CommonJS, target:ts.ScriptTarget.ES2020,
      jsx:ts.JsxEmit.ReactJSX, esModuleInterop:true}
  });
  const exports = {};
  compileFunction(outputText,["require","exports"],{filename:file})(load,exports);
  modules.set(id,exports);
  return exports;
}

