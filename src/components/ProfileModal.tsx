'use client';

import React, { useEffect, useState } from 'react';
import { Check, Save, User, X } from 'lucide-react';
import { api } from '@/lib/api';
import type { AuthUser } from '@/lib/types';

interface ProfileModalProps {
  open: boolean;
  user: AuthUser;
  onClose: () => void;
  onUpdated: (updated: AuthUser) => void;
}

export const ProfileModal: React.FC<ProfileModalProps> = ({ open, user, onClose, onUpdated }) => {
  const [provinces, setProvinces] = useState<string[]>([]);
  const [province, setProvince] = useState(user.province || '');
  const [gender, setGender] = useState(user.gender || '');
  const [className, setClassName] = useState(user.class_name || '');
  const [studentNo, setStudentNo] = useState(user.student_no || '');
  const [major, setMajor] = useState(user.major || '材料/机械相关专业');
  const [grade, setGrade] = useState(user.grade || '本科');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!open) return;
    setProvince(user.province || '');
    setGender(user.gender || '');
    setClassName(user.class_name || '');
    setStudentNo(user.student_no || '');
    setMajor(user.major || '材料/机械相关专业');
    setGrade(user.grade || '本科');
    setSaved(false);
    if (provinces.length === 0) {
      api.getProvinces().then((r) => setProvinces(r.provinces || [])).catch(() => {});
    }
  }, [open, user]);

  if (!open) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api.updateProfile(user.id, {
        province,
        gender,
        class_name: className.trim(),
        student_no: studentNo.trim(),
        major: major.trim(),
        grade: grade.trim(),
      });
      onUpdated({ ...user, ...res.student });
      setSaved(true);
      setTimeout(() => {
        setSaved(false);
        onClose();
      }, 650);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 backdrop-blur-xs p-4">
      <div className="w-full max-w-md rounded-2xl aero-panel shadow-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[var(--border-hairline)] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#0F52BA]/10 dark:bg-[#38BDF8]/15 text-[#0F52BA] dark:text-[#38BDF8] flex items-center justify-center">
              <User className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[var(--text-primary)]">个人学籍档案</h3>
              <p className="text-xs text-[var(--text-muted)]">{user.name} · 完善后将同步至教师端统计</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-6 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                籍贯省份
              </label>
              <select
                value={province}
                onChange={(e) => setProvince(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[#0F52BA] dark:focus:border-[#38BDF8]"
              >
                <option value="">（未填写）</option>
                {provinces.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                性别
              </label>
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[#0F52BA] dark:focus:border-[#38BDF8]"
              >
                <option value="">（保密）</option>
                <option value="男">男</option>
                <option value="女">女</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                行政班级
              </label>
              <input
                type="text"
                value={className}
                onChange={(e) => setClassName(e.target.value)}
                placeholder="例如：无损2201"
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[#0F52BA] dark:focus:border-[#38BDF8]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                学号
              </label>
              <input
                type="text"
                value={studentNo}
                onChange={(e) => setStudentNo(e.target.value)}
                placeholder="例如：22040101"
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[#0F52BA] dark:focus:border-[#38BDF8]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                专业方向
              </label>
              <input
                type="text"
                value={major}
                onChange={(e) => setMajor(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[#0F52BA] dark:focus:border-[#38BDF8]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                年级层次
              </label>
              <input
                type="text"
                value={grade}
                onChange={(e) => setGrade(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[#0F52BA] dark:focus:border-[#38BDF8]"
              />
            </div>
          </div>

          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-sm text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
            >
              取消
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-xl bg-[#0F52BA] hover:bg-[#0c4399] dark:bg-[#0284C7] dark:hover:bg-[#0369A1] text-white text-sm font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              {saved ? <Check className="w-4 h-4" /> : <Save className="w-4 h-4" />}
              {saved ? '已保存' : saving ? '保存中...' : '保存档案'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
