#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DRY_RUN=0
SKIP_MAIN_VIDEO=0
MAIN_VIDEO_ONLY=0

for arg in "$@"; do
  case "$arg" in
    --dry-run|-n)
      DRY_RUN=1
      ;;
    --skip-main-video)
      SKIP_MAIN_VIDEO=1
      ;;
    --main-video-only)
      MAIN_VIDEO_ONLY=1
      ;;
    -h|--help)
      echo "Usage: $(basename "$0") [--dry-run] [--skip-main-video] [--main-video-only]"
      echo "Finds all e2e/package.json files under the repo root, runs 'npm run demo:series' in each,"
      echo "and rebuilds any sibling demo/main-video/render.sh HyperFrames main demo video."
      exit 0
      ;;
    *)
      echo "Unknown option: $arg" >&2
      exit 2
      ;;
  esac
done

if (( SKIP_MAIN_VIDEO && MAIN_VIDEO_ONLY )); then
  echo "Cannot combine --skip-main-video and --main-video-only" >&2
  exit 2
fi

mapfile -d '' PACKAGES < <(
  find "$ROOT" \
    \( -name node_modules -o -name .git \) -prune \
    -o -type f -path '*/e2e/package.json' -print0 \
  | sort -z
)

mapfile -d '' MAIN_VIDEOS < <(
  find "$ROOT" \
    \( -name node_modules -o -name .git \) -prune \
    -o -type f -path '*/demo/main-video/render.sh' -print0 \
  | sort -z
)

if (( ! MAIN_VIDEO_ONLY )); then
  if (( ${#PACKAGES[@]} == 0 )); then
    echo "No e2e/package.json files found under $ROOT"
  else
    echo "Found ${#PACKAGES[@]} e2e package(s):"
    for pkg in "${PACKAGES[@]}"; do
      echo "  - ${pkg#"$ROOT"/}"
    done
  fi
fi

if (( ! SKIP_MAIN_VIDEO )); then
  if (( ${#MAIN_VIDEOS[@]} == 0 )); then
    echo "No demo/main-video/render.sh pipelines found under $ROOT"
  else
    echo "Found ${#MAIN_VIDEOS[@]} main-video pipeline(s):"
    for script in "${MAIN_VIDEOS[@]}"; do
      echo "  - ${script#"$ROOT"/}"
    done
  fi
fi

if (( DRY_RUN )); then
  exit 0
fi

PASSED=()
FAILED=()
MAIN_PASSED=()
MAIN_FAILED=()

if (( ! MAIN_VIDEO_ONLY && ${#PACKAGES[@]} > 0 )); then
  if [[ -f "$ROOT/packages/e2e-demo-kit/tsconfig.json" ]]; then
    echo "Building shared @cognotik/e2e-demo-kit..."
    (cd "$ROOT" && npm run demo-kit:build)
  fi

  for pkg in "${PACKAGES[@]}"; do
    dir="$(dirname "$pkg")"
    game_dir="$(dirname "$dir")"
    rel="${dir#"$ROOT"/}"
    echo ""
    echo "========================================"
    echo "Running 'npm run demo:series' in $rel"
    echo "========================================"
    if (cd "$dir" && npm install && npm run demo:series); then
      PASSED+=("$rel")
      render_script="$game_dir/demo/main-video/render.sh"
      if (( ! SKIP_MAIN_VIDEO )) && [[ -f "$render_script" ]]; then
        main_rel="${render_script#"$ROOT"/}"
        echo ""
        echo "----------------------------------------"
        echo "Rebuilding main demo video: $main_rel"
        echo "----------------------------------------"
        if bash "$render_script"; then
          MAIN_PASSED+=("$main_rel")
        else
          echo "FAILED main video: $main_rel" >&2
          MAIN_FAILED+=("$main_rel")
        fi
      fi
    else
      echo "FAILED: $rel" >&2
      FAILED+=("$rel")
    fi
  done
elif (( MAIN_VIDEO_ONLY && ${#MAIN_VIDEOS[@]} > 0 )); then
  for render_script in "${MAIN_VIDEOS[@]}"; do
    main_rel="${render_script#"$ROOT"/}"
    echo ""
    echo "========================================"
    echo "Rebuilding main demo video: $main_rel"
    echo "========================================"
    if bash "$render_script"; then
      MAIN_PASSED+=("$main_rel")
    else
      echo "FAILED main video: $main_rel" >&2
      MAIN_FAILED+=("$main_rel")
    fi
  done
fi

echo ""
echo "========================================"
if (( ! MAIN_VIDEO_ONLY )); then
  echo "E2E Series Summary: ${#PASSED[@]} passed, ${#FAILED[@]} failed (of ${#PACKAGES[@]})"
fi
if (( ! SKIP_MAIN_VIDEO )); then
  echo "Main Video Summary: ${#MAIN_PASSED[@]} passed, ${#MAIN_FAILED[@]} failed (of ${#MAIN_VIDEOS[@]})"
fi

if (( ${#FAILED[@]} > 0 || ${#MAIN_FAILED[@]} > 0 )); then
  if (( ${#FAILED[@]} > 0 )); then
    echo "Failed E2E series:"
    for rel in "${FAILED[@]}"; do
      echo "  - $rel"
    done
  fi
  if (( ${#MAIN_FAILED[@]} > 0 )); then
    echo "Failed main videos:"
    for rel in "${MAIN_FAILED[@]}"; do
      echo "  - $rel"
    done
  fi
  exit 1
fi
