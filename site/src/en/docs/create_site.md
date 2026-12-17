---
title: "Creating a Site"
tags:
date: "2025.08.13 19:05"
id: 94335ed37cb8f9c17b80a475c943c100
order: "001_005"
doc: make_site_en
---

The `-n` (`--new`) key creates a new site from the built-in template. It asks
no questions:

```bash
mukha-ssg -n
```

By default, the project is created in the `mysite` directory next to the
current one. Use `--dir` to choose another directory:

```bash
mukha-ssg -n --dir my-blog
```

If the directory already exists, the command fails and overwrites nothing.
The template includes a theme, several pages, and blog and tag examples; its
files are copied into the new site as is.

After creation, read `README.md` (for people) or `AGENTS.md` (for LLM agents):
they describe the first steps. Site settings live in
`site/config/site.yaml`; the comments in that file are preserved and explain
the fields. Then you can start the preview:

```bash
cd mysite
mukha-ssg -w
```
