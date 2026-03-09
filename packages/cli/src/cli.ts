#!/usr/bin/env node
import { Command } from "commander";
import { initUI } from "@dotback/ui";
import { init, backup, restore, status } from "./commands/index.js";

const VERSION = "0.1.0";

async function main() {
  // Initialize UI with theme colors
  await initUI();

  const program = new Command();

  program
    .name("dot")
    .description("Dotback - Omarchy Config Backup & Restore System")
    .version(VERSION, "-v, --version", "Show version");

  // Init command
  program
    .command("init")
    .description("Initialize dotback on a new machine")
    .option("-f, --force", "Force reinitialization")
    .action(async (options) => {
      try {
        await init({ force: options.force });
      } catch (error) {
        console.error("Error:", error);
        process.exit(1);
      }
    });

  // Backup command
  program
    .command("backup")
    .description("Interactive TUI for selective backup")
    .option("--packages", "Regenerate package lists only")
    .option("--push", "Backup + push to GitHub")
    .option("--all", "Backup all tracked paths without prompting")
    .action(async (options) => {
      try {
        await backup({
          push: options.push,
          packagesOnly: options.packages,
          all: options.all,
        });
      } catch (error) {
        console.error("Error:", error);
        process.exit(1);
      }
    });

  // Restore command
  program
    .command("restore")
    .description("Interactive TUI for restore/rollback")
    .option("--last", "Quick undo of last backup")
    .option("--list", "Show backup history")
    .option("--remote", "Fetch from GitHub before restoring")
    .argument("[path]", "Restore specific config path")
    .action(async (path, options) => {
      try {
        await restore({
          last: options.last,
          list: options.list,
          remote: options.remote,
          path: path,
        });
      } catch (error) {
        console.error("Error:", error);
        process.exit(1);
      }
    });

  // Status command
  program
    .command("status")
    .description("Show current backup status")
    .action(async () => {
      try {
        await status();
      } catch (error) {
        console.error("Error:", error);
        process.exit(1);
      }
    });

  // Parse arguments
  await program.parseAsync();

  // If no command provided, show help
  if (!process.argv.slice(2).length) {
    program.outputHelp();
  }
}

main().catch((error) => {
  console.error("Fatal error:", error);
  process.exit(1);
});
