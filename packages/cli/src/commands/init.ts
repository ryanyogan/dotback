import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { execa } from "execa";
import { paths } from "@dotback/core";
import { createDefaultConfig } from "@dotback/core";
import * as chezmoi from "@dotback/services/chezmoi";
import * as git from "@dotback/services/git";
import * as github from "@dotback/services/github";
import * as ui from "@dotback/ui";

interface InitOptions {
  force?: boolean;
}

export async function init(options: InitOptions = {}): Promise<void> {
  ui.intro("dotback init");

  // Check if already initialized
  if (await chezmoi.isChezmoiInitialized()) {
    if (!options.force) {
      const shouldContinue = await ui.confirm({
        message: "Dotback is already initialized. Reinitialize?",
        initialValue: false,
      });

      if (ui.isCancel(shouldContinue) || !shouldContinue) {
        ui.cancel();
        process.exit(0);
      }
    }
  }

  // Check dependencies
  const s = ui.spinner();
  s.start("Checking dependencies...");

  const [hasChezmoi, hasGit, hasGh] = await Promise.all([
    chezmoi.isChezmoiInstalled(),
    git.isGitInstalled(),
    github.isGhInstalled(),
  ]);

  const missing: string[] = [];
  if (!hasChezmoi) missing.push("chezmoi");
  if (!hasGit) missing.push("git");

  if (missing.length > 0) {
    s.stop("Missing dependencies");
    ui.error(`Missing required dependencies: ${missing.join(", ")}`);
    ui.note(`Install with: yay -S ${missing.join(" ")}`, "Installation");
    process.exit(1);
  }

  s.stop("Dependencies OK");

  // Determine setup method
  const setupMethod = await ui.select({
    message: "How would you like to set up dotback?",
    options: [
      {
        value: "new" as const,
        label: "Create new dotfiles repository",
        hint: "Set up a fresh repo for your configs",
      },
      {
        value: "existing" as const,
        label: "Use existing repository",
        hint: "Clone from an existing dotfiles repo",
      },
    ],
  });

  if (ui.isCancel(setupMethod)) {
    ui.cancel();
    process.exit(0);
  }

  if (setupMethod === "new") {
    await setupNewRepo(hasGh);
  } else {
    await setupExistingRepo(hasGh);
  }

  // Machine configuration
  const machineType = await ui.select({
    message: "What type of machine is this?",
    options: [
      { value: "desktop" as const, label: "Desktop", hint: "Multiple monitors, dedicated GPU" },
      { value: "laptop" as const, label: "Laptop", hint: "Built-in display, portable" },
    ],
  });

  if (ui.isCancel(machineType)) {
    ui.cancel();
    process.exit(0);
  }

  // Create chezmoi config template
  await createChezmoiConfig(machineType);

  // Set up age encryption
  const setupEncryption = await ui.confirm({
    message: "Set up age encryption for secrets (SSH keys, etc.)?",
    initialValue: true,
  });

  if (!ui.isCancel(setupEncryption) && setupEncryption) {
    await setupAgeEncryption();
  }

  // Create default dotback config
  s.start("Creating configuration...");
  await createDefaultConfig();
  s.stop("Configuration created");

  // Summary
  ui.note(
    `Repository: ${paths.chezmoiDir}\n` +
    `Machine type: ${machineType}\n` +
    `Encryption: ${setupEncryption ? "enabled" : "disabled"}`,
    "Setup complete"
  );

  ui.outro("Run `dot backup` to start backing up your configs!");
}

