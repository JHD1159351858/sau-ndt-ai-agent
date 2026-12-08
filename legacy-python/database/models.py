"""数据库ORM模型定义"""
from datetime import datetime
from sqlalchemy import Column, Integer, String, Text, DateTime, Float, ForeignKey, JSON
from sqlalchemy.orm import declarative_base, relationship

Base = declarative_base()


class Student(Base):
    """学生信息表"""
    __tablename__ = "students"

    id = Column(Integer, primary_key=True, autoincrement=True)
    name = Column(String(50), nullable=False, comment="学生姓名")
    major = Column(String(100), default="", comment="专业")
    grade = Column(String(20), default="", comment="年级")
    province = Column(String(20), default="", comment="省份籍贯")
    gender = Column(String(10), default="", comment="性别")
    student_no = Column(String(50), default="", comment="学号")
    class_name = Column(String(50), default="", comment="班级")
    learning_style = Column(String(50), default="balanced", comment="学习风格: concise/detailed/example")
    weak_points = Column(JSON, default=list, comment="薄弱知识点列表")
    created_at = Column(DateTime, default=datetime.now, comment="创建时间")

    # 关联
    plans = relationship("StudyPlan", back_populates="student", cascade="all, delete-orphan")
    logs = relationship("StudyLog", back_populates="student", cascade="all, delete-orphan")
    achievements = relationship("Achievement", back_populates="student", cascade="all, delete-orphan")
    chats = relationship("ChatHistory", back_populates="student", cascade="all, delete-orphan")
    assignment_records = relationship(
        "AssignmentRecord", back_populates="student", cascade="all, delete-orphan"
    )
    exam_scores = relationship(
        "ExamScore", back_populates="student", cascade="all, delete-orphan"
    )

    def __repr__(self):
        return f"<Student(id={self.id}, name='{self.name}')>"


class StudyPlan(Base):
    """学习计划表"""
    __tablename__ = "study_plans"

    id = Column(Integer, primary_key=True, autoincrement=True)
    student_id = Column(Integer, ForeignKey("students.id"), nullable=False)
    title = Column(String(200), nullable=False, comment="计划标题")
    goal = Column(Text, default="", comment="学习目标")
    start_date = Column(String(20), comment="开始日期")
    end_date = Column(String(20), comment="结束日期")
    status = Column(String(20), default="active", comment="状态: active/completed/paused")
    created_at = Column(DateTime, default=datetime.now)

    student = relationship("Student", back_populates="plans")
    tasks = relationship("PlanTask", back_populates="plan", cascade="all, delete-orphan")

    def __repr__(self):
        return f"<StudyPlan(id={self.id}, title='{self.title}')>"


class PlanTask(Base):
    """计划任务表"""
    __tablename__ = "plan_tasks"

    id = Column(Integer, primary_key=True, autoincrement=True)
    plan_id = Column(Integer, ForeignKey("study_plans.id"), nullable=False)
    chapter = Column(String(100), default="", comment="章节")
    topic = Column(String(200), nullable=False, comment="知识点/任务")
    estimated_hours = Column(Float, default=1.0, comment="预计学习时长(小时)")
    deadline = Column(String(20), default="", comment="截止日期")
    status = Column(String(20), default="pending", comment="状态: pending/in_progress/completed")
    completed_at = Column(DateTime, nullable=True, comment="完成时间")
    created_at = Column(DateTime, default=datetime.now)

    plan = relationship("StudyPlan", back_populates="tasks")

    def __repr__(self):
        return f"<PlanTask(id={self.id}, topic='{self.topic}')>"


class StudyLog(Base):
    """学习记录表"""
    __tablename__ = "study_logs"

    id = Column(Integer, primary_key=True, autoincrement=True)
    student_id = Column(Integer, ForeignKey("students.id"), nullable=False)
    date = Column(String(20), nullable=False, comment="学习日期")
    topic = Column(String(200), default="", comment="学习主题")
    duration_minutes = Column(Integer, default=0, comment="学习时长(分钟)")
    completion_rate = Column(Float, default=0.0, comment="完成度 0-1")
    notes = Column(Text, default="", comment="学习笔记")
    created_at = Column(DateTime, default=datetime.now)

    student = relationship("Student", back_populates="logs")

    def __repr__(self):
        return f"<StudyLog(id={self.id}, date='{self.date}', topic='{self.topic}')>"


