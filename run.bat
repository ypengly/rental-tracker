@echo off
echo 🏠 Starting RentLedger...

echo Starting PostgreSQL...
start /b cmd /c "cd C:\Program Files\PostgreSQL\18\bin && pg_ctl -D C:\Program Files\PostgreSQL\18\data start"

echo Starting Backend...
start cmd /k "cd D:\2_Daily_PJ\rental-tracker\backend && npm run dev"

echo Starting Frontend...
start cmd /k "cd D:\2_Daily_PJ\rental-tracker\frontend && npm run dev"

echo.
echo ✅ All services started!
echo 🔗 Backend: http://localhost:4000
echo 🔗 Frontend: http://localhost:5173
echo.
echo 🔑 Login: landlord@demo.com / demo1234
echo.
pause