---
title: "The system module"
doc: components_system_en
excerpt: |-
  mukha-system: access to data and page context,
  and carrying state between build and browser.
---

At build time a component is an ordinary function with no access to the
browser. But it often needs what only the generator knows: page metadata, the
list of all pages, global data. The built-in module `mukha-system` provides
that.

It is also the only way to pass data from the build to the browser.

```javascript
const sys = require("mukha-system");
```

---

## One API, two environments

A component runs twice: during the build (in Node.js) and on hydration (in the
browser). `mukha-system` looks different in each.

The environment is distinguishable by a flag:

```javascript
if (sys.static_render) {
  // running during the site build
} else {
  // running in the browser
}
```

| field | at build time | in the browser |
|---|---|---|
| `static_render` | `true` | `false` |
| `module_state` | `"static"` | `"frontend"` |
| `context` | present | absent |
| `location` | page link | not set |
| `_cid` | component number on the page | component number on the page |
| `data.getGlobal` | Promise | Promise |
| `data.getGlobalSync` | function | absent |
| `data.saveLocal` | function | absent |
| `data.getLocal` | absent | function |

Always check the environment when code touches `context`, `saveLocal` or
`getLocal` — they simply do not exist in the other one.

---

## `context`: page data

Available at build time only. It holds the same values as the template
variables:

| field | what |
|---|---|
| `context.page` | the [page object](/+doc:page_obj_en), including `meta`, `permalink`, `file` |
| `context.lister` | the [Lister](/+doc:lister_en) of all site pages |
| `context.file` | same as `context.page` (an older name) |
| `context.config` | the site configuration (the same as the `config` template variable) |

A typical use is page metadata:

```javascript
const sys = require("mukha-system");

function PageTags() {
  const tags = sys.context.page.meta.tags || [];
  return html`<ul class="tags">
    ${tags.map(t => html`<li><a href=${t.permalink}>${t.meta.title}</a></li>`)}
  </ul>`;
}
```

Or site navigation:

```javascript
function Siblings() {
  const near = sys.context.lister.getNearFiles(sys.context.page.file.path);
  return html`<ul>
    ${near.unwrap().map(p => html`<li><a href=${p.file.path}>${p.meta.title}</a></li>`)}
  </ul>`;
}
```

> **Important:** `getNearFiles` and the other `context.lister` methods return a
> **Lister**, not an array. It has its own `.map()`, but that method expects
> pages as input and returns another Lister — awkward to iterate in JavaScript,
> and it throws on unsuitable values. Inside a component always call
> `.unwrap()` or `Array.from(...)`.

`context` is the most powerful tool because it exposes the whole site model,
not just the current page. But remember: **there is no `context` in the
browser**, so markup built from it must be fully complete at build time.

---

## `data`: global data

Global data are the files from the `data` directory of the site,
available on every page under the names from `datasets`.

### Reading

```javascript
const sys = require("mukha-system");

// at build time — synchronously
const rows = sys.data.getGlobalSync("examples.movies");

// in the browser — asynchronously
sys.data.getGlobal("examples.movies").then(rows => { /* ... */ });
```

`getGlobal` returns a Promise in both environments, but at build time it is
already resolved. `getGlobalSync` is available **only** at build time.

### The "two renders" pattern

The most common pattern: render the data at build time so the page is not empty
without JavaScript, then refresh it in the browser.

```javascript
const { html } = require("htm/preact");
const { useState } = require("preact/hooks");
const sys = require("mukha-system");

function DataReader() {
  const [data, setData] = useState(
    // 1. at build time: data is already here
    sys.static_render ? sys.data.getGlobalSync("letters") : null
  );

  // 2. in the browser: load asynchronously
  if (!sys.static_render && data === null) {
    sys.data.getGlobal("letters").then(setData);
  }

  if (!data) return html`<div>Loading...</div>`;

  return html`<ul>
    ${data.map(row => html`<li>${row.letter} — ${row.count}</li>`)}
  </ul>`;
}

module.exports = { DataReader };
```

The generated HTML already contains the list — search engines and browsers
without JavaScript see it.

---

## `saveLocal` and `getLocal`: your own data

Sometimes a component needs to hand data, not finished markup, to the browser —
so that client code can filter it, for example.

### Save at build time

```javascript
if (sys.static_render) {
  sys.data.saveLocal("myData", someArray);
}
```

The data go into the service block `<script type="application/json"
id="mukha_page_data">` at the end of the page.

### Read in the browser

```javascript
if (!sys.static_render) {
  const myData = sys.data.getLocal("myData");
  // an array, not a Promise
}
```

`getLocal` is **synchronous**; the data are already embedded in the page. It
reads them from `mukha_page_data` and returns the value directly (or `null` if
there are none).

### Namespaces

Each component's data live separately, in the namespace
`components.c<component number>`. The number matches `data-component-id` in the
markup, so `saveLocal` and `getLocal` from the same component always find each
other — nothing to configure.

If needed, the namespace can be given explicitly as the second argument:

```javascript
sys.data.getLocal("myData", "components.c3");
```

Use that only when a component reads another component's data on the same page.

### Mind the size

`saveLocal` embeds data directly into the HTML. Large tables noticeably
increase page weight. If there is a lot of data, store it once as global data
through the `save2js` data task — those are loaded from a separate file, on
demand.

---

## `location` and links

`sys.location` holds the link to the current page from the site root
(`/docs/page.html`). That is convenient at build time, but in the browser the
field is **not filled in** — for relative links use
[`Mukha.relPath`](/+doc:jsapi_en) or `Mukha.permalink`.

`sys.path.relative` is declared but **does not work** — it prints
`Not implemented` and returns `undefined`. Do not use it.

---

## Cheat sheet

| what you need | when it is available |
|---|---|
| page metadata | build time: `sys.context.page` |
| list of all pages | build time: `sys.context.lister` |
| global data | server: `getGlobalSync`; browser: `getGlobal` |
| own data on the page | server: `saveLocal`; browser: `getLocal` |
| tell the environments apart | always: `sys.static_render` |

## Known limitations

- `context` is available at build time only — there is none in the browser.
- `getGlobalSync` is unavailable in the browser.
- `sys.location` is not filled in in the browser.
- `sys.path.relative` is not implemented.
- Asynchronous code does not run at build time: rendering is synchronous, so
  use `getGlobalSync` rather than `await`.
