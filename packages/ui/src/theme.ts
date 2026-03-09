import { readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { parse as parseTOML } from "smol-toml";
import { ThemeColorsSchema, type ThemeColors, paths } from "@dotback/core";

let cachedTheme: ThemeColors | null = null;

/**
 * Load theme colors from Omarchy's current theme
 */
export async function loadTheme(): Promise<ThemeColors> {
  if (cachedTheme) {
    return cachedTheme;
  }

  const defaults = ThemeColorsSchema.parse({});

  if (!existsSync(paths.themeColors)) {
    cachedTheme = defaults;
    return defaults;
  }

  try {
    const content = await readFile(paths.themeColors, "utf-8");
    const parsed = parseTOML(content);
    cachedTheme = ThemeColorsSchema.parse(parsed);
    return cachedTheme;
  } catch {
    cachedTheme = defaults;
    return defaults;
  }
}

/**
 * Clear cached theme (useful for testing)
 */
export function clearThemeCache(): void {
  cachedTheme = null;
}

/**
 * Semantic color mapping for UI components
 */
export interface SemanticColors {
  accent: string;
  primary: string;
  secondary: string;
  success: string;
  warning: string;
  error: string;
  info: string;
  muted: string;
  bg: string;
}

/**
 * Get semantic color names from theme
 */
export async function getColors(): Promise<SemanticColors> {
  const theme = await loadTheme();
  return {
    accent: theme.accent,
    primary: theme.foreground,
    secondary: theme.color8,
    success: theme.color2,
    warning: theme.color3,
    error: theme.color1,
    info: theme.color4,
    muted: theme.color0,
    bg: theme.background,
  };
}
