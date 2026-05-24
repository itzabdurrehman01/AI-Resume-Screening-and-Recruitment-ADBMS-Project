@echo off
title RecruitAI - Stopping...
setlocal

cd /d "%~dp0"

echo.
echo  Stopping RecruitAI services...
echo.

taskkill /FI "WINDOWTITLE eq RecruitAI - API*" /F >nul 2>&1
taskkill /FI "WINDOWTITLE eq RecruitAI - Frontend*" /F >nul 2>&1
taskkill /FI "WINDOWTITLE eq RecruitAI - Database*" /F >nul 2>&1

for /f "tokens=5" %%a in ('netstat -aon 2^>nul ^| findstr ":3000 " ^| findstr "LISTENING"') do taskkill /F /PID %%a >nul 2>&1
for /f "tokens=5" %%a in ('netstat -aon 2^>nul ^| findstr ":5000 " ^| findstr "LISTENING"') do taskkill /F /PID %%a >nul 2>&1

echo   Done. API and Frontend stopped. PostgreSQL service keeps running.
echo.
pause
