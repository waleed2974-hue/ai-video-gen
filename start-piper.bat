@echo off
rem Starts the Piper voice server on http://localhost:5000 (keep this window open).
setlocal
cd /d "%~dp0piper-voices"

set PY=
where py >nul 2>nul && set PY=py -3
if not defined PY set PY=python

echo Piper is running at http://localhost:5000  -  keep this window open.
echo In ReelForge, go to Settings, Voice-over, Piper TTS and press Test.
%PY% -m piper.http_server -m en_US-lessac-medium
pause
