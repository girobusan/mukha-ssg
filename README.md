# Mukha 🌝 SSG

**Small and versatile data-oriented static site generator.**

- **No external tools**, zero dependencies.
- **Links are relative;** the site is extremely portable.
- **Interactive components API** with hydration. One code for static HTML and for dynamic representation.
- **Paginated lists** (ANY lists).
- **Data attachment** and basic data transformations. Data can be used in templates, content, and passed to client scripts.
- **Pages from data** generation — declarative way.
- Integrated **Lunr search** (works even when page opened locally).
- **Site preview** in browser with automatic reloading.
- Strong separation of design and content, **themes**, written in Nunjucks template language.
- **Tags**, with custom or automatically generated pages for them.
- **Standard Markdown** + ability to insert some richer content.
- **RSS and Atom feeds**

🌏 → [Example site, built with **Mukha**](https://girobusan.github.io/mukha-basic-site/) (sources available)  
🌏 → Documentation (just started!): [English](https://girobusan.github.io/mukha-ssg/en/), [Русский](https://girobusan.github.io/mukha-site/ru)

** Check source code of example site for reference.**

## Install

```bash
npm install -g  mukha-ssg
```

## Create new site

```bash
mukha -n
```

The new site is created from a built-in template and includes `README.md` and
`AGENTS.md` with the first customization steps.

## With new site, you can...

:warning: All commands must be issued from the site directory.

```bash
# preview in browser

mukha -w

# generate site files

mukha

```

## Build

```bash
git clone git@github.com:girobusan/mukha-ssg.git
cd mukha-ssg
npm install
npm run build
```

To build a release, run `npm run dist`: it cleans `dist/`, rebuilds everything
and writes the archive to `releases/mukha.<version>.dist.zip` (`releases/` is
not tracked by git). The build also writes `dist/README.md`, which describes
every shipped artifact; that file is included in the archive.

## Todo

- Web UI (maybe)

मुख
