import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

// Mock all external dependencies before importing
vi.mock("@dotback/core", async () => {
  const actual = await vi.importActual<typeof import("@dotback/core")>("@dotback/core");
  return {
    ...actual,
    expandPath: actual.expandPath,
    collapsePath: actual.collapsePath,
  };
});

vi.mock("@dotback/services/chezmoi", () => ({
  isChezmoiInitialized: vi.fn(),
  getManagedPaths: vi.fn(),
  getSourcePath: vi.fn(),
  apply: vi.fn(),
}));

vi.mock("@dotback/services/git", () => ({
  getLog: vi.fn(),
  pull: vi.fn(),
  revertLast: vi.fn(),
  stageAll: vi.fn(),
  commit: vi.fn(),
  checkoutFile: vi.fn(),
  checkoutAll: vi.fn(),
  getDiffBetween: vi.fn(),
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
  note: vi.fn(),
  spinner: vi.fn(() => ({ start: vi.fn(), stop: vi.fn() })),
  confirm: vi.fn(),
  select: vi.fn(),
  isCancel: vi.fn((v) => typeof v === "symbol"),
}));

import { restore } from "../commands/restore.js";
import * as chezmoi from "@dotback/services/chezmoi";
import * as git from "@dotback/services/git";
import * as ui from "@dotback/ui";

const mockChezmoi = vi.mocked(chezmoi);
const mockGit = vi.mocked(git);
const mockUi = vi.mocked(ui);

