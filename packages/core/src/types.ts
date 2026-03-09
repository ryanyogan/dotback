import { z } from "zod";

// Theme colors from Omarchy
export const ThemeColorsSchema = z.object({
  accent: z.string().default("#89b4fa"),
  cursor: z.string().default("#f5e0dc"),
  foreground: z.string().default("#cdd6f4"),
  background: z.string().default("#1e1e2e"),
  selection_foreground: z.string().default("#1e1e2e"),
  selection_background: z.string().default("#f5e0dc"),
  color0: z.string().default("#45475a"),
  color1: z.string().default("#f38ba8"), // red
  color2: z.string().default("#a6e3a1"), // green
  color3: z.string().default("#f9e2af"), // yellow
  color4: z.string().default("#89b4fa"), // blue
  color5: z.string().default("#f5c2e7"), // magenta
  color6: z.string().default("#94e2d5"), // cyan
  color7: z.string().default("#bac2de"),
  color8: z.string().default("#585b70"),
  color9: z.string().default("#f38ba8"),
  color10: z.string().default("#a6e3a1"),
  color11: z.string().default("#f9e2af"),
  color12: z.string().default("#89b4fa"),
  color13: z.string().default("#f5c2e7"),
  color14: z.string().default("#94e2d5"),
  color15: z.string().default("#a6adc8"),
});

export type ThemeColors = z.infer<typeof ThemeColorsSchema>;

// Default watch paths
export const DEFAULT_WATCH_PATHS = [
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
] as const;

// Default ignore patterns
export const DEFAULT_IGNORE_PATTERNS = [
  "*.log",
  "*.cache",
  "__pycache__",
  "node_modules",
  ".git",
] as const;

// Dotback configuration file schema
export const DotbackConfigSchema = z.object({
  watch: z.object({
    paths: z.array(z.string()).default([...DEFAULT_WATCH_PATHS]),
  }).default({}),
  ignore: z.object({
    patterns: z.array(z.string()).default([...DEFAULT_IGNORE_PATTERNS]),
  }).default({}),
  git: z.object({
    auto_push: z.boolean().default(false),
    remote: z.string().default("origin"),
    branch: z.string().default("main"),
  }).default({}),
  restore: z.object({
    local_first: z.boolean().default(true),
  }).default({}),
});

export type DotbackConfig = z.infer<typeof DotbackConfigSchema>;

// Path status for backup/restore
export interface PathStatus {
  path: string;
  displayPath: string;
  exists: boolean;
  tracked: boolean;
  modifiedFiles: number;
  status: "synced" | "modified" | "untracked" | "missing";
}

// Git commit info
export interface GitCommit {
  hash: string;
  shortHash: string;
  message: string;
  date: Date;
  author: string;
}

// Backup options
export interface BackupOptions {
  push?: boolean;
  packagesOnly?: boolean;
  all?: boolean;
}

// Restore options
export interface RestoreOptions {
  last?: boolean;
  list?: boolean;
  remote?: boolean;
  path?: string;
}

// Package counts
export interface PackageCounts {
  pacman: number;
  aur: number;
}

// Semantic colors derived from theme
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
