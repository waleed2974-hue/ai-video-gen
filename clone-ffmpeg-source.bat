@echo off
rem Downloads the FFmpeg source code into a folder named "ffmpeg" next to this file.
cd /d "%~dp0"
where git >nul 2>nul || (
  echo Git was not found. Install it with:  winget install Git.Git
  echo or from https://git-scm.com/download/win  then run this file again.
  pause & exit /b 1
)
git clone https://git.ffmpeg.org/ffmpeg.git ffmpeg
echo.
echo Done. Note: this is source code only. To USE FFmpeg, run install-ffmpeg.bat.
pause
