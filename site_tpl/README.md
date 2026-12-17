# My Mukha site

This project was created by `mukha-ssg -n` from the built-in starter template.
It is a regular Mukha SSG site: edit the files under `site/`, then build.

If you are an AI coding agent, read `AGENTS.md`; it contains the working rules
for agents. For people, this README is the starting point.

## Commands

Run these from the project directory:

```bash
mukha-ssg -w                 # preview with live reload (default port 4242)
mukha-ssg                    # build the site into static/
mukha-ssg -w -p 8000         # preview on another port
```

`mukha-ssg` must be installed and available in `PATH`.

## What is where

- `site/config/site.yaml` — site settings: title, motto, url, theme, and tags
  settings.
- `site/src/` — page sources. `index.md` is the start page; folders such as
  `blog/` become sections.
- `site/config/themes/bland/` — the starter theme, with the page template in
  `templates/index.njk`.
- `site/assets/` — optional files copied as is (create the directory when you
  need it).
- `static/` — generated output. Do not edit it by hand.

## First steps

1. Open `site/config/site.yaml` and change `title`, `motto`, `url`, and
   `theme`. Keep the comments: they document the fields.
2. Replace the sample text in `site/src/index.md`.
3. Add pages as Markdown files under `site/src/`. Every page starts with YAML
   front matter. The starter theme takes the top menu labels from the
   `menuitem` front matter of section pages (`site/src/*/index.md`, lowest
   value first, for example `menuitem: "000"`), and builds tag pages from the
   `tags` front matter.
4. Change the look in
   `site/config/themes/bland/templates/index.njk`, or add another theme under
   `site/config/themes/`.
5. Run `mukha-ssg -w` to preview the result.

Page content is processed by Nunjucks. If you put template syntax in an
example on a page, wrap it in `{% raw %}` and `{% endraw %}`.

## Documentation

- Repository: <https://github.com/girobusan/mukha-ssg>
- English documentation: <https://girobusan.github.io/mukha-ssg/en/>
- Russian documentation: <https://girobusan.github.io/mukha-site/ru>
