#!/usr/bin/env bash
# Publish the npm packages registry items install, from this machine: each
# version in packages/icons*/package.json and packages/editor-native/package.json
# that isn't on npm yet, then the component packages (the theme before the
# React, Composite and React Native packages that depend on it). `scripts/deploy.sh` runs this before it ships the site,
# because `/init` installs @fabricator-ui/icons by default and the native
# `editor` item installs @fabricator-ui/editor-native: the site must never go
# live ahead of a package it installs.
#
# Bun packs the tarball and the npm binary that ships with Node uploads it
# (AGENTS.md, contract item 7). npm asks for 2FA in the browser. Needs `npm login`.
set -euo pipefail

cd "$(dirname "$0")/.."

for dir in packages/icons packages/icons-react-native packages/icons-static packages/editor-native packages/theme packages/react packages/composite packages/react-native packages/html; do
  name=$(node -p "require('./$dir/package.json').name")
  version=$(node -p "require('./$dir/package.json').version")
  # The @fab-js name for the same build, if the package has one (mirror-package.ts).
  mirror=$(bun -e "import { getMirrorName } from './scripts/mirror-package.ts'; console.log(getMirrorName('$name') ?? '')")

  if [ "$version" = 0.0.0 ]; then
    echo "$name is still 0.0.0. Cut a release with /release first." >&2
    exit 1
  fi

  needs_package=true
  needs_mirror=false
  if npm view "$name@$version" version > /dev/null 2>&1; then
    echo "$name@$version is already on npm."
    needs_package=false
  fi
  if [ -n "$mirror" ]; then
    if npm view "$mirror@$version" version > /dev/null 2>&1; then
      echo "$mirror@$version is already on npm."
    else
      needs_mirror=true
    fi
  fi
  if [ "$needs_package" = false ] && [ "$needs_mirror" = false ]; then
    continue
  fi

  (
    cd "$dir"
    # The component packages are generated from the compiled registry, which a
    # clean checkout doesn't have (it's gitignored), so build that first.
    if [ "$dir" = packages/theme ]; then
      bun run --cwd ../../apps/web theme:build
    elif [ "$dir" = packages/react ]; then
      bun run --cwd ../../apps/web registry:build --registry base-fabricator
      bun run --cwd ../../apps/web react:build
    elif [ "$dir" = packages/composite ]; then
      bun run --cwd ../../apps/web registry:build --registry base-fabricator
      bun run --cwd ../../apps/web composite:build
      bun run --cwd ../../apps/web composite:check
    elif [ "$dir" = packages/react-native ]; then
      bun run --cwd ../../apps/web registry:native
      bun run --cwd ../../apps/web react-native:build
    elif [ "$dir" = packages/html ]; then
      bun run --cwd ../../apps/web registry:build --registry base-fabricator
      bun run --cwd ../../apps/web html:build
    else
      bun run --if-present build
    fi
    rm -f ./*.tgz
    bun pm pack
    tarball=$(ls ./*.tgz)
    if [ "$needs_package" = true ]; then
      npm publish "$tarball" --access public
    fi
    if [ "$needs_mirror" = true ]; then
      mirror_dir=$(mktemp -d)
      npm publish "$(bun ../../scripts/mirror-package.ts "$tarball" "$mirror_dir")" --access public
      rm -rf "$mirror_dir"
    fi
    rm -f ./*.tgz
  )
done
