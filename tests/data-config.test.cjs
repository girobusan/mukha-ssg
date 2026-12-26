const { test } = require("node:test");
const assert = require("node:assert/strict");

const {
  initData,
  getGlobalData,
  resetDataState,
  beginBuild,
  finishBuild,
} = require("../.test-build/source.cjs");

function makeFile(name, content, dir = "") {
  return {
    name,
    dir,
    getContent: () => content,
  };
}

function loadFiles(config, files) {
  resetDataState();
  return initData([makeFile("data.config.yaml", config), ...files], {});
}

function loadDataset(config, data) {
  const api = loadFiles(config, [
    makeFile("matrix.json", JSON.stringify(data)),
  ]);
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

test("copy clones a table so actions on the copy leave the source intact", () => {
  const original = [
    { name: "b", score: 2 },
    { name: "a", score: 1 },
  ];

  loadDataset(
    [
      "- task: copy",
      "  dataset: matrix",
      "  copy_to: matrix_copy",
      "- task: sort",
      "  dataset: matrix_copy",
      "  col: name",
      "- task: del_cols",
      "  dataset: matrix_copy",
      "  cols: [score]",
      "",
    ].join("\n"),
    original,
  );

  assert.deepEqual(getGlobalData("matrix"), original);
  assert.deepEqual(getGlobalData("matrix_copy"), [
    { name: "a" },
    { name: "b" },
  ]);
  assert.notStrictEqual(
    getGlobalData("matrix")[0],
    getGlobalData("matrix_copy")[0],
  );
});

test("copy keeps array-of-arrays rows as independent arrays", () => {
  const original = [
    ["b", "2"],
    ["a", "1"],
  ];

  loadDataset(
    [
      "- task: copy",
      "  dataset: matrix",
      "  copy_to: matrix_copy",
      "- task: number",
      "  dataset: matrix_copy",
      "  cols: [1]",
      "",
    ].join("\n"),
    original,
  );

  const copy = getGlobalData("matrix_copy");
  assert.deepEqual(getGlobalData("matrix"), original);
  assert.deepEqual(copy, [
    ["b", 2],
    ["a", 1],
  ]);
  assert.ok(Array.isArray(copy[0]));
  assert.notStrictEqual(copy[0], getGlobalData("matrix")[0]);
});

test("copy shares non-table datasets by reference", () => {
  for (const original of [{ color: "red" }, ["a", "b"]]) {
    loadDataset(
      [
        "- task: copy",
        "  dataset: matrix",
        "  copy_to: matrix_copy",
        "",
      ].join("\n"),
      original,
    );

    assert.strictEqual(
      getGlobalData("matrix_copy"),
      getGlobalData("matrix"),
    );
  }
});

test("copy refuses to overwrite an existing dataset", () => {
  resetDataState();
  assert.throws(
    () =>
      initData(
        [
          makeFile(
            "data.config.yaml",
            [
              "- task: copy",
              "  dataset: matrix",
              "  copy_to: matrix_copy",
              "",
            ].join("\n"),
          ),
          makeFile("matrix.json", JSON.stringify([{ name: "b" }])),
          makeFile(
            "matrix_copy.json",
            JSON.stringify([{ name: "already here" }]),
          ),
        ],
        {},
      ),
    /dataset "matrix_copy" already exists/,
  );

  assert.deepEqual(getGlobalData("matrix"), [{ name: "b" }]);
  assert.deepEqual(getGlobalData("matrix_copy"), [{ name: "already here" }]);
});

test("copy refuses to copy a dataset onto itself", () => {
  resetDataState();
  assert.throws(
    () =>
      initData(
        [
          makeFile(
            "data.config.yaml",
            [
              "- task: copy",
              "  dataset: matrix",
              "  copy_to: matrix",
              "",
            ].join("\n"),
          ),
          makeFile("matrix.json", JSON.stringify([{ name: "b" }])),
        ],
        {},
      ),
    /dataset "matrix" already exists/,
  );
});

test("copy fails when its source dataset is missing", () => {
  assert.throws(
    () =>
      loadDataset(
        [
          "- task: copy",
          "  dataset: missing",
          "  copy_to: missing_copy",
          "",
        ].join("\n"),
        [{ name: "b" }],
      ),
    /dataset "missing" not found/,
  );
});

test("copy refuses to create a nested dataset under an existing dataset", () => {
  assert.throws(
    () =>
      loadDataset(
        [
          "- task: copy",
          "  dataset: matrix",
          "  copy_to: matrix.archive",
          "",
        ].join("\n"),
        [{ name: "b" }],
      ),
    /under existing dataset "matrix"/,
  );
});

test("copy creates namespaces for nested target names", () => {
  loadFiles(
    [
      "- task: copy",
      "  dataset: examples.matrix",
      "  copy_to: archive.matrix",
      "- task: copy",
      "  dataset: other",
      "  copy_to: archive.other",
      "",
    ].join("\n"),
    [
      makeFile("matrix.json", JSON.stringify([{ name: "b" }]), "examples"),
      makeFile("other.json", JSON.stringify({ color: "red" })),
    ],
  );

  assert.deepEqual(getGlobalData("archive.matrix"), [{ name: "b" }]);
  assert.strictEqual(
    getGlobalData("archive.other"),
    getGlobalData("other"),
  );
  assert.notStrictEqual(
    getGlobalData("archive.matrix")[0],
    getGlobalData("examples.matrix")[0],
  );
});

test("copy requires a non-empty copy_to", () => {
  assert.throws(
    () =>
      loadDataset(
        [
          "- task: copy",
          "  dataset: matrix",
          "",
        ].join("\n"),
        [{ name: "b" }],
      ),
    /"copy_to" must be a non-empty dataset name/,
  );
});

test("dedup keeps the first row for each Set-equal column value", () => {
  const original = [
    { id: 1, group: "b" },
    { id: 2, group: "a" },
    { id: 3, group: "b" },
    { id: 4, group: "a" },
  ];

  loadDataset(
    [
      "- task: dedup",
      "  dataset: matrix",
      "  col: group",
      "",
    ].join("\n"),
    original,
  );

  assert.deepEqual(getGlobalData("matrix"), [original[0], original[1]]);
});

test("dedup compares values with Set equality", () => {
  const original = [
    { id: 1, key: 1 },
    { id: 2, key: "1" },
    { id: 3, key: 1 },
  ];

  loadDataset(
    [
      "- task: dedup",
      "  dataset: matrix",
      "  col: key",
      "",
    ].join("\n"),
    original,
  );

  assert.deepEqual(getGlobalData("matrix"), [original[0], original[1]]);
});

test("dedup removes del_cols after deduplicating", () => {
  const original = [
    { id: 1, group: "a", extra: "x" },
    { id: 2, group: "a", extra: "y" },
    { id: 3, group: "b", extra: "z" },
  ];

  loadDataset(
    [
      "- task: dedup",
      "  dataset: matrix",
      "  col: group",
      "  del_cols: [extra]",
      "",
    ].join("\n"),
    original,
  );

  assert.deepEqual(getGlobalData("matrix"), [
    { id: 1, group: "a" },
    { id: 3, group: "b" },
  ]);
});

test("dedup keeps only keep_cols after deduplicating", () => {
  const original = [
    { id: 1, group: "a", extra: "x" },
    { id: 2, group: "a", extra: "y" },
    { id: 3, group: "b", extra: "z" },
  ];

  loadDataset(
    [
      "- task: dedup",
      "  dataset: matrix",
      "  col: group",
      "  keep_cols: [id]",
      "",
    ].join("\n"),
    original,
  );

  assert.deepEqual(getGlobalData("matrix"), [{ id: 1 }, { id: 3 }]);
});

test("dedup supports numeric columns in array rows with keep_cols", () => {
  const original = [
    ["a", 1, "x"],
    ["a", 2, "y"],
    ["b", 3, "z"],
  ];

  loadDataset(
    [
      "- task: dedup",
      "  dataset: matrix",
      "  col: 0",
      "  keep_cols: [0, 2]",
      "",
    ].join("\n"),
    original,
  );

  const data = getGlobalData("matrix");
  assert.equal(data.length, 2);
  assert.ok(Array.isArray(data[0]));
  assert.equal(data[0][0], "a");
  assert.equal(data[0][1], undefined);
  assert.equal(data[0][2], "x");
  assert.equal(Object.hasOwn(data[0], "1"), false);
  assert.equal(data[1][0], "b");
});

test("dedup fails when both del_cols and keep_cols are set", () => {
  assert.throws(
    () =>
      loadDataset(
        [
          "- task: dedup",
          "  dataset: matrix",
          "  col: group",
          "  del_cols: [extra]",
          "  keep_cols: [id]",
          "",
        ].join("\n"),
        [{ id: 1, group: "a", extra: "x" }],
      ),
    /"del_cols" and "keep_cols" cannot be used together/,
  );
});

test("dedup warns and removes no columns when a column list is empty", () => {
  const original = [
    { id: 1, group: "a", extra: "x" },
    { id: 2, group: "a", extra: "y" },
    { id: 3, group: "b", extra: "z" },
  ];

  for (const param of ["del_cols", "keep_cols"]) {
    beginBuild();
    loadDataset(
      [
        "- task: dedup",
        "  dataset: matrix",
        "  col: group",
        `  ${param}: []`,
        "",
      ].join("\n"),
      original,
    );

    const result = finishBuild();
    assert.equal(result.warningCount, 1);
    assert.equal(result.warnings[0].code, "DATA_DEDUP_EMPTY_COLS");
    assert.match(result.warnings[0].message, /columns were not removed/);
    assert.deepEqual(getGlobalData("matrix"), [original[0], original[2]]);
  }
});

test("dedup requires col", () => {
  assert.throws(
    () =>
      loadDataset(
        [
          "- task: dedup",
          "  dataset: matrix",
          "",
        ].join("\n"),
        [{ id: 1, group: "a" }],
      ),
    /"col" is required/,
  );
});

test("calc computes a column from row fields", () => {
  loadDataset(
    [
      "- task: calc",
      "  dataset: matrix",
      "  output_col: total",
      "  formula: $price * $qty",
      "",
    ].join("\n"),
    [
      { price: "2", qty: "3" },
      { price: "4", qty: "5" },
    ],
  );

  assert.deepEqual(getGlobalData("matrix"), [
    { price: "2", qty: "3", total: 6 },
    { price: "4", qty: "5", total: 20 },
  ]);
});

test("calc supports Math.round and string methods", () => {
  loadDataset(
    [
      "- task: calc",
      "  dataset: matrix",
      "  output_col: localized",
      '  formula: \'($x / 2).toString().replace(".", ",")\'',
      "- task: calc",
      "  dataset: matrix",
      "  output_col: rounded",
      "  formula: Math.round($x / 2)",
      "",
    ].join("\n"),
    [{ x: 5 }],
  );

  assert.deepEqual(getGlobalData("matrix"), [
    { x: 5, localized: "2,5", rounded: 3 },
  ]);
});

test("calc supports row access, array rows, and numeric output columns", () => {
  loadDataset(
    [
      "- task: calc",
      "  dataset: matrix",
      "  output_col: 2",
      "  formula: row[1] * 2",
      "",
    ].join("\n"),
    [
      ["a", 2],
      ["b", 3],
    ],
  );

  assert.deepEqual(getGlobalData("matrix"), [
    ["a", 2, 4],
    ["b", 3, 6],
  ]);
});

test("calc supports non-identifier columns and overwrites output_col", () => {
  loadDataset(
    [
      "- task: calc",
      "  dataset: matrix",
      "  output_col: total",
      '  formula: "row[\'unit price\'] * $qty"',
      "- task: calc",
      "  dataset: matrix",
      "  output_col: qty",
      "  formula: $qty * 2",
      "",
    ].join("\n"),
    [{ "unit price": "2", qty: "3" }],
  );

  assert.deepEqual(getGlobalData("matrix"), [
    { "unit price": "2", qty: 6, total: 6 },
  ]);
});

test("calc supports comparisons and conditional expressions", () => {
  loadDataset(
    [
      "- task: calc",
      "  dataset: matrix",
      "  output_col: size",
      '  formula: \'$x >= 3 ? "big" : "small"\'',
      "",
    ].join("\n"),
    [{ x: 3 }, { x: 1 }],
  );

  assert.deepEqual(getGlobalData("matrix"), [
    { x: 3, size: "big" },
    { x: 1, size: "small" },
  ]);
});

test("calc requires output_col and formula", () => {
  assert.throws(
    () =>
      loadDataset(
        [
          "- task: calc",
          "  dataset: matrix",
          "  formula: $x",
          "",
        ].join("\n"),
        [{ x: 1 }],
      ),
    /"output_col" must be a column name or index/,
  );
  assert.throws(
    () =>
      loadDataset(
        [
          "- task: calc",
          "  dataset: matrix",
          "  output_col: y",
          "",
        ].join("\n"),
        [{ x: 1 }],
      ),
    /"formula" must be a non-empty string/,
  );
});

test("calc reports unknown columns and invalid syntax", () => {
  assert.throws(
    () =>
      loadDataset(
        [
          "- task: calc",
          "  dataset: matrix",
          "  output_col: y",
          "  formula: $missing * 2",
          "",
        ].join("\n"),
        [{ x: 1 }],
      ),
    /Unknown column: "missing"/,
  );
  assert.throws(
    () =>
      loadDataset(
        [
          "- task: calc",
          "  dataset: matrix",
          "  output_col: y",
          "  formula: $x *",
          "",
        ].join("\n"),
        [{ x: 1 }],
      ),
    /Invalid formula/,
  );
});

test("calc rejects access outside the allowed subset", () => {
  for (const formula of [
    "$x.constructor",
    "this.constructor",
    "Math.random()",
    "$x = 2",
    "row * 2",
    "Math * 2",
  ]) {
    assert.throws(
      () =>
        loadDataset(
          [
            "- task: calc",
            "  dataset: matrix",
            "  output_col: y",
            `  formula: '${formula}'`,
            "",
          ].join("\n"),
          [{ x: 1 }],
        ),
      /not allowed|Unsupported formula expression|Unsupported property access|Only method calls are allowed|can only be used/,
    );
  }
});

test("calc requires a $ prefix for standalone columns", () => {
  assert.throws(
    () =>
      loadDataset(
        [
          "- task: calc",
          "  dataset: matrix",
          "  output_col: y",
          "  formula: x * 2",
          "",
        ].join("\n"),
        [{ x: 1 }],
      ),
    /Column references must be prefixed with "\$": "\$x"/,
  );
});

test("calc uses strict $ prefix mapping for column names", () => {
  loadDataset(
    [
      "- task: calc",
      "  dataset: matrix",
      "  output_col: year_value",
      '  formula: "$year"',
      "- task: calc",
      "  dataset: matrix",
      "  output_col: dollar_value",
      '  formula: "$$year"',
      "- task: calc",
      "  dataset: matrix",
      "  output_col: row_value",
      '  formula: "$row"',
      "- task: calc",
      "  dataset: matrix",
      "  output_col: explicit_value",
      "  formula: row.row",
      "",
    ].join("\n"),
    [{ year: "2", $year: "10", row: "5" }],
  );

  assert.deepEqual(getGlobalData("matrix"), [
    {
      year: "2",
      $year: "10",
      row: "5",
      year_value: "2",
      dollar_value: "10",
      row_value: "5",
      explicit_value: "5",
    },
  ]);
});
