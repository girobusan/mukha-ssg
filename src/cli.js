const { parseArgs } = require("node:util");
const path = require("path");
const fs = require("fs");
import { backend as node_backend } from "./backends/node_fs";
import { backend as watch_backend } from "./backends/watch";
import { getLogger, setLevel, setBW, isDebugEnabled } from "./lib/logging";
var log = getLogger("main");
import colors from "yoctocolors";
import { formatBuildReport } from "./lib/diagnostics";
import { execHooks } from "./lib/hooks";
import { makeSiteAt } from "./lib/make_site";
import { checkSafeEditor } from "./lib/util/mukha";
import { parsePort } from "./lib/util/port";
import { validateSiteConfigPaths, validateThemeName } from "./lib/config";

const yaml = require("js-yaml");
//
process.on("uncaughtException", (error) => {
  console.error(error.message, error.code); // Message and code
  process.exit(1); //
});
//
// parse input params
//

const cliOptions = {
  input: {
    type: "string",
    short: "i",
    arg: "<dir>",
    description: "Source directory (default: ./site)",
  },
  output: {
    type: "string",
    short: "o",
    arg: "<dir>",
    description: "Output directory (default: ./static)",
  },
  theme: {
    type: "string",
    arg: "<name>",
    description:
      "Use this theme from config/themes for this run instead of the theme in site.yaml",
  },
  safe: {
    type: "boolean",
    short: "S",
    description: "Disable before and after hooks",
  }, // safe mode = no hooks
  timed: {
    type: "boolean",
    short: "t",
    description: "Skip pages dated in the future; drafts are always skipped",
  },
  cleanup: {
    type: "boolean",
    short: "c",
    description: "Remove extra files from the output directory after generation",
  },
  watch: {
    type: "boolean",
    short: "w",
    description: "Watch sources and serve a live-reloading preview",
  },
  port: {
    type: "string",
    short: "p",
    arg: "<port>",
    description: "Preview server port (default: 4242; 0 = any free port)",
  },
  new: {
    type: "string",
    short: "n",
    arg: "[<dir>]",
    description: "Create a new site from the built-in template (default: ./mysite)",
  },
  strict: {
    type: "boolean",
    description:
      "Fail the build (exit 1) when content, components, or data could not be generated; not supported in watch mode yet",
  },
  "no-strict": {
    type: "boolean",
    description:
      "Do not fail the build on generation errors, overriding strict: true in site.yaml",
  },
  "dry-run": {
    type: "boolean",
    description:
      "Build with strict mode without writing output files; hooks and cleanup are skipped",
  },
  manifest: {
    type: "string",
    arg: "<file>",
    description:
      "On a successful build, save the list of output files to this file",
  },
  loglevel: {
    type: "string",
    short: "l",
    arg: "<level>",
    description:
      "Build log level: fatal, error, warn, info (default), debug, or 0-5",
  },
  "js-loglevel": {
    type: "string",
    short: "L",
    arg: "<level>",
    description: "Browser JS API log level; does not affect build output",
  },
  nocolor: {
    type: "boolean",
    short: "C",
    description: "Disable colors and emoji in output",
  }, // REVIEW:
  "bw-text": {
    type: "boolean",
    short: "b",
    description: "Alias for --nocolor",
  }, //←←←!
  version: {
    type: "boolean",
    short: "v",
    description: "Print version and exit",
  },
  help: {
    type: "boolean",
    short: "h",
    description: "Show this help and exit",
  },
};

const options = Object.fromEntries(
  Object.entries(cliOptions).map(([name, { type, short }]) => {
    const opt = { type };
    if (short) opt.short = short;
    return [name, opt];
  }),
);

