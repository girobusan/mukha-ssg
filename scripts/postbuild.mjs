import fs from "node:fs";
import path from "node:path";

// Port of the old `postbuild` shx commands, so that the build does not
// depend on a globally installed shx. Runs after `npm run build`.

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

// The docs site loads the search client from its own static assets, so keep
// that copy in sync with the freshly built bundle.
const searchClient = path.join("dist", "search_client.js");
const siteAssets = path.join("site", "assets");
if (fs.existsSync(searchClient) && fs.existsSync(siteAssets)) {
  fs.copyFileSync(searchClient, path.join(siteAssets, "search_client.js"));
  console.log("postbuild: copied", searchClient, "to", siteAssets);
} else {
  console.warn(
    "postbuild: missing",
    searchClient,
    "or",
    siteAssets,
    "- skipping search client copy",
  );
}
