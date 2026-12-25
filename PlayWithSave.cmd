@echo off
setlocal
cd /d "%~dp0"
powershell.exe -NoProfile -STA -Command ^
  "$ErrorActionPreference='Stop'; [Console]::OutputEncoding=[Text.UTF8Encoding]::new(); Add-Type -AssemblyName System.Windows.Forms; $dialog=[Windows.Forms.OpenFileDialog]::new(); $dialog.InitialDirectory=Join-Path $env:APPDATA 'EldenRing'; $dialog.Filter='Elden Ring (ER0000.sl2)|ER0000.sl2'; if ($dialog.ShowDialog() -ne 'OK') {exit 0}; & node .\scripts\play-local.mjs $dialog.FileName | ForEach-Object { if ($_ -match '^http://127[.]0[.]0[.]1:[0-9]+/[0-9a-f]{64}$') {Start-Process -FilePath $_} else {Write-Host $_} }; exit $LASTEXITCODE"
if errorlevel 1 pause
