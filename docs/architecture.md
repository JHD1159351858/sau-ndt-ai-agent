# 系统架构设计文档 (v3.0)

## 1. 设计目标

构建面向大学生《无损检测概论》课程的智能学习伴侣Agent，实现：

1. **智能感知**：9类意图自动识别，无需手动选择功能
2. **模块化扩展**：8大功能模块松耦合，统一 execute() 接口
3. **上下文连贯**：ContextManager 维护多轮对话，滑动窗口(20条)
4. **个性化适配**：基于学生画像 + 作业分析动态调整教学策略
5. **工具增强**：搜索 + PDF + 语音 + OCR + 文件解析扩展 Agent 能力
6. **统一后处理**：所有回答自动语音播报简要 + 内容型自动导出 PDF

## 2. 整体架构

```
┌─────────────────────────────────────────────────────┐
│              表现层 (Presentation)                    │
│         main.py (CLI)   |   web_app.py (Streamlit)   │
├─────────────────────────────────────────────────────┤
│              调度层 (Orchestration)                   │
│  ┌──────────────┐  ┌──────────┐  ┌──────────────┐  │
│  │IntentRecognizer│  │Orchestrator│ │ContextManager│  │
│  │  意图识别(9类) │  │ 中央调度+ │  │   上下文管理  │  │
│  │  LLM+规则引擎  │  │ 统一后处理 │  │  滑动窗口20条 │  │
│  └──────────────┘  └──────────┘  └──────────────┘  │
├─────────────────────────────────────────────────────┤
│              能力层 (Capability) — 8大模块            │
│  ┌────────┐ ┌───────┐ ┌──────────┐ ┌──────┐       │
│  │Knowledge│ │Homework│ │Assignment│ │Planner│       │
│  │知识讲解 │ │作业答疑│ │ 作业批改 │ │学习规划│       │
│  └────────┘ └───────┘ └──────────┘ └──────┘       │
│  ┌──────┐ ┌───────┐ ┌────────┐ ┌─────┐           │
│  │ Habit│ │ Voice │ │ Search │ │ PDF │           │
│  │习惯培养│ │语音交互│ │ 搜索   │ │生成 │           │
│  └──────┘ └───────┘ └────────┘ └─────┘           │
├─────────────────────────────────────────────────────┤
│              工具层 (Tool Layer)                     │
│  ┌────────┐┌─────┐┌────────┐┌────────────┐        │
│  │ Search ││ PDF ││ Speech ││ FileReader │        │
│  │ 搜索引擎││生成 ││TTS+STT ││ 文档+OCR   │        │
│  └────────┘└─────┘└────────┘└────────────┘        │
├─────────────────────────────────────────────────────┤
│    数据层: DeepSeek API + MySQL/SQLite              │
│    本地模型: Whisper small(466MB) + EasyOCR(~90MB)   │
│    本地知识库: knowledge_base/                      │
└─────────────────────────────────────────────────────┘
```

## 3. 核心组件

### 3.1 中央调度器 (Orchestrator)

**文件**: `core/orchestrator.py`

调度流程：
```
用户输入 → 命令检测(/开头?)
  → 意图识别(9类) → 模块调度
  → 模块.execute() → 统一后处理
       → _auto_speak(response)：截取≤220字，TTS朗读
       → _auto_generate_pdf()：内容型意图自动出PDF
  → 记录上下文 → 返回响应
```

内容型 PDF 意图集合：`{knowledge, plan, search, homework, assignment}`

模块注册表(8个)：
```python
self.modules = {
    "knowledge":   KnowledgeModule(),    # 知识讲解
    "homework":    HomeworkModule(),     # 作业答疑
    "assignment":  AssignmentModule(),   # 作业批改 (v3.0)
    "plan":        PlanModule(),         # 学习规划
    "habit":       HabitModule(),        # 习惯培养
    "voice":       VoiceModule(),        # 语音交互
    "search":      SearchModule(),       # 资料搜索
    "pdf":         PDFModule(),          # PDF生成
}
```

### 3.2 意图识别 (IntentRecognizer)

**9类意图**：knowledge | homework | assignment | plan | habit | voice | search | pdf | chat

关键词映射：
```python
assignment: ["分析作业","批改作业","检查作业","批改","上传作业","我的作业"]
voice:      ["语音","说话","讲话","朗读","读出来","念一下","闭嘴","别念了"]
habit:      ["打卡","统计","学了多久","连续","成就"]
plan:       ["计划","规划","安排","目标"]
pdf:        ["pdf","导出","生成文档","生成试卷"]
search:     ["搜索","搜一下","找一些","查找","下载"]
homework:   ["这道题","怎么做","解答","解题","题目","答案"]
knowledge:  ["什么是","讲一下","原理","概念","方法","区别","特点"]
```

