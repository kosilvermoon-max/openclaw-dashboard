#!/bin/bash
# ClawBot Platform - Linux/macOS Launcher
# ========================================

set -e

echo ""
echo "========================================"
echo " CLAWBOT MULTI-AGENT PLATFORM"
echo " Unix Launcher v1.0"
echo "========================================"
echo ""

# Check for Docker
if ! command -v docker &> /dev/null; then
    echo "[ERROR] Docker not found. Please install Docker."
    exit 1
fi

# Check if Docker is running
if ! docker info &> /dev/null; then
    echo "[ERROR] Docker is not running. Please start Docker."
    exit 1
fi

echo "[1/5] Docker detected and running."

# Start Docker services
echo "[2/5] Starting Redis and PostgreSQL..."
docker-compose up -d redis postgres

# Wait for services
echo "[3/5] Waiting for services to be ready..."
sleep 10

# Install backend dependencies
echo "[4/5] Installing backend dependencies..."
cd backend
if [ ! -d "node_modules" ]; then
    npm install
fi
cd ..

# Install Python dependencies
echo "[5/5] Installing Python dependencies..."
cd agents
if [ ! -d "venv" ]; then
    python3 -m venv venv
fi
source venv/bin/activate
pip install -r requirements.txt --quiet
cd ..

echo ""
echo "========================================"
echo " SERVICES READY"
echo "========================================"
echo ""
echo " Redis:      localhost:6379"
echo " PostgreSQL: localhost:5432"
echo " Backend:    localhost:3000"
echo " Dashboard:  Open frontend/index.html"
echo ""
echo " To start backend:"
echo "   cd backend && npm start"
echo ""
echo " To launch bot swarm:"
echo "   cd agents && python swarm_launcher.py -n 100"
echo ""

# Open dashboard
if command -v xdg-open &> /dev/null; then
    xdg-open "frontend/index.html" &
elif command -v open &> /dev/null; then
    open "frontend/index.html" &
fi

# Start backend
echo "Starting backend server..."
cd backend
npm start &
cd ..

echo ""
echo "[SUCCESS] ClawBot Platform is running!"
echo "Press Ctrl+C to stop..."
wait
