# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.4.1] - 2027-01-01

### Fixed

- Component stylesheets are now linked at the end of `<head>` instead of at the
  end of the document, preventing a flash of unstyled content on pages that use
  components.

## [0.4.0] - 2026-12-28

### Added

- Data action `copy`, which duplicates a dataset under a new name and refuses
  to overwrite an existing dataset.
- Data action `dedup`, which keeps the first row for each unique value in a
  column and can remove or retain selected columns.
- Data action `calc`, which writes a formula result for each row, with
  `$`-prefixed column references, `Math` methods (such as `Math.round` and
  `Math.max`), and string methods.
- Aggregation types `min` and `max` for numeric minimum and maximum.

### Changed

- npm package metadata now links to the documentation homepage through the
  `homepage` field.

## [0.3.1] - 2026-12-25

### Added

- Components can access the site configuration at build time through
  `sys.context.config`.
- Small bugs fixed.

## [0.3.0] - 2026-12-24

### Added

- Strict build mode: `--strict`, `--no-strict`, and the `strict` option in
  `site.yaml`. Generation errors are collected and reported, and the build
  exits with code 1 unless `--no-strict` is used.
- `--dry-run` mode, which runs generation without writing output files,
  running hooks, or cleaning the output directory, and enables strict mode.
- `--manifest <file>` to write a sorted list of output paths after a
  successful build.
- `-h` / `--help` option with descriptions for every CLI flag.
- Non-interactive site creation from the bundled template with `-n` / `--new`;
  an optional target directory can be given (`mukha -n my-site`).
- `--theme <name>` command line option to use a theme from `config/themes`
  for the current build or preview session without editing `site.yaml`.
- The `safe_mode: true` option in `site.yaml`, which disables both before and
  after hooks; `-S` / `--safe` still enables safe mode.

### Changed

- Path settings in `site.yaml` (`image`, `tags_dir`, `tags_page`, `rss_uri`,
  `atom_uri`) and `path` in data render tasks must be root-relative and start
  with `/`. Invalid values now fail the build in every mode, including watch
  and dry run.
- Data-generated pages now expose `page.source_data`; `page.local_data` is
  kept as a deprecated alias.
- Equal-length arrays are documented and supported as data tables; numeric
  column indexes such as `0` now work in data actions.
- The starter site template has a documented, expanded `site.yaml`, and its
  `bland` theme was redesigned with a light/dark toggle.
- Package license metadata corrected to `LGPL-3.0-or-later`.
- Documentation: added the folio theme for the docs site, translated the
  remaining English pages, updated branding/layout, and documented strict
  mode and page generation.

### Deprecated

- `page.local_data` in data-generated pages is deprecated in favor of
  `page.source_data` and will be removed in a future release.

### Fixed

- Removed the useless `Orphaned html` warning from the build output.
- Component CSS and JS API page data injection no longer depend on closing
  `</head>` or `</body>` tags.
- Feed generation skips pages without a date instead of failing when Atom is
  enabled.
- `Lister.getParent` no longer loops forever on malformed relative page paths.
- `getAllDirs` no longer matches sibling directories that only share a path
  prefix (for example, `/blog` matching `/blogging`).
- Numeric column index `0` is handled correctly in data actions.

## [0.2.0] - 2026-12-13

### Added

- Interactive components API: Preact + htm components are rendered to HTML at
  build time and hydrated in the browser, with component CSS and page data
  injection.
- JavaScript API support for page data and components, including client-side
  module loading.
- Search input and results components; the documentation site uses them.
- Documentation: component reference pages and a major expansion and
  translation of the Russian and English documentation.

### Fixed

- Data tasks: `aggregate` accepts `col`/`column`, `average` and `avg` work,
  `number` parses numeric strings, `unpivot` stores its result, and empty data
  configs and `.yml` files are handled.
- Lister: numeric metadata values no longer crash lookups, and `getAllFiles`
  respects directory boundaries.
- Templates and components: a missing component no longer removes page
  content; `_saveData`, date parsing, search relative paths, and hook filename
  matching were fixed.
- `mukha -n` site creation now works in bundled builds; interactive prompts use
  a built-in synchronous reader instead of `readline-sync`.
- Watch mode resets JS API, data, and component state between rebuilds, waits
  for pending output writes on shutdown, and reports port fallbacks clearly.
- Preview port handling no longer crashes on a busy or invalid port; it
  falls back to `4242`, then to an OS-assigned port, with warnings.

### Security

- Updated build-time dependencies for a security fix.

[Unreleased]: https://github.com/girobusan/mukha-ssg/compare/v0.4.1...HEAD
[0.4.1]: https://github.com/girobusan/mukha-ssg/compare/v0.4.0...v0.4.1
[0.4.0]: https://github.com/girobusan/mukha-ssg/compare/v0.3.1...v0.4.0
[0.3.1]: https://github.com/girobusan/mukha-ssg/compare/v0.3.0...v0.3.1
[0.3.0]: https://github.com/girobusan/mukha-ssg/compare/v0.2.0...v0.3.0
[0.2.0]: https://github.com/girobusan/mukha-ssg/compare/v0.1.11...v0.2.0
