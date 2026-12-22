import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import yaml from "js-yaml";
import TurndownService from "turndown";
import { gfm } from "turndown-plugin-gfm";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const { values } = parseArgs({
  options: {
    out: { type: "string", short: "o" },
    help: { type: "boolean", short: "h" },
  },
  allowPositionals: false,
});

if (values.help) {
  console.log(
    "Usage: node scripts/build_llms.mjs [--out <dir>]\n" +
      "Builds the English llms.txt index and llms-full.txt from the documentation\n" +
      "with the llm theme.\n" +
      "Default output directory: dist",
  );
  process.exit(0);
}

const siteDir = path.join(root, "site");
const buildDir = fs.mkdtempSync(path.join(os.tmpdir(), "mukha-llms-"));
const outDir = path.resolve(root, values.out || "dist");
const generator = process.env.MUKHA_BIN || path.join(root, "dist", "mukha.js");

function fail(message) {
  console.error(`build_llms: ${message}`);
  process.exit(1);
}

function readYaml(file) {
  return yaml.load(fs.readFileSync(file, "utf8"));
}

function splitFrontMatter(raw, file) {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)([\s\S]*)$/);
  if (!match) {
    throw new Error(`No YAML frontmatter in ${file}`);
  }
  return { meta: yaml.load(match[1]) || {}, body: match[2] };
}

function makeTurndown(baseUrl, pagePath) {
  const siteUrl = baseUrl ? new URL(baseUrl) : null;
  const pageUrl = siteUrl
    ? new URL(pagePath.replace(/^\/+/, ""), siteUrl)
    : null;
  const absolute = (value) => {
    if (!value || !siteUrl) return value;
    try {
      if (value.startsWith("//")) {
        return new URL(value, siteUrl).href;
      }
      if (value.startsWith("/")) {
        return new URL(value.replace(/^\/+/, ""), siteUrl).href;
      }
      return new URL(value, pageUrl).href;
    } catch {
      return value;
    }
  };

  const td = new TurndownService({
    headingStyle: "atx",
    codeBlockStyle: "fenced",
    bulletListMarker: "-",
  });
  td.use(gfm);

  td.addRule("absoluteLinks", {
    filter: "a",
    replacement: (content, node) => {
      const href = node.getAttribute("href");
      if (!href) return content;
      return `[${content}](${absolute(href)})`;
    },
  });
  td.addRule("absoluteImages", {
    filter: "img",
    replacement: (content, node) => {
      const alt = node.getAttribute("alt") || "";
      const src = node.getAttribute("src") || "";
      return `![${alt}](${absolute(src)})`;
    },
  });

  // Article headings live below the group (H2) and page (H3) headings.
  td.addRule("demoteHeadings", {
    filter: ["h1", "h2", "h3", "h4", "h5", "h6"],
    replacement: (content, node) => {
      const sourceLevel = Number(String(node.nodeName).slice(1));
      const level = Math.min(sourceLevel + 2, 6);
      return `\n\n${"#".repeat(level)} ${content.trim()}\n\n`;
    },
  });

  return td;
}

function markdownPage(htmlFile, baseUrl) {
  const pagePath = `/en/docs/${path.basename(htmlFile)}`;
  const raw = fs.readFileSync(htmlFile, "utf8");
  const { meta, body } = splitFrontMatter(raw, htmlFile);
  if (!meta.title) throw new Error(`No title in ${htmlFile}`);
  const td = makeTurndown(baseUrl, pagePath);
  const url = baseUrl
    ? new URL(pagePath.replace(/^\/+/, ""), baseUrl).href
    : pagePath;
  return {
    title: String(meta.title),
    excerpt: String(meta.excerpt || ""),
    url,
    markdown: td.turndown(body).trim(),
  };
}

