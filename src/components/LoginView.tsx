'use client';

import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Cpu,
  GraduationCap,
  LineChart,
  Moon,
  Radar,
  ShieldCheck,
  Sun,
  UserCheck,
  Users,
} from 'lucide-react';
import { api } from '@/lib/api';
import type { AuthUser } from '@/lib/types';
import { BrandMark } from './BrandMark';
import { NdtOscilloscope, type NdtMode } from './NdtOscilloscope';
import { WaveBannerBg } from './WaveBannerBg';

interface LoginViewProps {
  dark: boolean;
  defaultRole?: 'student' | 'teacher';
  onToggleTheme: () => void;
  onLogin: (user: AuthUser) => void;
  onBackHome?: () => void;
}

const NDT_METHODS: { code: NdtMode; name: string }[] = [
  { code: 'UT', name: '超声检测' },
  { code: 'RT', name: '射线检测' },
  { code: 'MT', name: '磁粉检测' },
  { code: 'PT', name: '渗透检测' },
  { code: 'ET', name: '涡流检测' },
];

export const LoginView: React.FC<LoginViewProps> = ({
  dark,
  defaultRole = 'student',
  onToggleTheme,
  onLogin,
  onBackHome,
}) => {
  const [role, setRole] = useState<'student' | 'teacher'>(defaultRole);
  const [name, setName] = useState('');

  useEffect(() => {
    setRole(defaultRole);
  }, [defaultRole]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [activeMode, setActiveMode] = useState<NdtMode>('UT');
  const [manualMode, setManualMode] = useState(false);
  const [quickStudents, setQuickStudents] = useState<
    { id: number; name: string; class_name: string; province: string }[]
  >([]);

  useEffect(() => {
    api
      .getQuickStudents()
      .then((res) => setQuickStudents(res.students || []))
      .catch(() => {});
  }, []);

  // 自动温和轮播 5 种检测示波模式，用户手动点击后锁定展示
  useEffect(() => {
    if (manualMode) return;
    const timer = window.setInterval(() => {
      setActiveMode((prev) => {
        const idx = NDT_METHODS.findIndex((m) => m.code === prev);
        return NDT_METHODS[(idx + 1) % NDT_METHODS.length].code;
      });
    }, 6500);
    return () => window.clearInterval(timer);
  }, [manualMode]);

  const handleSubmit = async (e?: React.FormEvent, overrideName?: string) => {
    e?.preventDefault();
    setError('');
    const targetName = (overrideName ?? name).trim();
    if (role === 'student' && !targetName) {
      setError('请输入你的姓名，系统将自动加载或创建个人学习档案');
      return;
    }
    setLoading(true);
    try {
      const user = await api.login(role, targetName);
      onLogin(user);
    } catch (err: any) {
      setError(err?.message || '登录失败，请检查后端服务是否启动');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen aero-canvas-bg flex flex-col justify-between text-[var(--text-primary)] relative overflow-hidden">
      {/* 顶部精密导航条 */}
      <motion.header
        initial={{ opacity: 0, y: -12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        className="w-full max-w-6xl mx-auto px-6 py-5 flex items-center justify-between relative z-10"
      >
        <div className="flex items-center gap-3">
          <div className="relative">
            <span className="absolute inset-0 rounded-xl bg-sky-500/25 animate-radar-ping" />
            <BrandMark size={38} className="relative z-10" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-bold tracking-tight text-sm md:text-base">
                无损探伤 AI 智能体
              </span>
              <span className="font-mono-tech text-[11px] px-2 py-0.5 rounded-full bg-[#0F52BA]/12 text-[#0F52BA] dark:bg-[#38BDF8]/15 dark:text-[#38BDF8] border border-[#0F52BA]/25 dark:border-[#38BDF8]/25">
                SAU · NDT v2.0
              </span>
            </div>
            <p className="text-xs text-[var(--text-muted)]">
              沈阳航空航天大学 · 《无损检测概论》智慧教学与学伴平台
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {onBackHome && (
            <motion.button
              whileTap={{ scale: 0.95 }}
              type="button"
              onClick={onBackHome}
              className="px-3 py-1.5 rounded-xl aero-panel text-xs font-semibold text-[var(--text-secondary)] hover:text-[#0F52BA] dark:hover:text-[#38BDF8] flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              返回首页
            </motion.button>
          )}
          <div className="hidden sm:flex items-center gap-2 text-xs font-mono-tech text-[var(--text-secondary)] px-3 py-1.5 rounded-full aero-panel">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-scan" />
            TELEMETRY ONLINE
          </div>
          <motion.button
            whileTap={{ scale: 0.92 }}
            type="button"
            onClick={onToggleTheme}
            className="p-2 rounded-xl aero-panel text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[#0F52BA]/40 dark:hover:border-[#38BDF8]/40 transition-colors cursor-pointer"
            title={dark ? '切换至浅岩白主题' : '切换至深空灰主题'}
          >
            {dark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </motion.button>
        </div>
      </motion.header>

      {/* 主登录双栏精密容器 */}
      <main className="flex-1 flex items-center justify-center px-4 py-4 relative z-10">
        <motion.div
          initial={{ opacity: 0, y: 18, scale: 0.985 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          className="w-full max-w-5xl rounded-2xl aero-panel shadow-2xl shadow-slate-900/10 dark:shadow-black/50 overflow-hidden grid grid-cols-1 lg:grid-cols-12"
        >
          {/* 左侧：航空精密工程实时示波展示面 */}
          <div className="lg:col-span-7 p-7 md:p-9 aero-hero-banner text-slate-100 relative overflow-hidden flex flex-col justify-between">
            <WaveBannerBg />

            <div className="relative z-10 space-y-5">
              <div>
                <div className="inline-flex items-center gap-2 font-mono-tech text-[11px] tracking-widest uppercase text-sky-300 bg-sky-400/12 border border-sky-400/25 px-3 py-1 rounded-full mb-4">
                  <Radar className="w-3.5 h-3.5 animate-spin" style={{ animationDuration: '6s' }} />
                  AEROSPACE NDT INTELLIGENT COPILOT
                </div>
                <h1 className="text-2xl md:text-[28px] font-bold tracking-tight text-white leading-snug mb-2">
                  面向航空工程与无损检测的
                  <br />
                  <span className="bg-gradient-to-r from-sky-300 via-cyan-200 to-amber-300 bg-clip-text text-transparent">
                    全链路智能教学驾驶舱
                  </span>
                </h1>
                <p className="text-xs sm:text-sm text-slate-300/85 leading-relaxed max-w-lg">
                  点击下方五大常规检测方法，实时切换物理检测波形；融合本地课程知识库、多模态作业诊断与实景缺陷闯关。
                </p>
              </div>

              {/* 五大检测方法交互切换按钮 */}
              <div className="flex flex-wrap gap-1.5">
                {NDT_METHODS.map((m) => {
                  const isActive = activeMode === m.code;
                  return (
                    <button
                      key={m.code}
                      type="button"
                      onClick={() => {
                        setActiveMode(m.code);
                        setManualMode(true);
                      }}
                      className={`relative flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs border transition-all cursor-pointer ${
                        isActive
                          ? 'bg-sky-400/20 border-sky-300/60 text-white shadow-sm shadow-sky-500/20'
                          : 'bg-slate-900/60 border-slate-700/70 text-slate-300 hover:border-sky-400/40 hover:text-white'
                      }`}
                    >
                      <span
                        className={`font-mono-tech font-bold ${
                          isActive ? 'text-amber-300' : 'text-sky-400'
                        }`}
                      >
                        {m.code}
                      </span>
                      <span>{m.name}</span>
                    </button>
                  );
                })}
              </div>

              {/* 60fps 实时无损探伤示波器 */}
              <NdtOscilloscope mode={activeMode} height={138} />
            </div>

            {/* 核心能力矩阵 */}
            <div className="relative z-10 mt-6 grid grid-cols-2 gap-3">
              {[
                {
                  icon: <Cpu className="w-4 h-4" />,
                  color: 'text-sky-300',
                  title: '多模块意图调度',
                  desc: '口语领学 + 完整讲义 PDF 自动归档',
                },
                {
                  icon: <ShieldCheck className="w-4 h-4" />,
                  color: 'text-amber-300',
                  title: '作业批改与诊断',
                  desc: '解析文档与拍照，定位短板并调计划',
                },
                {
                  icon: <BookOpen className="w-4 h-4" />,
                  color: 'text-emerald-300',
                  title: '缺陷实景闯关',
                  desc: '26 张真实焊缝底片 + 8 步工艺排序',
                },
                {
                  icon: <LineChart className="w-4 h-4" />,
                  color: 'text-indigo-300',
                  title: '教师学情驾驶舱',
                  desc: '成绩分布、生源与高频短板实时监控',
                },
              ].map((card, i) => (
                <motion.div
                  key={card.title}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.15 + i * 0.06, duration: 0.38 }}
                  className="p-3 rounded-xl bg-slate-900/55 hover:bg-slate-900/75 border border-slate-700/65 hover:border-sky-400/35 transition-all"
                >
                  <div className={`flex items-center gap-1.5 ${card.color} text-xs font-semibold mb-1`}>
                    {card.icon} {card.title}
                  </div>
                  <p className="text-[11px] text-slate-300/80 leading-relaxed">{card.desc}</p>
                </motion.div>
              ))}
            </div>
          </div>

          {/* 右侧：身份选择与登录表单 */}
          <div className="lg:col-span-5 p-8 md:p-9 flex flex-col justify-center bg-[var(--bg-surface-solid)]">
            <div className="mb-6">
              <p className="font-mono-tech text-[11px] uppercase tracking-wider text-[#0F52BA] dark:text-[#38BDF8] font-semibold mb-1">
                IDENTITY ACCESS
              </p>
              <h2 className="text-xl font-bold text-[var(--text-primary)]">选择身份进入系统</h2>
            </div>

            {/* 带弹簧滑块的角色切换分段器 */}
            <div className="grid grid-cols-2 p-1 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] mb-6 relative">
              {(['student', 'teacher'] as const).map((r) => {
                const active = role === r;
                return (
                  <button
                    key={r}
                    type="button"
                    onClick={() => {
                      setRole(r);
                      setError('');
                    }}
                    className={`relative z-10 flex items-center justify-center gap-2 py-2.5 text-sm font-semibold rounded-lg transition-colors cursor-pointer ${
                      active
                        ? 'text-white'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="login-role-pill"
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        className="absolute inset-0 rounded-lg bg-gradient-to-r from-[#0F52BA] to-[#0284C7] shadow-sm -z-10"
                      />
                    )}
                    {r === 'student' ? (
                      <>
                        <GraduationCap className="w-4 h-4" /> 学生端
                      </>
                    ) : (
                      <>
                        <Users className="w-4 h-4" /> 教师端
                      </>
                    )}
                  </button>
                );
              })}
            </div>

            {role === 'student' ? (
              <motion.form
                key="student-form"
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.25 }}
                onSubmit={handleSubmit}
                className="space-y-4"
              >
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                    学生姓名
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="例如：张三、张伟（首次输入自动建档）"
                    autoFocus
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[#0F52BA] dark:focus:border-[#38BDF8] focus:ring-2 focus:ring-[#0F52BA]/15 dark:focus:ring-[#38BDF8]/15 transition-all"
                  />
                </div>

                {error && (
                  <div className="text-xs text-red-600 dark:text-red-400 bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2 animate-shake">
                    {error}
                  </div>
                )}

                <motion.button
                  whileHover={{ scale: 1.01 }}
                  whileTap={{ scale: 0.985 }}
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-[#0F52BA] to-[#0284C7] hover:brightness-110 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-all shadow-md shadow-[#0F52BA]/25 disabled:opacity-60 cursor-pointer"
                >
                  {loading ? '正在连接学习工作台...' : '进入学习工作台'}
                  <ArrowRight className="w-4 h-4" />
                </motion.button>

                {quickStudents.length > 0 && (
                  <div className="pt-4 border-t border-[var(--border-hairline)]">
                    <div className="flex items-center justify-between mb-2.5">
                      <span className="text-xs text-[var(--text-muted)] flex items-center gap-1.5">
                        <UserCheck className="w-3.5 h-3.5" />
                        快速登录已有学生档案
                      </span>
                      <span className="font-mono-tech text-[11px] text-[var(--text-muted)]">
                        {quickStudents.length} 人
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto pr-1">
                      {quickStudents.map((s) => (
                        <motion.button
                          whileHover={{ y: -1 }}
                          whileTap={{ scale: 0.96 }}
                          key={s.id}
                          type="button"
                          onClick={() => {
                            setName(s.name);
                            handleSubmit(undefined, s.name);
                          }}
                          className="px-2.5 py-1 rounded-lg text-xs bg-[var(--bg-subtle)] hover:bg-[#0F52BA]/12 dark:hover:bg-[#38BDF8]/15 text-[var(--text-secondary)] hover:text-[#0F52BA] dark:hover:text-[#38BDF8] border border-[var(--border-hairline)] hover:border-[#0F52BA]/35 transition-colors cursor-pointer"
                          title={s.class_name ? `${s.class_name}${s.province ? ' · ' + s.province : ''}` : s.name}
                        >
                          {s.name}
                          {s.class_name && (
                            <span className="ml-1 text-[10px] opacity-65">{s.class_name}</span>
                          )}
                        </motion.button>
                      ))}
                    </div>
                  </div>
                )}
              </motion.form>
            ) : (
              <motion.div
                key="teacher-form"
                initial={{ opacity: 0, x: 8 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.25 }}
                className="space-y-4"
              >
                <div className="p-4 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] space-y-2 text-xs text-[var(--text-secondary)] leading-relaxed">
                  <p className="font-semibold text-[var(--text-primary)]">教师管理驾驶舱权限说明</p>
                  <ul className="space-y-1.5 list-disc pl-4">
                    <li>实时查看全班成绩分级分布、生源地域分布与高频薄弱点</li>
                    <li>逐人审阅作业批改记录、学习打卡趋势与导出的 PDF 报告</li>
                    <li>统一发布课程作业与电子课件，全班学生工作台即时同步</li>
                  </ul>
                </div>

                {error && (
                  <div className="text-xs text-red-600 dark:text-red-400 bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2">
                    {error}
                  </div>
                )}

                <motion.button
                  whileHover={{ scale: 1.01 }}
                  whileTap={{ scale: 0.985 }}
                  type="button"
                  disabled={loading}
                  onClick={() => handleSubmit()}
                  className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-[#0F52BA] to-[#0284C7] hover:brightness-110 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-all shadow-md shadow-[#0F52BA]/25 disabled:opacity-60 cursor-pointer"
                >
                  {loading ? '正在进入教师驾驶舱...' : '进入教师管理驾驶舱'}
                  <ArrowRight className="w-4 h-4" />
                </motion.button>
              </motion.div>
            )}
          </div>
        </motion.div>
      </main>

      <footer className="text-center py-4 text-xs text-[var(--text-muted)] font-mono-tech relative z-10">
        SHENYANG AEROSPACE UNIVERSITY · NDT STUDY AGENT v2.0
      </footer>
    </div>
  );
};
