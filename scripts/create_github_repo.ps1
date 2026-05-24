<#
Create and push this workspace to GitHub using the `gh` CLI.

Usage (PowerShell):
  1. Install Git and GitHub CLI (https://cli.github.com/)
  2. Authenticate: `gh auth login`
  3. From repo root run: `.\	ests\create_github_repo.ps1` or `.\scripts\create_github_repo.ps1`

This script will:
  - initialize git if needed
  - create a first commit if none exists
  - create a GitHub repository using a sanitized name
  - push the local `main` branch and set the remote

Note: GitHub repo names cannot contain spaces; the script will replace spaces with dashes.
#>

param(
  [string]$RepoName = "AI Resume Screening and Recuitment-ADBMS Project",
  [string]$Visibility = "public" # or 'private'
)

function Sanitize-RepoName($name) {
  # replace spaces and invalid chars with dashes
  $s = $name -replace '[^A-Za-z0-9._-]', '-'
  $s = $s -replace '-{2,}', '-'
  return $s.Trim('-')
}

try {
  if (-not (Get-Command git -ErrorAction SilentlyContinue)) {
    Write-Error "Git is not installed or not on PATH. Install Git first."
    exit 1
  }
  if (-not (Get-Command gh -ErrorAction SilentlyContinue)) {
    Write-Warning "GitHub CLI ('gh') not found. You can still create a repo manually via the GitHub UI."
  }

  Push-Location (Split-Path -Path $MyInvocation.MyCommand.Path -Parent) | Out-Null
  Set-Location ".."  # go to repo root

  $root = Get-Location
  Write-Host "Working in $root"

  if (-not (Test-Path .git)) {
    git init -b main
    Write-Host "Initialized new git repository (main branch)"
  }

  # Create .gitignore if missing
  if (-not (Test-Path .gitignore)) {
    @"
node_modules/
dist/
data/pg/
venv/
.env
"@ | Out-File -Encoding utf8 .gitignore
    Write-Host "Created .gitignore"
  }

  git add -A
  $status = git status --porcelain
  if ($status) {
    git commit -m "Initial commit: project import"
    Write-Host "Committed changes"
  } else {
    Write-Host "No changes to commit"
  }

  $san = Sanitize-RepoName $RepoName
  Write-Host "Sanitized GitHub repo name: $san"

  if (Get-Command gh -ErrorAction SilentlyContinue) {
    $exists = gh repo view $san -q || $false
    if ($exists) {
      Write-Host "Repository $san already exists on your GitHub account/org. Adding remote and pushing."
      $remoteUrl = (gh repo view $san --json sshUrl -q).sshUrl
      git remote remove origin -f 2>$null
      git remote add origin $remoteUrl
      git push -u origin main
      Write-Host "Pushed to existing repo: $remoteUrl"
    } else {
      gh repo create $san --$Visibility --source=. --remote=origin --push
      Write-Host "Created and pushed to GitHub repo: $san"
    }
  } else {
    Write-Host "gh CLI not available. To finish manually, create a GitHub repo named: $san"
    Write-Host "Then run these commands to push:"
    Write-Host "  git remote add origin git@github.com:<your-username>/$san.git"
    Write-Host "  git push -u origin main"
  }

  Pop-Location | Out-Null
} catch {
  Write-Error $_.Exception.Message
  Pop-Location | Out-Null
  exit 1
}
