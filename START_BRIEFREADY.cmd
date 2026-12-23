@echo off
setlocal
cd /d "%~dp0backend"
if not exist ".env" (
  echo Copy your existing BriefReady backend\.env into this backend folder first.
  echo Do not share that file. See START_HERE.txt.
  pause
  exit /b 1
)
if not exist "venv\Scripts\python.exe" (
  echo Creating the Python virtual environment for this new folder...
  python -m venv venv
  if errorlevel 1 goto failed
)
if not exist "venv\briefready_dependencies_installed" (
  echo Installing backend dependencies. This may take a few minutes.
  "venv\Scripts\python.exe" -m pip install -r requirements.txt
  if errorlevel 1 goto failed
  echo installed>"venv\briefready_dependencies_installed"
)
echo.
echo Starting BriefReady. Open http://127.0.0.1:8000/ in Chrome when startup completes.
echo Keep this window open. Press Ctrl+C to stop.
"venv\Scripts\python.exe" -m uvicorn main:app --host 127.0.0.1 --port 8000
if errorlevel 1 goto failed
exit /b 0
:failed
echo.
echo Startup failed. Read the error above and check START_HERE.txt.
pause
exit /b 1
