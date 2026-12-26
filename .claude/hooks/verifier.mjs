/**
 * Après chaque fichier modifié par Claude Code : contrôle les types (src/) ou le contenu (content/).
 * Code 2 : le message est montré à Claude, qui corrige. La modification, elle, reste faite.
 */
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

let input = "";
for await (const chunk of process.stdin) input += chunk;

let file;
try {
  file = JSON.parse(input).tool_input?.file_path;
} catch {
  // Entrée illisible : rien à contrôler.
}
if (!file) process.exit(0);

const parts = path.relative(ROOT, path.resolve(ROOT, file)).split(path.sep);
let args;
if (parts[0] === "src" && /\.tsx?$/.test(file)) {
  args = [path.join(ROOT, "node_modules/typescript/bin/tsc"), "--noEmit", "--incremental", "false", "--pretty", "false"];
} else if (parts[0] === "content" && /\.(mdx|json)$/.test(file)) {
  args = [path.join(ROOT, "scripts/verifier-contenu.mjs"), path.join(ROOT, ...parts)];
} else {
  process.exit(0);
}

const result = spawnSync(process.execPath, args, { cwd: ROOT, encoding: "utf-8" });
if (result.status !== 0) {
  console.error(`${result.stdout ?? ""}${result.stderr ?? ""}`.trim().slice(0, 4000));
  process.exit(2);
}
