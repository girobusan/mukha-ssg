---
title: Template variables
doc: template_vars_en
tags: templates
---

Every page is rendered with a set of variables passed into the template. This
is the complete list. Everything below is available in any theme template and
in page content.

## page

The current [page](/+doc:page_obj_en). The most used object: title, metadata,
path and lists all come from it.

{% raw %}
```jinja
<h1>{{ page.meta.title }}</h1>
<time>{{ page.meta.date }}</time>
{% if page.meta.excerpt %}<p>{{ page.meta.excerpt }}</p>{% endif %}
```
{% endraw %}

Fields: `meta`, `file`, `permalink`, `content`, `html`, `index`, `virtual`,
`list`, and for paginated pages `page_count`, `page_number`, `page_links`,
`list_page`. See the [page object](/+doc:page_obj_en) for details.

## meta

Shorthand for `page.meta`. Handy when metadata is used often:

{% raw %}
```jinja
<title>{{ meta.title }} — {{ config.title }}</title>
```
{% endraw %}

## config

The contents of the [site configuration file](/+doc:config_file_en)
`site/config/site.yaml`, as is. Used for the site title, motto, URL and feed
settings:

{% raw %}
```jinja
<title>{{ meta.title }} :: {{ config.title }}</title>
{% if config.motto %}<footer>{{ config.motto }}</footer>{% endif %}
```
{% endraw %}

## path

The site path of the current page, the same as `page.file.path`
(`/docs/intro.html`). Convenient for comparisons:

{% raw %}
```jinja
{% if path == "/index.html" %}…{% endif %}
{% if path.startsWith("/") %}…{% endif %}
```
{% endraw %}

## page vs file

Both variables point at the same page. **`page` is the correct name**; `file`
is kept for compatibility with older themes and may disappear. Use `page` in
new templates.

## list

An object holding **all** site pages plus search methods over them — see the
[lister object](/+doc:lister_en). Menus and lists are usually built through
it:

{% raw %}
```jinja
{# all files in a subsection #}
{% for item in list.getNearFiles(page.file.path) %}
  <a href="{{ item.file.path }}">{{ item.meta.title }}</a>
{% endfor %}

{# navigation over top-level sections #}
{% for item in list.getNearDirs("/index.html") %}
  <a href="{{ item.file.path }}">{{ item.meta.title }}</a>
{% endfor %}
```
{% endraw %}

## datasets

Global data from the [`data` directory](/en/docs/data_basic.html). A dataset
name is the file name without the extension; subdirectories become nested
objects:

{% raw %}
```jinja
{{ datasets.examples.movies | to_table }}
{{ datasets.my_table.length }}
```
{% endraw %}

## data

An object with a `datasets` field (the same as above) and generator service
methods. `datasets` alone is usually enough; `data.datasets` is an equivalent
spelling you may see in older examples.

## splitToPages(array, byNumber)

Splits a list into pages. The second parameter is how many items go on one
page; if omitted, `list_length` from the config is used. It creates virtual
pages and fills `page_count`, `page_number`, `page_links` and `list_page`.

{% raw %}
```jinja
{{ splitToPages(datasets.examples.movies, 10) }}

{% for item in page.list_page %}
  <a href="{{ item.file.path }}">{{ item.meta.title }}</a>
{% endfor %}
```
{% endraw %}

Call it **at most once per page** — see
[Pages and pagination](/+doc:pagination_en) for details.

## html

The rendered HTML of the current page: markdown is already converted and
template tags in the content have run. This is what a template outputs:

{% raw %}
```jinja
<article>{{ html }}</article>
```
{% endraw %}

## saveData(name, data)

Stores data so that a client script can read it through the
[Java Script API](/+doc:jsapi_en). Available on the current page only.

{% raw %}
```jinja
{{ saveData("chart", page.source_data) }}
```
{% endraw %}

It is read with `Mukha.getLocalData("chart")`. More in
[Saving data for client scripts](/en/docs/data2js.html).

## jsapi

The tag that connects the Java Script API. Placed in `<head>` when
`js_api: true` is set in the config:

{% raw %}
```jinja
<head>{{ jsapi }}</head>
```
{% endraw %}

With the API disabled, an HTML comment is substituted.

## util — service functions

### util.niceDate(date)

The date as `2025.03.07 15:42`:

