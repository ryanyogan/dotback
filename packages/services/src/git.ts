import { execa } from "execa";
import { paths, type GitCommit } from "@dotback/core";

const gitOpts = { cwd: paths.chezmoiDir };

/**
 * Check if git is installed
 */
export async function isGitInstalled(): Promise<boolean> {
  try {
    await execa("git", ["--version"]);
    return true;
  } catch {
    return false;
  }
}

/**
 * Get git status (staged and unstaged changes)
 */
export async function getStatus(): Promise<string> {
  const { stdout } = await execa("git", ["status", "--short"], gitOpts);
  return stdout;
}

/**
 * Check if there are uncommitted changes
 */
export async function hasChanges(): Promise<boolean> {
  const status = await getStatus();
  return status.trim().length > 0;
}

/**
 * Stage all changes
 */
export async function stageAll(): Promise<void> {
  await execa("git", ["add", "-A"], gitOpts);
}

/**
 * Stage specific paths
 */
export async function stagePaths(filePaths: string[]): Promise<void> {
  await execa("git", ["add", ...filePaths], gitOpts);
}

/**
 * Commit staged changes
 */
export async function commit(message: string): Promise<string> {
  const { stdout } = await execa("git", ["commit", "-m", message], gitOpts);
  return stdout;
}

/**
 * Push to remote
 */
export async function push(remote = "origin", branch = "main"): Promise<void> {
  await execa("git", ["push", remote, branch], gitOpts);
}

/**
 * Pull from remote
 */
export async function pull(remote = "origin", branch = "main"): Promise<void> {
  await execa("git", ["fetch", remote], gitOpts);
  await execa("git", ["pull", remote, branch], gitOpts);
}

/**
 * Get recent commits
 */
export async function getLog(limit = 20, path?: string): Promise<GitCommit[]> {
  const args = [
    "log",
    `--max-count=${limit}`,
    "--format=%H|%h|%s|%aI|%an",
  ];
  
  if (path) {
    args.push("--follow", "--", path);
  }

  const { stdout } = await execa("git", args, gitOpts);
  
  if (!stdout.trim()) {
    return [];
  }

  return stdout.split("\n").filter(Boolean).map((line) => {
    const [hash, shortHash, message, dateStr, author] = line.split("|");
    return {
      hash,
      shortHash,
      message,
      date: new Date(dateStr),
      author,
    };
  });
}

/**
 * Get diff between commits
 */
export async function getDiffBetween(
  fromCommit: string,
  toCommit = "HEAD",
  path?: string
): Promise<string> {
  const args = ["diff", `${fromCommit}..${toCommit}`];
  if (path) {
    args.push("--", path);
  }
  const { stdout } = await execa("git", args, gitOpts);
  return stdout;
}

/**
 * Checkout a file from a specific commit
 */
export async function checkoutFile(commitHash: string, filePath: string): Promise<void> {
  await execa("git", ["checkout", commitHash, "--", filePath], gitOpts);
}

/**
 * Checkout all files from a specific commit
 */
export async function checkoutAll(commitHash: string): Promise<void> {
  await execa("git", ["checkout", commitHash, "--", "."], gitOpts);
}

/**
 * Revert the last commit
 */
export async function revertLast(): Promise<void> {
  await execa("git", ["revert", "--no-commit", "HEAD"], gitOpts);
}

/**
 * Get current branch name
 */
export async function getCurrentBranch(): Promise<string> {
  const { stdout } = await execa("git", ["branch", "--show-current"], gitOpts);
  return stdout.trim();
}

/**
 * Check if remote is configured
 */
export async function hasRemote(name = "origin"): Promise<boolean> {
  try {
    const { stdout } = await execa("git", ["remote", "get-url", name], gitOpts);
    return stdout.trim().length > 0;
  } catch {
    return false;
  }
}

/**
 * Get remote URL
 */
export async function getRemoteUrl(name = "origin"): Promise<string | null> {
  try {
    const { stdout } = await execa("git", ["remote", "get-url", name], gitOpts);
    return stdout.trim();
  } catch {
    return null;
  }
}

/**
 * Set remote URL
 */
export async function setRemoteUrl(url: string, name = "origin"): Promise<void> {
  const hasExisting = await hasRemote(name);
  if (hasExisting) {
    await execa("git", ["remote", "set-url", name, url], gitOpts);
  } else {
    await execa("git", ["remote", "add", name, url], gitOpts);
  }
}

/**
 * Initialize a new git repository
 */
export async function initRepo(): Promise<void> {
  await execa("git", ["init"], gitOpts);
}
