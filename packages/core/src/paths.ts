import { homedir } from "node:os";
import { join } from "node:path";

/**
 * User's home directory
 */
export const HOME = homedir();

/**
 * Standard paths used by dotback
 */
export const paths = {
  home: HOME,
  chezmoiDir: join(HOME, ".local/share/chezmoi"),
  chezmoiConfig: join(HOME, ".config/chezmoi/chezmoi.toml"),
  chezmoiKey: join(HOME, ".config/chezmoi/key.txt"),
  dotbackConfig: join(HOME, ".local/share/chezmoi/.dotbackup.toml"),
  themeColors: join(HOME, ".config/omarchy/current/theme/colors.toml"),
  packagesDir: join(HOME, ".local/share/chezmoi/packages"),
  pacmanList: join(HOME, ".local/share/chezmoi/packages/pacman.txt"),
  aurList: join(HOME, ".local/share/chezmoi/packages/aur.txt"),
} as const;

export type Paths = typeof paths;

/**
 * Expand ~ to home directory in a path
 * 
 * @param path - Path that may contain ~
 * @returns Path with ~ expanded to home directory
 * 
 * @example
 * expandPath('~/.config/nvim') // '/home/user/.config/nvim'
 * expandPath('~') // '/home/user'
 * expandPath('/etc/hosts') // '/etc/hosts'
 */
export function expandPath(path: string): string {
  if (!path) {
    return path;
  }
  if (path.startsWith("~/")) {
    return join(HOME, path.slice(2));
  }
  if (path === "~") {
    return HOME;
  }
  return path;
}

/**
 * Collapse home directory to ~ in a path
 * 
 * @param path - Absolute path
 * @returns Path with home directory replaced by ~
 * 
 * @example
 * collapsePath('/home/user/.config/nvim') // '~/.config/nvim'
 * collapsePath('/home/user') // '~'
 * collapsePath('/etc/hosts') // '/etc/hosts'
 */
export function collapsePath(path: string): string {
  if (!path) {
    return path;
  }
  if (path === HOME) {
    return "~";
  }
  if (path.startsWith(HOME + "/")) {
    return "~" + path.slice(HOME.length);
  }
  return path;
}

/**
 * Get the basename of a path (last component)
 * 
 * @param path - File path
 * @returns Last component of the path
 */
export function getBasename(path: string): string {
  if (!path) {
    return path;
  }
  const parts = path.split("/").filter(Boolean);
  return parts[parts.length - 1] || path;
}

/**
 * Join path segments, handling ~ expansion
 * 
 * @param segments - Path segments to join
 * @returns Joined path with ~ expanded
 */
export function joinPath(...segments: string[]): string {
  if (segments.length === 0) {
    return "";
  }
  const first = expandPath(segments[0]);
  return join(first, ...segments.slice(1));
}
