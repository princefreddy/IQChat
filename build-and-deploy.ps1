param(
  [switch]$SkipExe
)

$ErrorActionPreference = "Stop"

$RepoRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
Push-Location $RepoRoot

try {
  Write-Host "==========================================================" -ForegroundColor Cyan
  Write-Host "  HomiChat - Compilation Windows (.exe) & Branches GitHub" -ForegroundColor Cyan
  Write-Host "==========================================================" -ForegroundColor Cyan

  $ExeFile = $null

  if (-not $SkipExe) {
    Write-Host "`n[1/3] Verification des dependances Electron Desktop..." -ForegroundColor Yellow
    Set-Location (Join-Path $RepoRoot "desktop")
    if (-not (Test-Path (Join-Path $RepoRoot "desktop\node_modules\electron"))) {
      npm install
      if ($LASTEXITCODE -ne 0) { throw "Echec de npm install dans desktop/" }
    }

    $DistDir = Join-Path $RepoRoot "desktop\dist"
    if (Test-Path $DistDir) {
      Remove-Item -LiteralPath $DistDir -Recurse -Force -ErrorAction SilentlyContinue
    }

    Write-Host "`n[2/3] Generation de l'icone HomiChat (.ico) et compilation de HomiChat-Setup-1.2.0.exe..." -ForegroundColor Yellow
    $env:HOMICHAT_API_URL = "https://iqchat-backend.onrender.com"
    npm run dist:win
    if ($LASTEXITCODE -ne 0) { throw "Echec de la compilation de l'installateur Windows .exe" }

    $ExeFile = Get-ChildItem -Path (Join-Path $RepoRoot "desktop\dist\HomiChat-Setup-*.exe") | Sort-Object LastWriteTime -Descending | Select-Object -First 1
    if (-not $ExeFile) {
      throw "Le fichier HomiChat-Setup-*.exe n'a pas ete trouve dans desktop\dist\"
    }
    Write-Host "SUCCES : Installateur genere -> $($ExeFile.FullName)" -ForegroundColor Green
  } else {
    Write-Host "`n[1-2/3] Compilation .exe ignoree (-SkipExe actif)." -ForegroundColor DarkGray
  }

  # Synchronisation de l'architecture des branches GitHub (main, test, frontend-web, frontend-mobile, frontend-desktop)
  Write-Host "`n[3/3] Synchronisation vers GitHub, Render & Vercel..." -ForegroundColor Yellow
  Set-Location $RepoRoot

  git add .gitignore backend web mobile desktop .github ARCHITECTURE_BRANCHES.md build-and-deploy.ps1
  $pendingChanges = git status --porcelain -- .gitignore backend web mobile desktop .github ARCHITECTURE_BRANCHES.md build-and-deploy.ps1
  if ($pendingChanges) {
    git commit -m "feat(v1.2.0): emojis, stickers & creator studio, smooth scroll/ws, and Option B cloud desktop updates"
  }

  $CurrentBranch = (git rev-parse --abbrev-ref HEAD).Trim()
  if ($CurrentBranch -ne "main") {
    git branch -f main HEAD
  }
  git push -u origin main

  $Branches = @("test", "frontend-web", "frontend-mobile", "frontend-desktop")
  foreach ($br in $Branches) {
    Write-Host " -> Synchronisation de la branche '$br' sur GitHub..." -ForegroundColor Gray
    if ($CurrentBranch -ne $br) {
      git branch -f $br HEAD
    }
    git push -u origin $br
  }

  Write-Host "`n==========================================================" -ForegroundColor Green
  Write-Host "  SYNCHRONISATION TERMINEE AVEC SUCCES !" -ForegroundColor Green
  if ($ExeFile) {
    Write-Host "  Installateur Windows : $($ExeFile.FullName)" -ForegroundColor Green
  }
  Write-Host "  Branches GitHub a jour : main, test, frontend-web, frontend-mobile, frontend-desktop" -ForegroundColor Green
  Write-Host "==========================================================" -ForegroundColor Green
} finally {
  Pop-Location
}
