@echo off
setlocal enabledelayedexpansion
chcp 65001 >nul
cd /d "%~dp0"

echo ==================================================
echo   BLOCKLY STUDIO - UPLOAD / PUSH KE GITHUB
echo ==================================================
echo.

:: Cari git.exe di PATH atau lokasi instalasi standar Windows
set "GIT_BIN=git"
where git >nul 2>&1
if errorlevel 1 (
    if exist "%ProgramFiles%\Git\cmd\git.exe" (
        set "GIT_BIN=%ProgramFiles%\Git\cmd\git.exe"
    ) else if exist "%LocalAppData%\Programs\Git\cmd\git.exe" (
        set "GIT_BIN=%LocalAppData%\Programs\Git\cmd\git.exe"
    ) else (
        echo [PERHATIAN] Git belum terpasang di komputer ini.
        echo     Silakan download dan install "Git for Windows" terlebih dahulu:
        echo     https://git-scm.com/download/win
        echo.
        pause
        exit /b 1
    )
)

:: Pastikan .gitignore ada agar node_modules & dist tidak ikut ter-upload
if not exist ".gitignore" (
    echo [PERHATIAN] File .gitignore tidak ditemukan. Membatalkan agar node_modules tidak ikut terunggah.
    pause
    exit /b 1
)

:: Inisialisasi git jika belum ada folder .git
if not exist ".git" (
    echo [*] Menginisialisasi repositori Git lokal...
    "%GIT_BIN%" init
    "%GIT_BIN%" branch -M main
)

:: Pastikan identitas Git (user.name & user.email) sudah terisi
for /f "delims=" %%i in ('"%GIT_BIN%" config user.name 2^>nul') do set "GIT_NAME=%%i"
if "%GIT_NAME%"=="" (
    set /p "INPUT_NAME=Masukkan Nama untuk commit Git [Enter = varez12]: "
    if "!INPUT_NAME!"=="" set "INPUT_NAME=varez12"
    "%GIT_BIN%" config user.name "!INPUT_NAME!"
)

for /f "delims=" %%i in ('"%GIT_BIN%" config user.email 2^>nul') do set "GIT_EMAIL=%%i"
if "%GIT_EMAIL%"=="" (
    set /p "INPUT_EMAIL=Masukkan Email akun GitHub Anda [Enter = varez12@users.noreply.github.com]: "
    if "!INPUT_EMAIL!"=="" set "INPUT_EMAIL=varez12@users.noreply.github.com"
    "%GIT_BIN%" config user.email "!INPUT_EMAIL!"
)

:: Pastikan remote origin sudah diatur
for /f "delims=" %%i in ('"%GIT_BIN%" remote get-url origin 2^>nul') do set "REMOTE_URL=%%i"
if "%REMOTE_URL%"=="" (
    echo.
    set /p "INPUT_REMOTE=URL Repo GitHub [Enter = https://github.com/varez12/blockly-studio.git]: "
    if "!INPUT_REMOTE!"=="" set "INPUT_REMOTE=https://github.com/varez12/blockly-studio.git"
    "%GIT_BIN%" remote add origin "!INPUT_REMOTE!"
    set "REMOTE_URL=!INPUT_REMOTE!"
)

echo [*] Remote target: !REMOTE_URL!
echo [*] Menambahkan file proyek ^(node_modules ^& dist diabaikan .gitignore^)...
"%GIT_BIN%" add .

:: Cek apakah ada perubahan yang siap di-commit
"%GIT_BIN%" diff --cached --quiet
if errorlevel 1 (
    echo.
    "%GIT_BIN%" status --short
    echo.
    set /p "COMMIT_MSG=Pesan commit [Enter = Update Blockly Studio]: "
    if "!COMMIT_MSG!"=="" set "COMMIT_MSG=Update Blockly Studio"
    "%GIT_BIN%" commit -m "!COMMIT_MSG!"
) else (
    echo [*] Tidak ada perubahan baru untuk di-commit. Melanjutkan sinkronisasi...
)

:: Sinkronkan bila repo GitHub sudah punya commit awal (mis. README.md) atau pembaruan lain
echo.
echo [*] Memeriksa sinkronisasi dengan GitHub ^(origin/main^)...
"%GIT_BIN%" fetch origin main >nul 2>&1
"%GIT_BIN%" rev-parse --verify origin/main >nul 2>&1
if errorlevel 1 goto do_push

"%GIT_BIN%" merge-base --is-ancestor origin/main HEAD >nul 2>&1
if not errorlevel 1 goto do_push

"%GIT_BIN%" merge-base HEAD origin/main >nul 2>&1
if errorlevel 1 (
    echo [*] Repo GitHub sudah berisi commit awal ^(mis. README.md^). Menggabungkan riwayat...
    "%GIT_BIN%" pull origin main --allow-unrelated-histories --no-edit
) else (
    echo [*] Menarik perubahan terbaru dari GitHub ^(rebase^)...
    "%GIT_BIN%" pull --rebase origin main
)
if errorlevel 1 (
    echo.
    echo [GAGAL] Terjadi konflik saat menggabungkan dengan GitHub.
    echo     Selesaikan konflik lalu jalankan ulang push-github.bat.
    echo.
    pause
    exit /b 1
)

:do_push
echo.
echo [*] Mengirim ke GitHub ^(branch main^)...
"%GIT_BIN%" branch -M main
"%GIT_BIN%" push -u origin main

if errorlevel 1 (
    echo.
    echo [GAGAL] Push ke GitHub belum berhasil. Pastikan:
    echo     1. Repositori sudah dibuat di GitHub sesuai URL di atas.
    echo     2. Anda sudah login di jendela Git Credential Manager yang muncul.
) else (
    echo.
    echo [OK] Berhasil di-push ke GitHub!
)

echo.
pause
