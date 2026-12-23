---
title: "Hooks"
tags: 
date: "2025.08.12 18:54"
id: b9cc5c7eee2ed604a95e22bedf621fed
doc: hooks_en
excerpt: |-
  Hooks allow running arbitrary scripts during site generation.
  They can be written in any language.
---

Hooks are scripts that automatically run before and after site generation.
They can be used, for example, to download external content, process images, and perform other resource-intensive tasks. Hooks can be written in any programming language.

---

## Configuration

To use hooks, create a `hooks` subdirectory in the [site directory](/+doc:site_dir_en) and place the scripts there.

A hook file in `hooks` must be named after the hook — `before` or `after`
(case-insensitive) — and may have at most one extension: a dot followed by any
characters except a dot. For example, the `before` hook can be `before`,
`before.sh`, `before.py`, or `before.js`; the `after` hook can be `after`,
`after.sh`, or `after.py`. Names such as `before-x.sh` or `after_view.sh` are not
treated as hooks.

A hook can also consist of several files in the `hooks/before.d` directory (or
`hooks/after.d`). All files from that directory run after the single hook files,
in alphabetical order by filename; their names and extensions are not checked.
This is useful for splitting a hook into independent steps. For example, with
this layout:

```text
hooks/
  before.sh
  before.d/
    01-download.sh
    02-process.py
  after.py
```

`before.sh` runs first, followed by `01-download.sh` and `02-process.py`, and
`after.py` runs after generation.

Matching files in `hooks` also run in alphabetical order. Files with `.js`,
`.mjs`, and `.cjs` extensions are run with Node.js; all other files are run
directly, so they must be executable.

The script's working directory will be the site directory, and additional information (see below) will be passed to standard input. Hook output is buffered and printed after completion.

## Available Hooks

### before

Runs before generation.

Currently the hook receives the literal `Before hooks` on standard input. This is
a placeholder, not useful data: do not rely on it in your hooks. Its contents may
change in future versions.

### after

Runs after generation is complete. It receives the **absolute path of the output
directory** on standard input (without a trailing newline).

In watch mode, `after` runs only on a normal shutdown with `-o` (after the files
are written); it does not run on every rebuild. `before` runs once at startup.

In Node.js, it can be used like this:

```js
// hooks/after.d/myhook.js
process.stdin.on("data" , 
(d)=>{
  let output_dir = d.toString(); 
  // do stuff
})

```

Or in a shell script that publishes the site however you prefer:

```bash
#!/usr/bin/env sh
# hooks/after.sh
OUT_DIR=$(cat)  # Read the input — path to the output directory
rsync -a --delete "$OUT_DIR/" user@host:/var/www/site/

```
