import { readFile, writeFile, mkdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import { dirname } from "node:path";
import { parse as parseTOML, stringify as stringifyTOML } from "smol-toml";
import { DotbackConfigSchema, ThemeColorsSchema, type DotbackConfig, type ThemeColors } from "./types.js";
import { paths, expandPath } from "./paths.js";

let cachedConfig: DotbackConfig | null = null;

/**
 * Get default dotback configuration
 */
export function getDefaultConfig(): DotbackConfig {
  return DotbackConfigSchema.parse({});
}

/**
 * Get default theme colors
 */
export function getDefaultTheme(): ThemeColors {
  return ThemeColorsSchema.parse({});
}

/**
 * Parse a TOML string into a validated DotbackConfig
 * Returns defaults if parsing fails
 * 
 * @param tomlString - Raw TOML content
 * @returns Validated config object
 */
export function parseConfig(tomlString: string): DotbackConfig {
  if (!tomlString || !tomlString.trim()) {
    return getDefaultConfig();
  }

  try {
    const parsed = parseTOML(tomlString);
    return DotbackConfigSchema.parse(parsed);
  } catch {
    return getDefaultConfig();
  }
}

/**
 * Stringify a config object to TOML
 * 
 * @param config - Config object to serialize
 * @returns TOML string
 */
export function stringifyConfig(config: DotbackConfig): string {
  return stringifyTOML(config);
}

/**
 * Parse a TOML string into validated ThemeColors
 * Returns defaults if parsing fails
 * 
 * @param tomlString - Raw TOML content
 * @returns Validated theme colors
 */
export function parseTheme(tomlString: string): ThemeColors {
  if (!tomlString || !tomlString.trim()) {
    return getDefaultTheme();
  }

  try {
    const parsed = parseTOML(tomlString);
    return ThemeColorsSchema.parse(parsed);
  } catch {
    return getDefaultTheme();
  }
}

/**
 * Expand watch paths from config (replaces ~ with home dir)
 * 
 * @param config - Dotback config
 * @returns Array of expanded absolute paths
 */
export function getExpandedWatchPaths(config: DotbackConfig): string[] {
  return config.watch.paths.map(expandPath);
}

/**
 * Validate a config object without parsing
 * 
 * @param config - Object to validate
 * @returns True if valid, false otherwise
 */
export function isValidConfig(config: unknown): config is DotbackConfig {
  const result = DotbackConfigSchema.safeParse(config);
  return result.success;
}

/**
 * Merge partial config with defaults
 * 
 * @param partial - Partial config object
 * @returns Full config with defaults applied
 */
export function mergeWithDefaults(partial: Partial<DotbackConfig>): DotbackConfig {
  return DotbackConfigSchema.parse(partial);
}

/**
 * Clear cached config (useful for testing)
 */
export function clearConfigCache(): void {
  cachedConfig = null;
}

/**
 * Load dotback configuration from disk
 */
export async function loadConfig(): Promise<DotbackConfig> {
  if (cachedConfig) {
    return cachedConfig;
  }

  const defaults = DotbackConfigSchema.parse({});

  if (!existsSync(paths.dotbackConfig)) {
    cachedConfig = defaults;
    return defaults;
  }

  try {
    const content = await readFile(paths.dotbackConfig, "utf-8");
    const parsed = parseTOML(content);
    cachedConfig = DotbackConfigSchema.parse(parsed);
    return cachedConfig;
  } catch {
    cachedConfig = defaults;
    return defaults;
  }
}

/**
 * Save dotback configuration to disk
 */
export async function saveConfig(config: DotbackConfig): Promise<void> {
  const dir = dirname(paths.dotbackConfig);
  if (!existsSync(dir)) {
    await mkdir(dir, { recursive: true });
  }

  const tomlContent = stringifyTOML(config);
  await writeFile(paths.dotbackConfig, tomlContent, "utf-8");
  cachedConfig = config;
}

/**
 * Get expanded watch paths from config
 */
export async function getWatchPaths(): Promise<string[]> {
  const config = await loadConfig();
  return config.watch.paths.map(expandPath);
}

/**
 * Create default configuration file
 */
export async function createDefaultConfig(): Promise<void> {
  const defaultConfig: DotbackConfig = {
    watch: {
      paths: [
        "~/.config/hypr",
        "~/.config/nvim",
        "~/.config/waybar",
        "~/.config/alacritty",
        "~/.config/ghostty",
        "~/.config/kitty",
        "~/.config/walker",
        "~/.config/mako",
        "~/.config/omarchy",
        "~/.local/share/omarchy",
        "~/.zshrc",
        "~/.bashrc",
        "~/.tmux.conf",
      ],
    },
    ignore: {
      patterns: [
        "*.log",
        "*.cache",
        "__pycache__",
        "node_modules",
        ".git",
      ],
    },
    git: {
      auto_push: false,
      remote: "origin",
      branch: "main",
    },
    restore: {
      local_first: true,
    },
  };

  await saveConfig(defaultConfig);
}
