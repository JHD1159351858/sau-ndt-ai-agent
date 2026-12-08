"""上下文管理模块 - 管理对话历史和会话状态"""


class ContextManager:
    """上下文管理器 - 维护对话历史和会话状态"""

    def __init__(self, max_history: int = 20):
        self.max_history = max_history
        self.history = []
        self.student_id = None
        self.student_name = ""
        self.role = "student"  # student / teacher
        self.current_topic = None
        self.last_intent = None
        self.last_content = None

    def add_message(self, role: str, content: str, intent: str = None):
        """添加一条消息到历史"""
        self.history.append({
            "role": role,
            "content": content,
            "intent": intent,
        })
        if len(self.history) > self.max_history:
            self.history = self.history[-self.max_history:]

        if role == "user" and intent:
            self.last_intent = intent

    def get_history(self) -> list:
        """获取对话历史（用于传给LLM）"""
        return [
            {"role": msg["role"], "content": msg["content"]}
            for msg in self.history
        ]

    def get_recent_history(self, n: int = 6) -> list:
        """获取最近n条对话"""
        return [
            {"role": msg["role"], "content": msg["content"]}
            for msg in self.history[-n:]
        ]

    def load_history(self, messages: list):
        """批量回载历史对话（登录时从数据库读出后灌入）。

        messages: [{"role", "content", "intent"(可选)}, ...]，按时间正序。
        """
        for m in messages:
            self.history.append({
                "role": m.get("role"),
                "content": m.get("content"),
                "intent": m.get("intent"),
            })
        if len(self.history) > self.max_history:
            self.history = self.history[-self.max_history:]

    def set_student(self, student_id: int):
        """设置当前学生ID"""
        self.student_id = student_id

    def set_user(self, student_id, name: str = "", role: str = "student"):
        """设置当前登录用户（学生ID、姓名、角色）"""
        self.student_id = student_id
        self.student_name = name or ""
        self.role = role or "student"

    def set_topic(self, topic: str):
        """设置当前讨论主题"""
        self.current_topic = topic

    def set_last_content(self, content: str):
        """保存上一次生成的内容（用于PDF导出等）"""
        self.last_content = content

    def get_last_content(self) -> str:
        """获取上一次生成的内容"""
        return self.last_content or ""

    def clear(self):
        """清空上下文"""
        self.history = []
        self.current_topic = None
        self.last_intent = None
        self.last_content = None
