$ErrorActionPreference = "Stop"

$RepoRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $RepoRoot

Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host "  HomiChat - Compilation Windows (.exe) & Branches GitHub" -ForegroundColor Cyan
Write-Host "==========================================================" -ForegroundColor Cyan

# 1. Compilation de l'installateur Windows HomiChat-Setup-1.1.0.exe
Write-Host "`n[1/3] Installation des dependances Electron Desktop..." -ForegroundColor Yellow
Set-Location (Join-Path $RepoRoot "desktop")
npm install
if ($LASTEXITCODE -ne 0) { throw "Echec de npm install dans desktop/" }

Write-Host "`n[2/3] Generation de l'icone HomiChat (.ico) et compilation de HomiChat-Setup-1.1.0.exe..." -ForegroundColor Yellow
$env:HOMICHAT_API_URL = "https://iqchat-backend.onrender.com"
npm run dist:win
if ($LASTEXITCODE -ne 0) { throw "Echec de la compilation de l'installateur Windows .exe" }

$ExeFile = Get-ChildItem -Path (Join-Path $RepoRoot "desktop\dist\HomiChat-Setup-*.exe") | Select-Object -First 1
if (-not $ExeFile) {
  throw "Le fichier HomiChat-Setup-*.exe n'a pas ete trouve dans desktop\dist\"
}
Write-Host "SUCCES : Installateur genere -> $($ExeFile.FullName)" -ForegroundColor Green

# 2. Architecture des branches GitHub (main, test, frontend-web, frontend-mobile, frontend-desktop)
Write-Host "`n[3/3] Synchronisation de l'architecture des branches GitHub..." -ForegroundColor Yellow
Set-Location $RepoRoot

git add .gitignore backend web mobile desktop .github ARCHITECTURE_BRANCHES.md build-and-deploy.ps1
$pendingChanges = git status --porcelain -- .gitignore backend web mobile desktop .github ARCHITECTURE_BRANCHES.md build-and-deploy.ps1
if ($pendingChanges) {
  git commit -m "feat: add HomiChat Windows desktop installer (.exe) and multi-branch CI/CD architecture"
}

# Pousser main (Production)
git branch -M main
git push -u origin main

# Creer / mettre a jour les branches dediees et les pousser sur GitHub
$Branches = @("test", "frontend-web", "frontend-mobile", "frontend-desktop")
foreach ($br in $Branches) {
  Write-Host " -> Synchronisation de la branche '$br' sur GitHub..." -ForegroundColor Gray
  git branch -f $br main
  git push -u origin $br
}

# Revenir sur la branche de test par defaut pour les prochains developpements
git checkout test

Write-Host "`n==========================================================" -ForegroundColor Green
Write-Host "  TOUT EST TERMINE AVEC SUCCES !" -ForegroundColor Green
Write-Host "  Installateur Windows : $($ExeFile.FullName)" -ForegroundColor Green
Write-Host "  Branches GitHub actives : main, test, frontend-web, frontend-mobile, frontend-desktop" -ForegroundColor Green
Write-Host "==========================================================" -ForegroundColor Green

Invoke-Item (Join-Path $RepoRoot "desktop\dist")
