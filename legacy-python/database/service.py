"""数据访问层 - 学生信息、学习统计、全班概览的统一查询入口

Web / CLI / 各功能模块共用，避免到处写裸 query。
所有统计基于 StudyLog 表按 student_id 过滤，实现多学生数据隔离。
"""
from datetime import datetime, timedelta

from database.connection import get_session
from database.models import (
    Student, StudyLog, StudyPlan, AssignmentRecord, TeacherMaterial, ChatHistory,
    ExamScore,
)


# 中国省级行政区（用于学生籍贯下拉与地图匹配，名称与 echarts 中国地图一致）
PROVINCES = [
    "北京", "天津", "河北", "山西", "内蒙古", "辽宁", "吉林", "黑龙江",
    "上海", "江苏", "浙江", "安徽", "福建", "江西", "山东", "河南",
    "湖北", "湖南", "广东", "广西", "海南", "重庆", "四川", "贵州",
    "云南", "西藏", "陕西", "甘肃", "青海", "宁夏", "新疆", "台湾",
    "香港", "澳门",
]


def _student_dict(s) -> dict:
    """统一的学生信息序列化。"""
    return {
        "id": s.id, "name": s.name, "major": s.major, "grade": s.grade,
        "province": s.province or "", "gender": s.gender or "",
        "student_no": s.student_no or "", "class_name": s.class_name or "",
    }


def get_or_create_student(name: str) -> dict:
    """按姓名查找学生，不存在则新建。返回学生信息 dict。"""
    name = (name or "").strip()
    if not name:
        name = "同学"

    session = get_session()
    try:
        student = session.query(Student).filter_by(name=name).first()
        if not student:
            student = Student(
                name=name,
                major="材料/机械相关专业",
                grade="本科",
                learning_style="balanced",
                weak_points=[],
            )
            session.add(student)
            session.commit()
            session.refresh(student)
        return _student_dict(student)
    finally:
        session.close()


def list_students() -> list:
    """返回所有学生（教师端用）。"""
    session = get_session()
    try:
        students = session.query(Student).order_by(Student.created_at).all()
        return [_student_dict(s) for s in students]
    finally:
        session.close()


def find_student_by_name(name: str):
    """按姓名查学生，找不到返回 None。"""
    name = (name or "").strip()
    if not name:
        return None
    session = get_session()
    try:
        s = session.query(Student).filter_by(name=name).first()
        return _student_dict(s) if s else None
    finally:
        session.close()


def update_student_profile(student_id: int, **fields) -> bool:
    """更新学生个人信息（省份/性别/学号/班级/专业/年级）。"""
    allowed = {"province", "gender", "student_no", "class_name", "major", "grade"}
    session = get_session()
    try:
        s = session.query(Student).filter_by(id=student_id).first()
        if not s:
            return False
        for k, v in fields.items():
            if k in allowed and v is not None:
                setattr(s, k, v)
        session.commit()
        return True
    finally:
        session.close()


def get_logs(student_id: int) -> list:
    """读取某学生的全部打卡记录，统一为 dict 列表（按日期升序）。"""
    session = get_session()
    try:
        rows = (
            session.query(StudyLog)
            .filter_by(student_id=student_id)
            .order_by(StudyLog.date)
            .all()
        )
        return [
            {
                "date": r.date,
                "topic": r.topic or "",
                "duration": r.duration_minutes or 0,
            }
            for r in rows
        ]
    finally:
        session.close()


def compute_streak(logs: list) -> int:
    """根据打卡记录计算连续学习天数。"""
    if not logs:
        return 0

    dates = sorted({log["date"] for log in logs}, reverse=True)
    today = datetime.now().strftime("%Y-%m-%d")
    yesterday = (datetime.now() - timedelta(days=1)).strftime("%Y-%m-%d")

    # 今天或昨天必须有打卡，否则连续中断
    if dates[0] != today and dates[0] != yesterday:
        return 0

    streak = 1
    for i in range(len(dates) - 1):
        curr = datetime.strptime(dates[i], "%Y-%m-%d")
        prev = datetime.strptime(dates[i + 1], "%Y-%m-%d")
        if (curr - prev).days == 1:
            streak += 1
        else:
            break
    return streak


def compute_stats(student_id: int, logs: list = None) -> dict:
    """从打卡记录计算学习统计。logs 可传入以复用，否则自动查询。"""
    if logs is None:
        logs = get_logs(student_id)

    total_days = len({log["date"] for log in logs})
    total_minutes = sum(log.get("duration", 0) for log in logs)
    total_hours = total_minutes / 60 if total_minutes else 0.0
    streak = compute_streak(logs)
    topic_count = len({log["topic"] for log in logs if log.get("topic")})
    last_active = max((log["date"] for log in logs), default="")
    avg_daily = (total_minutes / total_days) if total_days else 0

    # 最近 7 天
    recent7 = []
    for i in range(6, -1, -1):
        date = (datetime.now() - timedelta(days=i)).strftime("%Y-%m-%d")
        day_minutes = sum(l.get("duration", 0) for l in logs if l["date"] == date)
        recent7.append({"date": date, "minutes": day_minutes, "studied": day_minutes > 0})

    return {
        "total_days": total_days,
        "total_minutes": total_minutes,
        "total_hours": total_hours,
        "streak": streak,
        "topic_count": topic_count,
        "last_active": last_active,
        "avg_daily": avg_daily,
        "recent7": recent7,
    }


