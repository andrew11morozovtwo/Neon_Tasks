@echo off
chcp 65001 >nul
setlocal EnableExtensions

set "APP_NAME=Neon Tasks"
set "INSTALL_DIR=%LOCALAPPDATA%\NeonTasks"
set "APP_DIR=%INSTALL_DIR%\app"
set "SCRIPT_DIR=%~dp0"
set "SHORTCUT=%USERPROFILE%\Desktop\Neon Tasks.lnk"

echo ==========================================
echo   Установка %APP_NAME%
echo ==========================================
echo.

where python >nul 2>nul
if %errorlevel%==0 goto :python_ok
where py >nul 2>nul
if %errorlevel%==0 goto :python_ok

echo [ОШИБКА] Python не найден.
echo Установите Python: https://www.python.org/downloads/
echo Затем запустите Install.cmd снова.
echo.
pause
exit /b 1

:python_ok

if exist "%APP_DIR%" (
  echo Удаляю предыдущую установку...
  rmdir /s /q "%APP_DIR%"
)

mkdir "%APP_DIR%" >nul 2>nul
mkdir "%APP_DIR%\js" >nul 2>nul
mkdir "%APP_DIR%\styles" >nul 2>nul

echo Копирую файлы...
copy /Y "%SCRIPT_DIR%index.html" "%APP_DIR%\index.html" >nul
copy /Y "%SCRIPT_DIR%favicon.svg" "%APP_DIR%\favicon.svg" >nul
copy /Y "%SCRIPT_DIR%Start-Neon-Tasks.cmd" "%APP_DIR%\Start-Neon-Tasks.cmd" >nul
xcopy "%SCRIPT_DIR%js\*" "%APP_DIR%\js\" /E /Y /I /Q >nul
xcopy "%SCRIPT_DIR%styles\*" "%APP_DIR%\styles\" /E /Y /I /Q >nul

if exist "%SCRIPT_DIR%fonts" (
  xcopy "%SCRIPT_DIR%fonts\*" "%APP_DIR%\fonts\" /E /Y /I /Q >nul
)

echo Создаю ярлык на рабочем столе...
set "PS1=%TEMP%\neon_tasks_shortcut.ps1"
> "%PS1%" echo $ErrorActionPreference = 'Stop'
>> "%PS1%" echo $desktop = [Environment]::GetFolderPath('Desktop')
>> "%PS1%" echo if (-not $desktop) { $desktop = Join-Path $env:USERPROFILE 'Desktop' }
>> "%PS1%" echo $shortcutPath = Join-Path $desktop 'Neon Tasks.lnk'
>> "%PS1%" echo $ws = New-Object -ComObject WScript.Shell
>> "%PS1%" echo $s = $ws.CreateShortcut($shortcutPath)
>> "%PS1%" echo $s.TargetPath = '%APP_DIR%\Start-Neon-Tasks.cmd'
>> "%PS1%" echo $s.WorkingDirectory = '%APP_DIR%'
>> "%PS1%" echo $s.Description = 'Neon Tasks'
>> "%PS1%" echo $s.IconLocation = '%SystemRoot%\System32\SHELL32.dll,220'
>> "%PS1%" echo $s.Save()
>> "%PS1%" echo Write-Output $shortcutPath

for /f "usebackq delims=" %%D in (`powershell -NoProfile -ExecutionPolicy Bypass -File "%PS1%"`) do set "SHORTCUT_CREATED=%%D"
set "PS_ERR=%errorlevel%"
del "%PS1%" >nul 2>nul

if not "%PS_ERR%"=="0" (
  echo [ПРЕДУПРЕЖДЕНИЕ] Не удалось создать ярлык автоматически.
  echo Запускайте приложение файлом: %APP_DIR%\Start-Neon-Tasks.cmd
) else (
  echo Ярлык создан: %SHORTCUT_CREATED%
)

echo.
echo Установка завершена.
echo Папка: %APP_DIR%
echo Запуск: дважды нажмите ярлык "Neon Tasks" на рабочем столе.
echo Если ярлыка нет, запустите: %APP_DIR%\Start-Neon-Tasks.cmd
echo.
pause
