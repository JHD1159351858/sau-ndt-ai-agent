'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Download,
  ExternalLink,
  FileText,
  FileUp,
  History,
  Loader2,
  Sparkles,
  UploadCloud,
} from 'lucide-react';
import { api, formatBytes } from '@/lib/api';
import type { AssignmentRecord, AuthUser, PdfItem, StudentDashboardData } from '@/lib/types';
import { MarkdownView } from '../MarkdownView';

interface AssignmentCenterProps {
  user: AuthUser;
  dashboard: StudentDashboardData | null;
  onRefresh: () => void;
  onAskAi: (prompt: string) => void;
}

export const AssignmentCenter: React.FC<AssignmentCenterProps> = ({
  user,
  dashboard,
  onRefresh,
  onAskAi,
}) => {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [grading, setGrading] = useState(false);
  const [error, setError] = useState('');
  const [latestPdf, setLatestPdf] = useState<PdfItem | null>(null);
  const [latestScore, setLatestScore] = useState<number | null>(null);
  const [activeRecordId, setActiveRecordId] = useState<number | null>(null);
  const [detailTab, setDetailTab] = useState<'detail' | 'plan'>('detail');
  const inputRef = useRef<HTMLInputElement | null>(null);

  const records: AssignmentRecord[] = dashboard?.assignments || [];

  useEffect(() => {
    if (records.length > 0 && activeRecordId === null) {
      setActiveRecordId(records[0].id);
    }
  }, [records, activeRecordId]);

  const activeRecord = records.find((r) => r.id === activeRecordId) || records[0] || null;

  const handleGrade = async () => {
    if (!selectedFile || grading) return;
    setError('');
    setGrading(true);
    setLatestPdf(null);
    setLatestScore(null);
    try {
      const res = await api.gradeAssignment(user.id, selectedFile);
      setSelectedFile(null);
      setLatestPdf(res.pdf);
      setLatestScore(res.score);
      if (res.record?.id) setActiveRecordId(res.record.id);
      onRefresh();
    } catch (err: any) {
      setError(err?.message || '批改失败，请检查文件内容或 API 配置');
    } finally {
      setGrading(false);
    }
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(false);
    const f = e.dataTransfer.files?.[0];
    if (f) {
      setSelectedFile(f);
      setError('');
    }
  };

  return (
    <div className="h-full overflow-y-auto p-6">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* 页头 */}
        <div>
          <p className="font-mono-tech text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
            ASSIGNMENT DIAGNOSTICS · 作业批改中心
          </p>
          <h1 className="text-xl font-bold text-[var(--text-primary)] mt-0.5">
            AI 作业批改、薄弱点诊断与自动规划
          </h1>
          <p className="text-xs text-[var(--text-secondary)] mt-1">
            支持 Word (.docx)、PPT (.pptx)、PDF、图片 (.png/.jpg) 及纯文本，自动逐题批改、打分并生成批改报告 PDF。
          </p>
        </div>

        {/* 上传批改工作区 */}
        <div className="p-5 rounded-2xl aero-panel relative overflow-hidden">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={onDrop}
            onClick={() => inputRef.current?.click()}
            className={`relative overflow-hidden rounded-xl border-2 border-dashed p-6 text-center transition-all cursor-pointer ${
              dragActive
                ? 'border-[#0F52BA] dark:border-[#38BDF8] bg-[#0F52BA]/8 dark:bg-[#38BDF8]/12 scale-[1.005]'
                : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] hover:border-[#0F52BA]/50 dark:hover:border-[#38BDF8]/50'
            }`}
          >
            {/* 拖拽或批改中触发激光扫描线动效 */}
            {(dragActive || grading) && (
              <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-transparent via-[#38BDF8] to-transparent shadow-[0_0_16px_#38BDF8] animate-laser-y pointer-events-none" />
            )}
            <input
              ref={inputRef}
              type="file"
              accept=".docx,.pptx,.pdf,.png,.jpg,.jpeg,.webp,.bmp,.txt,.md"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) {
                  setSelectedFile(f);
                  setError('');
                }
                e.target.value = '';
              }}
            />
            <div className="w-11 h-11 rounded-xl bg-[#0F52BA]/10 dark:bg-[#38BDF8]/15 text-[#0F52BA] dark:text-[#38BDF8] flex items-center justify-center mx-auto mb-3">
              <UploadCloud className="w-5 h-5" />
            </div>
            <p className="text-sm font-semibold text-[var(--text-primary)]">
              拖拽作业文件到此处，或点击选择文件
            </p>
            <p className="text-xs text-[var(--text-muted)] mt-1 font-mono-tech">
              DOCX · PPTX · PDF · PNG · JPG · TXT · MD
            </p>
          </div>

          {selectedFile && (
            <div className="mt-4 p-3.5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <FileUp className="w-5 h-5 text-[#0F52BA] dark:text-[#38BDF8] shrink-0" />
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[var(--text-primary)] truncate">
                    {selectedFile.name}
                  </div>
                  <div className="text-xs font-mono-tech text-[var(--text-muted)]">
                    {formatBytes(selectedFile.size)}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedFile(null)}
                  disabled={grading}
                  className="px-3 py-1.5 rounded-lg text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] cursor-pointer"
                >
                  移除
                </button>
                <button
                  type="button"
                  onClick={handleGrade}
                  disabled={grading}
                  className="px-4 py-2 rounded-xl bg-[#0F52BA] hover:bg-[#0c4399] dark:bg-[#0284C7] dark:hover:bg-[#0369A1] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  {grading ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" /> AI 正在批改诊断...
                    </>
                  ) : (
                    <>
                      <ClipboardCheck className="w-3.5 h-3.5" /> 开始 AI 批改
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {grading && (
            <div className="mt-4 p-4 rounded-xl bg-[#0F52BA]/8 dark:bg-[#38BDF8]/10 border border-[#0F52BA]/25 dark:border-[#38BDF8]/25 text-xs text-[#0F52BA] dark:text-[#38BDF8] flex items-center gap-2.5">
              <Loader2 className="w-4 h-4 animate-spin shrink-0" />
              <span>
                流水线执行中：解析文档内容 → 逐题判分与点评 → 诊断薄弱知识点 → 自动调整学习计划 → 导出批改报告 PDF（约 10–25 秒）
              </span>
            </div>
          )}

          {error && (
            <div className="mt-4 p-3 rounded-xl bg-red-500/10 border border-red-500/25 text-xs text-red-600 dark:text-red-400">
              {error}
            </div>
          )}

          {latestPdf && (
            <div className="mt-4 p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs text-emerald-700 dark:text-emerald-300 font-medium">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>
                  批改完成！{latestScore !== null ? `本次得分 ${Math.round(latestScore)} 分，` : ''}批改报告已归档为 PDF：{latestPdf.filename}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={latestPdf.url}
                  target="_blank"
                  rel="noreferrer"
                  className="px-2.5 py-1 rounded-lg text-xs bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-primary)] flex items-center gap-1"
                >
                  <ExternalLink className="w-3 h-3" /> 预览
                </a>
                <a
                  href={latestPdf.download_url}
                  className="px-2.5 py-1 rounded-lg text-xs bg-emerald-600 text-white font-semibold flex items-center gap-1"
                >
                  <Download className="w-3 h-3" /> 下载报告
                </a>
              </div>
            </div>
          )}
        </div>

        {/* 批改记录双栏：左侧列表 + 右侧报告详情 */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* 历史列表 */}
          <div className="lg:col-span-4 aero-panel rounded-2xl p-4 h-fit">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-bold text-[var(--text-primary)] flex items-center gap-1.5">
                <History className="w-4 h-4 text-[var(--text-muted)]" />
                历史批改记录
              </h2>
              <span className="font-mono-tech text-xs text-[var(--text-muted)]">
                {records.length} 份
              </span>
            </div>

            {records.length === 0 ? (
              <div className="py-10 text-center text-xs text-[var(--text-muted)]">
                暂无历史批改记录，上传第一份作业体验 AI 精准诊断。
              </div>
            ) : (
              <div className="space-y-2 max-h-[540px] overflow-y-auto pr-1">
                {records.map((r) => {
                  const selected = activeRecord?.id === r.id;
                  return (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => setActiveRecordId(r.id)}
                      className={`w-full text-left p-3 rounded-xl border transition-all cursor-pointer ${
                        selected
                          ? 'bg-[#0F52BA]/8 dark:bg-[#38BDF8]/12 border-[#0F52BA]/40 dark:border-[#38BDF8]/40'
                          : 'bg-[var(--bg-subtle)] border-[var(--border-hairline)] hover:border-[#0F52BA]/30'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <FileText className="w-4 h-4 text-[#0F52BA] dark:text-[#38BDF8] shrink-0" />
                          <span className="text-xs font-semibold text-[var(--text-primary)] truncate">
                            {r.source || '作业提交'}
                          </span>
                        </div>
                      </div>
                      <div className="font-mono-tech text-[10px] text-[var(--text-muted)] mt-1">
                        {r.created_at}
                      </div>
                      {r.weak_points?.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-2">
                          {r.weak_points.slice(0, 3).map((w) => (
                            <span
                              key={w}
                              className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/12 text-amber-700 dark:text-amber-300"
                            >
                              {w}
                            </span>
                          ))}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* 批改报告详情 */}
          <div className="lg:col-span-8 aero-panel rounded-2xl p-5">
            {!activeRecord ? (
              <div className="py-20 text-center text-sm text-[var(--text-muted)]">
                选择左侧批改记录查看详细点评与联动学习计划
              </div>
            ) : (
              <div className="space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[var(--border-hairline)]">
                  <div>
                    <h2 className="text-base font-bold text-[var(--text-primary)]">
                      {activeRecord.source}
                    </h2>
                    <p className="font-mono-tech text-xs text-[var(--text-muted)] mt-0.5">
                      批改时间：{activeRecord.created_at}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onAskAi(
                        `我刚刚查看了「${activeRecord.source}」的批改记录，请针对里面的错题和薄弱点帮我进一步答疑辅导。`,
                      )
                    }
                    className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-[#0F52BA]/10 text-[#0F52BA] dark:bg-[#38BDF8]/15 dark:text-[#38BDF8] flex items-center gap-1.5 cursor-pointer hover:opacity-85"
                  >
                    <Sparkles className="w-3.5 h-3.5" /> 针对这份作业问 AI
                  </button>
                </div>

                {/* 课堂点评高亮块 */}
                {activeRecord.comment && (
                  <div className="p-4 rounded-xl bg-[var(--bg-subtle)] border-l-4 border-[#0F52BA] dark:border-[#38BDF8]">
                    <div className="text-xs font-bold text-[#0F52BA] dark:text-[#38BDF8] mb-1.5">
                      教师课堂讲评
                    </div>
                    <p className="text-sm text-[var(--text-primary)] leading-relaxed whitespace-pre-wrap">
                      {activeRecord.comment}
                    </p>
                  </div>
                )}

                {/* 诊断出的薄弱知识点 */}
                {activeRecord.weak_points?.length > 0 && (
                  <div>
                    <div className="text-xs font-semibold text-[var(--text-secondary)] mb-2 flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
                      本次诊断出的薄弱知识点（点击强化学习）
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {activeRecord.weak_points.map((w) => (
                        <button
                          key={w}
                          type="button"
                          onClick={() => onAskAi(`请系统讲解「${w}」并提供 2 道无损检测巩固例题`)}
                          className="px-3 py-1 rounded-lg text-xs font-medium bg-amber-500/12 hover:bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/25 cursor-pointer transition-colors"
                        >
                          {w} →
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* 详细批改 / 联动计划切换 */}
                <div>
                  <div className="flex items-center gap-2 border-b border-[var(--border-hairline)] mb-4">
                    <button
                      type="button"
                      onClick={() => setDetailTab('detail')}
                      className={`px-3 py-2 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
                        detailTab === 'detail'
                          ? 'border-[#0F52BA] dark:border-[#38BDF8] text-[#0F52BA] dark:text-[#38BDF8]'
                          : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      逐题详细批改
                    </button>
                    <button
                      type="button"
                      onClick={() => setDetailTab('plan')}
                      className={`px-3 py-2 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
                        detailTab === 'plan'
                          ? 'border-[#0F52BA] dark:border-[#38BDF8] text-[#0F52BA] dark:text-[#38BDF8]'
                          : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      据此调整的学习计划
                    </button>
                  </div>

                  {detailTab === 'detail' ? (
                    activeRecord.detail ? (
                      <MarkdownView content={activeRecord.detail} />
                    ) : (
                      <p className="text-xs text-[var(--text-muted)]">无详细批改文本</p>
                    )
                  ) : activeRecord.plan_text ? (
                    <MarkdownView content={activeRecord.plan_text} />
                  ) : (
                    <p className="text-xs text-[var(--text-muted)]">
                      本次作业表现良好，未触发额外学习计划调整。
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
