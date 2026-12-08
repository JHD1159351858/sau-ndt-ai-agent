'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  BarChart3,
  ClipboardCheck,
  FolderArchive,
  Gamepad2,
  Home,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  MessageSquareText,
  Moon,
  Settings2,
  Sun,
  Users,
  X,
} from 'lucide-react';
import { api } from '@/lib/api';
import type { AuthUser, StudentDashboardData, TeacherOverviewData } from '@/lib/types';
import { BrandMark } from './BrandMark';
import { LandingView } from './LandingView';
import { LoginView } from './LoginView';
import { ProfileModal } from './ProfileModal';
import { QuizCenter } from './quiz/QuizCenter';
import { AssignmentCenter } from './student/AssignmentCenter';
import { ChatWorkspace } from './student/ChatWorkspace';
import { ResourcesHub } from './student/ResourcesHub';
import { StudyDashboard } from './student/StudyDashboard';
import { MaterialPublisher } from './teacher/MaterialPublisher';
import { StudentRosterDetail } from './teacher/StudentRosterDetail';
import { TeacherOverview } from './teacher/TeacherOverview';

type StudentTab = 'chat' | 'dashboard' | 'assignments' | 'resources' | 'quiz';
type TeacherTab = 'overview' | 'students' | 'materials';

const STORAGE_USER_KEY = 'ndt_agent_user_v3';
const STORAGE_THEME_KEY = 'ndt_agent_theme_v3';

const PAGE_VARIANTS = {
  initial: { opacity: 0, y: 10 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -6 },
};

