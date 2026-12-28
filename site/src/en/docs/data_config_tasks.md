---
title: Data Processing
doc: data_config_en
---

Sometimes you may need not just to connect data to your site, but also process it. This is optional but possible.

----

The configuration file `data.config.yaml` (or `data.config.json`) defines how data will be processed before being connected to the site. Page generation from data is configured in the same file and is described on a [separate page](/+doc:data_render_en).

The file is written in `yaml` or `json` format. It consists of a list of data operations (array of objects). Data operations are performed sequentially; page generation is a separate action performed after them.

Each action has mandatory parameters `dataset` and `task`. Below is the general scheme, all examples here and below are in `yaml` format.

```yaml
- task: <action name>
  dataset: <dataset name>
  ... other parameters may vary depending on the action
```

## What counts as a table

Almost all actions work on tabular data **only**, and that is deliberate. The
exception is `copy`, which copies a dataset of any shape. The definition is:

> **A table is an array of objects with the same set of keys.**

A row is an object, but not necessarily a dictionary: an array is an object
too, and its keys are indexes. Equal-length arrays are therefore also a table;
their columns are named `0`, `1`, and so on.

Piece by piece:

| requirement | what it means | an example that fails |
|---|---|---|
| **an array** | the data is a list, not an object | `{ color: "red", size: 3 }` |
| **rows are objects** | rows cannot be plain values | `["a", "b"]` |
| **the same set of keys** | every row has the same fields or indexes | `[{a:1,b:2}, {a:3}]`, `[[1,2], [3]]` |

An array-of-arrays table looks like this:

```json
[
  ["Alice", "NYC"],
  ["Bob", "LA"]
]
```

The two columns here are `0` (name) and `1` (city). If the source already
produces rows in this form, there is no need to convert them to dictionaries.
Column indexes are written as numbers in action parameters: `col: 0`,
`input_col: 1`, `group_by: 0`; the string form `"0"` also works.

A table in a `csv` file (internally the same thing: an array of objects with the
fields `name` and `city`):

```csv
name,city
Alice,NYC
Bob,LA
```

Break any of the three rules and the dataset is not a table. Mukha prints a
warning and **skips the action**, and the build continues:

```
Dataset is not a table, task sort is skipped: my_dataset
```

Why so strict: actions operate on columns (`sort` by `col`, `aggregate` with
`group_by`, `del_cols` by column names). All of them need a "column" to be the
same field or index in every row. When the keys differ there is no way to tell
what to sort or where to put the result, so heterogeneous data is rejected
rather than processed on a best-effort basis.

**This is by design, not a limitation of the implementation.**

## Non-tabular data

It can be used on pages, inserted into templates and passed to client scripts —
just not processed by actions other than `copy`. A `json` object, for instance,
is convenient to read in a template by key:

{% raw %}
```jinja
{{ datasets.settings.color }}
{{ datasets.settings.size }}
```
{% endraw %}

If such an object has to become a table, do it by hand — or use the `type: key`
render action, which generates pages per object key without trying to tabulate
it.

## Data Actions

### copy

Creates a new dataset as a copy of the specified one. The source dataset stays
in place.

```yaml
- task: copy
  dataset: movies
  copy_to: movies_copy
```

- `dataset` — name of an existing dataset;
- `copy_to` — name of the new dataset. It must be free: if such a dataset
  already exists, the build fails.

Tabular data is copied at the row level: a new array and new rows are created,
so later actions on the copy do not change the source. Nested objects inside a
row remain shared — the copy is shallow. Data that is not a table (objects,
non-tabular arrays) is not cloned: both names point to the same value.

A nested name creates a namespace, but it cannot be created inside an existing
dataset:

```yaml
- task: copy
  dataset: movies
  copy_to: archive.movies
```

### dedup

Removes duplicate rows by the value in `col`: the first row for each value is
kept, and row order is preserved. Columns can be removed at the same time.

