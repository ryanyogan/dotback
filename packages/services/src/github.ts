import { execa } from "execa";

/**
 * Check if GitHub CLI (gh) is installed
 */
export async function isGhInstalled(): Promise<boolean> {
  try {
    await execa("gh", ["--version"]);
    return true;
  } catch {
    return false;
  }
}

/**
 * Check if user is authenticated with GitHub CLI
 */
export async function isGhAuthenticated(): Promise<boolean> {
  try {
    await execa("gh", ["auth", "status"]);
    return true;
  } catch {
    return false;
  }
}

/**
 * Authenticate with GitHub CLI (opens browser)
 */
export async function ghLogin(): Promise<void> {
  await execa("gh", ["auth", "login", "--web"], { stdio: "inherit" });
}

/**
 * Get authenticated GitHub username
 */
export async function getGhUsername(): Promise<string | null> {
  try {
    const { stdout } = await execa("gh", ["api", "user", "--jq", ".login"]);
    return stdout.trim();
  } catch {
    return null;
  }
}

/**
 * Check if a repository exists
 */
export async function repoExists(owner: string, name: string): Promise<boolean> {
  try {
    await execa("gh", ["repo", "view", `${owner}/${name}`]);
    return true;
  } catch {
    return false;
  }
}

/**
 * Create a new private GitHub repository
 */
export async function createRepo(
  name: string,
  options: {
    description?: string;
    private?: boolean;
  } = {}
): Promise<string> {
  const args = ["repo", "create", name];
  
  if (options.private !== false) {
    args.push("--private");
  }
  
  if (options.description) {
    args.push("--description", options.description);
  }
  
  // Don't clone, we'll set up the remote manually
  args.push("--confirm");
  
  const { stdout } = await execa("gh", args);
  
  // Extract repo URL from output
  const match = stdout.match(/https:\/\/github\.com\/[^\s]+/);
  return match?.[0] ?? `https://github.com/${name}`;
}

/**
 * Get clone URL for a repository
 */
export async function getRepoCloneUrl(
  owner: string,
  name: string,
  useSSH = false
): Promise<string> {
  const field = useSSH ? "sshUrl" : "url";
  const jq = useSSH ? ".sshUrl" : ".url";
  const { stdout } = await execa(
    "gh",
    ["repo", "view", `${owner}/${name}`, "--json", field, "--jq", jq]
  );
  return stdout.trim();
}

/**
 * Clone a repository
 */
export async function cloneRepo(repoUrl: string, targetDir: string): Promise<void> {
  await execa("gh", ["repo", "clone", repoUrl, targetDir]);
}

/**
 * List user's repositories
 */
export async function listRepos(limit = 30): Promise<Array<{ name: string; description: string; private: boolean }>> {
  const { stdout } = await execa(
    "gh",
    ["repo", "list", "--json", "name,description,isPrivate", "--limit", String(limit)]
  );
  
  const repos = JSON.parse(stdout) as Array<{
    name: string;
    description: string | null;
    isPrivate: boolean;
  }>;
  
  return repos.map((r) => ({
    name: r.name,
    description: r.description ?? "",
    private: r.isPrivate,
  }));
}
