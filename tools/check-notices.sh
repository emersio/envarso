#!/usr/bin/env bash
# Notices check: every library in Cargo.lock is credited in THIRD_PARTY_NOTICES.txt or listed there as not built.
# Read-only. Exit 1 on any library left out. Run from anywhere inside the repo.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"

locked=$(awk '/^name = /{name=$3} /^source = /{gsub(/"/, "", name); print name}' src-tauri/Cargo.lock | sort -u)
credited=$(sed -n 's/^\([^ ]*\) — .*/\1/p' THIRD_PARTY_NOTICES.txt)
unbuilt=$(sed -n 's/^In Cargo\.lock but not built into the app: \(.*\)\.$/\1/p' THIRD_PARTY_NOTICES.txt | tr ',' '\n' | sed 's/^ *//')
missing=$(comm -23 <(echo "$locked") <(printf '%s\n%s\n' "$credited" "$unbuilt" | sort -u))

if [ -n "$missing" ]; then
  echo "FAIL THIRD_PARTY_NOTICES.txt has no entry for:"
  echo "$missing" | sed 's/^/    /'
  echo "Regenerate it with: node tools/rust-notices.mjs"
  exit 1
fi
echo "ok   third-party notices ($(echo "$locked" | grep -c .) libraries)"
