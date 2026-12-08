'use client';

import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Mic,
  MicOff,
  PanelRightClose,
  PanelRightOpen,
  Paperclip,
  Radar,
  Send,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { api, formatBytes } from '@/lib/api';
import type { AuthUser, ChatMessage, PdfItem, StudentDashboardData } from '@/lib/types';
import { BrandMark } from '../BrandMark';
import { MarkdownView } from '../MarkdownView';

interface ChatWorkspaceProps {
  user: AuthUser;
  dashboard: StudentDashboardData | null;
  pendingPrompt: string | null;
  onConsumePendingPrompt: () => void;
  onRefreshDashboard: () => void;
  onGoToAssignments: () => void;
}

const INTENT_LABELS: Record<string, { label: string; color: string }> = {
  knowledge: { label: '知识讲解', color: 'bg-sky-500/12 text-sky-700 dark:text-sky-300 border-sky-500/25' },
  homework: { label: '作业答疑', color: 'bg-indigo-500/12 text-indigo-700 dark:text-indigo-300 border-indigo-500/25' },
  plan: { label: '学习规划', color: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/25' },
  habit: { label: '习惯统计', color: 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/25' },
  search: { label: '资料搜索', color: 'bg-violet-500/12 text-violet-700 dark:text-violet-300 border-violet-500/25' },
  assignment: { label: '作业批改', color: 'bg-rose-500/12 text-rose-700 dark:text-rose-300 border-rose-500/25' },
  pdf: { label: '文档导出', color: 'bg-teal-500/12 text-teal-700 dark:text-teal-300 border-teal-500/25' },
  chat: { label: '智能对话', color: 'bg-slate-500/12 text-slate-600 dark:text-slate-300 border-slate-500/25' },
};

const STARTER_PROMPTS = [
  {
    tag: 'UT 超声',
    accent: 'from-sky-500/15 to-blue-500/5 border-sky-500/25',
    title: '超声检测 A/B/C 扫描区别',
    prompt: '请给我讲一下超声检测中 A扫描、B扫描、C扫描的原理和应用场景区别',
  },
  {
    tag: 'MT vs PT',
    accent: 'from-indigo-500/15 to-sky-500/5 border-indigo-500/25',
    title: '磁粉检测与渗透检测对比',
    prompt: '磁粉检测（MT）和渗透检测（PT）在适用材料和缺陷检出能力上有什么区别？',
  },
  {
    tag: '学习规划',
    accent: 'from-emerald-500/15 to-teal-500/5 border-emerald-500/25',
    title: '定制个性化复习计划',
    prompt: '请结合我的薄弱知识点和学情，为我制定一份未来两周的《无损检测概论》复习计划',
  },
  {
    tag: '习题演练',
    accent: 'from-amber-500/15 to-orange-500/5 border-amber-500/25',
    title: '搜索射线检测计算题',
    prompt: '帮我搜索一些射线检测（RT）相关的典型练习题和解析',
  },
];

const QUICK_COMMANDS = [
  { label: '查看计划', cmd: '/plan' },
  { label: '学习打卡', cmd: '/checkin' },
  { label: '学习统计', cmd: '/stats' },
  { label: '导出 PDF', cmd: '/pdf' },
];

const THINKING_STAGES = [
  '意图识别与上下文感知',
  '检索本地无损检测知识库',
  '组织结构化专业讲解',
  '同步学情档案与 PDF 归档',
];

/** 实时 5 柱声波律动动画 */
const AudioWaveBars: React.FC<{ colorClass?: string }> = ({ colorClass = 'bg-[#0F52BA] dark:bg-[#38BDF8]' }) => (
  <span className="inline-flex items-end gap-[2.5px] h-3.5 px-0.5" aria-hidden="true">
    {[0, 0.16, 0.32, 0.12, 0.26].map((delay, i) => (
      <span
        key={i}
        style={{ animationDelay: `${delay}s` }}
        className={`w-[2.5px] h-full rounded-full animate-eq-bar ${colorClass}`}
      />
    ))}
  </span>
);

/** 流式打字机呈现新 AI 回复（历史消息直接全文展示） */
const TypewriterMarkdown: React.FC<{ content: string; animate: boolean; onDone?: () => void }> = ({
  content,
  animate,
  onDone,
}) => {
  const [len, setLen] = useState(animate ? 0 : content.length);

  useEffect(() => {
    if (!animate) {
      setLen(content.length);
      return;
    }
    setLen(0);
    const total = content.length;
    const step = Math.max(4, Math.ceil(total / 55));
    const timer = window.setInterval(() => {
      setLen((prev) => {
        const next = prev + step;
        if (next >= total) {
          window.clearInterval(timer);
          onDone?.();
          return total;
        }
        return next;
      });
    }, 18);
    return () => window.clearInterval(timer);
  }, [content, animate]);

  const typing = animate && len < content.length;
  return (
    <div>
      <MarkdownView content={content.slice(0, len)} />
      {typing && (
        <span className="inline-block w-1.5 h-4 align-middle ml-1 rounded-xs bg-[#0F52BA] dark:bg-[#38BDF8] animate-pulse" />
      )}
    </div>
  );
};

export const ChatWorkspace: React.FC<ChatWorkspaceProps> = ({
  user,
  dashboard,
  pendingPrompt,
  onConsumePendingPrompt,
  onRefreshDashboard,
  onGoToAssignments,
}) => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [freshMsgId, setFreshMsgId] = useState<string | null>(null);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [gradingInline, setGradingInline] = useState(false);
  const [thinkingStep, setThinkingStep] = useState(0);
  const [showInspector, setShowInspector] = useState(true);
  const [autoSpeak, setAutoSpeak] = useState(false);
  const [speakingIdx, setSpeakingIdx] = useState<number | null>(null);
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const [listening, setListening] = useState(false);
  const [voiceHint, setVoiceHint] = useState('');

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const recognitionRef = useRef<any>(null);

  useEffect(() => {
    setLoadingHistory(true);
    setFreshMsgId(null);
    api
      .getChatHistory(user.id)
      .then((res) => {
        const list = (res.messages || []).map((m, idx) => ({
          ...m,
          id: `hist-${idx}`,
        }));
        setMessages(list);
      })
      .catch(() => setMessages([]))
      .finally(() => setLoadingHistory(false));
  }, [user.id]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending, gradingInline]);

  // 思考阶段动态轮换
  useEffect(() => {
    if (!sending && !gradingInline) {
      setThinkingStep(0);
      return;
    }
    const timer = window.setInterval(() => {
      setThinkingStep((s) => (s + 1) % THINKING_STAGES.length);
    }, 1500);
    return () => window.clearInterval(timer);
  }, [sending, gradingInline]);

  useEffect(() => {
    if (pendingPrompt && !sending) {
      const q = pendingPrompt;
      onConsumePendingPrompt();
      handleSend(q);
    }
  }, [pendingPrompt]);

  useEffect(() => {
    return () => {
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {}
      }
    };
  }, []);

  const speakText = (text: string, idx: number) => {
    if (!('speechSynthesis' in window)) return;
    if (speakingIdx === idx) {
      window.speechSynthesis.cancel();
      setSpeakingIdx(null);
      return;
    }
    window.speechSynthesis.cancel();
    const cleaned = text
      .split('━━━')[0]
      .replace(/[#*`>_~|[\]()]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 320);
    if (!cleaned) return;
    const utter = new SpeechSynthesisUtterance(cleaned);
    utter.lang = 'zh-CN';
    utter.rate = 1.05;
    utter.onend = () => setSpeakingIdx(null);
    utter.onerror = () => setSpeakingIdx(null);
    setSpeakingIdx(idx);
    window.speechSynthesis.speak(utter);
  };

  const toggleVoiceInput = () => {
    setVoiceHint('');
    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      setVoiceHint('当前浏览器不支持原生语音识别，建议使用 Chrome / Edge 浏览器');
      return;
    }
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }
    try {
      const rec = new SpeechRec();
      rec.lang = 'zh-CN';
      rec.interimResults = true;
      rec.continuous = false;
      rec.onstart = () => setListening(true);
      rec.onresult = (event: any) => {
        let transcript = '';
        for (let i = 0; i < event.results.length; i++) {
          transcript += event.results[i][0].transcript;
        }
        setInput(transcript);
      };
      rec.onerror = (e: any) => {
        setListening(false);
        setVoiceHint(`语音识别中断 (${e.error || '请检查麦克风权限'})`);
      };
      rec.onend = () => setListening(false);
      recognitionRef.current = rec;
      rec.start();
    } catch {
      setListening(false);
      setVoiceHint('无法启动麦克风，请检查浏览器权限');
    }
  };

  const handleSend = async (overrideText?: string) => {
    const text = (overrideText ?? input).trim();
    if (!text || sending || gradingInline) return;

    if (!overrideText) setInput('');
    setVoiceHint('');
    const nowTime = new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: text,
      timestamp: nowTime,
    };
    setMessages((prev) => [...prev, userMsg]);
    setSending(true);

    try {
      const res = await api.sendChat(user.id, text);
      const aiId = `a-${Date.now()}`;
      const aiMsg: ChatMessage = {
        id: aiId,
        role: 'assistant',
        content: res.reply,
        intent: res.intent,
        pdf: res.pdf,
        timestamp: res.timestamp,
      };
      setFreshMsgId(aiId);
      setMessages((prev) => {
        const next = [...prev, aiMsg];
        if (autoSpeak) speakText(res.reply, next.length - 1);
        return next;
      });
      onRefreshDashboard();
    } catch (err: any) {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'assistant',
          content: `请求出现异常：${err?.message || '请稍后重试'}`,
          intent: 'chat',
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const handleInlineFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setMessages((prev) => [
      ...prev,
      {
        id: `uf-${Date.now()}`,
        role: 'user',
        content: `📎 上传作业批改：**${file.name}**（${formatBytes(file.size)}）`,
        intent: 'assignment',
      },
    ]);
    setGradingInline(true);
    try {
      const res = await api.gradeAssignment(user.id, file);
      const aiId = `af-${Date.now()}`;
      setFreshMsgId(aiId);
      setMessages((prev) => [
        ...prev,
        {
          id: aiId,
          role: 'assistant',
          content: res.reply,
          intent: 'assignment',
          pdf: res.pdf,
        },
      ]);
      onRefreshDashboard();
    } catch (err: any) {
      setMessages((prev) => [
        ...prev,
        {
          id: `ef-${Date.now()}`,
          role: 'assistant',
          content: `作业解析或批改失败：${err?.message || '请确认文件格式'}`,
          intent: 'assignment',
        },
      ]);
    } finally {
      setGradingInline(false);
    }
  };

  const handleClear = async () => {
    await api.clearChatHistory(user.id).catch(() => {});
    setMessages([]);
    setFreshMsgId(null);
  };

  const handleCopy = (text: string, idx: number) => {
    navigator.clipboard.writeText(text).catch(() => {});
    setCopiedIdx(idx);
    setTimeout(() => setCopiedIdx(null), 1400);
  };

  const overview = dashboard?.overview;
  const recentPdfs: PdfItem[] = (dashboard?.pdfs || []).slice(0, 5);

  return (
    <div className="h-full flex overflow-hidden">
      {/* 中央主对话区 */}
      <div className="flex-1 flex flex-col min-w-0 h-full">
        {/* 顶栏 */}
        <header className="px-6 py-3.5 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] backdrop-blur-md flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#0F52BA]/15 to-sky-400/15 border border-[#0F52BA]/25 dark:border-[#38BDF8]/30 flex items-center justify-center shrink-0">
              <Radar className="w-4 h-4 text-[#0F52BA] dark:text-[#38BDF8] animate-spin" style={{ animationDuration: '8s' }} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-sm font-bold text-[var(--text-primary)] truncate">
                  AI 探伤学伴对话引擎
                </h1>
                <span className="hidden sm:inline-flex items-center gap-1 font-mono-tech text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-scan" />
                  9-INTENT ROUTER
                </span>
              </div>
              <p className="text-xs text-[var(--text-muted)] truncate">
                融合本地无损检测知识库与在线检索 · 回答自动归档 PDF 讲义
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                if (autoSpeak && 'speechSynthesis' in window) window.speechSynthesis.cancel();
                setAutoSpeak((v) => !v);
              }}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 border transition-colors cursor-pointer ${
                autoSpeak
                  ? 'bg-[#0F52BA]/12 text-[#0F52BA] dark:bg-[#38BDF8]/15 dark:text-[#38BDF8] border-[#0F52BA]/35 dark:border-[#38BDF8]/35'
                  : 'border-[var(--border-hairline)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
              }`}
              title="开启后将使用浏览器语音自动朗读 AI 回复摘要"
            >
              {autoSpeak ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">{autoSpeak ? '语音播报开' : '静音模式'}</span>
            </button>

            <button
              type="button"
              onClick={handleClear}
              disabled={messages.length === 0 || sending}
              className="px-2.5 py-1.5 rounded-lg text-xs text-[var(--text-secondary)] hover:text-red-600 dark:hover:text-red-400 hover:bg-red-500/8 border border-[var(--border-hairline)] flex items-center gap-1.5 disabled:opacity-40 cursor-pointer transition-colors"
              title="清空当前对话记录"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">清空</span>
            </button>

            <button
              type="button"
              onClick={() => setShowInspector((v) => !v)}
              className="hidden xl:flex p-1.5 rounded-lg border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
              title={showInspector ? '收起学情侧栏' : '展开学情侧栏'}
            >
              {showInspector ? (
                <PanelRightClose className="w-4 h-4" />
              ) : (
                <PanelRightOpen className="w-4 h-4" />
              )}
            </button>
          </div>
        </header>

        {/* 消息流主体 */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-6">
          <div className="max-w-3xl mx-auto space-y-5">
            {loadingHistory ? (
              <div className="py-20 text-center text-sm text-[var(--text-muted)] flex flex-col items-center gap-3">
                <AudioWaveBars />
                <span>正在同步历史对话上下文...</span>
              </div>
            ) : messages.length === 0 ? (
              <div className="py-6 sm:py-10">
                <motion.div
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.4 }}
                  className="text-center mb-8"
                >
                  <div className="relative inline-flex mb-5">
                    <span className="absolute -inset-2.5 rounded-2xl bg-[#0F52BA]/20 dark:bg-[#38BDF8]/20 animate-radar-ping" />
                    <span
                      className="absolute -inset-5 rounded-3xl border border-[#0F52BA]/20 dark:border-[#38BDF8]/20 animate-radar-ping"
                      style={{ animationDelay: '0.8s' }}
                    />
                    <BrandMark size={56} className="relative z-10 shadow-lg shadow-[#0F52BA]/25" />
                  </div>
                  <h2 className="text-xl font-bold text-[var(--text-primary)] mb-2">
                    你好，{user.name}！今天想攻克哪个无损检测知识点？
                  </h2>
                  <p className="text-sm text-[var(--text-secondary)] max-w-lg mx-auto">
                    可直接提问概念原理、解答课后计算题、制定复习计划，或点击底部曲别针直接上传作业批改。
                  </p>
                </motion.div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {STARTER_PROMPTS.map((item, idx) => (
                    <motion.button
                      key={item.title}
                      initial={{ opacity: 0, y: 14 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.1 + idx * 0.06, duration: 0.35 }}
                      whileHover={{ y: -3 }}
                      whileTap={{ scale: 0.985 }}
                      type="button"
                      onClick={() => handleSend(item.prompt)}
                      className={`text-left p-4 rounded-2xl aero-panel aero-card-interactive bg-gradient-to-br ${item.accent} group cursor-pointer`}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <span className="font-mono-tech text-[11px] font-bold px-2.5 py-0.5 rounded-md bg-[var(--bg-surface-solid)] text-[#0F52BA] dark:text-[#38BDF8] border border-[var(--border-hairline)]">
                          {item.tag}
                        </span>
                        <Sparkles className="w-4 h-4 text-[var(--text-muted)] group-hover:text-[#0F52BA] dark:group-hover:text-[#38BDF8] transition-colors" />
                      </div>
                      <div className="text-sm font-bold text-[var(--text-primary)] mb-1">
                        {item.title}
                      </div>
                      <p className="text-xs text-[var(--text-secondary)] line-clamp-2 leading-relaxed">
                        {item.prompt}
                      </p>
                    </motion.button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((msg, idx) => {
                const isUser = msg.role === 'user';
                const intentMeta = msg.intent ? INTENT_LABELS[msg.intent] : null;
                const isFresh = !isUser && msg.id === freshMsgId;
                return (
                  <motion.div
                    key={msg.id || idx}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                    className={`flex gap-3 ${isUser ? 'justify-end' : 'justify-start'}`}
                  >
                    {!isUser && (
                      <div className="shrink-0 mt-0.5">
                        <BrandMark size={30} />
                      </div>
                    )}

                    <div
                      className={`min-w-0 max-w-[86%] sm:max-w-[82%] ${
                        isUser ? 'items-end' : 'items-start'
                      } flex flex-col`}
                    >
                      {!isUser && (
                        <div className="flex items-center gap-2 mb-1.5">
                          <span className="text-xs font-semibold text-[var(--text-primary)]">
                            无损探伤 AI 智能体
                          </span>
                          {intentMeta && (
                            <span
                              className={`text-[11px] px-2 py-0.5 rounded-full border font-medium ${intentMeta.color}`}
                            >
                              {intentMeta.label}
                            </span>
                          )}
                          {msg.timestamp && (
                            <span className="font-mono-tech text-[10px] text-[var(--text-muted)]">
                              {msg.timestamp}
                            </span>
                          )}
                        </div>
                      )}

                      <div
                        className={`w-full min-w-0 overflow-hidden rounded-2xl px-4 py-3 ${
                          isUser
                            ? 'bg-gradient-to-br from-[#0F52BA] to-[#0284C7] text-white shadow-md shadow-[#0F52BA]/20'
                            : 'aero-panel text-[var(--text-primary)]'
                        }`}
                      >
                        {isUser ? (
                          <div className="text-sm leading-relaxed whitespace-pre-wrap break-words">
                            {msg.content}
                          </div>
                        ) : (
                          <TypewriterMarkdown
                            content={msg.content}
                            animate={isFresh}
                            onDone={() => {
                              if (freshMsgId === msg.id) setFreshMsgId(null);
                            }}
                          />
                        )}

                        {/* 自动生成的 PDF 附件卡片 */}
                        {!isUser && msg.pdf && (
                          <div className="mt-3 pt-3 border-t border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <div className="w-8 h-8 rounded-lg bg-red-500/12 text-red-600 dark:text-red-400 flex items-center justify-center shrink-0">
                                <FileText className="w-4 h-4" />
                              </div>
                              <div className="min-w-0">
                                <div className="text-xs font-semibold text-[var(--text-primary)] truncate">
                                  {msg.pdf.filename}
                                </div>
                                <div className="text-[11px] font-mono-tech text-[var(--text-muted)]">
                                  自动归档讲义/报告 · {formatBytes(msg.pdf.size)}
                                </div>
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <a
                                href={msg.pdf.url}
                                target="_blank"
                                rel="noreferrer"
                                className="px-2.5 py-1 rounded-lg text-xs font-medium bg-[var(--bg-subtle)] hover:bg-[#0F52BA]/10 text-[var(--text-secondary)] hover:text-[#0F52BA] dark:hover:text-[#38BDF8] border border-[var(--border-hairline)] flex items-center gap-1"
                              >
                                <ExternalLink className="w-3 h-3" /> 预览
                              </a>
                              <a
                                href={msg.pdf.download_url}
                                className="px-2.5 py-1 rounded-lg text-xs font-medium bg-gradient-to-r from-[#0F52BA] to-[#0284C7] text-white hover:brightness-110 flex items-center gap-1"
                              >
                                <Download className="w-3 h-3" /> 下载 PDF
                              </a>
                            </div>
                          </div>
                        )}
                      </div>

                      {!isUser && (
                        <div className="flex items-center gap-3 mt-1.5 pl-1">
                          <button
                            type="button"
                            onClick={() => handleCopy(msg.content, idx)}
                            className="text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)] flex items-center gap-1 cursor-pointer"
                          >
                            {copiedIdx === idx ? (
                              <>
                                <Check className="w-3 h-3 text-emerald-500" /> 已复制
                              </>
                            ) : (
                              <>
                                <Copy className="w-3 h-3" /> 复制
                              </>
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => speakText(msg.content, idx)}
                            className="text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)] flex items-center gap-1 cursor-pointer"
                          >
                            {speakingIdx === idx ? (
                              <>
                                <AudioWaveBars />
                                <span className="text-[#0F52BA] dark:text-[#38BDF8] font-medium">
                                  朗读中 · 停止
                                </span>
                              </>
                            ) : (
                              <>
                                <Volume2 className="w-3 h-3" /> 朗读
                              </>
                            )}
                          </button>
                        </div>
                      )}
                    </div>
                  </motion.div>
                );
              })
            )}

            {/* 动态声波扫描思考指示器 */}
            {(sending || gradingInline) && (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex gap-3 items-start"
              >
                <div className="relative">
                  <span className="absolute -inset-1 rounded-xl bg-sky-500/25 animate-radar-ping" />
                  <BrandMark size={30} className="relative z-10" />
                </div>
                <div className="aero-panel rounded-2xl px-4 py-3.5 space-y-2 max-w-md w-full overflow-hidden relative">
                  <div className="absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-[#0F52BA]/8 dark:via-[#38BDF8]/12 to-transparent animate-laser-sweep pointer-events-none" />
                  <div className="flex items-center gap-2.5 text-xs font-semibold text-[#0F52BA] dark:text-[#38BDF8]">
                    <AudioWaveBars />
                    <span>
                      {gradingInline
                        ? '正在扫描解析作业内容、逐题批改并生成诊断报告 PDF...'
                        : `AI 探伤引擎运行中 · ${THINKING_STAGES[thinkingStep]}`}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {THINKING_STAGES.map((st, idx) => (
                      <div
                        key={st}
                        className={`h-1 flex-1 rounded-full transition-all duration-300 ${
                          idx <= thinkingStep
                            ? 'bg-gradient-to-r from-[#0F52BA] to-[#38BDF8]'
                            : 'bg-[var(--border-hairline)]'
                        }`}
                      />
                    ))}
                  </div>
                </div>
              </motion.div>
            )}
            <div ref={bottomRef} />
          </div>
        </div>

        {/* 底部统一精密输入控制台 */}
        <div className="px-4 sm:px-6 pb-4 pt-2.5 border-t border-[var(--border-hairline)] bg-[var(--bg-surface)] backdrop-blur-md shrink-0">
          <div className="max-w-3xl mx-auto">
            {/* 快捷指令胶囊 */}
            <div className="flex items-center justify-between gap-2 mb-2 flex-wrap">
              <div className="flex items-center gap-1.5 flex-wrap">
                {QUICK_COMMANDS.map((q) => (
                  <motion.button
                    whileHover={{ y: -1 }}
                    whileTap={{ scale: 0.96 }}
                    key={q.cmd}
                    type="button"
                    disabled={sending || gradingInline}
                    onClick={() => handleSend(q.cmd)}
                    className="px-2.5 py-1 rounded-lg text-xs font-medium bg-[var(--bg-subtle)] hover:bg-[#0F52BA]/10 dark:hover:bg-[#38BDF8]/15 text-[var(--text-secondary)] hover:text-[#0F52BA] dark:hover:text-[#38BDF8] border border-[var(--border-hairline)] transition-colors cursor-pointer disabled:opacity-40"
                  >
                    <span className="font-mono-tech text-[10px] opacity-65 mr-1">{q.cmd}</span>
                    {q.label}
                  </motion.button>
                ))}
              </div>
              {listening && (
                <span className="text-xs text-red-500 font-semibold flex items-center gap-1.5">
                  <AudioWaveBars colorClass="bg-red-500" /> 正在聆听中文语音...
                </span>
              )}
              {voiceHint && !listening && (
                <span className="text-[11px] text-amber-600 dark:text-amber-400">{voiceHint}</span>
              )}
            </div>

            {/* 输入框主体 */}
            <div className="rounded-2xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] focus-within:border-[#0F52BA] dark:focus-within:border-[#38BDF8] focus-within:ring-2 focus-within:ring-[#0F52BA]/15 dark:focus-within:ring-[#38BDF8]/15 transition-all p-2 flex items-end gap-2 shadow-xs">
              <input
                ref={fileInputRef}
                type="file"
                accept=".docx,.pptx,.pdf,.png,.jpg,.jpeg,.webp,.bmp,.txt,.md"
                onChange={handleInlineFileUpload}
                className="hidden"
              />

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={sending || gradingInline}
                className="p-2.5 rounded-xl text-[var(--text-secondary)] hover:text-[#0F52BA] dark:hover:text-[#38BDF8] hover:bg-[var(--bg-surface-solid)] transition-colors cursor-pointer disabled:opacity-40 shrink-0"
                title="直接上传作业文件进行 AI 批改（支持 Word/PPT/PDF/图片）"
              >
                <Paperclip className="w-4 h-4" />
              </button>

              <textarea
                rows={1}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSend();
                  }
                }}
                placeholder="输入你的无损检测问题（Enter 发送，Shift+Enter 换行）..."
                className="flex-1 bg-transparent resize-none py-2 px-1 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none max-h-36"
              />

              <button
                type="button"
                onClick={toggleVoiceInput}
                disabled={sending || gradingInline}
                className={`p-2.5 rounded-xl transition-colors cursor-pointer shrink-0 ${
                  listening
                    ? 'bg-red-500 text-white shadow-md shadow-red-500/35'
                    : 'text-[var(--text-secondary)] hover:text-[#0F52BA] dark:hover:text-[#38BDF8] hover:bg-[var(--bg-surface-solid)]'
                }`}
                title={listening ? '点击停止语音识别' : '点击语音提问'}
              >
                {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              </button>

              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.96 }}
                type="button"
                onClick={() => handleSend()}
                disabled={!input.trim() || sending || gradingInline}
                className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#0F52BA] to-[#0284C7] hover:brightness-110 text-white text-sm font-semibold flex items-center gap-1.5 transition-all shadow-sm shadow-[#0F52BA]/25 disabled:opacity-40 cursor-pointer shrink-0"
              >
                <Send className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">发送</span>
              </motion.button>
            </div>
          </div>
        </div>
      </div>

      {/* 右侧精密学情上下文面板 */}
      {showInspector && (
        <aside className="hidden xl:flex w-76 shrink-0 border-l border-[var(--border-hairline)] bg-[var(--bg-surface)] backdrop-blur-md flex-col overflow-y-auto p-4 space-y-5">
          <div>
            <div className="font-mono-tech text-[10px] uppercase tracking-wider text-[var(--text-muted)] mb-2.5 flex items-center justify-between">
              <span>TELEMETRY · 学情速览</span>
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-scan" />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div className="p-3 rounded-xl bg-gradient-to-br from-[#0F52BA]/10 to-sky-400/5 border border-[#0F52BA]/20 dark:border-[#38BDF8]/20">
                <div className="text-[11px] text-[var(--text-muted)]">最新成绩</div>
                <div className="font-mono-tech text-lg font-bold text-[#0F52BA] dark:text-[#38BDF8] mt-0.5">
                  {overview?.latest_score != null ? `${Math.round(overview.latest_score)} 分` : '—'}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-gradient-to-br from-emerald-500/10 to-teal-400/5 border border-emerald-500/20">
                <div className="text-[11px] text-[var(--text-muted)]">连续打卡</div>
                <div className="font-mono-tech text-lg font-bold text-emerald-600 dark:text-emerald-400 mt-0.5">
                  {overview?.streak ?? 0} 天
                </div>
              </div>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="font-mono-tech text-[10px] uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1">
                <AlertTriangle className="w-3 h-3 text-amber-500" />
                WEAK POINTS · 薄弱点
              </span>
              <button
                type="button"
                onClick={onGoToAssignments}
                className="text-[11px] text-[#0F52BA] dark:text-[#38BDF8] hover:underline cursor-pointer"
              >
                去批改
              </button>
            </div>
            {overview?.weak_points?.length ? (
              <div className="flex flex-wrap gap-1.5 max-h-44 overflow-y-auto pr-1">
                {overview.weak_points.map((w) => (
                  <motion.button
                    whileHover={{ scale: 1.03 }}
                    whileTap={{ scale: 0.96 }}
                    key={w}
                    type="button"
                    onClick={() => handleSend(`请针对我的薄弱知识点「${w}」做重点讲解，并出两道巩固练习题`)}
                    className="text-left text-xs px-2.5 py-1 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/25 transition-colors cursor-pointer"
                    title="点击让 AI 重点讲解该薄弱知识点"
                  >
                    {w}
                  </motion.button>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[var(--text-muted)] bg-[var(--bg-subtle)] p-3 rounded-xl border border-[var(--border-hairline)]">
                暂无薄弱诊断。上传一份作业后 AI 会自动定位短板并同步至此。
              </p>
            )}
          </div>

          <div>
            <div className="font-mono-tech text-[10px] uppercase tracking-wider text-[var(--text-muted)] mb-2">
              RECENT PDF · 最近讲义与报告
            </div>
            {recentPdfs.length ? (
              <div className="space-y-2">
                {recentPdfs.map((p) => (
                  <a
                    key={p.filename}
                    href={p.download_url}
                    className="flex items-center gap-2.5 p-2.5 rounded-xl bg-[var(--bg-subtle)] hover:border-[#0F52BA]/40 dark:hover:border-[#38BDF8]/40 border border-[var(--border-hairline)] transition-all group hover:-translate-y-0.5"
                  >
                    <FileText className="w-4 h-4 text-red-500 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-medium text-[var(--text-primary)] truncate group-hover:text-[#0F52BA] dark:group-hover:text-[#38BDF8]">
                        {p.filename}
                      </div>
                      <div className="text-[10px] font-mono-tech text-[var(--text-muted)]">
                        {p.updated_at}
                      </div>
                    </div>
                    <Download className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                  </a>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[var(--text-muted)] bg-[var(--bg-subtle)] p-3 rounded-xl border border-[var(--border-hairline)]">
                对话中提问知识点或输入 <code>/pdf</code> 后，讲义会自动归档在这里。
              </p>
            )}
          </div>
        </aside>
      )}
    </div>
  );
};
