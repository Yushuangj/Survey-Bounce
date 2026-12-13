@echo off
"%~dp0node.exe" "%~dp0start.cjs" --lan
if errorlevel 1 pause
