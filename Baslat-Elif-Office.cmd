@echo off
cd /d "%~dp0"
where node >nul 2>nul || (echo Node.js 20 veya daha yeni surum gerekli. & pause & exit /b 1)
echo Elif Ops kontrol merkezi: http://127.0.0.1:4786/studio/
echo Kapatmak icin Ctrl+C.
node src\office-server.mjs --state portfolio-state.json --port 4786
pause
