@echo off
chcp 65001 >nul
setlocal
set "ROOT=%~dp0"
set "BACKEND=%ROOT%backend"
set "FRONTEND=%ROOT%frontend"
set "VENV_PY=%BACKEND%\.venv\Scripts\python.exe"

echo === 智驾情报站 (DrivePulse) 一键启动 ===

if not exist "%VENV_PY%" (
    echo [错误] 未找到后端虚拟环境，请先安装 Python 依赖。
    pause
    exit /b 1
)

if not exist "%FRONTEND%\node_modules" (
    echo 正在安装前端依赖...
    pushd "%FRONTEND%"
    call npm.cmd install
    popd
)

echo 启动后端服务 (http://localhost:8000)...
start "DrivePulse Backend" cmd /k "cd /d "%BACKEND%" && "%VENV_PY%" -m uvicorn app.main:app --reload --port 8000"

echo 启动前端服务 (http://localhost:5173)...
start "DrivePulse Frontend" cmd /k "cd /d "%FRONTEND%" && npm.cmd run dev"

echo.
echo 启动完成！请在浏览器打开: http://localhost:5173
pause
