@echo off
cd /d "%~dp0"
where py >nul 2>nul
if %errorlevel% equ 0 (
    py -3 Abrir-Bloom.py
    goto :end
)
where python >nul 2>nul
if %errorlevel% equ 0 (
    python Abrir-Bloom.py
    goto :end
)
powershell -NoLogo -NoProfile -File "%~dp0Abrir-Bloom.ps1"
:end
if errorlevel 1 pause
