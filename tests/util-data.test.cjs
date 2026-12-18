const { test } = require("node:test");
const assert = require("node:assert/strict");

const {
  lowercaseKeys,
  writeObjByKeys,
  writeByString,
  retrieveByStr,
  isTable,
  compactTable,
  uncompactTable,
} = require("../.test-build/source.cjs");

test("lowercaseKeys lowercases top-level keys without mutating the input", () => {
  const input = { Title: "Hello", Nested: { KeepCase: true } };

  assert.deepEqual(lowercaseKeys(input), {
    title: "Hello",
    nested: { KeepCase: true },
  });
  assert.deepEqual(input, { Title: "Hello", Nested: { KeepCase: true } });
});

test("writeObjByKeys creates intermediate objects", () => {
  const target = {};

  const result = writeObjByKeys(target, ["user", "profile"], "age", 25);

  assert.equal(result, target);
  assert.deepEqual(target, { user: { profile: { age: 25 } } });
});

test("writeObjByKeys uses the last key when name is omitted", () => {
  const target = {};

  writeObjByKeys(target, ["user", "profile", "age"], null, 25);

  assert.deepEqual(target, { user: { profile: { age: 25 } } });
});

test("writeByString treats the string as the parent path", () => {
  const target = {};

  writeByString("age", 25, "user.profile", target);
  writeByString("title", "Hello", "posts/one", target, "/");

  assert.deepEqual(target, {
    user: { profile: { age: 25 } },
    posts: { one: { title: "Hello" } },
  });
});

test("retrieveByStr reads nested objects and array indexes", () => {
  const data = { users: [{ name: "Alice" }, { name: "Bob" }] };

  assert.equal(retrieveByStr("users.0.name", data), "Alice");
  assert.equal(retrieveByStr("users.1.name", data), "Bob");
  assert.equal(retrieveByStr("users.2.name", data), undefined);
  assert.equal(retrieveByStr("users/0/name", data, "/"), "Alice");
  assert.equal(retrieveByStr("missing.path", data), undefined);
});

test("isTable accepts arrays of objects with the same keys", () => {
  assert.equal(isTable([{ a: 1, b: 2 }, { a: 3, b: 4 }]), true);
  assert.equal(isTable([{ a: 1, b: 2 }, { a: 3 }]), false);
  assert.equal(isTable([{ a: 1 }, { b: 2 }]), false);
});

test("isTable accepts equal-length arrays as rows", () => {
  assert.equal(isTable([[1, 2], [3, 4]]), true);
  assert.equal(isTable([["a", 1], ["b", 2]]), true);
  assert.equal(isTable([[1, 2], [3]]), false);
});

test("isTable rejects empty arrays, non-arrays, and primitive rows", () => {
  assert.equal(isTable([]), false);
  assert.equal(isTable({ a: 1 }), false);
  assert.equal(isTable(["a", "b"]), false);
});

test("compactTable and uncompactTable round-trip an object table", () => {
  const table = [
    { name: "Alice", age: 30 },
    { name: "Bob", age: 40 },
  ];

  const compact = compactTable(table);

  assert.deepEqual(compact, {
    cols: ["name", "age"],
    rows: [
      ["Alice", 30],
      ["Bob", 40],
    ],
  });
  assert.deepEqual(uncompactTable(compact), table);
});

test("compactTable returns non-tables unchanged", () => {
  const value = [{ a: 1 }, { b: 2 }];

  assert.equal(compactTable(value), value);
});

test("compactTable exposes array rows as columns 0 and 1", () => {
  const table = [
    ["Alice", 30],
    ["Bob", 40],
  ];

  assert.deepEqual(compactTable(table), {
    cols: ["0", "1"],
    rows: [
      ["Alice", 30],
      ["Bob", 40],
    ],
  });
});