```yaml
- task: dedup
  dataset: movies
  col: director
  del_cols: [description]
```

Parameters:

- `col` — required column used to detect duplicates;
- `del_cols` — list of columns to remove after deduplication;
- `keep_cols` — list of columns to keep; all other columns are removed.

`del_cols` and `keep_cols` cannot be used together — the build fails. If
neither is set, all columns remain. An empty list prints a warning, columns are
not removed, and the build continues.

Uniqueness is compared through `Set`: primitives by strict equality, objects by
reference. Therefore `1` and `"1"` are different values. Column removal happens
after deduplication, so the `col` itself can be removed.

### calc

Creates or overwrites the `output_col` column by evaluating `formula` for each
row.

```yaml
- task: calc
  dataset: products
  output_col: total
  formula: $price * $qty
```

Parameters:

- `output_col` — column (name or index) that receives the result;
- `formula` — one expression over the fields of the current row.

Standalone column references use a mandatory `$` prefix: `$year` is the
`year` column. The prefix is part of the syntax, not the name: a column named
`$year` is written as `$$year`.

For explicit access to a column, including names that are not valid
identifiers and elements of array rows, use `row`: for example, `row.year`,
`row['unit price']`, or `row[0]`.

```yaml
formula: "row['unit price'] * row[0]"
```

Formulas allow numbers, strings, `true`, `false`, `null`, arithmetic,
comparisons, `&&`, `||`, `!`, the ternary operator, `Math` methods (for
example `Math.round()` and `Math.max()`), and string methods:

```yaml
formula: '($x / 3).toString().replace(".", ",")'
```

A formula must be a single expression. Arbitrary JavaScript, calls to
disallowed functions, and access to arbitrary properties are forbidden. A
formula or evaluation error stops the build and reports the task.

`row` and `Math` are reserved: `row` is only for field access, and `Math` is
only for method calls.

CSV values remain strings. Arithmetic operations convert them to numbers, while
`+` may concatenate strings, so for numeric columns it is useful to run the
`number` action first.

### slugify

Creates a new column based on the selected one, where each value from the selected column corresponds to a unique string consisting of Latin alphabet letters, numbers and underscores. This function is needed for creating pages - its result can always be used as part of a URL.

For example, if you have a table with actor names and you need to create a page for each of them, you can use slugify to add a column that will later be used as a filename when generating pages:
```yaml

- task: slugify
  dataset: tables.movies
  input_col: actor_name
  output_col: actor_page_name
```

Parameters:

- `input_col` - column based on which the new column will be created
- `output_col` - name of the new column

### idfy **(0.1.7)**

Creates a new column, or rewrites the given one, replacing unique values with
numeric identifiers (ids) starting from one. Numbering follows the order in
which the values first appear in the column.

```yaml
- task: idfy
  dataset: tables.movies
  input_col: actor_name
```

- `input_col` — column whose content the ids are generated from
- `output_col` — if given, the column the ids go into. If omitted, the source
  column is rewritten.
- `type` — optional ordering of the ids: `asis` (default, first appearance),
  `sorted` (ascending), `revsorted` (descending) or `down` (reverse first
  appearance)


### hash **(0.1.4)**

Creates a new column based on the selected one, containing the hash of the selected column’s content.
Useful when you need to use values that are too long in a URL. By default a
**21–22 character** hash is generated; with the `long` option it is
**about 43 characters**.

```yaml
- task: hash
  dataset: tables.movies
  long: true
  input_col: very_long_name
  output_col: name_hash
```

#### Parameters:

* `input_col` — the column from which the new column will be created
* `output_col` — the name of the new column
* `long` — use the longer hash



### combine **(0.1.4)**

Creates a new column based on several selected ones. The contents of the selected columns are concatenated and hashed.

This is necessary if you need to generate a more complex page structure. For example, for a list of movies,
you might want to create a subsection for each director, and within it, pages for all the actors who worked with them.
In this case, you need to combine the values of two columns and generate pages based on the contents of the new column —
it will contain all unique director/actor combinations.

