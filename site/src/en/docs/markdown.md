---
title: Page Format
---

Pages are created in Markdown format with a metadata block (frontmatter) at the
start of the file. For example, you can look at the source code of almost any
page on this site.

The frontmatter block has lines of 3–5 dashes as its delimiters. The opening and
closing lines must contain the same number of dashes, and the block contains YAML
with the page metadata.

For Mukha to generate HTML from Markdown, the page title must be defined in the
metadata — the `title` field. If there is no frontmatter or no `title` in it, the
file is not converted to HTML and is copied to the output directory as is; a
warning is written to the log. The minimal source code looks something like this:

```markdown
---
title: "My Favorite Cat"
---

So, ....
```

You can specify other metadata as well:

```markdown
---
title: "My Favorite Cat"
date: "2025.12.22 13:50"
tags: "photos, cats, what else is the internet for"
keywords: "cat, winter"
---

So, ....
```

Specifying a date is highly recommended, as pages are sorted by date by default. More detailed information about the metadata used by Mukha can be found [here, in the "Metadata" section](/+doc:page_obj_en).

## Markdown extensions

In addition to the base syntax, the following extensions work on pages.

### Emoji

`markdown-it-emoji` replaces codes and emoticons with emoji:

```markdown
Hello :smile: and :)
```

### Checkboxes

`markdown-it-checkbox` turns list items into checkboxes:

```markdown
- [ ] item
- [x] done
```

### Footnotes

`markdown-it-footnote` adds footnotes:

```markdown
Text[^1].

[^1]: Footnote.
```

### Small text

`markdown-it-small` turns text into `<small>`:

```markdown
Regular --small-- text.
```

### Attributes

`markdown-it-attrs` adds classes, `id`, and other attributes:

{% raw %}
```markdown
## Heading {#my-id .lead}

Paragraph {.note data-toggle=modal}
```
{% endraw %}

### Tables

Regular Markdown tables work. The `markdown-it-multimd-table-ext` extension also
supports:

- tables without a header row;
- multiline cells;
- table captions.

A headerless table starts with a separator line:

```markdown
|---|---|
| 1 | 2 |
| 3 | 4 |
```

In a multiline table, a line ends with a backslash and the next line continues the
cells:

```markdown
| A | B |
| --- | --- |
| one | two | \
| three | four |
```

A caption can be specified as a `[Caption text]` line before or after the table.

Merged cells are set with the `{colspan=2}` attribute. Because of the interaction
between `markdown-it-attrs` and `markdown-it-multimd-table-ext`, such a row must
end with an extra empty cell — it is not rendered:

{% raw %}
```markdown
| A | B | C |
| --- | --- | --- |
| 1 {colspan=2} | 2 | |
```
{% endraw %}
