# Relais pratique si le script est lance depuis le sous-dossier desktop/
& (Join-Path $PSScriptRoot "..\build-and-deploy.ps1") @args
