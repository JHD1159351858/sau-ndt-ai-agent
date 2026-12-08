# 无损探伤 AI 智能体 · SAU NDT Copilot (v3.0)

面向沈阳航空航天大学《无损检测概论》课程打造的全栈智慧教学与学伴平台，已全面重构为 **Next.js (App Router) + TypeScript + Tailwind CSS v4 + Next.js API Routes + Supabase** 架构，支持零配置本地预览与云端一键部署上线。

## 核心亮点

- **航空工业精密风双模式界面**：提供「浅岩白」与「深空灰驾驶舱」一键切换，内置动态开屏首页与 **60fps 实时多模态无损探伤示波器**（`UT 超声 / RT 射线 / MT 磁粉 / PT 渗透 / ET 涡流`）。
- **纯 TypeScript Next.js API Routes 后端**：内置 9 类意图中央调度器（`src/lib/orchestrator.ts`），完整涵盖知识双轨领学、作业答疑、作业批改诊断、个性化学习规划、学习打卡统计、知识库检索与文档归档。
- **Supabase 云端持久化 + 本地零配置双模式数据层**：
  - 提供完整 PostgreSQL 建表脚本 [supabase/schema.sql](supabase/schema.sql)，填入 Supabase 环境变量即可无缝切换至云数据库。
  - 未配置 Supabase 时自动启用内置示例数据兜底（预置 13 名示例学生学情、打卡、成绩与对话记录），开箱即可预览全部页面。
- **平台托管大模型无缝适配**：`src/lib/llm.ts` 自动兼容平台托管的 OpenAI 兼容接口（`LLM_API_KEY` / `OPENAI_API_KEY`）及 `DEEPSEEK_API_KEY`，无 Key 时亦可优雅降级至本地课程知识库检索模式。
- **原生实景无损检测闯关实验室**：内置 4 大常规检测方法 75 道真题、磁粉检测 8 步标准工艺排序实训，以及 26 张真实焊缝射线底片 6 类缺陷拖拽/点选分类实训（错题支持一键向 AI 深度追问）。
- **教师全班学情数字驾驶舱**：ECharts 成绩分级环形图、生源省份统计、全班高频薄弱知识点聚合、个体学情深度档案及全班作业/课件一键发布。

## 技术栈

| 层级 | 技术选型 |
| :--- | :--- |
| **全栈框架** | Next.js 15 (App Router) + React 19 + TypeScript |
| **视觉与动效** | Tailwind CSS v4 + Framer Motion + ECharts + Lucide React + HTML5 Canvas 60fps 示波器 |
| **服务端接口** | Next.js Route Handlers（`src/app/api/**`，23 个标准 REST API） |
| **数据库** | Supabase PostgreSQL（`supabase/schema.sql`）+ 本地零配置兜底存储 |
| **AI 大模型** | OpenAI SDK（兼容平台托管大模型、OpenAI 及 DeepSeek）+ 预编译本地课程知识库检索 |
| **文档解析与导出** | `mammoth`（`.docx` 解析）、Serverless 中文排版可打印报告（支持一键另存 PDF） |
| **历史归档** | 原 Python（FastAPI / Streamlit / CLI）版本完整保留于 `legacy-python/` |

## 快速启动

### 1. 本地运行

```bash
# 安装依赖
npm install

# （可选）配置环境变量：复制 .env.example 为 .env.local
# 留空亦可直接体验全站功能（内置示例数据 + 知识库检索）
copy .env.example .env.local

# 开发模式（http://127.0.0.1:3000）
npm run dev

# 生产构建并启动
npm run build
npm run start
```

### 2. 对接 Supabase 与云端发布

1. 在 Supabase 项目的 **SQL Editor** 中执行 [`supabase/schema.sql`](supabase/schema.sql) 完成全部 10 张核心业务表建表与示例数据初始化。
2. 在托管平台（如 Vercel 或一键导入平台）配置以下环境变量：
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY`（或 `NEXT_PUBLIC_SUPABASE_ANON_KEY`）
   - AI 模型环境变量（按需配置一组即可，支持平台托管大模型，无需 DeepSeek Key）：
     - `LLM_API_KEY` / `LLM_BASE_URL` / `LLM_MODEL`
     - 或标准 `OPENAI_API_KEY` / `OPENAI_BASE_URL` / `OPENAI_MODEL`
     - 或 `DEEPSEEK_API_KEY`
3. 直接导入本仓库部署即可上线（根目录即标准 Next.js 工程）。

## 项目目录结构

```text
.
├── package.json                 # Next.js 15 + React 19 + Supabase + Tailwind v4
├── next.config.ts               # Next.js 配置
├── supabase/
│   └── schema.sql               # Supabase PostgreSQL 完整建表脚本与示例数据
├── public/
│   └── quiz-assets/             # 82 张真实焊缝底片与磁粉检测工艺实训图片
├── src/
│   ├── app/
│   │   ├── layout.tsx           # 根布局与元数据
│   │   ├── page.tsx             # 入口页面
│   │   ├── globals.css          # 航空工业精密风双主题与动效样式
│   │   └── api/                 # 23 个 Next.js API Routes（登录/对话/批改/打卡/知识库/教师端）
│   ├── components/
│   │   ├── AppShell.tsx         # 首页/登录/师生工作台主框架（弹簧导航 + 切页过渡）
│   │   ├── LandingView.tsx      # 航空精密风动态开屏首页
│   │   ├── LoginView.tsx        # 师生双端登录页
│   │   ├── NdtOscilloscope.tsx  # 60fps 五大检测方法实时物理波形示波器
│   │   ├── student/             # 智能对话、学习工作台、作业批改中心、资料与知识库
│   │   ├── teacher/             # 班级数据驾驶舱、学生学情档案、作业与课件发布
│   │   └── quiz/                # 实景焊缝底片分类 + 磁粉 8 步排序 + 75 题库
│   ├── lib/
│   │   ├── supabase.ts          # Supabase 客户端初始化
│   │   ├── db.ts                # Supabase / 本地内置存储双模式数据服务层
│   │   ├── llm.ts               # 平台托管大模型 / OpenAI / DeepSeek 统一适配层
│   │   ├── orchestrator.ts      # 9 类意图调度器、双轨讲解与作业批改诊断引擎
│   │   ├── kb.ts                # 本地课程知识库检索引擎
│   │   ├── fileParser.ts        # Word / PDF / 文本作业解析器
│   │   └── reportHtml.ts        # 中文可打印 PDF 报告生成器
│   └── data/
│       ├── quizData.json        # 4 大方法 75 题库与实景游戏数据
│       ├── kbIndex.json         # 预编译本地课程知识库文本索引
│       └── seedData.json        # 零配置演示模式示例学情种子数据
├── knowledge_base/              # 课程 PDF/MD 原始参考资料
├── docs/                        # 系统架构、技术报告与演示脚本
└── legacy-python/               # 原 Python (FastAPI/Streamlit/CLI) 历史版本归档
```

## 许可证

本项目仅供学术研究与教学交流使用。
