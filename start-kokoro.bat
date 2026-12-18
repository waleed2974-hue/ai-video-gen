@echo off
rem Starts the Kokoro voice server on http://localhost:8880 (keep this window open).
setlocal
cd /d "%~dp0Kokoro-FastAPI" || (
  echo Kokoro-FastAPI folder not found. Run install-kokoro.bat first.
  pause & exit /b 1
)
set "PATH=%LOCALAPPDATA%\Microsoft\WinGet\Links;%USERPROFILE%\.local\bin;%PATH%"
echo Starting Kokoro at http://localhost:8880  -  keep this window open.
echo When you see "Uvicorn running", go to ReelForge: Settings, Voice-over, Kokoro TTS, press Test.
powershell -NoProfile -ExecutionPolicy Bypass -File ".\start-cpu.ps1"
pause
