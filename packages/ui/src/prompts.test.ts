import { describe, it, expect, vi, beforeEach } from "vitest";
import pc from "picocolors";

// Mock @clack/prompts
vi.mock("@clack/prompts", () => ({
  intro: vi.fn(),
  outro: vi.fn(),
  cancel: vi.fn(),
  log: {
    info: vi.fn(),
    success: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    step: vi.fn(),
    message: vi.fn(),
  },
  note: vi.fn(),
  text: vi.fn(),
  password: vi.fn(),
  confirm: vi.fn(),
  select: vi.fn(),
  multiselect: vi.fn(),
  spinner: vi.fn(() => ({ start: vi.fn(), stop: vi.fn() })),
  tasks: vi.fn(),
  group: vi.fn(),
  isCancel: vi.fn((v) => typeof v === "symbol"),
}));

// Mock theme
vi.mock("./theme.js", () => ({
  getColors: vi.fn(() =>
    Promise.resolve({
      accent: "#89b4fa",
      primary: "#cdd6f4",
      secondary: "#585b70",
      success: "#a6e3a1",
      warning: "#f9e2af",
      error: "#f38ba8",
      info: "#89b4fa",
      muted: "#45475a",
      bg: "#1e1e2e",
    })
  ),
}));

import * as p from "@clack/prompts";
import {
  initUI,
  getLoadedColors,
  intro,
  outro,
  cancel,
  info,
  success,
  warn,
  error,
  step,
  message,
  note,
  text,
  password,
  confirm,
  select,
  multiselect,
  spinner,
  tasks,
  group,
  isCancel,
} from "./prompts.js";

describe("prompts", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("initUI", () => {
    it("should initialize UI with theme colors", async () => {
      await initUI();
      const colors = getLoadedColors();
      expect(colors.accent).toBe("#89b4fa");
    });
  });

  describe("getLoadedColors", () => {
    it("should return fallback colors before init", () => {
      // Reset module state by testing getLoadedColors before initUI
      const colors = getLoadedColors();
      expect(colors).toBeDefined();
      expect(colors.accent).toBeDefined();
    });
  });

  describe("intro", () => {
    it("should call p.intro with styled title", () => {
      intro("Test Title");
      expect(p.intro).toHaveBeenCalledWith(pc.bgCyan(pc.black(" Test Title ")));
    });
  });

  describe("outro", () => {
    it("should call p.outro with green message", () => {
      outro("Done!");
      expect(p.outro).toHaveBeenCalledWith(pc.green("Done!"));
    });
  });

  describe("cancel", () => {
    it("should call p.cancel with red message", () => {
      cancel("Cancelled");
      expect(p.cancel).toHaveBeenCalledWith(pc.red("Cancelled"));
    });

    it("should use default message", () => {
      cancel();
      expect(p.cancel).toHaveBeenCalledWith(pc.red("Operation cancelled."));
    });
  });

  describe("info", () => {
    it("should call p.log.info with cyan message", () => {
      info("Info message");
      expect(p.log.info).toHaveBeenCalledWith(pc.cyan("Info message"));
    });
  });

  describe("success", () => {
    it("should call p.log.success with green message", () => {
      success("Success message");
      expect(p.log.success).toHaveBeenCalledWith(pc.green("Success message"));
    });
  });

  describe("warn", () => {
    it("should call p.log.warn with yellow message", () => {
      warn("Warning message");
      expect(p.log.warn).toHaveBeenCalledWith(pc.yellow("Warning message"));
    });
  });

  describe("error", () => {
    it("should call p.log.error with red message", () => {
      error("Error message");
      expect(p.log.error).toHaveBeenCalledWith(pc.red("Error message"));
    });
  });

  describe("step", () => {
    it("should call p.log.step", () => {
      step("Step message");
      expect(p.log.step).toHaveBeenCalledWith("Step message");
    });
  });

  describe("message", () => {
    it("should call p.log.message", () => {
      message("Log message");
      expect(p.log.message).toHaveBeenCalledWith("Log message");
    });
  });

  describe("note", () => {
    it("should call p.note with message and title", () => {
      note("Note content", "Title");
      expect(p.note).toHaveBeenCalledWith("Note content", "Title");
    });

    it("should call p.note without title", () => {
      note("Note content");
      expect(p.note).toHaveBeenCalledWith("Note content", undefined);
    });
  });

  describe("text", () => {
    it("should call p.text with options", async () => {
      vi.mocked(p.text).mockResolvedValue("user input");
      const result = await text({
        message: "Enter value",
        placeholder: "placeholder",
        defaultValue: "default",
      });
      expect(p.text).toHaveBeenCalledWith({
        message: "Enter value",
        placeholder: "placeholder",
        defaultValue: "default",
        validate: undefined,
      });
      expect(result).toBe("user input");
    });
  });

  describe("password", () => {
    it("should call p.password with options", async () => {
      vi.mocked(p.password).mockResolvedValue("secret");
      const result = await password({ message: "Enter password" });
      expect(p.password).toHaveBeenCalledWith({
        message: "Enter password",
        validate: undefined,
      });
      expect(result).toBe("secret");
    });
  });

  describe("confirm", () => {
    it("should call p.confirm with options", async () => {
      vi.mocked(p.confirm).mockResolvedValue(true);
      const result = await confirm({ message: "Continue?", initialValue: true });
      expect(p.confirm).toHaveBeenCalledWith({
        message: "Continue?",
        initialValue: true,
      });
      expect(result).toBe(true);
    });
  });

  describe("select", () => {
    it("should call p.select with options", async () => {
      vi.mocked(p.select).mockResolvedValue("option1");
      const result = await select({
        message: "Choose",
        options: [{ value: "option1", label: "Option 1" }],
      });
      expect(p.select).toHaveBeenCalled();
      expect(result).toBe("option1");
    });
  });

  describe("multiselect", () => {
    it("should call p.multiselect with options", async () => {
      vi.mocked(p.multiselect).mockResolvedValue(["a", "b"]);
      const result = await multiselect({
        message: "Select multiple",
        options: [
          { value: "a", label: "A" },
          { value: "b", label: "B" },
        ],
      });
      expect(p.multiselect).toHaveBeenCalled();
      expect(result).toEqual(["a", "b"]);
    });
  });

  describe("spinner", () => {
    it("should return p.spinner instance", () => {
      const s = spinner();
      expect(p.spinner).toHaveBeenCalled();
      expect(s).toBeDefined();
    });
  });

  describe("tasks", () => {
    it("should filter disabled tasks and call p.tasks", async () => {
      const taskList = [
        { title: "Task 1", task: async () => {}, enabled: true },
        { title: "Task 2", task: async () => {}, enabled: false },
        { title: "Task 3", task: async () => {} },
      ];
      await tasks(taskList);
      expect(p.tasks).toHaveBeenCalledWith([
        { title: "Task 1", task: expect.any(Function), enabled: true },
        { title: "Task 3", task: expect.any(Function) },
      ]);
    });
  });

  describe("group", () => {
    it("should call p.group with prompts", async () => {
      vi.mocked(p.group).mockResolvedValue({ name: "test" });
      const result = await group({
        name: async () => "test",
      });
      expect(p.group).toHaveBeenCalled();
      expect(result).toEqual({ name: "test" });
    });
  });

  describe("isCancel", () => {
    it("should return true for symbols", () => {
      expect(isCancel(Symbol("cancel"))).toBe(true);
    });

    it("should return false for non-symbols", () => {
      expect(isCancel("string")).toBe(false);
      expect(isCancel(123)).toBe(false);
      expect(isCancel(null)).toBe(false);
    });
  });
});
