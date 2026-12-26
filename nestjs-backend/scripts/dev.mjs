import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const compiler = fileURLToPath(
  new URL("../node_modules/typescript/bin/tsc", import.meta.url),
);
const main = fileURLToPath(new URL("../dist/main.js", import.meta.url));
const cwd = fileURLToPath(new URL("../", import.meta.url));

const children = [
  spawn(
    process.execPath,
    [compiler, "--watch", "--preserveWatchOutput", "--noEmitOnError"],
    { cwd, stdio: "inherit" },
  ),
  spawn(process.execPath, ["--watch", main], { cwd, stdio: "inherit" }),
];

let stopping = false;
function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  for (const child of children) child.kill();
  process.exitCode = code;
}

for (const child of children) {
  child.once("error", (error) => {
    console.error(error);
    stop(1);
  });
  child.once("exit", (code) => stop(code ?? 1));
}

process.on("SIGINT", () => stop());
process.on("SIGTERM", () => stop());
