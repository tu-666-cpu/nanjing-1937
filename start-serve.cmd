@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo [金陵1937] 预览服务器 -> http://127.0.0.1:5273
echo 关闭此窗口即停止服务器。
node tools\serve.mjs . 5273
echo.
echo 服务器已退出（端口被占用？先 taskkill /PID 对应进程 /F）
pause
