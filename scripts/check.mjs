import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const cli = path.join(root, "dist", "mukha.js");
const docsDir = path.join(root, "docs");

function run(label, command, args, options = {}) {
  console.log(`\n== ${label} ==`);
  const result = spawnSync(command, args, {
    cwd: root,
    stdio: "inherit",
    ...options,
  });
  if (result.error) {
    throw new Error(`${label}: ${result.error.message}`);
  }
  if (result.status !== 0) {
    throw new Error(`${label} failed with exit code ${result.status}`);
  }
}

function assertFile(file, label, { allowEmpty = false } = {}) {
  const stat = fs.statSync(file, { throwIfNoEntry: false });
  if (!stat || !stat.isFile() || (!allowEmpty && stat.size === 0)) {
    throw new Error(`missing or empty expected output: ${label}`);
  }
}

let tmpDir;

try {
  run("Run unit tests", "npm", ["test"]);
  run("Build the distribution bundle", "npm", ["run", "build"]);
  assertFile(cli, "dist/mukha.js");

  run("Build the documentation site", process.execPath, [
    cli,
    "-i",
    path.join(root, "site"),
    "-o",
    docsDir,
    "-S",
    "--strict",
    "--cleanup",
    "-l",
    "error",
  ]);
  for (const file of [
    "index.html",
    "ru/index.html",
    "en/index.html",
    "ru/docs/templating.html",
    "en/docs/templating.html",
  ]) {
    assertFile(path.join(docsDir, file), `docs/${file}`);
  }
  assertFile(path.join(docsDir, ".nojekyll"), "docs/.nojekyll", {
    allowEmpty: true,
  });

  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "mukha-check-"));
  const projectDir = path.join(tmpDir, "project");
  run("Create a site from the starter template", process.execPath, [
    cli,
    "-n",
    projectDir,
  ]);
  run(
    "Build the starter site",
    process.execPath,
    [cli, "-S", "--strict", "-l", "error"],
    { cwd: projectDir },
  );
  for (const file of [
    "index.html",
    "blog/index.html",
    "tags/index.html",
    "rss.xml",
    "atom.xml",
  ]) {
    assertFile(path.join(projectDir, "static", file), `starter static/${file}`);
  }

  console.log("\nAll checks passed.");
} catch (err) {
  console.error(`\nCheck failed: ${err.message}`);
  process.exitCode = 1;
} finally {
  if (tmpDir) {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}
