const http = require("node:http");
var spawn = require("child_process").spawn;
import { SimpleWebSocketServer as SWSS } from "./SimpleWebSocketServer";
const fs = require("node:fs");
const path = require("node:path");
// const yaml = require("js-yaml");
import open from "open";
import { mimeTypes } from "./mimes";
import { createMemoryRenderer } from "./memory_render";
import { startWatcher } from "./watcher";
import { delFile, newPage, newDir } from "./fileops";
import { getLogger } from "../../lib/logging";
import { absPath } from "../../lib/util/path-sys.js";
import { injectWS } from "./injects";
var log = getLogger("devserver");

const basePath = "";
const watchPaths = ["config", "assets", "src", "data", "components"];
//
function safePath(baseDir, requestedPath, absolute = true) {
  const absoluteRequested = path.resolve(baseDir, requestedPath);
  const absoluteBase = path.resolve(baseDir);

  if (!absoluteRequested.startsWith(absoluteBase)) {
    return null; // !!!
  }
  return absolute ? absoluteRequested : requestedPath; //
}

function createServer(port, in_dir, out_dir, config, cleanup, theme) {
  var myPort = port; //await getFreePort(port);
  const memoryRenderer = createMemoryRenderer(
    in_dir,
    out_dir,
    cleanup,
    config.safe_mode,
    theme,
  );
  const watcher = startWatcher(
    watchPaths.map((p) => path.join(in_dir, p)),
    memoryRenderer.run,
  );

  //
  const server = http.createServer((req, res) => {
    const parsedUrl = new URL(req.url, `http://${req.headers.host}`);
    // const parsedUrl = url.parse(req.url, true);
    const requestedPath = parsedUrl.pathname;

    let filePath = decodeURIComponent(requestedPath).substring(basePath.length);
    // console.log("File path is", filePath);

    let fileObj = memoryRenderer.get(filePath);
    // first — if it is an urgent message
    if (fileObj && fileObj.message) {
      res.writeHead(200, { "Content-Type": "text/html;charset=utf-8" });
      res.end(injectWS(fileObj.content, myPort));
      return;
    }

    if (!fileObj) {
      let testIndex = memoryRenderer.get(
        path.posix.join(filePath, "index.html"),
      );
      if (testIndex) fileObj = testIndex;
    }

    if (!fileObj) {
      res.writeHead(404, { "Content-Type": "text/plain;charset=utf-8" });
      res.end("404 Not Found");
      return;
    }

    const extname = path.extname(fileObj.path).toLowerCase();
    const contentType = mimeTypes[extname] || "application/octet-stream";

    res.writeHead(200, { "Content-Type": contentType });

    if (fileObj.type === "copy") {
      const readStream = fs.createReadStream(fileObj.src);
      readStream.on("error", (err) => {
        log.error(`Error streaming file ${fileObj.src}:`, err);
        if (!res.headersSent) {
          res.writeHead(500);
          res.end("Internal Server Error");
        }
      });
      readStream.pipe(res);
    } else {
      res.end(
        extname === ".html"
          ? injectWS(
            fileObj.content,
            myPort,
            config.edit_cmd ? fileObj.page.file.src : false,
            config.edit_cmd ? fileObj.page.file.path : false,
          )
          : fileObj.content,
      );
    }
  });

  const wss = new SWSS(server);
  wss.on("message", (m) => {
    let mj;
    try {
      mj = JSON.parse(m);
    } catch (e) {
      log.warn("Invalid JSON from WebSocket:", m);
      return;
    }
    let action = mj.action;
    const spawnEditor = (...args) => {
      let cmd = config.edit_cmd.split(/\s+/);
      spawn(cmd.shift(), [...cmd, ...args], {
        detached: true,
        shell: false,
      }).unref();
      return;
    };
    //
    if (action === "edit") {
      return spawnEditor(absPath(mj.page));
    }
    if (action === "del") {
      delFile(mj.page, in_dir);
      memoryRenderer.clear(mj.path);
      wss.broadcast("reload");
      return;
    }
    if (action === "dir") {
      let nd = newDir(mj.near, mj.fname);

      log.info("Creating new dir", nd);
      return spawnEditor(nd);
    }
    if (action === "new") {
      let nf = newPage(mj.near, mj.fname);

      log.info("Creating new page", nf);
      return spawnEditor(nf);
    }
    log.warn("Unknown request from page:", m);
  });

  memoryRenderer.on("end", () => {
    log.info("Reloading...");
    wss && wss.broadcast("reload");
  });
  memoryRenderer.on("error", () => {
    log.error("Error rebuilding, see browser.");
    wss && wss.broadcast("reload");
  });

  //
  // Port fallback ladder. A busy or privileged port must not kill the
  // preview: try the requested port, then the default one, then let the OS
  // pick any free port. Every landing spot is reported.
  //
  const DEFAULT_PORT = 4242;
  const attempts = [];

  const runServer = () => {
    log.debug("Starting server...");
    let settled = false;
    const tryListen = (port) => {
      attempts.push(port);
      const onError = (e) => {
        server.removeListener("error", onError);
        const unavailable = e.code === "EADDRINUSE" || e.code === "EACCES";
        // Ladder: requested port -> default port -> any free port.
        if (unavailable && !attempts.includes(DEFAULT_PORT)) {
          log.warn(`Port ${port} is unavailable (${e.code}), trying ${DEFAULT_PORT}.`);
          return tryListen(DEFAULT_PORT);
        }
        if (unavailable && port !== 0) {
          log.warn(`Port ${port} is unavailable (${e.code}), picking a free one.`);
          return tryListen(0);
        }
        log.error("Can not start the preview server:", e.code || e.message);
        process.exit(1);
      };
      server.once("error", onError);
      server.listen(port, "127.0.0.1", () => {
        server.removeListener("error", onError);
        // The listening callback of a failed attempt stays registered on the
        // handle and fires once a later attempt succeeds, so ignore all but
        // the first.
        if (settled) return;
        settled = true;
        myPort = server.address().port;
        const url = `http://localhost:${myPort}`;
        // Always report where we ended up, whatever the request was.
        log.info(`Server running at ${url}`);
        if (port !== 0 && port !== myPort) {
          log.info(`Requested port ${port} was not used.`);
        }
        open(url).catch((err) => log.warn("Can not open browser:", err));
      });
    };
    tryListen(myPort);
  };
  let closing = false;
  const closeServer = () => {
    if (closing) return;
    closing = true;
    log.info("Stopping server...");
    watcher.close().then(() => console.log("Watch stopped."));
    wss.broadcast("close");
    wss.close();
    server.close(() => {
      log.info("Server stopped.");
      // write() waits for an in-progress rebuild and returns a Promise, so
      // the process must not exit until the output is actually on disk.
      memoryRenderer
        .write()
        .then(() => process.exit(0))
        .catch((e) => {
          log.error("Can not write output:", e);
          process.exit(1);
        });
    });
    server.closeAllConnections();
    //
    //
    // setTimeout(() => {
    //   log.warn("Forcing server to quit...");
    //   process.exit(1);
    // }, 3000);
  };
  //
  process.on("SIGINT", closeServer); // Ctrl+C
  process.on("SIGTERM", closeServer); // kill
  process.on("exit", () => {
    log.info("Exiting.");
  });
  //
  return {
    run: runServer,
    close: closeServer,
  };
}

export function backend({ in_dir, out_dir, port, cleanup, config, theme }) {
  let server = createServer(port, in_dir, out_dir, config, cleanup, theme);
  return server;
}
