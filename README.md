# Mukha* 🌝 SSG

A static site generator that is friendly to people and LLMs and works with data.

---

- **Zero dependencies**. The whole generator is a single file, easy to deploy.
- **Transport-agnostic** and relative links. The generated site works over `https`, `http`, `ftp`, and even through `file`.
- **Simple and declarative API**. Standard technologies — markdown for text, nunjucks for templates — convenient for people and LLMs.
- **Native data support:** basic transformations, content generation from tables. Data can be used in templates and content, and passed to client scripts without writing additional code.
- **Integrated Lunr search** — works even when a page is opened locally.
- **Interactive components** with prerendering and hydration.
- **Site preview** in the browser with automatic reload.
- Automatic pagination, tags, feeds, etc.

🌏 → [Example site, built with **Mukha**](https://girobusan.github.io/mukha-basic-site/) (sources available)  
🌏 → Documentation: [English](https://girobusan.github.io/mukha-ssg/en), [Russian](https://girobusan.github.io/mukha-ssg/ru)

---

## Installation

```bash
npm install -g  mukha-ssg
```

## Create a new site

```bash
mukha -n myawesomesite
```

The new site is created from a built-in template in the specified directory; it includes `README.md` and `AGENTS.md` with the first setup steps, as well as a `site/config/site.yaml` file with detailed comments.

## Basic operations

```bash
# go to the site directory

cd myawesomesite

# preview in the browser

mukha -w

# generate site files into the static directory next to the site directory

mukha
```

## Build

```bash
git clone ssh://git@gitverse.ru:2222/girobusan/mukha-ssg.git
cd mukha-ssg
npm install
npm run build
```

<small>\* Mukha: from Sanskrit मुख — "face, frontend" </small>
