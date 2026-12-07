#!/usr/bin/env bash
set -euo pipefail

here=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)
scratch=$(mktemp -d)
trap 'rm -rf -- "$scratch"' EXIT
repo="$scratch/extension"
base=773febcee381c81921852469b5a1cc84da865240
reviewed=e36adc48d89f085cd8755129c025e6053539c3a3
target=src/common/utils.ts
report=${1:-freelens-report.md}

git init -q "$repo"
git -C "$repo" remote add origin https://github.com/freelensapp/freelens-example-extension.git
git -C "$repo" fetch -q --depth=1 origin "$base" "$reviewed"
git -C "$repo" checkout -q --detach "$base"
git -C "$repo" diff "$base" "$reviewed" -- "$target" src/common/utils.test.ts > "$scratch/reviewed.patch"
printf '%s\n' '["pnpm","install","--frozen-lockfile","--ignore-scripts"]' > "$scratch/setup.json"
CI=1 NO_COLOR=1 node "$here/rehearse.mjs" "$repo" "$target" \
  --setup-json "$scratch/setup.json" --patch "$scratch/reviewed.patch" \
  -- pnpm test:unit > "$report"
grep -F 'Selected check passed before and after removal.' "$report"
