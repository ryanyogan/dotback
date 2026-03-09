import { execa } from "execa";
import { writeFile, readFile, mkdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import { paths, type PackageCounts } from "@dotback/core";

/**
 * Check if pacman is available (Arch Linux)
 */
export async function isPacmanAvailable(): Promise<boolean> {
  try {
    await execa("pacman", ["--version"]);
    return true;
  } catch {
    return false;
  }
}

/**
 * Check if yay is available (AUR helper)
 */
export async function isYayAvailable(): Promise<boolean> {
  try {
    await execa("yay", ["--version"]);
    return true;
  } catch {
    return false;
  }
}

/**
 * Get list of explicitly installed native packages
 */
export async function getNativePackages(): Promise<string[]> {
  try {
    const { stdout } = await execa("pacman", ["-Qqen"]);
    return stdout.split("\n").filter(Boolean);
  } catch {
    return [];
  }
}

/**
 * Get list of explicitly installed AUR/foreign packages
 */
export async function getAurPackages(): Promise<string[]> {
  try {
    const { stdout } = await execa("pacman", ["-Qqem"]);
    return stdout.split("\n").filter(Boolean);
  } catch {
    return [];
  }
}

/**
 * Generate and save package lists
 */
export async function generatePackageLists(): Promise<PackageCounts> {
  // Ensure directory exists
  if (!existsSync(paths.packagesDir)) {
    await mkdir(paths.packagesDir, { recursive: true });
  }

  // Get packages in parallel
  const [nativePackages, aurPackages] = await Promise.all([
    getNativePackages(),
    getAurPackages(),
  ]);

  // Write lists
  await Promise.all([
    writeFile(paths.pacmanList, nativePackages.join("\n") + "\n", "utf-8"),
    writeFile(paths.aurList, aurPackages.join("\n") + "\n", "utf-8"),
  ]);

  return {
    pacman: nativePackages.length,
    aur: aurPackages.length,
  };
}

/**
 * Read saved package lists
 */
export async function readPackageLists(): Promise<{ pacman: string[]; aur: string[] }> {
  const result = { pacman: [] as string[], aur: [] as string[] };

  try {
    if (existsSync(paths.pacmanList)) {
      const content = await readFile(paths.pacmanList, "utf-8");
      result.pacman = content.split("\n").filter(Boolean);
    }
  } catch {
    // Ignore read errors
  }

  try {
    if (existsSync(paths.aurList)) {
      const content = await readFile(paths.aurList, "utf-8");
      result.aur = content.split("\n").filter(Boolean);
    }
  } catch {
    // Ignore read errors
  }

  return result;
}

/**
 * Install packages from saved lists
 */
export async function installFromLists(options: {
  pacman?: boolean;
  aur?: boolean;
  onProgress?: (message: string) => void;
}): Promise<void> {
  const lists = await readPackageLists();

  if (options.pacman && lists.pacman.length > 0) {
    options.onProgress?.(`Installing ${lists.pacman.length} native packages...`);
    await execa("sudo", ["pacman", "-S", "--needed", "--noconfirm", ...lists.pacman]);
  }

  if (options.aur && lists.aur.length > 0) {
    if (!(await isYayAvailable())) {
      throw new Error("yay is not installed. Install it first to install AUR packages.");
    }
    options.onProgress?.(`Installing ${lists.aur.length} AUR packages...`);
    await execa("yay", ["-S", "--needed", "--noconfirm", ...lists.aur]);
  }
}

/**
 * Compare current packages with saved lists
 */
export async function comparePackages(): Promise<{
  added: { pacman: string[]; aur: string[] };
  removed: { pacman: string[]; aur: string[] };
}> {
  const [current, saved] = await Promise.all([
    Promise.all([getNativePackages(), getAurPackages()]),
    readPackageLists(),
  ]);

  const [currentPacman, currentAur] = current;
  const savedPacman = new Set(saved.pacman);
  const savedAur = new Set(saved.aur);
  const currentPacmanSet = new Set(currentPacman);
  const currentAurSet = new Set(currentAur);

  return {
    added: {
      pacman: currentPacman.filter((p) => !savedPacman.has(p)),
      aur: currentAur.filter((p) => !savedAur.has(p)),
    },
    removed: {
      pacman: saved.pacman.filter((p) => !currentPacmanSet.has(p)),
      aur: saved.aur.filter((p) => !currentAurSet.has(p)),
    },
  };
}
