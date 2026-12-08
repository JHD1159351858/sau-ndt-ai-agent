"""无损探伤Ai智能体 - FastAPI 后端服务

复用了现有的 core/、modules/、database/、tools/ 全部核心业务，
为全新 React + Tailwind 前端提供 REST API、静态资源与生产单入口托管。
"""
import os

# Web 端由浏览器原生 SpeechSynthesis 负责语音播报，避免服务端 pyttsx3 COM 线程阻塞
os.environ.setdefault("TTS_ENABLED", "0")

import asyncio
import glob
import threading
from collections import Counter
from contextlib import asynccontextmanager
from datetime import datetime
from typing import Dict, List, Optional
from urllib.parse import quote

from fastapi import FastAPI, File, Form, HTTPException, Query, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

from config import BASE_DIR, KB_DIR, material_dir, student_output_dir
from core.orchestrator import Orchestrator
from database.connection import get_session, init_database
from database.models import ChatHistory, ExamScore, Student, StudyLog, StudyPlan
from database.service import (
    PROVINCES,
    add_material,
    all_students_overview,
    compute_stats,
    delete_material,
    find_student_by_name,
    get_logs,
    get_or_create_student,
    grade_distribution,
    latest_plan_text,
    list_assignment_records,
    list_materials,
    list_students,
    load_recent_chats,
    province_distribution,
    student_overview,
    update_student_profile,
)

# ============ 全局实例与锁 ============
_orchestrators: Dict[int, Orchestrator] = {}
_orch_locks: Dict[int, threading.Lock] = {}
_global_lock = threading.Lock()
_kb_instance = None
_stt_instance = None


def _get_kb():
    global _kb_instance
    if _kb_instance is None:
        try:
            from tools.kb_loader import KnowledgeBase
            _kb_instance = KnowledgeBase()
        except Exception:
            _kb_instance = None
    return _kb_instance


def _get_stt():
    global _stt_instance
    if _stt_instance is None:
        from tools.speech import get_stt
        _stt_instance = get_stt()
    return _stt_instance


def _get_student_by_id(student_id: int) -> Optional[dict]:
    session = get_session()
    try:
        s = session.query(Student).filter_by(id=student_id).first()
        if not s:
            return None
        return {
            "id": s.id,
            "name": s.name,
            "major": s.major or "",
            "grade": s.grade or "",
            "province": s.province or "",
            "gender": s.gender or "",
            "student_no": s.student_no or "",
            "class_name": s.class_name or "",
        }
    finally:
        session.close()


def _get_orchestrator(student_id: int, student_name: str = "") -> Orchestrator:
    with _global_lock:
        if student_id not in _orchestrators:
            if not student_name:
                stu = _get_student_by_id(student_id)
                student_name = stu["name"] if stu else "同学"
            _orchestrators[student_id] = Orchestrator(
                student_id=student_id,
                student_name=student_name,
                role="student",
            )
            _orch_locks[student_id] = threading.Lock()
        return _orchestrators[student_id]


def _get_lock(student_id: int) -> threading.Lock:
    with _global_lock:
        if student_id not in _orch_locks:
            _orch_locks[student_id] = threading.Lock()
        return _orch_locks[student_id]


def _list_student_pdfs(student_id: int, student_name: str) -> List[dict]:
    sdir = student_output_dir(student_id, student_name, create=False)
    if not os.path.isdir(sdir):
        return []
    files = sorted(
        glob.glob(os.path.join(sdir, "*.pdf")),
        key=os.path.getmtime,
        reverse=True,
    )
    items = []
    for fp in files:
        fname = os.path.basename(fp)
        stat = os.stat(fp)
        items.append({
            "filename": fname,
            "size": stat.st_size,
            "updated_at": datetime.fromtimestamp(stat.st_mtime).strftime("%Y-%m-%d %H:%M"),
            "url": f"/api/student/{student_id}/pdfs/{quote(fname)}",
            "download_url": f"/api/student/{student_id}/pdfs/{quote(fname)}?download=1",
        })
    return items


