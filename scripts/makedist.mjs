import fs from "node:fs";
import path from "node:path";
import { execFileSync, execSync, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

// Resolve paths from the repository root, not from the caller's cwd, so the
// script behaves the same under `npm run dist` and `node scripts/makedist.mjs`.
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const distDir = path.join(root, "dist");
const releasesDir = path.join(root, "releases");

// Artifacts that are deliberately not shipped in the release archive.
const excluded = new Set(["latid2mukha.js"]);

const zipMissingMessage =
  "`zip` was not found in PATH; install it to create the release archive";

// Fail before the (slow) build rather than after it.
function assertZip() {
  const probe = spawnSync("zip", ["-v"], { stdio: "ignore" });
  if (probe.error?.code === "ENOENT") throw new Error(zipMissingMessage);
}

const version = JSON.parse(
  fs.readFileSync(path.join(root, "package.json"), "utf8"),
).version;
if (!version) throw new Error("package.json has no version field");

// Same effect as the old `rm dist/*`, but a glob that matches nothing is not
// an error here, and rm(1) is not needed.
function clearDist() {
  fs.mkdirSync(distDir, { recursive: true });
  for (const entry of fs.readdirSync(distDir)) {
    fs.rmSync(path.join(distDir, entry), { recursive: true, force: true });
  }
}

// `npm run build` also runs the pre/postbuild lifecycle scripts: the JS API
// client and search-lib.js, then chmod, LICENSE.txt and the docs component.
function build() {
  execSync("npm run build", { cwd: root, stdio: "inherit" });
}

// Collected after the build, not before it: the old version listed dist/ first
// and then rebuilt, so a clean dist/ produced an empty archive and a dirty one
// packed stale files.
function collectEntries() {
  if (!fs.existsSync(distDir)) {
    throw new Error("dist/ does not exist after the build");
  }
  return fs
    .readdirSync(distDir, { withFileTypes: true })
    .filter((entry) => entry.isFile() || entry.isDirectory())
    .map((entry) => entry.name)
    .filter((name) => !excluded.has(name))
    .sort();
}

function writeZip(archive, entries) {
  // Build into a temporary file and swap it in: `zip` updates an existing
  // archive in place and would keep entries that are no longer in dist/.
  fs.mkdirSync(releasesDir, { recursive: true });
  const tmp = archive + ".tmp";
  fs.rmSync(tmp, { force: true });
  try {
    execFileSync("zip", ["-r", tmp, ...entries], {
      cwd: distDir,
      stdio: "inherit",
    });
  } catch (err) {
    fs.rmSync(tmp, { force: true });
    if (err.code === "ENOENT") throw new Error(zipMissingMessage);
    throw err;
  }
  fs.rmSync(archive, { force: true });
  fs.renameSync(tmp, archive);
}

const archive = path.join(releasesDir, `mukha.${version}.dist.zip`);

console.log("Packing dist for version", version);
assertZip();
console.log("1. clear dist folder");
clearDist();
console.log("2. run build");
build();
console.log("3. pack!");
const entries = collectEntries();
if (entries.length === 0) {
  throw new Error("the build produced no files in dist/");
}
console.log("   packing " + entries.join(" "));
writeZip(archive, entries);
const sizeMiB = (fs.statSync(archive).size / 1024 / 1024).toFixed(2);
console.log(
  "ready:",
  path.relative(process.cwd(), archive),
  `(${sizeMiB} MiB)`,
);
