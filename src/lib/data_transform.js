import { shortHash, longHash } from "./util/hashes";
import { translit } from "./util/text";
import { makePageLikeObj } from "./util/mukha";
import { numSort, strSort } from "./list";
import { getLogger } from "./logging";
import { compileFormula } from "./util/formula";
var log = getLogger("data-transform");

function median(numbers) {
  const sorted = Array.from(numbers).sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);

  if (sorted.length % 2 === 0) {
    return (sorted[middle - 1] + sorted[middle]) / 2;
  }

  return sorted[middle];
}
/** Escape a string so it can be used as a literal inside a RegExp. */
function escapeRx(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function groupBy(arr, key) {
  let vals = Array.from(new Set(arr.map((e) => e[key])));
  let groups = {};
  vals.forEach((v) => (groups[v] = arr.filter((r) => r[key] == v)));
  return groups;
}

function makeSubst(str, dict) {
  if (typeof str !== "string" || !str) {
    return str;
  }
  let rexps = Object.entries(dict).map(([k, v]) => {
    return [new RegExp(`\\[${k}]`, "gi"), v];
  });
  let r = str;

  rexps.forEach(([rx, rp]) => (r = r.replace(rx, rp)));
  return r;
}

function substValues(obj, substDict) {
  Object.keys(obj).forEach((k) => (obj[k] = makeSubst(obj[k], substDict)));
  return obj;
}

function idfyArray(arr, fn) {
  let theSet = new Set();
  let uniq = arr.filter((e) => {
    if (!theSet.has(e)) {
      theSet.add(e);
      return true;
    } else {
      return false;
    }
  });
  //
  if (typeof fn === "function") uniq = fn(uniq);
  //
  const ids = uniq.map((_, i) => i + 1); // start from 1
  //
  const pairs = ids.map((v, i) => [uniq[i], v]);
  const encode_dict = Object.fromEntries(pairs);

  return arr.map((e) => encode_dict[e]);
}

function slugifyArray(arr) {
  const col_values = Array.from(new Set(arr));
  const slugSet = new Set();
  const slugs = col_values.map((cv) => {
    let slug_base = translit(cv.toString()) || "empty_";
    let preslug = slug_base;
    let num = 1;
    while (slugSet.has(preslug)) {
      preslug = slug_base + num;
      num += 1;
    }
    slugSet.add(preslug);
    return preslug;
  });

  return col_values.reduce((a, e, i) => {
    a[e] = slugs[i];
    return a;
  }, {});
}

//
// EXPORTS
//
export function delCols(tbl, cols) {
  tbl.forEach((row) => {
    cols.forEach((col) => {
      if (row[col] !== undefined) {
        delete row[col];
      }
    });
  });
  return tbl;
}

export function dedup(tbl, col, del_cols, keep_cols) {
  const seen = new Set();
  const rows = tbl.filter((row) => {
    const value = row[col];
    if (seen.has(value)) return false;
    seen.add(value);
    return true;
  });
  if (Array.isArray(keep_cols) && keep_cols.length > 0) {
    const keep = new Set(keep_cols.map((name) => String(name)));
    const columns = rows.length > 0 ? Object.keys(rows[0]) : [];
    const toDelete = columns.filter((name) => !keep.has(name));
    return delCols(rows, toDelete);
  }
  if (Array.isArray(del_cols) && del_cols.length > 0) {
    return delCols(rows, del_cols);
  }
  return rows;
}

export function calc(tbl, output_col, formula) {
  const evaluate = compileFormula(formula, Object.keys(tbl[0]));
  for (let i = 0; i < tbl.length; i++) {
    try {
      tbl[i][output_col] = evaluate(tbl[i]);
    } catch (e) {
      const err = new Error(
        `Formula failed for row ${i + 1}: ${(e && e.message) || String(e)}`,
      );
      err.code = "FORMULA_RUNTIME";
      throw err;
    }
  }
  return tbl;
}

export function number(tbl, cols, loc) {
  let myloc = loc || "en";
  let locinfo = new Intl.NumberFormat(myloc).formatToParts(5000000.05);
  // Separators differ per locale; find them by part type, not by index.
  const partValue = (type) => {
    const found = locinfo.find((p) => p.type === type);
    return found ? found.value : null;
  };
  const groupSep = partValue("group");
  const decimalSep = partValue("decimal");
  //
  // Non-breaking and narrow spaces are what ru/fr use as group separators,
  // and they are easy to miss in a regex, so build the class explicitly.
  const SPACES = "\\s\\u00a0\\u202f\\u2009";
  let replaces = [];
  if (groupSep) {
    const groupRe = /^\s$/.test(groupSep) ? `[${SPACES}]` : escapeRx(groupSep);
    replaces.push([new RegExp(groupRe, "g"), ""]);
  }
  if (decimalSep) {
    replaces.push([new RegExp(escapeRx(decimalSep), "g"), "."]);
  }

  const toN = (s) => {
    let r = String(s).trim();
    replaces.forEach(([rx, to]) => (r = r.replace(rx, to)));
    const n = Number(r);
    return Number.isNaN(n) ? s : n;
  };

  tbl.forEach((row) => {
    cols.forEach((col) => {
      if (row[col] !== undefined) {
        row[col] = toN(row[col]);
      }
    });
  });
  return tbl;
}
export function sort(tbl, col, as_number, desc) {
  if (as_number) {
    return numSort(tbl, (r) => r[col], desc);
  }
  return strSort(tbl, (r) => r[col], desc);
}

/**
 * Unpivots specified columns, transforming them into key-value pairs.
 * This operation makes the table narrower and longer.
 *
 * @param {Array<Object>} tbl - Source array of objects
 * @param {Array<string>} columnsToUnpivot - Array of column names to unpivot
 * @param {string} [keyHeader='key'] - Name for the new column to store unpivoted column names
 * @param {string} [valueHeader='value'] - Name for the new column to store values
 * @returns {Array<Object>} Unpivoted table
 */
export function unpivot(
  tbl,
  columnsToUnpivot,
  keyHeader = "key",
  valueHeader = "value",
) {
  // Return empty array if no data
  if (!tbl.length) return [];

  // Identify fixed columns (those not being unpivoted)
  const allColumns = Object.keys(tbl[0]);
  const fixedColumns = allColumns.filter(
    (col) => !columnsToUnpivot.includes(col),
  );

  const result = [];

  // Process each row
  for (const row of tbl) {
    // For each column to unpivot, create a new row
    for (const column of columnsToUnpivot) {
      const newRow = {};

      // Copy fixed columns to new row
      for (const fixedCol of fixedColumns) {
        newRow[fixedCol] = row[fixedCol];
      }

      // Add key-value pair
      newRow[keyHeader] = column;
      newRow[valueHeader] = row[column];

      result.push(newRow);
    }
  }

  return result;
}

export function shorten(tbl, input_col, short_col_name, _, long) {
  let HF = long ? longHash : shortHash;
  tbl.forEach((row) => (row[short_col_name] = HF(row[input_col].toString())));
  return tbl;
}
// type = asis | sorted | revsorted | down
export function idfy(tbl, input_col, output_col, type = "asis") {
  let arrayFn;
  switch (String(type || "asis").trim().toLowerCase()) {
    case "down":
      arrayFn = (a) => a.reverse();
      break;
    case "sorted":
      arrayFn = (a) => a.sort();
      break;
    case "revsorted": //reverse sorted
      arrayFn = (a) => a.sort().reverse();
      break;
    default:
      arrayFn = (a) => a;
  }

  const ids = idfyArray(
    tbl.map((e) => e[input_col]),
    arrayFn,
  );
  tbl.forEach((row, i) => {
    row[output_col] = ids[i];
  });
  return tbl;
}

export function combine(tbl, input_cols, output_col, short, long) {
  let HF = long ? longHash : shortHash;

  tbl.forEach((row) => {
    let combined = input_cols.reduce((a, e) => (a += row[e].toString()), "");
    row[output_col] = HF(combined);
  });
  return tbl;
}
export function slugify(tbl, input_col, slug_col_name) {
  const col_values = Array.from(new Set(tbl.map((r) => r[input_col])));
  // console.log("Get values", col_values.length);
  if (col_values.length == 0) {
    log.warn("No values to slugify in", input_col);
    return tbl;
  }
  const slugs = [];
  col_values.forEach((cv) => {
    let slug_base = translit(cv) || "empty_";
    let preslug = slug_base;
    let num = 1;
    while (slugs.indexOf(preslug) != -1) {
      preslug = slug_base + num;
      num += 1;
    }
    slugs.push(preslug);
  });
  const slugdict = col_values.reduce((a, e, i) => {
    a[e] = slugs[i];
    return a;
  }, {});
  tbl.forEach((r) => (r[slug_col_name] = slugdict[r[input_col]]));
  return tbl;
}

export function aggregate(in_tbl, aggregateType, group_by, col, out_col) {
  function aggregateArray(aggType, tbl) {
    let val;
    switch (aggType) {
      case "count_u":
        val = new Set(tbl.map((r) => r[col])).size;
        break;
      case "sum":
        val = tbl
          .map((r) => r[col])
          .map((v) => +v)
          .filter((v) => !Number.isNaN(v))
          .reduce((a, e) => a + e, 0);
        break;
      case "avg":
      case "average":
        let nums = tbl
          .map((r) => r[col])
          .map((v) => +v)
          .filter((v) => !Number.isNaN(v));
        let summ = nums.reduce((a, e) => a + e, 0);
        val = nums.length > 0 ? summ / nums.length : null;

        break;
      case "median":
        let vals = tbl
          .map((r) => r[col])
          .map((v) => +v)
          .filter((v) => !Number.isNaN(v));
        val = vals.length > 0 ? median(vals) : 0;
        break;
      case "min":
      case "max": {
        const nums = tbl
          .map((r) => r[col])
          .map((v) => +v)
          .filter((v) => !Number.isNaN(v));
        val =
          nums.length > 0
            ? nums.reduce((a, e) =>
                aggType === "min" ? Math.min(a, e) : Math.max(a, e),
              )
            : null;
        break;
      }

      default:
        val = tbl.length; // count *
    }
    return val;
  }
  if (group_by === undefined || group_by === null || group_by === "") {
    let val = aggregateArray(aggregateType, in_tbl);
    in_tbl.forEach((r) => (r[out_col] = val));
    return in_tbl;
  }
  let val_dict = groupBy(in_tbl, group_by);
  for (const key in val_dict) {
    val_dict[key] = aggregateArray(aggregateType, val_dict[key]);
  }
  // console.log("valdict", val_dict);
  in_tbl.forEach((r) => {
    // console.log(r, r[group_by], val_dict[r[col]]);
    r[out_col] = val_dict[r[group_by]];
  });
  return in_tbl;
}

//
//    GENERATION
//
//
function prepPage({ meta, content, path, html }, repDict, data) {
  let page_meta = substValues(Object.assign({}, meta), repDict);
  if (html) page_meta.html = true;
  // auto excerpt is almost always bad here
  if (!meta.excerpt) meta.excerpt = "<!--no excerpt-->";
  let pageContent = content || html;

  const page = makePageLikeObj(
    page_meta,
    makeSubst(pageContent, repDict),
    makeSubst(path, repDict),
    null, // html ? makeSubst(html, repDict) : "",
    // html ? makeSubst(html, repDict) : "", // prehtml
  );
  page.source_data = data;
  // Backward compatibility: `local_data` is a deprecated alias for
  // `source_data` and will be removed in a future release.
  page.local_data = data;
  return page;
}

export function generateFromRows(tbl, { meta, content, path, html }) {
  let pages = [];
  tbl.forEach((r) => {
    pages.push(prepPage({ meta, content, path, html }, r, r));
  });
  return pages;
}

export function generateFromCol(tbl, col_name, { meta, content, path, html }) {
  let pages = [];
  let values = Array.from(new Set(tbl.map((r) => r[col_name])));
  values.forEach((v) => {
    let data = tbl.filter((r) => r[col_name] === v);
    pages.push(prepPage({ meta, content, path, html }, data[0], data));
  });
  return pages;
}

export function generateForEachKey(obj, { meta, content, path, html }) {
  let keys = Object.keys(obj);
  if (keys.length === 0) return;
  let pages = [];
  keys.forEach((k) => {
    pages.push(prepPage({ meta, content, path, html }, { key: k }, obj[k]));
  });
  return pages;
}
