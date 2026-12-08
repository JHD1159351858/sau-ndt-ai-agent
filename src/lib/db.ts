import fs from 'fs';
import path from 'path';
import seedRaw from '@/data/seedData.json';
import { getSupabaseClient } from './supabase';
import type {
  AssignmentRecord,
  AuthUser,
  ChatMessage,
  MaterialItem,
  PdfItem,
  RecentDay,
  ScoreRecord,
  StudentOverview,
  StudyLogItem,
  StudyPlanItem,
  TeacherOverviewData,
} from './types';

export const PROVINCES = [
  '北京', '天津', '河北', '山西', '内蒙古', '辽宁', '吉林', '黑龙江',
  '上海', '江苏', '浙江', '安徽', '福建', '江西', '山东', '河南',
  '湖北', '湖南', '广东', '广西', '海南', '重庆', '四川', '贵州',
  '云南', '西藏', '陕西', '甘肃', '青海', '宁夏', '新疆', '台湾',
  '香港', '澳门',
];

export const GRADE_LEVELS = ['优秀', '良好', '及格', '待提高'] as const;

export function gradeLevel(score: number | null | undefined): string {
  if (score === null || score === undefined || Number.isNaN(score)) return '待提高';
  if (score >= 90) return '优秀';
  if (score >= 80) return '良好';
  if (score >= 60) return '及格';
  return '待提高';
}

