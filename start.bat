@echo off
REM ClawBot Platform - Windows Launcher
REM ====================================

echo.
echo  ========================================
echo   CLAWBOT MULTI-AGENT PLATFORM
echo   Windows Launcher v1.0
echo  ========================================
echo.

REM Check for Docker
where docker >nul 2>nul
if %ERRORLEVEL% neq 0 (
    echo [ERROR] Docker not found. Please install Docker Desktop.
    echo Download: https://www.docker.com/products/docker-desktop
    pause
    exit /b 1
)

REM Check if Docker is running
docker info >nul 2>nul
if %ERRORLEVEL% neq 0 (
    echo [ERROR] Docker is not running. Please start Docker Desktop.
    pause
    exit /b 1
)

echo [1/5] Docker detected and running.

REM Start Docker services
echo [2/5] Starting Redis and PostgreSQL...
docker-compose up -d redis postgres

REM Wait for services to be healthy
echo [3/5] Waiting for services to be ready...
timeout /t 10 /nobreak >nul

REM Install backend dependencies
echo [4/5] Installing backend dependencies...
cd backend
if not exist node_modules (
    call npm install
)
cd ..

REM Install Python dependencies
echo [5/5] Installing Python dependencies...
cd agents
if not exist venv (
    python -m venv venv
)
call venv\Scripts\activate.bat
pip install -r requirements.txt --quiet
cd ..

echo.
echo  ========================================
echo   SERVICES READY
echo  ========================================
echo.
echo  Redis:      localhost:6379
echo  PostgreSQL: localhost:5432
echo  Backend:    localhost:3000
echo  Dashboard:  Open frontend\index.html
echo.
echo  To start backend:
echo    cd backend ^&^& npm start
echo.
echo  To launch bot swarm:
echo    cd agents ^&^& python swarm_launcher.py -n 100
echo.

REM Open dashboard in browser
start "" "frontend\index.html"

REM Start backend
echo Starting backend server...
cd backend
start "ClawBot Backend" cmd /k "npm start"
cd ..

echo.
echo [SUCCESS] ClawBot Platform is running!
echo Press any key to exit this launcher...
pause >nul