class Achievement(Base):
    """成就表"""
    __tablename__ = "achievements"

    id = Column(Integer, primary_key=True, autoincrement=True)
    student_id = Column(Integer, ForeignKey("students.id"), nullable=False)
    title = Column(String(100), nullable=False, comment="成就标题")
    description = Column(String(500), default="", comment="成就描述")
    icon = Column(String(10), default="🏆", comment="成就图标")
    achieved_at = Column(DateTime, default=datetime.now)

    student = relationship("Student", back_populates="achievements")

    def __repr__(self):
        return f"<Achievement(id={self.id}, title='{self.title}')>"


class AssignmentRecord(Base):
    """作业批改记录表 - 每次作业批改的留痕，供教师端查看"""
    __tablename__ = "assignment_records"

    id = Column(Integer, primary_key=True, autoincrement=True)
    student_id = Column(Integer, ForeignKey("students.id"), nullable=False)
    source = Column(String(200), default="", comment="作业来源文件名")
    comment = Column(Text, default="", comment="课堂点评")
    detail = Column(Text, default="", comment="详细批改（Markdown）")
    weak_points = Column(JSON, default=list, comment="本次诊断出的薄弱知识点")
    plan_text = Column(Text, default="", comment="本次根据薄弱点生成的学习计划正文")
    created_at = Column(DateTime, default=datetime.now)

    student = relationship("Student", back_populates="assignment_records")

    def __repr__(self):
        return f"<AssignmentRecord(id={self.id}, student_id={self.student_id}, source='{self.source}')>"


class ExamScore(Base):
    """成绩表 - 由作业批改自动打分产生，用于分级统计与地图可视化"""
    __tablename__ = "exam_scores"

    id = Column(Integer, primary_key=True, autoincrement=True)
    student_id = Column(Integer, ForeignKey("students.id"), nullable=False)
    score = Column(Float, default=0.0, comment="得分 0-100")
    source = Column(String(200), default="", comment="来源（作业名）")
    created_at = Column(DateTime, default=datetime.now)

    student = relationship("Student", back_populates="exam_scores")

    def __repr__(self):
        return f"<ExamScore(id={self.id}, student_id={self.student_id}, score={self.score})>"


class TeacherMaterial(Base):
    """教师发布的作业/课件表 - 全班共享，学生可下载"""
    __tablename__ = "teacher_materials"

    id = Column(Integer, primary_key=True, autoincrement=True)
    kind = Column(String(20), default="assignment", comment="类型: assignment(作业)/lecture(课件)")
    title = Column(String(200), nullable=False, comment="标题")
    filename = Column(String(255), default="", comment="原始文件名")
    filepath = Column(String(500), default="", comment="存储路径")
    note = Column(Text, default="", comment="说明/备注")
    created_at = Column(DateTime, default=datetime.now)

    def __repr__(self):
        return f"<TeacherMaterial(id={self.id}, kind='{self.kind}', title='{self.title}')>"


class ChatHistory(Base):
    """对话历史表"""
    __tablename__ = "chat_history"

    id = Column(Integer, primary_key=True, autoincrement=True)
    student_id = Column(Integer, ForeignKey("students.id"), nullable=False)
    role = Column(String(20), nullable=False, comment="角色: user/assistant")
    content = Column(Text, nullable=False, comment="对话内容")
    intent_type = Column(String(30), default="chat", comment="意图类型")
    created_at = Column(DateTime, default=datetime.now)

    student = relationship("Student", back_populates="chats")

    def __repr__(self):
        return f"<ChatHistory(id={self.id}, role='{self.role}')>"
