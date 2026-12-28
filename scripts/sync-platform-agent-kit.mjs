#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const src = path.join(root, "platform-agent-kit");
const dests = [
  path.join(root, "ai-workbench", "shared", "platform-agent-kit"),
  path.join(root, "ops-console", "shared", "platform-agent-kit"),
];
const check = process.argv.includes("--check");

function listFiles(dir) {
  return fs.readdirSync(dir).filter((name) => name.endsWith(".mjs") || name === "package.json").sort();
}

if (!fs.existsSync(src)) {
  console.error("missing platform-agent-kit");
  process.exit(1);
}

const files = listFiles(src);
const targets = dests.filter((dest) => fs.existsSync(path.dirname(path.dirname(dest))));
if (!targets.length) {
  console.log("no independent app snapshot targets present; skip");
  process.exit(0);
}

if (check) {
  let drift = false;
  for (const dest of targets) {
    for (const file of files) {
      const a = fs.readFileSync(path.join(src, file), "utf8");
      const bPath = path.join(dest, file);
      const b = fs.existsSync(bPath) ? fs.readFileSync(bPath, "utf8") : "";
      if (a !== b) {
        console.error(`DRIFT ${path.relative(root, dest)}/${file}`);
        drift = true;
      }
    }
  }
  process.exit(drift ? 1 : 0);
}

for (const dest of targets) {
  fs.mkdirSync(dest, { recursive: true });
  for (const file of files) {
    fs.copyFileSync(path.join(src, file), path.join(dest, file));
  }
  console.log(`synced ${files.length} files to ${dest}`);
}
