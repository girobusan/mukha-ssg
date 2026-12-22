import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { excludedArtifacts } from "./dist-excluded.mjs";

// Port of the old `postbuild` shx commands, so that the build does not
// depend on a globally installed shx. Runs after `npm run build`.

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const binaries = ["dist/mukha.js", "dist/latid2mukha.js"];

for (const bin of binaries) {
  if (!fs.existsSync(bin)) {
    console.warn("postbuild: missing", bin, "- skipping chmod");
    continue;
  }
  fs.chmodSync(bin, 0o755);
  console.log("postbuild: chmod +x", bin);
}

const license = "LICENSE.txt";
if (fs.existsSync(license)) {
  fs.mkdirSync("dist", { recursive: true });
  fs.copyFileSync(license, path.join("dist", path.basename(license)));
  console.log("postbuild: copied", license, "to dist/");
} else {
  console.warn("postbuild: missing", license, "- skipping copy");
}

// The docs site uses the search component bundle from dist. Keep its copy in
// site/components in sync with the freshly built library.
const searchLib = path.join("dist", "search-lib.js");
const siteComponents = path.join("site", "components");
if (fs.existsSync(searchLib) && fs.existsSync("site")) {
  fs.mkdirSync(siteComponents, { recursive: true });
  fs.copyFileSync(searchLib, path.join(siteComponents, "search.js"));
  console.log("postbuild: copied", searchLib, "to", siteComponents);
} else {
  console.warn(
    "postbuild: missing",
    searchLib,
    "or the site directory",
    "- skipping search component copy",
  );
}

// The distribution archive ships a README describing the artifacts it
// contains. The list comes from the real directory, minus the artifacts that
// are not shipped, so a new artifact cannot silently stay undocumented: it
// gets a warning until it is described below.
const distDir = "dist";
const distDescriptions = {
  "mukha.js":
    "The generator itself: site build, watch mode and hooks. Run " +
    "`node mukha.js --help` for options; on Unix it is executable.",
  "search_client.js":
    "Browser bundle of the ready-made Lunr search UI. Include it after the " +
    "JS API on pages that need search.",
  "search-lib.js":
    "CommonJS module with the search components (`SearchInput`, " +
    "`SearchResults`) and `createSearcher` for custom search UIs; " +
    "`preact`, `htm/preact` and `mukha-system` are externals.",
  "search-lib.js.LICENSE.txt":
    "Third-party license notices for the packages bundled into " +
    "`search-lib.js`.",
  "oss-licenses.json":
    "Machine-readable licenses of the third-party packages bundled into " +
    "`mukha.js`.",
  "LICENSE.txt": "Mukha's own license: LGPL-3.0-or-later.",
  "llms.txt":
    "Compact English documentation index for LLM agents: pages grouped by " +
    "section with short excerpts.",
  "llms-full.txt":
    "Complete English documentation in a single Markdown file, with " +
    "attached API YAML data.",
  api: "YAML sources for the documentation reference pages.",
};

function describeDistEntry(name) {
  if (distDescriptions[name]) return distDescriptions[name];
  const entry = path.join(distDir, name);
  return fs.statSync(entry).isDirectory()
    ? "Subdirectory."
    : "No description yet.";
}

function writeDistReadme() {
  const pkg = JSON.parse(fs.readFileSync("package.json", "utf8"));
  const entries = fs
    .readdirSync(distDir, { withFileTypes: true })
    .map((entry) => entry.name)
    .filter((name) => name !== "README.md" && !excludedArtifacts.has(name))
    .sort();
  const rows = entries.map((name) => {
    if (!distDescriptions[name]) {
      console.warn("postbuild: no description for", path.join(distDir, name));
    }
    return `| \`${name}\` | ${describeDistEntry(name)} |`;
  });
  const lines = [
    `# Mukha SSG ${pkg.version} distribution`,
    "",
    "Static site generator: https://github.com/girobusan/mukha-ssg",
    "",
    "| File | What it is |",
    "| --- | --- |",
    ...rows,
    "| `README.md` | This file. |",
    "",
    "## Run",
    "",
    "```bash",
    "node mukha.js -i <site-directory> -o <output-directory>",
    "```",
    "",
  ];
  fs.writeFileSync(path.join(distDir, "README.md"), lines.join("\n"));
  console.log("postbuild: wrote dist/README.md");
}

if (fs.existsSync(distDir)) {
  console.log("postbuild: building LLM documentation...");
  execFileSync(process.execPath, [path.join(root, "scripts", "build_llms.mjs")], {
    cwd: root,
    stdio: "inherit",
  });
  writeDistReadme();
} else {
  console.warn("postbuild: missing", distDir, "- skipping README");
}