export function formatDateYMD(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function formatDateTime(input?: string | Date | null): string {
  if (!input) return '';
  if (typeof input === 'string') {
    const clean = input.replace('T', ' ').replace(/\.\d+.*$/, '').replace('Z', '');
    return clean.slice(0, 16);
  }
  const y = input.getFullYear();
  const m = String(input.getMonth() + 1).padStart(2, '0');
  const day = String(input.getDate()).padStart(2, '0');
  const hh = String(input.getHours()).padStart(2, '0');
  const mm = String(input.getMinutes()).padStart(2, '0');
  return `${y}-${m}-${day} ${hh}:${mm}`;
}

// ============ 本地零配置兜底存储（无 Supabase 环境变量时自动启用） ============
interface LocalStudentRow {
  id: number;
  name: string;
  major: string;
  grade: string;
  province: string;
  gender: string;
  student_no: string;
  class_name: string;
  learning_style: string;
  weak_points: string[];
  created_at: string;
}

interface LocalStudyPlanRow {
  id: number;
  student_id: number;
  title: string;
  goal: string;
  start_date: string;
  end_date: string;
  status: string;
  created_at: string;
}

interface LocalStudyLogRow {
  id: number;
  student_id: number;
  date: string;
  topic: string;
  duration_minutes: number;
  completion_rate: number;
  notes: string;
  created_at: string;
}

interface LocalAssignmentRow {
  id: number;
  student_id: number;
  source: string;
  comment: string;
  detail: string;
  weak_points: string[];
  plan_text: string;
  created_at: string;
}

interface LocalExamScoreRow {
  id: number;
  student_id: number;
  score: number;
  source: string;
  created_at: string;
}

interface LocalMaterialRow {
  id: number;
  kind: string;
  title: string;
  filename: string;
  mime_type: string;
  size_bytes: number;
  content_base64: string;
  note: string;
  created_at: string;
}

interface LocalChatRow {
  id: number;
  student_id: number;
  role: string;
  content: string;
  intent_type: string;
  created_at: string;
}

export interface StudentReportRow {
  id: number;
  student_id: number;
  filename: string;
  doc_type: string;
  title: string;
  markdown_content: string;
  size_bytes: number;
  created_at: string;
}

interface LocalStore {
  students: LocalStudentRow[];
  study_plans: LocalStudyPlanRow[];
  study_logs: LocalStudyLogRow[];
  assignment_records: LocalAssignmentRow[];
  exam_scores: LocalExamScoreRow[];
  teacher_materials: LocalMaterialRow[];
  chat_history: LocalChatRow[];
  student_reports: StudentReportRow[];
}

const LOCAL_STORE_FILE = path.join(process.cwd(), '.local-data', 'store.json');

const globalForStore = globalThis as unknown as { __ndtLocalStore?: LocalStore };

function buildInitialStore(): LocalStore {
  const s = seedRaw as any;
  const students: LocalStudentRow[] = (s.students || []).map((r: any) => ({
    id: Number(r.id),
    name: r.name || '同学',
    major: r.major || '材料/机械相关专业',
    grade: r.grade || '本科',
    province: r.province || '',
    gender: r.gender || '',
    student_no: r.student_no || '',
    class_name: r.class_name || '',
    learning_style: r.learning_style || 'balanced',
    weak_points: Array.isArray(r.weak_points) ? r.weak_points : [],
    created_at: r.created_at || formatDateTime(new Date()),
  }));

  const assignment_records: LocalAssignmentRow[] = (s.assignment_records || []).map((r: any) => ({
    id: Number(r.id),
    student_id: Number(r.student_id),
    source: r.source || '作业',
    comment: r.comment || '',
    detail: r.detail || '',
    weak_points: Array.isArray(r.weak_points) ? r.weak_points : [],
    plan_text: r.plan_text || '',
    created_at: r.created_at || formatDateTime(new Date()),
  }));

  // 为已有作业批改记录自动补齐可预览的归档报告，便于演示
  const student_reports: StudentReportRow[] = assignment_records.map((r, idx) => {
    const md = `# 作业批改报告 · ${r.source}\n\n## 教师课堂点评\n\n${r.comment}\n\n## 详细逐题批改\n\n${r.detail}${
      r.plan_text ? `\n\n## 据此调整的学习计划\n\n${r.plan_text}` : ''
    }`;
    return {
      id: idx + 1,
      student_id: r.student_id,
      filename: `作业批改报告_${r.source.replace(/\.[^.]+$/, '')}_${r.id}.pdf`,
      doc_type: 'assignment',
      title: `作业批改报告 · ${r.source}`,
      markdown_content: md,
      size_bytes: Buffer.byteLength(md, 'utf8'),
      created_at: r.created_at,
    };
  });

  return {
    students,
    study_plans: (s.study_plans || []).map((r: any) => ({
      id: Number(r.id),
      student_id: Number(r.student_id),
      title: r.title || '无损检测概论学习计划',
      goal: r.goal || '',
      start_date: r.start_date || '',
      end_date: r.end_date || '',
      status: r.status || 'active',
      created_at: r.created_at || formatDateTime(new Date()),
    })),
    study_logs: (s.study_logs || []).map((r: any) => ({
      id: Number(r.id),
      student_id: Number(r.student_id),
      date: r.date || formatDateYMD(),
      topic: r.topic || '',
      duration_minutes: Number(r.duration_minutes || 0),
      completion_rate: Number(r.completion_rate || 1),
      notes: r.notes || '',
      created_at: r.created_at || formatDateTime(new Date()),
    })),
    assignment_records,
    exam_scores: (s.exam_scores || []).map((r: any) => ({
      id: Number(r.id),
      student_id: Number(r.student_id),
      score: Number(r.score || 0),
      source: r.source || '作业批改',
      created_at: r.created_at || formatDateTime(new Date()),
    })),
    teacher_materials: (s.teacher_materials || []).map((r: any) => ({
      id: Number(r.id),
      kind: r.kind || 'assignment',
      title: r.title || '',
      filename: r.filename || '',
      mime_type: r.mime_type || 'application/octet-stream',
      size_bytes: Number(r.size_bytes || 0),
      content_base64: r.content_base64 || '',
      note: r.note || '',
      created_at: r.created_at || formatDateTime(new Date()),
    })),
    chat_history: (s.chat_history || []).map((r: any) => ({
      id: Number(r.id),
      student_id: Number(r.student_id),
      role: r.role || 'user',
      content: r.content || '',
      intent_type: r.intent_type || 'chat',
      created_at: r.created_at || formatDateTime(new Date()),
    })),
    student_reports,
  };
}

function getLocalStore(): LocalStore {
  if (globalForStore.__ndtLocalStore) {
    return globalForStore.__ndtLocalStore;
  }
  try {
    if (fs.existsSync(LOCAL_STORE_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(LOCAL_STORE_FILE, 'utf8'));
      if (parsed && Array.isArray(parsed.students)) {
        globalForStore.__ndtLocalStore = parsed;
        return parsed;
      }
    }
  } catch {
    // ignore read failure and fall back to seed
  }
  const initial = buildInitialStore();
  globalForStore.__ndtLocalStore = initial;
  persistLocalStore(initial);
  return initial;
}

function persistLocalStore(store: LocalStore): void {
  try {
    fs.mkdirSync(path.dirname(LOCAL_STORE_FILE), { recursive: true });
    fs.writeFileSync(LOCAL_STORE_FILE, JSON.stringify(store), 'utf8');
  } catch {
    // 只读无盘 Serverless 环境静默走内存兜底
  }
}

function nextId(rows: { id: number }[]): number {
  return rows.reduce((max, r) => Math.max(max, Number(r.id) || 0), 0) + 1;
}

// ============ 公共统计算法 ============
export function computeStreak(logs: StudyLogItem[]): number {
  if (!logs.length) return 0;
  const dates = Array.from(new Set(logs.map((l) => l.date))).sort().reverse();
  const now = new Date();
  const today = formatDateYMD(now);
  const yestDate = new Date(now.getTime() - 86400_000);
  const yesterday = formatDateYMD(yestDate);

  if (dates[0] !== today && dates[0] !== yesterday) return 0;

  let streak = 1;
  for (let i = 0; i < dates.length - 1; i++) {
    const curr = new Date(`${dates[i]}T00:00:00`);
    const prev = new Date(`${dates[i + 1]}T00:00:00`);
    const diffDays = Math.round((curr.getTime() - prev.getTime()) / 86400_000);
    if (diffDays === 1) streak += 1;
    else break;
  }
  return streak;
}

export function computeStatsFromLogs(logs: StudyLogItem[]) {
  const uniqueDates = new Set(logs.map((l) => l.date));
  const total_days = uniqueDates.size;
  const total_minutes = logs.reduce((s, l) => s + (l.duration || 0), 0);
  const total_hours = total_minutes ? total_minutes / 60 : 0;
  const streak = computeStreak(logs);
  const topic_count = new Set(logs.map((l) => l.topic).filter(Boolean)).size;
  const last_active = logs.length
    ? logs.map((l) => l.date).sort().slice(-1)[0]
    : '';
  const avg_daily = total_days ? total_minutes / total_days : 0;

  const recent7: RecentDay[] = [];
  const now = new Date();
  for (let i = 6; i >= 0; i--) {
    const dt = new Date(now.getTime() - i * 86400_000);
    const dStr = formatDateYMD(dt);
    const mins = logs
      .filter((l) => l.date === dStr)
      .reduce((s, l) => s + (l.duration || 0), 0);
    recent7.push({ date: dStr, minutes: mins, studied: mins > 0 });
  }

  return {
    total_days,
    total_minutes,
    total_hours,
    streak,
    topic_count,
    last_active,
    avg_daily,
    recent7,
  };
}

function toAuthStudent(r: any): AuthUser {
  return {
    id: Number(r.id),
    name: r.name || '同学',
    role: 'student',
    major: r.major || '材料/机械相关专业',
    grade: r.grade || '本科',
    province: r.province || '',
    gender: r.gender || '',
    student_no: r.student_no || '',
    class_name: r.class_name || '',
  };
}

function toPdfItem(studentId: number, r: StudentReportRow): PdfItem {
  const encoded = encodeURIComponent(r.filename);
  return {
    filename: r.filename,
    size: r.size_bytes || Buffer.byteLength(r.markdown_content || '', 'utf8'),
    updated_at: formatDateTime(r.created_at),
    url: `/api/student/${studentId}/pdfs/${encoded}`,
    download_url: `/api/student/${studentId}/pdfs/${encoded}?download=1`,
  };
}

// ============ 学生 CRUD ============
export async function getOrCreateStudent(rawName: string): Promise<AuthUser> {
  const name = (rawName || '').trim() || '同学';
  const sb = getSupabaseClient();
  if (sb) {
    const { data: existing } = await sb
      .from('students')
      .select('*')
      .eq('name', name)
      .limit(1)
      .maybeSingle();
    if (existing) return toAuthStudent(existing);

    const { data: created, error } = await sb
      .from('students')
      .insert({
        name,
        major: '材料/机械相关专业',
        grade: '本科',
        learning_style: 'balanced',
        weak_points: [],
      })
      .select('*')
      .single();
    if (error || !created) throw new Error(error?.message || '创建学生失败');
    return toAuthStudent(created);
  }

  const store = getLocalStore();
  let stu = store.students.find((s) => s.name === name);
  if (!stu) {
    stu = {
      id: nextId(store.students),
      name,
      major: '材料/机械相关专业',
      grade: '本科',
      province: '',
      gender: '',
      student_no: '',
      class_name: '',
      learning_style: 'balanced',
      weak_points: [],
      created_at: formatDateTime(new Date()),
    };
    store.students.push(stu);
    persistLocalStore(store);
  }
  return toAuthStudent(stu);
}

export async function getStudentById(studentId: number): Promise<(AuthUser & { weak_points: string[] }) | null> {
  const sb = getSupabaseClient();
  if (sb) {
    const { data } = await sb
      .from('students')
      .select('*')
      .eq('id', studentId)
      .maybeSingle();
    if (!data) return null;
    return {
      ...toAuthStudent(data),
      weak_points: Array.isArray(data.weak_points) ? data.weak_points : [],
    };
  }
  const store = getLocalStore();
  const s = store.students.find((x) => x.id === studentId);
  if (!s) return null;
  return { ...toAuthStudent(s), weak_points: [...(s.weak_points || [])] };
}

export async function listStudents(): Promise<(AuthUser & { weak_points: string[] })[]> {
  const sb = getSupabaseClient();
  if (sb) {
    const { data } = await sb.from('students').select('*').order('id', { ascending: true });
    return (data || []).map((r: any) => ({
      ...toAuthStudent(r),
      weak_points: Array.isArray(r.weak_points) ? r.weak_points : [],
    }));
  }
  const store = getLocalStore();
  return store.students.map((s) => ({ ...toAuthStudent(s), weak_points: [...(s.weak_points || [])] }));
}

export async function updateStudentProfile(
  studentId: number,
  fields: Partial<{
    province: string;
    gender: string;
    student_no: string;
    class_name: string;
    major: string;
    grade: string;
  }>,
): Promise<AuthUser | null> {
  const clean: Record<string, string> = {};
  for (const key of ['province', 'gender', 'student_no', 'class_name', 'major', 'grade'] as const) {
    if (fields[key] !== undefined && fields[key] !== null) {
      clean[key] = String(fields[key]);
    }
  }
  const sb = getSupabaseClient();
  if (sb) {
    const { data, error } = await sb
      .from('students')
      .update(clean)
      .eq('id', studentId)
      .select('*')
      .maybeSingle();
    if (error || !data) return null;
    return toAuthStudent(data);
  }
  const store = getLocalStore();
  const s = store.students.find((x) => x.id === studentId);
  if (!s) return null;
  Object.assign(s, clean);
  persistLocalStore(store);
  return toAuthStudent(s);
}

export async function mergeStudentWeakPoints(studentId: number, newPoints: string[]): Promise<void> {
  if (!newPoints.length) return;
  const stu = await getStudentById(studentId);
  if (!stu) return;
  const merged = Array.from(new Set([...(stu.weak_points || []), ...newPoints]));

  const sb = getSupabaseClient();
  if (sb) {
    await sb.from('students').update({ weak_points: merged }).eq('id', studentId);
    return;
  }
  const store = getLocalStore();
  const s = store.students.find((x) => x.id === studentId);
  if (s) {
    s.weak_points = merged;
    persistLocalStore(store);
  }
}

// ============ 学习打卡 ============
export async function getStudyLogs(studentId: number): Promise<StudyLogItem[]> {
  const sb = getSupabaseClient();
  if (sb) {
    const { data } = await sb
      .from('study_logs')
      .select('date, topic, duration_minutes')
      .eq('student_id', studentId)
      .order('date', { ascending: true });
    return (data || []).map((r: any) => ({
      date: r.date,
      topic: r.topic || '',
      duration: Number(r.duration_minutes || 0),
    }));
  }
  const store = getLocalStore();
  return store.study_logs
    .filter((l) => l.student_id === studentId)
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((l) => ({ date: l.date, topic: l.topic, duration: l.duration_minutes }));
}

export async function addStudyLog(
  studentId: number,
  topic: string,
  durationMinutes: number,
  notes = '',
): Promise<{ date: string; topic: string; duration: number; stats: ReturnType<typeof computeStatsFromLogs> }> {
  const today = formatDateYMD();
  const safeDuration = Math.max(5, Math.min(Math.round(durationMinutes || 30), 600));
  const safeTopic = (topic || '无损检测概论').trim() || '无损检测概论';

  const sb = getSupabaseClient();
  if (sb) {
    await sb.from('study_logs').insert({
      student_id: studentId,
      date: today,
      topic: safeTopic,
      duration_minutes: safeDuration,
      completion_rate: 1.0,
      notes: (notes || '').trim(),
    });
  } else {
    const store = getLocalStore();
    store.study_logs.push({
      id: nextId(store.study_logs),
      student_id: studentId,
      date: today,
      topic: safeTopic,
      duration_minutes: safeDuration,
      completion_rate: 1.0,
      notes: (notes || '').trim(),
      created_at: formatDateTime(new Date()),
    });
    persistLocalStore(store);
  }

  const logs = await getStudyLogs(studentId);
  return {
    date: today,
    topic: safeTopic,
    duration: safeDuration,
    stats: computeStatsFromLogs(logs),
  };
}

// ============ 对话历史 ============
export async function loadRecentChats(studentId: number, limit = 40): Promise<ChatMessage[]> {
  const sb = getSupabaseClient();
  if (sb) {
    const { data } = await sb
      .from('chat_history')
      .select('id, role, content, intent_type, created_at')
      .eq('student_id', studentId)
      .order('id', { ascending: false })
      .limit(limit);
    return (data || [])
      .reverse()
      .map((r: any) => ({
        id: `db-${r.id}`,
        role: r.role === 'user' ? 'user' : 'assistant',
        content: r.content,
        intent: r.intent_type || 'chat',
        timestamp: formatDateTime(r.created_at).slice(11, 16),
      }));
  }
  const store = getLocalStore();
  return store.chat_history
    .filter((c) => c.student_id === studentId)
    .slice(-limit)
    .map((c) => ({
      id: `local-${c.id}`,
      role: c.role === 'user' ? 'user' : 'assistant',
      content: c.content,
      intent: c.intent_type || 'chat',
      timestamp: formatDateTime(c.created_at).slice(11, 16),
    }));
}

export async function saveChat(
  studentId: number,
  role: 'user' | 'assistant',
  content: string,
  intent = 'chat',
): Promise<void> {
  if (!studentId || !content) return;
  const sb = getSupabaseClient();
  if (sb) {
    await sb.from('chat_history').insert({
      student_id: studentId,
      role,
      content,
      intent_type: intent || 'chat',
    });
    return;
  }
  const store = getLocalStore();
  store.chat_history.push({
    id: nextId(store.chat_history),
    student_id: studentId,
    role,
    content,
    intent_type: intent || 'chat',
    created_at: formatDateTime(new Date()),
  });
  persistLocalStore(store);
}

export async function clearChatHistory(studentId: number): Promise<void> {
  const sb = getSupabaseClient();
  if (sb) {
    await sb.from('chat_history').delete().eq('student_id', studentId);
    return;
  }
  const store = getLocalStore();
  store.chat_history = store.chat_history.filter((c) => c.student_id !== studentId);
  persistLocalStore(store);
}

// ============ 学习计划 ============
export async function listStudyPlans(studentId: number): Promise<StudyPlanItem[]> {
  const sb = getSupabaseClient();
  if (sb) {
    const { data } = await sb
      .from('study_plans')
      .select('*')
      .eq('student_id', studentId)
      .order('id', { ascending: false })
      .limit(5);
    return (data || []).map((p: any) => ({
      id: Number(p.id),
      title: p.title,
      goal: p.goal || '',
      start_date: p.start_date || '',
      end_date: p.end_date || '',
      status: p.status || 'active',
      created_at: formatDateTime(p.created_at),
    }));
  }
  const store = getLocalStore();
  return store.study_plans
    .filter((p) => p.student_id === studentId)
    .slice(-5)
    .reverse()
    .map((p) => ({
      ...p,
      created_at: formatDateTime(p.created_at),
    }));
}

export async function addStudyPlan(studentId: number, title: string, goal: string): Promise<void> {
  const now = new Date();
  const end = new Date(now.getTime() + 30 * 86400_000);
  const row = {
    student_id: studentId,
    title: title || '无损检测概论学习计划',
    goal: (goal || '').slice(0, 600),
    start_date: formatDateYMD(now),
    end_date: formatDateYMD(end),
    status: 'active',
  };
  const sb = getSupabaseClient();
  if (sb) {
    await sb.from('study_plans').insert(row);
    return;
  }
  const store = getLocalStore();
  store.study_plans.push({
    id: nextId(store.study_plans),
    ...row,
    created_at: formatDateTime(now),
  });
  persistLocalStore(store);
}

// ============ 作业批改与成绩 ============
export async function listAssignmentRecords(studentId: number): Promise<AssignmentRecord[]> {
  const sb = getSupabaseClient();
  if (sb) {
    const { data } = await sb
      .from('assignment_records')
      .select('*')
      .eq('student_id', studentId)
      .order('id', { ascending: false });
    return (data || []).map((r: any) => ({
      id: Number(r.id),
      source: r.source || '作业',
      comment: r.comment || '',
      detail: r.detail || '',
      weak_points: Array.isArray(r.weak_points) ? r.weak_points : [],
      plan_text: r.plan_text || '',
      created_at: formatDateTime(r.created_at),
    }));
  }
  const store = getLocalStore();
  return store.assignment_records
    .filter((r) => r.student_id === studentId)
    .slice()
    .reverse()
    .map((r) => ({
      id: r.id,
      source: r.source,
      comment: r.comment,
      detail: r.detail,
      weak_points: [...(r.weak_points || [])],
      plan_text: r.plan_text,
      created_at: formatDateTime(r.created_at),
    }));
}

export async function addAssignmentRecord(
  studentId: number,
  payload: {
    source: string;
    comment: string;
    detail: string;
    weak_points: string[];
    plan_text: string;
  },
): Promise<AssignmentRecord> {
  const sb = getSupabaseClient();
  if (sb) {
    const { data, error } = await sb
      .from('assignment_records')
      .insert({
        student_id: studentId,
        source: payload.source,
        comment: payload.comment,
        detail: payload.detail,
        weak_points: payload.weak_points,
        plan_text: payload.plan_text,
      })
      .select('*')
      .single();
    if (error || !data) throw new Error(error?.message || '保存批改记录失败');
    return {
      id: Number(data.id),
      source: data.source,
      comment: data.comment,
      detail: data.detail,
      weak_points: Array.isArray(data.weak_points) ? data.weak_points : [],
      plan_text: data.plan_text || '',
      created_at: formatDateTime(data.created_at),
    };
  }

  const store = getLocalStore();
  const row: LocalAssignmentRow = {
    id: nextId(store.assignment_records),
    student_id: studentId,
    source: payload.source,
    comment: payload.comment,
    detail: payload.detail,
    weak_points: payload.weak_points,
    plan_text: payload.plan_text,
    created_at: formatDateTime(new Date()),
  };
  store.assignment_records.push(row);
  persistLocalStore(store);
  return {
    id: row.id,
    source: row.source,
    comment: row.comment,
    detail: row.detail,
    weak_points: row.weak_points,
    plan_text: row.plan_text,
    created_at: row.created_at,
  };
}

export async function listExamScores(studentId: number): Promise<ScoreRecord[]> {
  const sb = getSupabaseClient();
  if (sb) {
    const { data } = await sb
      .from('exam_scores')
      .select('*')
      .eq('student_id', studentId)
      .order('id', { ascending: true });
    return (data || []).map((r: any) => ({
      id: Number(r.id),
      score: Number(r.score),
      source: r.source || '作业批改',
      created_at: formatDateTime(r.created_at),
    }));
  }
  const store = getLocalStore();
  return store.exam_scores
    .filter((s) => s.student_id === studentId)
    .map((s) => ({
      id: s.id,
      score: s.score,
      source: s.source,
      created_at: formatDateTime(s.created_at),
    }));
}

export async function addExamScore(studentId: number, score: number, source = '作业批改'): Promise<void> {
  const sb = getSupabaseClient();
  if (sb) {
    await sb.from('exam_scores').insert({ student_id: studentId, score, source });
    return;
  }
  const store = getLocalStore();
  store.exam_scores.push({
    id: nextId(store.exam_scores),
    student_id: studentId,
    score,
    source,
    created_at: formatDateTime(new Date()),
  });
  persistLocalStore(store);
}

// ============ 归档讲义 / PDF 报告 ============
export async function addStudentReport(
  studentId: number,
  docType: 'summary' | 'exercise' | 'plan' | 'assignment' | 'report',
  title: string,
  markdownContent: string,
): Promise<PdfItem> {
  const prefixMap: Record<string, string> = {
    summary: '知识讲义',
    exercise: '练习题集',
    plan: '学习计划',
    assignment: '作业批改报告',
    report: '学习报告',
  };
  const now = new Date();
  const stamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(
    now.getDate(),
  ).padStart(2, '0')}_${String(now.getHours()).padStart(2, '0')}${String(
    now.getMinutes(),
  ).padStart(2, '0')}${String(now.getSeconds()).padStart(2, '0')}`;
  const filename = `${prefixMap[docType] || '学习文档'}_${stamp}.pdf`;
  const size_bytes = Buffer.byteLength(markdownContent, 'utf8');

  const sb = getSupabaseClient();
  if (sb) {
    const { data, error } = await sb
      .from('student_reports')
      .insert({
        student_id: studentId,
        filename,
        doc_type: docType,
        title,
        markdown_content: markdownContent,
        size_bytes,
      })
      .select('*')
      .single();
    if (!error && data) {
      return toPdfItem(studentId, data as StudentReportRow);
    }
  }

  const store = getLocalStore();
  const row: StudentReportRow = {
    id: nextId(store.student_reports),
    student_id: studentId,
    filename,
    doc_type: docType,
    title,
    markdown_content: markdownContent,
    size_bytes,
    created_at: formatDateTime(now),
  };
  store.student_reports.push(row);
  persistLocalStore(store);
  return toPdfItem(studentId, row);
}

export async function listStudentReports(studentId: number): Promise<PdfItem[]> {
  const sb = getSupabaseClient();
  if (sb) {
    const { data } = await sb
      .from('student_reports')
      .select('id, student_id, filename, doc_type, title, size_bytes, created_at')
      .eq('student_id', studentId)
      .order('id', { ascending: false })
      .limit(30);
    return (data || []).map((r: any) =>
      toPdfItem(studentId, { ...r, markdown_content: '' } as StudentReportRow),
    );
  }
  const store = getLocalStore();
  return store.student_reports
    .filter((r) => r.student_id === studentId)
    .slice()
    .reverse()
    .map((r) => toPdfItem(studentId, r));
}

export async function getStudentReportByFilename(
  studentId: number,
  filename: string,
): Promise<StudentReportRow | null> {
  const sb = getSupabaseClient();
  if (sb) {
    const { data } = await sb
      .from('student_reports')
      .select('*')
      .eq('student_id', studentId)
      .eq('filename', filename)
      .limit(1)
      .maybeSingle();
    return (data as StudentReportRow) || null;
  }
  const store = getLocalStore();
  return (
    store.student_reports.find(
      (r) => r.student_id === studentId && r.filename === filename,
    ) || null
  );
}

// ============ 教师发布作业/课件 ============
export async function listMaterials(kind?: string): Promise<MaterialItem[]> {
  const sb = getSupabaseClient();
  if (sb) {
    let q = sb
      .from('teacher_materials')
      .select('id, kind, title, filename, size_bytes, note, created_at')
      .order('id', { ascending: false });
    if (kind) q = q.eq('kind', kind);
    const { data } = await q;
    return (data || []).map((m: any) => ({
      id: Number(m.id),
      kind: m.kind,
      title: m.title,
      filename: m.filename,
      note: m.note || '',
      created_at: formatDateTime(m.created_at),
      exists: true,
      size: Number(m.size_bytes || 0),
      download_url: `/api/materials/${m.id}/download`,
    }));
  }
  const store = getLocalStore();
  return store.teacher_materials
    .filter((m) => (!kind ? true : m.kind === kind))
    .slice()
    .reverse()
    .map((m) => ({
      id: m.id,
      kind: m.kind,
      title: m.title,
      filename: m.filename,
      note: m.note || '',
      created_at: formatDateTime(m.created_at),
      exists: true,
      size: m.size_bytes,
      download_url: `/api/materials/${m.id}/download`,
    }));
}

export async function addMaterial(payload: {
  kind: string;
  title: string;
  filename: string;
  mime_type: string;
  size_bytes: number;
  content_base64: string;
  note: string;
}): Promise<MaterialItem> {
  const sb = getSupabaseClient();
  if (sb) {
    const { data, error } = await sb
      .from('teacher_materials')
      .insert(payload)
      .select('id, kind, title, filename, size_bytes, note, created_at')
      .single();
    if (error || !data) throw new Error(error?.message || '发布物料失败');
    return {
      id: Number(data.id),
      kind: data.kind,
      title: data.title,
      filename: data.filename,
      note: data.note || '',
      created_at: formatDateTime(data.created_at),
      exists: true,
      size: Number(data.size_bytes || 0),
      download_url: `/api/materials/${data.id}/download`,
    };
  }
  const store = getLocalStore();
  const row: LocalMaterialRow = {
    id: nextId(store.teacher_materials),
    ...payload,
    created_at: formatDateTime(new Date()),
  };
  store.teacher_materials.push(row);
  persistLocalStore(store);
  return {
    id: row.id,
    kind: row.kind,
    title: row.title,
    filename: row.filename,
    note: row.note,
    created_at: row.created_at,
    exists: true,
    size: row.size_bytes,
    download_url: `/api/materials/${row.id}/download`,
  };
}

export async function getMaterialDownload(
  materialId: number,
): Promise<{ filename: string; mime_type: string; buffer: Buffer } | null> {
  const sb = getSupabaseClient();
  if (sb) {
    const { data } = await sb
      .from('teacher_materials')
      .select('filename, mime_type, content_base64')
      .eq('id', materialId)
      .maybeSingle();
    if (!data) return null;
    return {
      filename: data.filename || 'download',
      mime_type: data.mime_type || 'application/octet-stream',
      buffer: Buffer.from(data.content_base64 || '', 'base64'),
    };
  }
  const store = getLocalStore();
  const m = store.teacher_materials.find((x) => x.id === materialId);
  if (!m) return null;
  return {
    filename: m.filename || 'download',
    mime_type: m.mime_type || 'application/octet-stream',
    buffer: Buffer.from(m.content_base64 || '', 'base64'),
  };
}

export async function deleteMaterial(materialId: number): Promise<boolean> {
  const sb = getSupabaseClient();
  if (sb) {
    const { error } = await sb.from('teacher_materials').delete().eq('id', materialId);
    return !error;
  }
  const store = getLocalStore();
  const before = store.teacher_materials.length;
  store.teacher_materials = store.teacher_materials.filter((m) => m.id !== materialId);
  if (store.teacher_materials.length === before) return false;
  persistLocalStore(store);
  return true;
}

// ============ 聚合视图：学生概览 & 教师驾驶舱 ============
export async function getStudentOverview(studentId: number): Promise<StudentOverview | null> {
  const stu = await getStudentById(studentId);
  if (!stu) return null;

  const [logs, records, scores, plans, pdfs] = await Promise.all([
    getStudyLogs(studentId),
    listAssignmentRecords(studentId),
    listExamScores(studentId),
    listStudyPlans(studentId),
    listStudentReports(studentId),
  ]);

  const stats = computeStatsFromLogs(logs);
  const latestScoreVal = scores.length ? scores[scores.length - 1].score : null;

  return {
    id: stu.id,
    name: stu.name,
    province: stu.province || '',
    gender: stu.gender || '',
    student_no: stu.student_no || '',
    class_name: stu.class_name || '',
    plans: plans.length,
    pdfs: pdfs.length,
    weak_points: stu.weak_points || [],
    assignment_count: records.length,
    last_graded: records[0]?.created_at || '',
    latest_score: latestScoreVal,
    level: latestScoreVal !== null ? gradeLevel(latestScoreVal) : '—',
    ...stats,
  };
}

export async function buildLearningProfile(studentId: number): Promise<string> {
  const overview = await getStudentOverview(studentId);
  if (!overview) return '';
  const records = await listAssignmentRecords(studentId);
  const chats = await loadRecentChats(studentId, 16);
  const userTopics = chats
    .filter((c) => c.role === 'user')
    .slice(-6)
    .map((c) => c.content.replace(/\s+/g, ' ').slice(0, 40));

  if (
    overview.total_days === 0 &&
    overview.weak_points.length === 0 &&
    records.length === 0 &&
    userTopics.length === 0 &&
    overview.latest_score === null
  ) {
    return '';
  }

  const lines = ['【该学生的学情档案（请据此个性化定制学习计划）】'];
  lines.push(
    `- 学习投入：累计 ${overview.total_days} 天 / ${overview.total_hours.toFixed(1)} 小时，当前连续 ${overview.streak} 天，日均 ${Math.round(overview.avg_daily)} 分钟`,
  );
  if (overview.latest_score !== null) {
    lines.push(`- 最新成绩：${Math.round(overview.latest_score)} 分（${overview.level}）`);
  }
  if (overview.weak_points.length) {
    lines.push(`- 薄弱知识点（需重点强化）：${overview.weak_points.join('、')}`);
  }
  if (records[0]?.comment) {
    lines.push(`- 最近一次作业批改点评（${records[0].created_at}）：${records[0].comment.slice(0, 150)}`);
  }
  if (userTopics.length) {
    lines.push(`- 最近关注/提问：${userTopics.join('；')}`);
  }
  return lines.join('\n');
}

export async function getTeacherOverview(): Promise<TeacherOverviewData> {
  const allStudents = await listStudents();
  const rows: StudentOverview[] = [];
  for (const s of allStudents) {
    const ov = await getStudentOverview(s.id);
    if (ov) rows.push(ov);
  }

  const grade_distribution: Record<string, number> = {
    优秀: 0,
    良好: 0,
    及格: 0,
    待提高: 0,
  };
  const province_distribution: Record<string, number> = {};
  const class_distribution: Record<string, number> = {};
  const weakCounter: Record<string, number> = {};

  const scoredVals: number[] = [];
  let totalHours = 0;
  let totalAssignments = 0;

  for (const r of rows) {
    if (r.latest_score !== null) {
      grade_distribution[gradeLevel(r.latest_score)] =
        (grade_distribution[gradeLevel(r.latest_score)] || 0) + 1;
      scoredVals.push(r.latest_score);
    }
    if (r.province) {
      province_distribution[r.province] = (province_distribution[r.province] || 0) + 1;
    }
    const cls = r.class_name || '未分班';
    class_distribution[cls] = (class_distribution[cls] || 0) + 1;
    totalHours += r.total_hours;
    totalAssignments += r.assignment_count;
    for (const w of r.weak_points || []) {
      weakCounter[w] = (weakCounter[w] || 0) + 1;
    }
  }

  const weak_point_stats = Object.entries(weakCounter)
    .map(([topic, count]) => ({ topic, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);

  const graded_count = scoredVals.length;
  const avg_score = graded_count
    ? Math.round((scoredVals.reduce((a, b) => a + b, 0) / graded_count) * 10) / 10
    : null;

  return {
    updated_at: formatDateTime(new Date()),
    summary: {
      total_students: rows.length,
      excellent: grade_distribution['优秀'] || 0,
      good: grade_distribution['良好'] || 0,
      pass: grade_distribution['及格'] || 0,
      improve: grade_distribution['待提高'] || 0,
      graded_count,
      avg_score,
      total_hours: Math.round(totalHours * 10) / 10,
      total_assignments: totalAssignments,
    },
    grade_distribution,
    province_distribution,
    weak_point_stats,
    class_distribution,
    students: rows,
  };
}

export async function getPublicStats(kbDocCount: number) {
  const students = await listStudents();
  const sb = getSupabaseClient();
  let chats = 0;
  let study_logs = 0;
  let graded_scores = 0;
  if (sb) {
    const [c1, c2, c3] = await Promise.all([
      sb.from('chat_history').select('id', { count: 'exact', head: true }),
      sb.from('study_logs').select('id', { count: 'exact', head: true }),
      sb.from('exam_scores').select('id', { count: 'exact', head: true }),
    ]);
    chats = c1.count || 0;
    study_logs = c2.count || 0;
    graded_scores = c3.count || 0;
  } else {
    const store = getLocalStore();
    chats = store.chat_history.length;
    study_logs = store.study_logs.length;
    graded_scores = store.exam_scores.length;
  }
  return {
    students: students.length,
    chats,
    study_logs,
    graded_scores,
    kb_docs: kbDocCount,
    quiz_questions: 75,
    defect_photos: 26,
    ndt_methods: 5,
    intent_types: 9,
  };
}
