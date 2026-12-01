@echo off
setlocal

set "ROOT=%~dp0"
set "BACKEND=%ROOT%Backend"
set "FRONTEND=%ROOT%Frontend"

echo Starting Mini-LMS...

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is not installed.
  echo Install Node.js LTS from https://nodejs.org and run this file again.
  pause
  exit /b 1
)

if not defined JWT_SECRET (
  for /f "delims=" %%S in ('node -e "process.stdout.write(require('crypto').randomBytes(32).toString('base64'))"') do set "JWT_SECRET=%%S"
  if not defined JWT_SECRET (
    echo Failed to generate a JWT secret.
    pause
    exit /b 1
  )
)

if not exist "%BACKEND%\node_modules" (
  echo Installing backend dependencies...
  pushd "%BACKEND%"
  call npm.cmd install
  if errorlevel 1 (
    echo Backend installation failed.
    popd
    pause
    exit /b 1
  )
  popd
)

if not exist "%FRONTEND%\node_modules" (
  echo Installing frontend dependencies...
  pushd "%FRONTEND%"
  call npm.cmd install --legacy-peer-deps
  if errorlevel 1 (
    echo Frontend installation failed.
    popd
    pause
    exit /b 1
  )
  popd
)

start "Mini-LMS Backend" /D "%BACKEND%" cmd /k npm.cmd start
timeout /t 2 /nobreak >nul
start "Mini-LMS Frontend" /D "%FRONTEND%" cmd /k npm.cmd run dev -- --host 0.0.0.0
timeout /t 5 /nobreak >nul
start "" "http://localhost:5173"

echo Mini-LMS is starting in Chrome.
echo Keep both server windows open while using the website.
endlocal
