const Papa = require("papaparse");
const yaml = require("js-yaml");
import { retrieveByStr, writeObjByKeys, isTable } from "./util/data";
import {
  generateFromCol,
  generateFromRows,
  generateForEachKey,
  combine,
  shorten,
  slugify,
  idfy,
  aggregate,
  number,
  delCols,
  sort,
  unpivot,
} from "./data_transform";
import { saveGlobalData4JS } from "./js_api";
import { getLogger } from "./logging";
var log = getLogger("data");
//
// Data inclusion
//
const datatypeRx = /\.(csv|tsv|json|dsv|yaml|yml)$/i;
const configFile = /data\.config\.(json|yaml|yml)$/i;
var NS = {};
var datasets = {};
var transform_tasks = [];
var rendered = false;
var render_tasks = [];

// Drop all data state gathered during a generation run. datasets is replaced
// by initData(), but the task lists and NS would otherwise survive rebuilds.
export function resetDataState() {
  NS = {};
  datasets = {};
  transform_tasks = [];
  render_tasks = [];
  rendered = false;
}

/**
 * Store a dataset back under its dotted name.
 * `writeObjByKeys` mutates the key array and mishandles a single flat key,
 * so split the name here and give it a plain array of segments.
 */
function writeDataset(name, value) {
  const segments = String(name).split(".").filter((s) => s);
  if (segments.length === 0) return;
  if (segments.length === 1) {
    datasets[segments[0]] = value;
    return;
  }
  writeObjByKeys(datasets, segments, null, value);
}

function parseDataConfig(conf, lang) {
  log.debug("Data config file found:", lang);
  let confcontent;
  if (lang === "json") {
    try {
      confcontent = JSON.parse(conf);
    } catch (e) {
      log.warn("Can not render data conf (json):", e);
    }
  }
  if (lang === "yaml") {
    try {
      confcontent = yaml.load(conf);
    } catch (e) {
      log.warn("Can not render data conf (yaml):", e);
    }
  }
  // An empty file (or one holding only comments) parses to undefined/[].
  if (!Array.isArray(confcontent)) {
    log.warn("Data config is empty or not a list, ignoring it.");
    transform_tasks = [];
    render_tasks = [];
    return;
  }
  // expand shortcuts
  confcontent.forEach((task) => {
    // common
    if (task.T) task.task = task.T;
    if (task.D) task.dataset = task.D;
    if (task["/"]) task.title = task["/"];
    // render
    if (task.render) {
      task.task = "render";
      task.type = task.render;
    }
    if (task.R) {
      task.task = "render";
      task.type = task.R;
    }
    // aggregate
    if (task.A) {
      task.task = "aggregate";
      task.type = task.A;
    }
    if (task.aggregate) {
      task.task = "aggregate";
      task.type = task.aggregate;
    }
  });
  // fill in datasets. An entry with a dataset but no task (or an explicit
  // `task: set_ds`) is a directive: it changes the current dataset for the
  // entries below and is not a transform task itself.
  confcontent = confcontent.reduce(
    (a, e) => {
      const isSwitch = e.task === "set_ds" || (e.dataset && !e.task);
      if (e.dataset) {
        a.ds = e.dataset;
        if (!isSwitch) a.array.push(e);
        return a;
      }
      if (isSwitch) {
        // Explicit set_ds without a dataset keeps the current one.
        return a;
      }
      if (!a.ds) {
        log.error(
          "Dataset is not specified, nor inherited,  skipping:",
          e.title || e.task,
        );
        return a;
      }
      e.dataset = a.ds;
      a.array.push(e);
      return a;
    },

    { array: [], ds: null },
  ).array;
  // filled
  if (Array.isArray(confcontent)) {
    transform_tasks = confcontent;
  } else {
    log.warn("Data config is not an array, left empty.");
  }
  render_tasks = transform_tasks.filter((t) => t.task === "render");
}

