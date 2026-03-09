import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

// Mock all external dependencies before importing
vi.mock("@dotback/core", async () => {
  const actual = await vi.importActual<typeof import("@dotback/core")>("@dotback/core");
  return {
    ...actual,
    getWatchPaths: vi.fn(),
    paths: {
      ...actual.paths,
      chezmoiDir: "/home/user/.local/share/chezmoi",
    },
  };
});

vi.mock("@dotback/services/chezmoi", () => ({
  isChezmoiInitialized: vi.fn(),
  checkPathStatuses: vi.fn(),
}));

vi.mock("@dotback/services/git", () => ({
  getLog: vi.fn(),
  getRemoteUrl: vi.fn(),
  getCurrentBranch: vi.fn(),
}));

vi.mock("@dotback/services/packages", () => ({
  comparePackages: vi.fn(),
}));

vi.mock("@dotback/ui", () => ({
  intro: vi.fn(),
  outro: vi.fn(),
  error: vi.fn(),
  message: vi.fn(),
  note: vi.fn(),
  spinner: vi.fn(() => ({ start: vi.fn(), stop: vi.fn() })),
}));

import { status } from "../commands/status.js";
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

describe("status command", () => {
  const mockExit = vi.spyOn(process, "exit").mockImplementation(() => {
    throw new Error("process.exit called");
  });

  beforeEach(() => {
    vi.clearAllMocks();
    mockChezmoi.isChezmoiInitialized.mockResolvedValue(true);
    mockGetWatchPaths.mockResolvedValue(["/home/user/.config/hypr"]);
    mockGit.getLog.mockResolvedValue([]);
    mockGit.getRemoteUrl.mockResolvedValue("https://github.com/user/dotfiles.git");
    mockGit.getCurrentBranch.mockResolvedValue("main");
    mockChezmoi.checkPathStatuses.mockResolvedValue([]);
    mockPackages.comparePackages.mockResolvedValue({
      added: { pacman: [], aur: [] },
      removed: { pacman: [], aur: [] },
    });
  });

  afterEach(() => {
    mockExit.mockClear();
  });

  describe("initialization check", () => {
    it("should error if chezmoi is not initialized", async () => {
      mockChezmoi.isChezmoiInitialized.mockResolvedValue(false);

      await expect(status()).rejects.toThrow("process.exit called");

      expect(mockUi.error).toHaveBeenCalledWith(
        "Dotback is not initialized. Run `dot init` first."
      );
    });
  });

  describe("repository info", () => {
    it("should display repository information", async () => {
      await status();

      expect(mockUi.message).toHaveBeenCalledWith(expect.stringContaining("Repository"));
      expect(mockUi.message).toHaveBeenCalledWith(
        expect.stringContaining("github.com/user/dotfiles")
      );
      expect(mockUi.message).toHaveBeenCalledWith(expect.stringContaining("main"));
    });

    it("should show 'not configured' for missing remote", async () => {
      mockGit.getRemoteUrl.mockResolvedValue(null);

      await status();

      expect(mockUi.message).toHaveBeenCalledWith(
        expect.stringContaining("not configured")
      );
    });
  });

  describe("last backup info", () => {
    it("should display last backup when available", async () => {
      mockGit.getLog.mockResolvedValue([
        {
          hash: "abc123",
          shortHash: "abc123d",
          message: "backup: hypr config",
          date: new Date(),
          author: "user",
        },
      ]);

      await status();

      expect(mockUi.message).toHaveBeenCalledWith(expect.stringContaining("Last Backup"));
    });
  });

  describe("path statuses", () => {
    it("should display synced paths", async () => {
      mockChezmoi.checkPathStatuses.mockResolvedValue([
        {
          path: "/home/user/.config/hypr",
          displayPath: "~/.config/hypr",
          status: "synced",
          modifiedFiles: 0,
        },
      ]);

      await status();

      expect(mockUi.message).toHaveBeenCalledWith(expect.stringContaining("~/.config/hypr"));
    });

    it("should display modified paths with file count", async () => {
      mockChezmoi.checkPathStatuses.mockResolvedValue([
        {
          path: "/home/user/.config/nvim",
          displayPath: "~/.config/nvim",
          status: "modified",
          modifiedFiles: 5,
        },
      ]);

      await status();

      expect(mockUi.message).toHaveBeenCalledWith(expect.stringContaining("5 files"));
    });

    it("should display untracked paths", async () => {
      mockChezmoi.checkPathStatuses.mockResolvedValue([
        {
          path: "/home/user/.config/new",
          displayPath: "~/.config/new",
          status: "untracked",
          modifiedFiles: 0,
        },
      ]);

      await status();

      expect(mockUi.message).toHaveBeenCalledWith(expect.stringContaining("untracked"));
    });

    it("should display missing paths", async () => {
      mockChezmoi.checkPathStatuses.mockResolvedValue([
        {
          path: "/home/user/.config/removed",
          displayPath: "~/.config/removed",
          status: "missing",
          modifiedFiles: 0,
        },
      ]);

      await status();

      expect(mockUi.message).toHaveBeenCalledWith(expect.stringContaining("missing"));
    });
  });

  describe("package changes", () => {
    it("should display package changes when present", async () => {
      mockPackages.comparePackages.mockResolvedValue({
        added: { pacman: ["vim", "git"], aur: ["yay"] },
        removed: { pacman: ["nano"], aur: [] },
      });

      await status();

      expect(mockUi.message).toHaveBeenCalledWith(expect.stringContaining("Package Changes"));
      expect(mockUi.message).toHaveBeenCalledWith(expect.stringContaining("2 new native"));
      expect(mockUi.message).toHaveBeenCalledWith(expect.stringContaining("1 new AUR"));
      expect(mockUi.message).toHaveBeenCalledWith(expect.stringContaining("1 removed native"));
    });

    it("should not show package section when no changes", async () => {
      mockPackages.comparePackages.mockResolvedValue({
        added: { pacman: [], aur: [] },
        removed: { pacman: [], aur: [] },
      });

      await status();

      // Should show summary section but not package changes
      expect(mockUi.message).toHaveBeenCalledWith(expect.stringContaining("Summary"));
    });

    it("should handle package comparison errors gracefully", async () => {
      mockPackages.comparePackages.mockRejectedValue(new Error("File not found"));

      await status();

      // Should not throw, just skip package section
      expect(mockUi.outro).toHaveBeenCalled();
    });
  });

  describe("suggestions", () => {
    it("should suggest backup when changes exist", async () => {
      mockChezmoi.checkPathStatuses.mockResolvedValue([
        {
          path: "/home/user/.config/hypr",
          displayPath: "~/.config/hypr",
          status: "modified",
          modifiedFiles: 1,
        },
      ]);

      await status();

      expect(mockUi.note).toHaveBeenCalledWith(
        "Run `dot backup` to backup your changes",
        "Next step"
      );
    });

    it("should show synced message when everything is up to date", async () => {
      mockChezmoi.checkPathStatuses.mockResolvedValue([
        {
          path: "/home/user/.config/hypr",
          displayPath: "~/.config/hypr",
          status: "synced",
          modifiedFiles: 0,
        },
      ]);

      await status();

      expect(mockUi.outro).toHaveBeenCalledWith("Everything is synced!");
    });
  });
});
