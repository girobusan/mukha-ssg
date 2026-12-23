const { test } = require("node:test");
const assert = require("node:assert/strict");

const { makeLister } = require("../.test-build/source.cjs");

function makePage(filePath, meta = {}, extra = {}) {
  return {
    file: { path: filePath },
    meta,
    index: filePath.endsWith("/index.html"),
    ...extra,
  };
}

function makeFixture() {
  return makeLister([
    makePage("/index.html", {
      title: "Home",
      order: 2,
      date: new Date(2024, 0, 2),
    }),
    makePage("/about.html", {
      title: "About",
      order: 1,
      num: 10,
      code: " x ",
      category: "info",
      date: new Date(2024, 0, 1),
    }),
    makePage("/blog/index.html", {
      title: "Blog",
      order: 3,
      date: new Date(2024, 0, 3),
    }),
    makePage("/blog/post.html", {
      title: "Post",
      order: 10,
      num: 1001,
      category: "news",
      date: new Date(2024, 0, 5),
    }),
    makePage("/blog/other.html", {
      title: "Other",
      order: 2,
      category: "news",
      date: new Date(2024, 0, 4),
    }),
    makePage("/blog/sub/index.html", { title: "Sub", order: 4 }),
    makePage("/blog/sub/page.html", {
      title: "Sub page",
      order: 5,
      category: "news",
    }),
    makePage("/blogging/index.html", { title: "Blogging", order: 6 }),
    makePage("/blogging/post.html", { title: "Blogging post", order: 7 }),
    makePage("/nested/deep/page.html", { title: "Deep", order: 8 }),
    makePage(
      "/tag/js.html",
      { title: "JS", tag: "js" },
      { virtual: true, tag: "js" },
    ),
    makePage(
      "/tag/rust.html",
      { title: "Rust", tag: "rust" },
      { virtual: true, tag: "rust" },
    ),
  ]);
}

const pagePaths = (lister) => lister.unwrap().map((page) => page.file.path);

test("lister exposes array-like operations without changing the source list", () => {
  const lister = makeFixture();
  const original = pagePaths(lister);

  assert.equal(lister.length, 12);
  assert.deepEqual(
    [...lister].map((page) => page.file.path),
    original,
  );

  const forEachPaths = [];
  lister.forEach((page) => forEachPaths.push(page.file.path));
  assert.deepEqual(forEachPaths, original);

  const unwrapped = lister.unwrap();
  unwrapped.pop();
  assert.equal(lister.length, 12);

  const mapped = lister.map((page) => ({
    ...page,
    meta: { ...page.meta, title: `Mapped ${page.meta.title}` },
  }));
  assert.equal(mapped.getByPath("/about.html").meta.title, "Mapped About");
});

test("lister replace, append, sort, and slice return the expected values", () => {
  const lister = makeFixture();
  const post = lister.getByPath("/blog/post.html");
  const about = lister.getByPath("/about.html");

  assert.deepEqual(pagePaths(lister.replace([post, about])), [
    "/blog/post.html",
    "/about.html",
  ]);
  assert.deepEqual(pagePaths(lister.append([about])).slice(-1), [
    "/about.html",
  ]);
  assert.equal(lister.length, 12);

  const sorted = lister.sort((a, b) =>
    a.meta.title.localeCompare(b.meta.title),
  );
  assert.equal(sorted.getByPath("/blog/post.html").meta.title, "Post");
  assert.equal(lister.unwrap()[0].meta.title, "Home");

  assert.deepEqual(
    lister.slice(1, 3).map((page) => page.file.path),
    ["/about.html", "/blog/index.html"],
  );
  assert.equal(Array.isArray(lister.slice(1, 3)), true);
});

test("getByPath returns pages and null for missing paths", () => {
  const lister = makeFixture();

  assert.equal(lister.getByPath("/blog/post.html").meta.title, "Post");
  assert.equal(lister.getByPath("/missing.html"), null);
});

test("metadata lookup normalizes strings and numbers", () => {
  const lister = makeFixture();

  assert.equal(lister.getByMeta("num", "1001").file.path, "/blog/post.html");
  assert.equal(lister.getByMeta("num", 1001).file.path, "/blog/post.html");
  assert.equal(lister.getByMeta("code", "x").file.path, "/about.html");
  assert.equal(lister.getByMeta("category", "news").file.path, "/blog/post.html");
  assert.equal(lister.getByMeta("category", "missing"), null);
});

