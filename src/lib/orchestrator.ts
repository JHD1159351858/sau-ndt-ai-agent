import {
  addAssignmentRecord,
  addExamScore,
  addStudentReport,
  addStudyLog,
  addStudyPlan,
  buildLearningProfile,
  computeStatsFromLogs,
  formatDateYMD,
  getStudentById,
  getStudentOverview,
  getStudyLogs,
  gradeLevel,
  listStudyPlans,
  loadRecentChats,
  mergeStudentWeakPoints,
  saveChat,
} from './db';
import { searchKb } from './kb';
import { callLlm, SYSTEM_PROMPT } from './llm';
import type { AssignmentRecord, PdfItem } from './types';

const INTENT_PROMPT = `你是一个意图分类器。根据用户的输入，判断其意图属于以下哪个类别：
1. knowledge - 知识点讲解（了解某个概念、原理、方法）
2. homework - 作业答疑（问某道题怎么做、解题思路）
3. plan - 学习规划（制定/查看/调整学习计划）
4. habit - 习惯培养（打卡、查看学习统计、成就）
5. search - 搜索资料（找题目、资料、参考内容）
6. pdf - 生成PDF（导出/生成文档）
7. voice - 语音交互
8. assignment - 作业分析（提交作业要求批改）
9. chat - 闲聊

请只返回一个 JSON 对象：
{"intent":"类别名称","keywords":["关键词1","关键词2"],"detail":"简要说明"}`;

const KNOWLEDGE_PROMPT = `你是一位经验丰富、亲切耐心的无损检测课程老师。请分两部分回应：
**第一部分【课堂讲解】**（200~350字，亲切口语化，抓住2~3个核心要点，结尾提醒已整理详细讲义）
**第二部分【详细讲义】**（结构化 Markdown：定义、核心原理、相关公式、实际应用、要点总结、易错点、思考题）

严格保留两个标记：
[课堂讲解]
...
[详细讲义]
...`;

const PLAN_PROMPT = `你现在要帮助大学生制定《无损检测概论》个性化学习计划（涵盖概述、UT超声、RT射线、MT磁粉、PT渗透、ET涡流、其他方法及标准规范）。请输出结构化 Markdown 学习计划，含每周任务、每日安排、预计时长和重点薄弱项标注。`;

const ANALYZE_PROMPT = `你是一位无损检测课程老师，正在批改学生上传的作业。请按以下结构严格输出：
[课堂点评]
（150~250字，亲切总结整体表现、主要失分点和后续重点）
[详细批改]
（逐题点评：题号、对错、错误分析、正确思路，结构化 Markdown）
[薄弱知识点]
（仅输出 JSON 数组，如 ["超声检测声速计算","磁粉检测中心导体法"]，无明显薄弱点则输出 []）
[得分]
（仅输出 0-100 的整数，如 85）`;

// 缓存最近一次可导出的讲义/报告正文（按学生隔离）
const lastExportableByStudent = new Map<number, { title: string; type: 'summary' | 'exercise' | 'plan' | 'assignment' | 'report'; content: string }>();

function fallbackRecognize(text: string): { intent: string; keywords: string[] } {
  const lower = text.toLowerCase();
  const kws = text
    .replace(/[？?！!，,。.\s]+/g, ' ')
    .split(' ')
    .filter((w) => w.length >= 2)
    .slice(0, 4);

  if (/(打卡|统计|学了多久|连续|成就|学习报告)/.test(lower)) return { intent: 'habit', keywords: kws };
  if (/(计划|规划|安排|目标)/.test(lower)) return { intent: 'plan', keywords: kws };
  if (/(pdf|导出|生成文档|生成试卷)/.test(lower)) return { intent: 'pdf', keywords: kws };
  if (/(分析作业|批改作业|检查作业|批改|上传作业)/.test(lower)) return { intent: 'assignment', keywords: kws };
  if (/(搜索|搜一下|找一些|练习题|习题|查找)/.test(lower)) return { intent: 'search', keywords: kws };
  if (/(这道题|怎么做|解答|解题|答案)/.test(lower)) return { intent: 'homework', keywords: kws };
  if (/(什么是|讲一下|原理|概念|方法|区别|特点|公式|超声|射线|磁粉|渗透|涡流)/.test(lower))
    return { intent: 'knowledge', keywords: kws };
  return { intent: 'chat', keywords: kws };
}