function buildLlms() {
  if (!fs.existsSync(generator)) {
    fail(
      `Generator not found at ${path.relative(root, generator)}. Run "npm run build" first.`,
    );
  }

  const siteConfig = readYaml(path.join(siteDir, "config", "site.yaml"));
  const contents = readYaml(path.join(siteDir, "data", "contents.yaml"));
  const baseUrl = siteConfig.url ? new URL(siteConfig.url) : null;

  console.log("Building documentation with the llm theme...");
  try {
    execFileSync(
      process.execPath,
      [generator, "-i", siteDir, "-o", buildDir, "--theme", "llm", "-S", "-l", "error"],
      { cwd: root, stdio: ["ignore", "pipe", "pipe"] },
    );
  } catch (error) {
    if (error.stdout?.length) process.stderr.write(error.stdout);
    if (error.stderr?.length) process.stderr.write(error.stderr);
    throw new Error(`Documentation build failed: ${error.message}`);
  }

  const groups = [];
  for (const group of contents || []) {
    const title = group.title?.en || group.title?.ru;
    if (!title) continue;
    const pages = [];
    for (const pageName of group.pages || []) {
      const htmlName = pageName.replace(/\.md$/, ".html");
      const htmlFile = path.join(buildDir, "en", "docs", htmlName);
      if (!fs.existsSync(htmlFile)) {
        console.warn(`Skipping missing page: ${pageName}`);
        continue;
      }
      pages.push(markdownPage(htmlFile, baseUrl));
    }
    if (pages.length) groups.push({ title, pages });
  }

  const apiSource = path.join(siteDir, "data", "api");
  const apiFiles = fs
    .readdirSync(apiSource)
    .filter((name) => name.endsWith(".yaml"))
    .sort();

  const fullLines = [];
  const indexLines = [];
  const title = siteConfig.title_en || siteConfig.title || "Mukha SSG";
  const description = siteConfig.description_en || siteConfig.description || "";
  fullLines.push(`# ${title}`, "");
  if (description) fullLines.push(`> ${description}`, "");
  fullLines.push(
    "Complete English documentation for the Mukha SSG generator.",
    "",
    "Structured API data is attached in the `api/` directory.",
    "",
    "## Contents",
    "",
  );
  for (const group of groups) {
    fullLines.push(`- **${group.title}**`);
    for (const page of group.pages) {
      fullLines.push(`  - ${page.title}`);
    }
  }
  fullLines.push("");

  for (const group of groups) {
    fullLines.push(`## ${group.title}`, "");
    for (const page of group.pages) {
      fullLines.push(`### ${page.title}`, "", page.markdown, "");
    }
  }

  if (apiFiles.length) {
    fullLines.push(
      "## Attached structured data",
      "",
      "YAML sources for reference pages:",
      "",
    );
    for (const name of apiFiles) fullLines.push(`- \`api/${name}\``);
    fullLines.push("");
  }

  indexLines.push(`# ${title}`, "");
  if (description) indexLines.push(`> ${description}`, "");
  indexLines.push(
    "This is an index of the English documentation. For the complete text, read [llms-full.txt](llms-full.txt).",
    "",
    "Structured API data is attached in the `api/` directory.",
    "",
  );
  for (const group of groups) {
    indexLines.push(`## ${group.title}`, "");
    for (const page of group.pages) {
      const excerpt = page.excerpt.replace(/\s+/g, " ").trim();
      indexLines.push(
        `- [${page.title}](${page.url})${excerpt ? ` — ${excerpt}` : ""}`,
      );
    }
    indexLines.push("");
  }
  if (apiFiles.length) {
    indexLines.push(
      "## Attached structured data",
      "",
      "YAML sources for reference pages:",
      "",
    );
    for (const name of apiFiles) indexLines.push(`- \`api/${name}\``);
    indexLines.push("");
  }

  fs.mkdirSync(outDir, { recursive: true });
  fs.mkdirSync(path.join(outDir, "api"), { recursive: true });
  for (const name of apiFiles) {
    fs.copyFileSync(path.join(apiSource, name), path.join(outDir, "api", name));
  }
  const indexFile = path.join(outDir, "llms.txt");
  const fullFile = path.join(outDir, "llms-full.txt");
  fs.writeFileSync(indexFile, indexLines.join("\n"), "utf8");
  fs.writeFileSync(fullFile, fullLines.join("\n"), "utf8");
  console.log(
    `Wrote ${path.relative(root, indexFile)} and ${path.relative(root, fullFile)} (${groups.reduce(
      (n, g) => n + g.pages.length,
      0,
    )} pages, ${apiFiles.length} YAML files).`,
  );
}

try {
  buildLlms();
} catch (error) {
  fail(error.message);
} finally {
  fs.rmSync(buildDir, { recursive: true, force: true });
}