test("getByMeta caches misses and hits", () => {
  let reads = 0;
  const meta = { title: "Post" };
  Object.defineProperty(meta, "missing", {
    get() {
      reads++;
      return undefined;
    },
  });
  Object.defineProperty(meta, "category", {
    get() {
      reads++;
      return "news";
    },
  });
  const lister = makeLister([makePage("/post.html", meta)]);

  assert.equal(lister.getByMeta("missing", "x"), null);
  const afterMiss = reads;
  assert.equal(lister.getByMeta("missing", "x"), null);
  assert.equal(reads, afterMiss);

  const post = lister.getByMeta("category", "news");
  assert.equal(post.file.path, "/post.html");
  const afterHit = reads;
  assert.equal(lister.getByMeta("category", "news"), post);
  assert.equal(reads, afterHit);
});

test("getAllByMeta caches misses and hits", () => {
  let reads = 0;
  const meta = { title: "Post" };
  Object.defineProperty(meta, "missing", {
    get() {
      reads++;
      return undefined;
    },
  });
  const lister = makeLister([
    makePage("/post.html", meta),
    makePage("/other.html", { title: "Other", category: "news" }),
  ]);

  assert.equal(lister.getAllByMeta("missing", "x"), null);
  const afterMiss = reads;
  assert.equal(lister.getAllByMeta("missing", "x"), null);
  assert.equal(reads, afterMiss);

  const found = lister.getAllByMeta("category", "news");
  assert.deepEqual(pagePaths(found), ["/other.html"]);
  assert.equal(lister.getAllByMeta("category", "news"), found);
});

test("metadata cache keys follow metaEquals normalization", () => {
  let reads = 0;
  const meta = {};
  Object.defineProperty(meta, "num", {
    get() {
      reads++;
      return 10;
    },
  });
  const lister = makeLister([makePage("/post.html", meta)]);

  const post = lister.getByMeta("num", 10);
  assert.equal(post.file.path, "/post.html");
  assert.equal(lister.getByMeta("num", "10"), post);
  assert.equal(reads, 1);

  assert.equal(lister.getByMeta("other", 5), null);
  assert.equal(lister.getByMeta("other", "5"), null);
  assert.equal(lister.getAllByMeta("other", 5), null);
  assert.equal(lister.getAllByMeta("other", "5"), null);
});

test("metadata lookups do not read Object.prototype keys", () => {
  const lister = makeFixture();

  assert.equal(lister.getByMeta("category", "constructor"), null);
  assert.equal(lister.getByMeta("category", "__proto__"), null);
  assert.equal(lister.getAllByMeta("category", "constructor"), null);
  assert.equal(lister.getAllByMeta("category", "__proto__"), null);
  assert.equal(lister.getByMeta("constructor", "x"), null);
  assert.equal(lister.getAllByMeta("__proto__", "x"), null);
});

test("excludeByMeta, getAllByMeta, and getAllWithMeta filter pages", () => {
  const lister = makeFixture();

  assert.deepEqual(
    pagePaths(lister.getAllByMeta("category", "news")),
    ["/blog/post.html", "/blog/other.html", "/blog/sub/page.html"],
  );
  assert.deepEqual(
    pagePaths(lister.excludeByMeta("category", "news")),
    [
      "/index.html",
      "/about.html",
      "/blog/index.html",
      "/blog/sub/index.html",
      "/blogging/index.html",
      "/blogging/post.html",
      "/nested/deep/page.html",
      "/tag/js.html",
      "/tag/rust.html",
    ],
  );
  assert.deepEqual(
    pagePaths(lister.getAllWithMeta("category")),
    [
      "/about.html",
      "/blog/post.html",
      "/blog/other.html",
      "/blog/sub/page.html",
    ],
  );
  assert.equal(lister.getAllWithMeta("missing").length, 0);
});

test("sortByMeta sorts strings, numbers, and dates", () => {
  const pages = [
    makePage("/a.html", {
      title: "Beta",
      order: 10,
      date: new Date(2024, 0, 2),
    }),
    makePage("/b.html", {
      title: "Alpha",
      order: 2,
      date: new Date(2024, 0, 3),
    }),
    makePage("/c.html", {
      title: "Gamma",
      order: 1,
      date: new Date(2024, 0, 1),
    }),
  ];
  const lister = makeLister(pages);

  assert.deepEqual(pagePaths(lister.sortByMeta("title", false)), [
    "/b.html",
    "/a.html",
    "/c.html",
  ]);
  assert.deepEqual(pagePaths(lister.sortByMeta("order", true, true)), [
    "/a.html",
    "/b.html",
    "/c.html",
  ]);
  assert.deepEqual(pagePaths(lister.sortByMeta("date", false, true)), [
    "/b.html",
    "/a.html",
    "/c.html",
  ]);
  assert.equal(lister.unwrap()[0].meta.title, "Beta");
});

