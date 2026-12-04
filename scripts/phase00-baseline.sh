#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."
ROOT="$PWD"
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
BACKUP_ROOT="${BACKUP_ROOT:-$ROOT/.backups/phase00}"
ARTIFACT_DIR="$BACKUP_ROOT/$STAMP"
mkdir -p "$ARTIFACT_DIR"

git rev-parse --is-inside-work-tree >/dev/null
COMMIT="$(git rev-parse HEAD)"
BRANCH="$(git branch --show-current)"
ORIGIN="$(git remote get-url origin)"
case "$ORIGIN" in
  https://github.com/*|git@github.com:*) ;;
  *) echo "origin is not a GitHub repository: $ORIGIN" >&2; exit 1 ;;
esac

git status --short > "$ARTIFACT_DIR/git-status.txt"
git ls-files > "$ARTIFACT_DIR/tracked-files.txt"
git ls-remote --exit-code origin HEAD > "$ARTIFACT_DIR/github-origin-head.txt"

tar \
  --exclude='./.git' \
  --exclude='./.backups' \
  --exclude='./.venv' \
  --exclude='*/node_modules' \
  --exclude='*/dist' \
  --exclude='*/.expo' \
  --exclude='*/__pycache__' \
  --exclude='*/.pytest_cache' \
  --exclude='*.db' \
  -czf "$ARTIFACT_DIR/source.tar.gz" .

python3 scripts/phase00-database-backup.py \
  --project-root "$ROOT" \
  --output-dir "$ARTIFACT_DIR" \
  > "$ARTIFACT_DIR/database-backup-output.json"

(
  cd "$ARTIFACT_DIR"
  find . -maxdepth 1 -type f ! -name 'SHA256SUMS' -printf '%f\n' \
    | LC_ALL=C sort \
    | xargs sha256sum > SHA256SUMS
  sha256sum --check SHA256SUMS > checksum-verification.txt
)

cat > "$ARTIFACT_DIR/baseline-acceptance.md" <<EOF
# Phase 00 baseline acceptance

- Result: PASS
- Timestamp (UTC): $STAMP
- Branch: $BRANCH
- Commit: $COMMIT
- GitHub origin: $ORIGIN
- Source audit: completed
- GitHub repository verification: completed
- Local source backup: source.tar.gz
- Backup checksum verification: passed
- Database backup: completed
- Isolated database restore test: passed
- Working-tree status captured: git-status.txt

The restore test did not overwrite the active database.
EOF

echo "Phase 00 baseline accepted."
echo "Artifacts: $ARTIFACT_DIR"
