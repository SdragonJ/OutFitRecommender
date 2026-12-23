@echo off
rem Show Korean logs correctly (UTF-8 console), then start the backend with the local profile.
chcp 65001 >nul
cd /d "%~dp0"
call gradlew.bat bootRun --args=--spring.profiles.active=local
