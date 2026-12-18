const { test } = require("node:test");
const assert = require("node:assert/strict");

const { extractFM } = require("../.test-build/source.cjs");

test("extractFM leaves markdown without frontmatter untouched", () => {
  const source = "# Heading\n\nBody";

  assert.deepEqual(extractFM(source), {
    meta: "",
    markdown: source,
  });
});

test("extractFM separates the YAML block from the markdown body", () => {
  const source = "---\ntitle: Test\ndraft: false\n---\n# Heading\n\nBody";

  assert.deepEqual(extractFM(source), {
    meta: "title: Test\ndraft: false\n",
    markdown: "# Heading\n\nBody",
  });
});

test("extractFM supports an empty frontmatter block", () => {
  assert.deepEqual(extractFM("---\n---\nbody"), {
    meta: "",
    markdown: "body",
  });
});

test("extractFM requires matching delimiter lengths", () => {
  const source = "---\ntitle: Test\n----\nbody";

  assert.deepEqual(extractFM(source), {
    meta: false,
    markdown: source,
  });
});

test("extractFM returns the original source when the block is not closed", () => {
  const source = "---\ntitle: Test\n\nbody";

  assert.deepEqual(extractFM(source), {
    meta: false,
    markdown: source,
  });
});
