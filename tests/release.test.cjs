const { test } = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

const moduleUrl = pathToFileURL(
  path.resolve(__dirname, "../scripts/release.mjs"),
).href;
const loadRelease = () => import(moduleUrl);

const changelog = [
  "# Changelog",
  "",
  "## [Unreleased]",
  "",
  "### Added",
  "",
  "- New feature.",
  "",
  "## [0.2.0] - 2026-12-13",
  "",
  "### Fixed",
  "",
  "- Old fix.",
  "",
  "[Unreleased]: https://github.com/o/r/compare/v0.2.0...HEAD",
  "[0.2.0]: https://github.com/o/r/compare/v0.1.11...v0.2.0",
  "",
].join("\n");

test("finalizeChangelog moves Unreleased into a dated version section", async () => {
  const { finalizeChangelog } = await loadRelease();
  const result = finalizeChangelog(changelog, "0.3.0", "2026-12-24");

  assert.match(
    result,
    /^## \[Unreleased\]\n\n## \[0\.3\.0\] - 2026-12-24\n\n### Added/m,
  );
  assert.match(result, /- New feature\./);
  assert.match(
    result,
    /^\[Unreleased\]: https:\/\/github\.com\/o\/r\/compare\/v0\.3\.0\.\.\.HEAD$/m,
  );
  assert.match(
    result,
    /^\[0\.3\.0\]: https:\/\/github\.com\/o\/r\/compare\/v0\.2\.0\.\.\.v0\.3\.0$/m,
  );
});

test("finalizeChangelog rejects an empty Unreleased section", async () => {
  const { finalizeChangelog } = await loadRelease();
  const empty = changelog.replace("### Added\n\n- New feature.\n\n", "");
  assert.throws(
    () => finalizeChangelog(empty, "0.3.0", "2026-12-24"),
    /Unreleased section is empty/,
  );
});

test("finalizeChangelog validates the version and date", async () => {
  const { finalizeChangelog } = await loadRelease();
  assert.throws(
    () => finalizeChangelog(changelog, "v0.3.0", "2026-12-24"),
    /Invalid semantic version/,
  );
  assert.throws(
    () => finalizeChangelog(changelog, "0.3.0", "24.12.2026"),
    /YYYY-MM-DD/,
  );
});

test("releaseNotes returns the body of the requested version", async () => {
  const { releaseNotes } = await loadRelease();
  assert.match(releaseNotes(changelog, "0.2.0"), /- Old fix\./);
  assert.doesNotMatch(releaseNotes(changelog, "0.2.0"), /New feature/);
  assert.throws(() => releaseNotes(changelog, "9.9.9"), /no section/);
});

test("compareSemver orders releases and prereleases", async () => {
  const { compareSemver } = await loadRelease();
  assert.equal(compareSemver("0.3.0", "0.2.1"), 1);
  assert.equal(compareSemver("0.2.0", "0.2.0"), 0);
  assert.equal(compareSemver("0.3.0-beta.1", "0.3.0"), -1);
  assert.equal(compareSemver("0.3.0-beta.2", "0.3.0-beta.10"), -1);
  assert.equal(compareSemver("0.3.0-beta.1", "0.3.0-alpha.9"), 1);
});

test("npmDistTag uses next for prereleases and latest otherwise", async () => {
  const { npmDistTag } = await loadRelease();
  assert.equal(npmDistTag("0.3.0"), "latest");
  assert.equal(npmDistTag("0.3.0-beta.1"), "next");
});

test("childEnvironment strips release tokens from child processes", async () => {
  const { childEnvironment } = await loadRelease();
  const env = childEnvironment({
    PATH: "/usr/bin",
    GITHUB_TOKEN: "github",
    GH_TOKEN: "gh",
    GITVERSE_TOKEN: "gitverse",
    GITVERSE_API_KEY: "gitverse-key",
    NPM_TOKEN: "npm",
    NODE_AUTH_TOKEN: "node",
  });
  assert.equal(env.PATH, "/usr/bin");
  for (const name of [
    "GITHUB_TOKEN",
    "GH_TOKEN",
    "GITVERSE_TOKEN",
    "GITVERSE_API_KEY",
    "NPM_TOKEN",
    "NODE_AUTH_TOKEN",
  ]) {
    assert.equal(env[name], undefined, name);
  }
});

test("childEnvironment keeps npm secrets only for npm publish", async () => {
  const { childEnvironment } = await loadRelease();
  const env = childEnvironment(
    {
      NPM_TOKEN: "npm",
      NODE_AUTH_TOKEN: "node",
      GITHUB_TOKEN: "github",
    },
    { keepNpmSecrets: true },
  );
  assert.equal(env.NPM_TOKEN, "npm");
  assert.equal(env.NODE_AUTH_TOKEN, "node");
  assert.equal(env.GITHUB_TOKEN, undefined);
});

test("githubAssetUploadUrl uses release.upload_url and encodes the name", async () => {
  const { githubAssetUploadUrl } = await loadRelease();
  assert.equal(
    githubAssetUploadUrl(
      {
        id: 42,
        upload_url:
          "https://uploads.github.com/repos/o/r/releases/42/assets{?name,label}",
      },
      "o",
      "r",
      "mukha.0.3.0.dist.zip",
    ),
    "https://uploads.github.com/repos/o/r/releases/42/assets?name=mukha.0.3.0.dist.zip",
  );
  assert.equal(
    githubAssetUploadUrl(
      { id: 42 },
      "o",
      "r",
      "file with spaces.zip",
    ),
    "https://uploads.github.com/repos/o/r/releases/42/assets?name=file%20with%20spaces.zip",
  );
});
