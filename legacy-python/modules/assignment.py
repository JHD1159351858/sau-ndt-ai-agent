"""
作业分析模块 — 读取学生上传的作业，诊断掌握情况，自动调整学习计划

工作流程：
1. 解析作业文件（Word/PPT/PDF/图片）→ 文本内容
2. LLM 分析：识别题目、判断对错、诊断薄弱知识点
3. 根据薄弱点自动调整学习计划
4. 生成诊断报告（供 PDF 导出）
"""
import os
import re
import json
from openai import OpenAI
from config import DEEPSEEK_API_KEY, DEEPSEEK_BASE_URL, SYSTEM_PROMPT


ANALYZE_PROMPT = """你是一位无损检测课程老师，正在批改学生上传的作业。请仔细分析作业内容，完成以下工作：

1. 识别作业里的题目和学生的作答
2. 判断每道题的对错，指出错误原因
3. 诊断学生在哪些知识点上掌握不足（薄弱知识点）
4. 给出针对性的学习建议

请用以下结构输出：

[课堂点评]
（像老师当面讲评一样，用 150~250 字简明扼要地总结这次作业的整体情况：做得怎么样、主要问题在哪、接下来重点补什么。口语化、适合朗读。）

[详细批改]
（逐题点评：题号、对错、错误分析、正确思路。结构化 Markdown 格式。）

[薄弱知识点]
（仅输出一个 JSON 数组，列出薄弱知识点关键词，例如：["超声检测声速计算", "射线检测安全防护"]。如果作业完成得很好没有明显薄弱点，输出 []）

[得分]
（根据作业整体正确率给出一个 0-100 的整数分数，仅输出数字本身，例如：85）
"""


