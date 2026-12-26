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
  dedup,
  calc,
  delCols,
  sort,
  unpivot,
} from "./data_transform";
import { saveGlobalData4JS } from "./js_api";
import { getLogger } from "./logging";
import { reportError, reportWarning } from "./diagnostics";
import { isRootRelativePath } from "./config";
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
var taskOrigins = new WeakMap();

// Drop all data state gathered during a generation run. datasets is replaced
// by initData(), but the task lists and NS would otherwise survive rebuilds.
export function resetDataState() {
  NS = {};
  datasets = {};
  transform_tasks = [];
  render_tasks = [];
  rendered = false;
  taskOrigins = new WeakMap();
}

function taskOrigin(task) {
  return task && typeof task === "object" ? taskOrigins.get(task) : undefined;
}

function taskFileOf(task) {
  const origin = taskOrigin(task);
  return origin ? origin.file : "data";
}

function describeTask(task) {
  const origin = taskOrigin(task);
  const name =
    (task && (task.task || task.T || task.type || task.title)) || "?";
  return origin ? `task #${origin.index} (${name})` : `task (${name})`;
}

function errorText(e) {
  return (e && e.message) || String(e);
}

function dataFileLabel(f) {
  let parent = f.parentPath;
  if (!parent && f.dir) parent = "data" + f.dir;
  parent = String(parent || "")
    .replace(/\\/g, "/")
    .replace(/^\/+|\/+$/g, "");
  return parent ? `${parent}/${f.name}` : String(f.name);
}

/**
 * Store a dataset back under its dotted name.
 * `writeObjByKeys` mutates the key array and mishandles a single flat key,
 * so split the name here and give it a plain array of segments.
 */
function writeDataset(name, value) {
  const segments = datasetSegments(name);
  if (segments.length === 0) return;
  if (segments.length === 1) {
    datasets[segments[0]] = value;
    return;
  }
  writeObjByKeys(datasets, segments, null, value);
}

function datasetSegments(name) {
  return String(name).split(".").filter((s) => s);
}

// Find a dataset without treating a missing value and an existing `undefined`
// as the same thing. Namespaces are ordinary objects, but a dataset may itself
// be an object, so only paths recorded in NS count as containers.
function datasetValue(name) {
  const segments = datasetSegments(name);
  let current = datasets;
  for (const segment of segments) {
    if (current === null || typeof current !== "object") {
      return { found: false };
    }
    const key = /^\d+$/.test(segment) ? Number(segment) : segment;
    if (!Object.prototype.hasOwnProperty.call(current, key)) {
      return { found: false };
    }
    current = current[key];
  }
  if (segments.length === 0) return { found: false };
  return { found: true, value: current };
}

function targetDatasetState(name) {
  const segments = datasetSegments(name);
  if (segments.length === 0) return { status: "invalid" };
  let current = datasets;
  let namespaces = NS;
  for (let i = 0; i < segments.length; i++) {
    const segment = segments[i];
    if (current === null || typeof current !== "object") {
      return {
        status: "blocked",
        occupied: segments.slice(0, i).join("."),
      };
    }
    if (!Object.prototype.hasOwnProperty.call(current, segment)) {
      return { status: "free" };
    }
    if (i === segments.length - 1) return { status: "exists" };
    if (
      !namespaces ||
      typeof namespaces !== "object" ||
      !Object.prototype.hasOwnProperty.call(namespaces, segment)
    ) {
      return {
        status: "blocked",
        occupied: segments.slice(0, i + 1).join("."),
      };
    }
    current = current[segment];
    namespaces = namespaces[segment];
  }
  return { status: "free" };
}

function markDatasetNamespace(name) {
  const segments = datasetSegments(name);
  if (segments.length < 2) return;
  segments.pop();
  writeObjByKeys(NS, segments, "", {});
}

function taskLocation(task) {
  const origin = taskOrigin(task);
  return origin ? `${origin.file}, ${describeTask(task)}` : describeTask(task);
}

function dataTaskError(action, task, code, message) {
  const err = new Error(
    `Data ${action} failed: ${message} (${taskLocation(task)})`,
  );
  err.code = code;
  return err;
}

function warnEmptyDedupColumns(task, param) {
  log.warn(
    `Data dedup: empty "${param}" in ${taskLocation(task)}; columns were not removed`,
  );
  reportWarning(
    "DATA_DEDUP_EMPTY_COLS",
    `Empty "${param}"; columns were not removed`,
    { file: taskFileOf(task) },
  );
}

