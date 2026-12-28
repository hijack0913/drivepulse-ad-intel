# DrivePulse 一键启动脚本 (Windows PowerShell)
$ErrorActionPreference = "Stop"
$RootDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$BackendDir = Join-Path $RootDir "backend"
$FrontendDir = Join-Path $RootDir "frontend"

Write-Host "=== 智驾情报站 (DrivePulse) 启动检查 ===" -ForegroundColor Cyan

# Check Python
$PythonExe = (Get-Command python -ErrorAction SilentlyContinue).Source
if (-not $PythonExe -or $PythonExe -like "*WindowsApps*") {
    Write-Host "[错误] 未检测到可用的 Python 环境，请先安装 Python 3.11+ (https://www.python.org/downloads/)" -ForegroundColor Red
    exit 1
}

# Check Node
if (-not (Get-Command npm.cmd -ErrorAction SilentlyContinue)) {
    Write-Host "[错误] 未检测到 Node.js / npm，请先安装 Node.js LTS (https://nodejs.org/)" -ForegroundColor Red
    exit 1
}

# Setup Backend venv
$VenvPython = Join-Path $BackendDir ".venv\Scripts\python.exe"
if (-not (Test-Path $VenvPython)) {
    Write-Host "正在创建 Python 虚拟环境并安装后端依赖..." -ForegroundColor Yellow
    python -m venv (Join-Path $BackendDir ".venv")
    & $VenvPython -m pip install -r (Join-Path $BackendDir "requirements.txt")
}

# Setup Frontend deps
if (-not (Test-Path (Join-Path $FrontendDir "node_modules"))) {
    Write-Host "正在安装前端 npm 依赖..." -ForegroundColor Yellow
    Push-Location $FrontendDir
    npm.cmd install
    Pop-Location
}

Write-Host "启动后端服务 (http://localhost:8000)..." -ForegroundColor Green
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$BackendDir'; & '$VenvPython' -m uvicorn app.main:app --reload --port 8000"

Write-Host "启动前端开发服务器 (http://localhost:5173)..." -ForegroundColor Green
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$FrontendDir'; npm.cmd run dev"

Write-Host "`n启动完成！请在浏览器打开: http://localhost:5173" -ForegroundColor Cyan
