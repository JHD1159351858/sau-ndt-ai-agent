import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  BarChart3,
  BookOpenCheck,
  CheckCircle2,
  ClipboardCheck,
  Cpu,
  Database,
  FileText,
  GraduationCap,
  Layers,
  Magnet,
  MessageSquareText,
  Moon,
  Radar,
  Radiation,
  ScanSearch,
  ShieldCheck,
  Sparkles,
  Sun,
  Users,
  Waves,
  Zap,
} from 'lucide-react';
import { api } from '../api';
import type { AuthUser } from '../types';
import { AnimatedNumber } from './AnimatedNumber';
import { BrandMark } from './BrandMark';
import { NdtOscilloscope, type NdtMode } from './NdtOscilloscope';
import { WaveBannerBg } from './WaveBannerBg';

interface LandingViewProps {
  dark: boolean;
  savedUser: AuthUser | null;
  onToggleTheme: () => void;
  onEnterLogin: (defaultRole: 'student' | 'teacher') => void;
  onResumeSession: () => void;
}

interface MethodSpec {
  code: NdtMode;
  name: string;
  en: string;
  icon: React.ReactNode;
  accent: string;
  badgeClass: string;
  principle: string;
  materials: string;
  defects: string;
  metric: string;
}

const METHOD_SPECS: MethodSpec[] = [
  {
    code: 'UT',
    name: '超声检测',
    en: 'Ultrasonic Testing',
    icon: <Waves className="w-4 h-4" />,
    accent: '#38BDF8',
    badgeClass: 'bg-sky-500/12 text-sky-600 dark:text-sky-300 border-sky-500/25',
    principle: '利用高频声波在异质界面反射产生回波，通过 A/B/C 扫描精确定位定量。',
    materials: '碳钢、合金钢、铝合金、钛合金及航空复合材料',
    defects: '内部裂纹、未熔合、夹杂、分层、气孔',
    metric: '穿透深度 > 1000mm · 高定位精度',
  },
  {
    code: 'RT',
    name: '射线检测',
    en: 'Radiographic Testing',
    icon: <Radiation className="w-4 h-4" />,
    accent: '#FB7185',
    badgeClass: 'bg-rose-500/12 text-rose-600 dark:text-rose-300 border-rose-500/25',
    principle: '利用 X/γ 射线穿透工件的衰减差异，在底片或数字平板形成直观影像。',
    materials: '焊接接头、铸件、承压容器及航空管路',
    defects: '体积型气孔、夹渣、未焊透、烧穿',
    metric: '影像永久存档 · 体积缺陷检出极佳',
  },
  {
    code: 'MT',
    name: '磁粉检测',
    en: 'Magnetic Particle Testing',
    icon: <Magnet className="w-4 h-4" />,
    accent: '#60A5FA',
    badgeClass: 'bg-blue-500/12 text-blue-600 dark:text-blue-300 border-blue-500/25',
    principle: '铁磁性工件磁化后缺陷处产生漏磁场，吸附磁粉形成直观磁痕显示。',
    materials: '碳钢、低合金钢、马氏体不锈钢等铁磁性材料',
    defects: '表面及近表面（≤3mm）细微疲劳裂纹、发纹',
    metric: 'UV-A 365nm 荧光磁痕 · 灵敏度极高',
  },
  {
    code: 'PT',
    name: '渗透检测',
    en: 'Liquid Penetrant Testing',
    icon: <Layers className="w-4 h-4" />,
    accent: '#34D399',
    badgeClass: 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-300 border-emerald-500/25',
    principle: '基于毛细管作用使渗透液渗入表面开口缺陷，经显像剂回吸显现轮廓。',
    materials: '非多孔金属、奥氏体不锈钢、铝合金、陶瓷',
    defects: '表面开口微裂纹、折叠、针孔、冷隔',
    metric: '不受材质磁性限制 · 适合复杂航空叶片',
  },
  {
    code: 'ET',
    name: '涡流检测',
    en: 'Eddy Current Testing',
    icon: <Zap className="w-4 h-4" />,
    accent: '#FBBF24',
    badgeClass: 'bg-amber-500/12 text-amber-600 dark:text-amber-300 border-amber-500/25',
    principle: '交变磁场在导体内感应涡流，通过线圈阻抗平面相位变化识别异常。',
    materials: '航空铝合金蒙皮、热交换器管材、导电合金',
    defects: '表面裂纹、腐蚀减薄、电导率与涂层测厚',
    metric: '非接触高速自动化 · 无需耦合剂',
  },
];

