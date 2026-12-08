import type {
  AuthUser,
  ChatMessage,
  KbOverview,
  KbSearchResult,
  MaterialItem,
  PdfItem,
  StudentDashboardData,
  TeacherOverviewData,
  TeacherStudentDetail,
  AssignmentRecord,
} from './types';

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, options);
  if (!res.ok) {
    let detail = `请求失败 (${res.status})`;
    try {
      const data = await res.json();
      if (data?.detail) detail = typeof data.detail === 'string' ? data.detail : JSON.stringify(data.detail);
    } catch {
      // ignore
    }
    throw new Error(detail);
  }
  return res.json() as Promise<T>;
}

export const api = {
  getPublicStats: () =>
    request<{
      students: number;
      chats: number;
      study_logs: number;
      graded_scores: number;
      kb_docs: number;
      quiz_questions: number;
      defect_photos: number;
      ndt_methods: number;
      intent_types: number;
    }>('/api/public/stats'),

  getProvinces: () => request<{ provinces: string[] }>('/api/meta/provinces'),

  getQuickStudents: () =>
    request<{ students: { id: number; name: string; class_name: string; province: string }[] }>(
      '/api/students/quick-list',
    ),

  login: (role: 'student' | 'teacher', name = '') =>
    request<AuthUser>('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ role, name }),
    }),

  getStudentDashboard: (studentId: number) =>
    request<StudentDashboardData>(`/api/student/${studentId}/dashboard`),

  updateProfile: (
    studentId: number,
    payload: {
      province?: string;
      gender?: string;
      student_no?: string;
      class_name?: string;
      major?: string;
      grade?: string;
    },
  ) =>
    request<{ student: AuthUser }>(`/api/student/${studentId}/profile`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),

  checkin: (studentId: number, payload: { topic: string; duration: number; notes?: string }) =>
    request<{ success: boolean; date: string; topic: string; duration: number; stats: any }>(
      `/api/student/${studentId}/checkin`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      },
    ),

  getChatHistory: (studentId: number) =>
    request<{ messages: ChatMessage[] }>(`/api/student/${studentId}/chat/history`),

  clearChatHistory: (studentId: number) =>
    request<{ success: boolean }>(`/api/student/${studentId}/chat/history?clear_db=true`, {
      method: 'DELETE',
    }),

  sendChat: (studentId: number, message: string) =>
    request<{ reply: string; intent: string; pdf: PdfItem | null; timestamp: string }>(
      `/api/student/${studentId}/chat`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message }),
      },
    ),

  gradeAssignment: (studentId: number, file: File) => {
    const fd = new FormData();
    fd.append('file', file);
    return request<{
      success: boolean;
      filename: string;
      reply: string;
      score: number | null;
      record: AssignmentRecord | null;
      pdf: PdfItem | null;
    }>(`/api/student/${studentId}/assignments/grade`, {
      method: 'POST',
      body: fd,
    });
  },

  getKbOverview: () => request<KbOverview>('/api/kb/overview'),

  searchKb: (q: string) =>
    request<{ results: KbSearchResult[] }>(`/api/kb/search?q=${encodeURIComponent(q)}`),

  rebuildKb: () =>
    request<{ success: boolean; total: number }>('/api/kb/rebuild', { method: 'POST' }),

  getMaterials: (kind?: string) =>
    request<{ materials: MaterialItem[] }>(
      kind ? `/api/materials?kind=${encodeURIComponent(kind)}` : '/api/materials',
    ),

  publishMaterial: (payload: { kind: string; title: string; note: string; file: File }) => {
    const fd = new FormData();
    fd.append('kind', payload.kind);
    fd.append('title', payload.title);
    fd.append('note', payload.note);
    fd.append('file', payload.file);
    return request<{ success: boolean; material: any }>('/api/teacher/materials', {
      method: 'POST',
      body: fd,
    });
  },

  deleteMaterial: (materialId: number) =>
    request<{ success: boolean }>(`/api/teacher/materials/${materialId}`, { method: 'DELETE' }),

  getTeacherOverview: () => request<TeacherOverviewData>('/api/teacher/overview'),

  getTeacherStudentDetail: (studentId: number) =>
    request<TeacherStudentDetail>(`/api/teacher/student/${studentId}`),
};

export function formatBytes(bytes?: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
