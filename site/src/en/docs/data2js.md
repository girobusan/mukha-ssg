---
title: Saving data for client scripts
tags: 
date: "2025.07.27 15:19"
id: 3bdc2ee41c89ce343733367f6895abb5
excerpt: |-
  With the Java Script API, data can be passed to a client script. Global data
  is loaded asynchronously on demand; local data is embedded in the page. Tabular
  data is stored in a compact format.
---



Data added to the site or obtained as a result of data processing can be saved for use
in Java Script on the site. This is more convenient than storing it separately because:

- Tabular data is stored in a compact format.
- Global data is loaded only when needed, asynchronously.
- Local data requires no separate request: it is read synchronously from the page.

## Two types of data

From the API's point of view there are two types of data — _global_ and _local_.
They are saved differently.

Global data is generated from files in the `data` directory. It has an
unambiguous name, and this data is available when any page is generated.

Local data is created during generation. It is, as a rule, tied to a specific page
and has no dataset name; when saving it through `saveData`, you choose an arbitrary
name yourself.

## How this is done

### Passing global data

To pass global data to JS, use the `save2js` action in the
[data configuration file](/+doc:data_config_en).

```yaml
- task: save2js
  dataset: your.dataset.name
```

In a client script, call the `getData()` API function:

```javascript
window.Mukha.getData("your.dataset.name")
.then(d=>...your code... )
.catch(e=>console.error(e))
```
### Passing local data

Local data is passed with a template function, which can be called both in templates
and in content. In the example we save the `source_data` field, which holds the data
of pages generated from datasets.
Unlike global data, we need to set an arbitrary name under which the data is saved.

{% raw %}
```jinja
{{ saveData("myData" , page.source_data) }}
```
{% endraw %}

In a client script:

```javascript
const myData = window.Mukha.getLocalData("myData");
```
The `getLocalData()` function synchronously returns the data saved
for the current page, or `null`/`undefined` if there is none. Local data from
another page cannot be loaded.

## Embedded data size

Local data is embedded in the page HTML, so the page grows by the size of the
serialized data (plus the surrounding `<script>` element). If the embedded data
is larger than 64 KiB, the generator logs a warning (for example,
`Big inject: 100 KiB in ...`) but still completes the build. The data remains
in the page, and the page works as usual.

This is a recommendation, not a hard limit: larger data is still embedded, and
the page opens and works. For example, embedding a lot of data can be a
deliberate choice for a local site. For large datasets shared by many pages, use
global data via `save2js`: it is loaded separately instead of being embedded in
every page.
