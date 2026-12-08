'use client';

import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  GripVertical,
  Layers,
  Magnet,
  Radiation,
  RotateCcw,
  ScanSearch,
  Shuffle,
  Sparkles,
  Trophy,
  Waves,
  X,
  XCircle,
  Zap,
  ZoomIn,
} from 'lucide-react';
import quizDataset from '@/data/quizData.json';
import { WaveBannerBg } from '../WaveBannerBg';

interface QuizCenterProps {
  onAskAi?: (prompt: string) => void;
}

interface Question {
  text: string;
  options: string[];
  correct: number;
  explanation: string;
}

interface QuizModule {
  id: string;
  name: string;
  questions: Question[];
}

interface SortStep {
  num: number;
  file: string;
  label: string;
}

interface MethodItem {
  id: string;
  code: string;
  name: string;
  en: string;
  summary: string;
  accent: string;
  modules: QuizModule[];
  sortingGame?: {
    title: string;
    description: string;
    imgBase: string;
    steps: SortStep[];
  };
}

interface DefectCategory {
  id: string;
  name: string;
  desc: string;
  color: string;
  files: string[];
}

const METHODS = quizDataset.methods as MethodItem[];
const DEFECT_GAME = quizDataset.defectGame as {
  title: string;
  subtitle: string;
  description: string;
  imgBase: string;
  categories: DefectCategory[];
};

const METHOD_ICONS: Record<string, React.ReactNode> = {
  mt: <Magnet className="w-5 h-5" />,
  rt: <Radiation className="w-5 h-5" />,
  ut: <Waves className="w-5 h-5" />,
  et: <Zap className="w-5 h-5" />,
};

const METHOD_ACCENTS: Record<string, string> = {
  blue: 'text-[#0F52BA] dark:text-[#38BDF8] bg-[#0F52BA]/10 dark:bg-[#38BDF8]/15 border-[#0F52BA]/25 dark:border-[#38BDF8]/25',
  rose: 'text-rose-600 dark:text-rose-400 bg-rose-500/10 border-rose-500/25',
  emerald: 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border-emerald-500/25',
  amber: 'text-amber-600 dark:text-amber-400 bg-amber-500/10 border-amber-500/25',
};

