'use client';

import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Award,
  ChevronDown,
  ChevronUp,
  Clock,
  Download,
  ExternalLink,
  FileText,
  Flame,
  MapPin,
  Search,
  UserCheck,
} from 'lucide-react';
import { api, formatBytes } from '@/lib/api';
import type { StudentOverview, TeacherStudentDetail } from '@/lib/types';
import { MarkdownView } from '../MarkdownView';

interface StudentRosterDetailProps {
  students: StudentOverview[];
  selectedId: number | null;
  onSelect: (id: number) => void;
}

export const StudentRosterDetail: React.FC<StudentRosterDetailProps> = ({
  students,
  selectedId,
  onSelect,
}) => {
  const [query, setQuery] = useState('');
  const [detail, setDetail] = useState<TeacherStudentDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [openRecId, setOpenRecId] = useState<number | null>(null);

  const effectiveId = selectedId ?? students[0]?.id ?? null;

  useEffect(() => {
    if (!effectiveId) return;
    setLoading(true);
    api
      .getTeacherStudentDetail(effectiveId)
      .then((res) => {
        setDetail(res);
        setOpenRecId(res.assignments?.[0]?.id ?? null);
      })
      .catch(() => setDetail(null))
      .finally(() => setLoading(false));
  }, [effectiveId]);

  const filtered = students.filter((s) =>
    `${s.name} ${s.class_name} ${s.province}`.toLowerCase().includes(query.trim().toLowerCase()),
  );

  const stu = detail?.student;

  return (
    <div className="h-full flex overflow-hidden">
      {/* 左侧学生花名册 */}
      <aside className="w-72 shrink-0 border-r border-[var(--border-hairline)] bg-[var(--bg-surface)] flex flex-col">
        <div className="p-4 border-b border-[var(--border-hairline)] space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[var(--text-primary)]">学生花名册</h2>
            <span className="font-mono-tech text-xs text-[var(--text-muted)]">
              {students.length} 人
            </span>
          </div>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="筛选姓名、班级..."
              className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[#0F52BA] dark:focus:border-[#38BDF8]"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-2.5 space-y-1.5">
          {filtered.map((s) => {
            const active = s.id === effectiveId;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => onSelect(s.id)}
                className={`w-full text-left p-3 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-2 ${
                  active
                    ? 'bg-[#0F52BA]/10 dark:bg-[#38BDF8]/12 border-[#0F52BA]/40 dark:border-[#38BDF8]/40'
                    : 'bg-transparent border-transparent hover:bg-[var(--bg-subtle)]'
                }`}
              >
                <div className="min-w-0">
                  <div className="text-xs font-bold text-[var(--text-primary)] truncate">
                    {s.name}
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)] truncate mt-0.5">
                    {s.class_name || '未填班级'} · {s.province || '未知省份'}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="font-mono-tech text-xs font-bold text-[#0F52BA] dark:text-[#38BDF8]">
                    {s.latest_score != null ? `${Math.round(s.latest_score)}分` : '—'}
                  </div>
                  <div className="text-[10px] text-[var(--text-muted)]">{s.level}</div>
                </div>
              </button>
            );
          })}
        </div>
      </aside>

      {/* 右侧个体档案详情 */}
      <div className="flex-1 overflow-y-auto p-6">
        {loading || !stu ? (
          <div className="py-24 text-center text-sm text-[var(--text-muted)]">
            {loading ? '正在加载学生档案...' : '请从左侧选择一位学生查看详情'}
          </div>
        ) : (
          <div className="max-w-4xl mx-auto space-y-6">
            {/* 头部信息卡 */}
            <div className="p-5 rounded-2xl aero-panel flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 shrink-0 rounded-2xl bg-[#0F52BA] dark:bg-[#0284C7] text-white font-bold text-lg flex items-center justify-center">
                  {stu.name.slice(0, 1)}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h1 className="text-lg font-bold text-[var(--text-primary)]">{stu.name}</h1>
                    <span className="text-xs px-2.5 py-0.5 rounded-full bg-[#0F52BA]/10 dark:bg-[#38BDF8]/15 text-[#0F52BA] dark:text-[#38BDF8] font-semibold">
                      {stu.level}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--text-muted)] mt-1">
                    <span className="flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5" /> {stu.province || '籍贯未填'}
                    </span>
                    <span>班级：{stu.class_name || '未填'}</span>
                    <span>学号：{stu.student_no || '未填'}</span>
                    <span>最近活跃：{stu.last_active || '从未'}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* 4 KPI */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
              <div className="p-4 rounded-2xl aero-panel">
                <div className="text-xs text-[var(--text-muted)] flex items-center justify-between">
                  最新成绩 <Award className="w-3.5 h-3.5 text-[#0F52BA] dark:text-[#38BDF8]" />
                </div>
                <div className="font-mono-tech text-xl font-bold text-[var(--text-primary)] mt-1">
                  {stu.latest_score != null ? `${Math.round(stu.latest_score)} 分` : '—'}
                </div>
              </div>
              <div className="p-4 rounded-2xl aero-panel">
                <div className="text-xs text-[var(--text-muted)] flex items-center justify-between">
                  累计时长 <Clock className="w-3.5 h-3.5 text-emerald-500" />
                </div>
                <div className="font-mono-tech text-xl font-bold text-[var(--text-primary)] mt-1">
                  {stu.total_hours.toFixed(1)} h
                </div>
              </div>
              <div className="p-4 rounded-2xl aero-panel">
                <div className="text-xs text-[var(--text-muted)] flex items-center justify-between">
                  连续学习 <Flame className="w-3.5 h-3.5 text-amber-500" />
                </div>
                <div className="font-mono-tech text-xl font-bold text-[var(--text-primary)] mt-1">
                  {stu.streak} 天
                </div>
              </div>
              <div className="p-4 rounded-2xl aero-panel">
                <div className="text-xs text-[var(--text-muted)] flex items-center justify-between">
                  批改次数 <UserCheck className="w-3.5 h-3.5 text-indigo-500" />
                </div>
                <div className="font-mono-tech text-xl font-bold text-[var(--text-primary)] mt-1">
                  {stu.assignment_count} 次
                </div>
              </div>
            </div>

            {/* 薄弱点 + 近 7 天打卡 */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="p-5 rounded-2xl aero-panel">
                <h3 className="text-sm font-bold text-[var(--text-primary)] flex items-center gap-1.5 mb-3">
                  <AlertTriangle className="w-4 h-4 text-amber-500" />
                  薄弱知识点诊断
                </h3>
                {stu.weak_points?.length ? (
                  <div className="flex flex-wrap gap-2">
                    {stu.weak_points.map((w) => (
                      <span
                        key={w}
                        className="px-2.5 py-1 rounded-lg text-xs font-medium bg-amber-500/12 text-amber-700 dark:text-amber-300 border border-amber-500/25"
                      >
                        {w}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-[var(--text-muted)]">暂无薄弱知识点记录</p>
                )}
              </div>

              <div className="p-5 rounded-2xl aero-panel">
                <h3 className="text-sm font-bold text-[var(--text-primary)] mb-3">最近 7 天学习打卡</h3>
                <div className="grid grid-cols-7 gap-1.5">
                  {(stu.recent7 || []).map((d) => (
                    <div
                      key={d.date}
                      className={`py-2 px-1 rounded-xl text-center border ${
                        d.studied
                          ? 'bg-emerald-500/12 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                          : 'bg-[var(--bg-subtle)] border-[var(--border-hairline)] text-[var(--text-muted)]'
                      }`}
                    >
                      <div className="font-mono-tech text-[10px] whitespace-nowrap">{d.date.slice(5)}</div>
                      <div className="font-mono-tech text-xs font-bold mt-1 whitespace-nowrap">
                        {d.studied ? `${d.minutes}m` : '—'}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* 作业批改留痕 */}
            <div className="p-5 rounded-2xl aero-panel space-y-3">
              <h3 className="text-sm font-bold text-[var(--text-primary)]">
                作业批改历史 ({detail?.assignments?.length ?? 0})
              </h3>
              {detail?.assignments?.length ? (
                <div className="space-y-3">
                  {detail.assignments.map((r) => {
                    const isOpen = openRecId === r.id;
                    return (
                      <div
                        key={r.id}
                        className="rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] overflow-hidden"
                      >
                        <button
                          type="button"
                          onClick={() => setOpenRecId(isOpen ? null : r.id)}
                          className="w-full px-4 py-3 flex items-center justify-between text-left cursor-pointer"
                        >
                          <div>
                            <div className="text-xs font-bold text-[var(--text-primary)]">
                              {r.source}
                            </div>
                            <div className="font-mono-tech text-[11px] text-[var(--text-muted)] mt-0.5">
                              {r.created_at}
                            </div>
                          </div>
                          {isOpen ? (
                            <ChevronUp className="w-4 h-4 text-[var(--text-muted)]" />
                          ) : (
                            <ChevronDown className="w-4 h-4 text-[var(--text-muted)]" />
                          )}
                        </button>
                        {isOpen && (
                          <div className="px-4 pb-4 pt-2 border-t border-[var(--border-hairline)] space-y-4">
                            {r.comment && (
                              <div>
                                <div className="text-xs font-semibold text-[#0F52BA] dark:text-[#38BDF8] mb-1">
                                  课堂点评
                                </div>
                                <p className="text-xs text-[var(--text-primary)] leading-relaxed">
                                  {r.comment}
                                </p>
                              </div>
                            )}
                            {r.detail && (
                              <div>
                                <div className="text-xs font-semibold text-[var(--text-secondary)] mb-1">
                                  详细批改
                                </div>
                                <div className="p-3 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)]">
                                  <MarkdownView content={r.detail} />
                                </div>
                              </div>
                            )}
                            {r.plan_text && (
                              <div>
                                <div className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 mb-1">
                                  据此生成的个性化学习计划
                                </div>
                                <div className="p-3 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)]">
                                  <MarkdownView content={r.plan_text} />
                                </div>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-xs text-[var(--text-muted)]">该生暂无作业批改记录。</p>
              )}
            </div>

            {/* 该生生成的 PDF */}
            <div className="p-5 rounded-2xl aero-panel space-y-3">
              <h3 className="text-sm font-bold text-[var(--text-primary)]">
                该生已生成的学习 PDF ({detail?.pdfs?.length ?? 0})
              </h3>
              {detail?.pdfs?.length ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {detail.pdfs.map((p) => (
                    <div
                      key={p.filename}
                      className="p-3 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <FileText className="w-4 h-4 text-red-500 shrink-0" />
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-[var(--text-primary)] truncate">
                            {p.filename}
                          </div>
                          <div className="font-mono-tech text-[10px] text-[var(--text-muted)]">
                            {p.updated_at} · {formatBytes(p.size)}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <a
                          href={p.url}
                          target="_blank"
                          rel="noreferrer"
                          className="p-1.5 rounded-lg hover:bg-[var(--bg-surface)] text-[var(--text-secondary)]"
                          title="预览"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                        <a
                          href={p.download_url}
                          className="p-1.5 rounded-lg hover:bg-[var(--bg-surface)] text-[#0F52BA] dark:text-[#38BDF8]"
                          title="下载"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </a>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-[var(--text-muted)]">该生暂无导出的 PDF 文档。</p>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
