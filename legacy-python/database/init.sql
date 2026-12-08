-- NDT智能学伴Agent 数据库初始化脚本
-- 创建数据库
CREATE DATABASE IF NOT EXISTS ndt_study_agent
    DEFAULT CHARACTER SET utf8mb4
    DEFAULT COLLATE utf8mb4_unicode_ci;

USE ndt_study_agent;

-- 学生信息表
CREATE TABLE IF NOT EXISTS students (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(50) NOT NULL COMMENT '学生姓名',
    major VARCHAR(100) DEFAULT '' COMMENT '专业',
    grade VARCHAR(20) DEFAULT '' COMMENT '年级',
    province VARCHAR(20) DEFAULT '' COMMENT '省份籍贯',
    gender VARCHAR(10) DEFAULT '' COMMENT '性别',
    student_no VARCHAR(50) DEFAULT '' COMMENT '学号',
    class_name VARCHAR(50) DEFAULT '' COMMENT '班级',
    learning_style VARCHAR(50) DEFAULT 'balanced' COMMENT '学习风格: concise/detailed/example',
    weak_points JSON DEFAULT NULL COMMENT '薄弱知识点列表',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='学生信息表';

-- 学习计划表
CREATE TABLE IF NOT EXISTS study_plans (
    id INT AUTO_INCREMENT PRIMARY KEY,
    student_id INT NOT NULL,
    title VARCHAR(200) NOT NULL COMMENT '计划标题',
    goal TEXT COMMENT '学习目标',
    start_date VARCHAR(20) COMMENT '开始日期',
    end_date VARCHAR(20) COMMENT '结束日期',
    status VARCHAR(20) DEFAULT 'active' COMMENT '状态: active/completed/paused',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='学习计划表';

-- 计划任务表
CREATE TABLE IF NOT EXISTS plan_tasks (
    id INT AUTO_INCREMENT PRIMARY KEY,
    plan_id INT NOT NULL,
    chapter VARCHAR(100) DEFAULT '' COMMENT '章节',
    topic VARCHAR(200) NOT NULL COMMENT '知识点/任务',
    estimated_hours FLOAT DEFAULT 1.0 COMMENT '预计学习时长(小时)',
    deadline VARCHAR(20) DEFAULT '' COMMENT '截止日期',
    status VARCHAR(20) DEFAULT 'pending' COMMENT '状态: pending/in_progress/completed',
    completed_at DATETIME DEFAULT NULL COMMENT '完成时间',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (plan_id) REFERENCES study_plans(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='计划任务表';

-- 学习记录表
CREATE TABLE IF NOT EXISTS study_logs (
    id INT AUTO_INCREMENT PRIMARY KEY,
    student_id INT NOT NULL,
    date VARCHAR(20) NOT NULL COMMENT '学习日期',
    topic VARCHAR(200) DEFAULT '' COMMENT '学习主题',
    duration_minutes INT DEFAULT 0 COMMENT '学习时长(分钟)',
    completion_rate FLOAT DEFAULT 0.0 COMMENT '完成度 0-1',
    notes TEXT COMMENT '学习笔记',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='学习记录表';

-- 成就表
CREATE TABLE IF NOT EXISTS achievements (
    id INT AUTO_INCREMENT PRIMARY KEY,
    student_id INT NOT NULL,
    title VARCHAR(100) NOT NULL COMMENT '成就标题',
    description VARCHAR(500) DEFAULT '' COMMENT '成就描述',
    icon VARCHAR(10) DEFAULT '🏆' COMMENT '成就图标',
    achieved_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='成就表';

-- 成绩表（作业批改自动打分）
CREATE TABLE IF NOT EXISTS exam_scores (
    id INT AUTO_INCREMENT PRIMARY KEY,
    student_id INT NOT NULL,
    score FLOAT DEFAULT 0.0 COMMENT '得分 0-100',
    source VARCHAR(200) DEFAULT '' COMMENT '来源(作业名)',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='成绩表';

-- 对话历史表
CREATE TABLE IF NOT EXISTS chat_history (
    id INT AUTO_INCREMENT PRIMARY KEY,
    student_id INT NOT NULL,
    role VARCHAR(20) NOT NULL COMMENT '角色: user/assistant',
    content TEXT NOT NULL COMMENT '对话内容',
    intent_type VARCHAR(30) DEFAULT 'chat' COMMENT '意图类型',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='对话历史表';
