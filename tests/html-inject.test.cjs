const { test } = require("node:test");
const assert = require("node:assert/strict");

const { inject, injectHead } = require("../.test-build/source.cjs");

test("inject inserts the snippet before the last </body>", () => {
  const html = "<html><head></head><body><p>x</p></body></html>";

  assert.equal(
    inject(html, "<script></script>"),
    "<html><head></head><body><p>x</p><script></script></body></html>",
  );
});

test("inject ignores closing tags inside comments and raw text", () => {
  const html =
    "<html><head></head><body><!-- </body> --><script>var s = '</body>';</script></body></html>";

  assert.equal(
    inject(html, "X"),
    "<html><head></head><body><!-- </body> --><script>var s = '</body>';</script>X</body></html>",
  );
});

test("injectHead inserts the snippet before </head>", () => {
  const html =
    '<html><head><link rel="stylesheet" href="/theme.css"></head><body><p>x</p></body></html>';

  assert.equal(
    injectHead(html, '<link rel="stylesheet" href="/comp.css">'),
    '<html><head><link rel="stylesheet" href="/theme.css"><link rel="stylesheet" href="/comp.css"></head><body><p>x</p></body></html>',
  );
});

test("injectHead ignores </head> inside comments, attributes, and raw text", () => {
  const html =
    '<html><head><!-- </head> --><meta content="</head>"><script>var h = "</head>";</script></head><body></body></html>';

  assert.equal(
    injectHead(html, "X"),
    '<html><head><!-- </head> --><meta content="</head>"><script>var h = "</head>";</script>X</head><body></body></html>',
  );
});

test("injectHead ignores </head> inside a template element", () => {
  const html =
    "<html><head><template></head></template></head><body></body></html>";

  assert.equal(
    injectHead(html, "X"),
    "<html><head><template></head></template>X</head><body></body></html>",
  );
});

test("injectHead without a head falls back to the body position", () => {
  const html = "<html><body><p>x</p></body></html>";

  assert.equal(
    injectHead(html, "X"),
    "<html><body><p>x</p>X</body></html>",
  );
});

test("injectHead appends when the document has no closing tags", () => {
  assert.equal(injectHead("<p>x</p>", "X"), "<p>x</p>X");
});

test("injectHead leaves the document untouched for empty code", () => {
  const html = "<html><head></head></html>";

  assert.equal(injectHead(html, ""), html);
});
