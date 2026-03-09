import { describe, it, expect } from "vitest";
import pc from "picocolors";
import {
  formatPath,
  formatCount,
  statusBadge,
  formatList,
  formatKeyValue,
  formatTitle,
  formatDim,
  formatSuccess,
  formatWarning,
  formatError,
  formatInfo,
} from "./formatters.js";

describe("formatters", () => {
  describe("formatPath", () => {
    it("should format path with cyan color", () => {
      const result = formatPath("/home/user/.config");
      expect(result).toBe(pc.cyan("/home/user/.config"));
    });
  });

  describe("formatCount", () => {
    it("should use singular for count of 1", () => {
      const result = formatCount(1, "file");
      expect(result).toBe(`${pc.bold("1")} file`);
    });

    it("should use plural for count of 0", () => {
      const result = formatCount(0, "file");
      expect(result).toBe(`${pc.bold("0")} files`);
    });

    it("should use plural for count > 1", () => {
      const result = formatCount(5, "file");
      expect(result).toBe(`${pc.bold("5")} files`);
    });

    it("should use custom plural form", () => {
      const result = formatCount(2, "entry", "entries");
      expect(result).toBe(`${pc.bold("2")} entries`);
    });
  });

  describe("statusBadge", () => {
    it("should return green for synced", () => {
      expect(statusBadge("synced")).toBe(pc.green("synced"));
    });

    it("should return yellow for modified", () => {
      expect(statusBadge("modified")).toBe(pc.yellow("modified"));
    });

    it("should return blue for untracked", () => {
      expect(statusBadge("untracked")).toBe(pc.blue("untracked"));
    });

    it("should return red for missing", () => {
      expect(statusBadge("missing")).toBe(pc.red("missing"));
    });
  });

  describe("formatList", () => {
    it("should return (none) for empty list", () => {
      expect(formatList([])).toBe(pc.dim("(none)"));
    });

    it("should format items with bullets", () => {
      const result = formatList(["item1", "item2"]);
      expect(result).toContain("item1");
      expect(result).toContain("item2");
      expect(result).toContain(pc.dim("•"));
    });

    it("should truncate list and show remaining count", () => {
      const items = Array.from({ length: 15 }, (_, i) => `item${i + 1}`);
      const result = formatList(items, 10);

      expect(result).toContain("item1");
      expect(result).toContain("item10");
      expect(result).not.toContain("item11");
      expect(result).toContain("5 more");
    });

    it("should not show remaining when at limit", () => {
      const items = ["a", "b", "c"];
      const result = formatList(items, 5);
      expect(result).not.toContain("more");
    });
  });

  describe("formatKeyValue", () => {
    it("should format key-value pair", () => {
      const result = formatKeyValue("Name", "dotback");
      expect(result).toBe(`${pc.dim("Name:")} dotback`);
    });
  });

  describe("formatTitle", () => {
    it("should format title with bold cyan", () => {
      const result = formatTitle("My Title");
      expect(result).toBe(pc.bold(pc.cyan("My Title")));
    });
  });

  describe("formatDim", () => {
    it("should format text as dim", () => {
      expect(formatDim("muted text")).toBe(pc.dim("muted text"));
    });
  });

  describe("formatSuccess", () => {
    it("should format text as green", () => {
      expect(formatSuccess("done")).toBe(pc.green("done"));
    });
  });

  describe("formatWarning", () => {
    it("should format text as yellow", () => {
      expect(formatWarning("caution")).toBe(pc.yellow("caution"));
    });
  });

  describe("formatError", () => {
    it("should format text as red", () => {
      expect(formatError("failed")).toBe(pc.red("failed"));
    });
  });

  describe("formatInfo", () => {
    it("should format text as cyan", () => {
      expect(formatInfo("note")).toBe(pc.cyan("note"));
    });
  });
});
