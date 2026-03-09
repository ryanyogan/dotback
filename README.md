# Dotback

A chezmoi-based dotfiles backup & restore system with an interactive TUI, designed for Omarchy (Arch Linux).

## Features

- **Selective backup** - Choose exactly what to backup each time
- **Point-in-time restore** - Roll back to any previous version
- **Package tracking** - Automatically tracks pacman and AUR packages
- **Machine templating** - Desktop vs laptop config differences
- **Encrypted secrets** - Age encryption for SSH keys and other secrets
- **Theme integration** - Reads colors from Omarchy's current theme
- **GitHub integration** - Auto-creates private repos via `gh` CLI

## Installation

### npm (Recommended)

```bash
npm install -g @dotback/cli
```

### From Source

```bash
git clone https://github.com/YOUR_USERNAME/dotback.git
cd dotback
pnpm install
pnpm run build
ln -sf $(pwd)/packages/cli/dist/cli.js ~/.local/bin/dot
```

### Bootstrap (New Machine)

```bash
curl -sSL https://raw.githubusercontent.com/YOUR_USERNAME/dotfiles/main/bootstrap.sh | bash
```

## Usage

### Initialize

```bash
dot init
```

Set up dotback on a new machine. Creates or connects to a GitHub repo, configures machine type, and sets up encryption.

### Backup

```bash
dot backup              # Interactive TUI
dot backup --all        # Backup all tracked paths
dot backup --packages   # Only update package lists
dot backup --push       # Backup and push to GitHub
```

### Restore

```bash
dot restore             # Interactive TUI
dot restore --last      # Undo last backup
dot restore --list      # Show backup history
dot restore ~/.config/hypr  # Restore specific config
```

### Status

```bash
dot status
```

Show current sync status, recent backups, and pending changes.

## Configuration

Configuration is stored in `~/.config/dotback/config.toml`:

```toml
[watch]
paths = [
  "~/.config/hypr",
  "~/.config/nvim",
  "~/.config/waybar",
  "~/.zshrc",
]

[ignore]
patterns = ["*.log", "*.cache", "node_modules"]

[git]
auto_push = false
remote = "origin"
branch = "main"
```

## Packages

This monorepo contains:

| Package | Description |
|---------|-------------|
| [@dotback/cli](./packages/cli) | Command-line interface |
| [@dotback/core](./packages/core) | Types, paths, and config utilities |
| [@dotback/services](./packages/services) | Git, chezmoi, GitHub wrappers |
| [@dotback/ui](./packages/ui) | Theme loader and TUI prompts |

## Requirements

- Node.js 20+
- [chezmoi](https://www.chezmoi.io/)
- git
- [GitHub CLI](https://cli.github.com/) (optional, for auto repo creation)
- [age](https://github.com/FiloSottile/age) (optional, for encryption)

## Development

```bash
# Install dependencies
pnpm install

# Build all packages
pnpm run build

# Run tests
pnpm run test

# Lint
pnpm run lint
```

## License

MIT
