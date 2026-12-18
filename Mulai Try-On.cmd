@echo off
setlocal
cd /d "%~dp0"
python "serve-try-on.py"
if errorlevel 1 pause
