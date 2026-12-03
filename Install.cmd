@echo off
chcp 65001 >nul
setlocal EnableExtensions

set "APP_NAME=Neon Tasks"
set "INSTALL_DIR=%LOCALAPPDATA%\NeonTasks"
set "APP_DIR=%INSTALL_DIR%\app"
set "SCRIPT_DIR=%~dp0"

echo ==========================================
echo   Установка %APP_NAME%
echo ==========================================
echo.

where python >nul 2>nul
if errorlevel 1 (
  where py >nul 2>nul
  if errorlevel 1 (
    echo [ОШИБКА] Python не найден.
    echo Установите Python с https://www.python.org/downloads/
    echo и повторите установку.
    echo.
    pause
    exit /b 1
  )
)

if exist "%APP_DIR%" (
  echo Удаляю предыдущую установку...
  rmdir /s /q "%APP_DIR%"
)

mkdir "%APP_DIR%" >nul 2>nul

echo Копирую файлы...
xcopy "%SCRIPT_DIR%index.html" "%APP_DIR%\" /Y /I >nul
xcopy "%SCRIPT_DIR%favicon.svg" "%APP_DIR%\" /Y /I >nul
xcopy "%SCRIPT_DIR%js" "%APP_DIR%\js\" /E /Y /I >nul
xcopy "%SCRIPT_DIR%styles" "%APP_DIR%\styles\" /E /Y /I >nul

if exist "%SCRIPT_DIR%fonts" (
  xcopy "%SCRIPT_DIR%fonts" "%APP_DIR%\fonts\" /E /Y /I >nul
)

REM Create launcher
> "%APP_DIR%\Start-Neon-Tasks.cmd" (
  echo @echo off
  echo chcp 65001 ^>nul
  echo setlocal
  echo cd /d "%%~dp0"
  echo set "PORT=8080"
  echo where python ^>nul 2^>nul
  echo if %%errorlevel%%==0 ^(
  echo   set "PY=python"
  echo ^) else ^(
  echo   where py ^>nul 2^>nul
  echo   if %%errorlevel%%==0 ^(
  echo     set "PY=py"
  echo   ^) else ^(
  echo     echo Python не найден. Установите Python и попробуйте снова.
  echo     pause
  echo     exit /b 1
  echo   ^)
  echo ^)
  echo start "" "http://localhost:%%PORT%%/"
  echo echo Neon Tasks запущен: http://localhost:%%PORT%%/
  echo echo Закройте это окно, чтобы остановить локальный сервер.
  echo %%PY%% -m http.server %%PORT%%
)

REM Create desktop shortcut via PowerShell
set "SHORTCUT=%USERPROFILE%\Desktop\Neon Tasks.lnk"
powershell -NoProfile -ExecutionPolicy Bypass -Command "$ws = New-Object -ComObject WScript.Shell; $s = $ws.CreateShortcut('%SHORTCUT%'); $s.TargetPath = '%APP_DIR%\Start-Neon-Tasks.cmd'; $s.WorkingDirectory = '%APP_DIR%'; $s.Description = 'Neon Tasks - локальный трекер задач'; $s.IconLocation = '%SystemRoot%\System32\SHELL32.dll,220'; $s.Save()"

if errorlevel 1 (
  echo [ПРЕДУПРЕЖДЕНИЕ] Не удалось создать ярлык на рабочем столе.
  echo Вы можете запустить приложение вручную: "%APP_DIR%\Start-Neon-Tasks.cmd"
) else (
  echo Ярлык создан: "%SHORTCUT%"
)

echo.
echo Установка завершена.
echo Папка приложения: "%APP_DIR%"
echo.
echo Дважды нажмите ярлык "Neon Tasks" на рабочем столе, чтобы запустить приложение.
echo.
pause
