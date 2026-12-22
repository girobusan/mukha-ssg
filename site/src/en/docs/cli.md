---
title: Command line usage
excerpt: Usage in the _command line._
part: basics
doc: cli_en
order: "1.02"
---

If the source directory is named `site`, then to generate the site, it is sufficient to run the `mukha-ssg` command in the parent directory. The generated files will be placed in the `static` directory next to the site directory.

Additionally, you can use command line keys:
<small>
| Short | Full | Value | Description |
| ------- | ------------ | ----------------- | --------------------------------------------------------------------------------------------------- |
| -v | --version | — | Outputs the Mukha version to the console |
| -h | --help | — | Prints command line help and exits |
| -i | --input | directory | Specifies the directory to take files from; defaults to the `site` directory in the current directory. |
| -o | --output | directory | Path for the generated files; defaults to `static`. |
| -t | --timed | — | If set, files with a date in the future will be skipped during generation. Does not affect `draft`: drafts are always skipped. |
| -S | --safe | — | Turns off hooks |
| -c | --cleanup | — | Cleans the output directory of unnecessary files **after** generation. |
| -w | --watch | — | Enables development mode; more details below. |
| -p | --port | port number `0`–`65535` | Port for the preview server, `4242` by default. `0` picks a free port right away. If the port is below `1024`, out of range or already taken, Mukha says so and uses `4242`; if that is taken too, any free port. The server listens on `localhost` only |
| -n | --new | [directory] | Creates a new site from the built-in template. The directory may follow the flag; defaults to `mysite` |
| -l | <nobr>--loglevel</nobr> | logging level | Amount of information output: `fatal`, `error`, `warn`, `info` (default) or `debug`. A number from 0 to 5 also works |
| -L | <nobr>--js-loglevel</nobr> | logging level | The same for the Java Script API logs in the browser (developer console). Does not affect build output |
| -C | --nocolor | — | Disables colours and emoji in the output. Useful for CI and terminals without Unicode support |
| -b | --bw-text | — | Same as `-C`; an alternative name |
| — | --strict | — | Enables strict mode: generation errors fail the build with exit code `1` and a detailed report. Not supported in watch mode yet |
| — | --no-strict | — | Disables strict mode even if `site.yaml` has `strict: true` |
| — | --dry-run | — | Checks the build in strict mode without writing output files. Hooks and `cleanup` are skipped |
| — | --manifest | file | After a successful build, saves the list of output files to the specified file |
| — | --theme | theme name | Uses the specified theme from `config/themes` instead of `theme` from `site.yaml` for this run. The configuration file is not changed; works in `--watch` mode too |
</small>

## Examples

Enables development mode on port 8000. The default is 4242; Mukha prints the actual address to the console on start

```shell
mukha-ssg -w -p 8000
```

Takes source files from the `site` directory, saves the result in `blog`, and cleans it of unnecessary files after generation.

```bash
mukha-ssg --output blog -c
```


## Strict mode

`--strict` makes generation errors fatal and exits with code `1`. It is recommended for LLM agents and automated builds; see the [Strict mode](/+doc:strict_en) page for the error list and report format. The `strict: true` key in `site.yaml` enables the same mode, and `--no-strict` disables it. The `--dry-run` flag performs the same strict check without writing output files; see the Strict mode page for details.

## File manifest

The `--manifest <file>` option saves the list of output files after a successful build, one path per line. The list is not printed to the console; the log only reports that it was saved and how many files it contains. The option works with both a normal build and `--dry-run`.

```bash
mukha-ssg --manifest plan.txt
mukha-ssg --strict --dry-run --manifest plan.txt
```

Manifest paths are relative to the output directory, use the `/` separator, are sorted, and contain no duplicates. This is the list of files written by Mukha itself; files created by hooks are not included (and in `--dry-run` hooks are not run). Files that `cleanup` would remove and changes in file contents cannot be derived from this list: it is a plan of files to write, not a report of changes.

If the build fails (exit code `1`), the manifest is not written. A file left from a previous successful run remains in place: do not rely on it unless the exit code is 0. If the manifest cannot be written, the build exits with code `1`. The directory for the manifest file must already exist.

In `--dry-run`, the manifest is the only file that is written; if its path is outside the output directory, the output directory is not changed. It is better to place it outside the output directory, otherwise `cleanup` may treat it as an extra file. The option cannot be combined with `--watch` or `--new`.
