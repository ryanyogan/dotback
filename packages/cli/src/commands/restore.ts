import pc from "picocolors";
import { collapsePath, expandPath } from "@dotback/core";
import * as chezmoi from "@dotback/services/chezmoi";
import * as git from "@dotback/services/git";
import * as ui from "@dotback/ui";

export interface RestoreOptions {
  last?: boolean;
  list?: boolean;
  remote?: boolean;
  path?: string;
}

export async function restore(options: RestoreOptions = {}): Promise<void> {
  ui.intro("dotback restore");

  // Check if initialized
  if (!(await chezmoi.isChezmoiInitialized())) {
    ui.error("Dotback is not initialized. Run `dot init` first.");
    process.exit(1);
  }

  // Handle remote fetch
  if (options.remote) {
    await fetchFromRemote();
  }

  // Handle list mode
  if (options.list) {
    await showHistory();
    return;
  }

  // Handle last mode (undo last backup)
  if (options.last) {
    await undoLastBackup();
    return;
  }

  // Handle specific path restore
  if (options.path) {
    await restorePath(expandPath(options.path));
    return;
  }

  // Interactive restore
  const action = await ui.select({
    message: "What would you like to restore?",
    options: [
      {
        value: "specific" as const,
        label: "Specific config",
        hint: "Pick a file or folder to restore",
      },
      {
        value: "full" as const,
        label: "Full rollback",
        hint: "Restore everything to a previous state",
      },
      {
        value: "undo" as const,
        label: "Undo last backup",
        hint: "Revert the most recent backup",
      },
    ],
  });

  if (ui.isCancel(action)) {
    ui.cancel();
    process.exit(0);
  }

  switch (action) {
    case "specific":
      await restoreSpecificInteractive();
      break;
    case "full":
      await fullRollback();
      break;
    case "undo":
      await undoLastBackup();
      break;
  }
}

async function fetchFromRemote(): Promise<void> {
  const s = ui.spinner();
  s.start("Fetching from remote...");

  try {
    await git.pull();
    s.stop("Updated from remote");
  } catch (error) {
    s.stop("Fetch failed");
    ui.error(String(error));
  }
}

async function showHistory(): Promise<void> {
  const s = ui.spinner();
  s.start("Loading history...");

  const commits = await git.getLog(20);
  s.stop(`Found ${commits.length} commits`);

  if (commits.length === 0) {
    ui.info("No backup history found.");
    return;
  }

  ui.message("");
  ui.message(pc.bold("Recent backups:"));
  ui.message("");

  for (const commit of commits) {
    const date = formatDate(commit.date);
    ui.message(`  ${pc.dim(commit.shortHash)}  ${date}  ${commit.message}`);
  }

  ui.message("");
  ui.outro("Use `dot restore <path>` to restore a specific config");
}

async function undoLastBackup(): Promise<void> {
  const commits = await git.getLog(1);

  if (commits.length === 0) {
    ui.error("No backups found to undo.");
    process.exit(1);
  }

  const lastCommit = commits[0];

  ui.message("");
  ui.message(`Last backup: ${pc.cyan(lastCommit.message)}`);
  ui.message(`Date: ${formatDate(lastCommit.date)}`);
  ui.message(`Commit: ${pc.dim(lastCommit.shortHash)}`);
  ui.message("");

  const shouldRevert = await ui.confirm({
    message: "Revert this backup?",
    initialValue: false,
  });

  if (ui.isCancel(shouldRevert) || !shouldRevert) {
    ui.cancel();
    process.exit(0);
  }

  const s = ui.spinner();
  s.start("Reverting backup...");

  try {
    await git.revertLast();
    await chezmoi.apply();
    await git.stageAll();
    await git.commit(`revert: undo "${lastCommit.message}"`);
    s.stop("Backup reverted");
    ui.outro("Last backup has been undone!");
  } catch (error) {
    s.stop("Revert failed");
    ui.error(String(error));
    process.exit(1);
  }
}

async function restoreSpecificInteractive(): Promise<void> {
  // Get list of tracked paths
  const s = ui.spinner();
  s.start("Loading tracked configs...");

  const managedPaths = await chezmoi.getManagedPaths();
  s.stop(`Found ${managedPaths.length} tracked files`);

  // Group by parent directory for cleaner UI
  const pathGroups = groupByParent(managedPaths);
  const groupNames = Object.keys(pathGroups).sort();

  const selected = await ui.select({
    message: "Select config to restore:",
    options: groupNames.map((g) => ({
      value: g,
      label: collapsePath(g),
      hint: `${pathGroups[g].length} files`,
    })),
  });

  if (ui.isCancel(selected)) {
    ui.cancel();
    process.exit(0);
  }

  await restorePath(selected);
}