function shuffleArr<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// ============ 子组件 1：磁粉检测 8 步流程排序实训 ============
const MtSortingGame: React.FC<{
  game: NonNullable<MethodItem['sortingGame']>;
}> = ({ game }) => {
  const [pool, setPool] = useState<SortStep[]>(() => shuffleArr(game.steps));
  const [slots, setSlots] = useState<(SortStep | null)[]>(() => Array(game.steps.length).fill(null));
  const [selectedStep, setSelectedStep] = useState<SortStep | null>(null);
  const [checked, setChecked] = useState(false);
  const [attempts, setAttempts] = useState(0);

  const reset = () => {
    setPool(shuffleArr(game.steps));
    setSlots(Array(game.steps.length).fill(null));
    setSelectedStep(null);
    setChecked(false);
  };

  const placeIntoSlot = (step: SortStep, slotIndex: number) => {
    setChecked(false);
    setSlots((prevSlots) => {
      const next = [...prevSlots];
      const existing = next[slotIndex];
      // 如果 step 原来在别的槽位里，先清掉
      const oldIdx = next.findIndex((s) => s?.num === step.num);
      if (oldIdx >= 0) next[oldIdx] = null;
      next[slotIndex] = step;
      // 把被顶出来的放回 pool
      setPool((prevPool) => {
        const filtered = prevPool.filter((p) => p.num !== step.num);
        return existing && existing.num !== step.num ? [...filtered, existing] : filtered;
      });
      return next;
    });
    setSelectedStep(null);
  };

  const removeFromSlot = (slotIndex: number) => {
    const item = slots[slotIndex];
    if (!item) return;
    setChecked(false);
    setSlots((prev) => {
      const next = [...prev];
      next[slotIndex] = null;
      return next;
    });
    setPool((prev) => (prev.some((p) => p.num === item.num) ? prev : [...prev, item]));
  };

  const allPlaced = slots.every((s) => s !== null);
  const correctCount = slots.reduce((acc, s, i) => acc + (s && s.num === i + 1 ? 1 : 0), 0);
  const allCorrect = checked && correctCount === game.steps.length;

  return (
    <div className="space-y-5">
      <div className="p-5 rounded-2xl aero-panel space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-[var(--text-primary)]">{game.title}</h3>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              {game.description}（支持鼠标拖拽，或先点击图片再点击目标序号工位）
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="font-mono-tech text-xs px-2.5 py-1 rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-[var(--text-secondary)]">
              已放置 {slots.filter(Boolean).length}/{game.steps.length} · 校验 {attempts} 次
            </span>
            <button
              type="button"
              onClick={reset}
              className="px-3 py-1.5 rounded-xl bg-[var(--bg-subtle)] hover:border-[#0F52BA]/40 border border-[var(--border-hairline)] text-xs font-semibold text-[var(--text-secondary)] flex items-center gap-1 cursor-pointer"
            >
              <Shuffle className="w-3.5 h-3.5" /> 重新打乱
            </button>
          </div>
        </div>

        {/* 待排图片池 */}
        <div>
          <div className="font-mono-tech text-[10px] uppercase tracking-wider text-[var(--text-muted)] mb-2">
            SOURCE POOL · 待排序工艺环节 ({pool.length})
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3.5 rounded-xl bg-[var(--bg-subtle)] border border-dashed border-[var(--border-hairline)] min-h-[120px]">
            {pool.length === 0 ? (
              <div className="col-span-full flex items-center justify-center text-xs text-emerald-600 dark:text-emerald-400 font-medium py-6">
                全部 8 个工艺步骤已放入工位，点击下方「校验工艺顺序」检查结果！
              </div>
            ) : (
              pool.map((step) => {
                const isSelected = selectedStep?.num === step.num;
                return (
                  <div
                    key={step.num}
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData('text/plain', String(step.num));
                      setSelectedStep(step);
                    }}
                    onClick={() => setSelectedStep(isSelected ? null : step)}
                    className={`rounded-xl overflow-hidden border-2 bg-[var(--bg-surface)] cursor-grab active:cursor-grabbing transition-all ${
                      isSelected
                        ? 'border-[#0F52BA] dark:border-[#38BDF8] ring-2 ring-[#0F52BA]/25 -translate-y-0.5'
                        : 'border-[var(--border-hairline)] hover:border-[#0F52BA]/50'
                    }`}
                  >
                    <img
                      src={encodeURI(game.imgBase + step.file)}
                      alt="磁粉检测步骤"
                      className="w-full h-24 object-cover"
                    />
                    <div className="px-2 py-1.5 flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                      <span className="flex items-center gap-1">
                        <GripVertical className="w-3 h-3" /> 拖拽或点选
                      </span>
                      {isSelected && (
                        <span className="text-[#0F52BA] dark:text-[#38BDF8] font-semibold">已选</span>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* 1-8 号目标工位 */}
        <div>
          <div className="font-mono-tech text-[10px] uppercase tracking-wider text-[var(--text-muted)] mb-2">
            SEQUENCE SLOTS · 标准检测顺序（第 1 步 → 第 8 步）
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {slots.map((placed, idx) => {
              const isCorrect = checked && placed && placed.num === idx + 1;
              const isWrong = checked && placed && placed.num !== idx + 1;
              return (
                <div
                  key={idx}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    const num = Number(e.dataTransfer.getData('text/plain'));
                    const found = game.steps.find((s) => s.num === num);
                    if (found) placeIntoSlot(found, idx);
                  }}
                  onClick={() => {
                    if (selectedStep) {
                      placeIntoSlot(selectedStep, idx);
                    } else if (placed) {
                      removeFromSlot(idx);
                    }
                  }}
                  className={`rounded-xl border-2 min-h-[132px] p-2 flex flex-col justify-between transition-all cursor-pointer ${
                    isCorrect
                      ? 'border-emerald-500 bg-emerald-500/8'
                      : isWrong
                        ? 'border-red-500 bg-red-500/8'
                        : selectedStep
                          ? 'border-dashed border-[#0F52BA]/60 dark:border-[#38BDF8]/60 bg-[#0F52BA]/4'
                          : 'border-dashed border-[var(--border-hairline)] bg-[var(--bg-subtle)]'
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px] mb-1">
                    <span className="font-mono-tech font-bold px-1.5 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-primary)]">
                      STEP 0{idx + 1}
                    </span>
                    {isCorrect && <CheckCircle2 className="w-4 h-4 text-emerald-500" />}
                    {isWrong && <XCircle className="w-4 h-4 text-red-500" />}
                  </div>

                  {placed ? (
                    <div className="space-y-1">
                      <img
                        src={encodeURI(game.imgBase + placed.file)}
                        alt={placed.label}
                        className="w-full h-20 object-cover rounded-lg"
                      />
                      <div className="text-[11px] text-center font-medium text-[var(--text-secondary)] truncate">
                        {checked ? placed.label : '点击移回待排区'}
                      </div>
                    </div>
                  ) : (
                    <div className="flex-1 flex items-center justify-center text-[11px] text-[var(--text-muted)] text-center px-2">
                      {selectedStep ? '点击放入此步骤' : '拖入或点选放入'}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* 校验栏 */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <div>
            {checked && (
              <div
                className={`text-xs font-semibold px-3 py-1.5 rounded-xl border ${
                  allCorrect
                    ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                    : 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/30'
                }`}
              >
                {allCorrect
                  ? '完美通关！8 步磁粉检测标准流程全部排序正确！'
                  : `当前正确 ${correctCount}/${game.steps.length} 步，红色工位顺序有误，可点击移出重新调整。`}
              </div>
            )}
          </div>
          <button
            type="button"
            disabled={!allPlaced}
            onClick={() => {
              setChecked(true);
              setAttempts((a) => a + 1);
            }}
            className="px-5 py-2 rounded-xl bg-[#0F52BA] hover:bg-[#0c4399] dark:bg-[#0284C7] dark:hover:bg-[#0369A1] text-white text-xs font-semibold disabled:opacity-40 cursor-pointer transition-colors"
          >
            校验工艺顺序
          </button>
        </div>
      </div>
    </div>
  );
};

// ============ 子组件 2：26 张射线焊缝缺陷分类实训 ============
interface DefectCard {
  uid: string;
  catId: string;
  catName: string;
  file: string;
  src: string;
}

const DefectClassificationGame: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const buildDeck = () => {
    const all: DefectCard[] = [];
    DEFECT_GAME.categories.forEach((cat) => {
      cat.files.forEach((file) => {
        all.push({
          uid: `${cat.id}-${file}`,
          catId: cat.id,
          catName: cat.name,
          file,
          src: encodeURI(`${DEFECT_GAME.imgBase}${cat.name}/${file}`),
        });
      });
    });
    return shuffleArr(all);
  };

  const [deck, setDeck] = useState<DefectCard[]>(buildDeck);
  const [placedByCat, setPlacedByCat] = useState<Record<string, DefectCard[]>>({});
  const [selectedCard, setSelectedCard] = useState<DefectCard | null>(null);
  const [zoomImg, setZoomImg] = useState<string | null>(null);
  const [stats, setStats] = useState({ correct: 0, wrong: 0 });
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const totalCount = useMemo(
    () => DEFECT_GAME.categories.reduce((s, c) => s + c.files.length, 0),
    [],
  );
  const clearedCount = totalCount - deck.length;
  const visibleCards = deck.slice(0, 4);
  const accuracy =
    stats.correct + stats.wrong > 0
      ? Math.round((stats.correct / (stats.correct + stats.wrong)) * 100)
      : 100;

  const restart = () => {
    setDeck(buildDeck());
    setPlacedByCat({});
    setSelectedCard(null);
    setStats({ correct: 0, wrong: 0 });
    setFeedback(null);
  };

  const assignCard = (card: DefectCard, targetCatId: string) => {
    const targetCat = DEFECT_GAME.categories.find((c) => c.id === targetCatId);
    if (!targetCat) return;

    if (card.catId === targetCatId) {
      setDeck((prev) => prev.filter((c) => c.uid !== card.uid));
      setPlacedByCat((prev) => ({
        ...prev,
        [targetCatId]: [...(prev[targetCatId] || []), card],
      }));
      setStats((s) => ({ ...s, correct: s.correct + 1 }));
      setFeedback({ ok: true, text: `判定准确！该底片特征属于「${targetCat.name}」` });
    } else {
      setStats((s) => ({ ...s, wrong: s.wrong + 1 }));
      setFeedback({
        ok: false,
        text: `分类偏差：该焊缝底片不属于「${targetCat.name}」，请结合影像形态再观察`,
      });
    }
    setSelectedCard(null);
  };

  return (
    <div className="h-full overflow-y-auto p-6">
      <div className="max-w-6xl mx-auto space-y-5">
        {/* 顶栏 */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              className="px-3 py-1.5 rounded-xl aero-panel hover:border-[#0F52BA]/40 text-xs font-semibold text-[var(--text-secondary)] flex items-center gap-1 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> 返回闯关大厅
            </button>
            <div>
              <h1 className="text-lg font-bold text-[var(--text-primary)]">{DEFECT_GAME.title}</h1>
              <p className="text-xs text-[var(--text-muted)]">{DEFECT_GAME.subtitle}</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="px-3 py-1.5 rounded-xl aero-panel flex items-center gap-4 font-mono-tech text-xs">
              <span>
                进度 <strong className="text-[#0F52BA] dark:text-[#38BDF8]">{clearedCount}/{totalCount}</strong>
              </span>
              <span>
                准确率 <strong className="text-emerald-600 dark:text-emerald-400">{accuracy}%</strong>
              </span>
            </div>
            <button
              type="button"
              onClick={restart}
              className="px-3 py-1.5 rounded-xl aero-panel hover:border-[#0F52BA]/40 text-xs font-semibold text-[var(--text-secondary)] flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" /> 重置
            </button>
          </div>
        </div>

        {/* 进度条与反馈 */}
        <div className="p-4 rounded-2xl aero-panel space-y-2.5">
          <div className="h-2.5 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-[#0F52BA] via-sky-400 to-emerald-400 shimmer-bar transition-all duration-500"
              style={{ width: `${Math.round((clearedCount / totalCount) * 100)}%` }}
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-[var(--text-muted)]">
              操作提示：将底片拖拽到下方对应缺陷工位，或先点击选中一张底片再点击目标缺陷分类。点击放大镜可查看原图细节。
            </span>
            {feedback && (
              <motion.span
                key={`${stats.correct}-${stats.wrong}`}
                initial={{ opacity: 0, scale: 0.92 }}
                animate={{ opacity: 1, scale: 1 }}
                className={`font-semibold px-2.5 py-0.5 rounded-full ${
                  feedback.ok
                    ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                    : 'bg-red-500/12 text-red-600 dark:text-red-400 animate-shake'
                }`}
              >
                {feedback.text}
              </motion.span>
            )}
          </div>
        </div>

        {/* 完成通关状态 或 待分类底片区 */}
        {deck.length === 0 ? (
          <div className="p-10 rounded-2xl aero-panel text-center space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
              <Trophy className="w-7 h-7" />
            </div>
            <h2 className="text-xl font-bold text-[var(--text-primary)]">
              恭喜通关！全部 {totalCount} 张焊缝缺陷底片识别完成
            </h2>
            <p className="text-sm text-[var(--text-secondary)]">
              正确判定 {stats.correct} 次 · 误判 {stats.wrong} 次 · 综合识别准确率{' '}
              <span className="font-mono-tech font-bold text-emerald-600 dark:text-emerald-400">
                {accuracy}%
              </span>
            </p>
            <div className="flex justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={restart}
                className="px-5 py-2 rounded-xl bg-[#0F52BA] dark:bg-[#0284C7] text-white text-sm font-semibold cursor-pointer"
              >
                再挑战一次
              </button>
              <button
                type="button"
                onClick={onBack}
                className="px-5 py-2 rounded-xl aero-panel text-sm font-semibold text-[var(--text-primary)] cursor-pointer"
              >
                返回大厅
              </button>
            </div>
          </div>
        ) : (
          <div className="p-5 rounded-2xl aero-panel">
            <div className="flex items-center justify-between mb-3">
              <span className="font-mono-tech text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                ACTIVE RADIOGRAPHS · 待识别焊缝底片（剩余 {deck.length} 张）
              </span>
              {selectedCard && (
                <span className="text-xs font-semibold text-[#0F52BA] dark:text-[#38BDF8]">
                  已选中底片，请点击下方对应缺陷类别归类
                </span>
              )}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {visibleCards.map((card) => {
                const isSel = selectedCard?.uid === card.uid;
                return (
                  <div
                    key={card.uid}
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData('text/plain', card.uid);
                      setSelectedCard(card);
                    }}
                    onClick={() => setSelectedCard(isSel ? null : card)}
                    className={`rounded-xl overflow-hidden border-2 bg-[var(--bg-subtle)] cursor-grab active:cursor-grabbing transition-all relative group ${
                      isSel
                        ? 'border-[#0F52BA] dark:border-[#38BDF8] ring-2 ring-[#0F52BA]/25 -translate-y-1'
                        : 'border-[var(--border-hairline)] hover:border-[#0F52BA]/50'
                    }`}
                  >
                    <img
                      src={card.src}
                      alt="焊缝缺陷底片"
                      className="w-full h-36 object-cover bg-slate-900"
                    />
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setZoomImg(card.src);
                      }}
                      className="absolute top-2 right-2 p-1.5 rounded-lg bg-slate-900/75 text-white opacity-80 group-hover:opacity-100 cursor-pointer"
                      title="放大查看底片细节"
                    >
                      <ZoomIn className="w-3.5 h-3.5" />
                    </button>
                    <div className="px-3 py-2 flex items-center justify-between text-[11px] bg-[var(--bg-surface)]">
                      <span className="font-mono-tech text-[var(--text-muted)]">RADIOGRAPH</span>
                      <span className="font-semibold text-[#0F52BA] dark:text-[#38BDF8]">
                        {isSel ? '已选中' : '拖拽 / 点击'}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* 6 大缺陷分类接收工位 */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {DEFECT_GAME.categories.map((cat) => {
            const placed = placedByCat[cat.id] || [];
            const done = placed.length === cat.files.length;
            return (
              <div
                key={cat.id}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const uid = e.dataTransfer.getData('text/plain');
                  const card = deck.find((c) => c.uid === uid);
                  if (card) assignCard(card, cat.id);
                }}
                onClick={() => {
                  if (selectedCard) assignCard(selectedCard, cat.id);
                }}
                className={`p-4 rounded-2xl border-2 transition-all ${
                  done
                    ? 'border-emerald-500/50 bg-emerald-500/6'
                    : selectedCard
                      ? 'border-dashed border-[#0F52BA]/55 dark:border-[#38BDF8]/55 bg-[var(--bg-surface)] hover:bg-[#0F52BA]/5 cursor-pointer'
                      : 'border-dashed border-[var(--border-hairline)] bg-[var(--bg-surface)]'
                }`}
              >
                <div className="flex items-center justify-between mb-1.5">
                  <div className="flex items-center gap-2">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: cat.color }}
                    />
                    <h3 className="text-sm font-bold text-[var(--text-primary)]">{cat.name}</h3>
                  </div>
                  <span
                    className={`font-mono-tech text-xs px-2 py-0.5 rounded-full ${
                      done
                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-bold'
                        : 'bg-[var(--bg-subtle)] text-[var(--text-muted)]'
                    }`}
                  >
                    {placed.length} / {cat.files.length}
                  </span>
                </div>
                <p className="text-xs text-[var(--text-muted)] leading-relaxed">{cat.desc}</p>
                {placed.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-3 pt-2.5 border-t border-[var(--border-hairline)]">
                    {placed.map((p) => (
                      <img
                        key={p.uid}
                        src={p.src}
                        alt={cat.name}
                        onClick={(e) => {
                          e.stopPropagation();
                          setZoomImg(p.src);
                        }}
                        className="w-9 h-9 rounded-md object-cover border border-emerald-500/40 cursor-zoom-in"
                      />
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* 底片放大模态框 */}
      {zoomImg && (
        <div
          onClick={() => setZoomImg(null)}
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-6"
        >
          <div className="relative max-w-2xl w-full" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setZoomImg(null)}
              className="absolute -top-10 right-0 text-white/80 hover:text-white flex items-center gap-1 text-xs cursor-pointer"
            >
              <X className="w-4 h-4" /> 关闭预览
            </button>
            <img
              src={zoomImg}
              alt="底片高清预览"
              className="w-full max-h-[75vh] object-contain rounded-2xl border border-slate-700 bg-black"
            />
          </div>
        </div>
      )}
    </div>
  );
};

// ============ 主组件：QuizCenter ============
export const QuizCenter: React.FC<QuizCenterProps> = ({ onAskAi }) => {
  const [mode, setMode] = useState<'hub' | 'defect' | string>('hub');
  const [activeModIdx, setActiveModIdx] = useState(0);
  const [qIdx, setQIdx] = useState(0);
  const [selectedOpt, setSelectedOpt] = useState<number | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [answers, setAnswers] = useState<Record<string, boolean>>({});
  const [showSortTab, setShowSortTab] = useState(false);

  const activeMethod = METHODS.find((m) => m.id === mode);

  const enterMethod = (id: string) => {
    setMode(id);
    setActiveModIdx(0);
    setQIdx(0);
    setSelectedOpt(null);
    setSubmitted(false);
    setAnswers({});
    setShowSortTab(false);
  };

  if (mode === 'defect') {
    return <DefectClassificationGame onBack={() => setMode('hub')} />;
  }

  // ---- 大厅视图 ----
  if (mode === 'hub' || !activeMethod) {
    const totalQuestions = METHODS.reduce(
      (sum, m) => sum + m.modules.reduce((s, mod) => s + mod.questions.length, 0),
      0,
    );
    const totalModules = METHODS.reduce((sum, m) => sum + m.modules.length, 0);
    const totalPhotos = DEFECT_GAME.categories.reduce((s, c) => s + c.files.length, 0);

    return (
      <div className="h-full overflow-y-auto p-6">
        <div className="max-w-6xl mx-auto space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="font-mono-tech text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                NDT PRACTICAL TRAINING & QUIZ · 实景闯关与知识演练
              </p>
              <h1 className="text-xl font-bold text-[var(--text-primary)] mt-0.5">
                无损检测知识闯关中心
              </h1>
            </div>

            <div className="flex items-center gap-3 font-mono-tech text-xs">
              <span className="px-3 py-1.5 rounded-xl aero-panel">
                <strong>4</strong> 大检测方法
              </span>
              <span className="px-3 py-1.5 rounded-xl aero-panel">
                <strong>{totalModules}</strong> 知识模块 · <strong>{totalQuestions}</strong> 题
              </span>
              <span className="px-3 py-1.5 rounded-xl aero-panel">
                <strong>{totalPhotos}</strong> 张焊缝实图
              </span>
            </div>
          </div>

          {/* 特色实景拖拽分类卡片（航空深空动态扫描横幅） */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            whileHover={{ y: -2 }}
            transition={{ duration: 0.35 }}
            onClick={() => setMode('defect')}
            className="p-6 rounded-2xl aero-hero-banner text-white relative overflow-hidden cursor-pointer group hover:border-sky-400/60 transition-all"
          >
            <WaveBannerBg />
            <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-5">
              <div className="space-y-2.5 max-w-2xl">
                <div className="inline-flex items-center gap-1.5 font-mono-tech text-[11px] px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-400/35">
                  <ScanSearch className="w-3.5 h-3.5 animate-pulse" /> INTERACTIVE LAB · 实景拖拽分类
                </div>
                <h2 className="text-xl font-bold tracking-tight">{DEFECT_GAME.title}</h2>
                <p className="text-sm text-slate-300 leading-relaxed">{DEFECT_GAME.description}</p>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {DEFECT_GAME.categories.map((c) => (
                    <span
                      key={c.id}
                      className="text-xs px-2.5 py-0.5 rounded-md bg-slate-900/70 border border-slate-700/80 text-slate-200"
                    >
                      {c.name} ({c.files.length})
                    </span>
                  ))}
                </div>
              </div>
              <div className="shrink-0">
                <span className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-sky-400 to-cyan-300 group-hover:brightness-110 text-slate-950 font-bold text-sm transition-all shadow-lg shadow-sky-500/25">
                  进入底片分类实训 <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                </span>
              </div>
            </div>
          </motion.div>

          {/* 4 大检测方法题库 */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {METHODS.map((m, idx) => {
              const qCount = m.modules.reduce((s, mod) => s + mod.questions.length, 0);
              return (
                <motion.div
                  key={m.id}
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.08 + idx * 0.06, duration: 0.35 }}
                  onClick={() => enterMethod(m.id)}
                  className="p-5 rounded-2xl aero-panel aero-card-interactive cursor-pointer flex flex-col justify-between gap-4 group relative overflow-hidden"
                >
                  <div>
                    <div className="flex items-center justify-between gap-3 mb-3">
                      <div className="flex items-center gap-3">
                        <div
                          className={`w-10 h-10 rounded-xl border flex items-center justify-center ${
                            METHOD_ACCENTS[m.accent] || METHOD_ACCENTS.blue
                          }`}
                        >
                          {METHOD_ICONS[m.id]}
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <h3 className="text-base font-bold text-[var(--text-primary)]">
                              {m.name}
                            </h3>
                            <span className="font-mono-tech text-xs font-bold text-[var(--text-muted)]">
                              {m.code}
                            </span>
                          </div>
                          <p className="text-[11px] font-mono-tech text-[var(--text-muted)]">
                            {m.en}
                          </p>
                        </div>
                      </div>
                      <span className="font-mono-tech text-xs px-2.5 py-1 rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-[var(--text-secondary)]">
                        {qCount} 题
                      </span>
                    </div>
                    <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                      {m.summary}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[var(--border-hairline)]">
                    <div className="flex flex-wrap gap-1.5">
                      {m.modules.map((mod) => (
                        <span
                          key={mod.id}
                          className="text-[11px] px-2 py-0.5 rounded-md bg-[var(--bg-subtle)] text-[var(--text-secondary)]"
                        >
                          {mod.name}
                        </span>
                      ))}
                      {m.sortingGame && (
                        <span className="text-[11px] px-2 py-0.5 rounded-md bg-amber-500/12 text-amber-700 dark:text-amber-300 font-medium">
                          + 8 步流程排序
                        </span>
                      )}
                    </div>
                    <span className="text-xs font-semibold text-[#0F52BA] dark:text-[#38BDF8] flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
                      开始闯关 <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // ---- 具体检测方法答题界面 ----
  const currentModule = activeMethod.modules[activeModIdx];
  const currentQuestion = currentModule?.questions[qIdx];
  const totalQ = activeMethod.modules.reduce((s, mod) => s + mod.questions.length, 0);
  const answeredCount = Object.keys(answers).length;
  const correctCount = Object.values(answers).filter(Boolean).length;
  const labels = ['A', 'B', 'C', 'D'];

  const qKey = `${activeModIdx}-${qIdx}`;

  const handleSubmit = () => {
    if (selectedOpt === null || !currentQuestion) return;
    const isCorrect = selectedOpt === currentQuestion.correct;
    setSubmitted(true);
    setAnswers((prev) => ({ ...prev, [qKey]: isCorrect }));
  };

  const handleNext = () => {
    setSelectedOpt(null);
    setSubmitted(false);
    if (qIdx + 1 < currentModule.questions.length) {
      setQIdx(qIdx + 1);
    } else if (activeModIdx + 1 < activeMethod.modules.length) {
      setActiveModIdx(activeModIdx + 1);
      setQIdx(0);
    } else if (activeMethod.sortingGame) {
      setShowSortTab(true);
    }
  };

  const isLastQuestion =
    activeModIdx === activeMethod.modules.length - 1 &&
    qIdx === currentModule.questions.length - 1;

  return (
    <div className="h-full overflow-y-auto p-6">
      <div className="max-w-4xl mx-auto space-y-5">
        {/* 顶部返回与进度 */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMode('hub')}
              className="px-3 py-1.5 rounded-xl aero-panel hover:border-[#0F52BA]/40 text-xs font-semibold text-[var(--text-secondary)] flex items-center gap-1 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> 返回大厅
            </button>
            <div>
              <h1 className="text-lg font-bold text-[var(--text-primary)]">
                {activeMethod.name} ({activeMethod.code})
              </h1>
              <p className="text-xs font-mono-tech text-[var(--text-muted)]">{activeMethod.en}</p>
            </div>
          </div>

          <div className="flex items-center gap-3 font-mono-tech text-xs px-3.5 py-2 rounded-xl aero-panel">
            <span>
              已答 <strong>{answeredCount}/{totalQ}</strong>
            </span>
            <span className="text-emerald-600 dark:text-emerald-400">
              答对 <strong>{correctCount}</strong>
            </span>
          </div>
        </div>

        {/* 模块切换标签条 */}
        <div className="flex flex-wrap gap-2">
          {activeMethod.modules.map((mod, idx) => (
            <button
              key={mod.id}
              type="button"
              onClick={() => {
                setShowSortTab(false);
                setActiveModIdx(idx);
                setQIdx(0);
                setSelectedOpt(null);
                setSubmitted(false);
              }}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                !showSortTab && activeModIdx === idx
                  ? 'bg-[#0F52BA] dark:bg-[#0284C7] text-white border-transparent'
                  : 'aero-panel text-[var(--text-secondary)] hover:border-[#0F52BA]/40'
              }`}
            >
              {idx + 1}. {mod.name} ({mod.questions.length})
            </button>
          ))}
          {activeMethod.sortingGame && (
            <button
              type="button"
              onClick={() => setShowSortTab(true)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold border flex items-center gap-1.5 transition-all cursor-pointer ${
                showSortTab
                  ? 'bg-amber-600 text-white border-transparent'
                  : 'aero-panel text-amber-700 dark:text-amber-300 border-amber-500/35 hover:bg-amber-500/10'
              }`}
            >
              <Layers className="w-3.5 h-3.5" /> 工艺流程排序实训
            </button>
          )}
        </div>

        {/* 排序实训 或 问答题主体 */}
        {showSortTab && activeMethod.sortingGame ? (
          <MtSortingGame game={activeMethod.sortingGame} />
        ) : currentQuestion ? (
          <motion.div
            key={`${activeModIdx}-${qIdx}`}
            initial={{ opacity: 0, x: 12 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.25 }}
            className="p-6 rounded-2xl aero-panel space-y-5"
          >
            {/* 题号与模块内进度 */}
            <div className="flex items-center justify-between">
              <span className="font-mono-tech text-xs font-bold px-2.5 py-1 rounded-lg bg-[#0F52BA]/10 text-[#0F52BA] dark:bg-[#38BDF8]/15 dark:text-[#38BDF8]">
                {currentModule.name} · Q{qIdx + 1}/{currentModule.questions.length}
              </span>
              <div className="flex gap-1">
                {currentModule.questions.map((_, i) => {
                  const ans = answers[`${activeModIdx}-${i}`];
                  return (
                    <button
                      key={i}
                      type="button"
                      onClick={() => {
                        setQIdx(i);
                        setSelectedOpt(null);
                        setSubmitted(false);
                      }}
                      className={`w-6 h-2 rounded-full transition-all cursor-pointer ${
                        i === qIdx
                          ? 'bg-[#0F52BA] dark:bg-[#38BDF8]'
                          : ans === true
                            ? 'bg-emerald-500'
                            : ans === false
                              ? 'bg-red-500'
                              : 'bg-[var(--border-hairline)]'
                      }`}
                    />
                  );
                })}
              </div>
            </div>

            <h2 className="text-base font-bold text-[var(--text-primary)] leading-relaxed">
              {currentQuestion.text}
            </h2>

            {/* 选项 */}
            <div className="space-y-2.5">
              {currentQuestion.options.map((opt, idx) => {
                const isSelected = selectedOpt === idx;
                const isCorrectOpt = idx === currentQuestion.correct;
                let style =
                  'bg-[var(--bg-subtle)] border-[var(--border-hairline)] hover:border-[#0F52BA]/50 text-[var(--text-primary)]';
                if (submitted) {
                  if (isCorrectOpt) {
                    style =
                      'bg-emerald-500/12 border-emerald-500 text-emerald-900 dark:text-emerald-200';
                  } else if (isSelected && !isCorrectOpt) {
                    style = 'bg-red-500/12 border-red-500 text-red-900 dark:text-red-200';
                  } else {
                    style =
                      'bg-[var(--bg-subtle)] border-[var(--border-hairline)] opacity-60 text-[var(--text-secondary)]';
                  }
                } else if (isSelected) {
                  style =
                    'bg-[#0F52BA]/10 dark:bg-[#38BDF8]/12 border-[#0F52BA] dark:border-[#38BDF8] text-[var(--text-primary)]';
                }

                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={submitted}
                    onClick={() => setSelectedOpt(idx)}
                    className={`w-full text-left p-3.5 rounded-xl border-2 flex items-start gap-3 transition-all cursor-pointer disabled:cursor-default ${style}`}
                  >
                    <span
                      className={`w-6 h-6 rounded-full flex items-center justify-center font-mono-tech text-xs font-bold shrink-0 mt-0.5 ${
                        submitted && isCorrectOpt
                          ? 'bg-emerald-500 text-white'
                          : submitted && isSelected && !isCorrectOpt
                            ? 'bg-red-500 text-white'
                            : isSelected
                              ? 'bg-[#0F52BA] dark:bg-[#38BDF8] text-white dark:text-slate-950'
                              : 'bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-secondary)]'
                      }`}
                    >
                      {labels[idx]}
                    </span>
                    <span className="text-sm leading-relaxed">{opt}</span>
                  </button>
                );
              })}
            </div>

            {/* 答案解析 */}
            {submitted && (
              <div className="p-4 rounded-xl bg-[var(--bg-subtle)] border-l-4 border-[#0F52BA] dark:border-[#38BDF8] space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#0F52BA] dark:text-[#38BDF8] flex items-center gap-1.5">
                    {selectedOpt === currentQuestion.correct ? (
                      <>
                        <CheckCircle2 className="w-4 h-4 text-emerald-500" /> 回答正确 · 知识解析
                      </>
                    ) : (
                      <>
                        <XCircle className="w-4 h-4 text-red-500" /> 正确答案：{labels[currentQuestion.correct]} · 知识解析
                      </>
                    )}
                  </span>
                  {onAskAi && (
                    <button
                      type="button"
                      onClick={() =>
                        onAskAi(
                          `我在做「${activeMethod.name} - ${currentModule.name}」闯关题时遇到这道题，请帮我深入拓展讲解一下背后的原理：\n题目：${currentQuestion.text}\n正确答案：${currentQuestion.options[currentQuestion.correct]}`,
                        )
                      }
                      className="text-xs font-semibold text-[#0F52BA] dark:text-[#38BDF8] hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5" /> 让 AI 深度讲解这道题
                    </button>
                  )}
                </div>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                  {currentQuestion.explanation}
                </p>
              </div>
            )}

            {/* 底部按钮行 */}
            <div className="flex items-center justify-between pt-2">
              <div className="text-xs text-[var(--text-muted)]">
                {answeredCount === totalQ && (
                  <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-semibold">
                    <Award className="w-4 h-4" /> 本方法题库已全部作答（正确率{' '}
                    {Math.round((correctCount / totalQ) * 100)}%）
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                {!submitted ? (
                  <button
                    type="button"
                    disabled={selectedOpt === null}
                    onClick={handleSubmit}
                    className="px-5 py-2 rounded-xl bg-[#0F52BA] hover:bg-[#0c4399] dark:bg-[#0284C7] dark:hover:bg-[#0369A1] text-white text-xs font-semibold disabled:opacity-40 cursor-pointer"
                  >
                    提交答案
                  </button>
                ) : !isLastQuestion || activeMethod.sortingGame ? (
                  <button
                    type="button"
                    onClick={handleNext}
                    className="px-5 py-2 rounded-xl bg-[#0F52BA] hover:bg-[#0c4399] dark:bg-[#0284C7] dark:hover:bg-[#0369A1] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    {isLastQuestion && activeMethod.sortingGame ? '进入工艺流程排序实训' : '下一题'}
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => enterMethod(activeMethod.id)}
                    className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> 重新练习本方法
                  </button>
                )}
              </div>
            </div>
          </motion.div>
        ) : null}
      </div>
    </div>
  );
};
