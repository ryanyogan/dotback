import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

// Mock fs modules
vi.mock("node:fs/promises", () => ({
  mkdir: vi.fn(),
  writeFile: vi.fn(),
}));

vi.mock("node:fs", () => ({
  existsSync: vi.fn(),
}));

// Mock execa
vi.mock("execa", () => ({
  execa: vi.fn(),
}));

// Mock all external dependencies
vi.mock("@dotback/core", async () => {
  const actual = await vi.importActual<typeof import("@dotback/core")>("@dotback/core");
  return {
    ...actual,
    createDefaultConfig: vi.fn(),
    paths: {
      ...actual.paths,
      chezmoiDir: "/home/user/.local/share/chezmoi",
      chezmoiKey: "/home/user/.config/chezmoi/key.txt",
      chezmoiConfig: "/home/user/.config/chezmoi/chezmoi.toml",
    },
  };
});

vi.mock("@dotback/services/chezmoi", () => ({
  isChezmoiInitialized: vi.fn(),
  isChezmoiInstalled: vi.fn(),
  initChezmoi: vi.fn(),
}));

vi.mock("@dotback/services/git", () => ({
  isGitInstalled: vi.fn(),
  initRepo: vi.fn(),
  setRemoteUrl: vi.fn(),
  stageAll: vi.fn(),
  commit: vi.fn(),
}));

vi.mock("@dotback/services/github", () => ({
  isGhInstalled: vi.fn(),
  isGhAuthenticated: vi.fn(),
  ghLogin: vi.fn(),
  getGhUsername: vi.fn(),
  repoExists: vi.fn(),
  createRepo: vi.fn(),
  listRepos: vi.fn(),
}));

vi.mock("@dotback/ui", () => ({
  intro: vi.fn(),
  outro: vi.fn(),
  cancel: vi.fn(),
  info: vi.fn(),
  success: vi.fn(),
  warn: vi.fn(),
  error: vi.fn(),
  step: vi.fn(),
  note: vi.fn(),
  spinner: vi.fn(() => ({ start: vi.fn(), stop: vi.fn() })),
  confirm: vi.fn(),
  select: vi.fn(),
  text: vi.fn(),
  isCancel: vi.fn((v) => typeof v === "symbol"),
}));

import { init } from "../commands/init.js";
import { existsSync } from "node:fs";
import { createDefaultConfig } from "@dotback/core";
import * as chezmoi from "@dotback/services/chezmoi";
import * as git from "@dotback/services/git";
import * as github from "@dotback/services/github";
import * as ui from "@dotback/ui";

const mockExistsSync = vi.mocked(existsSync);
const mockCreateDefaultConfig = vi.mocked(createDefaultConfig);
const mockChezmoi = vi.mocked(chezmoi);
const mockGit = vi.mocked(git);
const mockGithub = vi.mocked(github);
const mockUi = vi.mocked(ui);

