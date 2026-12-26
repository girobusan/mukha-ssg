---
title: Connecting data
tags: 
date: "2025.07.13 17:49"
id: 1aa26364e2b1efac67026e5fea5c0356
excerpt: |-
  Data is a full-fledged part of Mukha content. It can be used in templates,
  in text, and even [processed](/+doc:data_config_en).

---

Data is a full-fledged part of Mukha content. It can be used in templates,
in text, and even [processed](/+doc:data_config_en).

To add data to a site, put files in the `json`,
`yaml` (or `yml`), `csv`, `tsv` or `dsv` formats into the `data`
directory of the [site directory](/+doc:site_dir_en). Tabular files (`csv`, `tsv`, `dsv`) must be flat tables, with column names in the first row.

Subdirectories can be created inside the `data` directory.

During generation the data is available in the template variable `datasets`; a dataset name is the source file name without its extension.

For example, if we put a `my_table.csv` file into the `data` directory,
then in a template we can refer to it as `datasets.my_table`. If the file is in a subdirectory,
for example `example_data`, then its name will be `datasets.example_data.my_table`. Here is how to output data
as a table:

{% raw %}
```jinja
 {{ datasets.examples.movies | to_table }}
```
{% endraw %}


## Tabular data and other data

Not all data can be processed by [actions](/+doc:data_config_en). A table
is an **array of objects with the same set of keys**. Rows can be dictionaries
or arrays of equal length; for arrays the columns are indexes `0`, `1`, ...:

```csv
name,city
Alice,NYC
Bob,LA
```

Only such data is accepted by `sort`, `aggregate`, `slugify`, and the other
actions except `copy`. If the dataset is an object, an array of values or rows
with different sets of keys (for example, arrays of different lengths), the
action is skipped with a warning in the console, and the build continues. This
is deliberate: actions work with columns, and a column only makes sense when all
rows have the same fields or indexes. `copy` can duplicate such data too.

Data of other shapes is still available in templates and in client scripts —
just without processing. For details, see the
[Data Processing](/+doc:data_config_en) section.