const LIVE_AGENT_DEMOS = [
  {
    intent: 'KNOWLEDGE · 知识领学',
    query: '超声检测中声阻抗 Z = ρc 对界面反射率有什么影响？',
    pipeline: '检索 knowledge_base/01_超声检测_UT → 口语课堂讲解 + 自动归档讲义 PDF',
    badgeColor: 'text-sky-300 bg-sky-500/15 border-sky-400/30',
  },
  {
    intent: 'ASSIGNMENT · 作业诊断',
    query: '📎 已上传：第3章_磁粉检测课后作业.docx',
    pipeline: '逐题批改打分 (86分) → 定位薄弱点「中心导体法」→ 联动调整复习计划',
    badgeColor: 'text-amber-300 bg-amber-500/15 border-amber-400/30',
  },
  {
    intent: 'COCKPIT · 教师驾驶舱',
    query: '汇总全班 13 名同学近期成绩分级与共性失分知识点',
    pipeline: '实时渲染 ECharts 环形分布 + 生源统计 + 全班高频短板排行',
    badgeColor: 'text-emerald-300 bg-emerald-500/15 border-emerald-400/30',
  },
];

const DEFECT_PREVIEWS = [
  { name: '焊缝裂纹', src: encodeURI('/quiz-assets/缺陷类别2/裂纹/图片1.png') },
  { name: '密集气孔', src: encodeURI('/quiz-assets/缺陷类别2/气孔/图片6.png') },
  { name: '焊道夹渣', src: encodeURI('/quiz-assets/缺陷类别2/夹渣/图片15.png') },
  { name: '层间未熔合', src: encodeURI('/quiz-assets/缺陷类别2/未熔合/图片23.png') },
];

const ARCH_PIPELINE = [
  {
    step: '01',
    title: '多模态交互输入',
    en: 'MULTIMODAL INPUT',
    desc: '文本提问、中文语音识别、Word/PPT/PDF/图片作业上传、实景底片闯关交互',
    icon: <MessageSquareText className="w-5 h-5" />,
    accent: 'from-sky-500 to-blue-600',
  },
  {
    step: '02',
    title: '中央调度器 Orchestrator',
    en: '9-INTENT ROUTER',
    desc: 'DeepSeek 语义意图识别 + 规则兜底，精准路由至 9 类教学与学伴业务场景',
    icon: <Cpu className="w-5 h-5" />,
    accent: 'from-indigo-500 to-sky-500',
  },
  {
    step: '03',
    title: '课程知识库与专业模块',
    en: 'LOCAL KB + MODULES',
    desc: '本地教材课件检索 + 双引擎在线搜索，驱动讲解、答疑、批改、规划与打卡',
    icon: <Database className="w-5 h-5" />,
    accent: 'from-emerald-500 to-teal-500',
  },
  {
    step: '04',
    title: '学情画像与 PDF 闭环',
    en: 'TELEMETRY + ARCHIVE',
    desc: 'SQLite 持久化沉淀成绩、短板与打卡数据，自动排版 PDF 讲义并同步教师驾驶舱',
    icon: <FileText className="w-5 h-5" />,
    accent: 'from-amber-500 to-orange-500',
  },
];

