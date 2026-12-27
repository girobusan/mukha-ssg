---
title: "Pipeline example: aggregated table"
doc: data_transform_example_en
---

This is a "live" example of the functions that will be introduced in version 0.3.2. We copy the table after every transformation so that each step is preserved in the data separately; in real life you do not have to do this.

---

Suppose we have a table like this, which records the number of flowering cacti presented by each member of the Cactus Society at the Society's exhibitions, by year. We need to put information on the site about the members of the society: how many flowering cacti each of them showed during their membership, and how many they showed on average per year.

{{ datasets.examples.kakti | to_table }}

The first thing to do is make a working copy to work with further. We write in `data.config.yaml`:

```
# make copy
- task: copy
  dataset: examples.kakti
  copy_to: examples.kakti_0
```

Let's count how many cacti each member of the Society presented over all the years. First we need a column that is unique for each person. Neither the "name" column nor the "surname" column works for this, because neither names nor surnames are unique among cactus growers — only their combinations are unique. So we have to use the `combine` function, which creates values unique for each pair from the given group of columns.

## Creating an identifier

```
# combine
- task: combine
  dataset: examples.kakti_0
  input_cols:
    - name1
    - name2
  output_col: person
```

The next step is optional; it is needed to make the table look more compact on the page (this one). The result of `combine` is an identifier about 22 characters long, and `idfy` replaces each unique value with a short numeric id. If you do not care how the intermediate result looks, you do not need to do this. Note: we just performed an operation on a dataset, so the `dataset` parameter can be omitted in the next command.

```
- task: idfy
  input_col: person
```

Result:

{{ datasets.examples.kakti_0 | to_table }}

Since this is a live example, let's make a copy for the next operation:

```
- task: copy
  dataset: examples.kakti_0
  copy_to: examples.kakti_1
```

## Aggregation

We need to sum all `qty` values for each member of the Society. This is done by the `aggregate` function.

```
- task: aggregate
  dataset: examples.kakti_1
  type: sum
  col: qty
  group_by: person
  output_col: person_total
```

To calculate the average productivity of a cactus grower, let's count the length of membership for each — as the number of years.

```
- task: aggregate
  dataset: examples.kakti_1
  type: count_u
  col: year
  group_by: person
  output_col: club_years
```

{{ data.datasets.examples.kakti_1 | to_table }}

## Reduction

We need to leave one row for each member of the Society in the table.

Let's make another copy of the table and remove everything unnecessary from it. For this we use the `dedup` function with the `keep_cols` parameter. This function leaves only one row for each value in the `person` column and removes extra columns. Columns are removed after deduplication, so we remove `person` too.

```
- task: copy
  dataset: examples.kakti_1
  copy_to: examples.kakti_2

- task: dedup
  dataset: examples.kakti_2
  col: person
  keep_cols: ["name1", "name2", "person_total", "club_years"]
```

{{ data.datasets.examples.kakti_2 | to_table }}

Now we have a compact table derived from the first one.

## Calculated field

Let's calculate the average number of cacti per year. Also in a separate copy.

```
- task: copy
  dataset: examples.kakti_2
  copy_to: examples.kakti_3

- task: calc
  dataset: examples.kakti_3
  output_col: average_year
  formula: $person_total/$club_years
```

Result:

{{ data.datasets.examples.kakti_3 | to_table }}
