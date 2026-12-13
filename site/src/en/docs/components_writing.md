---
title: "Writing a component"
doc: components_writing_en
excerpt: |-
  Modules, dependencies, assets, props
  and static components.
---

Everything you need to write components. For the general introduction see
[Components](/+doc:components_intro_en).

---

## The module

A component is a function exported from a module under a name. That export
name is the component name used in templates:

```javascript
// site/components/counter.js
const { html } = require("htm/preact");
const { useState } = require("preact/hooks");

function Counter({ start = 0 }) {
  const [count, setCount] = useState(start);
  return html`<div class="counter">
    <button onclick=${() => setCount(count - 1)}>−</button>
    <b>${count}</b>
    <button onclick=${() => setCount(count + 1)}>+</button>
  </div>`;
}

module.exports = { Counter };
```

{% raw %}
```jinja
{% component "Counter" , start=10 %}
```
{% endraw %}

A single module may export several functions — those are several different
components.

{% raw %}
```javascript
module.exports = { Counter, Digits, Button };
```
{% endraw %}

### A subset of CommonJS

Component modules are not full CommonJS modules, but a subset. `require()` and
`module.exports` are available; `console` is available too.

Not supported:

- `import` and `export` — they fail during dependency parsing:

  ```
  'import' and 'export' may appear only with 'sourceType: module'
  ```

  The build aborts at that point.
- `exports` as an alias of `module.exports`;
- `__filename`, `__dirname`, `module.filename` and `require.resolve`.

`require()` can be called at the top level or inside functions. However, the
dependency graph is built statically: Mukha looks for `require("...")` calls
with a string literal. `require(someVariable)` is not discovered and the module
may fail to load, so use literal paths.

---

## Dependencies

`require()` inside a component supports two kinds of paths.

### Your own files

Relative paths are resolved from the file that calls them. Only files inside
`components/` can be imported; `../` cannot escape that directory.

```javascript
const { html } = require("htm/preact");
const { Digits } = require("./digits.js");       // neighbouring module
const img = require("./pics/logo.png");           // asset
require("./counter.css");                         // styles
```

Subdirectories work at any depth: `require("../shared/button.js")`.

### Built-in modules

Available without installing:

| module | what it gives |
|---|---|
| `preact` | `h`, `render`, `hydrate` |
| `preact/hooks` | `useState`, `useEffect`, `useRef`, `useMemo` and the other hooks |
| `htm/preact` | `html` — the template literal bound to `h` |
| `mukha-system` | access to data and page context, see [the system module](/+doc:components_system_en) |
| `do-not-hydrate` | disables hydration for a module, see below |

Note that `preact` is an **object** (`typeof require("preact")` gives
`"object"`), while `preact/hooks` and `htm/preact` are modules with functions.

**An unresolvable `require()` breaks module loading.** Mukha prints:

```
Some components are not loaded:
can not satisfy requirements for mycomponent.js
Not found or circular deps: some-package
```

and the module is not loaded — the component does not render and the page
content disappears. External npm packages are not supported: only the built-in
modules and files inside `components/`.

---

## Assets

Anything inside `components/` without a `.js`, `.mjs` or `.cjs` extension is an
asset. Assets are copied to the site under `/_js/lib/components/`, keeping the
subdirectory structure.

`require()` of an asset returns **the site path**, not its content:

```javascript
const img = require("./pics/logo.png");
// img === "/_js/lib/components/pics/logo.png"

function Logo() {
  return html`<img src=${img} alt="logo" />`;
}
```

The path is root-relative, which is fine here: at build time Mukha rewrites
`src`, `href` and `poster` into relative paths — including inside components.
On a page below the first level you get
`../_js/lib/components/pics/logo.png`, and the image loads.

**The same path must not be used in JavaScript code**, for example to inject
into `style` or to pass to `fetch()`. There it stays absolute and breaks if the
site lives in a subdirectory. For markup links use it as is; for code use
[`Mukha.relPath`](/+doc:jsapi_en).

---

## Styles

There are two ways to include CSS.

### Required from a component

```javascript
require("./counter.css");
```

Mukha collects every CSS file required by the components **of that page** and
adds a `<link rel="stylesheet">` to the end of the document. Styles of one page
do not leak into another.

