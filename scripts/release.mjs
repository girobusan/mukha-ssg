#!/usr/bin/env node
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const packageFile = path.join(root, "package.json");
const lockFile = path.join(root, "package-lock.json");
const changelogFile = path.join(root, "CHANGELOG.md");
const releasesDir = path.join(root, "releases");
const githubApi = "https://api.github.com";
const githubUploadApi = "https://uploads.github.com";
const gitverseApi = "https://api.gitverse.ru";
const npmRegistry = "https://registry.npmjs.org";
const fetchTimeoutMs = 120_000;
const releaseSecretVariables = [
  "GITHUB_TOKEN",
  "GH_TOKEN",
  "GITVERSE_TOKEN",
  "GITVERSE_API_KEY",
];
const npmSecretVariables = ["NPM_TOKEN", "NODE_AUTH_TOKEN"];

// SemVer 2.0.0, including prerelease and build metadata.
const semverPattern =
  /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-((?:0|[1-9]\d*|\d*[A-Za-z-][0-9A-Za-z-]*)(?:\.(?:0|[1-9]\d*|\d*[A-Za-z-][0-9A-Za-z-]*))*))?(?:\+([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?$/;

export function parseSemver(version) {
  if (typeof version !== "string") {
    throw new Error(`Invalid semantic version: ${version}`);
  }
  const match = semverPattern.exec(version);
  if (!match) {
    throw new Error(`Invalid semantic version: ${version}`);
  }
  return {
    major: Number(match[1]),
    minor: Number(match[2]),
    patch: Number(match[3]),
    prerelease: match[4] ? match[4].split(".") : [],
    build: match[5] || "",
  };
}

function assertReleaseVersion(version) {
  const parsed = parseSemver(version);
  if (parsed.build) {
    throw new Error(`Build metadata is not supported for releases: ${version}`);
  }
  return parsed;
}

export function compareSemver(a, b) {
  const left = parseSemver(a);
  const right = parseSemver(b);
  for (const part of ["major", "minor", "patch"]) {
    if (left[part] !== right[part]) {
      return left[part] > right[part] ? 1 : -1;
    }
  }
  if (!left.prerelease.length && !right.prerelease.length) return 0;
  if (!left.prerelease.length) return 1;
  if (!right.prerelease.length) return -1;
  const length = Math.max(left.prerelease.length, right.prerelease.length);
  for (let i = 0; i < length; i += 1) {
    const l = left.prerelease[i];
    const r = right.prerelease[i];
    if (l === undefined) return -1;
    if (r === undefined) return 1;
    if (l === r) continue;
    const lNumeric = /^\d+$/.test(l);
    const rNumeric = /^\d+$/.test(r);
    if (lNumeric && rNumeric) return Number(l) > Number(r) ? 1 : -1;
    if (lNumeric !== rNumeric) return lNumeric ? -1 : 1;
    return l > r ? 1 : -1;
  }
  return 0;
}

export function releaseTag(version) {
  return `v${version}`;
}

export function archiveName(version) {
  return `mukha.${version}.dist.zip`;
}

export function npmDistTag(version) {
  return parseSemver(version).prerelease.length ? "next" : "latest";
}

export function formatLocalDate(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function childEnvironment(source = process.env, options = {}) {
  const env = { ...source };
  for (const name of releaseSecretVariables) delete env[name];
  if (!options.keepNpmSecrets) {
    for (const name of npmSecretVariables) delete env[name];
  }
  return env;
}

export function githubAssetUploadUrl(release, owner, repo, filename) {
  if (!release?.upload_url && !release?.id) {
    throw new Error("GitHub release has neither upload_url nor id");
  }
  const base = (
    release.upload_url ||
    `${githubUploadApi}/repos/${owner}/${repo}/releases/${release.id}/assets{?name,label}`
  ).replace(/\{.*$/, "");
  return `${base}?name=${encodeURIComponent(filename)}`;
}

function assertDate(date) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    throw new Error(`Date must use YYYY-MM-DD: ${date}`);
  }
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function sectionBodyAfter(text, headingMatch) {
  const afterHeading = text.slice(headingMatch.index + headingMatch[0].length);
  const nextHeading = afterHeading.search(/^## \[/m);
  return (nextHeading === -1 ? afterHeading : afterHeading.slice(0, nextHeading)).trim();
}

export function finalizeChangelog(text, version, date) {
  assertReleaseVersion(version);
  assertDate(date);
  const unreleasedHeading = /^## \[Unreleased\][ \t]*$/m.exec(text);
  if (!unreleasedHeading) {
    throw new Error("CHANGELOG has no Unreleased section");
  }
  if (!sectionBodyAfter(text, unreleasedHeading)) {
    throw new Error("CHANGELOG Unreleased section is empty; nothing to release");
  }
  if (new RegExp(`^## \\[${escapeRegExp(version)}\\][ \\t]*$`, "m").test(text)) {
    throw new Error(`CHANGELOG already has a section for ${version}`);
  }
  if (new RegExp(`^\\[${escapeRegExp(version)}\\]:`, "m").test(text)) {
    throw new Error(`CHANGELOG already has a link for ${version}`);
  }

  const unreleasedLink = /^\[Unreleased\]:\s+(\S+)\s*$/m.exec(text);
  if (!unreleasedLink) {
    throw new Error("CHANGELOG has no [Unreleased] compare link");
  }
  const compare = /^(.*\/compare\/)(.+?)\.\.\.HEAD$/.exec(unreleasedLink[1]);
  if (!compare) {
    throw new Error(
      `CHANGELOG [Unreleased] link is not a compare link ending in ...HEAD: ${unreleasedLink[1]}`,
    );
  }
  const [, compareBase, previousTag] = compare;
  const tag = releaseTag(version);

  const heading = `## [Unreleased]\n\n## [${version}] - ${date}`;
  let result =
    text.slice(0, unreleasedHeading.index) +
    heading +
    text.slice(unreleasedHeading.index + unreleasedHeading[0].length);

  result = result.replace(
    /^\[Unreleased\]:\s+\S+\s*$/m,
    `[Unreleased]: ${compareBase}${tag}...HEAD\n[${version}]: ${compareBase}${previousTag}...${tag}`,
  );
  return result;
}

export function releaseNotes(text, version) {
  assertReleaseVersion(version);
  const heading = new RegExp(
    `^## \\[${escapeRegExp(version)}\\][ \\t]*-[ \\t]*\\S[^\\n]*$`,
    "m",
  ).exec(text);
  if (!heading) {
    throw new Error(`CHANGELOG has no section for ${version}`);
  }
  const body = sectionBodyAfter(text, heading);
  if (!body) {
    throw new Error(`CHANGELOG section for ${version} is empty`);
  }
  return body;
}

function assertUnreleasedEmpty(text) {
  const heading = /^## \[Unreleased\][ \t]*$/m.exec(text);
  if (!heading) {
    throw new Error("CHANGELOG has no Unreleased section");
  }
  const body = sectionBodyAfter(text, heading);
  if (body) {
    throw new Error(
      "CHANGELOG Unreleased section is not empty; run `npm run release:prepare -- <version>` first",
    );
  }
}

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

function writeJson(file, value) {
  fs.writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`);
}

function gitText(args) {
  const result = spawnSync("git", args, {
    cwd: root,
    encoding: "utf8",
    env: childEnvironment(),
  });
  if (result.error) throw new Error(`git ${args.join(" ")}: ${result.error.message}`);
  if (result.status !== 0) {
    const detail = (result.stderr || result.stdout || "").trim();
    throw new Error(`git ${args.join(" ")} failed: ${detail}`);
  }
  return (result.stdout || "").trim();
}

function runGit(args) {
  console.log(`\n$ git ${args.join(" ")}`);
  const result = spawnSync("git", args, {
    cwd: root,
    stdio: "inherit",
    env: childEnvironment(),
  });
  if (result.error) throw new Error(`git ${args.join(" ")}: ${result.error.message}`);
  if (result.status !== 0) {
    throw new Error(`git ${args.join(" ")} failed with exit code ${result.status}`);
  }
}

function runCommand(command, args, options = {}) {
  console.log(`\n$ ${command} ${args.join(" ")}`);
  const result = spawnSync(command, args, {
    cwd: root,
    stdio: "inherit",
    env: childEnvironment(process.env, {
      keepNpmSecrets: options.keepNpmSecrets,
    }),
  });
  if (result.error) {
    throw new Error(`${command} ${args.join(" ")}: ${result.error.message}`);
  }
  if (result.status !== 0) {
    throw new Error(
      `${command} ${args.join(" ")} failed with exit code ${result.status}`,
    );
  }
}

function loadReleaseEnvironment() {
  const explicitFile = process.env.MUKHA_RELEASE_ENV_FILE;
  const configHome =
    process.env.XDG_CONFIG_HOME || path.join(os.homedir(), ".config");
  const envFile =
    explicitFile || path.join(configHome, "mukha-ssg", "release.env");
  const resolved = path.resolve(envFile);
  const stat = fs.statSync(resolved, { throwIfNoEntry: false });
  if (!stat || !stat.isFile()) {
    if (explicitFile) {
      throw new Error(`Release environment file not found: ${resolved}`);
    }
    return;
  }
  if (process.platform !== "win32" && (stat.mode & 0o077) !== 0) {
    console.warn(
      `Warning: ${resolved} is accessible to group/others; run chmod 600 ${resolved}`,
    );
  }
  process.loadEnvFile(resolved);
  console.log(`Loaded release environment from ${resolved}`);
}

function ensureClean() {
  const status = gitText(["status", "--porcelain"]);
  if (status) {
    throw new Error(`Working tree must be clean:\n${status}`);
  }
}

function ensureMaster() {
  const branch = gitText(["rev-parse", "--abbrev-ref", "HEAD"]);
  if (branch !== "master") {
    throw new Error(`Release must run on master, currently on ${branch}`);
  }
}

function currentCommit() {
  return gitText(["rev-parse", "HEAD"]);
}

function localTagExists(tag) {
  const result = spawnSync(
    "git",
    ["rev-parse", "--verify", "--quiet", `refs/tags/${tag}`],
    { cwd: root, stdio: "ignore", env: childEnvironment() },
  );
  return result.status === 0;
}

function localTagCommit(tag) {
  return gitText(["rev-parse", `${tag}^{}`]);
}

function latestRelease() {
  const tags = gitText(["tag", "--list"])
    .split(/\r?\n/)
    .map((tag) => tag.trim())
    .filter(Boolean);
  let latest = null;
  for (const tag of tags) {
    if (!tag.startsWith("v")) continue;
    const version = tag.slice(1);
    try {
      const parsed = parseSemver(version);
      if (parsed.build) continue;
    } catch {
      continue;
    }
    if (!latest || compareSemver(version, latest.version) > 0) {
      latest = { tag, version };
    }
  }
  return latest;
}

function remoteRef(url, ref) {
  const output = gitText(["ls-remote", url, ref]);
  const line = output.split(/\r?\n/).find(Boolean);
  return line ? line.split(/\s+/)[0] : null;
}

function remoteTagState(url, tag) {
  const ref = `refs/tags/${tag}`;
  const output = gitText(["ls-remote", url, ref, `${ref}^{}`]);
  const refs = new Map();
  for (const line of output.split(/\r?\n/).filter(Boolean)) {
    const [hash, name] = line.split(/\s+/);
    refs.set(name, hash);
  }
  return {
    tagObject: refs.get(ref) || null,
    commit: refs.get(`${ref}^{}`) || refs.get(ref) || null,
  };
}

function getRemotes() {
  const githubRemote = process.env.RELEASE_GITHUB_REMOTE || "github";
  const gitverseRemote = process.env.RELEASE_GITVERSE_REMOTE || "origin";
  const github = {
    name: githubRemote,
    url: gitText(["remote", "get-url", githubRemote]),
  };
  const gitverse = {
    name: gitverseRemote,
    url: gitText(["remote", "get-url", gitverseRemote]),
  };
  if (!/github\.com[:/]/i.test(github.url)) {
    throw new Error(
      `Remote ${github.name} does not look like GitHub (${github.url}); set RELEASE_GITHUB_REMOTE`,
    );
  }
  if (!/gitverse\.ru[:/]/i.test(gitverse.url)) {
    throw new Error(
      `Remote ${gitverse.name} does not look like GitVerse (${gitverse.url}); set RELEASE_GITVERSE_REMOTE`,
    );
  }
  return { github, gitverse };
}

function parseRepositoryUrl(url, host) {
  const cleaned = String(url).replace(/^git\+/, "").replace(/\.git$/, "");
  const match = new RegExp(`${host}[:/]([^/]+)/([^/]+)$`, "i").exec(cleaned);
  if (!match) {
    throw new Error(`Cannot read owner/repo from ${url}`);
  }
  return { owner: match[1], repo: match[2] };
}

function getRepositories() {
  const pkg = readJson(packageFile);
  return {
    github: parseRepositoryUrl(pkg.repository?.url, "github\\.com"),
    gitverse: parseRepositoryUrl(
      pkg.alternativeRepository?.url,
      "gitverse\\.ru",
    ),
  };
}

function releaseInfo() {
  const pkg = readJson(packageFile);
  const parsed = assertReleaseVersion(pkg.version);
  const changelog = fs.readFileSync(changelogFile, "utf8");
  const lock = readJson(lockFile);
  if (lock.version !== pkg.version) {
    throw new Error(
      `package-lock.json version ${lock.version} does not match package.json ${pkg.version}`,
    );
  }
  if (lock.packages?.[""]?.version !== pkg.version) {
    throw new Error(
      `package-lock.json root package version does not match package.json ${pkg.version}`,
    );
  }
  return {
    pkg,
    version: pkg.version,
    tag: releaseTag(pkg.version),
    prerelease: parsed.prerelease.length > 0,
    changelog,
    notes: releaseNotes(changelog, pkg.version),
  };
}

function sha256File(file) {
  return crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex");
}

function buildArtifact() {
  runCommand("npm", ["run", "dist"]);
  ensureClean();

  const pkg = readJson(packageFile);
  const artifact = path.join(releasesDir, archiveName(pkg.version));
  const stat = fs.statSync(artifact, { throwIfNoEntry: false });
  if (!stat || !stat.isFile() || stat.size === 0) {
    throw new Error(`Missing or empty release archive: ${artifact}`);
  }

  const zipTest = spawnSync("zip", ["-T", artifact], {
    cwd: root,
    encoding: "utf8",
    env: childEnvironment(),
  });
  if (zipTest.error) {
    throw new Error(`zip integrity check failed: ${zipTest.error.message}`);
  }
  if (zipTest.status !== 0) {
    throw new Error(
      `zip integrity check failed: ${(zipTest.stderr || zipTest.stdout).trim()}`,
    );
  }

  const distReadme = path.join(root, "dist", "README.md");
  if (!fs.existsSync(distReadme)) {
    throw new Error("dist/README.md is missing after the build");
  }
  const distReadmeText = fs.readFileSync(distReadme, "utf8");
  if (!distReadmeText.includes(`# Mukha SSG ${pkg.version} distribution`)) {
    throw new Error(
      `dist/README.md does not describe Mukha SSG ${pkg.version}`,
    );
  }

  return {
    artifact,
    filename: path.basename(artifact),
    sha256: sha256File(artifact),
  };
}

function verifyRelease() {
  ensureClean();
  ensureMaster();
  const info = releaseInfo();
  assertUnreleasedEmpty(info.changelog);

  if (localTagExists(info.tag) && localTagCommit(info.tag) !== currentCommit()) {
    throw new Error(`${info.tag} exists but does not point to HEAD`);
  }

  console.log(`\nVerifying release ${info.version}`);
  runCommand("npm", ["run", "check"]);
  const artifact = buildArtifact();
  console.log(
    `\nVerified ${info.version}: ${artifact.filename} (${artifact.sha256})`,
  );
  return { ...info, ...artifact };
}

function prepareRelease(version, flags) {
  if (!version) {
    throw new Error("Usage: npm run release:prepare -- <version>");
  }
  assertReleaseVersion(version);
  ensureClean();
  ensureMaster();

  const pkg = readJson(packageFile);
  const latest = latestRelease();
  if (compareSemver(version, pkg.version) < 0) {
    throw new Error(
      `Version ${version} is lower than package.json version ${pkg.version}`,
    );
  }
  if (latest && compareSemver(version, latest.version) <= 0) {
    throw new Error(
      `Version ${version} is not newer than the latest release tag ${latest.tag}`,
    );
  }
  if (localTagExists(releaseTag(version))) {
    throw new Error(`${releaseTag(version)} already exists`);
  }

  const date = flags.date || formatLocalDate();
  assertDate(date);
  const changelog = fs.readFileSync(changelogFile, "utf8");
  const updatedChangelog = finalizeChangelog(changelog, version, date);

  if (flags.dryRun) {
    console.log(`Would prepare release ${version}:`);
    console.log(`  package.json: ${pkg.version} -> ${version}`);
    console.log(`  package-lock.json: ${pkg.version} -> ${version}`);
    console.log(`  CHANGELOG.md: [Unreleased] -> [${version}] - ${date}`);
    console.log("Dry run: no files changed.");
    return;
  }

  pkg.version = version;
  writeJson(packageFile, pkg);

  const lock = readJson(lockFile);
  lock.version = version;
  if (!lock.packages?.[""]) {
    throw new Error("package-lock.json has no root package entry");
  }
  lock.packages[""].version = version;
  writeJson(lockFile, lock);

  fs.writeFileSync(changelogFile, updatedChangelog);
  runGit([
    "add",
    "--",
    "package.json",
    "package-lock.json",
    "CHANGELOG.md",
  ]);
  runGit(["commit", "-m", `release: ${version}`]);
  console.log(
    `Prepared release commit for ${version}. Next: npm run release:verify`,
  );
}

function tagRelease(flags) {
  const verified = verifyRelease();
  const { version, tag } = verified;
  const commit = currentCommit();

  if (!localTagExists(tag)) {
    if (flags.dryRun) {
      console.log(`Would create annotated tag ${tag} at ${commit}`);
    } else {
      runGit(["tag", "-a", tag, "-m", `Release ${version}`]);
    }
  } else if (localTagCommit(tag) !== commit) {
    throw new Error(`${tag} exists but does not point to HEAD`);
  }

  const remotes = getRemotes();
  for (const remote of [remotes.github, remotes.gitverse]) {
    const remoteTag = remoteTagState(remote.url, tag);
    if (remoteTag.commit && remoteTag.commit !== commit) {
      throw new Error(
        `${remote.name} (${remote.url}) has ${tag} at ${remoteTag.commit}, expected ${commit}`,
      );
    }

    const remoteMaster = remoteRef(remote.url, "refs/heads/master");
    if (remoteMaster !== commit) {
      if (flags.dryRun) {
        console.log(
          `Would push HEAD to ${remote.name} (${remote.url}) refs/heads/master`,
        );
      } else {
        runGit(["push", remote.url, "HEAD:refs/heads/master"]);
      }
    }
    if (!remoteTag.commit) {
      if (flags.dryRun) {
        console.log(
          `Would push tag ${tag} to ${remote.name} (${remote.url})`,
        );
      } else {
        runGit(["push", remote.url, `refs/tags/${tag}`]);
      }
    }
  }

  if (flags.dryRun) {
    console.log("Dry run: no tag was created or pushed.");
    return;
  }

  for (const remote of [remotes.github, remotes.gitverse]) {
    const remoteTag = remoteTagState(remote.url, tag);
    if (remoteTag.commit !== commit) {
      throw new Error(
        `${remote.name} tag ${tag} does not point to ${commit} after push`,
      );
    }
    const remoteMaster = remoteRef(remote.url, "refs/heads/master");
    if (remoteMaster !== commit) {
      throw new Error(
        `${remote.name} master is ${remoteMaster}, expected ${commit} after push`,
      );
    }
  }
  console.log(`\nPushed ${tag} and master to GitHub and GitVerse.`);
  console.log("Next: npm run release:publish");
}

async function fetchJson(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    signal: options.signal || AbortSignal.timeout(fetchTimeoutMs),
  });
  const text = await response.text();
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
  }
  return { response, status: response.status, ok: response.ok, text, data };
}

function expectOk(result, label) {
  if (!result.ok) {
    const detail =
      typeof result.data === "string"
        ? result.data
        : JSON.stringify(result.data);
    throw new Error(
      `${label} failed with HTTP ${result.status}: ${detail.slice(0, 600)}`,
    );
  }
  return result.data;
}

async function npmVersionPublished(name, version) {
  const encodedName = name.startsWith("@")
    ? name.replace("/", "%2f")
    : name;
  const result = await fetchJson(
    `${npmRegistry}/${encodedName}/${encodeURIComponent(version)}`,
    { headers: { accept: "application/json" } },
  );
  if (result.status === 200) return true;
  if (result.status === 404) return false;
  throw new Error(
    `npm registry check failed with HTTP ${result.status}: ${result.text.slice(0, 300)}`,
  );
}

async function waitForNpmVersion(name, version) {
  const timeoutMs = Number(process.env.RELEASE_NPM_WAIT_MS) || 15 * 60 * 1000;
  const intervalMs =
    Number(process.env.RELEASE_NPM_WAIT_INTERVAL_MS) || 5 * 1000;
  const deadline = Date.now() + timeoutMs;
  let attempt = 0;
  for (;;) {
    if (await npmVersionPublished(name, version)) return;
    attempt += 1;
    const remaining = deadline - Date.now();
    if (remaining <= 0) {
      throw new Error(
        `npm ${name}@${version} did not become available within ${Math.round(
          timeoutMs / 1000,
        )}s`,
      );
    }
    console.log(
      `npm ${name}@${version} is still processing; waiting (attempt ${attempt})`,
    );
    await new Promise((resolve) =>
      setTimeout(resolve, Math.min(intervalMs, remaining)),
    );
  }
}

function githubHeaders(token) {
  return {
    Authorization: `Bearer ${token}`,
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
  };
}

function gitverseHeaders(token) {
  return {
    Authorization: `Bearer ${token}`,
    Accept: "application/vnd.gitverse.object+json;version=latest",
  };
}

function releaseToken(name) {
  if (name === "github") {
    const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN;
    if (!token) {
      throw new Error("Set GITHUB_TOKEN or GH_TOKEN to publish GitHub releases");
    }
    return token;
  }
  const token = process.env.GITVERSE_TOKEN || process.env.GITVERSE_API_KEY;
  if (!token) {
    throw new Error(
      "Set GITVERSE_TOKEN (or GITVERSE_API_KEY) to publish GitVerse releases",
    );
  }
  return token;
}

async function ensureGitHubRelease({
  token,
  repository,
  tag,
  body,
  prerelease,
  filename,
  artifact,
  sha256,
}) {
  const headers = githubHeaders(token);
  const { owner, repo } = repository;
  const base = `${githubApi}/repos/${owner}/${repo}`;
  let result = await fetchJson(
    `${base}/releases/tags/${encodeURIComponent(tag)}`,
    { headers },
  );
  let release;
  if (result.status === 404) {
    result = await fetchJson(`${base}/releases`, {
      method: "POST",
      headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify({
        tag_name: tag,
        name: tag,
        body,
        draft: false,
        prerelease,
      }),
    });
    release = expectOk(result, "GitHub release creation");
    console.log(`Created GitHub release ${tag}`);
  } else {
    release = expectOk(result, `GitHub release lookup for ${tag}`);
  }

  let asset = (release.assets || []).find((item) => item.name === filename);
  const bytes = fs.readFileSync(artifact);
  if (!asset) {
    result = await fetchJson(
      githubAssetUploadUrl(release, owner, repo, filename),
      {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/zip" },
        body: bytes,
      },
    );
    asset = expectOk(result, "GitHub asset upload");
    console.log(`Uploaded ${filename} to GitHub release ${tag}`);
  }
  if (Number(asset.size) !== bytes.length) {
    throw new Error(
      `GitHub asset size is ${asset.size}, expected ${bytes.length}`,
    );
  }
  if (asset.digest && asset.digest !== `sha256:${sha256}`) {
    throw new Error(
      `GitHub asset digest ${asset.digest} does not match ${sha256}`,
    );
  }
}

async function ensureGitVerseRelease({
  token,
  repository,
  tag,
  body,
  prerelease,
  filename,
  artifact,
}) {
  const headers = gitverseHeaders(token);
  const { owner, repo } = repository;
  const base = `${gitverseApi}/repos/${owner}/${repo}`;
  let result = await fetchJson(
    `${base}/releases/tags/${encodeURIComponent(tag)}`,
    { headers },
  );
  let release;
  if (result.status === 404) {
    result = await fetchJson(`${base}/releases`, {
      method: "POST",
      headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify({
        tag_name: tag,
        name: tag,
        target_commitish: "master",
        body,
        draft: false,
        prerelease,
        is_authorized_only: false,
      }),
    });
    release = expectOk(result, "GitVerse release creation");
    console.log(`Created GitVerse release ${tag}`);
  } else {
    release = expectOk(result, `GitVerse release lookup for ${tag}`);
  }

  let assets = Array.isArray(release.assets) ? release.assets : null;
  if (!assets) {
    result = await fetchJson(
      `${base}/releases/${release.id}/assets?per_page=50`,
      { headers },
    );
    assets = expectOk(result, "GitVerse asset list");
    if (!Array.isArray(assets)) assets = [];
  }
  let asset = assets.find((item) => item.name === filename);
  const bytes = fs.readFileSync(artifact);
  if (!asset) {
    const form = new FormData();
    form.append(
      "attachment",
      new Blob([bytes], { type: "application/zip" }),
      filename,
    );
    result = await fetchJson(
      `${base}/releases/${release.id}/assets?name=${encodeURIComponent(filename)}`,
      {
        method: "POST",
        headers,
        body: form,
      },
    );
    asset = expectOk(result, "GitVerse asset upload");
    console.log(`Uploaded ${filename} to GitVerse release ${tag}`);
  }
  if (Number(asset.size) !== bytes.length) {
    throw new Error(
      `GitVerse asset size is ${asset.size}, expected ${bytes.length}`,
    );
  }
}

async function verifyDownload(url, expectedSha256, label) {
  const response = await fetch(url, {
    signal: AbortSignal.timeout(fetchTimeoutMs),
  });
  if (!response.ok) {
    throw new Error(`${label} download failed with HTTP ${response.status}: ${url}`);
  }
  const bytes = Buffer.from(await response.arrayBuffer());
  const actual = crypto.createHash("sha256").update(bytes).digest("hex");
  if (actual !== expectedSha256) {
    throw new Error(
      `${label} sha256 is ${actual}, expected ${expectedSha256}`,
    );
  }
  console.log(`Verified ${label} sha256 ${actual}`);
}

async function verifyPublishedState({ info, artifact, sha256 }) {
  const { version, tag } = info;
  const { github, gitverse } = getRepositories();
  const filename = path.basename(artifact);
  if (!localTagExists(tag)) {
    throw new Error(`Local tag ${tag} is missing; cannot verify the release`);
  }
  const commit = localTagCommit(tag);

  await waitForNpmVersion(info.pkg.name, version);
  console.log(`Verified npm ${info.pkg.name}@${version}`);

  const remotes = getRemotes();
  for (const remote of [remotes.github, remotes.gitverse]) {
    const remoteTag = remoteTagState(remote.url, tag);
    if (remoteTag.commit !== commit) {
      throw new Error(
        `${remote.name} tag ${tag} points to ${remoteTag.commit}, expected ${commit}`,
      );
    }
  }

  const githubToken = releaseToken("github");
  const gitverseToken = releaseToken("gitverse");

  let result = await fetchJson(
    `${githubApi}/repos/${github.owner}/${github.repo}/releases/tags/${encodeURIComponent(tag)}`,
    { headers: githubHeaders(githubToken) },
  );
  const githubRelease = expectOk(result, `GitHub release lookup for ${tag}`);
  const githubAsset = (githubRelease.assets || []).find(
    (item) => item.name === filename,
  );
  if (!githubAsset) {
    throw new Error(`GitHub release ${tag} has no asset ${filename}`);
  }
  if (githubAsset.digest && githubAsset.digest !== `sha256:${sha256}`) {
    throw new Error(
      `GitHub asset digest ${githubAsset.digest} does not match ${sha256}`,
    );
  }
  await verifyDownload(
    `https://github.com/${github.owner}/${github.repo}/releases/download/${encodeURIComponent(tag)}/${encodeURIComponent(filename)}`,
    sha256,
    "GitHub asset",
  );

  result = await fetchJson(
    `${gitverseApi}/repos/${gitverse.owner}/${gitverse.repo}/releases/tags/${encodeURIComponent(tag)}`,
    { headers: gitverseHeaders(gitverseToken) },
  );
  const gitverseRelease = expectOk(
    result,
    `GitVerse release lookup for ${tag}`,
  );
  const gitverseAsset = (gitverseRelease.assets || []).find(
    (item) => item.name === filename,
  );
  if (!gitverseAsset) {
    throw new Error(`GitVerse release ${tag} has no asset ${filename}`);
  }
  await verifyDownload(
    `https://gitverse.ru/${gitverse.owner}/${gitverse.repo}/releases/download/${encodeURIComponent(tag)}/${encodeURIComponent(filename)}`,
    sha256,
    "GitVerse asset",
  );
}

async function publishRelease(flags) {
  ensureClean();
  ensureMaster();
  const info = releaseInfo();
  assertUnreleasedEmpty(info.changelog);
  const commit = currentCommit();
  if (!localTagExists(info.tag)) {
    throw new Error(`${info.tag} does not exist; run npm run release:tag first`);
  }
  if (localTagCommit(info.tag) !== commit) {
    throw new Error(`${info.tag} does not point to HEAD`);
  }

  const remotes = getRemotes();
  for (const remote of [remotes.github, remotes.gitverse]) {
    const remoteTag = remoteTagState(remote.url, info.tag);
    if (remoteTag.commit !== commit) {
      throw new Error(
        `${remote.name} tag ${info.tag} points to ${remoteTag.commit}, expected ${commit}; push the tag first`,
      );
    }
  }

  const built = buildArtifact();
  const filename = built.filename;
  if (flags.dryRun) {
    console.log(`Would publish ${info.version} from ${commit}:`);
    console.log(`  npm publish --tag ${npmDistTag(info.version)}`);
    console.log(
      `  GitHub release ${info.tag} with ${filename} (${built.sha256})`,
    );
    console.log(
      `  GitVerse release ${info.tag} with ${filename} (${built.sha256})`,
    );
    console.log(
      "Tokens required: GITHUB_TOKEN (or GH_TOKEN) and GITVERSE_TOKEN",
    );
    console.log("Dry run: nothing was published.");
    return;
  }

  const githubToken = releaseToken("github");
  const gitverseToken = releaseToken("gitverse");
  const repositories = getRepositories();

  if (await npmVersionPublished(info.pkg.name, info.version)) {
    console.log(
      `npm ${info.pkg.name}@${info.version} is already published; skipping`,
    );
  } else {
    runCommand("npm", ["publish", "--tag", npmDistTag(info.version)], {
      keepNpmSecrets: true,
    });
  }

  await ensureGitHubRelease({
    token: githubToken,
    repository: repositories.github,
    tag: info.tag,
    body: info.notes,
    prerelease: info.prerelease,
    filename,
    artifact: built.artifact,
    sha256: built.sha256,
  });
  await ensureGitVerseRelease({
    token: gitverseToken,
    repository: repositories.gitverse,
    tag: info.tag,
    body: info.notes,
    prerelease: info.prerelease,
    filename,
    artifact: built.artifact,
  });
  await verifyPublishedState({ info, artifact: built.artifact, sha256: built.sha256 });
  console.log(`\nPublished ${info.version} to npm, GitHub and GitVerse.`);
}

async function verifyPublished() {
  ensureClean();
  const info = releaseInfo();
  const artifact = path.join(releasesDir, archiveName(info.version));
  if (!fs.existsSync(artifact)) {
    throw new Error(
      `Release archive is missing: ${artifact}; build it with npm run release:verify`,
    );
  }
  const sha256 = sha256File(artifact);
  await verifyPublishedState({ info, artifact, sha256 });
  console.log(`\nPublished ${info.version} is intact.`);
}

function printHelp() {
  console.log(`Usage: node scripts/release.mjs <command> [options]

Commands:
  prepare <version>   Move [Unreleased] to [version] and bump package versions.
  verify              Validate the release, run checks, and build the archive.
  tag                 Verify, create the annotated tag, and push it.
  publish             Publish npm, GitHub, and GitVerse releases.
  verify-published    Download published assets and compare sha256.

Options:
  --dry-run           Print what would be done without changing or publishing.
  --date=YYYY-MM-DD   Release date used by prepare (defaults to today).

Environment:
  GITHUB_TOKEN / GH_TOKEN    Token with repository contents write access.
  GITVERSE_TOKEN             GitVerse API token with repository write access.
  MUKHA_RELEASE_ENV_FILE     Env file to load (default:
                             ~/.config/mukha-ssg/release.env if present).
  RELEASE_GITHUB_REMOTE      Git remote name (default: github).
  RELEASE_GITVERSE_REMOTE    Git remote name (default: origin, fetch URL).

The GitHub Actions release workflow is intentionally not part of this script.`);
}

function parseArguments(argv) {
  const flags = {};
  const positionals = [];
  for (const arg of argv) {
    if (arg === "--dry-run") {
      flags.dryRun = true;
    } else if (arg.startsWith("--date=")) {
      flags.date = arg.slice("--date=".length);
    } else if (arg.startsWith("--")) {
      throw new Error(`Unknown option: ${arg}`);
    } else {
      positionals.push(arg);
    }
  }
  return { flags, positionals };
}

async function main() {
  const argv = process.argv.slice(2);
  const command = argv[0];
  if (!command || command === "--help" || command === "-h" || command === "help") {
    printHelp();
    return;
  }
  loadReleaseEnvironment();
  const { flags, positionals } = parseArguments(argv.slice(1));
  switch (command) {
    case "prepare":
      prepareRelease(positionals[0], flags);
      break;
    case "verify":
      verifyRelease();
      break;
    case "tag":
      tagRelease(flags);
      break;
    case "publish":
      await publishRelease(flags);
      break;
    case "verify-published":
      await verifyPublished();
      break;
    default:
      throw new Error(`Unknown command: ${command}`);
  }
}

const isMain =
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMain) {
  main().catch((error) => {
    console.error(`\nRelease failed: ${error.message}`);
    process.exitCode = 1;
  });
}
