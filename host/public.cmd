@echo off
"%~dp0node.exe" "%~dp0start.cjs" --public
if errorlevel 1 pause