async function setupNewRepo(hasGh: boolean): Promise<void> {
  let repoUrl: string;

  if (hasGh) {
    // Check if authenticated
    const isAuth = await github.isGhAuthenticated();

    if (!isAuth) {
      ui.info("GitHub CLI found but not authenticated.");
      const shouldLogin = await ui.confirm({
        message: "Sign in to GitHub now?",
        initialValue: true,
      });

      if (ui.isCancel(shouldLogin)) {
        ui.cancel();
        process.exit(0);
      }

      if (shouldLogin) {
        ui.step("Opening browser for GitHub authentication...");
        await github.ghLogin();
      } else {
        // Fall back to manual URL entry
        repoUrl = await getManualRepoUrl();
        await initWithUrl(repoUrl);
        return;
      }
    }

    // Get username
    const username = await github.getGhUsername();
    if (!username) {
      ui.error("Could not get GitHub username");
      process.exit(1);
    }

    // Repo name
    const repoName = await ui.text({
      message: "Repository name:",
      placeholder: "dotfiles",
      defaultValue: "dotfiles",
      validate: (value) => {
        if (!value) return "Repository name is required";
        if (!/^[a-zA-Z0-9_.-]+$/.test(value)) {
          return "Invalid repository name";
        }
        return undefined;
      },
    });

    if (ui.isCancel(repoName)) {
      ui.cancel();
      process.exit(0);
    }

    // Check if repo exists
    const exists = await github.repoExists(username, repoName);

    if (exists) {
      const useExisting = await ui.confirm({
        message: `Repository ${username}/${repoName} already exists. Use it?`,
        initialValue: true,
      });

      if (ui.isCancel(useExisting)) {
        ui.cancel();
        process.exit(0);
      }

      if (useExisting) {
        repoUrl = `https://github.com/${username}/${repoName}.git`;
        await initWithUrl(repoUrl);
        return;
      } else {
        // Ask for different name
        const newName = await ui.text({
          message: "Enter a different repository name:",
          validate: (value) => {
            if (!value) return "Repository name is required";
            return undefined;
          },
        });

        if (ui.isCancel(newName)) {
          ui.cancel();
          process.exit(0);
        }

        repoUrl = await createGitHubRepo(newName);
      }
    } else {
      repoUrl = await createGitHubRepo(repoName);
    }
  } else {
    // No gh CLI - manual setup
    ui.warn("GitHub CLI (gh) not found. Manual repository setup required.");
    ui.note(
      "Install gh for automatic repo creation:\n  yay -S github-cli",
      "Tip"
    );

    repoUrl = await getManualRepoUrl();
  }

  await initWithUrl(repoUrl);
}

async function createGitHubRepo(name: string): Promise<string> {
  const s = ui.spinner();
  s.start(`Creating private repository: ${name}...`);

  try {
    const url = await github.createRepo(name, {
      description: "Personal dotfiles managed by dotback",
      private: true,
    });
    s.stop(`Repository created: ${url}`);
    return url.endsWith(".git") ? url : `${url}.git`;
  } catch (error) {
    s.stop("Failed to create repository");
    throw error;
  }
}

async function setupExistingRepo(hasGh: boolean): Promise<void> {
  let repoUrl: string;

  if (hasGh && (await github.isGhAuthenticated())) {
    const method = await ui.select({
      message: "How would you like to specify the repository?",
      options: [
        { value: "search" as const, label: "Search my repositories" },
        { value: "url" as const, label: "Enter URL manually" },
      ],
    });

    if (ui.isCancel(method)) {
      ui.cancel();
      process.exit(0);
    }

    if (method === "search") {
      const s = ui.spinner();
      s.start("Fetching repositories...");
      const repos = await github.listRepos(50);
      s.stop(`Found ${repos.length} repositories`);

      const dotfileRepos = repos.filter(
        (r) =>
          r.name.toLowerCase().includes("dot") ||
          r.name.toLowerCase().includes("config") ||
          r.description?.toLowerCase().includes("dotfile")
      );

      const reposToShow = dotfileRepos.length > 0 ? dotfileRepos : repos.slice(0, 20);

      const selected = await ui.select({
        message: "Select repository:",
        options: reposToShow.map((r) => ({
          value: r.name,
          label: r.name,
          hint: r.private ? "private" : "public",
        })),
      });

      if (ui.isCancel(selected)) {
        ui.cancel();
        process.exit(0);
      }

      const username = await github.getGhUsername();
      repoUrl = `https://github.com/${username}/${selected}.git`;
    } else {
      repoUrl = await getManualRepoUrl();
    }
  } else {
    repoUrl = await getManualRepoUrl();
  }

  await initWithUrl(repoUrl);
}

