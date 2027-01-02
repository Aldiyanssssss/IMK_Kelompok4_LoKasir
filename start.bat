@echo off
setlocal
cd /d "%~dp0"

set "PY_BIN="
if exist ".venv\Scripts\python.exe" (
    set "PY_BIN=.venv\Scripts\python.exe"
) else (
    where python >nul 2>&1
    if not errorlevel 1 (
        set "PY_BIN=python"
    ) else (
        where py >nul 2>&1
        if not errorlevel 1 (
            set "PY_BIN=py -3"
        )
    )
)

if "%PY_BIN%"=="" (
    echo [error] Python tidak ditemukan. Pasang Python 3.10+ terlebih dahulu.
    pause
    exit /b 1
)

call %PY_BIN% main.py %*
if errorlevel 1 (
    echo.
    echo [error] Aplikasi berhenti dengan kesalahan. Periksa pesan di atas.
    pause
    exit /b 1
)

endlocal
