// Re-export commands for programmatic use
export { init, backup, restore, status } from "./commands/index.js";
export type { BackupOptions, RestoreOptions } from "./commands/index.js";
