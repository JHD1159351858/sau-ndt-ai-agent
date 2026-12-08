export type UserRole = 'student' | 'teacher';

export interface AuthUser {
  id: number;
  name: string;
  role: UserRole;
  major?: string;
  grade?: string;
  province?: string;
  gender?: string;
  student_no?: string;
  class_name?: string;
}

export interface RecentDay {
  date: string;
  minutes: number;
  studied: boolean;
}

export interface StudentOverview {
  id: number;
  name: string;
  province: string;
  gender: string;
  student_no: string;
  class_name: string;
  plans: number;
  pdfs: number;
  weak_points: string[];
  assignment_count: number;
  last_graded: string;
  latest_score: number | null;
  level: string;
  total_days: number;
  total_minutes: number;
  total_hours: number;
  streak: number;
  topic_count: number;
  last_active: string;
  avg_daily: number;
  recent7: RecentDay[];
}

export interface AssignmentRecord {
  id: number;
  source: string;
  comment: string;
  detail: string;
  weak_points: string[];
  plan_text: string;
  created_at: string;
}

export interface PdfItem {
  filename: string;
  size: number;
  updated_at: string;
  url: string;
  download_url: string;
}

export interface ScoreRecord {
  id: number;
  score: number;
  source: string;
  created_at: string;
}

export interface StudyLogItem {
  date: string;
  topic: string;
  duration: number;
}

export interface StudyPlanItem {
  id: number;
  title: string;
  goal: string;
  start_date: string;
  end_date: string;
  status: string;
  created_at: string;
}

export interface MaterialItem {
  id: number;
  kind: 'assignment' | 'lecture' | string;
  title: string;
  filename: string;
  filepath?: string;
  note: string;
  created_at: string;
  exists?: boolean;
  size?: number;
  download_url?: string;
}

export interface StudentDashboardData {
  student: AuthUser;
  overview: StudentOverview;
  logs: StudyLogItem[];
  scores: ScoreRecord[];
  plans: StudyPlanItem[];
  latest_plan_text: string;
  assignments: AssignmentRecord[];
  pdfs: PdfItem[];
  materials: MaterialItem[];
}

export interface ChatMessage {
  id?: string;
  role: 'user' | 'assistant';
  content: string;
  intent?: string;
  pdf?: PdfItem | null;
  timestamp?: string;
}

export interface KbOverview {
  loaded: boolean;
  total: number;
  by_category: Record<string, number>;
  docs: {
    filename: string;
    category: string;
    is_exercise: boolean;
    char_count: number;
    preview: string;
  }[];
  all_files: {
    filename: string;
    category: string;
    ext: string;
    size: number;
    indexed: boolean;
  }[];
}

export interface KbSearchResult {
  filename: string;
  category: string;
  snippet: string;
  score: number;
}

export interface TeacherOverviewData {
  updated_at: string;
  summary: {
    total_students: number;
    excellent: number;
    good: number;
    pass: number;
    improve: number;
    graded_count: number;
    avg_score: number | null;
    total_hours: number;
    total_assignments: number;
  };
  grade_distribution: Record<string, number>;
  province_distribution: Record<string, number>;
  weak_point_stats: { topic: string; count: number }[];
  class_distribution: Record<string, number>;
  students: StudentOverview[];
}

export interface TeacherStudentDetail {
  student: StudentOverview;
  assignments: AssignmentRecord[];
  pdfs: PdfItem[];
  scores: ScoreRecord[];
}
