import * as p from "@clack/prompts";
import pc from "picocolors";
import { getColors, type SemanticColors } from "./theme.js";

let colors: SemanticColors | null = null;

/**
 * Initialize UI with theme colors
 */
export async function initUI(): Promise<void> {
  colors = await getColors();
}

/**
 * Get loaded colors (returns fallback if not initialized)
 */
export function getLoadedColors(): SemanticColors {
  if (!colors) {
    // Fallback to Catppuccin Mocha colors
    return {
      accent: "#89b4fa",
      primary: "#cdd6f4",
      secondary: "#585b70",
      success: "#a6e3a1",
      warning: "#f9e2af",
      error: "#f38ba8",
      info: "#89b4fa",
      muted: "#45475a",
      bg: "#1e1e2e",
    };
  }
  return colors;
}

/**
 * Styled intro message
 */
export function intro(title: string): void {
  p.intro(pc.bgCyan(pc.black(` ${title} `)));
}

/**
 * Styled outro message
 */
export function outro(message: string): void {
  p.outro(pc.green(message));
}

/**
 * Cancel message
 */
export function cancel(message = "Operation cancelled."): void {
  p.cancel(pc.red(message));
}

/**
 * Log info message
 */
export function info(message: string): void {
  p.log.info(pc.cyan(message));
}

/**
 * Log success message
 */
export function success(message: string): void {
  p.log.success(pc.green(message));
}

/**
 * Log warning message
 */
export function warn(message: string): void {
  p.log.warn(pc.yellow(message));
}

/**
 * Log error message
 */
export function error(message: string): void {
  p.log.error(pc.red(message));
}

/**
 * Log step message
 */
export function step(message: string): void {
  p.log.step(message);
}

/**
 * Log message
 */
export function message(msg: string): void {
  p.log.message(msg);
}

/**
 * Note block
 */
export function note(message: string, title?: string): void {
  p.note(message, title);
}

/**
 * Styled text input
 */
export async function text(options: {
  message: string;
  placeholder?: string;
  defaultValue?: string;
  validate?: (value: string) => string | undefined;
}): Promise<string | symbol> {
  return p.text({
    message: options.message,
    placeholder: options.placeholder,
    defaultValue: options.defaultValue,
    validate: options.validate,
  });
}

/**
 * Password input
 */
export async function password(options: {
  message: string;
  validate?: (value: string) => string | undefined;
}): Promise<string | symbol> {
  return p.password({
    message: options.message,
    validate: options.validate,
  });
}

/**
 * Confirmation prompt
 */
export async function confirm(options: {
  message: string;
  initialValue?: boolean;
}): Promise<boolean | symbol> {
  return p.confirm({
    message: options.message,
    initialValue: options.initialValue,
  });
}

/**
 * Select option type
 */
export interface SelectOption<T> {
  value: T;
  label: string;
  hint?: string;
}

/**
 * Select single option
 */
export async function select<T extends string>(options: {
  message: string;
  options: SelectOption<T>[];
  initialValue?: T;
}): Promise<T | symbol> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return p.select(options as any);
}

/**
 * Multi-select options
 */
export async function multiselect<T extends string>(options: {
  message: string;
  options: SelectOption<T>[];
  required?: boolean;
  initialValues?: T[];
}): Promise<T[] | symbol> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return p.multiselect(options as any);
}

/**
 * Spinner for async operations
 */
export function spinner(): ReturnType<typeof p.spinner> {
  return p.spinner();
}

/**
 * Task definition
 */
export interface Task {
  title: string;
  task: (message: (msg: string) => void) => Promise<string> | Promise<void>;
  enabled?: boolean;
}

/**
 * Run tasks with spinners
 */
export async function tasks(taskList: Task[]): Promise<void> {
  const filtered = taskList.filter((t) => t.enabled !== false);
  await p.tasks(filtered as Parameters<typeof p.tasks>[0]);
}

/**
 * Group prompts together
 */
export async function group<T extends Record<string, unknown>>(
  prompts: {
    [K in keyof T]: (opts: { results: Partial<T> }) => Promise<T[K] | symbol> | T[K] | symbol;
  },
  options?: {
    onCancel?: (opts: { results: Partial<T> }) => void;
  }
): Promise<T> {
  // Cast to any to work around complex generic type constraints in @clack/prompts
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return p.group(prompts as any, options as any) as Promise<T>;
}

/**
 * Check if value is a cancel symbol
 */
export function isCancel(value: unknown): value is symbol {
  return p.isCancel(value);
}
