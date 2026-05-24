@echo off
title RecruitAI - Database Setup
cd /d "%~dp0\server"

echo.
echo  Connect to YOUR laptop PostgreSQL
echo  =================================
echo.

if not exist ".env" copy /Y ".env.example" ".env"

echo Step 1: Test which PostgreSQL works on your PC...
echo        Common password tried: run with your password:
echo        node scripts/detectDb.js YOUR_PASSWORD
echo.
set /p PGPASS="Enter your PostgreSQL postgres user password: "

node scripts/detectDb.js %PGPASS%
if errorlevel 1 (
    echo Detection script had issues - check output above.
    pause
    exit /b 1
)

echo.
echo Step 2: Update server\.env DATABASE_URL with your password and port.
echo        Example for PostgreSQL 16:
echo        DATABASE_URL=postgresql://postgres:%PGPASS%@localhost:5432/recruitment_db
echo.
set /p CONFIRM="Press Enter to open .env in Notepad to edit (or Ctrl+C to cancel)..."
notepad .env

echo.
echo Step 3: Create tables in recruitment_db...
node scripts/initLocalDb.js --reset

echo.
echo Done! Open pgAdmin and connect to database: recruitment_db
echo Run queries from: ..\database\supervisor_queries.sql
echo.
pause
