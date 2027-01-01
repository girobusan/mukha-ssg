---
title: Themes and templates
doc: templating_en
---

The look of a Mukha site comes from themes. Available themes live in the
`config/themes` directory of the site. A theme has this structure:

```
📁<theme name = the theme folder name>
  |
  📁templates
  | (Nunjucks templates live here)
  |
  📁assets
    (everything in this directory is copied
    to the site under /_theme)
```

Mukha uses the `nunjucks` template engine — here is
[the syntax reference](https://mozilla.github.io/nunjucks/templating.html).
When a page is rendered, `index.njk` is loaded; it must exist in the
`templates` directory, and every other template is pulled in from there.
For example:

{% raw %}

```jinja
{% if page.permalink == "/index.html" %}
{% extends "cover.njk" %}              {# front page #}
{% elseif page.tag %}
{% extends "tag.njk" %}                {# tag page #}
{% else %}
{% extends "basic.njk" %}              {# regular page #}
{% endif %}
```

{% endraw %}

You can create subdirectories inside `templates`, but relative addressing
between templates is not supported. If you have a file
`includes/footer.njk`, other templates can only include it by its full path:

{% raw %}

```jinja
{{ include("includes/footer.njk") }}
```

{% endraw %}

## Variables and filters

A template receives a set of variables: `page`, `meta`, `config`, `path`,
`list`, `datasets`, `splitToPages`, `html`, `util` and more. The full list is
in [Template variables](/+doc:template_vars_en).

Besides the standard Nunjucks filters, four of our own are available:

| filter | what it does |
|---|---|
| `to_table` | builds a table from a dataset; optionally takes columns and headers |
| `shorten(len, end?)` | truncates text to a length without splitting words |
| `un_para` | strips the outer `<p>…</p>` |
| `add_para` | wraps a string in `<p>…</p>` |

{% raw %}

```jinja
{{ datasets.examples.movies | to_table(["name_en", "director_en"]) }}
{{ item.meta.excerpt | shorten(120) }}
```

{% endraw %}

## Where styles and data are injected

Mukha inserts the `<link>` for component styles at the end of `<head>`, so the
page is not painted before that CSS loads. If the template has no `</head>`,
the link is added to the end of the document instead.

The page data for the [Java Script API](/+doc:jsapi_en) is inserted before the
closing `</body>`. If there is no `</body>`, it uses the closing `</html>`, and
if that is missing too, it appends to the end of the document. So there is no
special requirement for the end of the template: a full HTML document and a page
with optional end tags omitted both work.