async function recognizeIntent(
  userInput: string,
  recentHistory: { role: 'user' | 'assistant'; content: string }[],
): Promise<{ intent: string; keywords: string[] }> {
  try {
    const msgs: { role: 'system' | 'user' | 'assistant'; content: string }[] = [
      { role: 'system', content: INTENT_PROMPT },
      ...recentHistory.slice(-4).map((m) => ({
        role: m.role,
        content: m.content.slice(0, 200),
      })),
      { role: 'user', content: userInput },
    ];
    const raw = await callLlm(msgs, { temperature: 0.1, max_tokens: 180 });
    if (!raw) return fallbackRecognize(userInput);
    const jsonMatch = raw.match(/\{[\s\S]*\}/);
    if (!jsonMatch) return fallbackRecognize(userInput);
    const parsed = JSON.parse(jsonMatch[0]);
    return {
      intent: parsed.intent || 'chat',
      keywords: Array.isArray(parsed.keywords) ? parsed.keywords : [],
    };
  } catch {
    return fallbackRecognize(userInput);
  }
}

function parseDurationFromText(text: string): number {
  const hrMatch = text.match(/(\d+(?:\.\d+)?)\s*(小时|h|hr)/i);
  if (hrMatch) return Math.round(parseFloat(hrMatch[1]) * 60);
  const minMatch = text.match(/(\d+)\s*(分钟|min|分)/i);
  if (minMatch) return parseInt(minMatch[1], 10);
  return 30;
}

function parseTopicFromText(text: string): string {
  const pairs: [RegExp, string][] = [
    [/超声|ut/i, '超声检测 (UT)'],
    [/射线|rt/i, '射线检测 (RT)'],
    [/磁粉|mt/i, '磁粉检测 (MT)'],
    [/渗透|pt/i, '渗透检测 (PT)'],
    [/涡流|et/i, '涡流检测 (ET)'],
  ];
  for (const [re, name] of pairs) {
    if (re.test(text)) return name;
  }
  return '无损检测概论';
}

function buildFallbackKnowledgeReply(userInput: string, kbSnippets: { filename: string; snippet: string }[]): string {
  const kbPart = kbSnippets.length
    ? `\n\n### 本地课程知识库命中参考\n${kbSnippets
        .map((r, i) => `${i + 1}. **${r.filename}**：${r.snippet}`)
        .join('\n')}`
    : '';
  return (
    `关于「${userInput.slice(0, 32)}」，我们抓住核心要点来梳理：\n\n` +
    `- **五大常规无损检测方法**：超声检测（UT，内部裂纹定位精度高）、射线检测（RT，底片直观反映体积型气孔夹渣）、磁粉检测（MT，铁磁性材料表面/近表面裂纹灵敏度极高）、渗透检测（PT，非多孔材料表面开口缺陷）、涡流检测（ET，导电材料非接触高速检测）。\n` +
    `- **选型逻辑**：先看材料属性（是否铁磁性、是否导电），再看缺陷位置（表面开口、近表面还是深层内部），最后结合工件结构与检测标准综合决策。` +
    kbPart +
    `\n\n> 💡 当前未检测到外部大模型 API Key，以上由本地知识库与内置课程引擎生成；在环境变量配置 \`LLM_API_KEY\` 或 \`DEEPSEEK_API_KEY\` 后可解锁完整深度 AI 讲解。`
  );
}

async function handleStatsReport(studentId: number): Promise<{ reply: string; reportMd: string }> {
  const logs = await getStudyLogs(studentId);
  if (!logs.length) {
    return {
      reply: '📊 暂时还没有学习打卡记录哦。可以前往「学习工作台」一键打卡，或直接告诉我“今日学习超声检测 45 分钟”！',
      reportMd: '',
    };
  }
  const s = computeStatsFromLogs(logs);
  const lines = [
    '### 📊 个人学习统计概览',
    `- **累计学习天数**：${s.total_days} 天`,
    `- **累计学习时长**：${s.total_hours.toFixed(1)} 小时（${s.total_minutes} 分钟）`,
    `- **当前连续打卡**：${s.streak} 天`,
    `- **日均学习时长**：${Math.round(s.avg_daily)} 分钟`,
    '',
    '#### 最近 7 天打卡明细',
    '| 日期 | 状态 | 学习时长 |',
    '| :--- | :---: | :---: |',
    ...s.recent7.map((d) => `| ${d.date} | ${d.studied ? '✅ 已打卡' : '⬜ 未学习'} | ${d.studied ? `${d.minutes} 分钟` : '—'} |`),
  ];
  const md = lines.join('\n');
  return { reply: md, reportMd: `# 学习统计报告 · ${formatDateYMD()}\n\n${md}` };
}

