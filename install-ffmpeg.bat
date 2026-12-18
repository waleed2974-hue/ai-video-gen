@echo off
rem Installs a ready-to-use FFmpeg build (free) and adds it to PATH.
where winget >nul 2>nul || (
  echo winget was not found. Download FFmpeg from https://www.gyan.dev/ffmpeg/builds/
  pause & exit /b 1
)
winget install --id Gyan.FFmpeg -e --accept-source-agreements
echo.
echo Done. Close and reopen ReelForge, then go to Settings, Video rendering, FFmpeg and press Test.
pause
