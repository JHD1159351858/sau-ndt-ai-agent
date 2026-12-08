"""作业答疑模块 - 解答学生作业问题，提供解题思路"""
from openai import OpenAI
from config import DEEPSEEK_API_KEY, DEEPSEEK_BASE_URL, SYSTEM_PROMPT


HOMEWORK_PROMPT = """你现在要帮助学生解答作业题目。请按照以下教学方法：

**重要原则：引导式教学，先给思路再给答案**

1. 首先分析题目类型（选择题/填空题/简答题/计算题/分析题）
2. 提炼题目中的关键信息和考查知识点
3. 给出解题思路（分步骤引导，不要直接给答案）
4. 详细的解题过程
5. 最终答案
6. 解题总结（这类题的一般解法、易错点提醒）
7. 推荐一道类似的练习题（自行出题）

格式要求：
- 用【分析】【思路】【解答】【答案】【总结】【练习】标注各部分
- 计算题要列出每一步的公式和数值代入过程
- 如果是选择题，要说明每个选项对错的原因
"""


class HomeworkModule:
    """作业答疑模块"""

    def __init__(self):
        self.client = None
        if DEEPSEEK_API_KEY:
            self.client = OpenAI(
                api_key=DEEPSEEK_API_KEY,
                base_url=DEEPSEEK_BASE_URL,
            )

    def execute(self, user_input: str, keywords: list, context=None) -> str:
        """执行作业答疑"""
        messages = [
            {"role": "system", "content": SYSTEM_PROMPT + "\n\n" + HOMEWORK_PROMPT},
        ]

        if context:
            messages.extend(context.get_recent_history())

        messages.append({"role": "user", "content": user_input})

        try:
            response = self.client.chat.completions.create(
                model="deepseek-chat",
                messages=messages,
                temperature=0.3,
                max_tokens=2500,
            )
            content = response.choices[0].message.content.strip()

            if context:
                context.set_last_content(content)

            return content
        except Exception as e:
            return f"抱歉，作业答疑服务暂时不可用：{str(e)}"
