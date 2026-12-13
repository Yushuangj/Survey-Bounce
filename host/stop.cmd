@echo off
"%~dp0node.exe" "%~dp0start.cjs" --stop
if errorlevel 1 pause