async function getManualRepoUrl(): Promise<string> {
  const url = await ui.text({
    message: "Enter repository URL:",
    placeholder: "https://github.com/username/dotfiles.git",
    validate: (value) => {
      if (!value) return "Repository URL is required";
      return undefined;
    },
  });

  if (ui.isCancel(url)) {
    ui.cancel();
    process.exit(0);
  }

  return url;
}

async function initWithUrl(repoUrl: string): Promise<void> {
  const s = ui.spinner();
  s.start("Initializing chezmoi...");

  try {
    // Ensure parent directory exists
    const parentDir = dirname(paths.chezmoiDir);
    if (!existsSync(parentDir)) {
      await mkdir(parentDir, { recursive: true });
    }

    // Initialize chezmoi
    await chezmoi.initChezmoi(repoUrl);
    s.stop("Chezmoi initialized");
  } catch (error) {
    s.stop("Initialization failed");
    
    // If repo is empty, we need to set it up manually
    if (String(error).includes("empty repository")) {
      ui.info("Repository is empty. Setting up initial structure...");
      await setupEmptyRepo(repoUrl);
    } else {
      throw error;
    }
  }
}

async function setupEmptyRepo(repoUrl: string): Promise<void> {
  const s = ui.spinner();
  
  // Create directory
  if (!existsSync(paths.chezmoiDir)) {
    await mkdir(paths.chezmoiDir, { recursive: true });
  }

  s.start("Setting up repository...");

  // Init git
  await git.initRepo();
  await git.setRemoteUrl(repoUrl);

  // Create initial files
  await writeFile(
    `${paths.chezmoiDir}/README.md`,
    "# Dotfiles\n\nManaged by [dotback](https://github.com/dotback) using chezmoi.\n",
    "utf-8"
  );

  await writeFile(
    `${paths.chezmoiDir}/.gitignore`,
    "key.txt\n*.age\n",
    "utf-8"
  );

  // Initial commit
  await git.stageAll();
  await git.commit("Initial commit");

  // Push
  try {
    await execa("git", ["push", "-u", "origin", "main"], { cwd: paths.chezmoiDir });
  } catch {
    // Try with master branch
    await execa("git", ["branch", "-M", "main"], { cwd: paths.chezmoiDir });
    await execa("git", ["push", "-u", "origin", "main"], { cwd: paths.chezmoiDir });
  }

  s.stop("Repository setup complete");
}

async function createChezmoiConfig(machineType: string): Promise<void> {
  const configContent = `[data]
  hostname = "{{ .chezmoi.hostname }}"
  machine_type = "${machineType}"
`;

  await writeFile(
    `${paths.chezmoiDir}/.chezmoi.toml.tmpl`,
    configContent,
    "utf-8"
  );
}

async function setupAgeEncryption(): Promise<void> {
  const s = ui.spinner();
  s.start("Setting up age encryption...");

  // Check if age is installed
  try {
    await execa`age --version`;
  } catch {
    s.stop("age not installed");
    ui.warn("age is not installed. Install with: yay -S age");
    return;
  }

  // Create config directory
  const configDir = dirname(paths.chezmoiKey);
  if (!existsSync(configDir)) {
    await mkdir(configDir, { recursive: true });
  }

  // Generate key if doesn't exist
  if (!existsSync(paths.chezmoiKey)) {
    const { stdout } = await execa("age-keygen", ["-o", paths.chezmoiKey]);
    const pubKeyMatch = stdout.match(/Public key: (age1[a-z0-9]+)/);
    const pubKey = pubKeyMatch?.[1];

    if (pubKey) {
      // Update chezmoi config
      const chezmoiConfigContent = `encryption = "age"
[age]
  identity = "${paths.chezmoiKey}"
  recipient = "${pubKey}"
`;
      await writeFile(paths.chezmoiConfig, chezmoiConfigContent, "utf-8");
      
      s.stop("Encryption configured");
      ui.note(
        `Public key: ${pubKey}\n\n` +
        `IMPORTANT: Backup your private key!\n` +
        `Location: ${paths.chezmoiKey}\n\n` +
        `Store it securely in 1Password or similar.`,
        "Age Encryption"
      );
    }
  } else {
    s.stop("Encryption already configured");
  }
}
