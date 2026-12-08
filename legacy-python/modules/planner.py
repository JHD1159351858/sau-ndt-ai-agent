"""学习规划模块 - 制定和管理个性化学习计划"""
from datetime import datetime, timedelta
from openai import OpenAI
from config import DEEPSEEK_API_KEY, DEEPSEEK_BASE_URL, SYSTEM_PROMPT


PLAN_PROMPT = """你现在要帮助学生制定无损检测概论课程的学习计划。

无损检测概论课程主要章节：
1. 无损检测概述（定义、分类、发展历史、应用领域）
2. 超声检测（UT）（原理、设备、方法、应用）
3. 射线检测（RT）（X射线/γ射线原理、设备、安全防护）
4. 磁粉检测（MT）（原理、磁化方法、磁粉种类、应用）
5. 渗透检测（PT）（原理、渗透剂、操作流程、应用）
6. 涡流检测（ET）（原理、线圈设计、信号分析、应用）
7. 其他检测方法（声发射、红外、微波等）
8. 无损检测标准与质量管理

制定计划时需要考虑：
- 学生的当前进度和薄弱环节
- 可用学习时间
- 考试/目标日期
- 知识点之间的依赖关系（先学基础再学具体方法）

请输出结构化的学习计划，包含：每周任务、每日安排、预计时长、重点标注。
"""


class PlanModule:
    """学习规划模块"""

    def __init__(self):
        self.client = None
        if DEEPSEEK_API_KEY:
            self.client = OpenAI(
                api_key=DEEPSEEK_API_KEY,
                base_url=DEEPSEEK_BASE_URL,
            )

    def execute(self, user_input: str, keywords: list, context=None) -> str:
        """执行学习规划"""
        # 判断是查看计划还是制定计划
        if any(kw in user_input for kw in ["查看", "我的计划", "当前计划", "进度"]):
            return self._view_plan(context)
        elif any(kw in user_input for kw in ["调整", "修改", "更新"]):
            return self._adjust_plan(user_input, context)
        else:
            return self._create_plan(user_input, keywords, context)

    def _learning_profile(self, context=None) -> str:
        """取该生学情档案文本，注入计划提示词以个性化决策。"""
        if not context or not getattr(context, "student_id", None):
            return ""
        try:
            from database.service import build_learning_profile
            return build_learning_profile(context.student_id)
        except Exception:
            return ""

    def _create_plan(self, user_input: str, keywords: list, context=None) -> str:
        """制定新的学习计划"""
        messages = [
            {"role": "system", "content": SYSTEM_PROMPT + "\n\n" + PLAN_PROMPT},
        ]

        if context:
            messages.extend(context.get_recent_history())

        today = datetime.now().strftime("%Y-%m-%d")
        profile = self._learning_profile(context)
        messages.append({
            "role": "user",
            "content": (
                f"今天是{today}。{user_input}\n"
                + (profile + "\n\n" if profile else "")
                + "请结合上面的学情档案，帮我制定一个有针对性的个性化学习计划。"
            ),
        })

        try:
            response = self.client.chat.completions.create(
                model="deepseek-chat",
                messages=messages,
                temperature=0.7,
                max_tokens=2000,
            )
            content = response.choices[0].message.content.strip()

            # 尝试保存到数据库
            self._save_plan_to_db(content, context)

            if context:
                context.set_last_content(content)

            return content + "\n\n💡 提示：输入 /plan 可以随时查看计划，输入「调整计划」可以修改。"
        except Exception as e:
            return f"抱歉，学习规划服务暂时不可用：{str(e)}"

    def _view_plan(self, context=None) -> str:
        """查看当前学习计划"""
        try:
            from database.connection import get_session
            from database.models import StudyPlan, PlanTask

            session = get_session()
            student_id = context.student_id if context else 1

            plan = session.query(StudyPlan).filter_by(
                student_id=student_id, status="active"
            ).order_by(StudyPlan.created_at.desc()).first()

            if not plan:
                return "你还没有学习计划。告诉我你的学习目标和可用时间，我来帮你制定一个！"

            tasks = session.query(PlanTask).filter_by(plan_id=plan.id).all()

            result = f"📋 当前学习计划：{plan.title}\n"
            result += f"🎯 目标：{plan.goal}\n"
            result += f"📅 周期：{plan.start_date} ~ {plan.end_date}\n\n"

            completed = sum(1 for t in tasks if t.status == "completed")
            total = len(tasks)
            result += f"📊 进度：{completed}/{total} ({completed/total*100:.0f}%)\n\n"

            result += "--- 任务列表 ---\n"
            for t in tasks:
                status_icon = "✅" if t.status == "completed" else "⏳" if t.status == "in_progress" else "⬜"
                result += f"{status_icon} [{t.chapter}] {t.topic} ({t.estimated_hours}h)\n"

            session.close()
            return result
        except Exception:
            return "暂时无法读取计划数据。请直接告诉我你的学习需求，我来帮你规划。"

    def _adjust_plan(self, user_input: str, context=None) -> str:
        """调整学习计划"""
        messages = [
            {"role": "system", "content": SYSTEM_PROMPT + "\n\n" + PLAN_PROMPT},
            {"role": "user", "content": f"我需要调整学习计划：{user_input}"},
        ]

        try:
            response = self.client.chat.completions.create(
                model="deepseek-chat",
                messages=messages,
                temperature=0.7,
                max_tokens=1500,
            )
            content = response.choices[0].message.content.strip()
            if context:
                context.set_last_content(content)
            return content
        except Exception as e:
            return f"调整计划时遇到问题：{str(e)}"

    def adjust_by_weakness(self, weak_points: list, context=None) -> str:
        """根据作业暴露的薄弱知识点，自动调整/重新规划学习计划

        Args:
            weak_points: 薄弱知识点列表（如 ["超声检测声速计算", "射线检测安全防护"]）
            context: 会话上下文

        Returns:
            调整后的计划说明
        """
        if not weak_points:
            return ""

        weak_text = "、".join(weak_points)
        profile = self._learning_profile(context)
        messages = [
            {"role": "system", "content": SYSTEM_PROMPT + "\n\n" + PLAN_PROMPT},
            {"role": "user", "content": (
                f"根据最近一次作业分析，学生在以下知识点上比较薄弱：{weak_text}。\n"
                + (profile + "\n" if profile else "")
                + f"请据此调整学习计划：重点加强这些薄弱知识点的复习时间和练习量，"
                f"结合该生既往学情，在计划中明确标注需要重点突破的内容。给出调整后的学习计划安排。"
            )},
        ]

        try:
            response = self.client.chat.completions.create(
                model="deepseek-chat",
                messages=messages,
                temperature=0.7,
                max_tokens=1800,
            )
            content = response.choices[0].message.content.strip()
            # 持久化调整后的计划
            self._save_plan_to_db(content, context)
            return content
        except Exception as e:
            return f"（计划调整失败：{str(e)}）"

    def _save_plan_to_db(self, plan_content: str, context=None):
        """将计划保存到数据库"""
        try:
            from database.connection import get_session
            from database.models import StudyPlan

            session = get_session()
            student_id = context.student_id if context else 1
            today = datetime.now()

            plan = StudyPlan(
                student_id=student_id,
                title="无损检测概论学习计划",
                goal="系统掌握无损检测概论课程知识",
                start_date=today.strftime("%Y-%m-%d"),
                end_date=(today + timedelta(days=30)).strftime("%Y-%m-%d"),
                status="active",
            )
            session.add(plan)
            session.commit()
            session.close()
        except Exception:
            pass
