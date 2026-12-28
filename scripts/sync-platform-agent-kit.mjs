#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const src = path.join(root, "platform-agent-kit");
const dest = path.join(root, "ai-workbench", "shared", "platform-agent-kit");
const check = process.argv.includes("--check");

function listFiles(dir) {
  return fs.readdirSync(dir).filter((name) => name.endsWith(".mjs") || name === "package.json").sort();
}

if (!fs.existsSync(src)) {
  console.error("missing platform-agent-kit");
  process.exit(1);
}

if (!fs.existsSync(path.join(root, "ai-workbench"))) {
  console.log("ai-workbench not present; skip snapshot");
  process.exit(0);
}

const files = listFiles(src);
if (check) {
  let drift = false;
  for (const file of files) {
    const a = fs.readFileSync(path.join(src, file), "utf8");
    const bPath = path.join(dest, file);
    const b = fs.existsSync(bPath) ? fs.readFileSync(bPath, "utf8") : "";
    if (a !== b) {
      console.error(`DRIFT ${file}`);
      drift = true;
    }
  }
  process.exit(drift ? 1 : 0);
}

fs.mkdirSync(dest, { recursive: true });
for (const file of files) {
  fs.copyFileSync(path.join(src, file), path.join(dest, file));
}
console.log(`synced ${files.length} files to ${dest}`);
