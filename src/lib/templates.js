const nunjucks = require("nunjucks");
import { format as dateFormat } from "date-fns";
import { makeLister, LISTER_TAG } from "./list";
import { tableFilter, shorten, un_para, add_para } from "./template_additions";
import { componentTag } from "./components/components-njk";
import { md2html } from "./md_parser";
//
import { rangeArray } from "./util/base";
import { retrieveByStr } from "./util/data";
import { cloneFile } from "./util/mukha";
import { addNumber, niceDate, getFirstPara } from "./util/text";
//
import { generate as makePaginationSeq } from "./pagination/pagination";
import postprocess from "./postprocess";
import { indexAll } from "./search";
import {
  saveLocalData2FrontEnd,
  saveGlobalData4JS,
  injectPageData,
} from "./js_api";
import { injectCSS } from "./components";
import { getLogger } from "./logging";
import { reportError, reportWarning, hasErrorsFor } from "./diagnostics";
var log = getLogger("templates");
var dlog = getLogger("tpl-debug");

function errorText(e) {
  return (e && e.message) || String(e);
}

function makeObjectLoader(obj) {
  //
  //fix:
  //if there is one file
  //it's automatically root
  //
  const tpnames = Object.keys(obj);

  if (tpnames.length == 1 && tpnames[0] != "index.njk") {
    obj = { "index.njk": obj[tpnames[0]] };
  }
  return {
    getSource: (n) => {
      if (!obj[n]) {
        throw ("No template:", n);
      }
      let r = { src: obj[n], path: n, noCache: false };
      return r;
    },
  };
}