test("tags returns tag pages sorted by title", () => {
  const lister = makeFixture();

  const tags = lister.tags();

  assert.equal(Array.isArray(tags), true);
  assert.deepEqual(
    tags.map((page) => page.meta.title),
    ["JS", "Rust"],
  );
});

test("getNearFiles returns non-index pages from the same directory", () => {
  const lister = makeFixture();
  const post = lister.getByPath("/blog/post.html");

  assert.deepEqual(pagePaths(lister.getNearFiles(post)), [
    "/blog/post.html",
    "/blog/other.html",
  ]);
  assert.deepEqual(pagePaths(lister.getNearFiles("/blog/sub/page.html")), [
    "/blog/sub/page.html",
  ]);
});

test("getNearDirs returns child index pages from the next directory level", () => {
  const lister = makeFixture();

  assert.deepEqual(pagePaths(lister.getNearDirs("/blog/post.html")), [
    "/blog/sub/index.html",
  ]);
  assert.deepEqual(pagePaths(lister.getNearDirs("/index.html")), [
    "/blog/index.html",
    "/blogging/index.html",
  ]);
});

test("getAllFiles returns non-index files below a path and at the root", () => {
  const lister = makeFixture();

  assert.deepEqual(pagePaths(lister.getAllFiles("/blog/index.html")), [
    "/blog/post.html",
    "/blog/other.html",
    "/blog/sub/page.html",
  ]);
  assert.deepEqual(pagePaths(lister.getAllFiles("/index.html")), [
    "/about.html",
    "/blog/post.html",
    "/blog/other.html",
    "/blog/sub/page.html",
    "/blogging/post.html",
    "/nested/deep/page.html",
  ]);
});

test("getAllFiles accepts a page object", () => {
  const lister = makeFixture();
  const blog = lister.getByPath("/blog/index.html");

  assert.deepEqual(pagePaths(lister.getAllFiles(blog)), [
    "/blog/post.html",
    "/blog/other.html",
    "/blog/sub/page.html",
  ]);
});

test("getAllDirs returns index pages below a path", () => {
  const lister = makeFixture();
  const blogIndex = lister.getByPath("/blog/index.html");

  assert.deepEqual(pagePaths(lister.getAllDirs("/blog/index.html")), [
    "/blog/sub/index.html",
  ]);
  assert.deepEqual(pagePaths(lister.getAllDirs(blogIndex)), [
    "/blog/sub/index.html",
  ]);
  assert.deepEqual(pagePaths(lister.getAllDirs("/index.html")), [
    "/blog/index.html",
    "/blog/sub/index.html",
    "/blogging/index.html",
  ]);
  assert.deepEqual(pagePaths(lister.getAllDirs("/blog/post.html")), [
    "/blog/index.html",
    "/blog/sub/index.html",
  ]);
});

test("getParent returns the nearest index page up the tree", () => {
  const lister = makeFixture();

  assert.equal(
    lister.getParent("/blog/sub/page.html").file.path,
    "/blog/sub/index.html",
  );
  assert.equal(
    lister.getParent("/nested/deep/page.html").file.path,
    "/index.html",
  );
  assert.equal(
    lister.getParent("/blog/index.html").file.path,
    "/index.html",
  );
  assert.equal(lister.getParent("/index.html"), null);
  assert.equal(lister.getParent("/missing.html"), null);
});

test("getParent terminates on relative page paths", () => {
  const lister = makeLister([
    makePage("/index.html", { title: "Home" }),
    makePage("tags/js.html", { title: "JS" }, { virtual: true, tag: "js" }),
  ]);

  assert.equal(lister.getParent("tags/js.html"), null);
});

test("getBreadcrumbs skips missing directories and supports skip", () => {
  const lister = makeFixture();

  assert.deepEqual(
    lister.getBreadcrumbs("/blog/post.html").map((page) => page.file.path),
    ["/index.html", "/blog/index.html"],
  );
  assert.deepEqual(
    lister
      .getBreadcrumbs("/nested/deep/page.html")
      .map((page) => page.file.path),
    ["/index.html"],
  );
  assert.deepEqual(
    lister
      .getBreadcrumbs("/blog/post.html", 1)
      .map((page) => page.file.path),
    ["/blog/index.html"],
  );
  assert.deepEqual(lister.getBreadcrumbs("/index.html"), []);
  assert.equal(lister.getBreadcrumbs("/missing.html"), null);
});
