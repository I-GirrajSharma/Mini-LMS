@echo off
setlocal

set "PROJECT=%~dp0"
set "SHORTCUT=%USERPROFILE%\Desktop\Mini-LMS.lnk"

powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "$project = '%PROJECT%'; $shortcutPath = '%SHORTCUT%'; $shell = New-Object -ComObject WScript.Shell; $shortcut = $shell.CreateShortcut($shortcutPath); $shortcut.TargetPath = Join-Path $project 'Start-Mini-LMS.bat'; $shortcut.WorkingDirectory = $project; $shortcut.Description = 'Start Mini-LMS university learning portal'; $shortcut.IconLocation = ($env:SystemRoot + '\System32\SHELL32.dll,220'); $shortcut.Save()"

if exist "%SHORTCUT%" (
  echo Mini-LMS shortcut created on the desktop.
) else (
  echo Could not create the shortcut.
)
pause
