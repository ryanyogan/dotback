// Types and schemas
export {
  ThemeColorsSchema,
  DotbackConfigSchema,
  DEFAULT_WATCH_PATHS,
  DEFAULT_IGNORE_PATTERNS,
  type ThemeColors,
  type DotbackConfig,
  type PathStatus,
  type GitCommit,
  type BackupOptions,
  type RestoreOptions,
  type PackageCounts,
  type SemanticColors,
} from "./types.js";

// Path utilities
export {
  HOME,
  paths,
  expandPath,
  collapsePath,
  getBasename,
  joinPath,
  type Paths,
} from "./paths.js";

// Config utilities
export {
  getDefaultConfig,
  getDefaultTheme,
  parseConfig,
  stringifyConfig,
  parseTheme,
  getExpandedWatchPaths,
  isValidConfig,
  mergeWithDefaults,
  clearConfigCache,
  loadConfig,
  saveConfig,
  getWatchPaths,
  createDefaultConfig,
} from "./config.js";
