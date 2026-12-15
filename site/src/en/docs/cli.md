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
| -n | --new | — | Creates a new site in the current directory |
| -l | <nobr>--loglevel</nobr> | logging level | Amount of information output: `fatal`, `error`, `warn`, `info` (default) or `debug`. A number from 0 to 5 also works |
| -L | <nobr>--js-loglevel</nobr> | logging level | The same for the Java Script API logs in the browser (developer console). Does not affect build output |
| -C | --nocolor | — | Disables colours and emoji in the output. Useful for CI and terminals without Unicode support |
| -b | --bw-text | — | Same as `-C`; an alternative name |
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
