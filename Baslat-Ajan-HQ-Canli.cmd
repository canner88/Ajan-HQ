@echo off
cd /d "%~dp0"
node tools\start.mjs --live %*
pause