async function restorePath(targetPath: string): Promise<void> {
  const displayPath = collapsePath(targetPath);

  // Get source path
  const sourcePath = await chezmoi.getSourcePath(targetPath);
  if (!sourcePath) {
    ui.error(`Path not tracked: ${displayPath}`);
    process.exit(1);
  }

  ui.message("");
  ui.message(`Restoring: ${pc.cyan(displayPath)}`);
  ui.message("");

  // Get commits for this path
  const s = ui.spinner();
  s.start("Loading version history...");

  const commits = await git.getLog(20, sourcePath);
  s.stop(`Found ${commits.length} versions`);

  if (commits.length === 0) {
    ui.error("No history found for this path.");
    process.exit(1);
  }

  // Select version
  const version = await ui.select({
    message: "Select version to restore:",
    options: commits.map((c) => ({
      value: c.hash,
      label: `${formatDate(c.date)} - ${c.message}`,
      hint: c.shortHash,
    })),
  });

  if (ui.isCancel(version)) {
    ui.cancel();
    process.exit(0);
  }

  // Preview changes
  const shouldPreview = await ui.confirm({
    message: "Preview changes before restoring?",
    initialValue: true,
  });

  if (!ui.isCancel(shouldPreview) && shouldPreview) {
    const diff = await git.getDiffBetween(version, "HEAD", sourcePath);
    if (diff) {
      ui.note(formatDiff(diff), "Changes");
    } else {
      ui.info("No differences to show.");
    }
  }

  // Confirm restore
  const shouldRestore = await ui.confirm({
    message: "Apply this restore?",
    initialValue: false,
  });

  if (ui.isCancel(shouldRestore) || !shouldRestore) {
    ui.cancel();
    process.exit(0);
  }

  // Perform restore
  const spinner = ui.spinner();
  spinner.start("Restoring...");

  try {
    // Checkout file from commit
    await git.checkoutFile(version, sourcePath);
    // Apply to target
    await chezmoi.apply(targetPath);
    // Commit the restore
    await git.stageAll();
    const selectedCommit = commits.find((c) => c.hash === version);
    await git.commit(`restore: ${displayPath} to ${selectedCommit?.shortHash ?? version.slice(0, 7)}`);
    
    spinner.stop("Restore complete");
    ui.outro(`Restored ${displayPath}!`);
  } catch (error) {
    spinner.stop("Restore failed");
    ui.error(String(error));
    process.exit(1);
  }
}

async function fullRollback(): Promise<void> {
  ui.warn("This will restore ALL configs to a previous state!");
  ui.message("");

  // Get recent commits
  const commits = await git.getLog(20);

  if (commits.length === 0) {
    ui.error("No backup history found.");
    process.exit(1);
  }

  const version = await ui.select({
    message: "Select restore point:",
    options: commits.map((c) => ({
      value: c.hash,
      label: `${formatDate(c.date)} - ${c.message}`,
      hint: c.shortHash,
    })),
  });

  if (ui.isCancel(version)) {
    ui.cancel();
    process.exit(0);
  }

  // Final confirmation
  const confirmed = await ui.confirm({
    message: "Are you sure? This will overwrite ALL current configs.",
    initialValue: false,
  });

  if (ui.isCancel(confirmed) || !confirmed) {
    ui.cancel();
    process.exit(0);
  }

  const s = ui.spinner();
  s.start("Performing full rollback...");

  try {
    await git.checkoutAll(version);
    await chezmoi.apply();
    await git.stageAll();
    const selectedCommit = commits.find((c) => c.hash === version);
    await git.commit(`restore: full rollback to ${selectedCommit?.shortHash ?? version.slice(0, 7)}`);
    
    s.stop("Rollback complete");
    ui.outro("All configs restored!");
  } catch (error) {
    s.stop("Rollback failed");
    ui.error(String(error));
    process.exit(1);
  }
}

function groupByParent(paths: string[]): Record<string, string[]> {
  const groups: Record<string, string[]> = {};

  for (const path of paths) {
    // Get first two levels under home
    const parts = path.split("/");
    const parent = parts.slice(0, 4).join("/"); // e.g., ~/.config/hypr

    if (!groups[parent]) {
      groups[parent] = [];
    }
    groups[parent].push(path);
  }

  return groups;
}

function formatDate(date: Date): string {
  const now = new Date();
  const diff = now.getTime() - date.getTime();
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));

  if (days === 0) {
    return pc.green("today");
  } else if (days === 1) {
    return pc.green("yesterday");
  } else if (days < 7) {
    return pc.yellow(`${days} days ago`);
  } else {
    return pc.dim(date.toLocaleDateString());
  }
}

function formatDiff(diff: string): string {
  // Simple diff formatting - just show first 50 lines
  const lines = diff.split("\n").slice(0, 50);
  return lines
    .map((line) => {
      if (line.startsWith("+") && !line.startsWith("+++")) {
        return pc.green(line);
      } else if (line.startsWith("-") && !line.startsWith("---")) {
        return pc.red(line);
      } else if (line.startsWith("@@")) {
        return pc.cyan(line);
      }
      return line;
    })
    .join("\n");
}
