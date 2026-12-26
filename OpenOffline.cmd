@echo off
setlocal
if not exist "%~dp0dist\index.html" (
  echo Build the offline guide first: npm run build
  pause
  exit /b 1
)
start "" "%~dp0dist\index.html"
