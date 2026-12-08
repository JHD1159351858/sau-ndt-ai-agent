"""习惯培养模块 - 学习打卡、统计、成就系统

打卡数据按 student_id 持久化到 StudyLog 表，实现多学生隔离。
数据库不可用时，按 student_id 在内存中兜底（不再使用全局共享变量）。
"""
from datetime import datetime, timedelta
from openai import OpenAI
from config import DEEPSEEK_API_KEY, DEEPSEEK_BASE_URL, SYSTEM_PROMPT


class HabitModule:
    """习惯培养模块"""

    def __init__(self):
        self.client = None
        if DEEPSEEK_API_KEY:
            self.client = OpenAI(
                api_key=DEEPSEEK_API_KEY,
                base_url=DEEPSEEK_BASE_URL,
            )
        # 数据库不可用时的兜底，按 student_id 区分，避免多学生串数据
        self._fallback_by_student = {}

    # ---------- 数据读取 ----------

    def _sid(self, context=None) -> int:
        return context.student_id if context and context.student_id else 1

    def _load_logs(self, context=None) -> list:
        """读取当前学生的打卡记录。优先 DB，失败回退内存。"""
        sid = self._sid(context)
        try:
            from database.service import get_logs
            return get_logs(sid)
        except Exception:
            return list(self._fallback_by_student.get(sid, []))

    def execute(self, user_input: str, keywords: list, context=None) -> str:
        """执行习惯培养相关操作"""
        if any(kw in user_input for kw in ["打卡", "签到", "学完了", "学习了"]):
            return self._checkin(user_input, context)
        elif any(kw in user_input for kw in ["统计", "数据", "多少天", "多久"]):
            return self._show_stats(context)
        elif any(kw in user_input for kw in ["报告", "学习报告", "导出报告", "生成报告"]):
            return self._show_stats(context)  # stats + 自动存last_content出PDF
        elif any(kw in user_input for kw in ["成就", "徽章", "奖励"]):
            return self._show_achievements(context)
        else:
            return self._give_advice(user_input, context)

    def _checkin(self, user_input: str, context=None) -> str:
        """学习打卡"""
        today = datetime.now().strftime("%Y-%m-%d")
        now_time = datetime.now().strftime("%H:%M")

        # 解析学习时长
        duration = self._parse_duration(user_input)
        topic = self._parse_topic(user_input)

        log = {
            "date": today,
            "topic": topic,
            "duration": duration,
        }
        # 写入数据库（按学生）；同时写内存兜底
        self._save_log_to_db(log, context)
        sid = self._sid(context)
        self._fallback_by_student.setdefault(sid, []).append(log)

        # 基于该学生的记录计算
        logs = self._load_logs(context)
        streak = self._get_streak(logs)

        result = f"✅ 打卡成功！\n"
        result += f"📅 日期：{today} {now_time}\n"
        result += f"📖 学习内容：{topic if topic else '无损检测概论'}\n"
        result += f"⏱️ 学习时长：{duration}分钟\n"
        result += f"🔥 连续学习：{streak}天\n\n"

        # 成就检测
        achievement = self._check_achievements(streak, len(logs))
        if achievement:
            result += f"🏆 恭喜获得新成就：{achievement}！\n\n"

        # 鼓励语
        encouragement = self._get_encouragement(streak, duration)
        result += f"💪 {encouragement}"

        return result

    def _show_stats(self, context=None) -> str:
        """显示学习统计"""
        logs = self._load_logs(context)
        if not logs:
            return "📊 暂时还没有学习记录哦。输入「打卡」或「学习了XX分钟」开始记录吧！"

        from database.service import compute_stats
        s = compute_stats(self._sid(context), logs)

        result = "📊 --- 学习统计 ---\n\n"
        result += f"📅 累计学习天数：{s['total_days']} 天\n"
        result += f"⏱️ 累计学习时长：{s['total_hours']:.1f} 小时（{s['total_minutes']} 分钟）\n"
        result += f"🔥 当前连续天数：{s['streak']} 天\n"
        result += f"📚 涉及知识点数：{s['topic_count']} 个\n\n"

        if s["total_days"] > 0:
            result += f"📈 日均学习时长：{s['avg_daily']:.0f} 分钟\n"

        # 最近7天学习情况
        result += "\n--- 最近7天 ---\n"
        for d in s["recent7"]:
            if d["studied"]:
                result += f"  {d['date']}: ✅ {d['minutes']}分钟\n"
            else:
                result += f"  {d['date']}: ⬜ 未学习\n"

        # 生成学习报告内容，存入context供自动PDF导出
        if context:
            report = self._build_report(logs, s)
            context.set_last_content(report)

        return result

    def _build_report(self, logs: list, stats: dict) -> str:
        """构建学习报告（Markdown格式，供PDF导出）"""
        today = datetime.now().strftime("%Y-%m-%d")
        report = f"# 学习报告 · {today}\n\n"
        report += "## 学习概览\n\n"
        report += f"- 📅 累计学习天数：**{stats['total_days']} 天**\n"
        report += f"- ⏱️ 累计学习时长：**{stats['total_hours']:.1f} 小时**\n"
        report += f"- 🔥 当前连续学习：**{stats['streak']} 天**\n"
        report += f"- 📚 涉及知识点：**{stats['topic_count']} 个**\n"
        if stats["total_days"] > 0:
            report += f"- 📈 日均学习时长：**{stats['avg_daily']:.0f} 分钟**\n"
        report += "\n## 学习记录详情\n\n"

        # 最近7天表格
        report += "| 日期 | 状态 | 时长 |\n"
        report += "|------|------|------|\n"
        for d in stats["recent7"]:
            if d["studied"]:
                report += f"| {d['date']} | ✅ | {d['minutes']}分钟 |\n"
            else:
                report += f"| {d['date']} | ⬜ | - |\n"

        report += "\n## 成就解锁\n\n"
        achievements = self._get_all_achievements(logs)
        if achievements:
            for a in achievements:
                report += f"- {a['icon']} {a['title']}：{a['description']}\n"
        else:
            report += "暂无成就，继续加油！\n"

        report += f"\n---\n📄 由无损探伤Ai智能体自动生成 · {today}\n"
        return report

    def _show_achievements(self, context=None) -> str:
        """显示成就列表"""
        logs = self._load_logs(context)
        achievements = self._get_all_achievements(logs)

        if not achievements:
            result = "🏆 --- 成就系统 ---\n\n"
            result += "暂时还没有获得成就，继续努力！\n\n"
            result += "可获得的成就：\n"
            result += "  🌱 初学者 - 完成第一次打卡\n"
            result += "  🔥 三天连续 - 连续学习3天\n"
            result += "  ⭐ 一周达人 - 连续学习7天\n"
            result += "  💎 半月之星 - 连续学习15天\n"
            result += "  👑 学习之王 - 连续学习30天\n"
            result += "  📚 博学者 - 累计学习超过20小时\n"
            return result

        result = "🏆 --- 我的成就 ---\n\n"
        for a in achievements:
            result += f"  {a['icon']} {a['title']} - {a['description']}\n"
        return result

    def _give_advice(self, user_input: str, context=None) -> str:
        """给出学习习惯建议"""
        messages = [
            {"role": "system", "content": SYSTEM_PROMPT + "\n\n请根据学生的情况给出学习习惯方面的建议，要具体可执行。"},
            {"role": "user", "content": user_input},
        ]

        try:
            response = self.client.chat.completions.create(
                model="deepseek-chat",
                messages=messages,
                temperature=0.7,
                max_tokens=800,
            )
            return response.choices[0].message.content.strip()
        except Exception as e:
            return f"暂时无法生成建议：{str(e)}"

    def _parse_duration(self, text: str) -> int:
        """解析学习时长（分钟）"""
        import re
        # 匹配 "XX分钟" 或 "XX小时"
        hour_match = re.search(r'(\d+\.?\d*)\s*[小时h]', text)
        min_match = re.search(r'(\d+)\s*分', text)

        if hour_match:
            return int(float(hour_match.group(1)) * 60)
        elif min_match:
            return int(min_match.group(1))
        return 30  # 默认30分钟

    def _parse_topic(self, text: str) -> str:
        """解析学习主题"""
        ndt_topics = ["超声检测", "射线检测", "磁粉检测", "渗透检测", "涡流检测",
                      "UT", "RT", "MT", "PT", "ET", "无损检测"]
        for topic in ndt_topics:
            if topic in text:
                return topic
        return ""

    def _get_streak(self, logs: list) -> int:
        """计算连续学习天数（复用 service 实现）"""
        from database.service import compute_streak
        return compute_streak(logs)

    def _check_achievements(self, streak: int, total_logs: int) -> str:
        """检查是否获得新成就"""
        if total_logs == 1:
            return "🌱 初学者"
        elif streak == 3:
            return "🔥 三天连续"
        elif streak == 7:
            return "⭐ 一周达人"
        elif streak == 15:
            return "💎 半月之星"
        elif streak == 30:
            return "👑 学习之王"
        return ""

    def _get_all_achievements(self, logs: list) -> list:
        """获取所有已获得的成就"""
        achievements = []
        streak = self._get_streak(logs)
        total = len(logs)

        if total >= 1:
            achievements.append({"icon": "🌱", "title": "初学者", "description": "完成第一次打卡"})
        if streak >= 3:
            achievements.append({"icon": "🔥", "title": "三天连续", "description": "连续学习3天"})
        if streak >= 7:
            achievements.append({"icon": "⭐", "title": "一周达人", "description": "连续学习7天"})

        return achievements

    def _get_encouragement(self, streak: int, duration: int) -> str:
        """获取鼓励语"""
        if streak >= 7:
            return "太厉害了！已经连续学习一周，你的坚持令人敬佩！继续保持！"
        elif streak >= 3:
            return "连续三天了！习惯正在养成，再坚持几天就会变成自然！"
        elif duration >= 60:
            return "学了一个多小时，效率很高！注意适当休息哦。"
        else:
            return "每天进步一点点，积少成多！明天继续加油！"

    def _save_log_to_db(self, log: dict, context=None):
        """保存打卡记录到数据库（按学生）"""
        try:
            from database.connection import get_session
            from database.models import StudyLog

            session = get_session()
            student_id = self._sid(context)

            study_log = StudyLog(
                student_id=student_id,
                date=log["date"],
                topic=log.get("topic", ""),
                duration_minutes=log.get("duration", 30),
                completion_rate=1.0,
                notes="",
            )
            session.add(study_log)
            session.commit()
            session.close()
        except Exception:
            pass