class AssignmentModule:
    """作业分析模块"""

    def __init__(self):
        self.client = None
        if DEEPSEEK_API_KEY:
            self.client = OpenAI(
                api_key=DEEPSEEK_API_KEY,
                base_url=DEEPSEEK_BASE_URL,
            )

    def execute(self, user_input: str, keywords: list, context=None) -> str:
        """CLI 入口：从「分析作业 <文件路径>」中解析路径并分析"""
        path = self._extract_path(user_input)
        if not path:
            return (
                "📂 请提供作业文件路径，例如：\n"
                "   分析作业 C:/Users/xxx/作业.docx\n"
                "   /homework C:/Users/xxx/作业.jpg\n\n"
                "支持格式：Word(.docx) / PPT(.pptx) / PDF / 图片(.jpg/.png) / 文本\n"
                "💡 Web 界面可直接点击「上传作业」按钮，更方便。"
            )

        if not os.path.exists(path):
            return f"❌ 文件不存在：{path}\n请检查路径是否正确。"

        # 解析文件
        from tools.file_reader import read_file
        content = read_file(path)
        if content.startswith("["):  # 解析失败/不支持
            return f"❌ {content}"

        return self.analyze_content(content, context, source=os.path.basename(path))

    def analyze_content(self, content: str, context=None, source: str = "作业") -> str:
        """分析作业内容（核心逻辑），供 CLI 和 Web 共用

        Args:
            content: 作业文本内容
            context: 会话上下文
            source: 来源文件名（用于显示）

        Returns:
            简要点评 + 计划调整说明
        """
        if not self.client:
            return "❌ 作业分析需要 DeepSeek API，请先配置 DEEPSEEK_API_KEY。"

        if not content or len(content.strip()) < 5:
            return "❌ 作业内容为空或过短，无法分析。请确认文件内容或图片清晰度。"

        messages = [
            {"role": "system", "content": SYSTEM_PROMPT + "\n\n" + ANALYZE_PROMPT},
            {"role": "user", "content": f"以下是学生上传的作业（来源：{source}）：\n\n{content[:4000]}"},
        ]

        try:
            response = self.client.chat.completions.create(
                model="deepseek-chat",
                messages=messages,
                temperature=0.4,
                max_tokens=2500,
            )
            result = response.choices[0].message.content.strip()
        except Exception as e:
            return f"❌ 作业分析服务暂时不可用：{str(e)}"

        # 拆分各部分
        comment, detail, weak_points, score = self._split_result(result)

        # 详细批改报告存入上下文，供 orchestrator 自动生成 PDF
        if context:
            report = f"# 作业批改报告 · {source}\n\n"
            if score is not None:
                report += f"**本次得分：{score:.0f} 分**\n\n"
            report += f"## 批改详情\n\n{detail}"
            if weak_points:
                report += "\n\n## 薄弱知识点\n\n" + "\n".join(f"- {w}" for w in weak_points)
            context.set_last_content(report)

        # 根据薄弱知识点自动调整学习计划
        plan_note = ""
        plan_adjusted = ""
        if weak_points:
            plan_adjusted = self._adjust_plan(weak_points, context)
            if plan_adjusted:
                plan_note = (
                    "\n\n━━━━━━━━━━━━━━━━━━━━\n"
                    f"📋 已根据薄弱点【{('、'.join(weak_points))[:50]}】自动调整学习计划：\n\n"
                    + plan_adjusted
                )

        # 批改结果落库 + 更新学生短板（供教师端查看）
        self._save_record(context, source, comment, detail, weak_points, plan_adjusted)

        # 成绩落库（用于分级统计与地图可视化）
        if context and getattr(context, "student_id", None) and score is not None:
            try:
                from database.service import add_exam_score
                add_exam_score(context.student_id, score, source or "作业批改")
            except Exception:
                pass

        score_note = f"📊 本次得分：{score:.0f} 分（{self._level(score)}）\n\n" if score is not None else ""
        reply = score_note + comment + plan_note
        return reply

    @staticmethod
    def _level(score) -> str:
        if score >= 90:
            return "优秀"
        if score >= 80:
            return "良好"
        if score >= 60:
            return "及格"
        return "待提高"

    def _save_record(self, context, source, comment, detail, weak_points, plan_text):
        """保存批改记录到数据库，并合并薄弱点到学生档案。DB 异常静默兜底。"""
        if not context or not getattr(context, "student_id", None):
            return
        try:
            from database.connection import get_session
            from database.models import AssignmentRecord, Student

            session = get_session()
            try:
                record = AssignmentRecord(
                    student_id=context.student_id,
                    source=source or "作业",
                    comment=comment or "",
                    detail=detail or "",
                    weak_points=weak_points or [],
                    plan_text=plan_text or "",
                )
                session.add(record)

                # 合并薄弱点到 Student.weak_points（去重）
                if weak_points:
                    student = session.query(Student).filter_by(id=context.student_id).first()
                    if student:
                        existing = list(student.weak_points or [])
                        merged = existing + [w for w in weak_points if w not in existing]
                        student.weak_points = merged

                session.commit()
            finally:
                session.close()
        except Exception:
            pass

    def _adjust_plan(self, weak_points: list, context=None) -> str:
        """调用学习规划模块，根据薄弱点调整计划"""
        try:
            from modules.planner import PlanModule
            planner = PlanModule()
            return planner.adjust_by_weakness(weak_points, context)
        except Exception:
            return ""

    def _extract_path(self, user_input: str) -> str:
        """从用户输入中提取文件路径"""
        # 去掉触发词
        text = user_input
        for kw in ["分析作业", "批改作业", "检查作业", "/homework", "分析", "批改"]:
            text = text.replace(kw, "")
        text = text.strip().strip('"').strip("'")
        # 看起来像路径（含 / \ 或扩展名）
        if text and (("/" in text) or ("\\" in text) or re.search(r"\.\w{2,5}$", text)):
            return text
        return ""

    def _split_result(self, result: str):
        """拆分课堂点评、详细批改、薄弱知识点、得分"""
        comment, detail, weak_points, score = "", result, [], None

        # 提取课堂点评
        m_comment = re.search(r"\[课堂点评\](.*?)(?=\[详细批改\]|\[薄弱知识点\]|\[得分\]|$)", result, re.S)
        if m_comment:
            comment = m_comment.group(1).strip()

        # 提取详细批改
        m_detail = re.search(r"\[详细批改\](.*?)(?=\[薄弱知识点\]|\[得分\]|$)", result, re.S)
        if m_detail:
            detail = m_detail.group(1).strip()

        # 提取薄弱知识点 JSON 数组
        m_weak = re.search(r"\[薄弱知识点\](.*?)(?=\[得分\]|$)", result, re.S)
        if m_weak:
            weak_raw = m_weak.group(1).strip()
            json_match = re.search(r"\[.*?\]", weak_raw, re.S)
            if json_match:
                try:
                    weak_points = json.loads(json_match.group(0))
                    weak_points = [str(w).strip() for w in weak_points if str(w).strip()]
                except Exception:
                    weak_points = []

        # 提取得分（0-100）
        m_score = re.search(r"\[得分\]\D*(\d{1,3}(?:\.\d+)?)", result, re.S)
        if m_score:
            try:
                val = float(m_score.group(1))
                if 0 <= val <= 100:
                    score = val
            except Exception:
                score = None

        # 兜底：没解析出点评就用全文前段
        if not comment:
            comment = (detail or result)[:250]

        return comment, detail, weak_points, score