export function renderAndSave(fullLister, config, templates, writeFn, data) {
  log.debug("Rendering html for", fullLister.length, "pages");
  // Environment
  const objLoader = makeObjectLoader(templates);
  const tpl = new nunjucks.Environment([objLoader], {
    autoescape: false,
    trimBlocks: true,
    lstripBlocks: true,
  });
  tpl.addFilter("to_table", tableFilter);
  tpl.addFilter("shorten", shorten);
  tpl.addFilter("un_para", un_para);
  tpl.addFilter("add_para", add_para);
  tpl.addExtension("componentTag", new componentTag());

  let virtuals = [];
  //
  // creates fn
  // which makes multipage list
  // for file
  function makeMP(f) {
    return function(lst, length) {
      if (f.page_count) {
        log.warn("Split to pages more than once, skipping:", f.file.path);
        reportError(
          "TPL_SPLIT_TWICE",
          "splitToPages was called more than once for this page; the second call is ignored",
          { file: f.file.path },
        );
        return;
      }
      // console.log("Make pagination!");
      let onPage = length || config.list_length || 20;
      if (lst.length <= onPage) {
        f.page_count = 1;
        f.page_links = [];
        f.page_number = 1;
        f.list_page = lst;
        return;
      }
      let page_numbers = rangeArray(1, Math.ceil(lst.length / onPage));
      // console.log("Pages:", pages.length);
      let page_urls = page_numbers.map((n, i) => {
        return i == 0 ? f.file.path : addNumber(f.file.path, n);
      });
      //
      f.page_count = page_numbers.length;
      f.page_links = page_urls;
      f.page_number = 1;
      f.list_page = lst.slice(0, onPage);
      // console.log("paginated:", urls.join(", "));
      page_numbers.forEach((n, i) => {
        if (i == 0) {
          //skip first
          return;
        } //skip 1st page
        let clone = cloneFile(f);
        clone.page_number = n;
        clone.file.path = page_urls[i];
        clone.virtual = true;
        clone.list_page = lst.slice(i * onPage, (i + 1) * onPage);

        // console.log("CLONE", clone);
        virtuals.push(clone);
      });
    };
  }

  function makeSafeContext(page, pass) {
    let safeContext = {
      config: config,
      datasets: data.datasets,
      data: data,
      splitToPages: pass && pass === 1 ? makeMP(page) : () => { },
      // splitToPages: () =>
      //   log.warn(
      //     "Attempt to call unsafe function in safe context",
      //     page.file.path,
      //   ),
      meta: page.meta,
      path: page.file.path,
      list: fullLister,
      file: page, // deprecated
      page: page, // — must be page
      // _saveData was an alias for the old name; point it at the working
      // implementation instead of a function that no longer exists.
      _saveData: (name, dt) =>
        saveLocalData2FrontEnd(page.file.path, "page", name, dt),
      saveData: (name, dt) =>
        saveLocalData2FrontEnd(page.file.path, "page", name, dt),
      saveGlobalData: (name, dt, ns = "user") =>
        saveGlobalData4JS(ns, name, dt),
      util: {
        niceDate: niceDate,
        dateFormat: (dt, fmt, opts) => dateFormat(dt, fmt, opts),
        makeTable: (d) => tableFilter(d),
        debugObj: (o) => dlog.info(JSON.stringify(o, null, 2)),
        debug: function() {
          dlog.info.apply(this, arguments);
        },
        groupBy: (d, keyPath) => {
          // console.log(d);
          var arr = d;
          if (d[LISTER_TAG]) {
            arr = d.unwrap();
            // remove later
            arr.unwrap = () => arr;
          }
          const res = arr.reduce((a, e) => {
            const groupKey = retrieveByStr(keyPath, e);
            (a[groupKey] ??= []).push(e);
            return a;
          }, {});

          return Object.values(res);
        },
        // roolup: safeContext.util.groupBy,
        unique: (d, key) => {
          // Support dotted paths the same way groupBy does, so
          // util.unique(pages, "meta.year") works.
          const set = new Set();
          for (const e of d) {
            const value = retrieveByStr(key, e);
            if (value !== null && value !== undefined) set.add(value);
          }
          return [...set];
        },
        paginate: (edges, center) => {
          if (!page.page_count || page.page_count < 2) return [];
          let sequence = makePaginationSeq(
            page.page_number,
            page.page_count,
            edges || 1,
            center || 1,
            0,
          );
          return sequence.map((n) => {
            return {
              label: n === 0 ? "&hellip;" : n,
              type:
                n === 0
                  ? "ellipsis"
                  : n === page.page_number
                    ? "current"
                    : "link",
              link: n === 0 ? null : page.page_links[n - 1],
            };
          });
        },
      },
    }; // /safeContext
    return safeContext;
  }

  function renderList(list, writeFn, secondary) {
    //render exerpts and content
    let pass = secondary ? 2 : 1;

    list.forEach((page) => {
      let SC = makeSafeContext(page, pass);
      let hadError = false;

      if (!secondary && page.meta.excerpt) {
        if (!page.meta.html) {
          try {
            page.meta.excerpt = md2html(page.meta.excerpt, {
              file: page.file.path,
            });
          } catch (e) {
            hadError = true;
            log.warn(
              "Can not render markdown in excerpt:",
              page.file.path,
              errorText(e),
            );
            reportError(
              "MD_EXCERPT",
              `Markdown render failed for excerpt: ${errorText(e)}`,
              { file: page.file.path, error: e },
            );
          }
        }
        try {
          page.meta.excerpt = tpl.renderString(page.meta.excerpt, SC);
        } catch (e) {
          hadError = true;
          log.warn(
            "Can not render template tags in excerpt ",
            page.file.path,
            e.message,
            "\n" + page.meta.excerpt,
          );
          reportError(
            "TPL_EXCERPT",
            `Template error while rendering excerpt: ${errorText(e)}`,
            { file: page.file.path, error: e },
          );
        }
      }
      if (page.html && !page.content) {
        //
        log.warn("Orphaned html in:", page.file.path);
      }

      // all type of content: expand template tags
      if (page.content) {
        try {
          page.html = tpl.renderString(page.content, SC);
        } catch (e) {
          hadError = true;
          log.warn(
            "Template tags in content error",
            page.file.path,
            errorText(e),
          );
          reportError(
            "TPL_RENDER",
            `Template error while rendering page content: ${errorText(e)}`,
            { file: page.file.path, error: e },
          );
        }
      }
      // if markdown, render markdown then?
      if (!page.meta.html && page.content) {
        try {
          page.html = md2html(page.html, { file: page.file.path });
        } catch (e) {
          hadError = true;
          log.warn(
            "Can not render markdown in content:",
            page.file.path,
            errorText(e),
          );
          reportError("MD_RENDER", `Markdown render failed: ${errorText(e)}`, {
            file: page.file.path,
            error: e,
          });
        }
      }
      if (
        !secondary &&
        !hadError &&
        !hasErrorsFor(page.file.path) &&
        page.content &&
        page.content.trim() &&
        !String(page.html || "").trim()
      ) {
        log.warn("Page has content but rendered no HTML:", page.file.path);
        reportWarning(
          "PAGE_EMPTY",
          "Page had source content but rendered to empty HTML",
          { file: page.file.path },
        );
      }
      // html ready, try to fill excerpt
      // excerpt by deafult wrapped to <P>
      if (!page.meta.hasOwnProperty("excerpt")) {
        let fp = getFirstPara(page.html);
        if (fp) page.meta.excerpt = "<p>" + fp + "</p>"; // TEST:
      }
      //
    });

    //render full pages
    //
    list.forEach((page) => {
      const JSAPI = config.js_api
        ? `<script data-location="${page.file.path}" src="/_js/client.js" defer></script>`
        : "<!--JS API off--->";
      //
      let adultContext = Object.assign(makeSafeContext(page, pass), {
        // list: fullLister,
        // splitToPages: pass === 1 ? makeMP(page) : () => {},
        html: page.html,
        js_api: JSAPI,
        jsapi: JSAPI, // TODO: remove
      });
      let html = tpl.render("index.njk", adultContext);
      html = injectCSS(html, page.file.path);
      html = postprocess(html, page.file.path, fullLister);
      if (config.js_api) {
        html = injectPageData(page.file.path, html);
      }
      writeFn(page.file.path, html, page);
    });
  }
  //passes
  renderList(fullLister, writeFn, false);
  renderList(makeLister(virtuals), writeFn, true);
  if (config.search && config.js_api)
    indexAll(fullLister, config.keep_excerpts, config.search_lang || null);
}
