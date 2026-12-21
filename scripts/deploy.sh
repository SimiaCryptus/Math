#!/usr/bin/env bash
set -euo pipefail

export AWS_PAGER=""
pushd "$(dirname "$0")" > /dev/null
cd ..
if [[ "${SKIP_BUILD:-0}" != "1" ]]; then
  npm run manifest:build
  npm run build:seo:prod
fi

node scripts/s3-sync.cjs --prune

aws cloudfront create-invalidation \
  --no-cli-pager \
  --distribution-id E2V4URD2KDRZ6N \
  --paths "/*"
popd > /dev/null