function parseDataConfig(conf, lang, fileLabel) {
  log.debug("Data config file found:", lang);
  let confcontent;
  let parseFailed = false;
  if (lang === "json") {
    try {
      confcontent = JSON.parse(conf);
    } catch (e) {
      log.warn("Can not render data conf (json):", errorText(e));
      reportError(
        "DATA_CONFIG_PARSE",
        `Data config parse failed: ${errorText(e)}`,
        { file: fileLabel, error: e },
      );
      parseFailed = true;
    }
  }
  if (lang === "yaml") {
    try {
      confcontent = yaml.load(conf);
    } catch (e) {
      log.warn("Can not render data conf (yaml):", errorText(e));
      reportError(
        "DATA_CONFIG_PARSE",
        `Data config parse failed: ${errorText(e)}`,
        { file: fileLabel, error: e },
      );
      parseFailed = true;
    }
  }
  if (parseFailed) {
    transform_tasks = [];
    render_tasks = [];
    return;
  }
  // An empty file (or one holding only comments) parses to undefined/null.
  if (!Array.isArray(confcontent)) {
    const isEmpty = confcontent === undefined || confcontent === null;
    log.warn(
      isEmpty
        ? "Data config is empty or not a list, ignoring it."
        : "Data config is not a list, ignoring it.",
    );
    if (isEmpty) {
      reportWarning(
        "DATA_CONFIG_EMPTY",
        "Data config is empty or contains only comments; ignoring it",
        { file: fileLabel },
      );
    } else {
      reportError(
        "DATA_CONFIG_SHAPE",
        "Data config must be a list of tasks",
        { file: fileLabel },
      );
    }
    transform_tasks = [];
    render_tasks = [];
    return;
  }
  // expand shortcuts
  confcontent.forEach((task, index) => {
    if (task && typeof task === "object") {
      taskOrigins.set(task, { file: fileLabel, index: index + 1 });
    }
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
        const origin = taskOrigin(e);
        reportError(
          "DATA_NO_DATASET",
          `Dataset is not specified, nor inherited; skipping ${describeTask(
            e,
          )}`,
          { file: origin ? origin.file : fileLabel },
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
  render_tasks.forEach((task) => {
    if (task.path === undefined || task.path === null) return;
    if (!isRootRelativePath(task.path)) {
      const origin = taskOrigin(task);
      const where = origin
        ? `${origin.file}, ${describeTask(task)}`
        : describeTask(task);
      const err = new Error(
        `Invalid data config: render path must be a root-relative path starting with "/" (${where}): ${JSON.stringify(
          task.path,
        )}`,
      );
      err.code = "DATA_CONFIG_PATH";
      throw err;
    }
  });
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
        reportError(
          "DATA_NOT_TABLE",
          `Dataset "${ds_name}" is not a table; ${describeTask(
            tsk,
          )} was skipped`,
          { file: taskFileOf(tsk) },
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
            t.cols ?? t.columns,
            t.key_col ?? t.key_column,
            t.value_col ?? t.value_column,
          ));
        break;
      case "sort":
        tester() && (ds = sort(ds, t.col ?? t.column, t.as_number, t.desc));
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
          (ds = idfy(ds, t.input_col, t.output_col ?? t.input_col, t.type));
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
            t.input_col ?? t.col ?? t.column,
            t.output_col,
          ));
        break;
      case "del_cols":
        tester() && (ds = delCols(ds, t.cols ?? t.columns));
        break;
      case "number":
        tester() && (ds = number(ds, t.cols ?? t.columns, t.locale));
        break;
      case "dedup": {
        if (t.col === undefined || t.col === null) {
          throw dataTaskError("dedup", t, "DATA_DEDUP_COL", '"col" is required');
        }
        const hasDel = t.del_cols !== undefined && t.del_cols !== null;
        const hasKeep = t.keep_cols !== undefined && t.keep_cols !== null;
        if (hasDel && hasKeep) {
          throw dataTaskError(
            "dedup",
            t,
            "DATA_DEDUP_COLS",
            '"del_cols" and "keep_cols" cannot be used together',
          );
        }
        if (hasDel && !Array.isArray(t.del_cols)) {
          throw dataTaskError(
            "dedup",
            t,
            "DATA_DEDUP_COLS",
            '"del_cols" must be a list of columns',
          );
        }
        if (hasKeep && !Array.isArray(t.keep_cols)) {
          throw dataTaskError(
            "dedup",
            t,
            "DATA_DEDUP_COLS",
            '"keep_cols" must be a list of columns',
          );
        }
        let delColsList = hasDel ? t.del_cols : undefined;
        let keepColsList = hasKeep ? t.keep_cols : undefined;
        if (delColsList && delColsList.length === 0) {
          warnEmptyDedupColumns(t, "del_cols");
          delColsList = undefined;
        }
        if (keepColsList && keepColsList.length === 0) {
          warnEmptyDedupColumns(t, "keep_cols");
          keepColsList = undefined;
        }
        tester() && (ds = dedup(ds, t.col, delColsList, keepColsList));
        break;
      }
      case "calc": {
        const hasOutput =
          (typeof t.output_col === "string" && t.output_col !== "") ||
          (typeof t.output_col === "number" && Number.isFinite(t.output_col));
        if (!hasOutput) {
          throw dataTaskError(
            "calc",
            t,
            "DATA_CALC_OUTPUT",
            '"output_col" must be a column name or index',
          );
        }
        if (typeof t.formula !== "string" || t.formula.trim() === "") {
          throw dataTaskError(
            "calc",
            t,
            "DATA_CALC_FORMULA",
            '"formula" must be a non-empty string',
          );
        }
        if (tester()) {
          try {
            ds = calc(ds, t.output_col, t.formula);
          } catch (e) {
            throw dataTaskError(
              "calc",
              t,
              (e && e.code) || "DATA_CALC_FORMULA",
              errorText(e),
            );
          }
        }
        break;
      }
      case "pass2js":
      case "save2js":
        saveGlobalData4JS(null, t.dataset, ds);
        break;
      case "render":
        break;
      case "copy": {
        // Unlike the column transforms, copy also accepts non-tabular data,
        // so it must not go through the table-only tester above.
        if (typeof t.copy_to !== "string" || t.copy_to.trim() === "") {
          throw dataTaskError(
            "copy",
            t,
            "DATA_COPY_TARGET",
            '"copy_to" must be a non-empty dataset name',
          );
        }
        const source = datasetValue(t.dataset);
        if (!source.found) {
          throw dataTaskError(
            "copy",
            t,
            "DATA_COPY_SOURCE",
            `dataset "${t.dataset}" not found`,
          );
        }
        const target = targetDatasetState(t.copy_to);
        if (target.status === "invalid") {
          throw dataTaskError(
            "copy",
            t,
            "DATA_COPY_TARGET",
            '"copy_to" must be a non-empty dataset name',
          );
        }
        if (target.status === "exists") {
          throw dataTaskError(
            "copy",
            t,
            "DATA_COPY_EXISTS",
            `dataset "${t.copy_to}" already exists`,
          );
        }
        if (target.status === "blocked") {
          throw dataTaskError(
            "copy",
            t,
            "DATA_COPY_CONFLICT",
            `cannot create dataset "${t.copy_to}" under existing dataset "${target.occupied}"`,
          );
        }
        const value = isTable(source.value)
          ? source.value.map((row) =>
              Array.isArray(row) ? row.slice() : Object.assign({}, row),
            )
          : source.value;
        writeDataset(t.copy_to, value);
        markDatasetNamespace(t.copy_to);
        break;
      }
      default:
        log.warn("Unknown task:", t.task);
        reportError(
          "DATA_TASK_UNKNOWN",
          `Unknown data task: ${t.task || t.T}`,
          { file: taskFileOf(t) },
        );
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
      reportError(
        "DATA_RENDER_NO_DATA",
        `No data for render ${describeTask(t)} (dataset: ${t.dataset || t.D})`,
        { file: taskFileOf(t) },
      );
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
        let lstc = generateFromCol(ds, t.col ?? t.column, {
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
        reportError(
          "DATA_RENDER_INVALID",
          `Unknown render task type: ${t.type}`,
          { file: taskFileOf(t) },
        );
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
      parseDataConfig(
        f.getContent(),
        confm[1].toLowerCase(),
        dataFileLabel(f),
      );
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
          reportError(
            "DATA_PARSE",
            `JSON parse failed: ${errorText(e)}`,
            { file: dataFileLabel(f), error: e },
          );
        }
        break;
      case "yaml":
      case "yml":
        try {
          value = yaml.load(f.getContent());
        } catch (e) {
          log.warn("Error parsing", f.name, ":", e.message);
          reportError(
            "DATA_PARSE",
            `YAML parse failed: ${errorText(e)}`,
            { file: dataFileLabel(f), error: e },
          );
        }
        break;
      default: // all dsv
        let parsed = Papa.parse(f.getContent(), {
          header: true,
          skipEmptyLines: true, //important!
        });
        if (parsed.errors && parsed.errors.length > 0) {
          const messages = parsed.errors.map((e) => e.message).join(", ");
          log.warn("Errors while parsing", f.name, ":", messages);
          const rows = parsed.errors.map((e) => e.row).join(", ");
          log.warn("Check rows", rows);
          reportError(
            "DATA_CSV_PARSE",
            `CSV parse failed: ${messages} (rows: ${rows})`,
            { file: dataFileLabel(f) },
          );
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
        reportError(
          "DATA_RENDER_TWICE",
          "Data pages were rendered more than once",
          { file: "data" },
        );
        return [];
      }
      rendered = true;
      return runRenderTasks();
    },
  };
}