// parseArgs cannot mark a string option as having an optional value. For the
// `-n`/`--new` flag, insert the default directory when no value was supplied,
// so that both `mukha -n` and `mukha -n blog` work.
function normalizeArgs(argv) {
  const normalized = [];
  let afterDoubleDash = false;
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--") {
      afterDoubleDash = true;
      normalized.push(arg);
      continue;
    }
    const next = argv[i + 1];
    if (
      !afterDoubleDash &&
      (arg === "-n" || arg === "--new") &&
      (next === undefined || next.startsWith("-"))
    ) {
      normalized.push("--new=mysite");
      continue;
    }
    normalized.push(arg);
  }
  return normalized;
}

const themeTemplateRx = /\.(njk|html|htm|nunjucks)$/i;

function checkTheme(inputDir, theme) {
  const nameErrors = validateThemeName(theme);
  if (nameErrors.length > 0) return nameErrors;
  const templatesPath = path.join(
    inputDir,
    "config",
    "themes",
    theme,
    "templates",
  );
  let entries;
  try {
    entries = fs.readdirSync(templatesPath, {
      recursive: true,
      withFileTypes: true,
    });
  } catch (e) {
    if (e.code === "ENOENT" || e.code === "ENOTDIR") {
      return [
        `Theme "${theme}" was not found: no templates at ${templatesPath}`,
      ];
    }
    return [`Can not read theme "${theme}": ${e.message}`];
  }
  const hasTemplates = entries.some(
    (entry) => entry.isFile() && themeTemplateRx.test(entry.name),
  );
  if (!hasTemplates) {
    return [`Theme "${theme}" has no template files at ${templatesPath}`];
  }
  return [];
}

function getHelpText() {
  const optionLines = Object.entries(cliOptions).map(([name, option]) => {
    let flags = option.short ? `-${option.short}, ` : "";
    flags += `--${name}${option.arg ? ` ${option.arg}` : ""}`;
    return { flags, description: option.description };
  });
  const width = Math.max(...optionLines.map(({ flags }) => flags.length));

  return [
    `Mukha SSG v${VERSION}`,
    "Small and versatile data-oriented static site generator.",
    "",
    "Usage: mukha-ssg [options]",
    "",
    "Options:",
    ...optionLines.map(
      ({ flags, description }) =>
        `  ${flags.padEnd(width)}  ${description}`,
    ),
    "",
    "Examples:",
    "  mukha-ssg -i site -o static   Build ./site into ./static",
    "  mukha-ssg -w -p 8000          Preview with live reload on port 8000",
    "  mukha-ssg -n                  Create a new site in ./mysite",
    "  mukha-ssg -n blog             Create a new site in ./blog",
  ].join("\n");
}

const params = parseArgs({
  options,
  args: normalizeArgs(process.argv.slice(2)),
});
const input_dir = path.normalize(params.values.input || "./site");
const output_dir = path.normalize(params.values.output || "./static");
const dry_run = Boolean(params.values["dry-run"]);
const new_site = params.values.new !== undefined;
const new_site_dir = params.values.new || "mysite";
//
if (params.values.help) {
  console.log(getHelpText());
  process.exit(0);
}
if (params.values.version) {
  console.log(VERSION);
  process.exit(0);
}
if (
  new_site &&
  (dry_run || params.values.manifest || params.values.theme !== undefined)
) {
  console.error("Can not use --dry-run, --manifest or --theme with --new.");
  process.exit(1);
}
if (new_site) {
  makeSiteAt(new_site_dir);
  process.exit(0);
}
setLevel(params.values.loglevel || "info", true);
if (params.values.strict && params.values["no-strict"]) {
  log.error("Can not use --strict and --no-strict together.");
  process.exit(1);
}
if (dry_run && params.values["no-strict"]) {
  log.error(
    "Can not use --dry-run with --no-strict: dry run enables strict mode.",
  );
  process.exit(1);
}
if (dry_run && params.values.watch) {
  log.error("Can not use --dry-run with --watch.");
  process.exit(1);
}
if (params.values.manifest && params.values.watch) {
  log.error("Can not use --manifest with --watch.");
  process.exit(1);
}
//
// load config
//
let Conf;
try {
  Conf = yaml.load(
    fs.readFileSync(path.join(input_dir, "config", "site.yaml"), {
      encoding: "utf8",
    }),
  );
} catch (e) {
  log.error("Can not load or parse config. Exiting.", e.message);
  process.exit(1);
}
const configErrors = validateSiteConfigPaths(Conf);
if (configErrors.length > 0) {
  log.error("Invalid site config. Exiting.");
  configErrors.forEach((message) => log.error(" -", message));
  process.exit(1);
}
if (params.values.theme !== undefined) {
  const themeErrors = checkTheme(input_dir, params.values.theme);
  if (themeErrors.length > 0) {
    log.error("Invalid theme. Exiting.");
    themeErrors.forEach((message) => log.error(" -", message));
    process.exit(1);
  }
  Conf.theme = params.values.theme;
}
//
if (params.values.safe !== undefined) {
  Conf.safe_mode = params.values.safe;
}

