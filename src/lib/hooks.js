const fs = require("node:fs");
// const vm = require("node:vm");
const path = require("path");
var execSync = require("child_process").execSync;
import { getLogger } from "./logging";
var log = getLogger("hooks");
/* hooks */
const jsrx = /.*\.(c|m)?js$/i;
const GREEN = "\x1b[32m";
const RESET = "\x1b[0m";

function execHookList(lst, in_dir, param) {
  lst.forEach((hft) => {
    // console.log(path.join(hft.parentPath, hft.name));
    let logname = hft.name;
    let command = logname.match(jsrx) ? "node " : "";
    let output;
    log.info(logname, "started...");
    console.log();
    // process.stdout.write(GREEN);
    try {
      output = execSync(
        command + path.join(getLocation(hft.parentPath), hft.name),
        {
          input: param,
          cwd: in_dir,
          stdio: ["pipe", "inherit", "inherit"],
        },
      );
    } catch (e) {
      log.error("Can not exec", logname, e.message);
    }
    console.log();
    // log.info(logname, "finished.");
    if (output) {
      output
        .toString()
        .trim()
        .split("\n")
        .forEach((d) => log.info(logname + ":", d.toString().trim()));
    }
  });
}

function hookSorter(a, b) {
  const aval = a.name;
  const bval = b.name;
  if (aval > bval) return 1;
  if (aval < bval) return -1;
  return 0;
}
function getLocation(pth) {
  let parts = pth.split(path.sep);
  if (parts[parts.length - 1].match(/hooks/i)) {
    return "hooks";
  }
  return path.join(parts[parts.length - 2], parts[parts.length - 1]);
}

// search dir for hooks

export function execHooks(action, in_dir, param) {
  // Match the hook name exactly, optionally followed by one extension:
  // before, before.sh, before.js. The previous pattern was built from an
  // unescaped string and matched anything starting with the name, so
  // "before-x.sh" fired and "afte_r_.sh" never did.
  const frx = new RegExp("^" + action + "(\\.[^.]+)?$", "i");
  let dirname = path.join(in_dir, "hooks", action + ".d");
  let hooksDir = [];
  let hooksFiles = [];
  // all files in dir
  if (fs.existsSync(path.join(in_dir, "hooks"))) {
    hooksFiles = fs
      .readdirSync(path.join(in_dir, "hooks"), {
        recursive: false,
        withFileTypes: true,
      })
      .filter((f) => f.isFile())
      .filter((f) => f.name.match(frx))
      .sort(hookSorter);
    // .forEach((e) => (e.location = "hooks"));
  }

  log.debug("Hooks in files:", hooksFiles.length);

  if (fs.existsSync(dirname)) {
    //all in dir
    hooksDir = fs
      .readdirSync(dirname, { recursive: false, withFileTypes: true })
      .filter((f) => f.isFile())
      // .filter((f) => f.name.match(jsrx))
      .sort(hookSorter);
    // .forEach((e) => (e.location = path.join("hooks", action + ".id")));
  }

  log.debug("Hooks in " + action + ".d" + " directory:", hooksDir.length);

  execHookList(hooksFiles.concat(hooksDir), in_dir, param);
}
