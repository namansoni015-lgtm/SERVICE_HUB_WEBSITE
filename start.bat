
@echo off
title ServiceHub - Website
cd /d "%~dp0"

echo Starting ServiceHub...
start "" http://localhost:3000

call npm run dev

pause
