# 无损探伤 AI 智能体 · SAU NDT Copilot

面向沈阳航空航天大学《无损检测概论》课程打造的全链路智能教学与学伴平台（v2.0），基于 **FastAPI + React + Tailwind CSS + Framer Motion + ECharts** 构建，底层融合 DeepSeek 大语言模型、本地课程知识库与多模态作业诊断闭环。

## 核心亮点

- **航空工业精密风双模式界面**：提供「浅岩白」与「深空灰驾驶舱」一键切换，内置开屏展示首页与 60fps 实时多模态无损探伤示波器（`UT / RT / MT / PT / ET`）。
- **9 类意图中央调度器（Orchestrator）**：自动识别知识讲解、作业答疑、学习规划、打卡统计、资料搜索、作业批改、PDF 导出、语音交互与闲聊，多模块协同响应。
- **双轨制知识领学与自动 PDF 归档**：回答知识点时同步检索 `knowledge_base/` 本地课程资料与在线搜索，前端呈现口语化课堂讲解，后台自动生成系统化讲义并导出 PDF。
- **多模态作业批改与规划联动**：支持拖拽上传 Word / PPT / PDF / 图片（OCR）/ 纯文本作业，AI 自动逐题判分、提炼薄弱知识点并动态重排学习计划。
- **原生实景无损检测闯关实验室**：内置 4 大检测方法 75 道题库、磁粉检测 8 步标准工艺拖拽/点选排序实训，以及 26 张真实焊缝射线底片 6 类缺陷识别游戏（错题支持一键向 AI 追问深度解析）。
- **教师全班学情数字驾驶舱**：ECharts 成绩分级环形图、生源省份分布、班级高频薄弱知识点聚合、个体学情深度档案及全班作业/课件统一分发。
- **零配置本地存储**：默认使用 SQLite（`data/ndt_study.db`），亦支持在 `.env` 配置 `USE_MYSQL=1` 切换至 MySQL。

## 技术栈

| 层级 | 技术选型 |
| :--- | :--- |
| **前端界面** | React 19 + TypeScript + Vite + Tailwind CSS v4 + Framer Motion + ECharts + Lucide |
| **后端接口** | FastAPI + Uvicorn（复用原有 `core/`、`modules/`、`database/`、`tools/` 核心业务） |
| **大模型与检索** | DeepSeek Chat API（OpenAI SDK）+ 本地知识库倒排检索 + DuckDuckGo/Bing 双引擎 |
| **文档与数据** | SQLAlchemy + SQLite/MySQL、fpdf2（中文 PDF）、pypdf / python-docx / python-pptx |
| **兼容旧端** | 完整保留 CLI 命令行（`main.py`）与旧版 Streamlit 入口（`web_app.py`） |

## 快速启动

### 1. 环境准备

- Python 3.10+
- Node.js 20+
- DeepSeek API Key（复制 `.env.example` 为 `.env` 并填入 `DEEPSEEK_API_KEY`）

### 2. 安装依赖与构建前端

```bash
# 1) 创建 Python 虚拟环境并安装后端依赖
python -m venv .venv
.venv\Scripts\activate
pip install fastapi uvicorn[standard] python-multipart openai sqlalchemy fpdf2 requests beautifulsoup4 python-dotenv pypdf python-docx python-pptx pyttsx3 SpeechRecognition

# 2) 配置环境变量
copy .env.example .env
# 编辑 .env 填入 DEEPSEEK_API_KEY

# 3) 安装前端依赖并构建生产包
cd frontend
npm install
npm run build
cd ..
```

### 3. 运行服务

```bash
# 推荐：启动 FastAPI 单入口服务（默认 http://127.0.0.1:8000）
uvicorn server:app --host 127.0.0.1 --port 8000
```

Windows 用户也可直接双击根目录的 `启动智能体.bat` 一键拉起服务并打开浏览器。

开发前端热更新时，保持后端 8000 端口运行并在 `frontend/` 执行 `npm run dev`（访问 `http://127.0.0.1:5173`）。

## 项目结构

```text
.
├── server.py                # FastAPI 后端 API 与静态资源托管入口
├── main.py                  # CLI 命令行入口
├── web_app.py               # 旧版 Streamlit 入口（保留兼容）
├── config.py                # 全局配置与 System Prompt
├── 启动智能体.bat            # Windows 一键启动脚本
├── frontend/                # React + TypeScript + Tailwind v4 前端工程
│   └── src/
│       ├── components/
│       │   ├── LandingView.tsx         # 航空精密风动态开屏首页
│       │   ├── LoginView.tsx           # 师生双端登录页
│       │   ├── NdtOscilloscope.tsx     # 60fps 五大检测方法实时示波器
│       │   ├── student/                # 智能对话、学习工作台、作业批改、资料与知识库
│       │   ├── teacher/                # 班级驾驶舱、学生档案、作业与课件发布
│       │   └── quiz/                   # 实景焊缝底片分类 + 磁粉排序 + 四大方法题库
│       └── data/quizData.json          # 提取的结构化题库与实训配置
├── core/                    # 中央调度器（Orchestrator）、9 类意图识别、上下文管理
├── modules/                 # 知识讲解、作业答疑、作业批改、学习规划、打卡习惯、语音
├── tools/                   # 本地知识库加载、在线搜索、PDF 生成、文件解析、语音工具
├── database/                # SQLAlchemy ORM 模型与统一数据服务层
├── knowledge_base/          # 本地课程知识库目录（UT/RT/MT/PT/ET/习题）
├── 答题小程序/               # 原始实训底片与磁粉步骤静态图片资源
├── data/                    # SQLite 本地数据库（含示例班级学情数据）
├── docs/                    # 架构设计、技术报告、使用指南与演示脚本
└── tests/                   # 单元测试
```

## 测试

```bash
python tests/test_modules.py
python tests/test_intent.py
python tests/test_pdf.py
```

## 许可证

本项目仅供学术研究与教学交流使用。
