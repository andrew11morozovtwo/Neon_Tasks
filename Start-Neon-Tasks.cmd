@echo off
chcp 65001 >nul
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
  echo Python не найден. Установите Python и попробуйте снова.
  echo https://www.python.org/downloads/
  pause
  exit /b 1
)

echo Neon Tasks запускается...
echo Адрес: http://localhost:%PORT%/
echo Закройте это окно, чтобы остановить локальный сервер.
echo.
start "" "http://localhost:%PORT%/"
%PY% -m http.server %PORT%
