// Shared validation helpers for site and data configuration.

// These site.yaml values are paths inside the generated site. They are
// combined with page paths, fed to the lister, or used as output file paths,
// so a missing leading slash can silently produce broken pages or make lister
// lookups work on paths that are not root-relative.
export const SITE_ROOT_PATH_KEYS = [
  "image",
  "tags_dir",
  "tags_page",
  "rss_uri",
  "atom_uri",
];

export function isRootRelativePath(value) {
  return typeof value === "string" && value.startsWith("/");
}

export function validateThemeName(theme) {
  if (typeof theme !== "string" || theme.trim() === "") {
    return [
      `Theme must be a non-empty directory name (got ${JSON.stringify(
        theme,
      )})`,
    ];
  }
  if (theme === "." || theme === ".." || /[\\/\0]/.test(theme)) {
    return [
      `Theme name must be a directory name under config/themes without path separators (got ${JSON.stringify(
        theme,
      )})`,
    ];
  }
  return [];
}

export function validateSiteConfigPaths(config) {
  if (!config || typeof config !== "object") return [];
  const errors = [];
  for (const key of SITE_ROOT_PATH_KEYS) {
    const value = config[key];
    if (value === undefined || value === null || value === "") continue;
    if (!isRootRelativePath(value)) {
      errors.push(
        `"${key}" must be a root-relative path starting with "/" (got ${JSON.stringify(
          value,
        )})`,
      );
    }
  }
  return errors;
}
