-- ============================================================
-- 无损探伤 AI 智能体 (SAU NDT Copilot v3.0) - Supabase PostgreSQL Schema
-- 在 Supabase Dashboard -> SQL Editor 中执行即可完成全部建表
-- ============================================================

-- 1. 学生信息表
create table if not exists public.students (
  id bigserial primary key,
  name varchar(50) not null,
  major varchar(100) default '材料/机械相关专业',
  grade varchar(20) default '本科',
  province varchar(20) default '',
  gender varchar(10) default '',
  student_no varchar(50) default '',
  class_name varchar(50) default '',
  learning_style varchar(50) default 'balanced',
  weak_points jsonb default '[]'::jsonb,
  created_at timestamptz default now()
);

create index if not exists idx_students_name on public.students (name);

-- 2. 学习计划表
create table if not exists public.study_plans (
  id bigserial primary key,
  student_id bigint not null references public.students(id) on delete cascade,
  title varchar(200) not null,
  goal text default '',
  start_date varchar(20) default '',
  end_date varchar(20) default '',
  status varchar(20) default 'active',
  created_at timestamptz default now()
);

create index if not exists idx_study_plans_student on public.study_plans (student_id, created_at desc);

-- 3. 计划任务表
create table if not exists public.plan_tasks (
  id bigserial primary key,
  plan_id bigint not null references public.study_plans(id) on delete cascade,
  chapter varchar(100) default '',
  topic varchar(200) not null,
  estimated_hours double precision default 1.0,
  deadline varchar(20) default '',
  status varchar(20) default 'pending',
  completed_at timestamptz,
  created_at timestamptz default now()
);

-- 4. 学习打卡记录表
create table if not exists public.study_logs (
  id bigserial primary key,
  student_id bigint not null references public.students(id) on delete cascade,
  date varchar(20) not null,
  topic varchar(200) default '',
  duration_minutes integer default 0,
  completion_rate double precision default 1.0,
  notes text default '',
  created_at timestamptz default now()
);

create index if not exists idx_study_logs_student_date on public.study_logs (student_id, date);

-- 5. 成就徽章表
create table if not exists public.achievements (
  id bigserial primary key,
  student_id bigint not null references public.students(id) on delete cascade,
  title varchar(100) not null,
  description varchar(500) default '',
  icon varchar(16) default '🏆',
  achieved_at timestamptz default now()
);

-- 6. 作业批改记录表
create table if not exists public.assignment_records (
  id bigserial primary key,
  student_id bigint not null references public.students(id) on delete cascade,
  source varchar(200) default '',
  comment text default '',
  detail text default '',
  weak_points jsonb default '[]'::jsonb,
  plan_text text default '',
  created_at timestamptz default now()
);

create index if not exists idx_assignment_records_student on public.assignment_records (student_id, created_at desc);

-- 7. 成绩表
create table if not exists public.exam_scores (
  id bigserial primary key,
  student_id bigint not null references public.students(id) on delete cascade,
  score double precision default 0,
  source varchar(200) default '作业批改',
  created_at timestamptz default now()
);

create index if not exists idx_exam_scores_student on public.exam_scores (student_id, created_at desc);

-- 8. 教师发布作业/课件表（支持直接存储在数据库中，适配 Serverless 无盘部署）
create table if not exists public.teacher_materials (
  id bigserial primary key,
  kind varchar(20) default 'assignment',
  title varchar(200) not null,
  filename varchar(255) default '',
  mime_type varchar(120) default 'application/octet-stream',
  size_bytes integer default 0,
  content_base64 text default '',
  note text default '',
  created_at timestamptz default now()
);

-- 9. 对话历史表
create table if not exists public.chat_history (
  id bigserial primary key,
  student_id bigint not null references public.students(id) on delete cascade,
  role varchar(20) not null,
  content text not null,
  intent_type varchar(30) default 'chat',
  created_at timestamptz default now()
);

create index if not exists idx_chat_history_student on public.chat_history (student_id, id desc);

-- 10. 自动归档讲义/批改报告文档表（替代本地 output/*.pdf，支持 Serverless 云端预览与导出 PDF）
create table if not exists public.student_reports (
  id bigserial primary key,
  student_id bigint not null references public.students(id) on delete cascade,
  filename varchar(255) not null,
  doc_type varchar(30) default 'summary',
  title varchar(255) default '',
  markdown_content text not null,
  size_bytes integer default 0,
  created_at timestamptz default now()
);

create index if not exists idx_student_reports_student on public.student_reports (student_id, created_at desc);

-- 默认示例班级数据（幂等插入，便于首次初始化体验）
insert into public.students (name, province, class_name, major, grade, weak_points)
select v.name, v.province, v.class_name, '材料/机械相关专业', '本科', v.weak_points::jsonb
from (values
  ('张伟', '广东', '无损2201', '[]'),
  ('李娜', '广东', '无损2201', '[]'),
  ('王强', '四川', '无损2201', '["超声检测声阻抗计算"]'),
  ('刘洋', '四川', '无损2202', '[]'),
  ('陈静', '江苏', '无损2202', '["磁粉检测中心导体法"]'),
  ('赵磊', '山东', '无损2202', '["射线底片质量评价", "缺陷定量方法"]'),
  ('孙丽', '浙江', '无损2201', '[]'),
  ('周杰', '湖南', '无损2202', '["涡流趋肤深度计算"]'),
  ('吴敏', '北京', '无损2201', '[]'),
  ('郑浩', '广东', '无损2202', '[]'),
  ('张三', '辽宁', '无损2201', '["超声波类型", "射线检测分类", "磁粉检测方法"]')
) as v(name, province, class_name, weak_points)
where not exists (select 1 from public.students s where s.name = v.name);
