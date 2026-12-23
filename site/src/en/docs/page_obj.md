---
title: Page object
tags: templates, objects
doc: page_obj_en
---

The page object represents a page on the site. The following fields are available in it:

### General

- `content` — raw page content in markdown
- `html` — after processing, text rendered into html (available only in templates).
- `meta` — page metadata (see below)
- `file` — a [file object](/+doc:file_obj_en). Important field — `file.path` contains the path to the page, generated from the file **on the site.**
- `permalink` — link to the page on the site, like the `file.path`, but for paginated content contains link to first page.
- `virtual` — true for virtual pages
- `index` — true if the page is an `index.md` file or any of its subpages
- `list` — field is defined if the main content of the page is a list. For tag pages, this field contains a list of pages marked with the tag.

### These — only for paginated pages:

- `page_count` — after pagination — the number of subpages
- `page_links` — list of links to subpages
- `page_number` — current subpage number, numbering starts from 1
- `list_page` — the part of the paginated list that should be displayed on the current subpage

### Only for pages generated from data:

- `source_data` — if the page was generated from data — the data of this page

## Metadata (page.meta)

Any additional fields can be specified in the metadata, not only the ones in
this list. The fields below are processed by Mukha itself:

- `title` — title, mandatory field
- `date` — page date. The recommended format is `YYYY.MM.DD HH:MM` (the time can
  be omitted; ISO 8601 also works). The string is parsed with `Date.parse`; if
  that fails, consecutive digits are read as year, month, day, hours, minutes,
  seconds. Other orders, such as `DD.MM.YYYY`, produce an incorrect date. In
  templates it is a `Date` object; if no date is specified, `1970-01-01` is used.
- `tags` — list of tags separated by commas, converted into a list of tag pages.
- `image` — page image. If the field is not set or is empty, the first root-relative
  path (`/…`) in the source text (Markdown or HTML) with one of the extensions
  `.jpg`, `.jpeg`, `.png`, `.gif`, `.webm`, or `.svg` is used. Relative paths and
  external URLs are not detected automatically.
- `excerpt` — excerpt. If the field is absent, the first HTML paragraph is placed
  into it automatically after the page is rendered; if the field is set (even to
  an empty string), its value is used.
- `draft` — if true, the file is skipped during processing **always**, regardless of the
  `-t` flag (the flag only affects future dates). Handy for unfinished pages.
- `keywords` — additional keywords for embedded search, optional

### Custom fields and theme fields

Any metadata field is available in templates as `page.meta.<name>` or
`meta.<name>`. Mukha does not process these fields: you can use them for your own
sorting, grouping, conditions and layout choices.

For example, the `basic` and `folio` themes shipped with the documentation site
use the following fields:

- `order` — order of child pages in a list; the themes sort it as a string;
- `menuitem` — order of primary menu items; sorted as a number;
- `hide_list` — if `true`, the list of subpages is not shown on an index page;
- `taglist` — if `true`, the `basic` theme shows the list of tags.

This is only an example: the fields are not reserved, and your own templates can
define and process any other metadata fields they need.

### Metadata for "smart" links

For a page to be reachable through `/+id:...` or `/+name:...`
(see [Links](/en/docs/links.html)), it needs an `id` or a `name` field:

```yaml
---
title: An example
id: 1001
---
```

The value is compared as a string, so a number works too — `id: 1001` and
`id: "1001"` behave the same. If the metadata holds a list or an object, the
page is not found by `/+` lookups.