{% raw %}
```jinja
{{ util.niceDate(page.meta.date) }}
```
{% endraw %}

### util.dateFormat(date, format, opts?)

Formats a date with [date-fns](https://date-fns.org/docs/format). The tokens
are **not** the same as `strftime`: year is `yyyy`, month `MM`, day `dd`,
hours `HH`, minutes `mm`.

{% raw %}
```jinja
{{ util.dateFormat(page.meta.date, "yyyy-MM-dd") }}
{{ util.dateFormat(page.meta.date, "d MMMM yyyy") }}
```
{% endraw %}

The third parameter is a `date-fns` options object (for example
`{ locale: … }`).

### util.makeTable(data)

Renders a table from a dataset. The same as the `to_table` filter, but called
as a function:

{% raw %}
```jinja
{{ util.makeTable(datasets.examples.movies) }}
```
{% endraw %}

### util.groupBy(array, keyPath)

Groups a set by a field value. The key may be nested (`"meta.year"`). Returns
an array of arrays:

{% raw %}
```jinja
{% for group in util.groupBy(list.getAllFiles("/blog/index.html"), "meta.year") %}
  <h2>{{ group[0].meta.year }}</h2>
  {% for item in group %}
    <a href="{{ item.file.path }}">{{ item.meta.title }}</a>
  {% endfor %}
{% endfor %}
```
{% endraw %}

A Lister passed in is unwrapped automatically.

### util.unique(array, key)

Returns the list of unique field values. As with `groupBy`, the key may be
nested (`"meta.year"`):

{% raw %}
```jinja
{% for year in util.unique(list.getAllFiles("/blog/index.html"), "meta.year") %}
  <span>{{ year }}</span>
{% endfor %}
```
{% endraw %}

### util.paginate(edges?, center?)

A pagination widget for the current page. Returns an **empty list** when the
page is not paginated. The parameters set how many links are shown at the
edges and around the current page.

Each result element:

| field | what |
|---|---|
| `link` | link (`null` for a gap) |
| `label` | page number or an ellipsis |
| `type` | `link`, `current` or `ellipsis` |

{% raw %}
```jinja
{% for p in util.paginate() %}
  <a href="{{ p.link }}">{{ p.label }}</a>
{% endfor %}
```
{% endraw %}

See [Pages and pagination](/+doc:pagination_en) for details.

### util.debug(...) and util.debugObj(object)

Write to the build log. `debugObj` prints an object as JSON, which helps when
you are unsure what a variable holds:

{% raw %}
```jinja
{{ util.debugObj(page.meta.title) }}
```
{% endraw %}

Nothing reaches the generated HTML; messages appear in the console only (use
`-l debug`).

## Filters

Besides the standard Nunjucks filters, Mukha has four of its own.

### to_table

Turns a dataset into an HTML table. Optional parameters are a list of columns
and a list of headers:

{% raw %}
```jinja
{{ datasets.examples.movies | to_table }}
{{ datasets.examples.movies | to_table(["name_en", "director_en"]) }}
{{ datasets.examples.movies | to_table(["name_en", "director_en"], ["Title", "Director"]) }}
```
{% endraw %}

More in [The to_table filter](/+doc:to_table_flt_en).

### shorten(length, end?)

Truncates text to a length without splitting words. Useful for excerpts in
cards and lists:

{% raw %}
```jinja
{{ item.meta.excerpt | shorten(120) }}
```
{% endraw %}

If the text was wrapped in `<p>…</p>`, the wrapper is preserved. The default
length is 64 characters and the default ending is `&hellip;`.

### un_para

Removes the outer `<p>…</p>` paragraph, keeping the content:

{% raw %}
```jinja
{{ item.meta.excerpt | un_para }}
```
{% endraw %}

### add_para

Wraps a string in `<p>…</p>`:

{% raw %}
```jinja
{{ item.meta.excerpt | add_para }}
```
{% endraw %}

## Which one to use

| task | use |
|---|---|
| title and metadata | `page.meta`, `meta` |
| current page path | `path`, `page.file.path` |
| menus and lists | `list` |
| a table from data | `to_table` or `util.makeTable` |
| a short excerpt | `shorten` |
| dates | `util.niceDate`, `util.dateFormat` |
| pagination | `splitToPages` + `util.paginate` |
| data for client-side JS | `saveData` |
| page content | `html` |
