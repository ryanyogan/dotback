export default {
  "packages/**/*.{ts,tsx}": ["oxlint --fix"],
  "*.{json,md,yaml,yml}": ["prettier --write"],
};
