import pc from "picocolors";
import { paths, getWatchPaths, type PathStatus } from "@dotback/core";
import * as chezmoi from "@dotback/services/chezmoi";
import * as git from "@dotback/services/git";
import * as packages from "@dotback/services/packages";
import * as ui from "@dotback/ui";

export async function status(): Promise<void> {
  ui.intro("dotback status");

  // Check if initialized
  if (!(await chezmoi.isChezmoiInitialized())) {
    ui.error("Dotback is not initialized. Run `dot init` first.");
    process.exit(1);
  }

  const s = ui.spinner();

  // Get info in parallel
  s.start("Checking status...");

  const [watchPaths, lastCommits, remoteUrl, currentBranch] = await Promise.all([
    getWatchPaths(),
    git.getLog(1),
    git.getRemoteUrl(),
    git.getCurrentBranch(),
  ]);

  const statuses = await chezmoi.checkPathStatuses(watchPaths);

  s.stop("Status loaded");

  // Repository info
  ui.message("");
  ui.message(pc.bold("Repository"));
  ui.message(`  Path:   ${pc.cyan(paths.chezmoiDir)}`);
  ui.message(`  Remote: ${pc.cyan(remoteUrl ?? "not configured")}`);
  ui.message(`  Branch: ${pc.cyan(currentBranch)}`);
  ui.message("");

  // Last backup
  if (lastCommits.length > 0) {
    const last = lastCommits[0];
    const timeAgo = formatTimeAgo(last.date);
    ui.message(pc.bold("Last Backup"));
    ui.message(`  ${pc.dim(last.shortHash)}  ${timeAgo}  ${last.message}`);
    ui.message("");
  }

  // Watched paths status
  ui.message(pc.bold("Watched Paths"));
  ui.message("");

  const byStatus = groupByStatus(statuses);

  // Show synced first
  if (byStatus.synced.length > 0) {
    for (const p of byStatus.synced) {
      ui.message(`  ${pc.green("✓")} ${p.displayPath}`);
    }
  }

  // Then modified
  if (byStatus.modified.length > 0) {
    for (const p of byStatus.modified) {
      const hint = p.modifiedFiles > 0 ? pc.dim(` (${p.modifiedFiles} files)`) : "";
      ui.message(`  ${pc.yellow("●")} ${p.displayPath}${hint}`);
    }
  }

  // Untracked
  if (byStatus.untracked.length > 0) {
    for (const p of byStatus.untracked) {
      ui.message(`  ${pc.blue("○")} ${p.displayPath} ${pc.dim("(untracked)")}`);
    }
  }

  // Missing
  if (byStatus.missing.length > 0) {
    for (const p of byStatus.missing) {
      ui.message(`  ${pc.red("✗")} ${p.displayPath} ${pc.dim("(missing)")}`);
    }
  }

  ui.message("");

  // Summary
  const summary = getSummary(statuses);
  ui.message(pc.bold("Summary"));
  ui.message(`  ${summary}`);
  ui.message("");

  // Package comparison
  try {
    const comparison = await packages.comparePackages();
    const hasPackageChanges =
      comparison.added.pacman.length > 0 ||
      comparison.added.aur.length > 0 ||
      comparison.removed.pacman.length > 0 ||
      comparison.removed.aur.length > 0;

    if (hasPackageChanges) {
      ui.message(pc.bold("Package Changes"));
      if (comparison.added.pacman.length > 0) {
        ui.message(`  ${pc.green("+")} ${comparison.added.pacman.length} new native packages`);
      }
      if (comparison.added.aur.length > 0) {
        ui.message(`  ${pc.green("+")} ${comparison.added.aur.length} new AUR packages`);
      }
      if (comparison.removed.pacman.length > 0) {
        ui.message(`  ${pc.red("-")} ${comparison.removed.pacman.length} removed native packages`);
      }
      if (comparison.removed.aur.length > 0) {
        ui.message(`  ${pc.red("-")} ${comparison.removed.aur.length} removed AUR packages`);
      }
      ui.message("");
    }
  } catch {
    // Package comparison failed, skip it
  }

  // Suggestions
  const needsBackup = byStatus.modified.length > 0 || byStatus.untracked.length > 0;
  if (needsBackup) {
    ui.note("Run `dot backup` to backup your changes", "Next step");
  } else {
    ui.outro("Everything is synced!");
  }
}

function groupByStatus(statuses: PathStatus[]): Record<string, PathStatus[]> {
  return {
    synced: statuses.filter((p) => p.status === "synced"),
    modified: statuses.filter((p) => p.status === "modified"),
    untracked: statuses.filter((p) => p.status === "untracked"),
    missing: statuses.filter((p) => p.status === "missing"),
  };
}

function getSummary(statuses: PathStatus[]): string {
  const synced = statuses.filter((p) => p.status === "synced").length;
  const modified = statuses.filter((p) => p.status === "modified").length;
  const untracked = statuses.filter((p) => p.status === "untracked").length;

  const parts: string[] = [];

  if (synced > 0) {
    parts.push(pc.green(`${synced} synced`));
  }
  if (modified > 0) {
    parts.push(pc.yellow(`${modified} modified`));
  }
  if (untracked > 0) {
    parts.push(pc.blue(`${untracked} untracked`));
  }

  if (parts.length === 0) {
    return pc.dim("No paths configured");
  }

  return parts.join(pc.dim(" · "));
}

function formatTimeAgo(date: Date): string {
  const now = new Date();
  const diff = now.getTime() - date.getTime();

  const minutes = Math.floor(diff / (1000 * 60));
  const hours = Math.floor(diff / (1000 * 60 * 60));
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));

  if (minutes < 1) {
    return pc.green("just now");
  } else if (minutes < 60) {
    return pc.green(`${minutes}m ago`);
  } else if (hours < 24) {
    return pc.green(`${hours}h ago`);
  } else if (days === 1) {
    return pc.yellow("yesterday");
  } else if (days < 7) {
    return pc.yellow(`${days} days ago`);
  } else {
    return pc.dim(date.toLocaleDateString());
  }
}
