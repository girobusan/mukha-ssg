---
title: "Pages and pagination"
tags: 
date: "2025.09.1 9:32"
id: 7d267c5cd224679544feee60ef49c157
doc: pagination_en
---

Mukha can split any list into pages; as a rule, this feature is needed for
displaying a long list of pages.  

When splitting, additional pages are generated automatically. A service
function is provided for generating a _proper_ pagination widget.

## Splitting into pages

Use the template function `splitToPages(array, byNumber)`. The first argument is the list,
the second, optional one is how many elements should be on one page. If the second argument is not
set, the value of `list_length` from the [configuration file](/+doc:config_file_en) is used (20 by default).

After this function is called, the current page gets the fields `page_count`, `page_links`, `page_number`,
and `list_page`. The last one contains the part of the list to output on the current page. If the list fits
on one page, `page_count` is 1 and no new pages are created. Otherwise a "virtual" page is created for
each remaining part of the list. Putting it all together, splitting the list and rendering it looks like this:

{% raw %}
```jinja
<!-- template code -->
<!-- get all files in the subsection: -->
{% set my_list=list.getNearFiles("/docs/index.html") %}
<!-- split into pages -->
{{ splitToPages(my_list) }}
<!-- output the current page of the list -->
  <ul>
    {% for P in page.list_page %}
    <li>
     <strong><a href="{{ P.file.path }}">{{ P.meta.title }}</a></strong>
      <div><small>{{ P.meta.excerpt }}</small></div>
    </li>
    {% endfor %}
  </ul>
```
{% endraw %}

The list will be split into pages; a separate page will be generated for each part of the list,
but you still need to provide a pager, otherwise the user will have no way to browse the list.

## Pagination widget

Using the fields `page_count`, `page_links`, `page_number`, you can build your own
pagination widget of any kind. For "classic" pagination, the template engine has a service function `util.paginate(edges, center)`.

```@image
src: /pix/pagination.png
caption: "This is what the widget looks like"
```

If the current page is not split into several pages, `util.paginate()` returns an empty list.
By default `edges` and `center` are 1. The `edges` parameter determines how many page links
will be visible at the edges of the widget, and `center` — in the middle. The algorithm
will try to render a widget of the same length (number of buttons) on all pages. The function returns a list of objects
with the fields:

- `link` — link (may be null)
- `label` — page number or ellipsis (gap)
- `type` — button type: `ellipsis` for gaps, `current` for the current page, `link` for a regular link.

{% raw %}
```jinja
{% set paginator = util.paginate() %}
{% if paginator.length>1 %}
<div class="container pagination">
  {% for pagina in paginator %}
  <a href="{{ pagina.link }}">{{ pagina.label }}</a>
  {% endfor %}
</div>
{% endif %}

```
{% endraw %}