export const LandingView: React.FC<LandingViewProps> = ({
  dark,
  savedUser,
  onToggleTheme,
  onEnterLogin,
  onResumeSession,
}) => {
  const [activeMode, setActiveMode] = useState<NdtMode>('UT');
  const [manualLock, setManualLock] = useState(false);
  const [demoIdx, setDemoIdx] = useState(0);
  const [clock, setClock] = useState(() =>
    new Date().toLocaleTimeString('zh-CN', { hour12: false }),
  );
  const [stats, setStats] = useState({
    students: 13,
    chats: 38,
    graded_scores: 12,
    kb_docs: 3,
    quiz_questions: 75,
    defect_photos: 26,
    ndt_methods: 5,
    intent_types: 9,
  });

  useEffect(() => {
    api
      .getPublicStats()
      .then((res) => setStats((prev) => ({ ...prev, ...res })))
      .catch(() => {});
  }, []);

  useEffect(() => {
    const t = window.setInterval(() => {
      setClock(new Date().toLocaleTimeString('zh-CN', { hour12: false }));
    }, 1000);
    return () => window.clearInterval(t);
  }, []);

  useEffect(() => {
    const t = window.setInterval(() => {
      setDemoIdx((prev) => (prev + 1) % LIVE_AGENT_DEMOS.length);
    }, 4600);
    return () => window.clearInterval(t);
  }, []);

  useEffect(() => {
    if (manualLock) return;
    const t = window.setInterval(() => {
      setActiveMode((prev) => {
        const idx = METHOD_SPECS.findIndex((m) => m.code === prev);
        return METHOD_SPECS[(idx + 1) % METHOD_SPECS.length].code;
      });
    }, 6500);
    return () => window.clearInterval(t);
  }, [manualLock]);

  const currentSpec = METHOD_SPECS.find((m) => m.code === activeMode) || METHOD_SPECS[0];
  const currentDemo = LIVE_AGENT_DEMOS[demoIdx];

  const scrollToSection = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="min-h-screen aero-canvas-bg text-[var(--text-primary)] overflow-x-hidden">
      {/* ============ 顶部吸顶毛玻璃导航栏 ============ */}
      <header className="sticky top-0 z-40 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="relative shrink-0">
              <span className="absolute inset-0 rounded-xl bg-sky-500/20 animate-radar-ping" />
              <BrandMark size={36} className="relative z-10" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-bold tracking-tight text-sm sm:text-base truncate">
                  无损探伤 AI 智能体
                </span>
                <span className="hidden md:inline-block font-mono-tech text-[10px] px-2 py-0.5 rounded-full bg-[#0F52BA]/12 text-[#0F52BA] dark:bg-[#38BDF8]/15 dark:text-[#38BDF8] border border-[#0F52BA]/25 dark:border-[#38BDF8]/25">
                  SAU · NDT v2.0
                </span>
              </div>
              <p className="text-[11px] text-[var(--text-muted)] hidden sm:block truncate">
                沈阳航空航天大学 · 《无损检测概论》智能教学伴侣
              </p>
            </div>
          </div>

          {/* 锚点导航 */}
          <nav className="hidden lg:flex items-center gap-1">
            {[
              { id: 'methods', label: '五大检测图谱' },
              { id: 'features', label: '核心教学闭环' },
              { id: 'architecture', label: 'Agent 架构' },
            ].map((nav) => (
              <button
                key={nav.id}
                type="button"
                onClick={() => scrollToSection(nav.id)}
                className="px-3.5 py-1.5 rounded-lg text-xs font-semibold text-[var(--text-secondary)] hover:text-[#0F52BA] dark:hover:text-[#38BDF8] hover:bg-[var(--bg-subtle)] transition-colors cursor-pointer"
              >
                {nav.label}
              </button>
            ))}
          </nav>

          {/* 右侧控制与入口 */}
          <div className="flex items-center gap-2 shrink-0">
            <motion.button
              whileTap={{ scale: 0.92 }}
              type="button"
              onClick={onToggleTheme}
              className="p-2 rounded-xl aero-panel text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
              title={dark ? '切换至浅岩白主题' : '切换至深空灰主题'}
            >
              {dark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-[#0F52BA]" />}
            </motion.button>

            {savedUser ? (
              <>
                <button
                  type="button"
                  onClick={() => onEnterLogin('student')}
                  className="hidden sm:inline-flex px-3 py-2 rounded-xl aero-panel text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  切换身份
                </button>
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.97 }}
                  type="button"
                  onClick={onResumeSession}
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#0F52BA] to-[#0284C7] hover:brightness-110 text-white text-xs font-semibold flex items-center gap-1.5 shadow-md shadow-[#0F52BA]/25 cursor-pointer"
                >
                  继续进入 · {savedUser.name}
                  <ArrowRight className="w-3.5 h-3.5" />
                </motion.button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => onEnterLogin('teacher')}
                  className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl aero-panel hover:border-[#0F52BA]/40 dark:hover:border-[#38BDF8]/40 text-xs font-semibold text-[var(--text-primary)] cursor-pointer transition-colors"
                >
                  <Users className="w-3.5 h-3.5 text-[#0F52BA] dark:text-[#38BDF8]" />
                  教师端
                </button>
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.97 }}
                  type="button"
                  onClick={() => onEnterLogin('student')}
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#0F52BA] to-[#0284C7] hover:brightness-110 text-white text-xs font-semibold flex items-center gap-1.5 shadow-md shadow-[#0F52BA]/25 cursor-pointer"
                >
                  进入智能体
                  <ArrowRight className="w-3.5 h-3.5" />
                </motion.button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* ============ SECTION 1: HERO 首屏（航空精密双栏动态视窗） ============ */}
      <section className="relative pt-10 pb-14 lg:pt-16 lg:pb-20 px-5 sm:px-8">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-center">
          {/* 左 6 列：航空工程宣言 + 核心行动按钮 + 实时数据条 */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
            className="lg:col-span-6 space-y-6"
          >
            <div className="inline-flex items-center gap-2 font-mono-tech text-[11px] font-semibold tracking-wider uppercase px-3 py-1.5 rounded-full aero-panel text-[#0F52BA] dark:text-[#38BDF8]">
              <Radar className="w-3.5 h-3.5 animate-spin" style={{ animationDuration: '6s' }} />
              <span>SHENYANG AEROSPACE UNIVERSITY · NDT AI AGENT</span>
            </div>

            <h1 className="text-3xl sm:text-4xl xl:text-[46px] font-extrabold tracking-tight leading-[1.16] text-[var(--text-primary)]">
              以航空精密标准
              <br />
              <span className="bg-gradient-to-r from-[#0F52BA] via-[#0284C7] to-amber-500 dark:from-sky-300 dark:via-cyan-300 dark:to-amber-300 bg-clip-text text-transparent">
                重塑无损检测智能教学
              </span>
            </h1>

            <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed max-w-xl">
              面向《无损检测概论》课程打造的全链路 AI 学伴平台。融合{' '}
              <strong className="text-[var(--text-primary)]">DeepSeek 9 类意图路由</strong>、
              <strong className="text-[var(--text-primary)]">本地课程知识库</strong>、
              <strong className="text-[var(--text-primary)]">多模态作业诊断与规划</strong>以及
              <strong className="text-[var(--text-primary)]">真实焊缝底片实景闯关</strong>，让每一份学情清晰可感。
            </p>

            {/* 主行动按钮组 */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <motion.button
                whileHover={{ scale: 1.025, y: -1 }}
                whileTap={{ scale: 0.98 }}
                type="button"
                onClick={() => onEnterLogin('student')}
                className="px-6 py-3 rounded-xl bg-gradient-to-r from-[#0F52BA] to-[#0284C7] hover:brightness-110 text-white text-sm font-bold flex items-center gap-2 shadow-lg shadow-[#0F52BA]/30 cursor-pointer"
              >
                <GraduationCap className="w-4 h-4" />
                进入学生学习工作台
                <ArrowRight className="w-4 h-4" />
              </motion.button>

              <motion.button
                whileHover={{ scale: 1.02, y: -1 }}
                whileTap={{ scale: 0.98 }}
                type="button"
                onClick={() => onEnterLogin('teacher')}
                className="px-5 py-3 rounded-xl aero-panel aero-card-interactive text-sm font-bold text-[var(--text-primary)] flex items-center gap-2 cursor-pointer"
              >
                <BarChart3 className="w-4 h-4 text-[#0F52BA] dark:text-[#38BDF8]" />
                进入教师学情驾驶舱
              </motion.button>
            </div>

            {/* 实时遥测数据带（来自后端真实统计） */}
            <div className="pt-4 grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                { label: '已建档学生', val: stats.students, suffix: '人', color: 'text-[#0F52BA] dark:text-[#38BDF8]' },
                { label: '精选实训题库', val: stats.quiz_questions, suffix: '题', color: 'text-emerald-600 dark:text-emerald-400' },
                { label: '真实焊缝底片', val: stats.defect_photos, suffix: '张', color: 'text-amber-600 dark:text-amber-400' },
                { label: 'AI 意图引擎', val: stats.intent_types, suffix: '类', color: 'text-indigo-600 dark:text-indigo-400' },
              ].map((item, idx) => (
                <motion.div
                  key={item.label}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.2 + idx * 0.06, duration: 0.38 }}
                  className="p-3 rounded-xl aero-panel"
                >
                  <div className={`font-mono-tech text-xl font-extrabold ${item.color}`}>
                    <AnimatedNumber value={item.val} />
                    <span className="text-xs font-semibold ml-0.5">{item.suffix}</span>
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)] mt-0.5">{item.label}</div>
                </motion.div>
              ))}
            </div>
          </motion.div>

          {/* 右 6 列：悬浮深空无损探伤实时仪器台 */}
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.6, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
            className="lg:col-span-6 relative"
          >
            {/* 背后氛围光晕 */}
            <div className="absolute -inset-4 bg-gradient-to-tr from-[#0F52BA]/20 via-sky-400/15 to-amber-500/10 rounded-3xl blur-2xl pointer-events-none" />

            <div className="relative rounded-2xl aero-hero-banner p-5 sm:p-6 text-slate-100 overflow-hidden shadow-2xl">
              <WaveBannerBg />

              {/* 控制台状态顶条 */}
              <div className="relative z-10 flex items-center justify-between gap-2 pb-3.5 mb-4 border-b border-slate-700/70">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-scan" />
                  <span className="font-mono-tech text-[11px] font-bold tracking-wider text-sky-300">
                    SAU-NDT-CORE // LIVE TELEMETRY
                  </span>
                </div>
                <div className="flex items-center gap-2 font-mono-tech text-[11px] text-slate-300">
                  <span className="px-2 py-0.5 rounded bg-slate-900/70 border border-slate-700/80 text-emerald-300">
                    60 FPS
                  </span>
                  <span>{clock}</span>
                </div>
              </div>

              {/* 5 大方法快捷切换器 */}
              <div className="relative z-10 flex flex-wrap gap-1.5 mb-3.5">
                {METHOD_SPECS.map((m) => {
                  const active = activeMode === m.code;
                  return (
                    <button
                      key={m.code}
                      type="button"
                      onClick={() => {
                        setActiveMode(m.code);
                        setManualLock(true);
                      }}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition-all flex items-center gap-1.5 cursor-pointer ${
                        active
                          ? 'bg-sky-400/22 border-sky-300/70 text-white shadow-sm shadow-sky-500/20'
                          : 'bg-slate-900/60 border-slate-700/75 text-slate-300 hover:text-white hover:border-sky-400/40'
                      }`}
                    >
                      <span className={`font-mono-tech ${active ? 'text-amber-300' : 'text-sky-400'}`}>
                        {m.code}
                      </span>
                      <span className="hidden sm:inline">{m.name}</span>
                    </button>
                  );
                })}
              </div>

              {/* 60fps 实时多模态无损探伤示波器 */}
              <div className="relative z-10">
                <NdtOscilloscope mode={activeMode} height={172} />
              </div>

              {/* 动态 AI 智能体调度实时演示条 */}
              <div className="relative z-10 mt-4 p-3.5 rounded-xl bg-slate-950/75 border border-slate-700/75 min-h-[92px]">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="font-mono-tech text-[10px] text-slate-400 flex items-center gap-1.5">
                    <Sparkles className="w-3 h-3 text-amber-400" />
                    AGENT DISPATCH STREAM · 实时调度演示
                  </span>
                  <div className="flex items-center gap-1">
                    {LIVE_AGENT_DEMOS.map((_, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setDemoIdx(idx)}
                        className={`h-1.5 rounded-full transition-all cursor-pointer ${
                          idx === demoIdx ? 'w-5 bg-sky-400' : 'w-1.5 bg-slate-600'
                        }`}
                      />
                    ))}
                  </div>
                </div>

                <AnimatePresence mode="wait">
                  <motion.div
                    key={demoIdx}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.25 }}
                    className="space-y-1.5"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`font-mono-tech text-[10px] font-bold px-2 py-0.5 rounded-full border ${currentDemo.badgeColor}`}
                      >
                        {currentDemo.intent}
                      </span>
                      <span className="text-xs font-semibold text-white truncate">
                        {currentDemo.query}
                      </span>
                    </div>
                    <p className="text-[11px] font-mono-tech text-slate-300/85 leading-relaxed">
                      ↳ {currentDemo.pipeline}
                    </p>
                  </motion.div>
                </AnimatePresence>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* ============ SECTION 2: 五大常规无损检测交互图谱 ============ */}
      <section id="methods" className="py-14 px-5 sm:px-8 border-t border-[var(--border-hairline)]">
        <div className="max-w-7xl mx-auto space-y-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="font-mono-tech text-[11px] font-semibold uppercase tracking-wider text-[#0F52BA] dark:text-[#38BDF8]">
                FIVE CORE NDT MODALITIES · 课程知识谱系
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)] mt-1">
                五大常规无损检测交互图谱
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-[var(--text-secondary)] max-w-md">
              点击任意检测方法卡片，实时联动上方与下方工程参数解析，直观对比物理原理与适用场景。
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* 左侧 5 张方法选择卡 */}
            <div className="lg:col-span-5 space-y-2.5">
              {METHOD_SPECS.map((m) => {
                const active = activeMode === m.code;
                return (
                  <motion.button
                    whileHover={{ x: 3 }}
                    key={m.code}
                    type="button"
                    onClick={() => {
                      setActiveMode(m.code);
                      setManualLock(true);
                    }}
                    className={`w-full text-left p-3.5 rounded-2xl border transition-all flex items-center justify-between gap-3 cursor-pointer ${
                      active
                        ? 'aero-panel border-[#0F52BA] dark:border-[#38BDF8] shadow-md shadow-[#0F52BA]/10'
                        : 'bg-[var(--bg-surface)]/65 border-[var(--border-hairline)] hover:border-[#0F52BA]/35'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${m.badgeClass}`}
                      >
                        {m.icon}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold text-[var(--text-primary)]">
                            {m.name}
                          </span>
                          <span className="font-mono-tech text-xs font-bold text-[#0F52BA] dark:text-[#38BDF8]">
                            {m.code}
                          </span>
                        </div>
                        <div className="text-[11px] font-mono-tech text-[var(--text-muted)] truncate">
                          {m.en}
                        </div>
                      </div>
                    </div>
                    <ArrowRight
                      className={`w-4 h-4 shrink-0 transition-transform ${
                        active
                          ? 'text-[#0F52BA] dark:text-[#38BDF8] translate-x-0.5'
                          : 'text-[var(--text-muted)] opacity-50'
                      }`}
                    />
                  </motion.button>
                );
              })}
            </div>

            {/* 右侧 7 列：选中方法的工程规格与特性面板 */}
            <div className="lg:col-span-7">
              <AnimatePresence mode="wait">
                <motion.div
                  key={currentSpec.code}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.24 }}
                  className="h-full p-6 rounded-2xl aero-panel flex flex-col justify-between gap-5"
                >
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[var(--border-hairline)]">
                      <div className="flex items-center gap-3">
                        <div
                          className={`w-11 h-11 rounded-xl border flex items-center justify-center ${currentSpec.badgeClass}`}
                        >
                          {currentSpec.icon}
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <h3 className="text-lg font-bold text-[var(--text-primary)]">
                              {currentSpec.name} ({currentSpec.code})
                            </h3>
                          </div>
                          <p className="text-xs font-mono-tech text-[var(--text-muted)]">
                            {currentSpec.en}
                          </p>
                        </div>
                      </div>
                      <span className="font-mono-tech text-[11px] px-3 py-1 rounded-full bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-[var(--text-secondary)]">
                        {currentSpec.metric}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                      <div className="p-3.5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)]">
                        <div className="font-mono-tech text-[10px] text-[#0F52BA] dark:text-[#38BDF8] font-bold mb-1">
                          PHYSICAL PRINCIPLE · 物理原理
                        </div>
                        <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                          {currentSpec.principle}
                        </p>
                      </div>
                      <div className="p-3.5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)]">
                        <div className="font-mono-tech text-[10px] text-emerald-600 dark:text-emerald-400 font-bold mb-1">
                          TARGET MATERIALS · 适用材料
                        </div>
                        <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                          {currentSpec.materials}
                        </p>
                      </div>
                      <div className="p-3.5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)]">
                        <div className="font-mono-tech text-[10px] text-amber-600 dark:text-amber-400 font-bold mb-1">
                          TYPICAL DEFECTS · 典型缺陷
                        </div>
                        <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                          {currentSpec.defects}
                        </p>
                      </div>
                    </div>

                    <NdtOscilloscope mode={currentSpec.code} height={140} />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[var(--border-hairline)]">
                    <span className="text-xs text-[var(--text-muted)]">
                      支持在 AI 学伴中针对 {currentSpec.name} 进行原理追问、例题检索与真题闯关
                    </span>
                    <button
                      type="button"
                      onClick={() => onEnterLogin('student')}
                      className="text-xs font-bold text-[#0F52BA] dark:text-[#38BDF8] hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      立即向 AI 学习 {currentSpec.name} <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </div>
      </section>

      {/* ============ SECTION 3: 四维智能教学闭环 Bento 展区 ============ */}
      <section id="features" className="py-14 px-5 sm:px-8 border-t border-[var(--border-hairline)]">
        <div className="max-w-7xl mx-auto space-y-8">
          <div>
            <p className="font-mono-tech text-[11px] font-semibold uppercase tracking-wider text-[#0F52BA] dark:text-[#38BDF8]">
              INTELLIGENT LEARNING ECOSYSTEM · 核心教学能力
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)] mt-1">
              覆盖「学 · 练 · 测 · 管」的四维智能闭环
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
            {/* Bento 1: AI 对话与知识库 */}
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.4 }}
              className="md:col-span-7 p-6 rounded-2xl aero-panel aero-card-interactive relative overflow-hidden flex flex-col justify-between gap-5"
            >
              <div className="absolute top-0 inset-x-0 h-[3px] bg-gradient-to-r from-[#0F52BA] to-sky-400" />
              <div className="space-y-2.5">
                <div className="w-10 h-10 rounded-xl bg-[#0F52BA]/12 dark:bg-[#38BDF8]/15 text-[#0F52BA] dark:text-[#38BDF8] flex items-center justify-center">
                  <MessageSquareText className="w-5 h-5" />
                </div>
                <h3 className="text-lg font-bold text-[var(--text-primary)]">
                  双轨制 AI 知识领学与自动讲义归档
                </h3>
                <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
                  提问知识点时，自动检索本地 <code>knowledge_base/</code> 课程资料与网络资源：屏幕上呈现亲切口语化的课堂领读，后台同步生成系统化书面讲义并自动导出为可下载的个人 PDF。
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {['9 类意图自动路由', '本地课件检索', '浏览器语音提问与朗读', '一键生成 PDF 讲义'].map((tag) => (
                  <span
                    key={tag}
                    className="text-xs px-2.5 py-1 rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-[var(--text-secondary)] flex items-center gap-1"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                    {tag}
                  </span>
                ))}
              </div>
            </motion.div>

            {/* Bento 2: 作业批改与计划联动 */}
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.4, delay: 0.08 }}
              className="md:col-span-5 p-6 rounded-2xl aero-panel aero-card-interactive relative overflow-hidden flex flex-col justify-between gap-5"
            >
              <div className="absolute top-0 inset-x-0 h-[3px] bg-gradient-to-r from-amber-500 to-orange-400" />
              <div className="space-y-2.5">
                <div className="w-10 h-10 rounded-xl bg-amber-500/12 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                  <ClipboardCheck className="w-5 h-5" />
                </div>
                <h3 className="text-lg font-bold text-[var(--text-primary)]">
                  多模态作业批改 · 薄弱点自动调计划
                </h3>
                <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
                  支持拖拽上传 Word、PPT、PDF 及拍照作业，AI 自动逐题判分、生成课堂点评、提炼失分薄弱知识点，并立即据此动态重排个人学习计划。
                </p>
              </div>
              <div className="p-3 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] font-mono-tech text-[11px] text-[var(--text-secondary)] flex items-center justify-between">
                <span>DOCX / PPTX / PDF / OCR</span>
                <span className="text-amber-600 dark:text-amber-400 font-bold">AUTO PLAN SYNC</span>
              </div>
            </motion.div>

            {/* Bento 3: 真实焊缝底片实景闯关（嵌入真实底片缩略图！） */}
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.4, delay: 0.12 }}
              className="md:col-span-6 p-6 rounded-2xl aero-panel aero-card-interactive relative overflow-hidden space-y-4"
            >
              <div className="absolute top-0 inset-x-0 h-[3px] bg-gradient-to-r from-emerald-500 to-teal-400" />
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1.5">
                  <div className="inline-flex items-center gap-1.5 font-mono-tech text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25">
                    <ScanSearch className="w-3 h-3" /> INTERACTIVE NDT LAB
                  </div>
                  <h3 className="text-lg font-bold text-[var(--text-primary)]">
                    实景焊缝底片分类 + 磁粉 8 步工艺排序
                  </h3>
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                    内置 26 张真实焊缝射线底片拖拽识别、磁粉标准工艺流程排序及 75 道四大检测方法专项闯关题，错题可一键交由 AI 深度拓展讲解。
                  </p>
                </div>
              </div>
              {/* 真实焊缝底片实拍预览条 */}
              <div className="grid grid-cols-4 gap-2.5">
                {DEFECT_PREVIEWS.map((img) => (
                  <div
                    key={img.name}
                    className="rounded-xl overflow-hidden border border-[var(--border-hairline)] bg-slate-900 group"
                  >
                    <img
                      src={img.src}
                      alt={img.name}
                      className="w-full h-20 object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <div className="px-2 py-1 text-[10px] font-medium text-center text-[var(--text-secondary)] bg-[var(--bg-surface-solid)] truncate">
                      {img.name}
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>

            {/* Bento 4: 教师全班数据驾驶舱 */}
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.4, delay: 0.16 }}
              className="md:col-span-6 p-6 rounded-2xl aero-panel aero-card-interactive relative overflow-hidden flex flex-col justify-between gap-4"
            >
              <div className="absolute top-0 inset-x-0 h-[3px] bg-gradient-to-r from-indigo-500 to-cyan-400" />
              <div className="space-y-2">
                <div className="w-10 h-10 rounded-xl bg-indigo-500/12 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <h3 className="text-lg font-bold text-[var(--text-primary)]">
                  教师全班学情数字驾驶舱与资源分发
                </h3>
                <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
                  面向任课教师提供实时教学态势面板：一键总览全班成绩等级分布、生源地域结构、高频共性薄弱知识点，支持下钻查看每位学生的历次批改留痕与 PDF，并向全班推送作业和电子课件。
                </p>
              </div>
              <div className="grid grid-cols-3 gap-2.5">
                {[
                  { label: '成绩分布', val: 'ECharts 环形' },
                  { label: '短板聚合', val: '共性失分定位' },
                  { label: '课件推送', val: '全班实时同步' },
                ].map((c) => (
                  <div
                    key={c.label}
                    className="p-2.5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)]"
                  >
                    <div className="text-[10px] text-[var(--text-muted)]">{c.label}</div>
                    <div className="text-xs font-bold text-[var(--text-primary)] mt-0.5">{c.val}</div>
                  </div>
                ))}
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* ============ SECTION 4: Agent 架构信号流水线 ============ */}
      <section id="architecture" className="py-14 px-5 sm:px-8 border-t border-[var(--border-hairline)]">
        <div className="max-w-7xl mx-auto space-y-8">
          <div className="text-center max-w-2xl mx-auto">
            <p className="font-mono-tech text-[11px] font-semibold uppercase tracking-wider text-[#0F52BA] dark:text-[#38BDF8]">
              SYSTEM ARCHITECTURE · 智能体调度架构
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)] mt-1">
              四层解耦的无损探伤 Agent 引擎
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 relative">
            {ARCH_PIPELINE.map((node, i) => (
              <motion.div
                key={node.step}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.25 }}
                transition={{ delay: i * 0.08, duration: 0.38 }}
                className="p-5 rounded-2xl aero-panel aero-card-interactive relative flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div
                      className={`w-10 h-10 rounded-xl bg-gradient-to-br ${node.accent} text-white flex items-center justify-center shadow-sm`}
                    >
                      {node.icon}
                    </div>
                    <span className="font-mono-tech text-xs font-bold text-[var(--text-muted)]">
                      STAGE {node.step}
                    </span>
                  </div>
                  <div>
                    <div className="font-mono-tech text-[10px] text-[#0F52BA] dark:text-[#38BDF8] font-semibold">
                      {node.en}
                    </div>
                    <h3 className="text-base font-bold text-[var(--text-primary)] mt-0.5">
                      {node.title}
                    </h3>
                  </div>
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed">{node.desc}</p>
                </div>
                <div className="h-1.5 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                  <div className={`h-full w-full bg-gradient-to-r ${node.accent} shimmer-bar`} />
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ============ SECTION 5: 底部双端启航横幅 ============ */}
      <section className="py-12 px-5 sm:px-8">
        <div className="max-w-7xl mx-auto">
          <div className="p-8 sm:p-10 rounded-3xl aero-hero-banner text-white relative overflow-hidden flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
            <WaveBannerBg />
            <div className="relative z-10 space-y-2 max-w-2xl">
              <div className="inline-flex items-center gap-2 font-mono-tech text-[11px] text-sky-300">
                <BookOpenCheck className="w-4 h-4" />
                READY FOR DEPLOYMENT · 即刻开启智慧学习
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
                准备好体验新一代无损探伤 AI 智能学伴了吗？
              </h2>
              <p className="text-sm text-slate-300/85">
                学生输入姓名即可自动建档同步学情，教师一键进入全班数据驾驶舱。
              </p>
            </div>
            <div className="relative z-10 flex flex-wrap gap-3 shrink-0">
              <motion.button
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.97 }}
                type="button"
                onClick={() => onEnterLogin('student')}
                className="px-6 py-3 rounded-xl bg-gradient-to-r from-sky-400 to-cyan-300 text-slate-950 font-bold text-sm flex items-center gap-2 shadow-lg shadow-sky-500/25 cursor-pointer"
              >
                <GraduationCap className="w-4 h-4" />
                学生端立即体验
              </motion.button>
              <motion.button
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.97 }}
                type="button"
                onClick={() => onEnterLogin('teacher')}
                className="px-5 py-3 rounded-xl bg-white/10 hover:bg-white/18 border border-white/25 text-white font-semibold text-sm flex items-center gap-2 cursor-pointer transition-colors"
              >
                <Users className="w-4 h-4" />
                教师端管理入口
              </motion.button>
            </div>
          </div>
        </div>
      </section>

      <footer className="py-6 border-t border-[var(--border-hairline)] text-center text-xs text-[var(--text-muted)] font-mono-tech">
        沈阳航空航天大学 · 无损探伤 AI 智能体（SAU NDT COPILOT v2.0）· FASTAPI + REACT + DEEPSEEK
      </footer>
    </div>
  );
};