describe("init command", () => {
  const mockExit = vi.spyOn(process, "exit").mockImplementation(() => {
    throw new Error("process.exit called");
  });

  beforeEach(() => {
    vi.clearAllMocks();

    // Default: not initialized, all deps installed
    mockChezmoi.isChezmoiInitialized.mockResolvedValue(false);
    mockChezmoi.isChezmoiInstalled.mockResolvedValue(true);
    mockGit.isGitInstalled.mockResolvedValue(true);
    mockGithub.isGhInstalled.mockResolvedValue(true);
    mockGithub.isGhAuthenticated.mockResolvedValue(true);
    mockGithub.getGhUsername.mockResolvedValue("testuser");
    mockGithub.repoExists.mockResolvedValue(false);
    mockGithub.createRepo.mockResolvedValue("https://github.com/testuser/dotfiles");
    mockExistsSync.mockReturnValue(true);
    mockCreateDefaultConfig.mockResolvedValue(undefined);
  });

  afterEach(() => {
    mockExit.mockClear();
  });

  describe("already initialized", () => {
    it("should prompt for reinitialization when already initialized", async () => {
      mockChezmoi.isChezmoiInitialized.mockResolvedValue(true);
      mockUi.confirm.mockResolvedValue(false);

      await expect(init()).rejects.toThrow("process.exit called");

      expect(mockUi.confirm).toHaveBeenCalledWith(
        expect.objectContaining({
          message: "Dotback is already initialized. Reinitialize?",
        })
      );
    });

    it("should skip prompt with --force flag", async () => {
      mockChezmoi.isChezmoiInitialized.mockResolvedValue(true);
      mockUi.select
        .mockResolvedValueOnce("new")
        .mockResolvedValueOnce("desktop");
      mockUi.text.mockResolvedValue("dotfiles");
      mockUi.confirm.mockResolvedValue(false); // No encryption

      await init({ force: true });

      expect(mockUi.confirm).not.toHaveBeenCalledWith(
        expect.objectContaining({
          message: "Dotback is already initialized. Reinitialize?",
        })
      );
    });
  });

  describe("dependency checks", () => {
    it("should error when chezmoi is not installed", async () => {
      mockChezmoi.isChezmoiInstalled.mockResolvedValue(false);

      await expect(init()).rejects.toThrow("process.exit called");

      expect(mockUi.error).toHaveBeenCalledWith(
        expect.stringContaining("chezmoi")
      );
    });

    it("should error when git is not installed", async () => {
      mockGit.isGitInstalled.mockResolvedValue(false);

      await expect(init()).rejects.toThrow("process.exit called");

      expect(mockUi.error).toHaveBeenCalledWith(expect.stringContaining("git"));
    });

    it("should continue without gh CLI", async () => {
      mockGithub.isGhInstalled.mockResolvedValue(false);
      mockUi.select
        .mockResolvedValueOnce("new")
        .mockResolvedValueOnce("desktop");
      mockUi.text.mockResolvedValue("https://github.com/user/dotfiles.git");
      mockUi.confirm.mockResolvedValue(false);

      await init();

      expect(mockUi.warn).toHaveBeenCalledWith(
        expect.stringContaining("GitHub CLI (gh) not found")
      );
    });
  });

  describe("new repository setup", () => {
    it("should create new GitHub repo", async () => {
      mockUi.select
        .mockResolvedValueOnce("new")
        .mockResolvedValueOnce("desktop");
      mockUi.text.mockResolvedValue("dotfiles");
      mockUi.confirm.mockResolvedValue(false);

      await init();

      expect(mockGithub.createRepo).toHaveBeenCalledWith("dotfiles", {
        description: expect.any(String),
        private: true,
      });
    });

    it("should use existing repo when it exists", async () => {
      mockGithub.repoExists.mockResolvedValue(true);
      mockUi.select
        .mockResolvedValueOnce("new")
        .mockResolvedValueOnce("desktop");
      mockUi.text.mockResolvedValue("dotfiles");
      mockUi.confirm
        .mockResolvedValueOnce(true) // Use existing
        .mockResolvedValueOnce(false); // No encryption

      await init();

      expect(mockGithub.createRepo).not.toHaveBeenCalled();
    });

    it("should prompt for GitHub login when not authenticated", async () => {
      mockGithub.isGhAuthenticated.mockResolvedValue(false);
      mockUi.select
        .mockResolvedValueOnce("new")
        .mockResolvedValueOnce("desktop");
      mockUi.text.mockResolvedValue("dotfiles");
      mockUi.confirm
        .mockResolvedValueOnce(true) // Sign in
        .mockResolvedValueOnce(false); // No encryption

      await init();

      expect(mockGithub.ghLogin).toHaveBeenCalled();
    });
  });

  describe("existing repository setup", () => {
    it("should allow searching repos when authenticated", async () => {
      mockGithub.listRepos.mockResolvedValue([
        { name: "dotfiles", private: true, description: "My dotfiles" },
        { name: "config", private: false, description: "Configs" },
      ]);
      mockUi.select
        .mockResolvedValueOnce("existing")
        .mockResolvedValueOnce("search")
        .mockResolvedValueOnce("dotfiles")
        .mockResolvedValueOnce("laptop");
      mockUi.confirm.mockResolvedValue(false);

      await init();

      expect(mockGithub.listRepos).toHaveBeenCalled();
      expect(mockChezmoi.initChezmoi).toHaveBeenCalledWith(
        expect.stringContaining("dotfiles")
      );
    });

    it("should allow manual URL entry", async () => {
      mockUi.select
        .mockResolvedValueOnce("existing")
        .mockResolvedValueOnce("url")
        .mockResolvedValueOnce("desktop");
      mockUi.text.mockResolvedValue("https://github.com/user/configs.git");
      mockUi.confirm.mockResolvedValue(false);

      await init();

      expect(mockChezmoi.initChezmoi).toHaveBeenCalledWith(
        "https://github.com/user/configs.git"
      );
    });
  });

  describe("machine configuration", () => {
    it("should prompt for machine type", async () => {
      mockUi.select
        .mockResolvedValueOnce("new")
        .mockResolvedValueOnce("laptop");
      mockUi.text.mockResolvedValue("dotfiles");
      mockUi.confirm.mockResolvedValue(false);

      await init();

      expect(mockUi.select).toHaveBeenCalledWith(
        expect.objectContaining({
          message: "What type of machine is this?",
          options: expect.arrayContaining([
            expect.objectContaining({ value: "desktop" }),
            expect.objectContaining({ value: "laptop" }),
          ]),
        })
      );
    });
  });

  describe("encryption setup", () => {
    it("should prompt for encryption setup", async () => {
      mockUi.select
        .mockResolvedValueOnce("new")
        .mockResolvedValueOnce("desktop");
      mockUi.text.mockResolvedValue("dotfiles");
      mockUi.confirm.mockResolvedValue(true); // Setup encryption

      // Mock age not being installed
      const { execa } = await import("execa");
      vi.mocked(execa).mockRejectedValue(new Error("age not found"));

      await init();

      expect(mockUi.confirm).toHaveBeenCalledWith(
        expect.objectContaining({
          message: expect.stringContaining("age encryption"),
        })
      );
    });
  });

  describe("final steps", () => {
    it("should create default config", async () => {
      mockUi.select
        .mockResolvedValueOnce("new")
        .mockResolvedValueOnce("desktop");
      mockUi.text.mockResolvedValue("dotfiles");
      mockUi.confirm.mockResolvedValue(false);

      await init();

      expect(mockCreateDefaultConfig).toHaveBeenCalled();
    });

    it("should show completion message", async () => {
      mockUi.select
        .mockResolvedValueOnce("new")
        .mockResolvedValueOnce("desktop");
      mockUi.text.mockResolvedValue("dotfiles");
      mockUi.confirm.mockResolvedValue(false);

      await init();

      expect(mockUi.outro).toHaveBeenCalledWith(
        expect.stringContaining("dot backup")
      );
    });
  });
});
