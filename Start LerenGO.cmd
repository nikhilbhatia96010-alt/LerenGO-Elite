@echo off
cd /d "%~dp0"
echo Open http://127.0.0.1:4181/ in your browser.
echo If this port is already in use, check the existing preview first.
node server.mjs
pause

