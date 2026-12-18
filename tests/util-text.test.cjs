const { test } = require("node:test");
const assert = require("node:assert/strict");

const {
  translit,
  addNumber,
  niceDate,
  fitToWidth,
  stripHTML,
  unPara,
  getFirstPara,
} = require("../.test-build/source.cjs");

test("translit converts Cyrillic text into a lowercase slug", () => {
  assert.equal(translit("Привет мир"), "privet_mir");
  assert.equal(translit("Hello, World!"), "hello_world");
  assert.equal(translit("!!!"), "");
});

test("translit avoids the reserved index name", () => {
  assert.equal(translit("Index"), "index_");
});

test("translit truncates by default and keeps long slugs when asked", () => {
  const text = "a".repeat(120);

  assert.equal(translit(text), "a".repeat(99));
  assert.equal(translit(text, false), text);
});

test("addNumber adds the number before the final extension", () => {
  assert.equal(addNumber("post.html", 2), "post_2.html");
  assert.equal(addNumber("archive.tar.gz", 3), "archive.tar_3.gz");
  assert.equal(addNumber("post", 2), "post");
});

test("niceDate formats a local date with zero-padded parts", () => {
  assert.equal(niceDate(new Date(2024, 0, 2, 3, 4)), "2024.01.02 03:04");
});

test("fitToWidth wraps words and preserves the existing separator", () => {
  assert.equal(fitToWidth("one two three", 10), "one two \nthree");
});

test("stripHTML removes markup, scripts, styles, and comments", () => {
  const html = [
    "<h1>Title</h1>",
    "<p>One <em>two</em></p>",
    "<!-- note -->",
    "<script>bad()</script>",
    "<style>.x { color: red; }</style>",
  ].join("\n");

  assert.equal(stripHTML(html), "Title\nOne two");
  assert.equal(stripHTML(""), "");
});

test("unPara removes only the outer paragraph tags", () => {
  assert.equal(unPara('<p class="lead">Hello</p>'), "Hello");
  assert.equal(unPara("Hello"), "Hello");
});

test("getFirstPara extracts the first paragraph and strips media", () => {
  assert.equal(
    getFirstPara("<p>First <em>paragraph</em>.</p><p>Second</p>"),
    "First <em>paragraph</em>.",
  );
  assert.equal(
    getFirstPara('<p>Hello <img src="cover.png"> world</p>'),
    "Hello  world",
  );
  assert.equal(getFirstPara("<div>No paragraph</div>"), "");
});