def _list_student_scores(student_id: int) -> List[dict]:
    session = get_session()
    try:
        rows = (
            session.query(ExamScore)
            .filter_by(student_id=student_id)
            .order_by(ExamScore.created_at.asc(), ExamScore.id.asc())
            .all()
        )
        return [
            {
                "id": r.id,
                "score": r.score,
                "source": r.source or "作业批改",
                "created_at": r.created_at.strftime("%Y-%m-%d %H:%M") if r.created_at else "",
            }
            for r in rows
        ]
    finally:
        session.close()


def _list_student_plans(student_id: int) -> List[dict]:
    session = get_session()
    try:
        rows = (
            session.query(StudyPlan)
            .filter_by(student_id=student_id)
            .order_by(StudyPlan.created_at.desc())
            .limit(5)
            .all()
        )
        return [
            {
                "id": p.id,
                "title": p.title,
                "goal": p.goal or "",
                "start_date": p.start_date or "",
                "end_date": p.end_date or "",
                "status": p.status or "active",
                "created_at": p.created_at.strftime("%Y-%m-%d %H:%M") if p.created_at else "",
            }
            for p in rows
        ]
    finally:
        session.close()


# ============ FastAPI 生命周期 ============
@asynccontextmanager
async def lifespan(app: FastAPI):
    init_database()
    # 后台预热知识库索引，不阻塞服务启动
    threading.Thread(target=_get_kb, daemon=True).start()
    yield


