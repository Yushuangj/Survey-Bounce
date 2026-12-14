@echo off
"%~dp0node.exe" "%~dp0start.cjs" --public --backup
if errorlevel 1 pause