### 3.3 上下文管理器 (ContextManager)

- 对话历史：滑动窗口(最近20条)
- last_content：模块间数据桥梁（搜索结果→PDF，知识讲义→PDF，批改报告→PDF）
- last_intent：PDF类型判断依据

### 3.4 功能模块详情

#### 知识讲解 (KnowledgeModule)
- **双层输出**：[课堂讲解] 老师口吻口头领读(150~250字) + [详细讲义] 完整书面
- 对话显示课堂讲解，last_content 存详细讲义供自动 PDF
- 本地知识库优先 + 网络搜索补充

#### 作业答疑 (HomeworkModule)
- 引导式教学：【分析】→【思路】→【解答】→【答案】→【总结】→【练习】

#### 作业批改 (AssignmentModule) — v3.0 新增
- 文件解析：docx/pptx/pdf/txt 文本提取 + 图片 EasyOCR 离线中文识别
- LLM 诊断：识别题目 → 判断对错 → 提取薄弱知识点 JSON
- `planner.adjust_by_weakness(weak_points)` 自动调整学习计划
- 批改报告存 last_content → orchestrator 自动出 PDF + 语音播报
- CLI：`/homework <路径>` | Web：侧边栏「📝 上传作业批改」

#### 学习规划 (PlanModule)
- `adjust_by_weakness()` — 根据薄弱知识点重新规划，加强薄弱章节

#### 习惯培养 (HabitModule)
- 打卡 + 连续天数 + 7日统计 + 成就系统(🌱→🔥→⭐→💎→👑)

#### 语音交互 (VoiceModule)
- STT：`/voice` 麦克风 → Whisper small(466MB) 离线识别
- TTS：`/speak` pyttsx3 + Windows SAPI5 中文语音
- 语音对话：`/voicechat` 连续交互

### 3.5 工具层

#### 搜索 (SearchModule)
DuckDuckGo/Bing 双引擎 + 本地知识库 → LLM 整理 → 附参考来源

#### PDF (PDFModule)
4种模板(练习/知识/计划/通用) + 中文渲染 + Markdown解析

#### 语音核心 (SpeechModule)
- TextToSpeech：pyttsx3 离线 + SAPI5 中文语音
- SpeechToText：Whisper small 主力 + Google/Sphinx 降级，领域词汇注入，beam_size=5

#### 文件解析 (FileReader) — v3.0 新增
- `.docx`→python-docx | `.pptx`→python-pptx | `.pdf`→pypdf
- `.txt/.md`→直接读 | `.jpg/.png/.webp/.bmp`→EasyOCR离线中文
- `read_file(path)`(CLI) + `read_bytes(data,filename)`(Web)

## 4. 核心数据流

### 统一后处理（v3.0）
```
模块返回response
  → _auto_speak(response)：截取≤220字，句号处断，TTS异步朗读
  → if intent in PDF_INTENTS and last_content>50字：自动出PDF
  → 附加提示到response末尾
```

### 作业批改流
```
上传作业(docx/pptx/pdf/图片)
  → file_reader 解析 → 文本
  → LLM 分析：识别题目+作答 → 判断对错 → 提取薄弱点JSON
  → planner.adjust_by_weakness → 自动调整学习计划
  → 批改报告存 last_content → orchestrator自动出PDF+语音
```

## 5. 设计原则

1. **单一职责**：每个模块一种功能，调度器协调
2. **优雅降级(7层)**：意图(LLM→规则)/语音(Whisper→Google→Sphinx)/朗读(中文→英文→仅文本)/图片(EasyOCR→文本)/搜索(DDG→Bing→LLM)/数据库(MySQL→SQLite→内存)/API(响应→错误提示)
3. **统一后处理**：语音播报+自动PDF集中orchestrator，所有模块自动享有
4. **可扩展**：实现 execute() + 注册 = 新功能

## 6. 扩展方向

- Web 界面 ✅ 已实现 (Streamlit)
- 语音交互 ✅ 已实现 (STT + TTS)
- 作业批改 ✅ 已实现 (上传 + OCR + 自动调计划)
- DeepSeek V4 Vision 对接（API 支持后提升图片识别精度）
- 知识图谱 + 自适应测评
- 多用户协作学习
