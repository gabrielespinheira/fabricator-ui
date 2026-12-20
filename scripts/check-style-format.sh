#!/usr/bin/env bash
# Existing style fragments are normalized when touched. Check the same inputs
# in a PR, a push and a local checkout, including newly authored styles.
set -euo pipefail

styles=('apps/web/registry/styles/fabricator/*.css' 'apps/web/registry/styles/native/*.css')
base=${1:-HEAD}
if [[ "$base" =~ ^0+$ ]]; then
  base=$(git hash-object -t tree /dev/null)
fi

changed=$(mktemp)
trap 'rm -f "$changed"' EXIT
git diff --name-only --diff-filter=ACMRT -z "$base" -- "${styles[@]}" > "$changed"
git ls-files --others --exclude-standard -z -- "${styles[@]}" >> "$changed"
files=()
while IFS= read -r -d '' file; do
  files+=("$file")
done < "$changed"
if (( ${#files[@]} )); then
  bun fmt --no-script --check "${files[@]}"
fi