The hash is the same as for `hash`: **21–22 characters** by default,
**about 43** with the `long` option.

```yaml
- task: combine
  dataset: tables.movies
  long: false
  input_cols:
    - actor_name
    - director_name
  output_col: director_actor
```

#### Parameters:

* `input_cols` — the list of columns from which the new column will be created
* `output_col` — the name of the new column
* `long` — use the longer hash

### sort

Sorts the dataset by the specified column.
Parameters:

- `col` - column to sort by
- `as_number` - boolean value - whether to interpret column content as a number. Locale is not taken into account here; convert the column first with the `number` task if the values use locale-specific separators.
- `desc` - boolean value, sort in descending order.

### del_cols

Deletes columns from the table. Useful when you want to save the table for JavaScript, to avoid saving and downloading unnecessary data.

- `cols` - list of column names to delete

```yaml

- task: del_cols
  dataset: examples.movies
  cols: ["minutes_long", "budget", "rating_metacritic"]
```

### number

Converts column contents to numbers. Needed when numbers in a `csv` are written
the human way, with group separators and a decimal comma: the same table, run
through `aggregate`, `sort` or `number`, has to see numbers rather than strings.

```yaml
- task: number
  dataset: examples.movies
  cols: ["budget"]
  locale: "ru"     # optional, "en" by default
```

Group and decimal separators are taken from the given locale, so `"1 234,5"`
with `locale: "ru"` becomes `1234.5`. A value that cannot be converted is left
untouched.

- `cols` — _list_ of columns to convert
- `locale` — locale the separators come from (`en` by default)

### aggregate

Warning: it's better to prepare data in advance using more suitable tools! The aggregate action allows simple aggregations - sum, count, median, minimum, and maximum. For example, this can be used to add to a table listing actors and movies they starred in, the number of movies each actor appeared in:

```yaml

- task: aggregate
  dataset: table.actors
  type: count_u
  col: movie_name
  group_by: actor_name # Optional parameter.
  output_col: filmed_in
```

#### Parameters:

- `type` - aggregation type: `count` (number of rows), `count_u` (number of unique values), `sum`, `average` (also `avg`), `median`, `min`, `max`
- `col` (or `input_col`) — column the aggregation is computed over
- `group_by` - optional, column by which values will be grouped
- `output_col` - name of the new column where results will be stored

Types `min` and `max` compare values as numbers. Non-numeric values are skipped;
if a group has no numbers, the result is `null`.

### unpivot

Converts a table from wide format to long: the selected columns are expanded
into two new columns — their names and their values — increasing the number of
rows.

#### Source table

| name    | department  | age | city    | salary |
| ------- | ----------- | --- | ------- | ------ |
| Alice   | Engineering | 25  | NYC     | 70000  |
| Bob     | Design      | 30  | LA      | 65000  |
| Charlie | Management  | 35  | Chicago | 80000  |

#### Code

```yaml
- task: unpivot
  cols: ['age', 'city', 'salary']
  key_col: "attribute"
  value_col: "value"
```

#### Result

| name    | department  | attribute | value  |
| ------- | ----------- | --------- | ------ |
| Alice   | Engineering | age       | 25     |
| Alice   | Engineering | city      | NYC    |
| Alice   | Engineering | salary    | 70000  |
| Bob     | Design      | age       | 30     |
| Bob     | Design      | city      | LA     |
| Bob     | Design      | salary    | 65000  |
| Charlie | Management  | age       | 35     |
| Charlie | Management  | city      | Chicago |
| Charlie | Management  | salary    | 80000  |

#### Parameters

- `cols` — list of columns to expand.
- `key_col` — header of the column that will hold the expanded column names.
- `value_col` — header of the column for their values.

## Page Generation

Page generation from data is described on a separate page:
[Generating pages from data](/+doc:data_render_en).
