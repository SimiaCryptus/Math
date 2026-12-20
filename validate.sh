#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT_DIR"

RECURSE=1
PASS_ARGS=()

for arg in "$@"; do
  case "$arg" in
    --no-recurse) RECURSE=0 ;;
    -h|--help)
      echo "Usage: ./validate.sh [--no-recurse]"
      exit 0
      ;;
    *)
      echo "Unknown argument: $arg" >&2
      exit 2
      ;;
  esac
done

SCRIPT_NAME="$(basename "${BASH_SOURCE[0]}")"

if [[ "$RECURSE" -eq 1 && -f ".gitmodules" ]]; then
  while IFS= read -r child; do
    [[ -n "$child" && -d "$child" ]] || continue
    if [[ -x "$child/$SCRIPT_NAME" ]]; then
      echo "==> [$child] ./$SCRIPT_NAME"
      (cd "$child" && "./$SCRIPT_NAME" ${PASS_ARGS[@]+"${PASS_ARGS[@]}"})
    else
      echo "ERROR: Missing executable $child/$SCRIPT_NAME" >&2
      exit 1
    fi
  done < <(git config -f .gitmodules --get-regexp '^submodule\..*\.path$' | awk '{print $2}')
fi

echo "==> [Math] Running non-mutating validation (note: no dedicated coverage runner configured in package.json)"
npm run validate
