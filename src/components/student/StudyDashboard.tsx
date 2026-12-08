'use client';

import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  Award,
  BookOpenCheck,
  CalendarCheck,
  CheckCircle2,
  Clock,
  Flame,
  Radar,
  Sparkles,
  Target,
} from 'lucide-react';
import { api } from '@/lib/api';
import type { AuthUser, StudentDashboardData } from '@/lib/types';
import { AnimatedNumber } from '../AnimatedNumber';
import { EChartBox } from '../EChartBox';
import { MarkdownView } from '../MarkdownView';
import { WaveBannerBg } from '../WaveBannerBg';

interface StudyDashboardProps {
  user: AuthUser;
  dashboard: StudentDashboardData | null;
  dark: boolean;
  onRefresh: () => void;
  onAskAi: (prompt: string) => void;
}

const TOPICS = [
  '无损检测基础理论',
  '超声检测 (UT)',
  '射线检测 (RT)',
  '磁粉检测 (MT)',
  '渗透检测 (PT)',
  '涡流检测 (ET)',
  '标准与质量规范',
];

const DURATIONS = [15, 30, 45, 60, 90];

export const StudyDashboard: React.FC<StudyDashboardProps> = ({
  user,
  dashboard,
  dark,
  onRefresh,
  onAskAi,
}) => {
  const [topic, setTopic] = useState('超声检测 (UT)');
  const [duration, setDuration] = useState(30);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState('');

  const overview = dashboard?.overview;
  const recent7 = overview?.recent7 || [];
  const scores = dashboard?.scores || [];
  const logs = dashboard?.logs || [];

  const handleCheckin = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setToast('');
    try {
      const res = await api.checkin(user.id, { topic, duration, notes });
      setNotes('');
      setToast(`打卡成功！已记录「${res.topic}」${res.duration} 分钟，当前连续学习 ${res.stats?.streak ?? 1} 天`);
      onRefresh();
      setTimeout(() => setToast(''), 4000);
    } finally {
      setSubmitting(false);
    }
  };

  const recent7Option = useMemo(() => {
    const axisColor = dark ? '#94a3b8' : '#64748b';
    const splitColor = dark ? 'rgba(148,163,184,0.12)' : 'rgba(15,23,42,0.08)';
    return {
      animationDuration: 950,
      animationEasing: 'cubicOut' as const,
      tooltip: {
        trigger: 'axis',
        backgroundColor: dark ? '#0f172a' : '#ffffff',
        borderColor: dark ? '#334155' : '#e2e8f0',
        textStyle: { color: dark ? '#f1f5f9' : '#0f172a', fontSize: 12 },
        formatter: (params: any) => {
          const p = params?.[0];
          return p ? `${p.name}<br/>学习时长：<b>${p.value} 分钟</b>` : '';
        },
      },
      grid: { left: 44, right: 16, top: 34, bottom: 28 },
      xAxis: {
        type: 'category',
        data: recent7.map((d) => d.date.slice(5)),
        axisLine: { lineStyle: { color: splitColor } },
        axisLabel: { color: axisColor, fontSize: 11 },
      },
      yAxis: {
        type: 'value',
        name: '分钟',
        nameTextStyle: { color: axisColor, fontSize: 11 },
        splitLine: { lineStyle: { color: splitColor } },
        axisLabel: { color: axisColor, fontSize: 11 },
      },
      series: [
        {
          type: 'bar',
          barWidth: '42%',
          data: recent7.map((d) => d.minutes),
          itemStyle: {
            borderRadius: [7, 7, 0, 0],
            color: {
              type: 'linear',
              x: 0,
              y: 0,
              x2: 0,
              y2: 1,
              colorStops: dark
                ? [
                    { offset: 0, color: '#38BDF8' },
                    { offset: 1, color: '#0284C7' },
                  ]
                : [
                    { offset: 0, color: '#0284C7' },
                    { offset: 1, color: '#0F52BA' },
                  ],
            },
          },
        },
      ],
    };
  }, [recent7, dark]);

  const scoreOption = useMemo(() => {
    const axisColor = dark ? '#94a3b8' : '#64748b';
    const splitColor = dark ? 'rgba(148,163,184,0.12)' : 'rgba(15,23,42,0.08)';
    return {
      animationDuration: 1000,
      tooltip: {
        trigger: 'axis',
        backgroundColor: dark ? '#0f172a' : '#ffffff',
        borderColor: dark ? '#334155' : '#e2e8f0',
        textStyle: { color: dark ? '#f1f5f9' : '#0f172a', fontSize: 12 },
      },
      grid: { left: 38, right: 16, top: 22, bottom: 26 },
      xAxis: {
        type: 'category',
        data: scores.map((s, i) => s.created_at.slice(5, 10) || `#${i + 1}`),
        axisLine: { lineStyle: { color: splitColor } },
        axisLabel: { color: axisColor, fontSize: 11 },
      },
      yAxis: {
        type: 'value',
        min: 0,
        max: 100,
        splitLine: { lineStyle: { color: splitColor } },
        axisLabel: { color: axisColor, fontSize: 11 },
      },
      series: [
        {
          name: '得分',
          type: 'line',
          smooth: true,
          symbolSize: 8,
          data: scores.map((s) => s.score),
          lineStyle: { width: 2.8, color: dark ? '#34D399' : '#059669' },
          itemStyle: { color: dark ? '#34D399' : '#059669' },
          areaStyle: {
            color: {
              type: 'linear',
              x: 0,
              y: 0,
              x2: 0,
              y2: 1,
              colorStops: [
                { offset: 0, color: dark ? 'rgba(52,211,153,0.28)' : 'rgba(5,150,105,0.22)' },
                { offset: 1, color: 'rgba(16,185,129,0.01)' },
              ],
            },
          },
        },
      ],
    };
  }, [scores, dark]);

  const kpiCards = [
    {
      label: '最新批改成绩',
      icon: <Award className="w-4 h-4 text-[#0F52BA] dark:text-[#38BDF8]" />,
      iconBg: 'bg-[#0F52BA]/12 dark:bg-[#38BDF8]/15',
      barColor: 'from-[#0F52BA] to-sky-400',
      valueNode:
        overview?.latest_score != null ? (
          <AnimatedNumber value={Math.round(overview.latest_score)} className="font-mono-tech text-2xl font-bold text-[var(--text-primary)]" />
        ) : (
          <span className="font-mono-tech text-2xl font-bold text-[var(--text-primary)]">—</span>
        ),
      badge: overview?.latest_score != null ? overview.level : undefined,
      sub: `累计作业批改 ${overview?.assignment_count ?? 0} 次`,
    },
    {
      label: '连续学习打卡',
      icon: <Flame className="w-4 h-4 text-amber-500" />,
      iconBg: 'bg-amber-500/12',
      barColor: 'from-amber-500 to-orange-400',
      valueNode: (
        <AnimatedNumber value={overview?.streak ?? 0} className="font-mono-tech text-2xl font-bold text-[var(--text-primary)]" />
      ),
      unit: '天',
      sub: `累计打卡 ${overview?.total_days ?? 0} 天`,
    },
    {
      label: '累计投入时长',
      icon: <Clock className="w-4 h-4 text-emerald-500" />,
      iconBg: 'bg-emerald-500/12',
      barColor: 'from-emerald-500 to-teal-400',
      valueNode: (
        <AnimatedNumber
          value={overview?.total_hours ?? 0}
          decimals={1}
          className="font-mono-tech text-2xl font-bold text-[var(--text-primary)]"
        />
      ),
      unit: '小时',
      sub: `日均 ${Math.round(overview?.avg_daily ?? 0)} 分钟`,
    },
    {
      label: '已沉淀学习文档',
      icon: <BookOpenCheck className="w-4 h-4 text-indigo-500 dark:text-indigo-400" />,
      iconBg: 'bg-indigo-500/12',
      barColor: 'from-indigo-500 to-sky-400',
      valueNode: (
        <AnimatedNumber value={overview?.pdfs ?? 0} className="font-mono-tech text-2xl font-bold text-[var(--text-primary)]" />
      ),
      unit: '份 PDF',
      sub: `覆盖 ${overview?.topic_count ?? 0} 个知识主题`,
    },
  ];

  return (
    <div className="h-full overflow-y-auto p-6">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* 顶部航空遥测动态横幅 */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="p-6 rounded-2xl aero-hero-banner text-white relative overflow-hidden flex flex-wrap items-center justify-between gap-4"
        >
          <WaveBannerBg />
          <div className="relative z-10 space-y-1.5">
            <div className="inline-flex items-center gap-2 font-mono-tech text-[11px] uppercase tracking-wider text-sky-300 bg-sky-400/12 border border-sky-400/25 px-2.5 py-0.5 rounded-full">
              <Radar className="w-3.5 h-3.5 animate-spin" style={{ animationDuration: '7s' }} />
              STUDENT TELEMETRY · 学习工作台
            </div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight">
              {user.name} 的无损检测学情驾驶舱
            </h1>
            <p className="text-xs text-slate-300/85">
              {[user.class_name, user.province, user.major].filter(Boolean).join(' · ') || '《无损检测概论》个人学情实时追踪'}
            </p>
          </div>
          <motion.button
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.97 }}
            type="button"
            onClick={() =>
              onAskAi('请结合我最新的学情、打卡情况和薄弱知识点，为我定制一份清晰可执行的新学习计划')
            }
            className="relative z-10 px-4 py-2.5 rounded-xl bg-gradient-to-r from-sky-400 to-cyan-300 text-slate-950 text-sm font-bold flex items-center gap-2 shadow-lg shadow-sky-500/25 cursor-pointer hover:brightness-105 transition-all"
          >
            <Sparkles className="w-4 h-4" />
            AI 定制学习计划
          </motion.button>
        </motion.div>

        {/* 顶部 KPI 指标卡（错峰弹簧入场 + 数字滚动 + 顶部渐变光带） */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {kpiCards.map((card, i) => (
            <motion.div
              key={card.label}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.06 * i, duration: 0.35 }}
              className="p-4 rounded-2xl aero-panel aero-card-interactive relative overflow-hidden"
            >
              <div className={`absolute top-0 inset-x-0 h-[2.5px] bg-gradient-to-r ${card.barColor}`} />
              <div className="flex items-center justify-between text-[var(--text-muted)] text-xs mb-2.5">
                <span className="font-medium">{card.label}</span>
                <div className={`w-8 h-8 rounded-xl ${card.iconBg} flex items-center justify-center`}>
                  {card.icon}
                </div>
              </div>
              <div className="flex items-baseline gap-2">
                {card.valueNode}
                {card.unit && <span className="text-xs text-[var(--text-muted)]">{card.unit}</span>}
                {card.badge && (
                  <span className="text-xs px-2 py-0.5 rounded-full bg-[#0F52BA]/10 dark:bg-[#38BDF8]/15 text-[#0F52BA] dark:text-[#38BDF8] font-semibold">
                    {card.badge}
                  </span>
                )}
              </div>
              <div className="text-[11px] text-[var(--text-muted)] mt-1.5">{card.sub}</div>
            </motion.div>
          ))}
        </div>

        {/* 主体两栏 */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 space-y-6">
            <div className="p-5 rounded-2xl aero-panel aero-card-interactive">
              <div className="flex items-center justify-between mb-2">
                <div>
                  <h2 className="text-sm font-bold text-[var(--text-primary)]">最近 7 天学习投入</h2>
                  <p className="text-xs text-[var(--text-muted)]">每日打卡时长（分钟）</p>
                </div>
                <span className="font-mono-tech text-[10px] px-2 py-0.5 rounded-md bg-[var(--bg-subtle)] text-[var(--text-muted)]">
                  7-DAY ACTIVITY
                </span>
              </div>
              <EChartBox option={recent7Option} height={225} />
            </div>

            {scores.length > 0 && (
              <div className="p-5 rounded-2xl aero-panel aero-card-interactive">
                <div className="flex items-center justify-between mb-2">
                  <div>
                    <h2 className="text-sm font-bold text-[var(--text-primary)]">作业批改成绩趋势</h2>
                    <p className="text-xs text-[var(--text-muted)]">共 {scores.length} 次评分记录</p>
                  </div>
                  <span className="font-mono-tech text-[10px] px-2 py-0.5 rounded-md bg-emerald-500/12 text-emerald-600 dark:text-emerald-400">
                    SCORE TREND
                  </span>
                </div>
                <EChartBox option={scoreOption} height={195} />
              </div>
            )}

            <div className="p-5 rounded-2xl aero-panel">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <Target className="w-4 h-4 text-[#0F52BA] dark:text-[#38BDF8]" />
                  <h2 className="text-sm font-bold text-[var(--text-primary)]">当前个性化学习计划</h2>
                </div>
                <button
                  type="button"
                  onClick={() => onAskAi('/plan')}
                  className="text-xs font-semibold text-[#0F52BA] dark:text-[#38BDF8] hover:underline cursor-pointer"
                >
                  在对话中查看/调整 →
                </button>
              </div>
              {dashboard?.latest_plan_text ? (
                <div className="p-4 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] max-h-80 overflow-y-auto">
                  <MarkdownView content={dashboard.latest_plan_text} />
                </div>
              ) : dashboard?.plans?.length ? (
                <div className="space-y-2">
                  {dashboard.plans.map((p) => (
                    <div
                      key={p.id}
                      className="p-3.5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] flex items-center justify-between"
                    >
                      <div>
                        <div className="text-sm font-semibold text-[var(--text-primary)]">{p.title}</div>
                        <div className="text-xs text-[var(--text-muted)] mt-0.5">{p.goal}</div>
                      </div>
                      <span className="font-mono-tech text-xs text-[var(--text-muted)]">
                        {p.start_date} ~ {p.end_date}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-6 rounded-xl bg-[var(--bg-subtle)] border border-dashed border-[var(--border-hairline)] text-center">
                  <p className="text-xs text-[var(--text-muted)] mb-3">
                    你还没有生成专属学习计划，点击上方按钮或上传一次作业即可自动生成。
                  </p>
                  <button
                    type="button"
                    onClick={() => onAskAi('请帮我制定一份《无损检测概论》的系统学习计划')}
                    className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-[#0F52BA]/10 text-[#0F52BA] dark:bg-[#38BDF8]/15 dark:text-[#38BDF8] cursor-pointer"
                  >
                    立即生成计划
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* 右 4 列 */}
          <div className="lg:col-span-4 space-y-6">
            <form onSubmit={handleCheckin} className="p-5 rounded-2xl aero-panel space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <CalendarCheck className="w-4 h-4 text-emerald-500" />
                  <h2 className="text-sm font-bold text-[var(--text-primary)]">今日学习打卡</h2>
                </div>
                <span className="font-mono-tech text-[10px] text-emerald-600 dark:text-emerald-400">
                  CHECK-IN
                </span>
              </div>

              <div>
                <label className="block text-xs text-[var(--text-secondary)] mb-1.5">学习主题</label>
                <select
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[#0F52BA] dark:focus:border-[#38BDF8]"
                >
                  {TOPICS.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs text-[var(--text-secondary)] mb-1.5">
                  学习时长：
                  <span className="font-mono-tech font-bold text-[#0F52BA] dark:text-[#38BDF8]">
                    {duration} 分钟
                  </span>
                </label>
                <div className="grid grid-cols-5 gap-1.5">
                  {DURATIONS.map((d) => (
                    <motion.button
                      whileTap={{ scale: 0.94 }}
                      key={d}
                      type="button"
                      onClick={() => setDuration(d)}
                      className={`py-1.5 rounded-lg text-xs font-mono-tech font-semibold border transition-all cursor-pointer ${
                        duration === d
                          ? 'bg-gradient-to-r from-[#0F52BA] to-[#0284C7] text-white border-transparent shadow-xs'
                          : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] border-[var(--border-hairline)] hover:border-[#0F52BA]/40'
                      }`}
                    >
                      {d}m
                    </motion.button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs text-[var(--text-secondary)] mb-1">学习备注（可选）</label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="例如：完成了声阻抗公式推导"
                  className="w-full px-3 py-2 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[#0F52BA] dark:focus:border-[#38BDF8]"
                />
              </div>

              {toast && (
                <motion.div
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="p-2.5 rounded-xl bg-emerald-500/12 border border-emerald-500/25 text-xs text-emerald-700 dark:text-emerald-300 flex items-start gap-1.5"
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{toast}</span>
                </motion.div>
              )}

              <motion.button
                whileHover={{ scale: 1.01 }}
                whileTap={{ scale: 0.98 }}
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:brightness-110 text-white text-sm font-semibold transition-all shadow-sm shadow-emerald-600/20 cursor-pointer disabled:opacity-50"
              >
                {submitting ? '正在记录...' : '完成今日打卡'}
              </motion.button>
            </form>

            <div className="p-5 rounded-2xl aero-panel">
              <div className="flex items-center gap-2 mb-3">
                <AlertTriangle className="w-4 h-4 text-amber-500" />
                <h2 className="text-sm font-bold text-[var(--text-primary)]">诊断出的薄弱知识点</h2>
              </div>
              {overview?.weak_points?.length ? (
                <div className="space-y-2">
                  <div className="flex flex-wrap gap-2 max-h-48 overflow-y-auto pr-1">
                    {overview.weak_points.map((w) => (
                      <motion.button
                        whileHover={{ scale: 1.03, y: -1 }}
                        whileTap={{ scale: 0.96 }}
                        key={w}
                        type="button"
                        onClick={() => onAskAi(`请帮我系统讲解薄弱知识点「${w}」，并出 3 道针对性练习题`)}
                        className="px-3 py-1.5 rounded-xl text-xs font-medium bg-amber-500/10 hover:bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/25 transition-colors cursor-pointer"
                      >
                        {w} →
                      </motion.button>
                    ))}
                  </div>
                  <p className="text-[11px] text-[var(--text-muted)] pt-1">
                    点击任意知识点即可跳转 AI 辅导强化训练
                  </p>
                </div>
              ) : (
                <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                  当前未检测到明显薄弱知识点。前往「作业批改中心」提交作业后，AI 将自动分析你的知识短板。
                </p>
              )}
            </div>

            <div className="p-5 rounded-2xl aero-panel">
              <h2 className="text-sm font-bold text-[var(--text-primary)] mb-3">近期打卡记录</h2>
              {logs.length ? (
                <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                  {logs.slice(0, 8).map((l, idx) => (
                    <div
                      key={`${l.date}-${idx}`}
                      className="flex items-center justify-between text-xs py-2 px-3 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)]"
                    >
                      <div className="min-w-0">
                        <div className="font-medium text-[var(--text-primary)] truncate">
                          {l.topic || '无损检测概论'}
                        </div>
                        <div className="font-mono-tech text-[10px] text-[var(--text-muted)]">
                          {l.date}
                        </div>
                      </div>
                      <span className="font-mono-tech font-semibold text-[#0F52BA] dark:text-[#38BDF8] shrink-0 ml-2">
                        {l.duration} min
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-[var(--text-muted)]">暂无打卡记录，今天先打一次卡吧！</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
