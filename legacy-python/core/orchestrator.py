"""中央调度器 - Agent的核心控制中心"""
from core.intent import IntentRecognizer
from core.context import ContextManager
from modules.knowledge import KnowledgeModule
from modules.homework import HomeworkModule
from modules.planner import PlanModule
from modules.habit import HabitModule
from modules.voice import VoiceModule
from modules.assignment import AssignmentModule
from tools.search import SearchModule
from tools.pdf_generator import PDFModule


class Orchestrator:
    """中央调度器 - 负责意图识别、模块调度、上下文管理"""

    # 内容型意图：回答涉及可成文的内容（讲义/计划/题目/解答/批改），需自动导出 PDF
    PDF_INTENTS = {"knowledge", "plan", "search", "homework", "assignment"}

    def __init__(self, student_id=1, student_name="同学", role="student"):
        self.intent_recognizer = IntentRecognizer()
        self.context = ContextManager()

        self.modules = {
            "knowledge": KnowledgeModule(),
            "homework": HomeworkModule(),
            "plan": PlanModule(),
            "habit": HabitModule(),
            "voice": VoiceModule(),
            "assignment": AssignmentModule(),
            "search": SearchModule(),
            "pdf": PDFModule(),
        }

        self.context.set_user(student_id, student_name, role)

        # 学生登录时回载其历史对话，保证跨会话的学情连续性
        if role == "student" and student_id:
            try:
                from database.service import load_recent_chats
                self.context.load_history(load_recent_chats(student_id, limit=20))
            except Exception:
                pass

    def process(self, user_input: str) -> str:
        """处理用户输入，返回Agent回复"""
        # 处理特殊命令
        if user_input.startswith("/"):
            return self._handle_command(user_input)

        # 意图识别
        intent_result = self.intent_recognizer.recognize(
            user_input, self.context.get_recent_history()
        )
        intent = intent_result["intent"]
        keywords = intent_result["keywords"]

        # 记录用户消息（内存 + 持久化到 ChatHistory）
        self.context.add_message("user", user_input, intent)
        self._persist_chat("user", user_input, intent)

        # 记录模块执行前的 last_content，用于判断模块是否自行设置了导出内容
        content_before = self.context.last_content

        # 根据意图调度模块
        if intent == "chat":
            response = self._handle_chat(user_input)
        elif intent in self.modules:
            module = self.modules[intent]
            response = module.execute(
                user_input=user_input,
                keywords=keywords,
                context=self.context,
            )
        else:
            response = self._handle_chat(user_input)

        # 若模块已自行设置 last_content（如知识讲解存的是详细讲义），则保留不覆盖
        if self.context.last_content == content_before:
            self.context.set_last_content(response)

        # ===== 统一后处理：简要语音播报 + 内容型自动生成 PDF =====
        # 1) 语音播报简要内容
        self._auto_speak(response)

        # 2) 内容型回答自动导出 PDF（闲聊/打卡等无内容则直接结束）
        if intent in self.PDF_INTENTS:
            pdf_note = self._auto_generate_pdf(user_input)
            if pdf_note:
                response = response + "\n\n" + pdf_note

        # 记录助手回复（内存 + 持久化）
        self.context.add_message("assistant", response, intent)
        self._persist_chat("assistant", response, intent)
        return response

    def _persist_chat(self, role: str, content: str, intent: str):
        """把对话写入 ChatHistory（仅学生，教师 student_id=0 跳过）。静默兜底。"""
        if self.context.role != "student" or not self.context.student_id:
            return
        try:
            from database.service import save_chat
            save_chat(self.context.student_id, role, content, intent)
        except Exception:
            pass

    def _auto_speak(self, text: str) -> bool:
        """自动语音播报回答的简要部分（截取开头，避免朗读冗长全文）"""
        try:
            from tools.speech import get_tts
            tts = get_tts()
            if not tts.is_available:
                return False

            # 去掉操作提示后缀，提取正文
            brief = text.split("━━━")[0].strip()
            if not brief:
                brief = text

            # 截断到合适长度，在句号处断开，保证语音简要
            if len(brief) > 220:
                cut = brief[:220]
                for punct in ["。", "！", "？", "\n"]:
                    idx = cut.rfind(punct)
                    if idx > 80:
                        cut = cut[: idx + 1]
                        break
                brief = cut

            tts.speak(brief, block=False)
            return True
        except Exception:
            return False

    def _auto_generate_pdf(self, user_input: str):
        """内容型回答自动生成 PDF，返回提示文案；无可导出内容则返回 None"""
        content = self.context.get_last_content()
        if not content or len(content.strip()) < 50:
            return None
        try:
            return self.modules["pdf"].execute(
                user_input=user_input,
                keywords=[],
                context=self.context,
            )
        except Exception:
            return None

    def _handle_command(self, command: str) -> str:
        """处理斜杠命令"""
        cmd = command.strip().lower()

        if cmd == "/plan":
            return self.modules["plan"].execute(
                user_input="查看我的学习计划",
                keywords=["查看", "计划"],
                context=self.context,
            )
        elif cmd == "/checkin":
            return self.modules["habit"].execute(
                user_input="学习打卡",
                keywords=["打卡"],
                context=self.context,
            )
        elif cmd == "/stats":
            return self.modules["habit"].execute(
                user_input="查看学习统计",
                keywords=["统计"],
                context=self.context,
            )
        elif cmd == "/report":
            # 生成学习报告 + 自动PDF导出
            resp = self.modules["habit"].execute(
                user_input="生成学习报告",
                keywords=["报告", "统计"],
                context=self.context,
            )
            pdf_note = self._auto_generate_pdf("学习报告")
            if pdf_note:
                resp += "\n\n" + pdf_note
            return resp
        elif cmd == "/voice":
            return self.modules["voice"].execute(
                user_input="语音输入",
                keywords=["语音", "输入"],
                context=self.context,
            )
        elif cmd == "/speak":
            return self.modules["voice"].execute(
                user_input="朗读一下",
                keywords=["朗读"],
                context=self.context,
            )
        elif cmd == "/voicechat":
            return self.modules["voice"].execute(
                user_input="语音对话",
                keywords=["语音", "对话"],
                context=self.context,
            )
        elif cmd == "/search":
            return "请告诉我你想搜索什么内容？例如：/search 超声检测练习题"
        elif cmd.startswith("/search "):
            query = cmd[8:]
            return self.modules["search"].execute(
                user_input=query,
                keywords=[query],
                context=self.context,
            )
        elif cmd == "/homework":
            return (
                "📂 请在命令后附上作业文件路径，例如：\n"
                "   /homework C:/Users/xxx/作业.docx\n"
                "支持 Word/PPT/PDF/图片/文本。Web 界面可直接点「上传作业」。"
            )
        elif cmd.startswith("/homework "):
            # 用原始 command 保留路径大小写
            resp = self.modules["assignment"].execute(
                user_input=command,
                keywords=[],
                context=self.context,
            )
            # 命令路径也自动生成批改报告 PDF
            pdf_note = self._auto_generate_pdf("作业批改报告")
            if pdf_note:
                resp += "\n\n" + pdf_note
            return resp
        elif cmd == "/pdf":
            return self.modules["pdf"].execute(
                user_input="生成PDF",
                keywords=["pdf"],
                context=self.context,
            )
        elif cmd == "/profile":
            return self._show_profile()
        elif cmd == "/students":
            if self.context.role != "teacher":
                return "该命令仅教师端可用。"
            return self.teacher_overview()
        elif cmd.startswith("/student "):
            if self.context.role != "teacher":
                return "该命令仅教师端可用。"
            return self.student_detail(command[len("/student "):].strip())
        elif cmd == "/materials":
            if self.context.role != "teacher":
                return "该命令仅教师端可用。"
            return self.list_materials_text()
        else:
            return f"未知命令: {command}。输入 /help 查看帮助。"

    def teacher_overview(self) -> str:
        """教师端：输出全班学生学习概览看板（文字版）"""
        try:
            from database.service import all_students_overview
            rows = all_students_overview()
        except Exception as e:
            return f"无法读取全班数据：{e}"

        if not rows:
            return "📋 班级中还没有学生记录。"

        result = "📋 ===== 全班学习概览 =====\n\n"
        result += f"班级人数：{len(rows)} 人\n\n"
        for r in rows:
            last = r["last_active"] or "从未"
            result += (
                f"👤 {r['name']}\n"
                f"   累计 {r['total_days']} 天 / {r['total_hours']:.1f} 小时"
                f" · 连续 {r['streak']} 天\n"
                f"   计划 {r['plans']} 个 · PDF {r['pdfs']} 份 · 最近活跃：{last}\n\n"
            )
        result += "💡 输入 /student <姓名> 查看某位学生的详细情况。"
        return result

    def student_detail(self, name: str) -> str:
        """教师端：查看单个学生的详细学习情况"""
        if not name:
            return "请指定学生姓名，例如：/student 张三"
        try:
            from database.service import (
                find_student_by_name, student_overview, list_assignment_records,
            )
            stu = find_student_by_name(name)
            if not stu:
                return f"未找到名为「{name}」的学生。"
            o = student_overview(stu["id"], stu["name"])
            records = list_assignment_records(stu["id"])
        except Exception as e:
            return f"读取学生数据失败：{e}"

        result = f"👤 ===== {o['name']} 的学习情况 =====\n\n"
        result += f"📅 累计学习：{o['total_days']} 天 / {o['total_hours']:.1f} 小时\n"
        result += f"🔥 当前连续：{o['streak']} 天\n"
        result += f"📚 涉及知识点：{o['topic_count']} 个\n"
        result += f"📈 日均时长：{o['avg_daily']:.0f} 分钟\n"
        result += f"📋 学习计划：{o['plans']} 个\n"
        result += f"📄 已生成 PDF：{o['pdfs']} 份\n"
        result += f"📝 作业批改：{o['assignment_count']} 次"
        result += f"（最近 {o['last_graded']}）\n" if o["last_graded"] else "\n"
        result += f"🕐 最近活跃：{o['last_active'] or '从未'}\n\n"

        # 薄弱知识点
        weak = o.get("weak_points") or []
        result += "⚠️ 薄弱知识点：" + ("、".join(weak) if weak else "暂无") + "\n\n"

        # 最近一次批改
        if records:
            r = records[0]
            result += f"--- 最近一次批改（{r['source']} · {r['created_at']}）---\n"
            result += (r["comment"] or "（无点评）")[:300] + "\n"
            if r["plan_text"]:
                result += "\n📋 据此生成的学习计划（摘要）：\n"
                result += r["plan_text"][:300] + "...\n"
            result += "\n"

        result += "--- 最近7天打卡 ---\n"
        for d in o["recent7"]:
            mark = f"✅ {d['minutes']}分钟" if d["studied"] else "⬜ 未学习"
            result += f"  {d['date']}: {mark}\n"
        return result

    def list_materials_text(self) -> str:
        """教师端：列出已发布的作业/课件"""
        try:
            from database.service import list_materials
            mats = list_materials()
        except Exception as e:
            return f"读取发布物料失败：{e}"

        if not mats:
            return "📢 还没有发布任何作业或课件。请在 Web 教师端「发布作业/课件」上传。"

        result = "📢 ===== 已发布的作业/课件 =====\n\n"
        for m in mats:
            tag = "📄 作业" if m["kind"] == "assignment" else "📚 课件"
            result += f"{tag} | {m['title']}（{m['filename']}） · {m['created_at']}\n"
            if m["note"]:
                result += f"      备注：{m['note']}\n"
        return result

    def _handle_chat(self, user_input: str) -> str:
        """处理闲聊"""
        from openai import OpenAI
        from config import DEEPSEEK_API_KEY, DEEPSEEK_BASE_URL, SYSTEM_PROMPT

        client = OpenAI(api_key=DEEPSEEK_API_KEY, base_url=DEEPSEEK_BASE_URL)

        messages = [{"role": "system", "content": SYSTEM_PROMPT}]
        messages.extend(self.context.get_recent_history())

        try:
            response = client.chat.completions.create(
                model="deepseek-chat",
                messages=messages,
                temperature=0.7,
                max_tokens=1000,
            )
            return response.choices[0].message.content.strip()
        except Exception as e:
            return f"抱歉，我遇到了一些问题：{str(e)}"

    def _show_profile(self) -> str:
        """显示学生档案"""
        try:
            from database.connection import get_session
            from database.models import Student
            session = get_session()
            student = session.query(Student).filter_by(id=self.context.student_id).first()
            if student:
                return (
                    f"--- 学生档案 ---\n"
                    f"姓名：{student.name}\n"
                    f"专业：{student.major}\n"
                    f"年级：{student.grade}\n"
                    f"学习风格：{student.learning_style}\n"
                    f"薄弱知识点：{', '.join(student.weak_points) if student.weak_points else '暂无'}"
                )
            else:
                return "尚未创建学生档案。请告诉我你的姓名、专业和年级，我来为你创建。"
        except Exception:
            return "数据库未连接，无法查看档案。"
