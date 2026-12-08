"""无损探伤Ai智能体 - Streamlit Web 界面（多学生 + 教师端）"""
import os
import glob
from datetime import datetime
import streamlit as st

from config import OUTPUT_DIR, KB_DIR, student_output_dir, material_dir
from core.orchestrator import Orchestrator
from database.connection import init_database
from database.service import (
    get_or_create_student, all_students_overview, list_assignment_records,
    list_materials, add_material, delete_material, update_student_profile,
    province_distribution, grade_distribution, PROVINCES,
)


st.set_page_config(
    page_title="无损探伤Ai智能体 · NDT 智能学伴",
    page_icon="🔍",
    layout="wide",
    initial_sidebar_state="expanded",
)


# ============ 内置「答题小助手」静态站点服务 ============
# 答题小程序（答题小程序/index.html 及缺陷照片）是一套自包含的静态页面，
# 这里用后台线程起一个本地 HTTP 服务托管该目录，再用 iframe 内嵌到 Web 界面。
QUIZ_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "答题小程序")


@st.cache_resource
def start_quiz_server():
    """在后台线程启动一个仅服务「答题小程序」目录的静态 HTTP 服务，返回端口。"""
    import functools
    import socket
    import threading
    from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

    if not os.path.isdir(QUIZ_DIR):
        return None

    # 选一个空闲端口
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind(("127.0.0.1", 0))
        port = s.getsockname()[1]

    handler = functools.partial(SimpleHTTPRequestHandler, directory=QUIZ_DIR)
    httpd = ThreadingHTTPServer(("127.0.0.1", port), handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return port


def render_quiz():
    """在主区域内嵌「答题小助手」答题小程序。"""
    import streamlit.components.v1 as components

    st.title("🎯 答题小助手")
    st.caption("无损检测知识闯关 · 4 大检测方法 + 缺陷分类游戏，边学边练")
    port = start_quiz_server()
    if not port:
        st.error("答题小程序目录未找到（缺少「答题小程序」文件夹）。")
        return
    components.html(
        f'<iframe src="http://127.0.0.1:{port}/index.html" '
        f'style="width:100%;height:1500px;border:none;border-radius:14px;" '
        f'referrerpolicy="no-referrer"></iframe>',
        height=1520,
        scrolling=True,
    )


def inject_theme():
    """注入深海军蓝 + 青荷光科技感主题。"""
    st.markdown("""
<style>
:root { --ndt-cyan:#00e5ff; --ndt-deep:#0a1628; --ndt-panel:rgba(18,40,66,.55); }

/* 背景：深蓝径向渐变 + 细网格 */
.stApp {
    background:
      radial-gradient(1200px 600px at 15% -10%, #12325a 0%, rgba(10,22,40,0) 55%),
      radial-gradient(1000px 700px at 110% 10%, #0a3a4a 0%, rgba(10,22,40,0) 50%),
      linear-gradient(160deg, #081222 0%, #0a1628 60%, #07101e 100%);
    color: #e6f2ff;
}
/* 顶栏透明 */
header[data-testid="stHeader"] { background: transparent; }

/* 标题辉光 */
h1, h2, h3 {
    color: #eaffff !important;
    letter-spacing: .5px;
    text-shadow: 0 0 12px rgba(0,229,255,.35);
}
h1 { font-weight: 800; }

/* 侧边栏：玻璃态深蓝 */
section[data-testid="stSidebar"] > div {
    background: linear-gradient(180deg, rgba(12,30,54,.92), rgba(8,18,34,.92));
    border-right: 1px solid rgba(0,229,255,.18);
}

/* 卡片/容器玻璃态 */
div[data-testid="stMetric"], div[data-testid="stExpander"], .stTabs [data-baseweb="tab-panel"] {
    background: var(--ndt-panel);
    border: 1px solid rgba(0,229,255,.15);
    border-radius: 14px;
    backdrop-filter: blur(8px);
}
div[data-testid="stMetric"] {
    padding: 14px 16px;
    box-shadow: 0 0 18px rgba(0,229,255,.08), inset 0 0 0 1px rgba(255,255,255,.03);
}
div[data-testid="stMetricValue"] { color: var(--ndt-cyan) !important; text-shadow: 0 0 14px rgba(0,229,255,.45); }
div[data-testid="stMetricLabel"] { color: #9fc6df !important; }

/* 按钮：青色渐变 + 发光 */
.stButton > button, .stDownloadButton > button {
    background: linear-gradient(135deg, rgba(0,229,255,.16), rgba(0,150,200,.12));
    color: #d6fbff;
    border: 1px solid rgba(0,229,255,.45);
    border-radius: 10px;
    font-weight: 600;
    transition: all .18s ease;
}
.stButton > button:hover, .stDownloadButton > button:hover {
    border-color: var(--ndt-cyan);
    box-shadow: 0 0 16px rgba(0,229,255,.45);
    transform: translateY(-1px);
}
.stButton > button[kind="primary"] {
    background: linear-gradient(135deg, #00e5ff, #0091c2);
    color: #04222b; border: none;
    box-shadow: 0 0 20px rgba(0,229,255,.5);
}

/* 输入框 / 下拉 暗色化 */
.stTextInput input, .stTextArea textarea, .stSelectbox div[data-baseweb="select"] > div {
    background: rgba(8,20,38,.7) !important;
    color: #e6f2ff !important;
    border: 1px solid rgba(0,229,255,.25) !important;
    border-radius: 10px !important;
}

/* Tab 选中态发光 */
.stTabs [data-baseweb="tab"] { color: #9fc6df; }
.stTabs [aria-selected="true"] { color: var(--ndt-cyan) !important; }
.stTabs [data-baseweb="tab-highlight"] { background: var(--ndt-cyan); box-shadow: 0 0 10px var(--ndt-cyan); }

/* 聊天气泡 */
div[data-testid="stChatMessage"] {
    background: var(--ndt-panel);
    border: 1px solid rgba(0,229,255,.12);
    border-radius: 14px;
}

/* 数据表暗色 */
div[data-testid="stDataFrame"] { border: 1px solid rgba(0,229,255,.15); border-radius: 12px; }

/* 文件上传区暗色 */
div[data-testid="stFileUploaderDropzone"], section[data-testid="stFileUploaderDropzone"] {
    background: rgba(8,20,38,.7) !important;
    border: 1px dashed rgba(0,229,255,.35) !important;
    color: #cfeaff !important;
}
div[data-testid="stFileUploaderDropzone"] * { color: #cfeaff !important; }

/* 聊天输入框暗色 */
div[data-testid="stChatInput"], div[data-testid="stChatInput"] textarea {
    background: rgba(8,20,38,.85) !important;
    color: #e6f2ff !important;
    border-color: rgba(0,229,255,.3) !important;
}

/* BaseWeb 输入/下拉外层容器去白底 */
div[data-baseweb="input"], div[data-baseweb="select"], div[data-baseweb="base-input"] {
    background: rgba(8,20,38,.7) !important;
}
div[data-baseweb="popover"] div, ul[role="listbox"] {
    background: #0f2138 !important; color: #e6f2ff !important;
}

/* 单选/复选标签文字 */
.stRadio label, .stCheckbox label, label[data-testid="stWidgetLabel"] { color: #bfe3f5 !important; }

/* 分隔线 */
hr { border-color: rgba(0,229,255,.18) !important; }

/* 滚动条 */
::-webkit-scrollbar { width: 9px; height: 9px; }
::-webkit-scrollbar-thumb { background: rgba(0,229,255,.3); border-radius: 6px; }
</style>
""", unsafe_allow_html=True)


inject_theme()


# 中国地图依赖 pyecharts 地图资源（assets.pyecharts.org 的 china.js，需联网）。
# 默认关闭以免显示空白：若你的网络能访问该地图资源，改为 True 刷新即可看到
# 「各省份人数」生源地图；若打开后仍空白，说明访问不了地图CDN，保持 False 即可。
ENABLE_CHINA_MAP = False


def render_china_map(prov_dist, height=460) -> bool:
    """用 render_embed + components.html 渲染中国地图（联网可显示）。
    失败则返回 False，调用方据此隐藏该模块。"""
    if not ENABLE_CHINA_MAP or not prov_dist:
        return False
    try:
        import streamlit.components.v1 as components
        from tools.charts import china_map
        components.html(china_map(prov_dist).render_embed(), height=height)
        return True
    except Exception:
        return False


@st.cache_resource
def _init_db():
    try:
        init_database()
    except Exception as e:
        st.warning(f"数据库初始化失败：{e}")
    return True


@st.cache_resource
def get_kb():
    try:
        from tools.kb_loader import KnowledgeBase
        return KnowledgeBase()
    except Exception:
        return None


@st.cache_resource
def get_stt():
    from tools.speech import get_stt
    return get_stt()


def get_orchestrator() -> Orchestrator:
    """按会话创建 Orchestrator，绑定当前登录学生（不同会话互不串数据）。"""
    if "orchestrator" not in st.session_state:
        st.session_state.orchestrator = Orchestrator(
            student_id=st.session_state.student_id,
            student_name=st.session_state.student_name,
            role=st.session_state.role,
        )
    return st.session_state.orchestrator


_init_db()


# ============ 登录状态 ============
if "logged_in" not in st.session_state:
    st.session_state.logged_in = False


def logout():
    """退出登录，清空会话。"""
    for key in ["logged_in", "role", "student_id", "student_name",
                "orchestrator", "messages", "input_box", "last_audio_id",
                "clear_input", "voice_fill"]:
        st.session_state.pop(key, None)
    st.session_state.logged_in = False


# ============ 登录页 ============
if not st.session_state.logged_in:
    st.title("🔍 无损探伤Ai智能体 · 登录")
    st.caption("无损检测概论 · AI 学伴 Agent")
    st.divider()

    role_label = st.radio("选择身份", ["👨‍🎓 学生", "👩‍🏫 教师"], horizontal=True)
    is_teacher = role_label.startswith("👩‍🏫")

    if is_teacher:
        st.info("教师登录后可查看全班所有学生的学习情况。")
        if st.button("进入教师端", type="primary", use_container_width=True):
            st.session_state.role = "teacher"
            st.session_state.student_id = 0
            st.session_state.student_name = "老师"
            st.session_state.logged_in = True
            st.rerun()
    else:
        name = st.text_input("请输入你的姓名", placeholder="例如：张三")
        if st.button("进入学习", type="primary", use_container_width=True):
            if not name.strip():
                st.warning("请先输入姓名")
            else:
                stu = get_or_create_student(name.strip())
                st.session_state.role = "student"
                st.session_state.student_id = stu["id"]
                st.session_state.student_name = stu["name"]
                st.session_state.logged_in = True
                st.rerun()

    st.stop()


# ============ 教师端视图 ============
if st.session_state.role == "teacher":
    with st.sidebar:
        st.title("👩‍🏫 教师端")
        st.caption("全班学习情况总览")
        st.divider()
        if st.button("🔄 刷新数据", use_container_width=True):
            st.rerun()
        if st.button("🚪 退出登录", use_container_width=True):
            logout()
            st.rerun()

    st.title("👩‍🏫 教师管理端")
    st.caption(f"无损检测概论 · 更新时间 {datetime.now().strftime('%Y-%m-%d %H:%M')}")

    tab_overview, tab_detail, tab_publish = st.tabs(
        ["📋 班级概览", "👤 学生详情", "📢 发布作业/课件"]
    )

    rows = all_students_overview()

    # ---- 班级概览 ----
    with tab_overview:
        if not rows:
            st.info("班级中还没有学生记录。学生登录并学习后，这里会显示数据。")
        else:
            grade_dist = grade_distribution()
            prov_dist = province_distribution()
            graded = sum(grade_dist.values())

            c1, c2, c3, c4 = st.columns(4)
            c1.metric("班级人数", len(rows))
            c2.metric("🏅 优秀", f"{grade_dist['优秀']} 人")
            c3.metric("👍 良好", f"{grade_dist['良好']} 人")
            c4.metric("已批改成绩", f"{graded} 份")
            st.divider()

            # 成绩饼图（echarts 动态入场）
            from streamlit_echarts import st_pyecharts
            from tools.charts import grade_pie, grade_bar

            def _show_pie():
                if graded:
                    st_pyecharts(grade_pie(grade_dist), height="420px", key="pie")
                else:
                    st.info("学生上传作业批改产生成绩后，这里显示成绩分布。")

            # 中国地图：能渲染则左图右饼；调不出则自动隐藏，饼图占满
            show_map = ENABLE_CHINA_MAP and bool(prov_dist)
            if show_map:
                cmap, cpie = st.columns([1.3, 1])
                with cmap:
                    st.markdown("**📍 生源省份分布**")
                    if not render_china_map(prov_dist, height=420):
                        st.info("中国地图组件不可用，已隐藏省份分布。")
                with cpie:
                    _show_pie()
            else:
                _show_pie()

            if graded:
                st_pyecharts(grade_bar(grade_dist), height="300px", key="bar")

            st.divider()
            st.dataframe(
                [
                    {
                        "姓名": r["name"],
                        "省份": r["province"] or "—",
                        "最新成绩": f"{r['latest_score']:.0f}" if r["latest_score"] is not None else "—",
                        "等级": r["level"],
                        "累计天数": r["total_days"],
                        "累计时长(h)": round(r["total_hours"], 1),
                        "连续天数": r["streak"],
                        "批改次数": r["assignment_count"],
                        "PDF数": r["pdfs"],
                        "薄弱知识点": "、".join(r["weak_points"]) if r["weak_points"] else "—",
                        "最近活跃": r["last_active"] or "从未",
                    }
                    for r in rows
                ],
                use_container_width=True, hide_index=True,
            )

    # ---- 学生详情 ----
    with tab_detail:
        if not rows:
            st.info("暂无学生数据。")
        else:
            picked = st.selectbox("选择学生", [r["name"] for r in rows])
            sel = next((r for r in rows if r["name"] == picked), None)
            if sel:
                info_bits = [f"📍 籍贯：{sel['province'] or '未填写'}"]
                if sel["class_name"]:
                    info_bits.append(f"🏫 {sel['class_name']}")
                if sel["student_no"]:
                    info_bits.append(f"🎫 {sel['student_no']}")
                st.caption("　|　".join(info_bits))

                d1, d2, d3, d4 = st.columns(4)
                score_txt = f"{sel['latest_score']:.0f} 分" if sel["latest_score"] is not None else "—"
                d1.metric("最新成绩", score_txt, sel["level"] if sel["latest_score"] is not None else None)
                d2.metric("累计时长", f"{sel['total_hours']:.1f} 小时")
                d3.metric("连续学习", f"{sel['streak']} 天")
                d4.metric("作业批改", f"{sel['assignment_count']} 次")

                st.markdown("**⚠️ 薄弱知识点**")
                if sel["weak_points"]:
                    st.markdown(" ".join(f"`{w}`" for w in sel["weak_points"]))
                else:
                    st.caption("暂无（学生上传作业批改后自动诊断）")

                st.markdown("**📅 最近 7 天打卡**")
                st.text("  ".join(
                    f"{d['date'][5:]} {'✅' + str(d['minutes']) + '分' if d['studied'] else '⬜'}"
                    for d in sel["recent7"]
                ))

                st.markdown("**📝 作业批改历史**")
                records = list_assignment_records(sel["id"])
                if records:
                    for r in records:
                        with st.expander(f"{r['source']} · {r['created_at']}"):
                            st.markdown("**课堂点评**")
                            st.write(r["comment"] or "（无）")
                            if r["weak_points"]:
                                st.markdown("**薄弱点**：" + "、".join(r["weak_points"]))
                            if r["detail"]:
                                st.markdown("**详细批改**")
                                st.markdown(r["detail"])
                            if r["plan_text"]:
                                st.markdown("**据此生成的学习计划**")
                                st.markdown(r["plan_text"])
                else:
                    st.caption("该生暂无作业批改记录。")

                st.markdown("**📄 该生已生成的 PDF**")
                sdir = student_output_dir(sel["id"], sel["name"], create=False)
                pdfs = sorted(glob.glob(os.path.join(sdir, "*.pdf")), key=os.path.getmtime, reverse=True)
                if pdfs:
                    for fp in pdfs:
                        fname = os.path.basename(fp)
                        with open(fp, "rb") as f:
                            st.download_button(
                                f"⬇️ {fname}", data=f.read(), file_name=fname,
                                mime="application/pdf", key=f"t_{fp}", use_container_width=True,
                            )
                else:
                    st.caption("该生暂无生成的 PDF。")

    # ---- 发布作业/课件 ----
    with tab_publish:
        st.markdown("发布后全班学生都能在自己的页面看到并下载。")
        kind_label = st.radio("类型", ["📄 作业", "📚 课件"], horizontal=True)
        kind = "assignment" if kind_label.startswith("📄") else "lecture"
        title = st.text_input("标题", placeholder="例如：第3章 磁粉检测 课后作业")
        note = st.text_input("说明（可选）", placeholder="例如：周五前完成")
        up = st.file_uploader(
            "上传文件", type=["png", "jpg", "jpeg", "webp", "bmp", "docx", "pdf", "pptx"],
            key="material_uploader",
        )
        if st.button("📤 发布", type="primary", disabled=(up is None)):
            if not title.strip():
                st.warning("请填写标题")
            else:
                save_dir = material_dir(kind)
                safe = f"{datetime.now().strftime('%Y%m%d_%H%M%S')}_{up.name}"
                dest = os.path.join(save_dir, safe)
                with open(dest, "wb") as f:
                    f.write(up.getvalue())
                add_material(kind, title.strip(), up.name, dest, note.strip())
                st.success(f"已发布：{title.strip()}")
                st.rerun()

        st.divider()
        st.markdown("**已发布列表**")
        mats = list_materials()
        if not mats:
            st.caption("还没有发布任何作业或课件。")
        else:
            for m in mats:
                tag = "📄 作业" if m["kind"] == "assignment" else "📚 课件"
                cols = st.columns([6, 2, 1])
                with cols[0]:
                    st.write(f"{tag} | **{m['title']}** · {m['filename']}")
                    st.caption(f"{m['created_at']}" + (f" · {m['note']}" if m["note"] else ""))
                with cols[1]:
                    if os.path.isfile(m["filepath"]):
                        with open(m["filepath"], "rb") as f:
                            st.download_button("⬇️ 下载", data=f.read(), file_name=m["filename"],
                                               key=f"mdl_{m['id']}", use_container_width=True)
                with cols[2]:
                    if st.button("🗑️", key=f"mdel_{m['id']}", use_container_width=True):
                        delete_material(m["id"])
                        st.rerun()

    st.stop()


# ============ 学生端视图 ============
orchestrator = get_orchestrator()
kb = get_kb()
stt = get_stt()


# ============ Session State ============
if "messages" not in st.session_state:
    st.session_state.messages = [
        {"role": "assistant",
         "content": f"你好，**{st.session_state.student_name}**！我是无损探伤Ai智能体，你的无损检测学习伙伴。\n\n问我任何问题，或点击 🎤 用语音提问。"}
    ]
if "input_box" not in st.session_state:
    st.session_state.input_box = ""
if "last_audio_id" not in st.session_state:
    st.session_state.last_audio_id = None
if "clear_input" not in st.session_state:
    st.session_state.clear_input = False
if "voice_fill" not in st.session_state:
    st.session_state.voice_fill = None


# 在 widget 创建前更新输入框内容
if st.session_state.clear_input:
    st.session_state.input_box = ""
    st.session_state.clear_input = False
if st.session_state.voice_fill is not None:
    st.session_state.input_box = st.session_state.voice_fill
    st.session_state.voice_fill = None


# ============ 侧边栏 ============
with st.sidebar:
    st.title("🔍 无损探伤Ai智能体")
    st.caption(f"👨‍🎓 {st.session_state.student_name} · 无损检测概论")
    if st.button("🚪 退出登录", use_container_width=True):
        logout()
        st.rerun()
    st.divider()

    # ── 功能导航：对话 / 答题小助手 ──
    nav = st.radio(
        "功能导航",
        ["💬 智能对话", "🎯 答题小助手"],
        key="nav_view",
        label_visibility="collapsed",
    )
    st.divider()

    # ── 个人中心：补充籍贯等信息 ──
    from database.service import find_student_by_name
    _me = find_student_by_name(st.session_state.student_name) or {}
    _need_province = not (_me.get("province") or "").strip()
    with st.expander("👤 个人中心" + ("　⚠️ 待完善" if _need_province else ""), expanded=_need_province):
        with st.form("profile_form"):
            prov_opts = ["（未填写）"] + PROVINCES
            cur_prov = _me.get("province") or ""
            idx = prov_opts.index(cur_prov) if cur_prov in prov_opts else 0
            f_prov = st.selectbox("籍贯省份", prov_opts, index=idx)
            f_gender = st.radio("性别", ["（保密）", "男", "女"], horizontal=True,
                                index=["（保密）", "男", "女"].index(_me.get("gender") or "（保密）")
                                if (_me.get("gender") or "（保密）") in ["（保密）", "男", "女"] else 0)
            f_class = st.text_input("班级", value=_me.get("class_name") or "")
            f_no = st.text_input("学号", value=_me.get("student_no") or "")
            if st.form_submit_button("💾 保存个人信息", type="primary", use_container_width=True):
                update_student_profile(
                    st.session_state.student_id,
                    province="" if f_prov == "（未填写）" else f_prov,
                    gender="" if f_gender == "（保密）" else f_gender,
                    class_name=f_class.strip(),
                    student_no=f_no.strip(),
                )
                st.success("已保存！")
                st.rerun()
    st.divider()

    st.subheader("快捷功能")
    col1, col2 = st.columns(2)
    quick_action = None
    with col1:
        if st.button("📋 学习计划", use_container_width=True):
            quick_action = "/plan"
        if st.button("📊 学习统计", use_container_width=True):
            quick_action = "/stats"
    with col2:
        if st.button("✏️ 学习打卡", use_container_width=True):
            quick_action = "/checkin"
        if st.button("📄 生成PDF", use_container_width=True):
            quick_action = "/pdf"

    st.divider()

    # ── 老师发布的作业/课件 ──
    st.subheader("📢 老师发布")
    materials = list_materials()
    if materials:
        for m in materials:
            tag = "📄" if m["kind"] == "assignment" else "📚"
            if os.path.isfile(m["filepath"]):
                with open(m["filepath"], "rb") as f:
                    st.download_button(
                        f"{tag} {m['title'][:20]}", data=f.read(),
                        file_name=m["filename"], key=f"smat_{m['id']}",
                        use_container_width=True,
                    )
                if m["note"]:
                    st.caption(f"　{m['note']}")
    else:
        st.caption("老师还没有发布作业或课件。")

    st.divider()

    # ── 作业上传与分析 ──
    st.subheader("📝 上传作业批改")
    st.caption("上传作业，AI 批改并自动调整学习计划")
    uploaded = st.file_uploader(
        "上传作业文件",
        type=["docx", "pptx", "pdf", "png", "jpg", "jpeg", "webp", "bmp", "txt", "md"],
        label_visibility="collapsed",
        key="hw_uploader",
    )
    analyze_clicked = st.button("🔍 批改这份作业", use_container_width=True,
                                type="primary", disabled=(uploaded is None))

    st.divider()

    st.subheader("📚 课程知识库")
    if kb:
        stats = kb.stats()
        st.metric("已加载文件", stats["total"])
        if stats["by_category"]:
            for cat, n in sorted(stats["by_category"].items()):
                st.caption(f"• {cat}：{n} 个")
        if st.button("🔄 重新扫描", use_container_width=True):
            kb.rebuild_index()
            st.success(f"已重新加载 {len(kb.docs)} 个文件")
            st.rerun()
        st.caption(f"路径：`knowledge_base/`")
    else:
        st.warning("知识库未加载")

    st.divider()

    st.subheader("📥 我的 PDF")
    my_dir = student_output_dir(st.session_state.student_id, st.session_state.student_name, create=False)
    pdf_files = sorted(
        glob.glob(os.path.join(my_dir, "*.pdf")),
        key=os.path.getmtime, reverse=True,
    )[:5]
    if pdf_files:
        for fp in pdf_files:
            fname = os.path.basename(fp)
            with open(fp, "rb") as f:
                st.download_button(
                    label=f"⬇️ {fname[:24]}", data=f.read(),
                    file_name=fname, mime="application/pdf",
                    key=fp, use_container_width=True,
                )
    else:
        st.caption("暂无PDF，对话中输入「生成PDF」即可")

    st.divider()

    if st.button("🗑️ 清空对话", use_container_width=True):
        st.session_state.messages = [
            {"role": "assistant", "content": "对话已清空。有什么可以帮你的？"}
        ]
        st.session_state.input_box = ""
        st.rerun()


# ============ 答题小助手视图（内嵌答题小程序）============
if st.session_state.get("nav_view") == "🎯 答题小助手":
    render_quiz()
    st.stop()


# ============ 固定底部输入栏的 CSS ============
st.markdown("""
<style>
/* 固定底部输入栏 —— 深蓝玻璃态 */
.st-key-bottom_bar {
    position: fixed;
    bottom: 0;
    left: var(--sidebar-width, 21rem);
    right: 0;
    background: linear-gradient(180deg, rgba(10,22,40,.82), rgba(7,16,30,.96));
    backdrop-filter: blur(10px);
    padding: 0.5rem 3rem 0.8rem 3rem;
    z-index: 99;
    border-top: 1px solid rgba(0,229,255,.25);
    box-shadow: 0 -4px 18px rgba(0,0,0,.4);
}
/* 收起侧边栏时左边贴边 */
[data-testid="stSidebar"][aria-expanded="false"] ~ .main .st-key-bottom_bar {
    left: 0;
}
/* 消息区底部留白，避免被固定栏遮挡 */
.main .block-container {
    padding-bottom: 7rem;
}
</style>
""", unsafe_allow_html=True)


# ============ 主区：对话消息 ============
st.title("💬 与无损探伤Ai智能体对话")
st.caption(f"{st.session_state.student_name} · {datetime.now().strftime('%Y-%m-%d %H:%M')}")

for msg in st.session_state.messages:
    with st.chat_message(msg["role"]):
        st.markdown(msg["content"])


# ============ 底部固定输入栏：[ 输入框 | 🎤语音 | 发送 ] ============
user_input = None
if quick_action:
    user_input = quick_action

with st.container(key="bottom_bar"):
    c_input, c_mic, c_send, c_space = st.columns([5, 1, 1, 4])

    with c_input:
        text = st.text_input(
            "输入问题",
            placeholder="输入问题，或点右侧 🎤 语音输入...",
            label_visibility="collapsed",
            key="input_box",
        )

    with c_mic:
        audio_val = st.audio_input("🎤 语音", key="mic", label_visibility="collapsed")

    with c_send:
        send_btn = st.button("📤 发送", type="primary", use_container_width=True, key="send")


# ── 语音识别：识别后自动填入输入框 ──
if audio_val is not None:
    # 用 file_id 去重，避免重复识别
    audio_id = getattr(audio_val, "file_id", None) or id(audio_val)
    if audio_id != st.session_state.last_audio_id:
        st.session_state.last_audio_id = audio_id
        audio_bytes = audio_val.getvalue()
        with st.spinner("🎤 正在识别..."):
            result = stt.transcribe_bytes(audio_bytes)
            if result["success"]:
                en = {"whisper": "Whisper离线", "google": "Google", "sphinx": "Sphinx"}.get(
                    result["engine"], result["engine"])
                st.toast(f"✅ 识别成功 ({en})，已填入输入框", icon="🎤")
                # 通过中转变量填入输入框（widget 已创建，需 rerun 后在创建前赋值）
                st.session_state.voice_fill = result["text"]
                st.rerun()
            else:
                st.toast(f"❌ {result['error']}", icon="❌")


# ── 发送 ──
if send_btn and text.strip():
    user_input = text.strip()
    st.session_state.clear_input = True  # 下次渲染前清空输入框


# ============ 处理作业上传批改 ============
if analyze_clicked and uploaded is not None:
    fname = uploaded.name
    st.session_state.messages.append({"role": "user", "content": f"📎 上传作业：{fname}"})
    with st.chat_message("user"):
        st.markdown(f"📎 上传作业：**{fname}**")

    with st.chat_message("assistant"):
        with st.spinner("📖 正在解析作业内容..."):
            from tools.file_reader import read_bytes
            content = read_bytes(uploaded.getvalue(), fname)

        if content.startswith("["):
            response = f"❌ {content}"
            st.markdown(response)
        else:
            with st.spinner("✍️ 老师正在批改、诊断薄弱点并调整学习计划..."):
                assignment_mod = orchestrator.modules["assignment"]
                response = assignment_mod.analyze_content(
                    content, orchestrator.context, source=fname
                )
                # 复用统一后处理：语音播报 + 自动生成批改报告 PDF
                orchestrator._auto_speak(response)
                pdf_note = orchestrator._auto_generate_pdf("作业批改报告")
                if pdf_note:
                    response += "\n\n" + pdf_note
            st.markdown(response)

    st.session_state.messages.append({"role": "assistant", "content": response})
    st.rerun()


# ============ 处理消息 ============
if user_input:
    st.session_state.messages.append({"role": "user", "content": user_input})
    with st.chat_message("user"):
        st.markdown(user_input)

    with st.chat_message("assistant"):
        with st.spinner("思考中..."):
            try:
                response = orchestrator.process(user_input)
            except Exception as e:
                response = f"出错了：{e}"
        st.markdown(response)

    st.session_state.messages.append({"role": "assistant", "content": response})
    st.rerun()
