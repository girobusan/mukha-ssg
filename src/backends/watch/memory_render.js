const EventEmitter = require("events");
const fs = require("fs");
const path = require("path");
const yaml = require("js-yaml");
import { makeReadSrcListFn } from "../node_fs";
import { createCore } from "../../lib/core";
import { cleanupAfter } from "../node_fs";
import { getLogger } from "../../lib/logging";
import { execHooks } from "../../lib/hooks";
import { absPath } from "../../lib/util/path-sys.js";
import { validateSiteConfigPaths } from "../../lib/config";
var log = getLogger("memrender");

const errorDoc = (e, p) => {
  return {
    message: true,
    path: p,
    content: `<!DOCTYPE html><html><body><pre>${e}</pre></body></html>`,
  };
};

function loadConfig(in_dir, overrides = {}) {
  let Config;
  try {
    Config = yaml.load(
      fs.readFileSync(path.join(in_dir, "config", "site.yaml"), {
        encoding: "utf8",
      }),
    );
  } catch (e) {
    log.error("Can not load or parse config.", e.message);
    process.exit(1);
  }
  const configErrors = validateSiteConfigPaths(Config);
  if (configErrors.length > 0) {
    log.error("Invalid site config.");
    configErrors.forEach((message) => log.error(" -", message));
    process.exit(1);
  }
  if (overrides.timed) {
    Config.timed = overrides.timed;
  }
  if (overrides.theme !== undefined) {
    Config.theme = overrides.theme;
  }
  return Config;
}

export function createMemoryRenderer(in_dir, out_dir, cleanup, nohooks, theme) {
  const eventBus = new EventEmitter();
  var config = loadConfig(in_dir, { theme });
  var inProcess = false;
  var currentError = null;
  var cache = {};
  // Builds write into a fresh cache; it replaces the served one only when the
  // run completes, so files removed from the sources disappear and a failed
  // build cannot leave a half-written site behind.
  var pendingCache = null;
  const writeTarget = () => pendingCache || cache;
  var options = {
    listSourceFiles: makeReadSrcListFn(in_dir),
    writeOutputFile: (p, c, pinfo) =>
      (writeTarget()[p] = { path: p, type: "written", content: c, page: pinfo }),
    copyFile: (src, dest) =>
      (writeTarget()[dest] = { path: dest, type: "copy", src: src }),
    config: config,
    env: { app: { version: VERSION, backend: "memory" } }, //make it better
    callback: (obj) => {
      // if (obj.type === "file") {
      //   console.log(obj.operation, obj.to);
      // }
      if (obj.type === "status" && obj.status === "done") {
        if (pendingCache) {
          cache = pendingCache;
          pendingCache = null;
        }
        currentError = null;
        inProcess = false;
        eventBus.emit("end", "ready");
      }
    },
  };

  var core = createCore(options);
  log.info("Initial render....");
  pendingCache = {};
  try {
    core.run();
  } catch (e) {
    pendingCache = null;
    currentError = e;
    inProcess = false;
    // console.log("Error", e);
  }

  return {
    clear: (p) => {
      delete cache[p];
      if (pendingCache) delete pendingCache[p];
    },
    on: (evt, fn) => eventBus.on(evt, fn),
    ready: () => !inProcess,
    run: () => {
      core = core.changeConfigFile(loadConfig(in_dir, { theme }));
      inProcess = true;
      pendingCache = {};
      try {
        core.run();
      } catch (e) {
        pendingCache = null;
        currentError = e;
        inProcess = false;
        eventBus.emit("error", e);
      }
    },
    write: async () => {
      if (!out_dir) {
        log.info("Nothing is written to output.");
        return;
      }
      log.info(
        "Writting",
        Object.keys(cache).length,
        "objects to",
        "'" + out_dir + "'...",
      );

      const writeCached = () => {
        for (let pth in cache) {
          log.debug("Writting:", pth);
          let dest = path.join(out_dir, pth.replace(/\//g, path.sep));
          const where = path.dirname(dest);
          if (!fs.existsSync(where)) {
            fs.mkdirSync(where, { recursive: true });
          }
          if (cache[pth].type === "written") {
            fs.writeFileSync(dest, cache[pth].content, { encoding: "utf8" });
          }
          if (cache[pth].type === "copy") {
            fs.copyFileSync(cache[pth].src, dest);
          }
        }
        if (cleanup) {
          cleanupAfter(Object.keys(cache), out_dir);
        }
      }; //end writeFn

      // A rebuild may still be in progress when the signal arrives. Wait for
      // it to finish (successfully or not), then write the last good cache.
      if (inProcess) {
        await new Promise((resolve) => {
          const finish = () => {
            eventBus.removeListener("end", finish);
            eventBus.removeListener("error", finish);
            resolve();
          };
          eventBus.once("end", finish);
          eventBus.once("error", finish);
        });
      }

      writeCached();
      log.info("Files written.");
      !nohooks && execHooks("after", in_dir, absPath(out_dir));
    },
    get: (p) => (currentError ? errorDoc(currentError, p) : cache[p]),
  };
}