export async function processStudentChat(
  studentId: number,
  rawInput: string,
): Promise<{ reply: string; intent: string; pdf: PdfItem | null }> {
  const userInput = rawInput.trim();
  const cmd = userInput.toLowerCase();

  // ============ 快捷斜杠命令处理 ============
  if (cmd === '/stats' || cmd === '/report') {
    const { reply, reportMd } = await handleStatsReport(studentId);
    let pdf: PdfItem | null = null;
    if (reportMd) {
      lastExportableByStudent.set(studentId, { title: '学习统计报告', type: 'report', content: reportMd });
      if (cmd === '/report') {
        pdf = await addStudentReport(studentId, 'report', '学习统计报告', reportMd);
      }
    }
    await saveChat(studentId, 'user', userInput, 'habit');
    await saveChat(studentId, 'assistant', reply, 'habit');
    return { reply, intent: 'habit', pdf };
  }

  if (cmd === '/checkin') {
    const res = await addStudyLog(studentId, '无损检测概论', 30);
    const reply = `✅ **学习打卡成功！**\n\n- 📅 日期：${res.date}\n- 📖 主题：${res.topic}\n- ⏱️ 时长：${res.duration} 分钟\n- 🔥 当前连续学习：**${res.stats.streak} 天**`;
    await saveChat(studentId, 'user', userInput, 'habit');
    await saveChat(studentId, 'assistant', reply, 'habit');
    return { reply, intent: 'habit', pdf: null };
  }

  if (cmd === '/plan') {
    const plans = await listStudyPlans(studentId);
    const overview = await getStudentOverview(studentId);
    const reply = plans.length
      ? `### 📋 当前学习计划\n\n- **计划名称**：${plans[0].title}\n- **周期**：${plans[0].start_date} ~ ${plans[0].end_date}\n- **当前薄弱点**：${overview?.weak_points?.length ? overview.weak_points.join('、') : '暂无'}\n\n如需根据最新学情重新定制详细每日计划，直接输入「帮我重新制定两周复习计划」即可！`
      : '你还没有创建学习计划。告诉我你的考试时间或想重点突破的章节（如“两周内重点复习超声与磁粉”），我立刻为你定制！';
    await saveChat(studentId, 'user', userInput, 'plan');
    await saveChat(studentId, 'assistant', reply, 'plan');
    return { reply, intent: 'plan', pdf: null };
  }

  if (cmd === '/pdf') {
    const cached = lastExportableByStudent.get(studentId);
    if (!cached) {
      const reply = '暂时没有待导出的最新讲义内容。先让我为你讲解一个知识点或制定一份学习计划，系统会自动生成并归档文档！';
      return { reply, intent: 'pdf', pdf: null };
    }
    const pdf = await addStudentReport(studentId, cached.type, cached.title, cached.content);
    const reply = `✅ **学习文档已归档！**\n\n📄 文档名称：\`${pdf.filename}\`\n💡 点击下方「预览」可直接打印或另存为高清中文 PDF。`;
    await saveChat(studentId, 'user', userInput, 'pdf');
    await saveChat(studentId, 'assistant', reply, 'pdf');
    return { reply, intent: 'pdf', pdf };
  }

  if (cmd === '/profile') {
    const ov = await getStudentOverview(studentId);
    const reply = ov
      ? `### 👤 学生学情档案\n- **姓名**：${ov.name}\n- **班级 / 籍贯**：${ov.class_name || '未填'} · ${ov.province || '未填'}\n- **最新成绩**：${ov.latest_score !== null ? `${Math.round(ov.latest_score)} 分（${ov.level}）` : '暂无'}\n- **累计学习**：${ov.total_days} 天 / ${ov.total_hours.toFixed(1)} 小时\n- **薄弱知识点**：${ov.weak_points.length ? ov.weak_points.join('、') : '暂无'}`
      : '未找到学生档案。';
    return { reply, intent: 'chat', pdf: null };
  }

  // ============ 正常自然语言对话 + 9 类意图调度 ============
  const history = await loadRecentChats(studentId, 10);
  const recentForLlm = history.slice(-6).map((m) => ({
    role: m.role as 'user' | 'assistant',
    content: m.content,
  }));

  const { intent, keywords } = await recognizeIntent(userInput, recentForLlm);
  await saveChat(studentId, 'user', userInput, intent);

  const searchTerms = keywords.length ? keywords : [userInput.slice(0, 16)];
  const kbHits = searchKb(searchTerms, 3);
  const kbContext = kbHits.length
    ? `以下是从本地课程知识库检索到的参考资料：\n${kbHits
        .map((h) => `【${h.filename} (${h.category})】${h.snippet}`)
        .join('\n')}`
    : '';

  let reply = '';
  let pdf: PdfItem | null = null;

  try {
    if (intent === 'habit') {
      if (/(打卡|签到|学习了|学完了)/.test(userInput)) {
        const mins = parseDurationFromText(userInput);
        const topic = parseTopicFromText(userInput);
        const res = await addStudyLog(studentId, topic, mins);
        reply = `✅ **打卡记录已同步！**\n\n- 📖 学习主题：${res.topic}\n- ⏱️ 投入时长：${res.duration} 分钟\n- 🔥 连续学习：**${res.stats.streak} 天**`;
      } else {
        const st = await handleStatsReport(studentId);
        reply = st.reply;
        if (st.reportMd) {
          lastExportableByStudent.set(studentId, { title: '学习统计报告', type: 'report', content: st.reportMd });
        }
      }
    } else if (intent === 'pdf') {
      const cached = lastExportableByStudent.get(studentId);
      if (cached) {
        pdf = await addStudentReport(studentId, cached.type, cached.title, cached.content);
        reply = `✅ 已为你生成归档文档 \`${pdf.filename}\`，点击下方按钮可立即预览或保存为 PDF！`;
      } else {
        reply = '当前会话还没有刚生成的讲义或学习计划，先向我提问一个知识点再导出吧！';
      }
    } else if (intent === 'knowledge') {
      const msgs: { role: 'system' | 'user' | 'assistant'; content: string }[] = [
        { role: 'system', content: `${SYSTEM_PROMPT}\n\n${KNOWLEDGE_PROMPT}` },
        ...recentForLlm,
        ...(kbContext ? [{ role: 'system' as const, content: kbContext }] : []),
        { role: 'user', content: userInput },
      ];
      const llmRes = await callLlm(msgs, { temperature: 0.65, max_tokens: 2200 });
      if (!llmRes) {
        reply = buildFallbackKnowledgeReply(userInput, kbHits);
      } else if (llmRes.includes('[详细讲义]')) {
        const [rawOral, rawDetail] = llmRes.split('[详细讲义]');
        const oral = rawOral.replace('[课堂讲解]', '').trim() || rawDetail.slice(0, 240);
        const detail = rawDetail.trim();
        const topicTitle = keywords[0] || userInput.slice(0, 18);
        const fullMd = `# ${topicTitle} · 知识讲义\n\n${detail}`;
        lastExportableByStudent.set(studentId, { title: `${topicTitle} · 知识讲义`, type: 'summary', content: fullMd });
        pdf = await addStudentReport(studentId, 'summary', `${topicTitle} · 知识讲义`, fullMd);
        reply = `${oral}\n\n---\n📄 **完整书面讲义已自动归档**：点击下方卡片即可预览并打印/另存为 PDF。`;
      } else {
        reply = llmRes.replace('[课堂讲解]', '').trim();
        const fullMd = `# ${keywords[0] || '无损检测'} · 知识总结\n\n${reply}`;
        lastExportableByStudent.set(studentId, { title: '知识总结', type: 'summary', content: fullMd });
        pdf = await addStudentReport(studentId, 'summary', '知识总结', fullMd);
      }
    } else if (intent === 'plan') {
      const profile = await buildLearningProfile(studentId);
      const msgs: { role: 'system' | 'user' | 'assistant'; content: string }[] = [
        { role: 'system', content: `${SYSTEM_PROMPT}\n\n${PLAN_PROMPT}` },
        ...recentForLlm,
        {
          role: 'user',
          content: `今天是 ${formatDateYMD()}。${userInput}\n${profile}\n请结合我的学情制定清晰可执行的学习计划。`,
        },
      ];
      const llmRes = await callLlm(msgs, { temperature: 0.65, max_tokens: 2000 });
      reply =
        llmRes ||
        `### 📋 个性化学习计划建议\n\n${profile || '建议按以下节奏系统复习《无损检测概论》：'}\n\n1. **第 1 周**：无损检测基础理论 + 超声检测（UT）原理与声速/声阻抗计算\n2. **第 2 周**：射线检测（RT）与磁粉检测（MT）磁化方法与缺陷识别\n3. **第 3 周**：渗透检测（PT）+ 涡流检测（ET）+ 真题闯关综合演练`;
      await addStudyPlan(studentId, '无损检测概论个性化学习计划', userInput);
      const planMd = `# 无损检测概论个性化学习计划\n\n${reply}`;
      lastExportableByStudent.set(studentId, { title: '学习计划', type: 'plan', content: planMd });
      pdf = await addStudentReport(studentId, 'plan', '个性化学习计划', planMd);
    } else if (intent === 'search' || intent === 'homework') {
      const roleGuide =
        intent === 'search'
          ? '请结合参考资料，为学生整理 3~5 道高质量无损检测典型练习题（含简要答案与解析），结构化 Markdown 输出。'
          : '请作为无损检测课程老师，先启发学生思路，再给出严谨的解题步骤、公式推导与易错提醒。';
      const msgs: { role: 'system' | 'user' | 'assistant'; content: string }[] = [
        { role: 'system', content: `${SYSTEM_PROMPT}\n\n${roleGuide}` },
        ...recentForLlm,
        ...(kbContext ? [{ role: 'system' as const, content: kbContext }] : []),
        { role: 'user', content: userInput },
      ];
      const llmRes = await callLlm(msgs, { temperature: 0.6, max_tokens: 2000 });
      reply = llmRes || buildFallbackKnowledgeReply(userInput, kbHits);
      const docTitle = intent === 'search' ? '无损检测练习题集' : '作业答疑解析';
      const docMd = `# ${docTitle}\n\n${reply}`;
      lastExportableByStudent.set(studentId, { title: docTitle, type: 'exercise', content: docMd });
      pdf = await addStudentReport(studentId, 'exercise', docTitle, docMd);
    } else if (intent === 'assignment') {
      reply =
        '📂 请直接点击输入框左侧的 **📎 曲别针图标** 或前往左侧「**作业批改中心**」拖拽上传你的作业文件（支持 `.docx` / `.pdf` / `.txt` / `.md`），我会逐题批改、打分并自动调整你的学习计划！';
    } else {
      const msgs: { role: 'system' | 'user' | 'assistant'; content: string }[] = [
        { role: 'system', content: SYSTEM_PROMPT },
        ...recentForLlm,
        { role: 'user', content: userInput },
      ];
      const llmRes = await callLlm(msgs, { temperature: 0.7, max_tokens: 1200 });
      reply =
        llmRes ||
        '你好！我是无损探伤 AI 智能体，可以陪你学习超声（UT）、射线（RT）、磁粉（MT）、渗透（PT）、涡流（ET）等无损检测知识，也可以帮你批改作业、制定复习计划。直接问我任何课程问题吧！';
    }
  } catch (err: any) {
    reply = `抱歉，AI 服务调用出现波动：${err?.message || '请稍后重试'}`;
  }

  await saveChat(studentId, 'assistant', reply, intent);
  return { reply, intent, pdf };
}

