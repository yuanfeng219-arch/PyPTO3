@echo off
chcp 65001 >nul
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0_serve.ps1" -Port 18765 -Root "%~dp0"
