"""数据库连接管理 - 默认 SQLite 本地文件，可切 MySQL"""
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, Session
from config import DATABASE_URL, USE_MYSQL

engine = None
SessionLocal = None


def get_engine():
    """获取数据库引擎（懒加载）"""
    global engine
    if engine is None:
        if USE_MYSQL:
            engine = create_engine(
                DATABASE_URL,
                echo=False,
                pool_size=5,
                max_overflow=10,
                pool_recycle=3600,
            )
        else:
            # SQLite：允许多线程访问（Streamlit、CLI 后台都可能用到）
            engine = create_engine(
                DATABASE_URL,
                echo=False,
                connect_args={"check_same_thread": False},
            )
    return engine


def get_session() -> Session:
    """获取数据库会话"""
    global SessionLocal
    if SessionLocal is None:
        SessionLocal = sessionmaker(bind=get_engine())
    return SessionLocal()


def _ensure_student_columns():
    """给 students 表补齐新增列（create_all 不会给旧表加列）。SQLite 幂等迁移。"""
    if USE_MYSQL:
        return  # MySQL 由 init.sql 维护
    from sqlalchemy import text
    new_cols = {
        "province": "VARCHAR(20) DEFAULT ''",
        "gender": "VARCHAR(10) DEFAULT ''",
        "student_no": "VARCHAR(50) DEFAULT ''",
        "class_name": "VARCHAR(50) DEFAULT ''",
    }
    engine = get_engine()
    with engine.connect() as conn:
        existing = {row[1] for row in conn.execute(text("PRAGMA table_info(students)"))}
        for col, ddl in new_cols.items():
            if col not in existing:
                conn.execute(text(f"ALTER TABLE students ADD COLUMN {col} {ddl}"))
        conn.commit()


def init_database():
    """初始化数据库表结构（建表 + 迁移 + 默认学生）"""
    from database.models import Base, Student
    Base.metadata.create_all(bind=get_engine())
    _ensure_student_columns()

    # SQLite 模式下自动建一个默认学生（id=1）
    if not USE_MYSQL:
        session = get_session()
        try:
            if not session.query(Student).filter_by(id=1).first():
                student = Student(
                    id=1,
                    name="同学",
                    major="材料/机械相关专业",
                    grade="本科",
                    learning_style="balanced",
                    weak_points=[],
                )
                session.add(student)
                session.commit()
        finally:
            session.close()