export const AppShell: React.FC = () => {
  const [mounted, setMounted] = useState(false);
  const [dark, setDark] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [screen, setScreen] = useState<'landing' | 'login' | 'workspace'>('landing');
  const [loginDefaultRole, setLoginDefaultRole] = useState<'student' | 'teacher'>('student');
  const [studentTab, setStudentTab] = useState<StudentTab>('chat');
  const [teacherTab, setTeacherTab] = useState<TeacherTab>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const [studentDashboard, setStudentDashboard] = useState<StudentDashboardData | null>(null);
  const [pendingPrompt, setPendingPrompt] = useState<string | null>(null);

  const [teacherOverview, setTeacherOverview] = useState<TeacherOverviewData | null>(null);
  const [teacherLoading, setTeacherLoading] = useState(false);
  const [selectedStudentId, setSelectedStudentId] = useState<number | null>(null);

  // 客户端水合后安全读取本地主题与登录缓存
  useEffect(() => {
    setMounted(true);
    try {
      const savedTheme = localStorage.getItem(STORAGE_THEME_KEY);
      if (savedTheme === 'dark') setDark(true);
      const rawUser = localStorage.getItem(STORAGE_USER_KEY);
      if (rawUser) setUser(JSON.parse(rawUser));
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (!mounted) return;
    document.documentElement.classList.toggle('dark', dark);
    localStorage.setItem(STORAGE_THEME_KEY, dark ? 'dark' : 'light');
  }, [dark, mounted]);

  const loadStudentDashboard = useCallback(async (sid: number) => {
    try {
      const data = await api.getStudentDashboard(sid);
      setStudentDashboard(data);
      setUser((prev) => (prev && prev.id === sid ? { ...prev, ...data.student } : prev));
    } catch {
      // ignore
    }
  }, []);

  const loadTeacherOverview = useCallback(async () => {
    setTeacherLoading(true);
    try {
      const data = await api.getTeacherOverview();
      setTeacherOverview(data);
    } finally {
      setTeacherLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!user || !mounted) return;
    localStorage.setItem(STORAGE_USER_KEY, JSON.stringify(user));
    if (user.role === 'student') {
      loadStudentDashboard(user.id);
    } else {
      loadTeacherOverview();
    }
  }, [user?.id, user?.role, mounted, loadStudentDashboard, loadTeacherOverview]);

  const handleLogin = (loggedIn: AuthUser) => {
    setUser(loggedIn);
    try {
      localStorage.setItem(STORAGE_USER_KEY, JSON.stringify(loggedIn));
    } catch {
      // ignore
    }
    setStudentTab('chat');
    setTeacherTab('overview');
    setScreen('workspace');
  };

  const handleLogout = () => {
    try {
      localStorage.removeItem(STORAGE_USER_KEY);
    } catch {
      // ignore
    }
    setUser(null);
    setStudentDashboard(null);
    setTeacherOverview(null);
    setPendingPrompt(null);
    setScreen('landing');
  };

  const handleAskAi = (prompt: string) => {
    setPendingPrompt(prompt);
    setStudentTab('chat');
  };

  if (screen === 'landing') {
    return (
      <LandingView
        dark={dark}
        savedUser={user}
        onToggleTheme={() => setDark((d) => !d)}
        onEnterLogin={(role) => {
          setLoginDefaultRole(role);
          setScreen('login');
        }}
        onResumeSession={() => {
          if (user) setScreen('workspace');
        }}
      />
    );
  }

  if (screen === 'login' || !user) {
    return (
      <LoginView
        dark={dark}
        defaultRole={loginDefaultRole}
        onToggleTheme={() => setDark((d) => !d)}
        onLogin={handleLogin}
        onBackHome={() => setScreen('landing')}
      />
    );
  }

  const isTeacher = user.role === 'teacher';
  const needsProfile = !isTeacher && !(user.province || '').trim();

  const studentNavItems: { id: StudentTab; label: string; icon: React.ReactNode; badge?: string }[] = [
    { id: 'chat', label: '智能对话', icon: <MessageSquareText className="w-4 h-4" /> },
    { id: 'dashboard', label: '学习工作台', icon: <LayoutDashboard className="w-4 h-4" /> },
    {
      id: 'assignments',
      label: '作业批改中心',
      icon: <ClipboardCheck className="w-4 h-4" />,
      badge: studentDashboard?.assignments?.length
        ? String(studentDashboard.assignments.length)
        : undefined,
    },
    { id: 'resources', label: '资料与知识库', icon: <FolderArchive className="w-4 h-4" /> },
    { id: 'quiz', label: '实景闯关答题', icon: <Gamepad2 className="w-4 h-4" /> },
  ];

  const teacherNavItems: { id: TeacherTab; label: string; icon: React.ReactNode; badge?: string }[] = [
    { id: 'overview', label: '班级数据驾驶舱', icon: <BarChart3 className="w-4 h-4" /> },
    {
      id: 'students',
      label: '学生学情档案',
      icon: <Users className="w-4 h-4" />,
      badge: teacherOverview?.students?.length ? String(teacherOverview.students.length) : undefined,
    },
    { id: 'materials', label: '发布作业与课件', icon: <Megaphone className="w-4 h-4" /> },
  ];

  const renderSidebar = (scope: 'desktop' | 'mobile') => (
    <div className="h-full flex flex-col bg-[var(--bg-surface)] backdrop-blur-xl border-r border-[var(--border-hairline)]">
      <div className="px-4 py-4 border-b border-[var(--border-hairline)] flex items-center justify-between">
        <button
          type="button"
          onClick={() => {
            setScreen('landing');
            setMobileNavOpen(false);
          }}
          className="flex items-center gap-2.5 min-w-0 text-left group cursor-pointer"
          title="返回展示首页"
        >
          <div className="relative shrink-0">
            <BrandMark size={34} />
            <span className="w-2 h-2 rounded-full bg-emerald-400 ring-2 ring-[var(--bg-surface-solid)] absolute -bottom-0.5 -right-0.5 animate-scan" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-bold tracking-tight text-[var(--text-primary)] group-hover:text-[#0F52BA] dark:group-hover:text-[#38BDF8] transition-colors truncate">
              无损探伤 AI
            </div>
            <div className="font-mono-tech text-[10px] text-[#0F52BA] dark:text-[#38BDF8] font-semibold uppercase truncate">
              {isTeacher ? 'TEACHER COCKPIT' : 'SAU · NDT COPILOT'}
            </div>
          </div>
        </button>
        {scope === 'mobile' && (
          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-subtle)]"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
        <div className="px-2.5 pt-1 pb-2 font-mono-tech text-[10px] uppercase tracking-wider text-[var(--text-muted)] flex items-center justify-between">
          <span>{isTeacher ? '教学管理视图' : '学习工作空间'}</span>
          <span className="text-[9px] text-emerald-600 dark:text-emerald-400">LIVE</span>
        </div>

        {isTeacher
          ? teacherNavItems.map((item) => {
              const active = teacherTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setTeacherTab(item.id);
                    setMobileNavOpen(false);
                  }}
                  className={`relative w-full px-3 py-2.5 rounded-xl text-xs font-semibold flex items-center justify-between cursor-pointer transition-colors ${
                    active
                      ? 'text-white'
                      : 'bg-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId={`teacher-nav-pill-${scope}`}
                      transition={{ type: 'spring', stiffness: 440, damping: 34 }}
                      className="absolute inset-0 rounded-xl bg-gradient-to-r from-[#0F52BA] to-[#0284C7] shadow-md shadow-[#0F52BA]/25"
                    />
                  )}
                  <span className="relative z-10 flex items-center gap-2.5">
                    {item.icon}
                    {item.label}
                  </span>
                  {item.badge && (
                    <span
                      className={`relative z-10 font-mono-tech text-[10px] px-1.5 py-0.5 rounded-md ${
                        active
                          ? 'bg-white/20 text-white'
                          : 'bg-[var(--bg-subtle)] text-[var(--text-muted)]'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })
          : studentNavItems.map((item) => {
              const active = studentTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setStudentTab(item.id);
                    setMobileNavOpen(false);
                  }}
                  className={`relative w-full px-3 py-2.5 rounded-xl text-xs font-semibold flex items-center justify-between cursor-pointer transition-colors ${
                    active
                      ? 'text-white'
                      : 'bg-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId={`student-nav-pill-${scope}`}
                      transition={{ type: 'spring', stiffness: 440, damping: 34 }}
                      className="absolute inset-0 rounded-xl bg-gradient-to-r from-[#0F52BA] to-[#0284C7] shadow-md shadow-[#0F52BA]/25"
                    />
                  )}
                  <span className="relative z-10 flex items-center gap-2.5">
                    {item.icon}
                    {item.label}
                  </span>
                  {item.badge && (
                    <span
                      className={`relative z-10 font-mono-tech text-[10px] px-1.5 py-0.5 rounded-md ${
                        active
                          ? 'bg-white/20 text-white'
                          : 'bg-[var(--bg-subtle)] text-[var(--text-muted)]'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
      </nav>

      <div className="p-3 border-t border-[var(--border-hairline)] space-y-2">
        <div className="p-2.5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#0F52BA] to-[#0284C7] text-white font-bold text-xs flex items-center justify-center shrink-0 shadow-xs">
              {user.name.slice(0, 1)}
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold text-[var(--text-primary)] truncate">
                {user.name}
              </div>
              <div className="text-[10px] text-[var(--text-muted)] truncate">
                {isTeacher
                  ? '任课教师 · 管理端'
                  : [user.class_name, user.province].filter(Boolean).join(' · ') || '本科 · 学生端'}
              </div>
            </div>
          </div>

          {!isTeacher && (
            <button
              type="button"
              onClick={() => setProfileOpen(true)}
              className="relative p-1.5 rounded-lg hover:bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[#0F52BA] dark:hover:text-[#38BDF8] cursor-pointer shrink-0 transition-colors"
              title="完善个人学籍档案"
            >
              <Settings2 className="w-4 h-4" />
              {needsProfile && (
                <span className="w-2 h-2 rounded-full bg-amber-500 absolute top-1 right-1 animate-ping" />
              )}
            </button>
          )}
        </div>

        <div className="grid grid-cols-3 gap-1.5">
          <motion.button
            whileTap={{ scale: 0.96 }}
            type="button"
            onClick={() => {
              setScreen('landing');
              setMobileNavOpen(false);
            }}
            className="py-1.5 px-2 rounded-xl bg-[var(--bg-subtle)] hover:border-[#0F52BA]/40 dark:hover:border-[#38BDF8]/40 border border-[var(--border-hairline)] text-xs font-medium text-[var(--text-secondary)] flex items-center justify-center gap-1 cursor-pointer transition-colors"
            title="返回首页"
          >
            <Home className="w-3.5 h-3.5" />
            首页
          </motion.button>
          <motion.button
            whileTap={{ scale: 0.96 }}
            type="button"
            onClick={() => setDark((d) => !d)}
            className="py-1.5 px-2 rounded-xl bg-[var(--bg-subtle)] hover:border-[#0F52BA]/40 dark:hover:border-[#38BDF8]/40 border border-[var(--border-hairline)] text-xs font-medium text-[var(--text-secondary)] flex items-center justify-center gap-1 cursor-pointer transition-colors"
          >
            {dark ? <Sun className="w-3.5 h-3.5 text-amber-400" /> : <Moon className="w-3.5 h-3.5 text-[#0F52BA]" />}
            {dark ? '浅色' : '深色'}
          </motion.button>
          <motion.button
            whileTap={{ scale: 0.96 }}
            type="button"
            onClick={handleLogout}
            className="py-1.5 px-2 rounded-xl bg-[var(--bg-subtle)] hover:text-red-600 dark:hover:text-red-400 hover:border-red-500/30 border border-[var(--border-hairline)] text-xs font-medium text-[var(--text-secondary)] flex items-center justify-center gap-1 cursor-pointer transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            退出
          </motion.button>
        </div>
      </div>
    </div>
  );

  const activeKey = isTeacher ? `t-${teacherTab}` : `s-${studentTab}`;

  return (
    <div className="h-screen w-screen overflow-hidden flex aero-canvas-bg text-[var(--text-primary)]">
      <aside className="hidden lg:block w-60 shrink-0 h-full">{renderSidebar('desktop')}</aside>

      <AnimatePresence>
        {mobileNavOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 lg:hidden flex"
          >
            <motion.div
              initial={{ x: -260 }}
              animate={{ x: 0 }}
              exit={{ x: -260 }}
              transition={{ type: 'spring', stiffness: 380, damping: 34 }}
              className="w-64 h-full"
            >
              {renderSidebar('mobile')}
            </motion.div>
            <div className="flex-1 bg-slate-950/50 backdrop-blur-xs" onClick={() => setMobileNavOpen(false)} />
          </motion.div>
        )}
      </AnimatePresence>

      <div className="flex-1 flex flex-col min-w-0 h-full">
        <div className="lg:hidden px-4 py-3 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] backdrop-blur-md flex items-center justify-between shrink-0">
          <button
            type="button"
            onClick={() => setMobileNavOpen(true)}
            className="p-1.5 rounded-lg aero-panel text-[var(--text-primary)]"
          >
            <Menu className="w-4 h-4" />
          </button>
          <span className="text-sm font-bold">无损探伤 AI 智能体</span>
          <button
            type="button"
            onClick={() => setDark((d) => !d)}
            className="p-1.5 rounded-lg aero-panel text-[var(--text-secondary)]"
          >
            {dark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-[#0F52BA]" />}
          </button>
        </div>

        <main className="flex-1 min-h-0 overflow-hidden relative">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeKey}
              variants={PAGE_VARIANTS}
              initial="initial"
              animate="animate"
              exit="exit"
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className="h-full w-full"
            >
              {isTeacher ? (
                <>
                  {teacherTab === 'overview' && (
                    <TeacherOverview
                      data={teacherOverview}
                      loading={teacherLoading}
                      dark={dark}
                      onRefresh={loadTeacherOverview}
                      onSelectStudent={(id) => {
                        setSelectedStudentId(id);
                        setTeacherTab('students');
                      }}
                    />
                  )}
                  {teacherTab === 'students' && (
                    <StudentRosterDetail
                      students={teacherOverview?.students || []}
                      selectedId={selectedStudentId}
                      onSelect={setSelectedStudentId}
                    />
                  )}
                  {teacherTab === 'materials' && <MaterialPublisher />}
                </>
              ) : (
                <>
                  {studentTab === 'chat' && (
                    <ChatWorkspace
                      user={user}
                      dashboard={studentDashboard}
                      pendingPrompt={pendingPrompt}
                      onConsumePendingPrompt={() => setPendingPrompt(null)}
                      onRefreshDashboard={() => loadStudentDashboard(user.id)}
                      onGoToAssignments={() => setStudentTab('assignments')}
                    />
                  )}
                  {studentTab === 'dashboard' && (
                    <StudyDashboard
                      user={user}
                      dashboard={studentDashboard}
                      dark={dark}
                      onRefresh={() => loadStudentDashboard(user.id)}
                      onAskAi={handleAskAi}
                    />
                  )}
                  {studentTab === 'assignments' && (
                    <AssignmentCenter
                      user={user}
                      dashboard={studentDashboard}
                      onRefresh={() => loadStudentDashboard(user.id)}
                      onAskAi={handleAskAi}
                    />
                  )}
                  {studentTab === 'resources' && (
                    <ResourcesHub
                      dashboard={studentDashboard}
                      onRefreshDashboard={() => loadStudentDashboard(user.id)}
                    />
                  )}
                  {studentTab === 'quiz' && <QuizCenter onAskAi={handleAskAi} />}
                </>
              )}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {!isTeacher && (
        <ProfileModal
          open={profileOpen}
          user={user}
          onClose={() => setProfileOpen(false)}
          onUpdated={(updated) => {
            setUser(updated);
            loadStudentDashboard(updated.id);
          }}
        />
      )}
    </div>
  );
};

export default AppShell;
