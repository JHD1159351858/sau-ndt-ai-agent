'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Download,
  FileText,
  Megaphone,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import { api, formatBytes } from '@/lib/api';
import type { MaterialItem } from '@/lib/types';

export const MaterialPublisher: React.FC = () => {
  const [materials, setMaterials] = useState<MaterialItem[]>([]);
  const [kind, setKind] = useState<'assignment' | 'lecture'>('assignment');
  const [title, setTitle] = useState('');
  const [note, setNote] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const fileRef = useRef<HTMLInputElement | null>(null);

  const load = () => {
    api
      .getMaterials()
      .then((res) => setMaterials(res.materials || []))
      .catch(() => {});
  };

  useEffect(() => {
    load();
  }, []);

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setMessage('');
    if (!title.trim()) {
      setError('请填写发布标题');
      return;
    }
    if (!file) {
      setError('请选择要上传的作业或课件文件');
      return;
    }
    setSubmitting(true);
    try {
      await api.publishMaterial({ kind, title: title.trim(), note: note.trim(), file });
      setTitle('');
      setNote('');
      setFile(null);
      setMessage('发布成功！全班学生工作台已同步可见。');
      load();
      setTimeout(() => setMessage(''), 3500);
    } catch (err: any) {
      setError(err?.message || '发布失败');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: number) => {
    await api.deleteMaterial(id).catch(() => {});
    load();
  };

  return (
    <div className="h-full overflow-y-auto p-6">
      <div className="max-w-6xl mx-auto space-y-6">
        <div>
          <p className="font-mono-tech text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
            COURSE DISTRIBUTION · 作业与课件发布中心
          </p>
          <h1 className="text-xl font-bold text-[var(--text-primary)] mt-0.5">
            面向全班发布课程作业与电子课件
          </h1>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* 左侧发布表单 */}
          <form
            onSubmit={handlePublish}
            className="lg:col-span-5 p-5 rounded-2xl aero-panel space-y-4 h-fit"
          >
            <h2 className="text-sm font-bold text-[var(--text-primary)] flex items-center gap-2">
              <Megaphone className="w-4 h-4 text-[#0F52BA] dark:text-[#38BDF8]" />
              发布新资料
            </h2>

            <div className="grid grid-cols-2 p-1 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)]">
              <button
                type="button"
                onClick={() => setKind('assignment')}
                className={`py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                  kind === 'assignment'
                    ? 'bg-[var(--bg-surface)] text-[#0F52BA] dark:text-[#38BDF8] shadow-xs border border-[var(--border-hairline)]'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                <FileText className="w-3.5 h-3.5" /> 课后作业
              </button>
              <button
                type="button"
                onClick={() => setKind('lecture')}
                className={`py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                  kind === 'lecture'
                    ? 'bg-[var(--bg-surface)] text-[#0F52BA] dark:text-[#38BDF8] shadow-xs border border-[var(--border-hairline)]'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                <BookOpen className="w-3.5 h-3.5" /> 电子课件
              </button>
            </div>

            <div>
              <label className="block text-xs text-[var(--text-secondary)] mb-1">标题</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="例如：第 3 章 磁粉检测 课后作业"
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[#0F52BA] dark:focus:border-[#38BDF8]"
              />
            </div>

            <div>
              <label className="block text-xs text-[var(--text-secondary)] mb-1">说明 / 截止要求（可选）</label>
              <textarea
                rows={2}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="例如：请于周五晚 22:00 前完成后上传至 AI 批改中心"
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[#0F52BA] dark:focus:border-[#38BDF8]"
              />
            </div>

            <div>
              <input
                ref={fileRef}
                type="file"
                accept=".png,.jpg,.jpeg,.webp,.bmp,.docx,.pdf,.pptx,.txt,.md"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) setFile(f);
                  e.target.value = '';
                }}
              />
              <div
                onClick={() => fileRef.current?.click()}
                className="p-5 rounded-xl border-2 border-dashed border-[var(--border-hairline)] bg-[var(--bg-subtle)] hover:border-[#0F52BA]/50 dark:hover:border-[#38BDF8]/50 text-center cursor-pointer transition-colors"
              >
                <UploadCloud className="w-6 h-6 text-[#0F52BA] dark:text-[#38BDF8] mx-auto mb-1.5" />
                {file ? (
                  <div>
                    <div className="text-xs font-bold text-[var(--text-primary)] truncate">
                      {file.name}
                    </div>
                    <div className="font-mono-tech text-[11px] text-[var(--text-muted)]">
                      {formatBytes(file.size)} · 点击可更换
                    </div>
                  </div>
                ) : (
                  <div>
                    <div className="text-xs font-semibold text-[var(--text-primary)]">
                      点击选择文件上传
                    </div>
                    <div className="font-mono-tech text-[10px] text-[var(--text-muted)] mt-0.5">
                      PDF · DOCX · PPTX · PNG · JPG
                    </div>
                  </div>
                )}
              </div>
            </div>

            {error && (
              <div className="text-xs text-red-600 dark:text-red-400 bg-red-500/10 border border-red-500/20 rounded-xl p-2.5">
                {error}
              </div>
            )}
            {message && (
              <div className="text-xs text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 border border-emerald-500/25 rounded-xl p-2.5 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{message}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 rounded-xl bg-[#0F52BA] hover:bg-[#0c4399] dark:bg-[#0284C7] dark:hover:bg-[#0369A1] text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-50"
            >
              {submitting ? '正在发布...' : '确认发布至全班'}
            </button>
          </form>

          {/* 右侧已发布清单 */}
          <div className="lg:col-span-7 p-5 rounded-2xl aero-panel space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-[var(--text-primary)]">已发布列表</h2>
              <span className="font-mono-tech text-xs text-[var(--text-muted)]">
                共 {materials.length} 项
              </span>
            </div>

            {materials.length === 0 ? (
              <div className="py-16 text-center text-xs text-[var(--text-muted)]">
                尚未发布任何作业或课件，在左侧上传后即可面向全班推送。
              </div>
            ) : (
              <div className="space-y-3">
                {materials.map((m) => {
                  const isHw = m.kind === 'assignment';
                  return (
                    <div
                      key={m.id}
                      className="p-4 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-3"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <span
                            className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                              isHw
                                ? 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/25'
                                : 'bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-500/25'
                            }`}
                          >
                            {isHw ? '课后作业' : '电子课件'}
                          </span>
                          <span className="font-mono-tech text-[11px] text-[var(--text-muted)]">
                            {m.created_at}
                          </span>
                        </div>
                        <div className="text-sm font-bold text-[var(--text-primary)] truncate">
                          {m.title}
                        </div>
                        <div className="text-xs font-mono-tech text-[var(--text-muted)] truncate">
                          {m.filename} {m.size ? `(${formatBytes(m.size)})` : ''}
                        </div>
                        {m.note && (
                          <div className="text-xs text-[var(--text-secondary)] mt-1">
                            备注：{m.note}
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <a
                          href={`/api/materials/${m.id}/download`}
                          className="px-3 py-1.5 rounded-lg text-xs font-medium bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-primary)] hover:border-[#0F52BA]/40 flex items-center gap-1"
                        >
                          <Download className="w-3.5 h-3.5" /> 下载
                        </a>
                        <button
                          type="button"
                          onClick={() => handleDelete(m.id)}
                          className="p-1.5 rounded-lg border border-[var(--border-hairline)] text-[var(--text-muted)] hover:text-red-600 dark:hover:text-red-400 hover:border-red-500/30 cursor-pointer"
                          title="删除"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
