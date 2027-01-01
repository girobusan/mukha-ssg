// Public test surface. Add an export here before testing a new source module.
// The test files load this bundle and never import src/ directly.

export {
  lowercaseKeys,
  writeObjByKeys,
  writeByString,
  retrieveByStr,
  isTable,
  compactTable,
  uncompactTable,
} from "../src/lib/util/data";

export {
  translit,
  addNumber,
  niceDate,
  fitToWidth,
  stripHTML,
  unPara,
  getFirstPara,
} from "../src/lib/util/text";

export { DEFAULT_PORT, parsePort } from "../src/lib/util/port";

export { inject, injectHead } from "../src/lib/util/html";

export { extractFM } from "../src/lib/fm_extractor";

export { makeLister, numSort, strSort } from "../src/lib/list";

export {
  initData,
  getGlobalData,
  resetDataState,
} from "../src/lib/data";

export {
  delCols,
  number,
  sort,
  unpivot,
  shorten,
  idfy,
  combine,
  slugify,
  aggregate,
  generateFromRows,
  generateFromCol,
  generateForEachKey,
} from "../src/lib/data_transform";

export { beginBuild, finishBuild } from "../src/lib/diagnostics";

export {
  isRootRelativePath,
  validateSiteConfigPaths,
  validateThemeName,
} from "../src/lib/config";
