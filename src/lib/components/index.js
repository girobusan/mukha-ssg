const path = require("node:path").posix;
const vm = require("node:vm");
import { renderToString } from "preact-render-to-string";
import {
  copyToLib,
  saveGlobalData4JS,
  saveLocalData2FrontEnd,
  saveLib,
} from "../js_api";
import { getGlobalData } from "../data.js";
import { findRequires, normalizeName } from "./components-util.js";
import { wrapModuleFn } from "./web-template.js";
import { stringify2JSON } from "../util/base.js";
import { injectHead } from "../util/html.js";
import { longHash, shortHash } from "../util/hashes.js";
import { getLogger } from "../logging";
import { reportError } from "../diagnostics";
var log = getLogger("comps");

function errorText(e) {
  return (e && e.message) || String(e);
}
//
const preact = require("preact");
const hooks = require("preact/hooks");
const htm = require("htm/preact");
// cache
const rehydrationCache = new Map();
//
// css requirements
const cssToInject = new Map();
//
// modules, which are preloaded
const internal = new Map([
  ["preact", { exports: preact }], //module!!
  ["preact/hooks", { exports: hooks }],
  ["htm/preact", { exports: htm }],
  ["do-not-hydrate", false], //
  [
    "mukha-system",
    {
      exports: {
        module_state: "loading",
        static_render: true,
        data: {
          getGlobal: (...args) => Promise.resolve(getGlobalData(...args)),
          // getPageData — front
          // getLocalData - static
          // saveLocalData - static
          // awailable only in static render
          getGlobalSync: getGlobalData,
        },
        path: {
          // TODO:
          relative: (p, t) => console.log("Not implemented"),
        },
        context: {},
      },
    },
  ],
]);
// user modules
const loaded = new Map();
// assets from components folder
const assets = new Map();
// function (component) lookup table
// function name -> name of module, which exports it
const lookup = new Map();
//
function gatherDeps(modList) {
  let deps = new Set(modList);
  let startSize;

  do {
    startSize = deps.size;
    deps.forEach((d) => {
      const mod = loaded.get(d) || assets.get(d);
      if (!mod || !mod.requires) return;
      // console.log("ADD");
      mod.requires.forEach((r) => deps.add(r));
    });
  } while (deps.size !== startSize);
  let r = Array.from(deps);
  return r;
}
//
function resolveModule(callee, pathname) {
  // return pathname;
  //
  let r = pathname;
  if (pathname.startsWith(".")) {
    r = path.resolve("/" + path.dirname(callee), pathname).replace(/^\//, "");
  }
  log.debug(callee, "→", pathname, "resolved to", r);
  return r;
}

function myRequire(n, callee) {
  let moduleName = n;
  if (moduleName === "do-not-hydrate") {
    return;
  }
  // let name = normalizeName(moduleName);
  if (callee) {
    moduleName = resolveModule(callee, n);
  }
  let M = internal.get(moduleName) || loaded.get(moduleName);
  if (!M) {
    // TODO: more checks, maybe, return SITE path instead
    return assets.has(moduleName) ? assets.get(moduleName).site_path : null;
  }
  return M.exports;
}
//
export function findFunction(fn_name) {
  // find component...
  let module_name = lookup.get(fn_name); // name of the module
  if (!module_name) {
    console.error("Can not find any module with exported", fn_name);
    return null;
  }
  let M = loaded.get(module_name);
  if (!M) {
    console.error("Can not find module", module_name, "with exported", fn_name);
    return null;
  }
  const r = M.exports[fn_name];
  // console.log("found function?" , )
  return r;
}

export function isRehydrated(fn_name) {
  // console.log("is rehydrated?");
  const cached = rehydrationCache.get(fn_name);
  if (cached) return cached;
  let result = true;
  //
  let module_name = lookup.get(fn_name);
  let module = loaded.get(module_name);
  if (module.requires.indexOf("do-not-hydrate") != -1) {
    log.debug("Component is static on module level", fn_name);
    result = false;
  } // name of the module
  // if function has _static property, set to true
  //
  if (module.exports[fn_name]._static) {
    log.debug("Component is static on function level", fn_name);
    result = false;
  }
  rehydrationCache.set(fn_name, result);
  return result;
}
//
export function createElement(fn_name, props) {
  const MUKHA_STRING_RENDER = true;
  let fn = findFunction(fn_name); // returns content of module.exports[fn_name]
  try {
    return preact.h(fn, props);
  } catch (e) {
    log.error("Can not create element: ", errorText(e));
  }
}

const componentIDs = {};
export function renderComponentToString(fn_name, props = {}, context) {
  internal.get("mukha-system").exports.module_state = "static";
  const currentPage = context.ctx.page.permalink;
  //
  //check, if module has css requires
  // console.log("check css", fn_name, lookup[fn_name], lookup);
  let currentModuleCSS = gatherDeps([lookup.get(fn_name)]).filter((e) =>
    e.match(/\.css/i),
  );
  // console.log(currentModuleCSS);
  if (currentModuleCSS.length > 0) {
    // console.log("found css", context.ctx.page.permalink);
    // const pagePath = context.ctx.page.permalink;
    let record = cssToInject.get(currentPage);
    if (!record) {
      cssToInject.set(currentPage, new Set());
      record = cssToInject.get(currentPage);
    }
    // console.log("add records", currentModuleCSS, cssToInject);
    currentModuleCSS.forEach((e) => record.add(e));
  }
  //

  // let __H = 1;
  let element = preact.h(findFunction(fn_name), props);
  let props_to_save;
  let props_id = "";
  let tag_open = "";
  let tag_close = "\n\n";
  let html = "";
  //
  // increment
  const component_id = componentIDs[currentPage]
    ? componentIDs[currentPage] + 1
    : 1;
  componentIDs[currentPage] = component_id;

  if (isRehydrated(fn_name)) {
    const props_map = new Map([
      ["data-component-name", fn_name],
      ["data-component-id", component_id],
      // remove later, after more tests
      // ["data-do-rehydrate", true],
    ]);
    // save props if any
    if (props && Object.keys(props).length > 0) {
      props_to_save = stringify2JSON(props);
      if (props_to_save.length < 300) {
        props_map.set("data-props-encoded", encodeURI(props_to_save));
      } else {
        props_id = longHash(props_to_save);
        props_map.set("data-props-id", props_id);

        saveGlobalData4JS("components/props", props_id, props);
      }
    } // end saving props
    const prop_string = Array.from(props_map.entries())
      .map((p) => `${p[0]}="${p[1]}"`)
      .join(" ");
    tag_open = `<div class="Mukha_hydration_required ${fn_name}_root" ${prop_string}>`;
    tag_close = "</div>\n\n";
  } // end rehydration specific code
  //
  try {
    // console.log("render to string NOW", component_id);
    // tanpering with system module
    let sys = internal.get("mukha-system").exports;
    //
    // add render contexts
    sys.context.page = context.ctx.page; // won't be awailable on frontentd ANYway
    sys.context.lister = context.ctx.list;
    sys.context.file = context.ctx.file;
    sys.context.config = context.ctx.config;
    //
    sys._cid = component_id;
    sys.location = context.ctx.page.permalink;
    // save local data for this particular component
    sys.data.saveLocal = (name, data) => {
      log.debug("Preparing to save", name);
      saveLocalData2FrontEnd(
        sys.location,
        "components.c" + component_id,
        name,
        data,
      );
    };
    // loadLocal: (name)=>{ } is not available here
    //
    html = renderToString(element);
  } catch (e) {
    log.error("Can not render to string:", errorText(e));
    reportError(
      "COMP_RENDER",
      `Component failed to render: ${fn_name}: ${(e && e.message) || String(e)
      }`,
      { file: currentPage, error: e },
    );
    html = e;
  }
  return tag_open + html + tag_close;
}

export function injectCSS(html, permalink) {
  let record = cssToInject.get(permalink);
  if (!record) return html;
  let tags = Array.from(record).reduce((a, e) => {
    let p = assets.get(e).site_path;
    if (!p) return a;
    a += `<link rel="stylesheet" href="${p}" />
`;
    return a;
  }, "");

  if (!tags) return html;
  return injectHead(
    html,
    `${tags}
`,
  );
}
//
// Components initialization
//
function resetComponentsState() {
  loaded.clear();
  assets.clear();
  lookup.clear(); //  = {};
  // clear cache
  rehydrationCache.clear();
  // Per-run render state: IDs and CSS must not leak into the next rebuild.
  cssToInject.clear();
  for (const key of Object.keys(componentIDs)) {
    delete componentIDs[key];
  }
}

export function initComponents(flist) {
  // Reset even when there are no component files: a removed components/
  // directory must not leave the previous modules loaded.
  resetComponentsState();
  if (!flist || flist.length == 0) {
    log.debug("No components found, component state cleared.");
    return;
  }
  log.info("Init components...");
  //test
  const modulesTable = [];
  let sortTable = [];
  //
  flist.forEach((f) => {
    let modname = f.dir ? f.dir.replace(/^\//, "") + "/" + f.name : f.name;
    if (!f.name.match(/\.(m|c)?js$/i)) {
      assets.set(modname, {
        path: modname,
        src_path: f.src,
        dir: f.dir,
        name: f.name,
      });
      log.info("Asset:", f.name);
      return;
    }
    const module_src = f.getContent();
    log.info("Module", modname);
    const module_requires = findRequires(module_src).map((e) =>
      resolveModule(modname, e),
    );
    if (module_requires) log.info("requires:", module_requires);
    modulesTable.push({
      name: modname,
      requires: module_requires,
      src: module_src,
    });
    sortTable.push({ name: modname, requires: module_requires });
  });
  //
  // Assets must be prepared BEFORE modules
  //
  assets.forEach((a) => {
    a.site_path = copyToLib(a.src_path, "components/" + a.path);
  });
  //
  // we know all requirements.
  // now sort modules from top to bottom
  //
  // count passes:
  let pass = 0;
  // queue of names
  const queue = Array.from(internal.keys()).concat(Array.from(assets.keys()));
  log.debug("Queue at start:");
  queue.forEach((q, i) => log.debug("", i + 1, q));
  //
  while (sortTable.length > 0) {
    pass++;
    const queueAtStart = queue.length;
    // find
    sortTable.forEach((e) => {
      e.requires = e.requires.filter((s) => {
        return queue.indexOf(s) == -1;
      });
      if (!e.requires || e.requires.length == 0) {
        queue.push(e.name);
      }
    });
    sortTable = sortTable.filter((e) => !e.requires || e.requires.length != 0);
    if (queue.length === queueAtStart) {
      break;
    }
  }
  // if something is left
  if (sortTable.length > 0) {
    let not_found = sortTable.reduce((a, e) => {
      return a.concat(e.requires || []);
    }, []);
    log.warn("Some components are not loaded:");
    log.warn(
      "can not satisfy requirements for",
      sortTable
        .map((e) => e.name)
        .sort()
        .join(", "),
    );
    log.warn("Not found or circular deps:", not_found.sort().join(", "));
    reportError(
      "COMP_DEPS",
      `Component dependencies are not satisfied: ${sortTable
        .map((e) => e.name)
        .sort()
        .join(", ")}; missing or circular: ${not_found.sort().join(", ")}`,
      { file: "components" },
    );
    // if nothing is left, everything is ok (for now)
  } else {
    log.info("Components load order established. Passes:", pass);
    // log.info(queue.join(", "));
  }
  sortTable = null;

  // load modules in order
  // and save information
  //
  // lookup dict
  let tmp_modules_dict = modulesTable.reduce((a, e) => {
    a[e.name] = e;
    return a;
  }, {}); //
  //
  let ord = 1;
  const makeLog =
    (n, what) =>
      (...args) =>
        log[what](n + ":", ...args);
  queue
    .filter((n) => !internal.has(n))
    .filter((n) => !assets.has(n))
    .forEach((n) => {
      // environment
      // for the newborn
      let env = {
        require: (arg) => myRequire(arg, n),
        mrequire: (arg) => myRequire(arg, n),
        console: {
          log: makeLog(n, "debug"),
          error: makeLog(n, "error"),
          info: makeLog(n, "info"),
        },
        module: { exports: {} },
      };

      //
      try {
        vm.runInContext(tmp_modules_dict[n].src, vm.createContext(env));

        loaded.set(n, {
          exports: env.module.exports,
          js: true,
          name: n,
          exported: new Set(Object.keys(env.module.exports)),
          requires: tmp_modules_dict[n].requires,
          order: ord, //queue.indexOf(n)
          // src: mDict[n].src,
        });
        log.info(n, "loaded.");
        log.debug("exports:", Object.keys(env.module.exports));
      } catch (e) {
        log.error("Can not load module", n, errorText(e));
        reportError(
          "COMP_LOAD",
          `Component module failed to load: ${n}: ${(e && e.message) || String(e)
          }`,
          { file: `components/${n}`, error: e },
        );
      }
      //
      ord++;
    });
  // console.log(loaded);
  //
  // populate lookup dictionary of exported entities
  loaded.values().reduce((a, e) => {
    for (let E of e.exported) {
      if (a.has(E)) {
        if (E.match(/^[A-Z]/)) {
          log.warn("Globally duplicated name:", E);
          log.warn("This function can not be used as a component.");
        } else {
          log.info("Function name duplicated:", E);
          log.info("It's fine, as long as it's not used as a root component.");
          // REVIEW: maybe, just drop or mark duplicates?
          // Or add namespaces to template tag.
        }
      }
      a.set(E, e.name);
    }
    return a;
  }, lookup);
  //
  // create table and save for client
  saveGlobalData4JS(
    "components",
    "modules",
    Array.from(loaded.values()).map((e) => {
      let row = Object.assign({}, e);
      delete row.exports; // remove code
      row.exported = Array.from(row.exported); // set->array
      return row;
    }),
  );
  saveGlobalData4JS(
    "components",
    "functions",
    Object.fromEntries(lookup.entries()),
  );
  // save modules and assets
  loaded.forEach((l) => {
    const src = wrapModuleFn(tmp_modules_dict[l.name].src, l.name);
    let name = l.name;
    saveLib("components/" + name, src);
  });
  // save assets info
  saveGlobalData4JS(
    "components",
    "assets",
    Object.fromEntries(assets.entries()),
  );
}
