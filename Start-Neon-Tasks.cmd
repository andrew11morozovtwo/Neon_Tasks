@echo off
setlocal
cd /d "%~dp0"

set "PORT=8080"
set "PY="

where python >nul 2>nul
if %errorlevel%==0 set "PY=python"

if not defined PY (
  where py >nul 2>nul
  if %errorlevel%==0 set "PY=py"
)

if not defined PY (
  echo Python not found. Install Python and try again.
  echo https://www.python.org/downloads/
  pause
  exit /b 1
)

echo Starting Neon Tasks...
echo URL: http://localhost:%PORT%/
echo Close this window to stop the local server.
echo.
start "" "http://localhost:%PORT%/"
%PY% -m http.server %PORT%
