#!/bin/bash
#
# Dotback Bootstrap Script
# One-liner entry point for new machine setup
#
# Usage:
#   curl -sSL https://raw.githubusercontent.com/USER/dotfiles/main/bootstrap.sh | bash
#
# Or with environment variable for repo:
#   DOTBACK_REPO=username/dotfiles bash <(curl -sSL ...)
#

set -euo pipefail

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[0;33m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
BOLD='\033[1m'
NC='\033[0m'

print_banner() {
  echo ""
  echo -e "${CYAN}${BOLD}"
  echo "  ┌───────────────────────────────────────────┐"
  echo "  │           Dotback Bootstrap               │"
  echo "  │   Omarchy Config Backup & Restore System  │"
  echo "  └───────────────────────────────────────────┘"
  echo -e "${NC}"
  echo ""
}

print_step() {
  echo -e "${BLUE}==>${NC} ${BOLD}$1${NC}"
}

print_success() {
  echo -e "${GREEN}✓${NC} $1"
}

print_error() {
  echo -e "${RED}✗${NC} $1" >&2
}

print_warning() {
  echo -e "${YELLOW}!${NC} $1"
}

# Check if running on Arch Linux
check_arch() {
  if [[ ! -f /etc/arch-release ]]; then
    print_error "This script is designed for Arch Linux"
    exit 1
  fi
  print_success "Arch Linux detected"
}

# Check if Omarchy is installed
check_omarchy() {
  if [[ -d "$HOME/.local/share/omarchy" ]]; then
    print_success "Omarchy detected"
  else
    print_warning "Omarchy not detected. Dotback works best with Omarchy."
    read -p "Continue anyway? [y/N] " -n 1 -r
    echo
    if [[ ! $REPLY =~ ^[Yy]$ ]]; then
      exit 1
    fi
  fi
}

# Install dependencies
install_deps() {
  print_step "Checking dependencies..."
  
  local deps=(chezmoi git age nodejs npm)
  local aur_deps=(github-cli)
  local missing=()
  local missing_aur=()
  
  for dep in "${deps[@]}"; do
    if ! command -v "$dep" &>/dev/null; then
      missing+=("$dep")
    fi
  done
  
  for dep in "${aur_deps[@]}"; do
    if ! command -v gh &>/dev/null; then
      missing_aur+=("$dep")
    fi
  done
  
  # Install missing packages
  if (( ${#missing[@]} > 0 )); then
    print_step "Installing: ${missing[*]}"
    sudo pacman -S --needed --noconfirm "${missing[@]}"
  fi
  
  # Check for yay and install AUR packages
  if (( ${#missing_aur[@]} > 0 )); then
    if command -v yay &>/dev/null; then
      print_step "Installing AUR packages: ${missing_aur[*]}"
      yay -S --needed --noconfirm "${missing_aur[@]}"
    else
      print_warning "yay not found. Install github-cli manually for full functionality."
    fi
  fi
  
  print_success "Dependencies installed"
}

# Install dotback
install_dotback() {
  print_step "Installing dotback..."
  
  local dotback_dir="$HOME/.local/share/dotback"
  local bin_dir="$HOME/.local/bin"
  
  # Clone or update dotback
  if [[ -d "$dotback_dir" ]]; then
    print_step "Updating dotback..."
    (cd "$dotback_dir" && git pull)
  else
    print_step "Cloning dotback..."
    git clone https://github.com/YOUR_USERNAME/dotback.git "$dotback_dir"
  fi
  
  # Check for pnpm, install if missing
  if ! command -v pnpm &>/dev/null; then
    print_step "Installing pnpm..."
    npm install -g pnpm
  fi
  
  # Install dependencies and build (monorepo)
  (cd "$dotback_dir" && pnpm install && pnpm run build)
  
  # Create symlink to CLI package
  mkdir -p "$bin_dir"
  ln -sf "$dotback_dir/packages/cli/dist/cli.js" "$bin_dir/dot"
  chmod +x "$dotback_dir/packages/cli/dist/cli.js"
  
  print_success "Dotback installed to $bin_dir/dot"
  
  # Check if ~/.local/bin is in PATH
  if [[ ":$PATH:" != *":$bin_dir:"* ]]; then
    print_warning "Add $bin_dir to your PATH"
    echo ""
    echo "Add this to your shell config (~/.bashrc or ~/.zshrc):"
    echo -e "  ${CYAN}export PATH=\"\$HOME/.local/bin:\$PATH\"${NC}"
    echo ""
  fi
}

# Setup 1Password for age key (optional)
setup_1password() {
  if ! command -v op &>/dev/null; then
    return 0
  fi
  
  print_step "1Password detected"
  
  read -p "Retrieve age encryption key from 1Password? [y/N] " -n 1 -r
  echo
  
  if [[ ! $REPLY =~ ^[Yy]$ ]]; then
    return 0
  fi
  
  # Check if logged in
  if ! op account list &>/dev/null; then
    print_step "Signing in to 1Password..."
    eval "$(op signin)"
  fi
  
  # Prompt for vault and item
  local vault="Private"
  local item="dotback-age-key"
  
  read -p "1Password vault [$vault]: " input_vault
  vault="${input_vault:-$vault}"
  
  read -p "1Password item name [$item]: " input_item
  item="${input_item:-$item}"
  
  # Retrieve key
  mkdir -p "$HOME/.config/chezmoi"
  
  if op item get "$item" --vault "$vault" --fields "notesPlain" > "$HOME/.config/chezmoi/key.txt" 2>/dev/null; then
    chmod 600 "$HOME/.config/chezmoi/key.txt"
    print_success "Age key retrieved and saved"
  else
    print_warning "Could not retrieve age key from 1Password"
    print_warning "You may need to set it up manually later"
  fi
}

# Run dotback init
run_init() {
  print_step "Starting dotback initialization..."
  echo ""
  
  # Export repo if provided
  if [[ -n "${DOTBACK_REPO:-}" ]]; then
    export DOTBACK_REPO
  fi
  
  # Run dot init
  if command -v dot &>/dev/null; then
    dot init
  else
    "$HOME/.local/bin/dot" init
  fi
}

# Main
main() {
  print_banner
  
  check_arch
  check_omarchy
  install_deps
  install_dotback
  setup_1password
  run_init
  
  echo ""
  print_success "Bootstrap complete!"
  echo ""
  echo "Next steps:"
  echo "  1. Review your configs: ${CYAN}dot status${NC}"
  echo "  2. Make changes to your dotfiles as needed"
  echo "  3. Backup changes: ${CYAN}dot backup${NC}"
  echo ""
  echo "For more help: ${CYAN}dot --help${NC}"
  echo ""
}

main "$@"
