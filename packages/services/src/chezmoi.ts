import { execa, ExecaError } from "execa";
import { existsSync } from "node:fs";
import { paths, collapsePath, type PathStatus } from "@dotback/core";

/**
 * Check if chezmoi is installed
 */
export async function isChezmoiInstalled(): Promise<boolean> {
  try {
    await execa("chezmoi", ["--version"]);
    return true;
  } catch {
    return false;
  }
}

/**
 * Check if chezmoi is initialized
 */
export function isChezmoiInitialized(): boolean {
  return existsSync(paths.chezmoiDir) && existsSync(`${paths.chezmoiDir}/.git`);
}

/**
 * Initialize chezmoi with a git repo
 */
export async function initChezmoi(repoUrl: string): Promise<void> {
  await execa("chezmoi", ["init", repoUrl]);
}

/**
 * Get chezmoi source path for a target path
 */
export async function getSourcePath(targetPath: string): Promise<string | null> {
  try {
    const { stdout } = await execa("chezmoi", ["source-path", targetPath]);
    return stdout.trim();
  } catch {
    return null;
  }
}

/**
 * Get diff for a path (returns empty string if no changes)
 */
export async function getDiff(targetPath?: string): Promise<string> {
  try {
    const args = targetPath ? ["diff", targetPath] : ["diff"];
    const { stdout } = await execa("chezmoi", args);
    return stdout;
  } catch (error) {
    if (error instanceof ExecaError && error.exitCode === 1) {
      // Exit code 1 with no stderr usually means no changes
      return error.stdout || "";
    }
    throw error;
  }
}

/**
 * Count modified files in diff output
 */
export function countDiffFiles(diff: string): number {
  const matches = diff.match(/^diff --git/gm);
  return matches?.length ?? 0;
}

/**
 * Add a path to chezmoi
 */
export async function addPath(targetPath: string, encrypt = false): Promise<void> {
  const args = encrypt 
    ? ["add", "--encrypt", targetPath]
    : ["add", targetPath];
  await execa("chezmoi", args);
}

/**
 * Apply chezmoi changes
 */
export async function apply(targetPath?: string): Promise<void> {
  const args = targetPath ? ["apply", targetPath] : ["apply"];
  await execa("chezmoi", args);
}

/**
 * Get managed paths from chezmoi
 */
export async function getManagedPaths(): Promise<string[]> {
  try {
    const { stdout } = await execa("chezmoi", ["managed"]);
    return stdout.split("\n").filter(Boolean);
  } catch {
    return [];
  }
}

/**
 * Check status of watched paths
 */
export async function checkPathStatuses(watchPaths: string[]): Promise<PathStatus[]> {
  // Run all checks in parallel
  const checks = watchPaths.map(async (path): Promise<PathStatus> => {
    const displayPath = collapsePath(path);
    const exists = existsSync(path);

    if (!exists) {
      return {
        path,
        displayPath,
        exists: false,
        tracked: false,
        modifiedFiles: 0,
        status: "missing",
      };
    }

    // Check if tracked and get diff in parallel
    const [sourcePath, diff] = await Promise.all([
      getSourcePath(path),
      getDiff(path).catch(() => ""),
    ]);

    const tracked = sourcePath !== null;
    const modifiedFiles = countDiffFiles(diff);

    let status: PathStatus["status"];
    if (!tracked) {
      status = "untracked";
    } else if (modifiedFiles > 0) {
      status = "modified";
    } else {
      status = "synced";
    }

    return {
      path,
      displayPath,
      exists,
      tracked,
      modifiedFiles,
      status,
    };
  });

  return Promise.all(checks);
}

/**
 * Get chezmoi version
 */
export async function getVersion(): Promise<string> {
  const { stdout } = await execa("chezmoi", ["--version"]);
  const match = stdout.match(/chezmoi version ([\d.]+)/);
  return match?.[1] ?? "unknown";
}
