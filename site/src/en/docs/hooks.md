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

To use hooks, you need to create a `hooks` subdirectory in the [site directory](/+doc:site_dir_en) and place the corresponding scripts there.

When a hook is triggered, files from the `hooks` directory with names matching the hook name (regardless of extension) will be executed first, followed by files from the `hooks/<hook name>.d` directory in alphabetical order. For hooks with `.js`, `.mjs`, and `.cjs` extensions, a separate Node.js process is started; other types are simply executed (i.e., they must be executable by OS).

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
