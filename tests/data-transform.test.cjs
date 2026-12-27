const { test } = require("node:test");
const assert = require("node:assert/strict");

const {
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
} = require("../.test-build/source.cjs");

test("delCols removes selected columns and leaves the rest", () => {
  const table = [
    { a: 1, b: 2, c: 3 },
    { a: 4, c: 6 },
  ];

  const result = delCols(table, ["b", "missing"]);

  assert.equal(result, table);
  assert.deepEqual(table, [{ a: 1, c: 3 }, { a: 4, c: 6 }]);
});

test("number parses locale-formatted values and keeps invalid ones", () => {
  const english = [{ value: "5,000,000.05" }, { value: "x" }];
  const russian = [{ value: "5 000 000,05" }, { value: "x" }];

  number(english, ["value"], "en");
  number(russian, ["value"], "ru");

  assert.deepEqual(english, [{ value: 5000000.05 }, { value: "x" }]);
  assert.deepEqual(russian, [{ value: 5000000.05 }, { value: "x" }]);
});

test("sort uses numeric and string comparison depending on the flag", () => {
  const numeric = [{ n: "10" }, { n: "2" }];
  const strings = [{ n: "10" }, { n: "2" }];

  sort(numeric, "n", true, false);
  sort(strings, "n", false, true);

  assert.deepEqual(numeric, [{ n: "2" }, { n: "10" }]);
  assert.deepEqual(strings, [{ n: "2" }, { n: "10" }]);
});

test("unpivot expands selected columns into key-value rows", () => {
  const table = [
    { id: "a", x: 1, y: 2 },
    { id: "b", x: 3, y: 4 },
  ];

  assert.deepEqual(unpivot(table, ["x", "y"]), [
    { id: "a", key: "x", value: 1 },
    { id: "a", key: "y", value: 2 },
    { id: "b", key: "x", value: 3 },
    { id: "b", key: "y", value: 4 },
  ]);
  assert.deepEqual(unpivot([], ["x"]), []);
});

test("unpivot supports custom key and value headers", () => {
  const result = unpivot([{ id: "a", x: 1 }], ["x"], "field", "amount");

  assert.deepEqual(result, [{ id: "a", field: "x", amount: 1 }]);
});

test("shorten adds deterministic hashes in short and long forms", () => {
  const short = shorten([{ value: "hello" }], "value", "hash")[0];
  const again = shorten([{ value: "hello" }], "value", "hash")[0];
  const long = shorten([{ value: "hello" }], "value", "hash", null, true)[0];

  assert.match(short.hash, /^[A-Za-z0-9]{22}$/);
  assert.match(long.hash, /^[A-Za-z0-9]{43}$/);
  assert.equal(short.hash, again.hash);
});

test("combine hashes the concatenated values", () => {
  const first = combine([{ a: "a", b: "bc" }], ["a", "b"], "hash");
  const second = combine([{ a: "ab", b: "c" }], ["a", "b"], "hash");
  const different = combine([{ a: "ab", b: "d" }], ["a", "b"], "hash");

  assert.equal(first[0].hash, second[0].hash);
  assert.notEqual(first[0].hash, different[0].hash);
});

test("idfy assigns stable ids and supports sorted order", () => {
  const asIs = [{ v: "b" }, { v: "a" }, { v: "b" }];
  const sorted = [{ v: "b" }, { v: "a" }, { v: "b" }];
  const down = [{ v: "b" }, { v: "a" }, { v: "b" }];

  idfy(asIs, "v", "id");
  idfy(sorted, "v", "id", "sorted");
  idfy(down, "v", "id", "down");

  assert.deepEqual(asIs, [
    { v: "b", id: 1 },
    { v: "a", id: 2 },
    { v: "b", id: 1 },
  ]);
  assert.deepEqual(sorted, [
    { v: "b", id: 2 },
    { v: "a", id: 1 },
    { v: "b", id: 2 },
  ]);
  assert.deepEqual(down, [
    { v: "b", id: 2 },
    { v: "a", id: 1 },
    { v: "b", id: 2 },
  ]);
});

test("slugify transliterates values and suffixes collisions", () => {
  const table = [
    { name: "тест" },
    { name: "test" },
    { name: "мир" },
    { name: "тест" },
  ];

  slugify(table, "name", "slug");

  assert.deepEqual(table, [
    { name: "тест", slug: "test" },
    { name: "test", slug: "test1" },
    { name: "мир", slug: "mir" },
    { name: "тест", slug: "test" },
  ]);
});

