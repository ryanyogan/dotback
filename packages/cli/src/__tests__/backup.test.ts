import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

// Mock all external dependencies before importing
vi.mock("@dotback/core", async () => {
  const actual = await vi.importActual<typeof import("@dotback/core")>("@dotback/core");
  return {
    ...actual,
    getWatchPaths: vi.fn(),
    collapsePath: actual.collapsePath,
  };
});

vi.mock("@dotback/services/chezmoi", () => ({
  isChezmoiInitialized: vi.fn(),
  checkPathStatuses: vi.fn(),
  addPath: vi.fn(),
}));

vi.mock("@dotback/services/git", () => ({
  hasChanges: vi.fn(),
  stageAll: vi.fn(),
  commit: vi.fn(),
  push: vi.fn(),
}));

vi.mock("@dotback/services/packages", () => ({
  generatePackageLists: vi.fn(),
}));

vi.mock("@dotback/ui", () => ({
  intro: vi.fn(),
  outro: vi.fn(),
  cancel: vi.fn(),
  info: vi.fn(),
  success: vi.fn(),
  warn: vi.fn(),
  error: vi.fn(),
  message: vi.fn(),
  spinner: vi.fn(() => ({ start: vi.fn(), stop: vi.fn() })),
  confirm: vi.fn(),
  multiselect: vi.fn(),
  text: vi.fn(),
  tasks: vi.fn(),
  isCancel: vi.fn((v) => typeof v === "symbol"),
}));

import { backup } from "../commands/backup.js";
import { getWatchPaths } from "@dotback/core";
import * as chezmoi from "@dotback/services/chezmoi";
import * as git from "@dotback/services/git";
import * as packages from "@dotback/services/packages";
import * as ui from "@dotback/ui";

const mockGetWatchPaths = vi.mocked(getWatchPaths);
const mockChezmoi = vi.mocked(chezmoi);
const mockGit = vi.mocked(git);
const mockPackages = vi.mocked(packages);
const mockUi = vi.mocked(ui);

