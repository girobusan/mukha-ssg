---
title: "Components"
doc: components_intro_en
excerpt: |-
  Interactive Preact blocks that are rendered
  at build time and come alive in the browser.
---

Components are a way to put not just markup but a **live interactive block**
into a page: a counter, a filter, a gallery with switching. They are written in
[Preact](https://preactjs.com/) with the
[htm](https://github.com/developit/htm) template literal, not in Nunjucks.

They work in two stages:

1. **At build time** the component is called like an ordinary function and its
   result becomes an HTML string. That HTML ends up in the generated page, so
   the site stays static: search engines and browsers without JavaScript see
   finished markup.
2. **In the browser** a small client script finds such blocks, loads the
   required module and "brings the markup to life" — wiring event handlers and
   state. This process is called **hydration**.

With JavaScript disabled the page still looks correct — the blocks simply will
not react to input.

## Requirements

- **The Java Script API must be enabled.** The
  [configuration file](/+doc:config_file_en) needs `js_api: true`, and the
  template needs the {% raw %}`{{ jsapi }}`{% endraw %} tag. Without it components
  render but never come alive.
- **CommonJS only.** Component modules use `require()` and `module.exports`.
  The `import`/`export` syntax is not supported.
- Components are part of theming and development, so they require some
  JavaScript knowledge. Ordinary content does not need them.

## Where components live

The [site directory](/+doc:site_dir_en) has a `components` folder:

```
site
  |
  components
       |
       counter.js        ← module: exports components
       counter.css       ← asset: just copied to the site
       chart
            |
            chart.js     ← modules may be nested in subdirectories
            data.json
```

Files with the `.js`, `.mjs` and `.cjs` extensions are **modules**: components
are taken from them. Everything else is an **asset**: it is copied to the site
under `/_js/lib/components/` and is available to components through
`require()`. Subdirectories are supported at any depth.

## The simplest component

The file `site/components/hello.js`:

```javascript
const { html } = require("htm/preact");

function Hello({ name = "nobody" }) {
  return html`<p class="hello">Hello, ${name}!</p>`;
}

module.exports = { Hello };
```

Usage in page content or in a template:

{% raw %}
```jinja
{% component "Hello" , name="World" %}
```
{% endraw %}

The result in the generated HTML:

```html
<div class="Mukha_hydration_required Hello_root"
     data-component-name="Hello"
     data-component-id="1"
     data-do-rehydrate="true"
     data-props-encoded="%7B%22name%22%3A%22World%22%7D">
  <p class="hello">Hello, World!</p>
</div>
```

The wrapper contains ordinary HTML rendered at build time. The `data-*`
attributes tell the client how to find the block, which component it is and
with which parameters it should be brought to life.

## What next

- How to write components, include styles and images — [Writing a
  component](/+doc:components_writing_en).
- How to access data and page context from a component — [The system
  module](/+doc:components_system_en).

## Known limitations

- **A component error shows up on the page.** When a component is missing or
  throws while rendering, Mukha prints a warning to the console and the error
  text appears in place of the component. The rest of the page survives and
  the build does not stop. Still worth checking names after renames: an error
  message is not something a reader should see.
- **Component CSS is only injected into templates that end with
  `</body></html>`.** If your `index.njk` has no closing tags, the styles never
  reach the page.
- **Components require `js_api: true`.** Without it blocks stay static.
- In preview mode (`-w`) the internal component identifiers accumulate across
  rebuilds. This does not affect the rendered page, but the numbers in
  `data-component-id` keep growing.