test("aggregate adds a single total when no group column is given", () => {
  const rows = [{ v: 1 }, { v: 1 }, { v: 2 }];

  aggregate(rows, "count_u", null, "v", "distinct");

  assert.deepEqual(rows, [
    { v: 1, distinct: 2 },
    { v: 1, distinct: 2 },
    { v: 2, distinct: 2 },
  ]);
});

test("aggregate computes sum, average, median, count, and grouped values", () => {
  const sum = [{ v: "1" }, { v: "2" }, { v: "junk" }];
  const average = [{ g: "a", v: "1" }, { g: "a", v: "3" }, { g: "b", v: "2" }];
  const median = [{ g: "a", v: "1" }, { g: "a", v: "5" }, { g: "b", v: "2" }];
  const count = [{ v: 1 }, { v: 2 }];

  aggregate(sum, "sum", null, "v", "result");
  aggregate(average, "avg", "g", "v", "result");
  aggregate(median, "median", "g", "v", "result");
  aggregate(count, "count", null, "v", "result");

  assert.deepEqual(sum.map((row) => row.result), [3, 3, 3]);
  assert.deepEqual(
    average.map((row) => row.result),
    [2, 2, 2],
  );
  assert.deepEqual(
    median.map((row) => row.result),
    [3, 3, 2],
  );
  assert.deepEqual(count.map((row) => row.result), [2, 2]);
});

test("aggregate computes numeric min and max across all rows", () => {
  const mins = [{ v: "5" }, { v: "-2" }, { v: "junk" }, { v: "2" }];
  const maxs = [{ v: "5" }, { v: "-2" }, { v: "junk" }, { v: "2" }];

  aggregate(mins, "min", null, "v", "result");
  aggregate(maxs, "max", null, "v", "result");

  assert.deepEqual(
    mins.map((row) => row.result),
    [-2, -2, -2, -2],
  );
  assert.deepEqual(
    maxs.map((row) => row.result),
    [5, 5, 5, 5],
  );
});

test("aggregate computes grouped min and max and returns null without numbers", () => {
  const rows = [
    { g: "a", v: "5" },
    { g: "a", v: "-2" },
    { g: "a", v: "junk" },
    { g: "b", v: "junk" },
  ];
  const mins = rows.map((row) => ({ ...row }));
  const maxs = rows.map((row) => ({ ...row }));

  aggregate(mins, "min", "g", "v", "result");
  aggregate(maxs, "max", "g", "v", "result");

  assert.deepEqual(
    mins.map((row) => row.result),
    [-2, -2, -2, null],
  );
  assert.deepEqual(
    maxs.map((row) => row.result),
    [5, 5, 5, null],
  );
});

test("generateFromRows substitutes values into content, path, and metadata", () => {
  const row = { name: "One", slug: "one", excerpt: "test" };
  const pages = generateFromRows([row], {
    meta: { title: "[name]", excerpt: "test" },
    content: "Body [name]",
    path: "/posts/[slug]/",
  });

  assert.equal(pages.length, 1);
  assert.equal(pages[0].meta.title, "One");
  assert.equal(pages[0].content, "Body One");
  assert.equal(pages[0].permalink, "/posts/one/");
  assert.equal(pages[0].file.path, "/posts/one/");
  assert.equal(pages[0].source_data, row);
  assert.equal(pages[0].local_data, row);
});

test("generateFromCol groups source rows and uses the first row as metadata", () => {
  const rows = [
    { group: "a", name: "First" },
    { group: "b", name: "Other" },
    { group: "a", name: "Second" },
  ];
  const pages = generateFromCol(rows, "group", {
    meta: { title: "[name]", excerpt: "test" },
    content: "Body",
    path: "/[name]/",
  });

  assert.equal(pages.length, 2);
  assert.equal(pages[0].meta.title, "First");
  assert.deepEqual(pages[0].source_data, [rows[0], rows[2]]);
  assert.equal(pages[1].meta.title, "Other");
  assert.deepEqual(pages[1].source_data, [rows[1]]);
});

test("generateForEachKey exposes each object value as source data", () => {
  const pages = generateForEachKey(
    { a: { v: 1 }, b: { v: 2 } },
    {
      meta: { title: "[key]", excerpt: "test" },
      content: "Value [key]",
      path: "/[key]/",
    },
  );

  assert.equal(pages.length, 2);
  assert.deepEqual(pages[0].meta, { title: "a", excerpt: "test" });
  assert.equal(pages[0].content, "Value a");
  assert.equal(pages[0].permalink, "/a/");
  assert.deepEqual(pages[0].source_data, { v: 1 });
  assert.deepEqual(pages[1].source_data, { v: 2 });
});
