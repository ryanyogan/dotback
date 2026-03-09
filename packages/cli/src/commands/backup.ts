import { collapsePath, getWatchPaths, type PathStatus } from "@dotback/core";
import * as chezmoi from "@dotback/services/chezmoi";
import * as git from "@dotback/services/git";
import * as packages from "@dotback/services/packages";
import * as ui from "@dotback/ui";

export interface BackupOptions {
  push?: boolean;
  packagesOnly?: boolean;
  all?: boolean;
}

export async function backup(options: BackupOptions = {}): Promise<void> {
  ui.intro("dotback backup");

  // Check if initialized
  if (!(await chezmoi.isChezmoiInitialized())) {
    ui.error("Dotback is not initialized. Run `dot init` first.");
    process.exit(1);
  }

  // Handle packages-only mode
  if (options.packagesOnly) {
    await updatePackageLists();
    ui.outro("Package lists updated!");
    return;
  }

  // Get watched paths and their statuses
  const s = ui.spinner();
  s.start("Scanning for changes...");

  const watchPaths = await getWatchPaths();
  const statuses = await chezmoi.checkPathStatuses(watchPaths);

  s.stop("Scan complete");

  // Filter paths based on mode
  const modifiedPaths = statuses.filter(
    (p) => p.status === "modified" || p.status === "untracked"
  );

  if (modifiedPaths.length === 0) {
    ui.info("No changes detected in watched paths.");
    
    // Still offer to update packages
    const updatePkgs = await ui.confirm({
      message: "Update package lists anyway?",
      initialValue: false,
    });

    if (!ui.isCancel(updatePkgs) && updatePkgs) {
      await updatePackageLists();
    }

    ui.outro("Nothing to backup.");
    return;
  }

  // Show status summary
  ui.message("");
  showStatusSummary(statuses);
  ui.message("");

  // Select paths to backup
  let selectedPaths: PathStatus[];

  if (options.all) {
    selectedPaths = modifiedPaths;
    ui.info(`Backing up all ${modifiedPaths.length} changed paths`);
  } else {
    const selected = await ui.multiselect({
      message: "Select configs to backup:",
      options: modifiedPaths.map((p) => ({
        value: p.path,
        label: formatPathOption(p),
        hint: p.status,
      })),
      required: true,
      initialValues: modifiedPaths.map((p) => p.path),
    });

    if (ui.isCancel(selected)) {
      ui.cancel();
      process.exit(0);
    }

    selectedPaths = modifiedPaths.filter((p) => selected.includes(p.path));
  }

  if (selectedPaths.length === 0) {
    ui.warn("No paths selected.");
    ui.outro("Backup cancelled.");
    return;
  }

  // Ask about package lists
  if (!options.all) {
    const updatePkgs = await ui.confirm({
      message: "Update package lists?",
      initialValue: true,
    });

    if (!ui.isCancel(updatePkgs) && updatePkgs) {
      await updatePackageLists();
    }
  } else {
    await updatePackageLists();
  }

  // Perform backup
  await performBackup(selectedPaths);

  // Commit changes
  await commitChanges(selectedPaths);

  // Push if requested
  if (options.push) {
    await pushChanges();
  } else if (!options.all) {
    const shouldPush = await ui.confirm({
      message: "Push to remote?",
      initialValue: false,
    });

    if (!ui.isCancel(shouldPush) && shouldPush) {
      await pushChanges();
    }
  }

  ui.outro("Backup complete!");
}

function showStatusSummary(statuses: PathStatus[]): void {
  const synced = statuses.filter((p) => p.status === "synced").length;
  const modified = statuses.filter((p) => p.status === "modified").length;
  const untracked = statuses.filter((p) => p.status === "untracked").length;
  const missing = statuses.filter((p) => p.status === "missing").length;

  const parts: string[] = [];
  if (synced > 0) parts.push(`${synced} synced`);
  if (modified > 0) parts.push(`${modified} modified`);
  if (untracked > 0) parts.push(`${untracked} untracked`);
  if (missing > 0) parts.push(`${missing} missing`);

  ui.info(`Status: ${parts.join(", ")}`);
}

function formatPathOption(status: PathStatus): string {
  const parts = [status.displayPath];
  
  if (status.modifiedFiles > 0) {
    parts.push(`(${status.modifiedFiles} files)`);
  }
  
  return parts.join(" ");
}

async function updatePackageLists(): Promise<void> {
  const s = ui.spinner();
  s.start("Generating package lists...");

  try {
    const counts = await packages.generatePackageLists();
    s.stop(`Package lists updated: ${counts.pacman} native, ${counts.aur} AUR`);
  } catch (error) {
    s.stop("Failed to generate package lists");
    ui.warn(String(error));
  }
}

async function performBackup(paths: PathStatus[]): Promise<void> {
  const results: { path: string; success: boolean; error?: string }[] = [];

  await ui.tasks(
    paths.map((p) => ({
      title: `Adding ${p.displayPath}`,
      task: async () => {
        try {
          await chezmoi.addPath(p.path);
          results.push({ path: p.path, success: true });
          return `Added ${p.displayPath}`;
        } catch (error) {
          results.push({ path: p.path, success: false, error: String(error) });
          throw error;
        }
      },
    }))
  );

  // Report failures
  const failures = results.filter((r) => !r.success);
  if (failures.length > 0) {
    ui.warn(`Failed to add ${failures.length} path(s):`);
    for (const f of failures) {
      ui.error(`  ${collapsePath(f.path)}: ${f.error}`);
    }
  }
}

async function commitChanges(paths: PathStatus[]): Promise<void> {
  // Check if there are changes to commit
  if (!(await git.hasChanges())) {
    ui.info("No changes to commit.");
    return;
  }

  // Generate default commit message
  const changedDirs = [...new Set(paths.map((p) => p.displayPath.split("/").slice(-1)[0]))];
  const defaultMessage = `backup: ${changedDirs.join(", ")}`;

  const message = await ui.text({
    message: "Commit message:",
    placeholder: defaultMessage,
    defaultValue: defaultMessage,
  });

  if (ui.isCancel(message)) {
    ui.cancel();
    process.exit(0);
  }

  const s = ui.spinner();
  s.start("Committing changes...");

  try {
    await git.stageAll();
    await git.commit(message);
    s.stop("Changes committed");
  } catch (error) {
    s.stop("Commit failed");
    ui.error(String(error));
  }
}

async function pushChanges(): Promise<void> {
  const s = ui.spinner();
  s.start("Pushing to remote...");

  try {
    await git.push();
    s.stop("Pushed to remote");
  } catch (error) {
    s.stop("Push failed");
    ui.error(String(error));
  }
}
