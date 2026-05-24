@echo off
title RecruitAI - Starting...
setlocal EnableDelayedExpansion

cd /d "%~dp0"
set "ROOT=%cd%"
set "SERVER=%ROOT%\server"
set "CLIENT=%ROOT%\client"

echo.
echo  ============================================
echo   RecruitAI - One-Click Startup
echo   Using YOUR laptop PostgreSQL (port 5432)
echo  ============================================
echo.

where node >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Node.js not found. Install from https://nodejs.org/
    pause
    exit /b 1
)

if not exist "%SERVER%\node_modules\" (
    echo Installing server dependencies...
    cd /d "%SERVER%" && call npm install && cd /d "%ROOT%"
)

if not exist "%CLIENT%\node_modules\" (
    echo Installing client dependencies...
    cd /d "%CLIENT%" && call npm install && cd /d "%ROOT%"
)

if not exist "%SERVER%\.env" (
    copy /Y "%SERVER%\.env.example" "%SERVER%\.env" >nul
    echo.
    echo  IMPORTANT: Edit server\.env and set your PostgreSQL password in DATABASE_URL
    echo  Example: postgresql://postgres:YOUR_PASSWORD@localhost:5432/recruitment_db
    echo.
    pause
)

:: Test database connection and init schema if needed
echo Checking connection to local PostgreSQL...
cd /d "%SERVER%"
node scripts/initLocalDb.js
if errorlevel 1 (
    echo.
    echo [ERROR] Cannot connect to PostgreSQL.
    echo.
    echo  Fix server\.env DATABASE_URL:
    echo    - Host: localhost
    echo    - Port: 5432 ^(PostgreSQL 16^) or 5433 ^(PostgreSQL 18^)
    echo    - User: postgres
    echo    - Password: your pgAdmin password
    echo.
    echo  Test passwords: node scripts/detectDb.js YOUR_PASSWORD
    echo.
    pause
    exit /b 1
)
cd /d "%ROOT%"

echo.
echo Starting API (port 5000) and Frontend (port 3000)...
start "RecruitAI - API" /D "%SERVER%" cmd /k "npm run dev"
timeout /t 2 /nobreak >nul
start "RecruitAI - Frontend" /D "%CLIENT%" cmd /k "npm run dev"

timeout /t 4 /nobreak >nul
start "" "http://localhost:3000"

echo.
echo  ============================================
echo   Started!  Website: http://localhost:3000
echo  ============================================
echo.
echo   Data is stored in YOUR PostgreSQL:
echo     Database name: recruitment_db
echo     View in pgAdmin: localhost:5432
echo     SQL queries:    database\supervisor_queries.sql
echo.
echo   Resume files on disk: server\uploads\
echo.
pause
