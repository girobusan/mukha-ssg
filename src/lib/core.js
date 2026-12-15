const posixpath = require("path/posix");
// const yaml = require("js-yaml");
import { preprocessFileList } from "./preprocess";
import { initData, resetDataState } from "./data";
import { initComponents } from "./components/index";
import { getLogger } from "./logging";
var log = getLogger("core");
import { saveJSAPIfiles, setJSLogLevel, resetJSAPIState } from "./js_api";
import { beginBuild, finishBuild } from "./diagnostics";

function makeSitePath(sitedir, filename) {
  let p = posixpath.join(sitedir, filename);
  p = p.replace(/[\\]/g, "/"); // need to fix for win (probably)
  if (!p.startsWith("/")) {
    p = "/" + p;
  }
  return p;
}

function makeCallbacks(callback) {
  if (typeof callback !== "function")
    return { status: () => false, file: () => false };
  const cb = callback;
  return {
    status: (s, v, stage) =>
      cb ? cb({ type: "status", status: s, value: v, stage: stage }) : "",
    file: (op, from, to, stage) =>
      cb
        ? cb({ type: "file", operation: op, from: from, to: to, stage: stage })
        : "",
  };
}

/**
 *
 * @param {Object} opts
 * @property {function} opts.listSourceFiles - functon, takes path rel.
 * to site source dir, return recursive list of all files below it
 * @property {function} opts.writeOutputFile - takes site path and content of the file as args, writes output file
 * @property {functon} opts.copyFile  - takes source path rel to site source dir and site path, copies file
 * @property {function} opts.callback - callback fn
 * @property {object} opts.env - environment data
 */
export function createCore(opts) {
  var options = opts;

  return {
    run: () => runSSG(options),
    changeOption: (n, v) => {
      options[n] = v;
      return createCore(opts);
    },
    changeConfig: (n, v) => {
      options.config[n] = v;
      return createCore(opts);
    },
    changeConfigFile: (c) => {
      options.config = c;
      return createCore(opts);
    },
  };
}

const templateRx = /\.(njk|html|htm|nunjucks)$/i;
function runSSG({
  listSourceFiles,
  writeOutputFile,
  copyFile,
  callback,
  config,
  env,
}) {
  //
  //
  //
  const Config = config; //yaml.load(configFile.getContent());
  //
  const Callback = makeCallbacks(callback);
  log.info("Start generation...");
  beginBuild({ strict: Config.strict === true });
  Callback.status("start", 0);
  // Watch mode runs this function repeatedly in the same process: start every
  // build from empty module state so removed sources cannot leak through.
  resetJSAPIState();
  resetDataState();

  const loggedWriteFn = (p, c, pinfo) => {
    Callback.file("write", null, p, "processing");
    writeOutputFile(p, c, pinfo);
  };

  const loggedCopyFn = (f, t, pinfo) => {
    Callback.file("copy", f, t, pinfo || "copy");
    copyFile(f, t);
  };

  //
  //  load templates
  //
  log.debug("Loading templates...");
  const templateSrcPath = posixpath.join(
    "config/themes",
    Config.theme,
    "templates",
  );
  let templateFiles = listSourceFiles(templateSrcPath);
  if (!templateFiles) {
    throw "No templates files present";
  }
  templateFiles = templateFiles.filter((f) => f.name.match(templateRx));
  if (templateFiles.length === 0) {
    throw "No theme files at " + templateSrcPath;
  }
  const Templates = templateFiles.reduce((a, f) => {
    let tname = posixpath.join(f.parentPath.replace(/\\/g, "/"), f.name); // FIXME:
    log.debug("Template file:", tname.substring(templateSrcPath.length + 1));
    a[tname.substring(templateSrcPath.length + 1)] = f.getContent();
    return a;
  }, {});

  //
  //  get input files for pages
  //
  const inputFilesSrcPath = "src"; //posixpath.join("src");
  const inputFiles = listSourceFiles(inputFilesSrcPath);
  inputFiles.forEach((f) => {
    let sp = f.parentPath.substring(inputFilesSrcPath.length);
    f.path = makeSitePath(sp, f.name);
  });

  //
  //  load data
  //
  var Data = { _env: env };
  const dataPath = "data";
  const dataFiles = listSourceFiles(dataPath).map((f) => {
    // we need to add separate field for
    // subdirectory, because data module
    // doesn't know from where data files
    // are loaded, but needs to know the subdir
    // structure. Maybe, unify with template routine
    f.dir = f.parentPath.substring(dataPath.length);
    return f;
  });
  Data = initData(dataFiles, Data);
  //
  // load components
  // log.info("Components:");
  const compPath = "components";
  const compFiles = listSourceFiles(compPath).map((f) => {
    f.dir = f.parentPath.substring(compPath.length);
    return f;
  });
  compFiles.length > 0 && log.info("Initializing components...");
  initComponents(compFiles);
  //
  //  run preprocess
  //
  const filesToCopyFromSrc = preprocessFileList(
    inputFiles,
    // writeOutputFile,
    loggedWriteFn,
    Config,
    Templates,
    Data,
  );
  //
  //  copy files for copy
  //
  log.debug("Copying files...");
  filesToCopyFromSrc.forEach((f) => {
    Callback.file("copy", f.src, f.path, "site_static");
    copyFile(f.src, f.path);
  });

  //
  //  copy assets
  //
  const assetsPath = "assets";
  log.debug("Copying site assets...");
  listSourceFiles(assetsPath).forEach((f) => {
    // console.log("ASSET", f.name);
    let sp = f.parentPath.substring(assetsPath.length);
    f.path = makeSitePath(sp, f.name);
    Callback.file("copy", f.src, f.path, "site_assets");
    copyFile(f.src, f.path);
  });
  // };
  //
  //  copy theme files
  //  config....
  const themeFilesPath = posixpath.join(
    "config",
    "themes",
    Config.theme,
    "assets",
  );
  // const themeFilesOutPath
  const themeAssets = listSourceFiles(themeFilesPath);

  log.debug("Copying theme assets...");
  themeAssets.forEach((f) => {
    // console.log("STYLE", f.name);
    const subdir = f.parentPath.substring(themeFilesPath.length + 1);
    // console.log("subdir", subdir);
    // console.log(f);
    let p_to = posixpath.join("/_theme", subdir, f.name);
    Callback.file("copy", f.src, p_to, "theme_assets");
    copyFile(f.src, p_to);
  });
  if (Config.js_api) {
    setJSLogLevel(Config.js_loglevel);
    saveJSAPIfiles(loggedWriteFn, loggedCopyFn);
  }
  const result = finishBuild();
  Callback.status("done", result);
  if (result.failed) {
    log.error("Generation finished with errors.");
  } else {
    log.info("Generation done.");
  }
  return result;
}