export async function gradeUploadedAssignment(
  studentId: number,
  filename: string,
  content: string,
): Promise<{
  reply: string;
  score: number | null;
  record: AssignmentRecord;
  pdf: PdfItem;
}> {
  const llmRes = await callLlm(
    [
      { role: 'system', content: `${SYSTEM_PROMPT}\n\n${ANALYZE_PROMPT}` },
      { role: 'user', content: `以下是学生上传的作业（文件名：${filename}）：\n\n${content.slice(0, 4500)}` },
    ],
    { temperature: 0.35, max_tokens: 2400 },
  );

  let comment = '';
  let detail = '';
  let weakPoints: string[] = [];
  let score: number | null = null;

  if (!llmRes) {
    score = 82;
    comment = `已完成对《${filename}》的基础审阅（当前处于本地无 Key 演示模式）。整体作答结构完整，建议重点巩固无损检测核心物理公式与缺陷定性判据。`;
    detail = `### 作业内容摘要\n\n已读取文本 ${content.length} 字。\n\n> 配置 \`LLM_API_KEY\` 或 \`DEEPSEEK_API_KEY\` 后可启用逐题深度批改与个性化薄弱点精准诊断。`;
    weakPoints = ['无损检测原理与应用选型'];
  } else {
    const mComment = llmRes.match(/\[课堂点评\]([\s\S]*?)(?=\[详细批改\]|\[薄弱知识点\]|\[得分\]|$)/);
    const mDetail = llmRes.match(/\[详细批改\]([\s\S]*?)(?=\[薄弱知识点\]|\[得分\]|$)/);
    const mWeak = llmRes.match(/\[薄弱知识点\]([\s\S]*?)(?=\[得分\]|$)/);
    const mScore = llmRes.match(/\[得分\]\D*(\d{1,3}(?:\.\d+)?)/);

    comment = (mComment?.[1] || '').trim();
    detail = (mDetail?.[1] || llmRes).trim();
    if (mWeak?.[1]) {
      const arrMatch = mWeak[1].match(/\[[\s\S]*?\]/);
      if (arrMatch) {
        try {
          const parsed = JSON.parse(arrMatch[0]);
          if (Array.isArray(parsed)) {
            weakPoints = parsed.map((x) => String(x).trim()).filter(Boolean);
          }
        } catch {
          weakPoints = [];
        }
      }
    }
    if (mScore?.[1]) {
      const v = parseFloat(mScore[1]);
      if (v >= 0 && v <= 100) score = v;
    }
    if (!comment) comment = detail.slice(0, 240);
  }

  // 若诊断出薄弱点，联动生成针对性复习计划
  let planText = '';
  if (weakPoints.length > 0) {
    const profile = await buildLearningProfile(studentId);
    const adj = await callLlm(
      [
        { role: 'system', content: `${SYSTEM_PROMPT}\n\n${PLAN_PROMPT}` },
        {
          role: 'user',
          content: `根据刚批改完的作业，该生在以下知识点薄弱：${weakPoints.join('、')}。\n${profile}\n请据此输出针对性的复习调整计划。`,
        },
      ],
      { temperature: 0.65, max_tokens: 1400 },
    );
    planText =
      adj ||
      `### 薄弱点强化计划\n\n重点突破：**${weakPoints.join('、')}**\n\n- 每日安排 20 分钟回顾对应章节教材与知识库讲义\n- 前往「实景闯关答题」完成相关方法专项测试\n- 错题一键交由 AI 深度解析并归档复习`;
    await addStudyPlan(studentId, `薄弱点强化计划（${weakPoints[0]}）`, weakPoints.join('、'));
  }

  // 持久化批改留痕、薄弱点与成绩
  const record = await addAssignmentRecord(studentId, {
    source: filename,
    comment,
    detail,
    weak_points: weakPoints,
    plan_text: planText,
  });
  await mergeStudentWeakPoints(studentId, weakPoints);
  if (score !== null) {
    await addExamScore(studentId, score, filename);
  }

  // 自动生成批改报告文档
  const stu = await getStudentById(studentId);
  const reportMd =
    `# 作业批改报告 · ${filename}\n\n` +
    (score !== null ? `**本次得分：${Math.round(score)} 分（${gradeLevel(score)}）**\n\n` : '') +
    `## 教师课堂点评\n\n${comment}\n\n` +
    `## 逐题批改详情\n\n${detail}` +
    (weakPoints.length ? `\n\n## 薄弱知识点诊断\n\n${weakPoints.map((w) => `- ${w}`).join('\n')}` : '') +
    (planText ? `\n\n## 据此调整的学习计划\n\n${planText}` : '');

  const pdf = await addStudentReport(
    studentId,
    'assignment',
    `${stu?.name || ''} 作业批改报告 · ${filename}`,
    reportMd,
  );

  const scoreLine = score !== null ? `📊 **本次得分：${Math.round(score)} 分（${gradeLevel(score)}）**\n\n` : '';
  const planBlock = planText
    ? `\n\n---\n📋 **已根据薄弱点【${weakPoints.join('、')}】自动调整学习计划：**\n\n${planText}`
    : '';
  const reply = `${scoreLine}${comment}${planBlock}`;

  await saveChat(studentId, 'user', `📎 上传作业批改：${filename}`, 'assignment');
  await saveChat(studentId, 'assistant', reply, 'assignment');

  return { reply, score, record, pdf };
}
