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
