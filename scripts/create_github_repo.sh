#!/usr/bin/env bash
# Create and push this workspace to GitHub using the `gh` CLI.
# Usage:
#   chmod +x scripts/create_github_repo.sh
#   ./scripts/create_github_repo.sh "AI Resume Screening and Recuitment-ADBMS Project" public

set -euo pipefail

REPO_NAME="${1:-AI Resume Screening and Recuitment-ADBMS Project}"
VISIBILITY="${2:-public}"

sanitize() {
  # Replace non-safe chars with dashes
  echo "$1" | sed -E 's/[^A-Za-z0-9._-]/-/g' | sed -E 's/-{2,}/-/g' | sed -E 's/^-|-$//g'
}

SAN=$(sanitize "$REPO_NAME")
echo "Sanitized repo name: $SAN"

if ! command -v git >/dev/null 2>&1; then
  echo "git not found; please install git." >&2
  exit 1
fi

if [ ! -d .git ]; then
  git init -b main
  echo "Initialized git repo"
fi

if [ ! -f .gitignore ]; then
  cat > .gitignore <<'EOF'
node_modules/
dist/
data/pg/
venv/
.env
EOF
  echo "Created .gitignore"
fi

git add -A
if [ -n "$(git status --porcelain)" ]; then
  git commit -m "Initial commit: project import"
  echo "Committed"
else
  echo "No changes to commit"
fi

if command -v gh >/dev/null 2>&1; then
  if gh repo view "$SAN" >/dev/null 2>&1; then
    echo "Repo $SAN exists on GitHub; using existing repo"
    REMOTE_URL=$(gh repo view "$SAN" --json sshUrl -q).sshUrl
    git remote remove origin 2>/dev/null || true
    git remote add origin "$REMOTE_URL"
    git push -u origin main
  else
    gh repo create "$SAN" --$VISIBILITY --source=. --remote=origin --push
  fi
else
  echo "gh CLI not found. To finish manually create a repo named: $SAN"
  echo "Then run:"
  echo "  git remote add origin git@github.com:<your-username>/$SAN.git"
  echo "  git push -u origin main"
fi