def _count_pdfs(student_id: int, name: str) -> int:
    """统计某学生已生成的 PDF 数量。"""
    import os
    import glob
    from config import student_output_dir

    try:
        d = student_output_dir(student_id, name, create=False)
        if not os.path.isdir(d):
            return 0
        return len(glob.glob(os.path.join(d, "*.pdf")))
    except Exception:
        return 0


def _count_plans(student_id: int) -> int:
    """统计某学生的学习计划数量。"""
    session = get_session()
    try:
        return session.query(StudyPlan).filter_by(student_id=student_id).count()
    finally:
        session.close()


def get_weak_points(student_id: int) -> list:
    """读取学生当前的薄弱知识点列表。"""
    session = get_session()
    try:
        s = session.query(Student).filter_by(id=student_id).first()
        return list(s.weak_points or []) if s else []
    finally:
        session.close()


def list_assignment_records(student_id: int) -> list:
    """读取某学生的全部作业批改记录（最新在前）。"""
    session = get_session()
    try:
        rows = (
            session.query(AssignmentRecord)
            .filter_by(student_id=student_id)
            .order_by(AssignmentRecord.created_at.desc())
            .all()
        )
        return [
            {
                "id": r.id,
                "source": r.source,
                "comment": r.comment,
                "detail": r.detail,
                "weak_points": list(r.weak_points or []),
                "plan_text": r.plan_text or "",
                "created_at": r.created_at.strftime("%Y-%m-%d %H:%M") if r.created_at else "",
            }
            for r in rows
        ]
    finally:
        session.close()


def latest_plan_text(student_id: int) -> str:
    """取该学生最近一次批改时生成的学习计划正文。"""
    records = list_assignment_records(student_id)
    for r in records:
        if r["plan_text"]:
            return r["plan_text"]
    return ""


# ---------- 成绩与分级 ----------

# 分级阈值：优秀≥90 / 良好80-89 / 及格60-79 / 待提高<60
GRADE_LEVELS = ["优秀", "良好", "及格", "待提高"]


def grade_level(score) -> str:
    """按分数返回等级。"""
    if score is None:
        return "待提高"
    if score >= 90:
        return "优秀"
    if score >= 80:
        return "良好"
    if score >= 60:
        return "及格"
    return "待提高"


def add_exam_score(student_id: int, score, source: str = "作业批改"):
    """新增一条成绩（作业批改自动打分）。"""
    if not student_id or score is None:
        return
    session = get_session()
    try:
        session.add(ExamScore(student_id=student_id, score=float(score), source=source))
        session.commit()
    except Exception:
        pass
    finally:
        session.close()


def latest_score(student_id: int):
    """取该生最新一次成绩；无则返回 None。"""
    if not student_id:
        return None
    session = get_session()
    try:
        r = (
            session.query(ExamScore)
            .filter_by(student_id=student_id)
            .order_by(ExamScore.created_at.desc(), ExamScore.id.desc())
            .first()
        )
        return r.score if r else None
    finally:
        session.close()


def province_distribution() -> dict:
    """各省份学生人数 {省份: 人数}（仅统计填了省份的学生）。"""
    counts = {}
    for s in list_students():
        prov = (s.get("province") or "").strip()
        if prov:
            counts[prov] = counts.get(prov, 0) + 1
    return counts


def grade_distribution(province: str = None) -> dict:
    """全班或某省的成绩等级分布 {优秀:n, 良好:n, 及格:n, 待提高:n}。

    以每个学生的最新成绩分级；没有成绩的学生不计入。
    """
    dist = {lvl: 0 for lvl in GRADE_LEVELS}
    for s in list_students():
        if province and (s.get("province") or "") != province:
            continue
        sc = latest_score(s["id"])
        if sc is None:
            continue
        dist[grade_level(sc)] += 1
    return dist


def student_overview(student_id: int, name: str = None) -> dict:
    """单个学生的完整概览：统计 + 计划 + PDF + 短板 + 批改 + 省份 + 成绩。"""
    info = {}
    session = get_session()
    try:
        s = session.query(Student).filter_by(id=student_id).first()
        if s:
            info = _student_dict(s)
            if name is None:
                name = s.name
    finally:
        session.close()

    stats = compute_stats(student_id)
    records = list_assignment_records(student_id)
    score = latest_score(student_id)
    return {
        "id": student_id,
        "name": name or info.get("name", ""),
        "province": info.get("province", ""),
        "gender": info.get("gender", ""),
        "student_no": info.get("student_no", ""),
        "class_name": info.get("class_name", ""),
        "plans": _count_plans(student_id),
        "pdfs": _count_pdfs(student_id, name or info.get("name", "")),
        "weak_points": get_weak_points(student_id),
        "assignment_count": len(records),
        "last_graded": records[0]["created_at"] if records else "",
        "latest_score": score,
        "level": grade_level(score) if score is not None else "—",
        **stats,
    }