function runTransformTasks() {
  var tested = {};
  const makeTester = (ds_name, ds_data, tsk) => {
    const isTbl =
      tested[ds_name] !== undefined ? tested[ds_name] : isTable(ds_data);
    if (tested[ds_name] === undefined) tested[ds_name] = isTbl;
    return () => {
      if (!isTbl) {
        log.warn(
          "Dataset is not a table, task",
          tsk.task,
          "is skipped:",
          ds_name,
        );
      }
      return isTbl;
    };
  };
  transform_tasks.forEach((t) => {
    let ds = retrieveByStr(t.dataset, datasets);
    let tester = makeTester(t.dataset, ds, t);

    switch (t.task || t.T) {
      case "unpivot":
        tester() &&
          (ds = unpivot(
            ds,
            t.cols || t.columns,
            t.key_col || t.key_column,
            t.value_col || t.value_column,
          ));
        break;
      case "sort":
        tester() && (ds = sort(ds, t.col || t.column, t.as_number, t.desc));
        break;
      case "combine":
        tester() &&
          (ds = combine(ds, t.input_cols, t.output_col, t.short, t.long));
        break;
      case "hash":
      case "shorten":
        tester() &&
          (ds = shorten(ds, t.input_col, t.output_col, t.short, t.long));
        break;
      case "idfy":
        tester() &&
          (ds = idfy(ds, t.input_col, t.output_col || t.input_col, t.type));
        break;
      case "slugify":
        tester() && (ds = slugify(ds, t.input_col, t.output_col));
        break;
      case "aggregate":
        tester() &&
          (ds = aggregate(
            ds,
            t.type,
            t.group_by,
            t.input_col || t.col || t.column,
            t.output_col,
          ));
        break;
      case "del_cols":
        tester() && (ds = delCols(ds, t.cols || t.columns));
        break;
      case "number":
        tester() && (ds = number(ds, t.cols || t.columns, t.locale));
        break;
      case "pass2js":
      case "save2js":
        saveGlobalData4JS(null, t.dataset, ds);
        break;
      case "render":
        break;
      default:
        log.warn("Unknown task:", t.task);
    }
    //
    // Most transforms mutate the array in place and hand it back, so `ds`
    // usually still points at the stored data. unpivot returns a new array,
    // and skipping this write-back would silently discard its result.
    if (ds !== undefined && ds !== retrieveByStr(t.dataset, datasets)) {
      writeDataset(t.dataset, ds);
    }
  });
}

function runRenderTasks() {
  let pages = [];
  if (render_tasks.length === 0) {
    log.debug("No data render tasks.");
    return [];
  }
  log.debug("Render tasks count:", render_tasks.length);
  render_tasks.forEach((t) => {
    // console.log(t);
    let ds = retrieveByStr(t.dataset || t.D, datasets);
    //
    if (!ds || Object.keys(ds).length === 0) {
      log.warn("Data: No data for render in", t.dataset);
      // console.log(datasets);
      return;
    }
    switch (t.type) {
      case "row":
        let lst = generateFromRows(ds, {
          meta: t.meta,
          content: t.content || t.markdown || "",
          path: t.path,
          html: t.html || "",
        });
        pages = pages.concat(lst);
        break;
      case "col":
      case "column":
        let lstc = generateFromCol(ds, t.col || t.column, {
          meta: t.meta,
          content: t.content || t.markdown || "",
          path: t.path,
          html: t.html || "",
        });
        pages = pages.concat(lstc);
        break;
      case "key":
        let lstk = generateForEachKey(ds, {
          meta: t.meta,
          content: t.content || t.markdown || "",
          path: t.path,
          html: t.html || "",
        });
        pages = pages.concat(lstk);
        break;
      default:
        log.warn("Unknown render task type:", t.type);
    }
  });
  return pages;
}

export function getGlobalData(name) {
  return retrieveByStr(name, datasets);
}

export function initData(fileList, initialData) {
  if (initialData) {
    datasets = initialData;
  }
  // datafiles is an Array of files
  // fileList is an Array of ↓
  //  { dir , name , getContent() }
  // return data `closure`
  fileList.forEach((f) => {
    let confm;
    if ((confm = f.name.match(configFile))) {
      parseDataConfig(f.getContent(), confm[1].toLowerCase());
      return;
    }
    const fext = f.name.match(datatypeRx);
    if (!fext) {
      return;
    }
    let ext = fext[1].toLowerCase();
    let dataset_name = f.name.replace(datatypeRx, "");
    let dataset_ns = f.dir ? f.dir.split(/[\\\/]/).filter((f) => f) : [];
    // console.log("ext", ext, "dataset", dataset_name, "ns", dataset_ns);
    //unpack data
    let value = {};
    switch (ext) {
      case "json":
        try {
          value = JSON.parse(f.getContent());
        } catch (e) {
          log.warn("Error parsing", f.name, ":", e.message);
        }
        break;
      case "yaml":
      case "yml":
        try {
          value = yaml.load(f.getContent());
        } catch (e) {
          log.warn("Error parsing", f.name, ":", e.message);
        }
        break;
      default: // all dsv
        let parsed = Papa.parse(f.getContent(), {
          header: true,
          skipEmptyLines: true, //important!
        });
        if (parsed.errors && parsed.errors.length > 0) {
          log.warn(
            "Errors while parsing",
            f.name,
            ":",
            parsed.errors.map((e) => e.message).join(", "),
          );
          log.warn("Check rows", parsed.errors.map((e) => e.row).join(", "));
        }
        value = parsed.data;
      // console.log(parsed.meta);
    }
    writeObjByKeys(datasets, dataset_ns, dataset_name, value);
    if (dataset_ns.length > 0) {
      writeObjByKeys(NS, dataset_ns, "", {});
    }
  });
  // console.log(datasets);
  // console.log(NS);
  runTransformTasks();
  return {
    datasets: datasets,
    find: (dataset, column, value) => dataset.filter((r) => r[column] == value),
    render: () => {
      if (rendered) {
        log.error("Data pages rendering must be done once!");
        return [];
      }
      rendered = true;
      return runRenderTasks();
    },
  };
}
