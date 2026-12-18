@echo off
rem Installs Piper TTS (free, offline) with its HTTP server and one English voice.
setlocal
cd /d "%~dp0"

set PY=
where py >nul 2>nul && set PY=py -3
if not defined PY where python >nul 2>nul && set PY=python
if not defined PY (
  echo Python was not found. Install it from https://www.python.org/downloads/
  echo and tick "Add python.exe to PATH" during setup, then run this file again.
  pause
  exit /b 1
)

echo === Installing Piper TTS ...
%PY% -m pip install --upgrade "piper-tts[http]" || goto :error

if not exist "piper-voices" mkdir "piper-voices"
cd /d "%~dp0piper-voices"
echo === Downloading voice en_US-lessac-medium ...
%PY% -m piper.download_voices en_US-lessac-medium || goto :error

echo.
echo Done! Double-click start-piper.bat to start the voice server.
pause
exit /b 0

:error
echo.
echo Something went wrong. Scroll up to see the error message.
pause
exit /b 1
