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
{% for flag in data.datasets.api.cli %}
| {{ flag.short or "—" }} | <nobr>{{ flag.long }}</nobr> | {{ flag.value.en or "—" }} | {{ flag.description.en }} |
{% endfor %}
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
