@echo off
cd /d "%~dp0"
node src\office-server.mjs --port 4796 --openbot-db "%APPDATA%\OpenBot\openbot.db"
pause