describe("backup command", () => {
  const mockExit = vi.spyOn(process, "exit").mockImplementation(() => {
    throw new Error("process.exit called");
  });

  beforeEach(() => {
    vi.clearAllMocks();
    mockChezmoi.isChezmoiInitialized.mockResolvedValue(true);
    mockGetWatchPaths.mockResolvedValue(["/home/user/.config/hypr"]);
    mockChezmoi.checkPathStatuses.mockResolvedValue([]);
    mockPackages.generatePackageLists.mockResolvedValue({ pacman: 100, aur: 20 });
    mockGit.hasChanges.mockResolvedValue(false);
  });

  afterEach(() => {
    mockExit.mockClear();
  });

  describe("initialization check", () => {
    it("should error if chezmoi is not initialized", async () => {
      mockChezmoi.isChezmoiInitialized.mockResolvedValue(false);

      await expect(backup()).rejects.toThrow("process.exit called");

      expect(mockUi.error).toHaveBeenCalledWith(
        "Dotback is not initialized. Run `dot init` first."
      );
    });

    it("should proceed if chezmoi is initialized", async () => {
      mockChezmoi.isChezmoiInitialized.mockResolvedValue(true);
      mockUi.confirm.mockResolvedValue(false);

      await backup();

      expect(mockUi.intro).toHaveBeenCalledWith("dotback backup");
    });
  });

  describe("packages only mode", () => {
    it("should only update package lists with --packages flag", async () => {
      await backup({ packagesOnly: true });

      expect(mockPackages.generatePackageLists).toHaveBeenCalled();
      expect(mockChezmoi.checkPathStatuses).not.toHaveBeenCalled();
      expect(mockUi.outro).toHaveBeenCalledWith("Package lists updated!");
    });
  });

  describe("no changes detected", () => {
    it("should show message when no changes found", async () => {
      mockChezmoi.checkPathStatuses.mockResolvedValue([
        {
          path: "/home/user/.config/hypr",
          displayPath: "~/.config/hypr",
          status: "synced",
          modifiedFiles: 0,
        },
      ]);
      mockUi.confirm.mockResolvedValue(false);

      await backup();

      expect(mockUi.info).toHaveBeenCalledWith("No changes detected in watched paths.");
    });

    it("should offer to update packages when no config changes", async () => {
      mockChezmoi.checkPathStatuses.mockResolvedValue([]);
      mockUi.confirm.mockResolvedValue(true);

      await backup();

      expect(mockUi.confirm).toHaveBeenCalledWith(
        expect.objectContaining({ message: "Update package lists anyway?" })
      );
      expect(mockPackages.generatePackageLists).toHaveBeenCalled();
    });
  });

  describe("backup with changes", () => {
    const modifiedPaths = [
      {
        path: "/home/user/.config/hypr",
        displayPath: "~/.config/hypr",
        status: "modified" as const,
        modifiedFiles: 3,
      },
      {
        path: "/home/user/.config/nvim",
        displayPath: "~/.config/nvim",
        status: "untracked" as const,
        modifiedFiles: 0,
      },
    ];

    beforeEach(() => {
      mockChezmoi.checkPathStatuses.mockResolvedValue(modifiedPaths);
    });

    it("should show multiselect for path selection", async () => {
      mockUi.multiselect.mockResolvedValue(["/home/user/.config/hypr"]);
      mockUi.confirm.mockResolvedValue(false); // Don't update packages
      mockUi.text.mockResolvedValue("test commit");
      mockGit.hasChanges.mockResolvedValue(true);
      mockUi.tasks.mockImplementation(async () => {});

      await backup();

      expect(mockUi.multiselect).toHaveBeenCalledWith(
        expect.objectContaining({
          message: "Select configs to backup:",
        })
      );
    });

    it("should backup all paths with --all flag", async () => {
      mockUi.text.mockResolvedValue("backup all");
      mockGit.hasChanges.mockResolvedValue(true);
      mockUi.tasks.mockImplementation(async () => {});

      await backup({ all: true });

      expect(mockUi.multiselect).not.toHaveBeenCalled();
      expect(mockUi.info).toHaveBeenCalledWith("Backing up all 2 changed paths");
    });

    it("should cancel when user cancels path selection", async () => {
      mockUi.multiselect.mockResolvedValue(Symbol("cancel"));
      mockUi.isCancel.mockReturnValue(true);

      await expect(backup()).rejects.toThrow("process.exit called");

      expect(mockUi.cancel).toHaveBeenCalled();
    });

    it("should push when --push flag is provided", async () => {
      mockUi.multiselect.mockResolvedValue(["/home/user/.config/hypr"]);
      mockUi.confirm.mockResolvedValue(false);
      mockUi.text.mockResolvedValue("test commit");
      mockGit.hasChanges.mockResolvedValue(true);
      mockUi.tasks.mockImplementation(async () => {});
      mockUi.isCancel.mockReturnValue(false);

      await backup({ push: true });

      expect(mockGit.push).toHaveBeenCalled();
    });
  });

  describe("commit flow", () => {
    it("should skip commit when no git changes", async () => {
      mockChezmoi.checkPathStatuses.mockResolvedValue([
        {
          path: "/home/user/.config/hypr",
          displayPath: "~/.config/hypr",
          status: "modified" as const,
          modifiedFiles: 1,
        },
      ]);
      mockUi.multiselect.mockResolvedValue(["/home/user/.config/hypr"]);
      mockUi.confirm.mockResolvedValue(false);
      mockGit.hasChanges.mockResolvedValue(false);
      mockUi.tasks.mockImplementation(async () => {});
      mockUi.isCancel.mockReturnValue(false);

      await backup();

      expect(mockUi.info).toHaveBeenCalledWith("No changes to commit.");
      expect(mockGit.commit).not.toHaveBeenCalled();
    });
  });
});
