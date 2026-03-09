import pc from "picocolors";

/**
 * Format path for display
 */
export function formatPath(path: string): string {
  return pc.cyan(path);
}

/**
 * Format count with singular/plural handling
 */
export function formatCount(count: number, singular: string, plural?: string): string {
  const word = count === 1 ? singular : (plural ?? `${singular}s`);
  return `${pc.bold(String(count))} ${word}`;
}

/**
 * Status types for file tracking
 */
export type FileStatus = "synced" | "modified" | "untracked" | "missing";

/**
 * Format status badge with appropriate color
 */
export function statusBadge(status: FileStatus): string {
  switch (status) {
    case "synced":
      return pc.green("synced");
    case "modified":
      return pc.yellow("modified");
    case "untracked":
      return pc.blue("untracked");
    case "missing":
      return pc.red("missing");
  }
}

/**
 * Format a list of items with optional limit
 */
export function formatList(items: string[], limit = 10): string {
  if (items.length === 0) {
    return pc.dim("(none)");
  }

  const displayed = items.slice(0, limit);
  const remaining = items.length - limit;

  let result = displayed.map(item => `  ${pc.dim("•")} ${item}`).join("\n");

  if (remaining > 0) {
    result += `\n  ${pc.dim(`... and ${remaining} more`)}`;
  }

  return result;
}

/**
 * Format a key-value pair
 */
export function formatKeyValue(key: string, value: string): string {
  return `${pc.dim(key + ":")} ${value}`;
}

/**
 * Format a header/title
 */
export function formatTitle(title: string): string {
  return pc.bold(pc.cyan(title));
}

/**
 * Format a dim/muted text
 */
export function formatDim(text: string): string {
  return pc.dim(text);
}

/**
 * Format success text
 */
export function formatSuccess(text: string): string {
  return pc.green(text);
}

/**
 * Format warning text
 */
export function formatWarning(text: string): string {
  return pc.yellow(text);
}

/**
 * Format error text
 */
export function formatError(text: string): string {
  return pc.red(text);
}

/**
 * Format info text
 */
export function formatInfo(text: string): string {
  return pc.cyan(text);
}
