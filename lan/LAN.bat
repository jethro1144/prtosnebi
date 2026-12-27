@echo off
chcp 65001 >nul
title Prtosnebi LAN
cd /d "%~dp0"
powershell -NoProfile -Command "[Console]::OutputEncoding = [Text.Encoding]::UTF8; Add-Type -Path '.\server.cs'; [LanGame]::Run((Get-Location).Path, 5210, $false, $true)"
pause
