---
title: Site Configuration File
doc: config_file_en
lang: en
---

The file is located in the `site_dir/config/site.yaml` folder

```yaml
# About the site
title: "Example site"

# Short "motto"
motto: "Proud to be default"

# Image, will be displayed
# when linking to the site and in feeds.
image: /path/to/image/ext

# Site description, displayed
# in feeds.
description: |-
  Long description
  of the site

# Author
author: "Incognito"

# Site URL. Required when feeds are generated.
# Should not end with "/"
# If the site is located in a subdirectory,
# it must be included in the URL.
url: "https://example.site"

# Theme name. Won't run without a theme.
theme: theme_name

# How many list items
# should be on one page by default when splitting
# a list into pages.
list_length: 20

# Path to the directory where tag files will be stored.
tags_dir: "/tags"

# If this option is defined and the specified file
# is present on the site, the `list` property of this file
# will be populated with a list of tags, sorted alphabetically.
tags_page: "/tags/index.html"

# RSS and Atom. Feeds are generated when at least one of
# feed_length or rss_length is set.
rss_uri: "/rss.xml"
atom_uri: "/atom.xml"

# Maximum number of articles in feeds.
# The old name rss_length is accepted as a synonym;
# if both are set, feed_length is used.
feed_length: 30
rss_length: 30

# Editor invocation command (see "Preview Mode")
edit_cmd: code

# Enable (or disable) JS API
js_api: true

# Enable built-in search
search: true

# Save and display article excerpts
# in search results
keep_excerpts: true

# Index content in languages,
# must be an array, even if there's only one language!
# For one language: search_lang: ["ru"]
# For search only in English, the language can be omitted
search_lang: ["ru", "en"]

# Usually set via command line flags, but can live here too.

# Skip pages dated in the future (-t flag).
# Does not affect draft: drafts are always skipped.
timed: false

# Disable before and after hooks (-S / --safe flag).
# The command line flag takes priority over this value.
safe_mode: false

# Log level of the Java Script API in the browser (-L flag).
# 1 - fatal, 2 - error, 3 - warn, 4 - info, 5 - debug.
js_loglevel: 4

# Disable colours and emoji in the output (-C and -b flags).
nocolor: false

# Strict build mode (--strict and --no-strict flags).
# Generation errors fail the build with exit code 1; --no-strict takes priority.
strict: false
```

The `image`, `tags_dir`, `tags_page`, `rss_uri`, and `atom_uri` values are site-root paths and must start with `/`. A value without the leading `/` is a configuration error: the build stops with exit code 1 in any mode, regardless of strict.

If omitted, `list_length` defaults to 20 and `tags_dir` defaults to `/tag`.

`url` is required when feeds are generated. Feeds are generated when `feed_length` or `rss_length` is set; without `url`, the build fails.

`safe_mode` disables the before and after hooks. The `-S` / `--safe` command-line flag enables safe mode for that run regardless of the config value; see [Command line usage](/+doc:cli_en).

The `strict` key enables strict build mode. It is recommended for LLM agents and automated builds; see the [Strict mode](/+doc:strict_en) page for details.
