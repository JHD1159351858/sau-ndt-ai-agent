@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo ===================================================
echo   无损探伤 AI 智能体 v2.0 (FastAPI + React)
echo   访问地址: http://127.0.0.1:8000
echo ===================================================
if exist ".venv\Scripts\python.exe" (
    start "" http://127.0.0.1:8000
    ".venv\Scripts\python.exe" -m uvicorn server:app --host 127.0.0.1 --port 8000
) else (
    echo [错误] 未找到 .venv 虚拟环境，请先安装 Python 依赖。
    pause
)
