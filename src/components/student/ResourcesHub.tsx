'use client';

import React, { useEffect, useState } from 'react';
import {
  BookMarked,
  Database,
  Download,
  ExternalLink,
  FileArchive,
  FileText,
  FolderOpen,
  Megaphone,
  RefreshCw,
  Search,
} from 'lucide-react';
import { api, formatBytes } from '@/lib/api';
import type { KbOverview, KbSearchResult, MaterialItem, PdfItem, StudentDashboardData } from '@/lib/types';

interface ResourcesHubProps {
  dashboard: StudentDashboardData | null;
  onRefreshDashboard: () => void;
}

export const ResourcesHub: React.FC<ResourcesHubProps> = ({ dashboard, onRefreshDashboard }) => {
  const [tab, setTab] = useState<'materials' | 'kb' | 'pdfs'>('materials');
  const [kb, setKb] = useState<KbOverview | null>(null);
  const [kbLoading, setKbLoading] = useState(false);
  const [rebuilding, setRebuilding] = useState(false);
  const [searchQ, setSearchQ] = useState('');
  const [searchResults, setSearchResults] = useState<KbSearchResult[] | null>(null);
  const [searching, setSearching] = useState(false);

  const loadKb = () => {
    setKbLoading(true);
    api
      .getKbOverview()
      .then(setKb)
      .catch(() => {})
      .finally(() => setKbLoading(false));
  };

  useEffect(() => {
    loadKb();
  }, []);

  const handleRebuild = async () => {
    setRebuilding(true);
    try {
      await api.rebuildKb();
      loadKb();
    } finally {
      setRebuilding(false);
    }
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQ.trim();
    if (!q) {
      setSearchResults(null);
      return;
    }
    setSearching(true);
    try {
      const res = await api.searchKb(q);
      setSearchResults(res.results || []);
    } finally {
      setSearching(false);
    }
  };

  const materials: MaterialItem[] = dashboard?.materials || [];
  const pdfs: PdfItem[] = dashboard?.pdfs || [];

  return (
    <div className="h-full overflow-y-auto p-6">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="font-mono-tech text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
              COURSE ARCHIVES & KNOWLEDGE BASE · 课程资源与知识库
            </p>
            <h1 className="text-xl font-bold text-[var(--text-primary)] mt-0.5">
              课程资料、本地知识库与个人 PDF 归档
            </h1>
          </div>

          {/* 三态分段导航 */}
          <div className="inline-flex p-1 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)]">
            <button
              type="button"
              onClick={() => setTab('materials')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                tab === 'materials'
                  ? 'bg-[var(--bg-surface)] text-[#0F52BA] dark:text-[#38BDF8] shadow-xs border border-[var(--border-hairline)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Megaphone className="w-3.5 h-3.5" />
              老师发布 ({materials.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('kb')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                tab === 'kb'
                  ? 'bg-[var(--bg-surface)] text-[#0F52BA] dark:text-[#38BDF8] shadow-xs border border-[var(--border-hairline)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Database className="w-3.5 h-3.5" />
              本地知识库 ({kb?.total ?? 0})
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('pdfs');
                onRefreshDashboard();
              }}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                tab === 'pdfs'
                  ? 'bg-[var(--bg-surface)] text-[#0F52BA] dark:text-[#38BDF8] shadow-xs border border-[var(--border-hairline)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              我的 PDF ({pdfs.length})
            </button>
          </div>
        </div>

        {/* Tab 1: 老师发布的作业/课件 */}
        {tab === 'materials' && (
          <div className="space-y-4">
            {materials.length === 0 ? (
              <div className="aero-panel rounded-2xl p-12 text-center">
                <Megaphone className="w-9 h-9 text-[var(--text-muted)] mx-auto mb-3 opacity-50" />
                <p className="text-sm font-semibold text-[var(--text-primary)]">
                  老师暂未发布新作业或电子课件
                </p>
                <p className="text-xs text-[var(--text-muted)] mt-1">
                  当任课教师在教师端发布资料后，这里将即时同步并支持一键下载。
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {materials.map((m) => {
                  const isHw = m.kind === 'assignment';
                  return (
                    <div
                      key={m.id}
                      className="p-5 rounded-2xl aero-panel flex flex-col justify-between gap-4 hover:border-[#0F52BA]/40 dark:hover:border-[#38BDF8]/40 transition-colors"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-2">
                          <span
                            className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${
                              isHw
                                ? 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/25'
                                : 'bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-500/25'
                            }`}
                          >
                            {isHw ? '课后作业' : '课程课件'}
                          </span>
                          <span className="font-mono-tech text-[11px] text-[var(--text-muted)]">
                            {m.created_at}
                          </span>
                        </div>
                        <h3 className="text-sm font-bold text-[var(--text-primary)]">{m.title}</h3>
                        <p className="text-xs font-mono-tech text-[var(--text-muted)] mt-1 truncate">
                          {m.filename}
                        </p>
                        {m.note && (
                          <p className="text-xs text-[var(--text-secondary)] mt-2 bg-[var(--bg-subtle)] p-2.5 rounded-lg border border-[var(--border-hairline)]">
                            备注：{m.note}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center justify-between pt-2 border-t border-[var(--border-hairline)]">
                        <span className="font-mono-tech text-[11px] text-[var(--text-muted)]">
                          {m.size ? formatBytes(m.size) : '课程物料'}
                        </span>
                        <a
                          href={`/api/materials/${m.id}/download`}
                          className="px-3.5 py-1.5 rounded-xl bg-[#0F52BA] dark:bg-[#0284C7] text-white text-xs font-semibold flex items-center gap-1.5 hover:opacity-90"
                        >
                          <Download className="w-3.5 h-3.5" /> 下载文件
                        </a>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Tab 2: 本地课程知识库 */}
        {tab === 'kb' && (
          <div className="space-y-5">
            {/* 检索与重建条 */}
            <div className="p-4 rounded-2xl aero-panel flex flex-wrap items-center gap-3 justify-between">
              <form onSubmit={handleSearch} className="flex-1 min-w-[240px] flex items-center gap-2">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQ}
                    onChange={(e) => {
                      setSearchQ(e.target.value);
                      if (!e.target.value.trim()) setSearchResults(null);
                    }}
                    placeholder="检索本地知识库片段（如：磁粉 漏磁场 声速 射线）..."
                    className="w-full pl-9 pr-3 py-2 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[#0F52BA] dark:focus:border-[#38BDF8]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={searching}
                  className="px-4 py-2 rounded-xl bg-[#0F52BA] dark:bg-[#0284C7] text-white text-xs font-semibold cursor-pointer"
                >
                  {searching ? '检索中...' : '检索'}
                </button>
              </form>

              <button
                type="button"
                onClick={handleRebuild}
                disabled={rebuilding}
                className="px-3.5 py-2 rounded-xl bg-[var(--bg-subtle)] hover:border-[#0F52BA]/40 border border-[var(--border-hairline)] text-xs font-semibold text-[var(--text-secondary)] flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${rebuilding ? 'animate-spin' : ''}`} />
                重新扫描 knowledge_base/
              </button>
            </div>

            {/* 检索命中结果 */}
            {searchResults !== null && (
              <div className="p-5 rounded-2xl aero-panel space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold text-[var(--text-primary)]">
                    检索结果（命中 {searchResults.length} 条）
                  </h2>
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQ('');
                      setSearchResults(null);
                    }}
                    className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    清除结果
                  </button>
                </div>
                {searchResults.length === 0 ? (
                  <p className="text-xs text-[var(--text-muted)]">
                    未在已索引的 PDF/MD/TXT 知识库中找到匹配片段，你可以尝试在对话中直接向 AI 提问。
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {searchResults.map((r, i) => (
                      <div
                        key={i}
                        className="p-3.5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)]"
                      >
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="text-xs font-bold text-[#0F52BA] dark:text-[#38BDF8]">
                            {r.filename}
                          </span>
                          <span className="font-mono-tech text-[10px] px-2 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-muted)]">
                            {r.category} · 命中分 {r.score}
                          </span>
                        </div>
                        <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                          {r.snippet}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* 知识库分类概览 */}
            {kbLoading ? (
              <div className="p-10 text-center text-xs text-[var(--text-muted)]">正在读取知识库目录...</div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <div className="lg:col-span-4 aero-panel rounded-2xl p-5 space-y-3 h-fit">
                  <div className="flex items-center gap-2">
                    <FolderOpen className="w-4 h-4 text-[#0F52BA] dark:text-[#38BDF8]" />
                    <h2 className="text-sm font-bold text-[var(--text-primary)]">知识库索引统计</h2>
                  </div>
                  <div className="p-3.5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)]">
                    <div className="text-xs text-[var(--text-muted)]">已建立文本检索索引</div>
                    <div className="font-mono-tech text-2xl font-bold text-[#0F52BA] dark:text-[#38BDF8] mt-0.5">
                      {kb?.total ?? 0} <span className="text-xs font-normal text-[var(--text-muted)]">个文档</span>
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    {Object.entries(kb?.by_category || {}).map(([cat, count]) => (
                      <div
                        key={cat}
                        className="flex items-center justify-between text-xs px-3 py-2 rounded-lg bg-[var(--bg-subtle)]"
                      >
                        <span className="text-[var(--text-secondary)]">{cat}</span>
                        <span className="font-mono-tech font-bold text-[var(--text-primary)]">
                          {count}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="lg:col-span-8 aero-panel rounded-2xl p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-bold text-[var(--text-primary)] flex items-center gap-2">
                      <BookMarked className="w-4 h-4 text-[#0F52BA] dark:text-[#38BDF8]" />
                      知识库目录文件清单
                    </h2>
                    <span className="font-mono-tech text-xs text-[var(--text-muted)]">
                      共 {kb?.all_files?.length ?? 0} 个资料
                    </span>
                  </div>
                  <div className="space-y-2 max-h-[480px] overflow-y-auto pr-1">
                    {(kb?.all_files || []).map((f, i) => (
                      <div
                        key={`${f.category}-${f.filename}-${i}`}
                        className="p-3 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] flex items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <FileArchive className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-[var(--text-primary)] truncate">
                              {f.filename}
                            </div>
                            <div className="font-mono-tech text-[10px] text-[var(--text-muted)] mt-0.5">
                              {f.category} · {formatBytes(f.size)}
                            </div>
                          </div>
                        </div>
                        <span
                          className={`text-[10px] font-mono-tech px-2 py-0.5 rounded-full shrink-0 border ${
                            f.indexed
                              ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/25'
                              : 'bg-slate-500/10 text-[var(--text-muted)] border-[var(--border-hairline)]'
                          }`}
                        >
                          {f.indexed ? 'AI 已索引' : '原始课件'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Tab 3: 我的导出 PDF */}
        {tab === 'pdfs' && (
          <div>
            {pdfs.length === 0 ? (
              <div className="aero-panel rounded-2xl p-12 text-center">
                <FileText className="w-9 h-9 text-[var(--text-muted)] mx-auto mb-3 opacity-50" />
                <p className="text-sm font-semibold text-[var(--text-primary)]">
                  还没有生成的个人学习 PDF
                </p>
                <p className="text-xs text-[var(--text-muted)] mt-1">
                  在智能对话中请 AI 讲解知识点、制定计划或批改作业后，系统会自动为你排版归档 PDF。
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {pdfs.map((p) => (
                  <div
                    key={p.filename}
                    className="p-4 rounded-2xl aero-panel flex flex-col justify-between gap-4 hover:border-[#0F52BA]/40 dark:hover:border-[#38BDF8]/40 transition-all"
                  >
                    <div className="flex items-start gap-3">
                      <div className="w-10 h-10 rounded-xl bg-red-500/10 text-red-600 dark:text-red-400 flex items-center justify-center shrink-0">
                        <FileText className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-xs font-bold text-[var(--text-primary)] break-all leading-snug">
                          {p.filename}
                        </h3>
                        <p className="font-mono-tech text-[11px] text-[var(--text-muted)] mt-1">
                          {p.updated_at} · {formatBytes(p.size)}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 pt-2 border-t border-[var(--border-hairline)]">
                      <a
                        href={p.url}
                        target="_blank"
                        rel="noreferrer"
                        className="flex-1 py-1.5 rounded-lg text-xs font-medium bg-[var(--bg-subtle)] hover:bg-[#0F52BA]/10 text-[var(--text-secondary)] hover:text-[#0F52BA] dark:hover:text-[#38BDF8] border border-[var(--border-hairline)] flex items-center justify-center gap-1"
                      >
                        <ExternalLink className="w-3.5 h-3.5" /> 预览
                      </a>
                      <a
                        href={p.download_url}
                        className="flex-1 py-1.5 rounded-lg text-xs font-semibold bg-[#0F52BA] dark:bg-[#0284C7] text-white hover:opacity-90 flex items-center justify-center gap-1"
                      >
                        <Download className="w-3.5 h-3.5" /> 下载
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
