@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo 正在启动《百万撤离 · 星光演播厅》...
start "" "http://127.0.0.1:4173"
node server.mjs
