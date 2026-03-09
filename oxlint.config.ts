import { defineConfig } from "oxlint";

export default defineConfig({
  categories: {
    correctness: "error",
    suspicious: "warn",
    pedantic: "off",
    style: "warn",
  },
  rules: {
    "no-unused-vars": "error",
    "no-console": ["warn", { allow: ["warn", "error"] }],
    "prefer-const": "error",
    "no-var": "error",
    eqeqeq: "error",
  },
  ignorePatterns: ["dist/", "node_modules/", "coverage/", "*.config.ts"],
});
