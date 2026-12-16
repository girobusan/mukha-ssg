---
title: Strict mode
excerpt: A build that does not silently skip generation errors
part: basics
doc: strict_en
lang: en
order: "1.03"
---

**Strict mode is the recommended mode for LLM agents and other automated builds.** By default Mukha is tolerant: some problems are printed as warnings, and the command can exit with code 0 even if a page lost its content. In strict mode such an error makes the build exit with code 1. An LLM agent or CI only has to check the exit code to avoid treating an incomplete result as a success.

## Enabling

The mode is enabled by the `--strict` flag or the `strict: true` key in `site.yaml`. The `--no-strict` flag disables it even if the config says otherwise. Other flags are described in [Command line usage](/+doc:cli_en), and configuration keys in the [Site configuration file](/+doc:config_file_en).

```bash
mukha-ssg --strict
```

## Dry run

The `--dry-run` flag performs the build in strict mode without writing output files. It enables strict mode automatically; it cannot be combined with `--no-strict`. The output directory is not created or changed; the only possible exception is an explicitly requested manifest file when its path points inside it. `cleanup` and hooks are not run (if hooks are not disabled with `-S`, a warning is printed). This is useful for LLM agents and CI: validate first, then run the real build.

The list of files that would be written can be saved with the `--manifest` option; see the "File manifest" section in [Command line usage](/+doc:cli_en). In `--dry-run` this is the only file that is written. The flag cannot be combined with `--watch` or `--new`.

## What counts as an error

In strict mode only problems that prevented the generator from performing an action or that lost part of the result are errors:

- a Nunjucks error while rendering page content or an excerpt;
- a markdown or markdown insert error;
- a missing component, a component module that failed to load, a component that throws while rendering, or unresolved component dependencies;
- `data.config` or data file parse errors, an unknown task, a missing dataset, and similar data errors;
- a file read error, an unresolved smart link, an unknown search language;
- a repeated `splitToPages` call.

Warnings do not fail the build. For example, markdown without a `title` is copied as-is and produces a warning; a page with content but empty HTML also gets a warning. A missing `data.config` is normal and produces no message.

## Report and exit code

On an error, strict mode prints a report to `stderr`: `Errors: N`, the page or file path, and the reason. A stack trace is printed only at `-l debug`. The exit code is 1. If there were only warnings, the exit code is 0. The report is not suppressed by the logging level: even `-l fatal` shows it.

The build still runs to completion, so in normal mode some files in the output directory may already have been overwritten. That result must not be treated as complete; the calling process decides what to do next. `cleanup` and the `after` hook are not run on failure. In `--dry-run` no files are written, so no partial output is left behind.

Strict mode is not supported in `--watch` mode yet: the flag is ignored with a warning.