# ---------- 教师发布的作业/课件 ----------

def add_material(kind: str, title: str, filename: str, filepath: str, note: str = "") -> dict:
    """新增一条教师发布物料记录。"""
    session = get_session()
    try:
        m = TeacherMaterial(
            kind=kind, title=title, filename=filename, filepath=filepath, note=note or "",
        )
        session.add(m)
        session.commit()
        session.refresh(m)
        return {"id": m.id, "kind": m.kind, "title": m.title}
    finally:
        session.close()


def list_materials(kind: str = None) -> list:
    """列出教师发布的物料（最新在前）。kind 可选过滤。"""
    session = get_session()
    try:
        q = session.query(TeacherMaterial)
        if kind:
            q = q.filter_by(kind=kind)
        rows = q.order_by(TeacherMaterial.created_at.desc()).all()
        return [
            {
                "id": m.id,
                "kind": m.kind,
                "title": m.title,
                "filename": m.filename,
                "filepath": m.filepath,
                "note": m.note,
                "created_at": m.created_at.strftime("%Y-%m-%d %H:%M") if m.created_at else "",
            }
            for m in rows
        ]
    finally:
        session.close()


def delete_material(material_id: int) -> bool:
    """删除一条发布物料（同时删除磁盘文件）。"""
    import os
    session = get_session()
    try:
        m = session.query(TeacherMaterial).filter_by(id=material_id).first()
        if not m:
            return False
        fp = m.filepath
        session.delete(m)
        session.commit()
        if fp and os.path.isfile(fp):
            try:
                os.remove(fp)
            except Exception:
                pass
        return True
    finally:
        session.close()


def all_students_overview() -> list:
    """全班所有学生的概览（教师端看板）。"""
    return [student_overview(s["id"], s["name"]) for s in list_students()]


# ---------- 对话历史持久化 ----------

def save_chat(student_id: int, role: str, content: str, intent: str = "chat"):
    """保存一条对话到 ChatHistory 表。DB 异常静默兜底。"""
    if not student_id or not content:
        return
    session = get_session()
    try:
        session.add(ChatHistory(
            student_id=student_id, role=role, content=content,
            intent_type=intent or "chat",
        ))
        session.commit()
    except Exception:
        pass
    finally:
        session.close()


def load_recent_chats(student_id: int, limit: int = 20) -> list:
    """读取某学生最近的对话（按时间正序返回，供登录时回载到上下文）。"""
    if not student_id:
        return []
    session = get_session()
    try:
        rows = (
            session.query(ChatHistory)
            .filter_by(student_id=student_id)
            .order_by(ChatHistory.created_at.desc(), ChatHistory.id.desc())
            .limit(limit)
            .all()
        )
        rows = list(reversed(rows))  # 转为时间正序
        return [
            {"role": r.role, "content": r.content, "intent": r.intent_type}
            for r in rows
        ]
    finally:
        session.close()


def recent_chat_topics(student_id: int, limit: int = 8) -> list:
    """提取该生最近若干条用户提问（用于学情画像的“最近关注”）。"""
    if not student_id:
        return []
    session = get_session()
    try:
        rows = (
            session.query(ChatHistory)
            .filter_by(student_id=student_id, role="user")
            .order_by(ChatHistory.created_at.desc(), ChatHistory.id.desc())
            .limit(limit)
            .all()
        )
        return [r.content.strip().replace("\n", " ")[:40] for r in rows if r.content]
    finally:
        session.close()


def build_learning_profile(student_id: int) -> str:
    """汇总该生学情，供学习计划个性化决策使用。

    综合：学习统计 + 薄弱知识点 + 最近作业批改点评 + 最近关注的问题。
    返回一段可直接拼进 LLM 提示词的中文文本；无数据时返回空串。
    """
    if not student_id:
        return ""

    stats = compute_stats(student_id)
    weak = get_weak_points(student_id)
    records = list_assignment_records(student_id)
    topics = recent_chat_topics(student_id)
    score = latest_score(student_id)

    # 没有任何可用学情则返回空，避免给计划注入空洞信息
    if (stats["total_days"] == 0 and not weak and not records and not topics and score is None):
        return ""

    lines = ["【该学生的学情档案（请据此个性化定制学习计划）】"]
    lines.append(
        f"- 学习投入：累计 {stats['total_days']} 天 / {stats['total_hours']:.1f} 小时，"
        f"当前连续 {stats['streak']} 天，日均 {stats['avg_daily']:.0f} 分钟"
    )
    if score is not None:
        lines.append(f"- 最新成绩：{score:.0f} 分（{grade_level(score)}）")
    if weak:
        lines.append("- 薄弱知识点（需重点强化）：" + "、".join(weak))
    if records:
        r = records[0]
        comment = (r["comment"] or "").strip().replace("\n", " ")
        if comment:
            lines.append(f"- 最近一次作业批改点评（{r['created_at']}）：{comment[:150]}")
    if topics:
        lines.append("- 最近关注/提问：" + "；".join(topics[:6]))

    return "\n".join(lines)
