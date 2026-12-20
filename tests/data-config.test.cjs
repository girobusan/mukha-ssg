const { test } = require("node:test");
const assert = require("node:assert/strict");

const {
  initData,
  getGlobalData,
  resetDataState,
} = require("../.test-build/source.cjs");

function makeFile(name, content) {
  return {
    name,
    dir: "",
    getContent: () => content,
  };
}

function loadDataset(config, data) {
  resetDataState();
  const api = initData(
    [
      makeFile("data.config.yaml", config),
      makeFile("matrix.json", JSON.stringify(data)),
    ],
    {},
  );
  return { api, data: getGlobalData("matrix") };
}

test("data actions accept array-of-arrays tables and numeric column 0", () => {
  const { data } = loadDataset(
    [
      "- task: sort",
      "  dataset: matrix",
      "  col: 0",
      "",
    ].join("\n"),
    [
      ["b", 2],
      ["a", 1],
    ],
  );

  assert.deepEqual(data, [
    ["a", 1],
    ["b", 2],
  ]);
});

test("aggregate groups array rows by numeric column 0", () => {
  const { data } = loadDataset(
    [
      "- task: aggregate",
      "  dataset: matrix",
      "  type: sum",
      "  group_by: 0",
      "  input_col: 1",
      "  output_col: total",
      "",
    ].join("\n"),
    [
      ["a", 1],
      ["a", 3],
      ["b", 10],
    ],
  );

  assert.deepEqual(
    data.map((row) => row.total),
    [4, 4, 10],
  );
});

test("render type col accepts numeric column 0", () => {
  const { api } = loadDataset(
    [
      "- task: render",
      "  type: col",
      "  dataset: matrix",
      "  col: 0",
      "  meta:",
      '    title: "[0]"',
      '  content: "Body"',
      '  path: "/people/[0]/"',
      "",
    ].join("\n"),
    [
      ["a", 1],
      ["a", 3],
      ["b", 10],
    ],
  );

  const pages = api.render();

  assert.deepEqual(
    pages.map((page) => page.permalink),
    ["/people/a/", "/people/b/"],
  );
  assert.deepEqual(
    pages.map((page) => page.meta.title),
    ["a", "b"],
  );
  assert.deepEqual(pages[0].source_data, [
    ["a", 1],
    ["a", 3],
  ]);
});

test("render path must be root-relative", () => {
  assert.throws(
    () =>
      loadDataset(
        [
          "- task: render",
          "  type: row",
          "  dataset: matrix",
          "  path: posts/[0].html",
          "",
        ].join("\n"),
        [["a"], ["b"]],
      ),
    /render path must be a root-relative path starting with "\/"/,
  );
});
