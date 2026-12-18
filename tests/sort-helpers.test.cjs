const { test } = require("node:test");
const assert = require("node:assert/strict");

const { numSort, strSort } = require("../.test-build/source.cjs");

test("numSort orders numeric accessors ascending and treats junk as zero", () => {
  const rows = [{ n: "10" }, { n: "2" }, { n: "junk" }];

  const sorted = numSort(rows, (row) => row.n);

  assert.equal(sorted, rows);
  assert.deepEqual(
    sorted.map((row) => row.n),
    ["junk", "2", "10"],
  );
});

test("numSort supports descending order", () => {
  const rows = [{ n: 2 }, { n: 10 }, { n: 1 }];

  numSort(rows, (row) => row.n, true);

  assert.deepEqual(
    rows.map((row) => row.n),
    [10, 2, 1],
  );
});

test("strSort orders strings lexicographically in both directions", () => {
  const ascending = [{ n: "b" }, { n: "10" }, { n: "2" }];
  const descending = ascending.map((row) => ({ ...row }));

  strSort(ascending, (row) => row.n);
  strSort(descending, (row) => row.n, true);

  assert.deepEqual(
    ascending.map((row) => row.n),
    ["10", "2", "b"],
  );
  assert.deepEqual(
    descending.map((row) => row.n),
    ["b", "2", "10"],
  );
});
