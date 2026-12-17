---
title: "Short syntax for the data configuration file"
tags:
date: "2025.09.21 10:45"
id: 940ef186e4f41a0c5bd9ed872fe2bce2
doc: data_conf_short_en
---

For convenience and brevity, some entries in the data configuration file can be shortened.

---



## Shortening common terms

The `task` and `dataset` keys can be shortened to `T` and `D` respectively.

```yaml

- task: slugify
  dataset: tables.movies
  input_col: name
  output_col: slug

# or:

- T: slugify
  D: tables.movies
  input_col: name
  output_col: slug

```

If several consecutive operations use the same dataset, the `dataset` key can be omitted entirely; the last mentioned dataset will be substituted during processing:

```yaml

- T: slugify
  D: tables.movies
  input_col: name
  output_col: slug

- T: idfy  # tables.movies will be used
  input_col: description

```

## Short form for render and aggregate

For `render` and `aggregate`, the two keys `task` and `type` can be replaced by a short form:

See [Generating pages from data](/+doc:data_render_en) for `render` details, and [Data Processing](/+doc:data_config_en) for `aggregate`.

```yaml

# instead of:

- task: render
  dataset: examples.movies
  type: row
  path: /examples/movies/[movie_slug].html
  meta:
    title: "[name]"

# you can write:

- render: row
  dataset: examples.movies
  path: /examples/movies/[movie_slug].html
  meta:
    title: "[name]"

# or even shorter:

- R: row
  D: examples.movies
  path: /examples/movies/[movie_slug].html
  meta:
    title: "[name]"

```
For aggregate:

```yaml
# instead of

- task: aggregate
  type: count_u
  dataset: table.actors
  col: movie_name
  output_col: filmed_in

# you can write

- aggregate: count_u
  dataset: table.actors
  col: movie_name
  output_col: filmed_in

# or

- A: count_u
  D: table.actors
  col: movie_name
  output_col: filmed_in

```

## Switching the "current" dataset

For readability, you can set the dataset for the following operations with a separate entry:

`- D: ...` is a directive, not a task: it does nothing by itself and changes the dataset only for the operations listed below it. It does not affect operations above.

```yaml

- D: table.actors

- A: count_u
  col: movie_name
  output_col: filmed_in

- T: idfy
  input_col: description



```
