@echo off
REM RENTILI (application complete) - lance le backend et le frontend, puis ouvre le site
cd /d "%~dp0"

echo Mise a jour de la base de donnees...
cmd /c "cd backend && venv\Scripts\activate && python manage.py migrate"

start "RENTILI complet - Backend (Django)" cmd /k "cd backend && venv\Scripts\activate && python manage.py runserver 8001"
start "RENTILI complet - Frontend (React)" cmd /k "cd frontend && npm run dev -- --host"

echo Demarrage des serveurs...
timeout /t 6 /nobreak >nul
start http://localhost:5173