let strict = false;
if (typeof Conf.strict === "boolean") {
  strict = Conf.strict;
} else if (Conf.strict !== undefined) {
  log.warn("Config key 'strict' must be true or false; ignoring:", Conf.strict);
}
if (params.values.strict) strict = true;
if (params.values["no-strict"]) strict = false;
if (dry_run) strict = true;
if (params.values.watch && strict) {
  log.warn(
    "Strict mode is not supported in watch mode yet; continuing without it.",
  );
  strict = false;
}
Conf.strict = strict;

if (params.values.timed) {
  Conf.timed = params.values.timed;
}
if (params.values["js-loglevel"]) {
  Conf.js_loglevel = params.values["js-loglevel"];
}
//
if (params.values.nocolor || params.values["bw-text"]) {
  Conf.nocolor = true;
  process.env["NO_COLOR"] = 1;
  process.env["NODE_DISABLE_COLORS"] = 1;
  setBW(true);
}

//show baner

const baner = " Mukha SSG v" + VERSION + " ";
const line = Array.from(baner)
  .map(() => "=")
  .join("");

console.log(Conf.nocolor ? line : colors.blue(line));
console.log(Conf.nocolor ? baner : colors.blue(baner));
console.log(Conf.nocolor ? line : colors.blue(line));
//
log.info("Preact version", PREACTVER);

if (Conf.edit_cmd) {
  let [test, msg] = checkSafeEditor(Conf.edit_cmd);
  if (!test) {
    log.error("Editor disabled.", msg || "By reason.");
    Conf.edit_cmd = "";
  } else {
    msg && log.info(msg);
  }
}
//

// `before`
if (dry_run) {
  if (!Conf.safe_mode) {
    log.warn("Dry run: before and after hooks are skipped.");
  }
  if (params.values.cleanup) {
    log.warn("Dry run: cleanup is skipped.");
  }
} else if (!Conf.safe_mode) {
  execHooks("before", input_dir, "Before hooks");
}
if (params.values.watch) {
  const { port, notice } = parsePort(params.values.port);
  if (notice) log.warn(notice);
  let watch_b = watch_backend({
    in_dir: input_dir,
    out_dir: params.values.output ? output_dir : null,
    timed: params.values.timed,
    port: port,
    cleanup: params.values.cleanup,
    config: Conf,
    theme: params.values.theme,
  });
  log.info("Watch mode on.");
  watch_b.run();
} else {
  let node_b = node_backend({
    in_dir: input_dir,
    out_dir: output_dir,
    timed: params.values.timed,
    cleanup: params.values.cleanup,
    config: Conf,
    dry_run: dry_run,
    manifest: params.values.manifest,
  });
  const result = node_b.run();
  if (result && result.failed) {
    const report = formatBuildReport(result, { debug: isDebugEnabled() });
    if (report) {
      console.error();
      console.error(report);
    }
    console.error();
    console.error(
      dry_run
        ? "Dry run: no output files were written."
        : "Note: the output directory may contain partial or overwritten files from this failed build.",
    );
    if (params.values.manifest) {
      console.error(
        "The manifest was not written because the build failed.",
      );
    }
    process.exitCode = 1;
  }
}
