#!/usr/bin/env bash
# Installs the bundled global CLAUDE.md into ~/.claude (or $CLAUDE_CONFIG_DIR).
# Exit 0 = done, 1 = error (stderr), 10 = the current file differs (diff on stdout), --replace is needed.
set -euo pipefail

SOURCE="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)/files/global.md"
TARGET="${CLAUDE_CONFIG_DIR:-$HOME/.claude}/CLAUDE.md"
BACKUP="$TARGET.global-rules-backup"
ALLOW_REPLACE=false

STAGED=''
trap 'rm -f "$STAGED"' EXIT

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

check_target() {
  if [ -e "$TARGET" ] || [ -L "$TARGET" ]; then
    [ -f "$TARGET" ] || die "$TARGET is not a regular file. Move it, then run the install again."
  fi
}

ask_replace() {
  local status=0
  diff -u "$TARGET" "$SOURCE" || status=$?
  [ "$status" -eq 1 ] || die "Could not compare $TARGET with the new file."
  exit 10
}

back_up() {
  # cp would put the file inside a folder instead of failing.
  [ ! -d "$BACKUP" ] || die "$BACKUP is a folder. Move it, then run the install again."
  # A symlink here would send the backup into the file it points to.
  rm -f "$BACKUP"
  cp "$TARGET" "$BACKUP"
  echo "Backed up your old file to $BACKUP."
}

# Swaps the file in with one mv, so a failed copy never leaves half a file. Keeps a symlinked target.
install_file() {
  local real
  mkdir -p "$(dirname "$TARGET")"
  real=$(readlink -f "$TARGET")
  STAGED="$real.new"
  cp "$SOURCE" "$STAGED"
  mv "$STAGED" "$real"
  echo "Installed $TARGET."
  echo "Start a new session to load it."
}

main() {
  parse_args "$@"
  check_target
  if [ -e "$TARGET" ]; then
    if cmp -s "$SOURCE" "$TARGET"; then
      echo "$TARGET is already up to date."
      return
    fi
    $ALLOW_REPLACE || ask_replace
    back_up
  fi
  install_file
}

main "$@"
