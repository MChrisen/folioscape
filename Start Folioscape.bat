@echo off
setlocal
cd /d "%~dp0"
title Folioscape

where node >nul 2>&1
if errorlevel 1 goto :need_node

set "NODE_MAJOR="
for /f "usebackq delims=" %%v in (`node -p "parseInt(process.versions.node,10)" 2^>nul`) do set "NODE_MAJOR=%%v"
if not defined NODE_MAJOR goto :need_node
set /a "NODE_NUM=NODE_MAJOR+0" 2>nul
if %NODE_NUM% LSS 22 goto :need_node

node server.mjs --open
if errorlevel 1 (
  echo.
  pause
  exit /b 1
)
exit /b 0

:need_node
echo.
if defined NODE_MAJOR echo Folioscape needs Node.js 22 or newer - found Node.js %NODE_MAJOR%.
if not defined NODE_MAJOR echo Folioscape needs Node.js 22 or newer, and Node.js was not found.
echo Opening https://nodejs.org/ so you can install the LTS version.
echo Once installed, double-click Start Folioscape.bat again.
echo.
start "" "https://nodejs.org/"
pause
exit /b 1
