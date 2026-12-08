import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Clock,
  Radar,
  RefreshCw,
  Search,
  TrendingUp,
  Users,
} from 'lucide-react';
import type { StudentOverview, TeacherOverviewData } from '../../types';
import { AnimatedNumber } from '../AnimatedNumber';
import { EChartBox } from '../EChartBox';
import { WaveBannerBg } from '../WaveBannerBg';

interface TeacherOverviewProps {
  data: TeacherOverviewData | null;
  loading: boolean;
  dark: boolean;
  onRefresh: () => void;
  onSelectStudent: (studentId: number) => void;
}

const LEVEL_BADGE: Record<string, string> = {
  优秀: 'bg-[#0F52BA]/12 text-[#0F52BA] dark:bg-[#38BDF8]/15 dark:text-[#38BDF8] border-[#0F52BA]/25 dark:border-[#38BDF8]/25',
  良好: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/25',
  及格: 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/25',
  待提高: 'bg-red-500/12 text-red-600 dark:text-red-400 border-red-500/25',
  '—': 'bg-slate-500/10 text-[var(--text-muted)] border-[var(--border-hairline)]',
};

export const TeacherOverview: React.FC<TeacherOverviewProps> = ({
  data,
  loading,
  dark,
  onRefresh,
  onSelectStudent,
}) => {
  const [search, setSearch] = useState('');
  const [levelFilter, setLevelFilter] = useState('全部');
  const [classFilter, setClassFilter] = useState('全部');
  const [clock, setClock] = useState(() =>
    new Date().toLocaleTimeString('zh-CN', { hour12: false }),
  );

  useEffect(() => {
    const t = window.setInterval(() => {
      setClock(new Date().toLocaleTimeString('zh-CN', { hour12: false }));
    }, 1000);
    return () => window.clearInterval(t);
  }, []);

  const students: StudentOverview[] = data?.students || [];
  const summary = data?.summary;
  const gDist = data?.grade_distribution || {};
  const pDist = data?.province_distribution || {};
  const weakStats = data?.weak_point_stats || [];

  const classOptions = useMemo(() => {
    const set = new Set<string>();
    students.forEach((s) => {
      if (s.class_name) set.add(s.class_name);
    });
    return ['全部', ...Array.from(set)];
  }, [students]);

  const filteredStudents = useMemo(() => {
    return students.filter((s) => {
      if (levelFilter !== '全部' && s.level !== levelFilter) return false;
      if (classFilter !== '全部' && (s.class_name || '') !== classFilter) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const hay = `${s.name} ${s.province} ${s.class_name} ${s.student_no} ${(s.weak_points || []).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [students, levelFilter, classFilter, search]);

  const pieOption = useMemo(() => {
    const textColor = dark ? '#cbd5e1' : '#334155';
    const subColor = dark ? '#94a3b8' : '#64748b';
    const colors: Record<string, string> = {
      优秀: dark ? '#38BDF8' : '#0F52BA',
      良好: '#10B981',
      及格: '#F59E0B',
      待提高: '#EF4444',
    };
    const items = ['优秀', '良好', '及格', '待提高'].map((k) => ({
      name: k,
      value: gDist[k] || 0,
      itemStyle: { color: colors[k] },
    }));
    const totalGraded = items.reduce((sum, i) => sum + i.value, 0);
    return {
      animationDuration: 1000,
      animationEasing: 'cubicOut' as const,
      tooltip: {
        trigger: 'item',
        backgroundColor: dark ? '#0f172a' : '#ffffff',
        borderColor: dark ? '#334155' : '#e2e8f0',
        textStyle: { color: dark ? '#f1f5f9' : '#0f172a', fontSize: 12 },
        formatter: '{b}: {c} 人 ({d}%)',
      },
      title: {
        text: `${totalGraded}人`,
        subtext: '已评定成绩',
        left: 'center',
        top: '33%',
        itemGap: 4,
        textStyle: {
          color: dark ? '#f8fafc' : '#0f172a',
          fontSize: 22,
          fontWeight: 700,
          fontFamily: 'JetBrains Mono, ui-monospace, monospace',
        },
        subtextStyle: {
          color: subColor,
          fontSize: 11,
        },
      },
      legend: {
        bottom: 0,
        left: 'center',
        textStyle: { color: textColor, fontSize: 11 },
        itemWidth: 9,
        itemHeight: 9,
        itemGap: 12,
        formatter: (name: string) => `${name} ${gDist[name] || 0}人`,
      },
      series: [
        {
          name: '成绩分布',
          type: 'pie',
          radius: ['52%', '74%'],
          center: ['50%', '41%'],
          avoidLabelOverlap: true,
          itemStyle: {
            borderRadius: 6,
            borderColor: dark ? '#0f172a' : '#ffffff',
            borderWidth: 2,
          },
          label: { show: false },
          labelLine: { show: false },
          emphasis: {
            scale: true,
            scaleSize: 6,
          },
          data: items,
        },
      ],
    };
  }, [gDist, dark]);

  const provinceOption = useMemo(() => {
    const entries = Object.entries(pDist).sort((a, b) => a[1] - b[1]);
    const axisColor = dark ? '#94a3b8' : '#64748b';
    const splitColor = dark ? 'rgba(148,163,184,0.12)' : 'rgba(15,23,42,0.08)';
    return {
      animationDuration: 950,
      animationEasing: 'cubicOut' as const,
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        backgroundColor: dark ? '#0f172a' : '#ffffff',
        borderColor: dark ? '#334155' : '#e2e8f0',
        textStyle: { color: dark ? '#f1f5f9' : '#0f172a', fontSize: 12 },
      },
      grid: { left: 56, right: 28, top: 12, bottom: 20 },
      xAxis: {
        type: 'value',
        minInterval: 1,
        splitLine: { lineStyle: { color: splitColor } },
        axisLabel: { color: axisColor, fontSize: 11 },
      },
      yAxis: {
        type: 'category',
        data: entries.map(([k]) => k),
        axisLine: { lineStyle: { color: splitColor } },
        axisLabel: { color: dark ? '#e2e8f0' : '#334155', fontSize: 12 },
      },
      series: [
        {
          name: '学生人数',
          type: 'bar',
          barMaxWidth: 20,
          data: entries.map(([, v]) => v),
          itemStyle: {
            borderRadius: [0, 7, 7, 0],
            color: {
              type: 'linear',
              x: 0,
              y: 0,
              x2: 1,
              y2: 0,
              colorStops: dark
                ? [
                    { offset: 0, color: '#0284C7' },
                    { offset: 1, color: '#38BDF8' },
                  ]
                : [
                    { offset: 0, color: '#0F52BA' },
                    { offset: 1, color: '#0EA5E9' },
                  ],
            },
          },
          label: {
            show: true,
            position: 'right',
            color: axisColor,
            fontSize: 11,
            formatter: '{c} 人',
          },
        },
      ],
    };
  }, [pDist, dark]);

  const kpiList = [
    {
      label: '班级建档人数',
      icon: <Users className="w-4 h-4 text-[#0F52BA] dark:text-[#38BDF8]" />,
      iconBg: 'bg-[#0F52BA]/12 dark:bg-[#38BDF8]/15',
      bar: 'from-[#0F52BA] to-sky-400',
      val: summary?.total_students ?? 0,
      decimals: 0,
      unit: '人',
      valColor: 'text-[var(--text-primary)]',
    },
    {
      label: '班级平均分',
      icon: <TrendingUp className="w-4 h-4 text-emerald-500" />,
      iconBg: 'bg-emerald-500/12',
      bar: 'from-emerald-500 to-teal-400',
      val: summary?.avg_score,
      decimals: 1,
      unit: '分',
      valColor: 'text-[var(--text-primary)]',
    },
    {
      label: '优秀 (≥90)',
      icon: <Award className="w-4 h-4 text-[#0F52BA] dark:text-[#38BDF8]" />,
      iconBg: 'bg-sky-500/12',
      bar: 'from-sky-500 to-cyan-400',
      val: summary?.excellent ?? 0,
      decimals: 0,
      unit: '人',
      valColor: 'text-[#0F52BA] dark:text-[#38BDF8]',
    },
    {
      label: '良好 (80–89)',
      icon: <CheckCircle2 className="w-4 h-4 text-emerald-500" />,
      iconBg: 'bg-emerald-500/12',
      bar: 'from-emerald-500 to-green-400',
      val: summary?.good ?? 0,
      decimals: 0,
      unit: '人',
      valColor: 'text-emerald-600 dark:text-emerald-400',
    },
    {
      label: '累计学习投入',
      icon: <Clock className="w-4 h-4 text-amber-500" />,
      iconBg: 'bg-amber-500/12',
      bar: 'from-amber-500 to-orange-400',
      val: summary?.total_hours ?? 0,
      decimals: 1,
      unit: 'h',
      valColor: 'text-[var(--text-primary)]',
    },
  ];

  return (
    <div className="h-full overflow-y-auto p-6">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* 顶部深空驾驶舱命令横幅 */}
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
              CLASS ANALYTICS COCKPIT · 班级学情驾驶舱
            </div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight">
              《无损检测概论》全班教学态势实时总览
            </h1>
          </div>

          <div className="relative z-10 flex items-center gap-3">
            <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-900/65 border border-slate-700/80 font-mono-tech text-xs text-sky-300">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-scan" />
              {clock}
            </div>
            <motion.button
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.96 }}
              type="button"
              onClick={onRefresh}
              disabled={loading}
              className="px-3.5 py-2 rounded-xl bg-sky-400/15 hover:bg-sky-400/25 border border-sky-400/35 text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              刷新遥测
            </motion.button>
          </div>
        </motion.div>

        {/* KPI 遥测条 */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
          {kpiList.map((k, idx) => (
            <motion.div
              key={k.label}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.055, duration: 0.35 }}
              className={`p-4 rounded-2xl aero-panel aero-card-interactive relative overflow-hidden ${
                idx === 4 ? 'col-span-2 md:col-span-1' : ''
              }`}
            >
              <div className={`absolute top-0 inset-x-0 h-[2.5px] bg-gradient-to-r ${k.bar}`} />
              <div className="flex items-center justify-between text-xs text-[var(--text-muted)] mb-2">
                <span className="font-medium">{k.label}</span>
                <div className={`w-7 h-7 rounded-lg ${k.iconBg} flex items-center justify-center`}>
                  {k.icon}
                </div>
              </div>
              <div className={`font-mono-tech text-2xl font-bold ${k.valColor}`}>
                {k.val != null ? (
                  <>
                    <AnimatedNumber value={k.val} decimals={k.decimals} />
                    <span className="text-xs font-normal text-[var(--text-muted)] ml-1">{k.unit}</span>
                  </>
                ) : (
                  '—'
                )}
              </div>
            </motion.div>
          ))}
        </div>

        {/* 图表三栏 */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* 成绩分级环形图 */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.12 }}
            className="lg:col-span-4 p-5 rounded-2xl aero-panel aero-card-interactive"
          >
            <div className="flex items-center justify-between mb-2">
              <div>
                <h2 className="text-sm font-bold text-[var(--text-primary)]">成绩等级分布</h2>
                <p className="text-xs text-[var(--text-muted)]">
                  已评定成绩 {summary?.graded_count ?? 0} 人
                </p>
              </div>
              <span className="font-mono-tech text-[10px] px-2 py-0.5 rounded bg-[var(--bg-subtle)] text-[var(--text-muted)]">
                GRADE TIERS
              </span>
            </div>
            {(summary?.graded_count ?? 0) > 0 ? (
              <EChartBox option={pieOption} height={260} />
            ) : (
              <div className="h-64 flex items-center justify-center text-xs text-[var(--text-muted)]">
                学生提交作业批改后将自动生成成绩分布
              </div>
            )}
          </motion.div>

          {/* 生源省份分布 */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.18 }}
            className="lg:col-span-4 p-5 rounded-2xl aero-panel aero-card-interactive"
          >
            <div className="flex items-center justify-between mb-2">
              <div>
                <h2 className="text-sm font-bold text-[var(--text-primary)]">生源省份分布</h2>
                <p className="text-xs text-[var(--text-muted)]">
                  已覆盖 {Object.keys(pDist).length} 个省市自治区
                </p>
              </div>
              <span className="font-mono-tech text-[10px] px-2 py-0.5 rounded bg-[var(--bg-subtle)] text-[var(--text-muted)]">
                PROVINCES
              </span>
            </div>
            {Object.keys(pDist).length > 0 ? (
              <EChartBox option={provinceOption} height={260} />
            ) : (
              <div className="h-64 flex items-center justify-center text-xs text-[var(--text-muted)]">
                暂无学生填写籍贯省份
              </div>
            )}
          </motion.div>

          {/* 全班高频薄弱知识点（带动画微光填充条） */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.24 }}
            className="lg:col-span-4 p-5 rounded-2xl aero-panel aero-card-interactive flex flex-col"
          >
            <div className="flex items-center justify-between mb-3">
              <div>
                <h2 className="text-sm font-bold text-[var(--text-primary)] flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 text-amber-500" />
                  班级高频薄弱知识点
                </h2>
                <p className="text-xs text-[var(--text-muted)]">辅助课堂重点讲评与靶向辅导</p>
              </div>
            </div>
            {weakStats.length > 0 ? (
              <div className="space-y-2.5 max-h-[260px] overflow-y-auto pr-1">
                {weakStats.map((w, i) => {
                  const max = weakStats[0]?.count || 1;
                  const pct = Math.max(18, Math.round((w.count / max) * 100));
                  return (
                    <div key={w.topic}>
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="font-medium text-[var(--text-primary)] truncate pr-2">
                          {w.topic}
                        </span>
                        <span className="font-mono-tech font-bold text-amber-600 dark:text-amber-400 shrink-0">
                          {w.count} 人
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${pct}%` }}
                          transition={{ delay: 0.2 + i * 0.04, duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
                          className="h-full rounded-full bg-gradient-to-r from-amber-500 to-orange-400 shimmer-bar"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="flex-1 flex items-center justify-center text-xs text-[var(--text-muted)] text-center px-4">
                暂无薄弱点聚集数据。当学生上传作业并由 AI 批改后，共性失分点将自动汇聚在此。
              </div>
            )}
          </motion.div>
        </div>

        {/* 全班学情数据明细表 */}
        <div className="rounded-2xl aero-panel overflow-hidden">
          <div className="p-4 border-b border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-[var(--text-primary)]">全班学生学情总表</h2>
              <p className="text-xs text-[var(--text-muted)]">
                点击任意学生行可进入个体学情深度档案
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="搜索姓名 / 省份 / 薄弱点..."
                  className="pl-8 pr-3 py-1.5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[#0F52BA] dark:focus:border-[#38BDF8] w-48"
                />
              </div>

              <select
                value={classFilter}
                onChange={(e) => setClassFilter(e.target.value)}
                className="px-2.5 py-1.5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-xs text-[var(--text-primary)] focus:outline-none"
              >
                {classOptions.map((c) => (
                  <option key={c} value={c}>
                    {c === '全部' ? '全部班级' : c}
                  </option>
                ))}
              </select>

              <select
                value={levelFilter}
                onChange={(e) => setLevelFilter(e.target.value)}
                className="px-2.5 py-1.5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-xs text-[var(--text-primary)] focus:outline-none"
              >
                {['全部', '优秀', '良好', '及格', '待提高', '—'].map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {lvl === '全部' ? '全部等级' : lvl === '—' ? '未评分' : lvl}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[11px] font-semibold text-[var(--text-muted)]">
                  <th className="py-3 px-4">姓名 / 班级</th>
                  <th className="py-3 px-3">籍贯</th>
                  <th className="py-3 px-3">最新成绩</th>
                  <th className="py-3 px-3">等级</th>
                  <th className="py-3 px-3">学习时长 / 天数</th>
                  <th className="py-3 px-3">连续打卡</th>
                  <th className="py-3 px-3">批改 / PDF</th>
                  <th className="py-3 px-4">薄弱知识点</th>
                  <th className="py-3 px-4 text-right">最近活跃</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)] text-xs">
                {filteredStudents.map((s) => (
                  <tr
                    key={s.id}
                    onClick={() => onSelectStudent(s.id)}
                    className="hover:bg-[#0F52BA]/6 dark:hover:bg-[#38BDF8]/10 transition-colors cursor-pointer group"
                  >
                    <td className="py-3 px-4">
                      <div className="font-semibold text-[var(--text-primary)] group-hover:text-[#0F52BA] dark:group-hover:text-[#38BDF8] transition-colors">
                        {s.name}
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)]">
                        {s.class_name || '未填班级'}
                        {s.student_no ? ` · ${s.student_no}` : ''}
                      </div>
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap text-[var(--text-secondary)]">
                      {s.province || '—'}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap font-mono-tech font-bold text-[var(--text-primary)]">
                      {s.latest_score != null ? `${Math.round(s.latest_score)} 分` : '—'}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <span
                        className={`inline-block whitespace-nowrap text-[11px] font-semibold px-2 py-0.5 rounded-full border ${
                          LEVEL_BADGE[s.level] || LEVEL_BADGE['—']
                        }`}
                      >
                        {s.level}
                      </span>
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap font-mono-tech text-[var(--text-secondary)]">
                      {s.total_hours.toFixed(1)}h / {s.total_days}天
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap font-mono-tech text-[var(--text-secondary)]">
                      {s.streak} 天
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap font-mono-tech text-[var(--text-secondary)]">
                      {s.assignment_count} / {s.pdfs}
                    </td>
                    <td className="py-3 px-4 max-w-xs">
                      {s.weak_points?.length ? (
                        <div className="flex flex-wrap gap-1">
                          {s.weak_points.slice(0, 3).map((w) => (
                            <span
                              key={w}
                              className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/20"
                            >
                              {w}
                            </span>
                          ))}
                          {s.weak_points.length > 3 && (
                            <span className="text-[10px] text-[var(--text-muted)]">
                              +{s.weak_points.length - 3}
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-[var(--text-muted)]">—</span>
                      )}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap text-right font-mono-tech text-[11px] text-[var(--text-muted)]">
                      {s.last_active || '从未'}
                    </td>
                  </tr>
                ))}
                {filteredStudents.length === 0 && (
                  <tr>
                    <td colSpan={9} className="py-10 text-center text-xs text-[var(--text-muted)]">
                      未找到符合筛选条件的学生记录
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