**Limitation:** injection happens before the `</body></html>` at the end of the
file. If your `index.njk` does not end with those tags, styles are not
included. Check the generated HTML when styling does not apply.

### Put the file into the theme

If the styles are needed site-wide, it is simpler to put them into
`config/themes/<theme>/assets/` and link them from the template, like ordinary
theme CSS. That way does not depend on components.

---

## Props

Props are passed in the tag as named arguments:

{% raw %}
```jinja
{% component "Card" , title="Heading", weight=3, tags=page.meta.tags %}
```
{% endraw %}

Note the **comma** between arguments. Value types are ordinary: strings,
numbers, arrays, page objects and listers.

```javascript
function Card({ title, weight = 1, tags = [] }) {
  return html`<div class="card" data-weight=${weight}>
    <h3>${title}</h3>
    <ul>${tags.map(t => html`<li>${t.meta.title}</li>`)}</ul>
  </div>`;
}
```

### How props reach the browser

- If the serialized props are shorter than 300 characters, they are encoded
  right into the `data-props-encoded` attribute.
- If longer, they are stored in the global data under a hash and the markup
  keeps only `data-props-id`. **This requires `js_api: true`**; otherwise the
  data file is never written and the props are lost on hydration.

The practical conclusion: large objects in props work but increase page weight.
If a component needs a whole table, pass the dataset name instead and load the
data through [the system module](/+doc:components_system_en).

### Syntax mistakes

These do **not** work:

{% raw %}
```jinja
{% component "Card" %}{% endcomponent %}      {# no such block #}
{% component "Card", {"title": "x"} %}        {# positional object is ignored #}
```
{% endraw %}

The first raises a Nunjucks error (`unknown block tag`), the second renders the
component **without props**, silently. Always use named arguments.

---

## Nested content: `componentWrap`

When a component has to wrap arbitrary content, the `componentWrap` tag is
used:

{% raw %}
```jinja
{% componentWrap "Box" %}
  <b>any HTML</b>
{% endcomponentWrap %}
```
{% endraw %}

The content arrives in the `body` prop as a **string containing HTML**:

```javascript
function Box({ body = "" }) {
  // body === "<b>any HTML</b>"
  return html`<div class="box">${body}</div>`;
}
```

The catch: used like that the string is **escaped**, and the page shows the
literal text `<b>any HTML</b>`. To insert markup, use
`dangerouslySetInnerHTML`:

{% raw %}
```javascript
function Box({ body = "" }) {
  return html`<div class="box" dangerouslySetInnerHTML=${{ __html: body }} />`;
}
```
{% endraw %}

This works both at build time and on hydration. Only wrap trusted content this
way — it is your own page content.

---

## Static components

Sometimes interactivity is not needed: a component merely produces markup (a
table from data, for example). Such a block does not need hydration, which
saves load time.

Two ways to disable it.

### For the whole module

```javascript
require("do-not-hydrate");
```

### For a single function

```javascript
function StaticTable({ rows }) {
  return html`<table>...</table>`;
}

StaticTable._static = true;

module.exports = { StaticTable };
```

In both cases the `Mukha_hydration_required` wrapper is **absent** from the
HTML — the component renders as ordinary HTML and the client script leaves it
alone.

---

## Names and conflicts

Components are looked up by export name, regardless of the module. So two
modules exporting the same function name conflict:

```
Globally duplicated name: Counter
This function can not be used as a component.
```

Despite that message the component keeps working — but which module wins
depends on load order. That is unreliable: rename one of the exports.

---

## Known limitations

- **No browser globals.** At build time `window`, `process`, `fetch`,
  `setTimeout` and the like are unavailable inside a component. `JSON`,
  `Promise` and `globalThis` are available. Asynchronous code does not run
  during build — rendering is synchronous.
- **An error in a component is shown in place.** A typo in the name or an
  exception inside the function put the error text where the component should
  be; the rest of the page still renders. An unresolvable `require()`, by
  contrast, prevents the module from loading at all.
- **Props longer than 300 characters require `js_api: true`**, otherwise they
  are lost on hydration.
- **A subset of CommonJS**, see above: no `__filename`/`__dirname`, ESM, or
  dynamic `require` with a variable argument.
