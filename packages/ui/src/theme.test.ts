import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock fs modules
vi.mock("node:fs/promises", () => ({
  readFile: vi.fn(),
}));

vi.mock("node:fs", () => ({
  existsSync: vi.fn(),
}));

import { readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { loadTheme, clearThemeCache, getColors } from "./theme.js";

const mockReadFile = vi.mocked(readFile);
const mockExistsSync = vi.mocked(existsSync);

describe("theme", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    clearThemeCache();
  });

  describe("loadTheme", () => {
    it("should return defaults when theme file does not exist", async () => {
      mockExistsSync.mockReturnValue(false);

      const theme = await loadTheme();

      expect(theme.background).toBe("#1e1e2e");
      expect(theme.foreground).toBe("#cdd6f4");
      expect(theme.accent).toBe("#89b4fa");
    });

    it("should parse valid theme file", async () => {
      mockExistsSync.mockReturnValue(true);
      mockReadFile.mockResolvedValue(`
background = "#282828"
foreground = "#ebdbb2"
accent = "#fabd2f"
color0 = "#282828"
color1 = "#cc241d"
color2 = "#98971a"
color3 = "#d79921"
color4 = "#458588"
color5 = "#b16286"
color6 = "#689d6a"
color7 = "#a89984"
color8 = "#928374"
`);

      const theme = await loadTheme();

      expect(theme.background).toBe("#282828");
      expect(theme.foreground).toBe("#ebdbb2");
      expect(theme.accent).toBe("#fabd2f");
    });

    it("should cache theme after first load", async () => {
      mockExistsSync.mockReturnValue(true);
      mockReadFile.mockResolvedValue(`
background = "#282828"
foreground = "#ebdbb2"
`);

      const theme1 = await loadTheme();
      const theme2 = await loadTheme();

      expect(mockReadFile).toHaveBeenCalledTimes(1);
      expect(theme1).toBe(theme2);
    });

    it("should return defaults on parse error", async () => {
      mockExistsSync.mockReturnValue(true);
      mockReadFile.mockResolvedValue("invalid toml { }");

      const theme = await loadTheme();

      expect(theme.background).toBe("#1e1e2e");
    });

    it("should return defaults on read error", async () => {
      mockExistsSync.mockReturnValue(true);
      mockReadFile.mockRejectedValue(new Error("EACCES"));

      const theme = await loadTheme();

      expect(theme.background).toBe("#1e1e2e");
    });
  });

  describe("clearThemeCache", () => {
    it("should clear cached theme", async () => {
      mockExistsSync.mockReturnValue(true);
      mockReadFile.mockResolvedValue(`background = "#111111"`);

      await loadTheme();
      clearThemeCache();

      mockReadFile.mockResolvedValue(`background = "#222222"`);
      const theme = await loadTheme();

      expect(mockReadFile).toHaveBeenCalledTimes(2);
      expect(theme.background).toBe("#222222");
    });
  });

  describe("getColors", () => {
    it("should return semantic color mapping", async () => {
      mockExistsSync.mockReturnValue(false);

      const colors = await getColors();

      expect(colors.accent).toBe("#89b4fa");
      expect(colors.primary).toBe("#cdd6f4");
      expect(colors.success).toBe("#a6e3a1");
      expect(colors.warning).toBe("#f9e2af");
      expect(colors.error).toBe("#f38ba8");
      expect(colors.info).toBe("#89b4fa");
      expect(colors.bg).toBe("#1e1e2e");
    });

    it("should map theme colors to semantic names", async () => {
      mockExistsSync.mockReturnValue(true);
      mockReadFile.mockResolvedValue(`
background = "#000000"
foreground = "#ffffff"
accent = "#ff0000"
color0 = "#111111"
color1 = "#ff0000"
color2 = "#00ff00"
color3 = "#ffff00"
color4 = "#0000ff"
color8 = "#888888"
`);

      clearThemeCache();
      const colors = await getColors();

      expect(colors.bg).toBe("#000000");
      expect(colors.primary).toBe("#ffffff");
      expect(colors.accent).toBe("#ff0000");
      expect(colors.muted).toBe("#111111");
      expect(colors.error).toBe("#ff0000");
      expect(colors.success).toBe("#00ff00");
      expect(colors.warning).toBe("#ffff00");
      expect(colors.info).toBe("#0000ff");
      expect(colors.secondary).toBe("#888888");
    });
  });
});
