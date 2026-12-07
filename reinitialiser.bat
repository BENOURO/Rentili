@echo off
REM RENTILI (application complete) - installe les dependances et remet les donnees de demonstration
cd /d "%~dp0"

echo Installation des dependances Python...
cmd /c "cd backend && venv\Scripts\activate && pip install -r requirements.txt pytest==9.1.0"
echo Installation des dependances du site...
cmd /c "cd frontend && npm install"
echo Creation des tables et des donnees de demonstration...
cmd /c "cd backend && venv\Scripts\activate && python manage.py migrate && python manage.py seed_demo && python manage.py seed_reservations && python manage.py seed_avance"
echo.
echo Termine. Lancez maintenant start.bat
pause
