@echo off
cd /d "%~dp0"
echo Starting Geomoo Smart Cattle Tracking...
python python\geomoo_engine.py --standalone --port 3000
if errorlevel 1 (
  python3 python\geomoo_engine.py --standalone --port 3000
)
pause
