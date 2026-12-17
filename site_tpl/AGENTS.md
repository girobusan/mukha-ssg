# AGENTS.md

This is a Mukha SSG site. Read `README.md` for the human-oriented overview.
This file is the working contract for AI coding agents.

## Ground rules

- `site/` is the source of truth. `static/` is generated output; never edit it
  by hand, rebuild it instead.
- Edit `site/config/site.yaml` as plain text. Its comments are part of the
  documentation; do not load and re-dump the file through a YAML serializer,
  because that removes comments.
- Page content is processed by Nunjucks. Wrap literal template syntax in
  examples with `{% raw %}` and `{% endraw %}`.
- Keep changes local. Do not replace the theme or add components unless the
  task asks for it.
- Hooks in `site/hooks/` run during builds. Do not add hooks that run external
  or destructive commands without explicit permission.

## Layout

- `site/config/site.yaml` — site settings: title, motto, url, theme, and tags
  settings.
- `site/src/` — page sources (Markdown with YAML front matter).
  `site/src/index.md` is the start page.
- `site/src/*/index.md` — section pages. The starter theme uses their
  `menuitem` front matter for the top menu.
- `site/config/themes/bland/templates/index.njk` — the starter page template.
- `site/assets/` — optional static files copied as is.
- `site/data/`, `site/components/`, `site/hooks/` — optional Mukha features;
  they may not exist in a new site.

## Commands

Run these from the project directory:

- `mukha-ssg -w` — preview the site with live reload.
- `mukha-ssg --strict --dry-run` — validate the site in strict mode without
  writing output files. Use it after edits.
- `mukha-ssg --strict` — build the site; fail on generation errors.
- `mukha-ssg -S` — disable hooks for the run.

## First customization

1. Change the site title, motto, url, and theme in
   `site/config/site.yaml`.
2. Edit the start page in `site/src/index.md`.
3. Add pages as Markdown files under `site/src/`; add `tags` in front matter
   to create tag pages.
4. Check the result with `mukha-ssg -w` or
   `mukha-ssg --strict --dry-run`.
