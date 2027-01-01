#!/usr/bin/env bash
# Installs the bundled global CLAUDE.md into ~/.claude.
# Exit 0 = done, 1 = error (stderr), 10 = the current file differs (diff on stdout), --replace is needed.
set -euo pipefail

SOURCE="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)/files/global.md"
TARGET="$HOME/.claude/CLAUDE.md"
BACKUP="$TARGET.global-rules-backup"
ALLOW_REPLACE=false

die() {
  echo "$*" >&2
  exit 1
}

parse_args() {
  local arg
  for arg in "$@"; do
    case "$arg" in
      --replace) ALLOW_REPLACE=true ;;
      *) die "Unknown option: $arg" ;;
    esac
  done
}

ask_replace() {
  diff -u "$TARGET" "$SOURCE" || true
  exit 10
}

back_up() {
  # cp would put the file inside a folder instead of failing.
  [ ! -d "$BACKUP" ] || die "$BACKUP is a folder. Move it, then run the install again."
  cp "$TARGET" "$BACKUP"
  echo "Backed up your old file to ~/.claude/CLAUDE.md.global-rules-backup."
}

install_file() {
  mkdir -p "$(dirname "$TARGET")"
  cp "$SOURCE" "$TARGET"
  echo "Installed ~/.claude/CLAUDE.md."
  echo "Start a new session to load it."
}

main() {
  parse_args "$@"
  if [ -e "$TARGET" ]; then
    if cmp -s "$SOURCE" "$TARGET"; then
      echo "Your ~/.claude/CLAUDE.md is already up to date."
      return
    fi
    $ALLOW_REPLACE || ask_replace
    back_up
  fi
  install_file
}

main "$@"
