---
title: Filter to_table
doc: to_table_flt_en
excerpt: |-
  The `to_table` filter is used to display tabular data as formatted tables,
  optionally with specified columns and headers.
---

Besides the [standard Nunjucks filters](https://mozilla.github.io/nunjucks/templating.html#builtin-filters), Mukha provides a filter
that renders a tabular dataset as a table. In the simplest
case it is used like this:

{% raw %}

```
{{ data.datasets.myTable | to_table }}
```

{% endraw %}

The filter accepts optional parameters — a list of columns to
display and a list of headers (headers are available since version 0.1.8b; see the example below). For example, you can output only some columns of [this table](/+name:movies_table_en)
to make it fit on the page:

{% raw %}

```
{{ data.datasets.examples.movies | to_table(["name_en","director_en"]) }}
```

{% endraw %}

The result looks like this:

<small>{{ data.datasets.examples.movies | to_table(["name_en","director_en"]) }}</small>

You can also "rename" columns:

{% raw %}

```
{{ data.datasets.examples.movies | to_table(["name_en","director_en"] , ["Title" , "Director"]) }}
```

{% endraw %}

<small>{{ data.datasets.examples.movies | to_table(["name_en","director_en"] , ["Title" , "Director"]) }}</small>
