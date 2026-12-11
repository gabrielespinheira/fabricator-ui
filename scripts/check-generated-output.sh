#!/usr/bin/env bash
# Run in CI's clean checkout after the named generator.
set -euo pipefail

cd "$(git rev-parse --show-toplevel)"

ignored=$(git ls-files -ci --exclude-per-directory=.gitignore)
if [[ -n "$ignored" ]]; then
  echo "Git tracks files excluded by repository ignore rules" >&2
  echo "$ignored" >&2
  exit 1
fi

changes=$(git status --porcelain=v1 --untracked-files=all)
if [[ -n "$changes" ]]; then
  echo "$1 left changes in the checkout" >&2
  echo "$changes" >&2
  exit 1
fi
