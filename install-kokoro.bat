@echo off
rem Downloads Kokoro-FastAPI (free, offline voices) next to this file and prepares it.
setlocal
cd /d "%~dp0"
set "PATH=%LOCALAPPDATA%\Microsoft\WinGet\Links;%USERPROFILE%\.local\bin;%ProgramFiles%\Git\cmd;%PATH%"

where git >nul 2>nul || (
  echo === Installing Git ...
  winget install --id Git.Git -e --accept-source-agreements --accept-package-agreements || goto :error
  set "PATH=%ProgramFiles%\Git\cmd;%PATH%"
)

where uv >nul 2>nul || (
  echo === Installing uv ^(Python package manager^) ...
  winget install --id astral-sh.uv -e --accept-source-agreements --accept-package-agreements || goto :error
)
where uv >nul 2>nul || (
  echo uv was installed but this window cannot see it yet. Close this window and run install-kokoro.bat again.
  pause & exit /b 1
)

if exist "Kokoro-FastAPI\.git" (
  echo === Updating Kokoro-FastAPI ...
  git -C Kokoro-FastAPI pull || goto :error
) else (
  echo === Downloading Kokoro-FastAPI ...
  git clone https://github.com/remsky/Kokoro-FastAPI.git || goto :error
)

cd Kokoro-FastAPI
if not exist ".venv" (
  echo === Creating Python environment ...
  uv venv --python 3.10 || goto :error
)

echo.
echo Done! Now double-click start-kokoro.bat.
echo The first start downloads the voice model ^(about 300 MB^) and can take a few minutes.
pause
exit /b 0

:error
echo.
echo Something went wrong. Scroll up to see the error message.
pause
exit /b 1
