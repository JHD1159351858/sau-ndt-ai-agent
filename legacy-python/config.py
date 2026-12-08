import os
from dotenv import load_dotenv

load_dotenv()

# ============ DeepSeek API 配置 ============
DEEPSEEK_API_KEY = os.getenv("DEEPSEEK_API_KEY", "")
DEEPSEEK_BASE_URL = os.getenv("DEEPSEEK_BASE_URL", "https://api.deepseek.com")

# ============ 路径配置 ============
BASE_DIR = os.path.dirname(os.path.abspath(__file__))

OUTPUT_DIR = os.path.join(BASE_DIR, "output")
os.makedirs(OUTPUT_DIR, exist_ok=True)


def _safe_name(name: str) -> str:
    """清洗姓名中的文件系统非法字符，用于目录命名。"""
    name = (name or "").strip() or "未命名"
    for ch in r'\/:*?"<>|':
        name = name.replace(ch, "_")
    return name


def student_output_dir(student_id, name: str = "", create: bool = True) -> str:
    """返回某学生专属的 PDF 输出目录：output/<id>_<姓名>/。

    create=True 时自动创建目录；create=False 仅返回路径（供统计文件数等只读场景）。
    """
    folder = f"{student_id}_{_safe_name(name)}"
    path = os.path.join(OUTPUT_DIR, folder)
    if create:
        os.makedirs(path, exist_ok=True)
    return path


DATA_DIR = os.path.join(BASE_DIR, "data")
os.makedirs(DATA_DIR, exist_ok=True)

KB_DIR = os.path.join(BASE_DIR, "knowledge_base")

# 教师发布的作业/课件存储目录
MATERIALS_DIR = os.path.join(BASE_DIR, "materials")
os.makedirs(MATERIALS_DIR, exist_ok=True)


def material_dir(kind: str = "assignment", create: bool = True) -> str:
    """返回教师发布物料的存储子目录：materials/assignments 或 materials/lectures。"""
    sub = "lectures" if kind == "lecture" else "assignments"
    path = os.path.join(MATERIALS_DIR, sub)
    if create:
        os.makedirs(path, exist_ok=True)
    return path

# ============ 数据库配置 ============
# 默认使用 SQLite 文件模式，零配置启动；
# 如需切到 MySQL，在 .env 里设置 USE_MYSQL=1 并填好 DB_* 变量。
USE_MYSQL = os.getenv("USE_MYSQL", "0") == "1"

if USE_MYSQL:
    DB_HOST = os.getenv("DB_HOST", "localhost")
    DB_PORT = int(os.getenv("DB_PORT", "3306"))
    DB_USER = os.getenv("DB_USER", "root")
    DB_PASSWORD = os.getenv("DB_PASSWORD", "")
    DB_NAME = os.getenv("DB_NAME", "ndt_study_agent")
    DATABASE_URL = (
        f"mysql+pymysql://{DB_USER}:{DB_PASSWORD}@{DB_HOST}:{DB_PORT}/{DB_NAME}?charset=utf8mb4"
    )
else:
    SQLITE_PATH = os.path.join(DATA_DIR, "ndt_study.db")
    # 注意 SQLite 路径在 Windows 下的格式：sqlite:///C:/.../ndt_study.db
    DATABASE_URL = f"sqlite:///{SQLITE_PATH.replace(os.sep, '/')}"

# ============ 语音配置 ============
VOICE_ENABLED = os.getenv("VOICE_ENABLED", "1") == "1"
TTS_ENABLED = os.getenv("TTS_ENABLED", "1") == "1"
TTS_SPEED = int(os.getenv("TTS_SPEED", "180"))  # 语速（字/分钟），默认180

# Whisper 语音识别模型：tiny/base/small/medium/large
# small 中文准确率明显优于 tiny，medium 更准但慢。默认 small 平衡准确率和速度
WHISPER_MODEL = os.getenv("WHISPER_MODEL", "small")

# 领域词汇提示，引导 Whisper 偏向无损检测专业术语，提升识别准确率
NDT_SPEECH_PROMPT = (
    "以下是无损检测概论课程的对话，涉及超声检测、射线检测、磁粉检测、"
    "渗透检测、涡流检测、缺陷、探伤、声波、回波、衰减、灵敏度、分辨率、"
    "探头、试块、标准、灵敏度、缺陷定位、学习计划、练习题等专业术语。"
)

# ============ Agent 系统提示词 ============
SYSTEM_PROMPT = """你是一个专业的无损检测概论课程智能学伴，名叫"无损探伤Ai智能体"。
你的职责是为大学生提供个性化的学习陪伴与支持。

你的专业领域包括：
- 超声检测（UT）
- 射线检测（RT）
- 磁粉检测（MT）
- 渗透检测（PT）
- 涡流检测（ET）
- 无损检测基础理论
- 无损检测标准与规范
- 无损检测应用案例

你的教学风格：
1. 耐心、友好、鼓励式教学
2. 先引导思考，再给出答案
3. 善于用类比和实例帮助理解
4. 根据学生水平调整讲解深度
"""
