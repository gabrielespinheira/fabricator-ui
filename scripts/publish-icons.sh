#!/usr/bin/env bash
# Publish the npm packages registry items install, from this machine: each
# version in packages/icons*/package.json and packages/editor-native/package.json
# that isn't on npm yet, then the component packages (the theme before the
# React and React Native packages that depend on it). `scripts/deploy.sh` runs this before it ships the site,
# because `/init` installs @fabricator-ui/icons by default and the native
# `editor` item installs @fabricator-ui/editor-native: the site must never go
# live ahead of a package it installs.
#
# Bun packs the tarball and the npm binary that ships with Node uploads it
# (AGENTS.md, contract item 7). npm asks for 2FA in the browser. Needs `npm login`.
set -euo pipefail

cd "$(dirname "$0")/.."

for dir in packages/icons packages/icons-react-native packages/icons-static packages/editor-native packages/theme packages/react packages/react-native packages/html; do
  name=$(node -p "require('./$dir/package.json').name")
  version=$(node -p "require('./$dir/package.json').version")

  if [ "$version" = 0.0.0 ]; then
    echo "$name is still 0.0.0. Cut a release with /release first." >&2
    exit 1
  fi

  if npm view "$name@$version" version > /dev/null 2>&1; then
    echo "$name@$version is already on npm."
    continue
  fi

  (
    cd "$dir"
    if [ "$dir" = packages/theme ]; then
      bun run --cwd ../../apps/web theme:build
    elif [ "$dir" = packages/react ]; then
      bun run --cwd ../.. react:build
    elif [ "$dir" = packages/react-native ]; then
      bun run --cwd ../.. react-native:build
    elif [ "$dir" = packages/html ]; then
      bun run --cwd ../.. html:build
    else
      bun run --if-present build
    fi
    rm -f ./*.tgz
    bun pm pack
    npm publish ./*.tgz --access public
    rm -f ./*.tgz
  )
done