describe("restore command", () => {
  const mockExit = vi.spyOn(process, "exit").mockImplementation(() => {
    throw new Error("process.exit called");
  });

  const mockCommits = [
    {
      hash: "abc123def456",
      shortHash: "abc123d",
      message: "backup: hypr config",
      date: new Date("2024-01-15T10:00:00"),
      author: "user",
    },
    {
      hash: "def456ghi789",
      shortHash: "def456g",
      message: "backup: nvim config",
      date: new Date("2024-01-14T09:00:00"),
      author: "user",
    },
  ];

  beforeEach(() => {
    vi.clearAllMocks();
    mockChezmoi.isChezmoiInitialized.mockResolvedValue(true);
    mockGit.getLog.mockResolvedValue(mockCommits);
  });

  afterEach(() => {
    mockExit.mockClear();
  });

  describe("initialization check", () => {
    it("should error if chezmoi is not initialized", async () => {
      mockChezmoi.isChezmoiInitialized.mockResolvedValue(false);

      await expect(restore()).rejects.toThrow("process.exit called");

      expect(mockUi.error).toHaveBeenCalledWith(
        "Dotback is not initialized. Run `dot init` first."
      );
    });
  });

  describe("remote fetch", () => {
    it("should pull from remote with --remote flag", async () => {
      mockUi.select.mockResolvedValue(Symbol("cancel"));
      mockUi.isCancel.mockReturnValue(true);

      await expect(restore({ remote: true })).rejects.toThrow("process.exit called");

      expect(mockGit.pull).toHaveBeenCalled();
    });
  });

  describe("list mode", () => {
    it("should show history with --list flag", async () => {
      await restore({ list: true });

      expect(mockGit.getLog).toHaveBeenCalledWith(20);
      expect(mockUi.message).toHaveBeenCalled();
      expect(mockUi.outro).toHaveBeenCalledWith(
        "Use `dot restore <path>` to restore a specific config"
      );
    });

    it("should show message when no history found", async () => {
      mockGit.getLog.mockResolvedValue([]);

      await restore({ list: true });

      expect(mockUi.info).toHaveBeenCalledWith("No backup history found.");
    });
  });

  describe("undo last backup", () => {
    it("should revert last commit with --last flag", async () => {
      mockGit.getLog.mockResolvedValue([mockCommits[0]]);
      mockUi.confirm.mockResolvedValue(true);
      mockUi.isCancel.mockReturnValue(false);

      await restore({ last: true });

      expect(mockGit.revertLast).toHaveBeenCalled();
      expect(mockChezmoi.apply).toHaveBeenCalled();
      expect(mockGit.commit).toHaveBeenCalledWith(
        expect.stringContaining("revert: undo")
      );
      expect(mockUi.outro).toHaveBeenCalledWith("Last backup has been undone!");
    });

    it("should cancel when user declines revert", async () => {
      mockGit.getLog.mockResolvedValue([mockCommits[0]]);
      mockUi.confirm.mockResolvedValue(false);

      await expect(restore({ last: true })).rejects.toThrow("process.exit called");

      expect(mockUi.cancel).toHaveBeenCalled();
      expect(mockGit.revertLast).not.toHaveBeenCalled();
    });

    it("should error when no backups exist", async () => {
      mockGit.getLog.mockResolvedValue([]);

      await expect(restore({ last: true })).rejects.toThrow("process.exit called");

      expect(mockUi.error).toHaveBeenCalledWith("No backups found to undo.");
    });
  });

  describe("interactive mode", () => {
    it("should show action selection menu", async () => {
      mockUi.select.mockResolvedValue(Symbol("cancel"));
      mockUi.isCancel.mockReturnValue(true);

      await expect(restore()).rejects.toThrow("process.exit called");

      expect(mockUi.select).toHaveBeenCalledWith(
        expect.objectContaining({
          message: "What would you like to restore?",
          options: expect.arrayContaining([
            expect.objectContaining({ value: "specific" }),
            expect.objectContaining({ value: "full" }),
            expect.objectContaining({ value: "undo" }),
          ]),
        })
      );
    });

    it("should handle undo selection", async () => {
      mockUi.select.mockResolvedValue("undo");
      mockGit.getLog.mockResolvedValue([mockCommits[0]]);
      mockUi.confirm.mockResolvedValue(true);
      mockUi.isCancel.mockReturnValue(false);

      await restore();

      expect(mockGit.revertLast).toHaveBeenCalled();
    });
  });

  describe("full rollback", () => {
    it("should restore all configs to selected version", async () => {
      mockUi.select
        .mockResolvedValueOnce("full")
        .mockResolvedValueOnce("abc123def456");
      mockUi.confirm.mockResolvedValue(true);
      mockUi.isCancel.mockReturnValue(false);

      await restore();

      expect(mockUi.warn).toHaveBeenCalledWith(
        "This will restore ALL configs to a previous state!"
      );
      expect(mockGit.checkoutAll).toHaveBeenCalledWith("abc123def456");
      expect(mockChezmoi.apply).toHaveBeenCalled();
      expect(mockUi.outro).toHaveBeenCalledWith("All configs restored!");
    });

    it("should cancel when user declines confirmation", async () => {
      mockUi.select
        .mockResolvedValueOnce("full")
        .mockResolvedValueOnce("abc123def456");
      mockUi.confirm.mockResolvedValue(false);

      await expect(restore()).rejects.toThrow("process.exit called");

      expect(mockGit.checkoutAll).not.toHaveBeenCalled();
    });
  });

  describe("specific path restore", () => {
    it("should restore specific path from command line", async () => {
      mockChezmoi.getSourcePath.mockResolvedValue("/path/to/source");
      mockGit.getLog.mockResolvedValue(mockCommits);
      mockUi.select.mockResolvedValue("abc123def456");
      mockUi.confirm
        .mockResolvedValueOnce(false) // Don't preview
        .mockResolvedValueOnce(true); // Apply restore
      mockUi.isCancel.mockReturnValue(false);

      await restore({ path: "~/.config/hypr" });

      expect(mockChezmoi.getSourcePath).toHaveBeenCalled();
      expect(mockGit.checkoutFile).toHaveBeenCalledWith(
        "abc123def456",
        "/path/to/source"
      );
      expect(mockChezmoi.apply).toHaveBeenCalled();
    });

    it("should error when path is not tracked", async () => {
      mockChezmoi.getSourcePath.mockResolvedValue(null);

      await expect(restore({ path: "~/.config/unknown" })).rejects.toThrow(
        "process.exit called"
      );

      expect(mockUi.error).toHaveBeenCalledWith(
        expect.stringContaining("Path not tracked")
      );
    });

    it("should show diff preview when requested", async () => {
      mockChezmoi.getSourcePath.mockResolvedValue("/path/to/source");
      mockGit.getLog.mockResolvedValue(mockCommits);
      mockGit.getDiffBetween.mockResolvedValue("+added line\n-removed line");
      mockUi.select.mockResolvedValue("abc123def456");
      mockUi.confirm
        .mockResolvedValueOnce(true) // Preview
        .mockResolvedValueOnce(true); // Apply
      mockUi.isCancel.mockReturnValue(false);

      await restore({ path: "~/.config/hypr" });

      expect(mockGit.getDiffBetween).toHaveBeenCalled();
      expect(mockUi.note).toHaveBeenCalled();
    });
  });
});
