@echo off
setlocal EnableDelayedExpansion
title EcoPulse ESG - Unified Frontend Dev Server (React + TypeScript + Vite)
cd /d "%~dp0"

echo ============================================================================
echo   EcoPulse ESG - Unified Frontend Dev Server (http://localhost:5173)
echo ============================================================================
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Node.js is not installed or not on PATH.
  echo Please install Node.js LTS from https://nodejs.org/ and retry.
  pause
  exit /b 1
)

if not exist "node_modules\.bin\vite.cmd" (
  echo Installing frontend npm dependencies...
  call npm.cmd install
  if errorlevel 1 (
    echo [ERROR] npm install failed.
    pause
    exit /b 1
  )
)

REM Auto-start backend in a new window if port 8000 is not listening yet
netstat -ano | findstr /R /C:":8000 .*LISTENING" >nul 2>nul
if errorlevel 1 (
  if exist "..\backend\start-backend.bat" (
    echo Backend is not running on port 8000. Launching backend\start-backend.bat...
    start "EcoPulse ESG - Backend" cmd /k "cd /d "%~dp0..\backend" && call start-backend.bat"
    echo Waiting for FastAPI backend on http://127.0.0.1:8000 ...
    for /l %%i in (1,1,15) do (
      netstat -ano | findstr /R /C:":8000 .*LISTENING" >nul 2>nul
      if not errorlevel 1 goto :backend_ready
      timeout /t 1 /nobreak >nul
    )
  ) else (
    echo [WARN] backend\start-backend.bat not found. API proxy requires port 8000.
  )
)
:backend_ready

echo.
echo Starting EcoPulse ESG Frontend at http://localhost:5173 ...
start /b "" cmd /c "timeout /t 2 /nobreak >nul && start "" http://localhost:5173"
call npm.cmd run dev
pause
