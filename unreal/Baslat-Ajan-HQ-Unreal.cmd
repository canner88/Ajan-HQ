@echo off
setlocal
cd /d "%~dp0"
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0Tools\Build-AjanHQ.ps1" -Action Launch
if errorlevel 1 pause
endlocal
