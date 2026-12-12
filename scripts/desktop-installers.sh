#!/usr/bin/env bash
# Uploads a copy of each desktop installer in a release under a fixed name, so
# https://github.com/<repo>/releases/latest/download/<fixed name> always gives
# the newest one. The app's /download page links to these names
# (apps/app/src/lib/desktop.ts, DESKTOP_INSTALLERS).
#
# Usage: scripts/desktop-installers.sh v1.3.1   (needs gh, signed in, with write access)
set -euo pipefail
tag="${1:?usage: $0 <tag>}"
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

copy() { # copy <pattern in the release> <fixed name>
  local dir="$work/$2.d"
  mkdir -p "$dir"
  if gh release download "$tag" --pattern "$1" --dir "$dir" >/dev/null 2>&1; then
    local file
    file=$(find "$dir" -type f | head -1)
    cp "$file" "$work/$2"
    gh release upload "$tag" "$work/$2" --clobber >/dev/null
    echo "$2 <- $(basename "$file")"
  else
    # A platform whose build failed keeps last release's copy; the others still update.
    echo "::warning::$tag has no $1; $2 not updated"
  fi
}

copy '*_aarch64.dmg' Therapysts-Desk-mac-apple-chip.dmg
copy '*_x64.dmg' Therapysts-Desk-mac-intel.dmg
copy '*_x64-setup.exe' Therapysts-Desk-windows.exe
copy '*_amd64.AppImage' Therapysts-Desk-linux.AppImage
copy '*_amd64.deb' Therapysts-Desk-linux.deb
