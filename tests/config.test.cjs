const { test } = require("node:test");
const assert = require("node:assert/strict");

const {
  validateSiteConfigPaths,
  validateThemeName,
} = require("../.test-build/source.cjs");

test("site config accepts root-relative paths and omitted values", () => {
  assert.deepEqual(
    validateSiteConfigPaths({
      image: "/img/cover.png",
      tags_dir: "/tags",
      tags_page: "/tags/index.html",
      rss_uri: "/rss.xml",
      atom_uri: "/atom.xml",
      title: "Site",
    }),
    [],
  );
  assert.deepEqual(
    validateSiteConfigPaths({
      tags_dir: "",
      rss_uri: undefined,
      atom_uri: null,
    }),
    [],
  );
  assert.deepEqual(validateSiteConfigPaths(null), []);
});

test("site config rejects non-root-relative path values", () => {
  const errors = validateSiteConfigPaths({
    image: "img/cover.png",
    tags_dir: "tags",
    tags_page: "tags/index.html",
    rss_uri: "rss.xml",
    atom_uri: "atom.xml",
  });

  assert.equal(errors.length, 5);
  for (const key of [
    "image",
    "tags_dir",
    "tags_page",
    "rss_uri",
    "atom_uri",
  ]) {
    assert.match(errors.join("\n"), new RegExp(`"${key}"`));
  }
});

test("site config reports non-string path values", () => {
  const errors = validateSiteConfigPaths({ tags_dir: 42 });

  assert.equal(errors.length, 1);
  assert.match(errors[0], /tags_dir/);
});

test("theme name accepts a directory name under config/themes", () => {
  assert.deepEqual(validateThemeName("folio"), []);
  assert.deepEqual(validateThemeName("my-theme_2"), []);
});

test("theme name rejects empty values and path separators", () => {
  for (const name of ["", "   ", ".", "..", "../folio", "a/b", "a\\b", null, 42]) {
    assert.equal(validateThemeName(name).length, 1, JSON.stringify(name));
  }
});