app = FastAPI(
    title="无损探伤Ai智能体 API",
    version="2.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ============ Pydantic Schemas ============
class LoginRequest(BaseModel):
    role: str = "student"  # student | teacher
    name: str = ""


class ProfileUpdateRequest(BaseModel):
    province: Optional[str] = None
    gender: Optional[str] = None
    student_no: Optional[str] = None
    class_name: Optional[str] = None
    major: Optional[str] = None
    grade: Optional[str] = None


class ChatRequest(BaseModel):
    message: str


class CheckinRequest(BaseModel):
    topic: str = "无损检测概论"
    duration: int = 30
    notes: str = ""


# ============ 基础元数据 ============
@app.get("/api/health")
def health():
    return {"status": "ok", "time": datetime.now().strftime("%Y-%m-%d %H:%M:%S")}


@app.get("/api/public/stats")
def get_public_stats():
    """首页公开遥测指标（从本地 SQLite 与知识库实时汇总）。"""
    session = get_session()
    try:
        student_count = session.query(Student).count()
        chat_count = session.query(ChatHistory).count()
        log_count = session.query(StudyLog).count()
        score_count = session.query(ExamScore).count()
    finally:
        session.close()
    kb = _get_kb()
    kb_total = kb.stats()["total"] if kb else 0
    return {
        "students": student_count,
        "chats": chat_count,
        "study_logs": log_count,
        "graded_scores": score_count,
        "kb_docs": kb_total,
        "quiz_questions": 75,
        "defect_photos": 26,
        "ndt_methods": 5,
        "intent_types": 9,
    }


@app.get("/api/meta/provinces")
def get_provinces():
    return {"provinces": PROVINCES}


@app.get("/api/students/quick-list")
def get_quick_students():
    students = list_students()
    return {
        "students": [
            {
                "id": s["id"],
                "name": s["name"],
                "class_name": s["class_name"],
                "province": s["province"],
            }
            for s in students
            if s["name"] and s["name"] != "同学"
        ][:16]
    }


# ============ 登录认证 ============
@app.post("/api/auth/login")
def login(req: LoginRequest):
    if req.role == "teacher":
        return {
            "role": "teacher",
            "id": 0,
            "name": "任课教师",
        }
    name = (req.name or "").strip()
    if not name:
        raise HTTPException(status_code=400, detail="请输入学生姓名")
    stu = get_or_create_student(name)
    return {"role": "student", **stu}


# ============ 学生端：档案与工作台 ============
@app.get("/api/student/{student_id}/dashboard")
def get_student_dashboard(student_id: int):
    stu = _get_student_by_id(student_id)
    if not stu:
        raise HTTPException(status_code=404, detail="学生不存在")

    overview = student_overview(student_id, stu["name"])
    logs = get_logs(student_id)
    records = list_assignment_records(student_id)
    scores = _list_student_scores(student_id)
    plans = _list_student_plans(student_id)
    plan_text = latest_plan_text(student_id)
    pdfs = _list_student_pdfs(student_id, stu["name"])
    materials = list_materials()

    return {
        "student": stu,
        "overview": overview,
        "logs": logs[-20:][::-1],
        "scores": scores,
        "plans": plans,
        "latest_plan_text": plan_text,
        "assignments": records,
        "pdfs": pdfs,
        "materials": materials,
    }


@app.put("/api/student/{student_id}/profile")
def put_student_profile(student_id: int, req: ProfileUpdateRequest):
    stu = _get_student_by_id(student_id)
    if not stu:
        raise HTTPException(status_code=404, detail="学生不存在")
    ok = update_student_profile(
        student_id,
        province=req.province,
        gender=req.gender,
        student_no=req.student_no,
        class_name=req.class_name,
        major=req.major,
        grade=req.grade,
    )
    if not ok:
        raise HTTPException(status_code=400, detail="更新失败")
    return {"student": _get_student_by_id(student_id)}


@app.post("/api/student/{student_id}/checkin")
def student_checkin(student_id: int, req: CheckinRequest):
    stu = _get_student_by_id(student_id)
    if not stu:
        raise HTTPException(status_code=404, detail="学生不存在")
    duration = max(5, min(int(req.duration or 30), 600))
    topic = (req.topic or "无损检测概论").strip() or "无损检测概论"
    today = datetime.now().strftime("%Y-%m-%d")

    session = get_session()
    try:
        session.add(
            StudyLog(
                student_id=student_id,
                date=today,
                topic=topic,
                duration_minutes=duration,
                completion_rate=1.0,
                notes=(req.notes or "").strip(),
            )
        )
        session.commit()
    finally:
        session.close()

    stats = compute_stats(student_id)
    return {
        "success": True,
        "date": today,
        "topic": topic,
        "duration": duration,
        "stats": stats,
    }


# ============ 学生端：智能对话 ============
@app.get("/api/student/{student_id}/chat/history")
def get_chat_history(student_id: int, limit: int = 40):
    stu = _get_student_by_id(student_id)
    if not stu:
        raise HTTPException(status_code=404, detail="学生不存在")
    msgs = load_recent_chats(student_id, limit=limit)
    return {"messages": msgs}


@app.delete("/api/student/{student_id}/chat/history")
def clear_chat_history(student_id: int, clear_db: bool = Query(default=True)):
    stu = _get_student_by_id(student_id)
    if not stu:
        raise HTTPException(status_code=404, detail="学生不存在")

    with _global_lock:
        if student_id in _orchestrators:
            _orchestrators[student_id].context.clear()

    if clear_db:
        session = get_session()
        try:
            session.query(ChatHistory).filter_by(student_id=student_id).delete()
            session.commit()
        finally:
            session.close()
    return {"success": True}


@app.post("/api/student/{student_id}/chat")
async def chat_with_agent(student_id: int, req: ChatRequest):
    stu = _get_student_by_id(student_id)
    if not stu:
        raise HTTPException(status_code=404, detail="学生不存在")
    text = (req.message or "").strip()
    if not text:
        raise HTTPException(status_code=400, detail="消息不能为空")

    orch = _get_orchestrator(student_id, stu["name"])
    lock = _get_lock(student_id)

    def _run():
        with lock:
            before_pdfs = {p["filename"] for p in _list_student_pdfs(student_id, stu["name"])}
            reply = orch.process(text)
            after_pdfs = _list_student_pdfs(student_id, stu["name"])
            new_pdf = next((p for p in after_pdfs if p["filename"] not in before_pdfs), None)
            intent = orch.context.last_intent or "chat"
            return reply, new_pdf, intent

    reply, new_pdf, intent = await asyncio.to_thread(_run)
    return {
        "reply": reply,
        "intent": intent,
        "pdf": new_pdf,
        "timestamp": datetime.now().strftime("%H:%M"),
    }


# ============ 学生端：语音转写 ============
@app.post("/api/student/{student_id}/voice/transcribe")
async def transcribe_voice(student_id: int, audio: UploadFile = File(...)):
    raw = await audio.read()
    if not raw:
        raise HTTPException(status_code=400, detail="音频内容为空")

    def _run():
        stt = _get_stt()
        return stt.transcribe_bytes(raw)

    result = await asyncio.to_thread(_run)
    return result


# ============ 学生端：作业批改 ============
@app.get("/api/student/{student_id}/assignments")
def get_student_assignments(student_id: int):
    stu = _get_student_by_id(student_id)
    if not stu:
        raise HTTPException(status_code=404, detail="学生不存在")
    return {"assignments": list_assignment_records(student_id)}


@app.post("/api/student/{student_id}/assignments/grade")
async def grade_assignment(student_id: int, file: UploadFile = File(...)):
    stu = _get_student_by_id(student_id)
    if not stu:
        raise HTTPException(status_code=404, detail="学生不存在")

    fname = file.filename or "作业"
    raw = await file.read()
    if not raw:
        raise HTTPException(status_code=400, detail="上传文件为空")

    orch = _get_orchestrator(student_id, stu["name"])
    lock = _get_lock(student_id)

    def _run():
        from tools.file_reader import read_bytes

        content = read_bytes(raw, fname)
        if content.startswith("["):
            return {"success": False, "error": content}

        with lock:
            before_pdfs = {p["filename"] for p in _list_student_pdfs(student_id, stu["name"])}
            assignment_mod = orch.modules["assignment"]
            reply = assignment_mod.analyze_content(content, orch.context, source=fname)
            pdf_note = orch._auto_generate_pdf("作业批改报告")
            if pdf_note:
                reply += "\n\n" + pdf_note

            # 同时持久化一条摘要到对话历史，方便学生在对话区也能回顾
            orch._persist_chat("user", f"📎 上传作业批改：{fname}", "assignment")
            orch._persist_chat("assistant", reply, "assignment")

            after_pdfs = _list_student_pdfs(student_id, stu["name"])
            new_pdf = next((p for p in after_pdfs if p["filename"] not in before_pdfs), None)
            records = list_assignment_records(student_id)
            latest_record = records[0] if records else None
            scores = _list_student_scores(student_id)
            latest_sc = scores[-1]["score"] if scores else None
            return {
                "success": True,
                "filename": fname,
                "reply": reply,
                "score": latest_sc,
                "record": latest_record,
                "pdf": new_pdf,
            }

    res = await asyncio.to_thread(_run)
    if not res.get("success"):
        raise HTTPException(status_code=422, detail=res.get("error", "解析失败"))
    return res


# ============ 学生端：PDF 文档 ============
@app.get("/api/student/{student_id}/pdfs")
def get_student_pdfs(student_id: int):
    stu = _get_student_by_id(student_id)
    if not stu:
        raise HTTPException(status_code=404, detail="学生不存在")
    return {"pdfs": _list_student_pdfs(student_id, stu["name"])}


@app.get("/api/student/{student_id}/pdfs/{filename}")
def serve_student_pdf(student_id: int, filename: str, download: int = 0):
    stu = _get_student_by_id(student_id)
    if not stu:
        raise HTTPException(status_code=404, detail="学生不存在")
    safe_name = os.path.basename(filename)
    sdir = os.path.realpath(student_output_dir(student_id, stu["name"], create=False))
    fp = os.path.realpath(os.path.join(sdir, safe_name))
    if not fp.startswith(sdir) or not os.path.isfile(fp):
        raise HTTPException(status_code=404, detail="PDF 文件不存在")
    if download:
        return FileResponse(fp, media_type="application/pdf", filename=safe_name)
    return FileResponse(
        fp,
        media_type="application/pdf",
        headers={"Content-Disposition": f"inline; filename*=UTF-8''{quote(safe_name)}"},
    )


# ============ 课程知识库 ============
@app.get("/api/kb/overview")
def kb_overview():
    kb = _get_kb()
    if not kb:
        return {"loaded": False, "total": 0, "by_category": {}, "docs": [], "all_files": []}

    stats = kb.stats()
    docs = [
        {
            "filename": d["filename"],
            "category": d["category"],
            "is_exercise": d["is_exercise"],
            "char_count": len(d["text"]),
            "preview": d["text"][:180].replace("\n", " ").strip(),
        }
        for d in kb.docs
    ]

    # 也列出目录中尚未被文本索引的其他课件（如大型 pptx/docx），便于展示课程完整资源
    all_files = []
    if os.path.isdir(KB_DIR):
        for root, _, files in os.walk(KB_DIR):
            for fname in files:
                if fname.lower() == "readme.md":
                    continue
                fpath = os.path.join(root, fname)
                cat = os.path.relpath(root, KB_DIR).split(os.sep)[0]
                ext = os.path.splitext(fname)[1].lower()
                all_files.append({
                    "filename": fname,
                    "category": cat,
                    "ext": ext,
                    "size": os.path.getsize(fpath),
                    "indexed": ext in {".md", ".txt", ".pdf"},
                })

    return {
        "loaded": True,
        "total": stats["total"],
        "by_category": stats["by_category"],
        "docs": docs,
        "all_files": all_files,
    }


@app.get("/api/kb/search")
def kb_search(q: str = Query(default="", min_length=1)):
    kb = _get_kb()
    if not kb:
        return {"results": []}
    keywords = [w for w in q.strip().split() if w]
    results = kb.search(keywords, top_k=8)
    return {"results": results}


@app.post("/api/kb/rebuild")
async def kb_rebuild():
    def _run():
        kb = _get_kb()
        if not kb:
            return 0
        return kb.rebuild_index()

    count = await asyncio.to_thread(_run)
    return {"success": True, "total": count}


# ============ 教师发布物料（师生共享下载） ============
@app.get("/api/materials")
def get_materials(kind: Optional[str] = None):
    mats = list_materials(kind=kind)
    for m in mats:
        m["exists"] = os.path.isfile(m["filepath"])
        m["size"] = os.path.getsize(m["filepath"]) if m["exists"] else 0
        m["download_url"] = f"/api/materials/{m['id']}/download"
    return {"materials": mats}


@app.get("/api/materials/{material_id}/download")
def download_material(material_id: int):
    mats = list_materials()
    target = next((m for m in mats if m["id"] == material_id), None)
    if not target or not os.path.isfile(target["filepath"]):
        raise HTTPException(status_code=404, detail="资源文件不存在")
    return FileResponse(target["filepath"], filename=target["filename"])


@app.post("/api/teacher/materials")
async def publish_material(
    kind: str = Form("assignment"),
    title: str = Form(...),
    note: str = Form(""),
    file: UploadFile = File(...),
):
    title = title.strip()
    if not title:
        raise HTTPException(status_code=400, detail="请填写标题")
    raw = await file.read()
    if not raw:
        raise HTTPException(status_code=400, detail="上传文件不能为空")

    save_dir = material_dir(kind)
    orig_name = os.path.basename(file.filename or "material")
    safe = f"{datetime.now().strftime('%Y%m%d_%H%M%S')}_{orig_name}"
    dest = os.path.join(save_dir, safe)
    with open(dest, "wb") as f:
        f.write(raw)

    rec = add_material(kind, title, orig_name, dest, note.strip())
    return {"success": True, "material": rec}


@app.delete("/api/teacher/materials/{material_id}")
def remove_material(material_id: int):
    ok = delete_material(material_id)
    if not ok:
        raise HTTPException(status_code=404, detail="物料不存在")
    return {"success": True}


# ============ 教师端：全班数据驾驶舱 ============
@app.get("/api/teacher/overview")
def get_teacher_overview():
    rows = all_students_overview()
    g_dist = grade_distribution()
    p_dist = province_distribution()
    graded_count = sum(g_dist.values())

    scored_vals = [r["latest_score"] for r in rows if r["latest_score"] is not None]
    avg_score = round(sum(scored_vals) / len(scored_vals), 1) if scored_vals else None
    total_hours = round(sum(r["total_hours"] for r in rows), 1)
    total_assignments = sum(r["assignment_count"] for r in rows)

    # 聚合班级高频薄弱知识点
    weak_counter = Counter()
    for r in rows:
        for w in r.get("weak_points") or []:
            weak_counter[w] += 1
    weak_point_stats = [
        {"topic": k, "count": v} for k, v in weak_counter.most_common(10)
    ]

    # 班级分布统计
    class_counter = Counter()
    for r in rows:
        cls = (r.get("class_name") or "").strip() or "未分班"
        class_counter[cls] += 1

    return {
        "updated_at": datetime.now().strftime("%Y-%m-%d %H:%M"),
        "summary": {
            "total_students": len(rows),
            "excellent": g_dist.get("优秀", 0),
            "good": g_dist.get("良好", 0),
            "pass": g_dist.get("及格", 0),
            "improve": g_dist.get("待提高", 0),
            "graded_count": graded_count,
            "avg_score": avg_score,
            "total_hours": total_hours,
            "total_assignments": total_assignments,
        },
        "grade_distribution": g_dist,
        "province_distribution": p_dist,
        "weak_point_stats": weak_point_stats,
        "class_distribution": dict(class_counter),
        "students": rows,
    }


@app.get("/api/teacher/student/{student_id}")
def get_teacher_student_detail(student_id: int):
    stu = _get_student_by_id(student_id)
    if not stu:
        raise HTTPException(status_code=404, detail="学生不存在")
    overview = student_overview(student_id, stu["name"])
    records = list_assignment_records(student_id)
    pdfs = _list_student_pdfs(student_id, stu["name"])
    scores = _list_student_scores(student_id)
    return {
        "student": overview,
        "assignments": records,
        "pdfs": pdfs,
        "scores": scores,
    }


# ============ 静态资源托管（答题小程序图片 + 构建后的前端 SPA） ============
QUIZ_ASSETS_DIR = os.path.join(BASE_DIR, "答题小程序", "缺陷照片")
if os.path.isdir(QUIZ_ASSETS_DIR):
    app.mount("/quiz-assets", StaticFiles(directory=QUIZ_ASSETS_DIR), name="quiz-assets")

FRONTEND_DIST = os.path.join(BASE_DIR, "frontend", "dist")
if os.path.isdir(FRONTEND_DIST):
    assets_dir = os.path.join(FRONTEND_DIST, "assets")
    if os.path.isdir(assets_dir):
        app.mount("/assets", StaticFiles(directory=assets_dir), name="frontend-assets")

    @app.get("/{full_path:path}")
    def serve_spa(full_path: str):
        if full_path.startswith("api/") or full_path.startswith("quiz-assets/"):
            raise HTTPException(status_code=404, detail="Not Found")
        candidate = os.path.join(FRONTEND_DIST, full_path)
        if full_path and os.path.isfile(candidate):
            return FileResponse(candidate)
        return FileResponse(
            os.path.join(FRONTEND_DIST, "index.html"),
            headers={"Cache-Control": "no-cache, no-store, must-revalidate"},
        )


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("server:app", host="127.0.0.1", port=8000, reload=True)
