"""意图识别模块 - 使用DeepSeek对用户输入进行意图分类"""
import json
from openai import OpenAI
from config import DEEPSEEK_API_KEY, DEEPSEEK_BASE_URL

INTENT_PROMPT = """你是一个意图分类器。根据用户的输入，判断其意图属于以下哪个类别：

1. knowledge - 知识点讲解（用户想了解某个概念、原理、方法）
2. homework - 作业答疑（用户在问某道题怎么做、解题思路）
3. plan - 学习规划（用户想制定/查看/调整学习计划）
4. habit - 习惯培养（用户想打卡、查看学习统计、成就）
5. search - 搜索资料（用户想找题目、资料、参考内容）
6. pdf - 生成PDF（用户想导出/生成文档）
7. voice - 语音交互（用户想用语音输入、朗读内容、语音对话）
8. assignment - 作业分析（用户上传/提交自己做的作业，要批改、分析、检查）
9. chat - 闲聊（问候、闲聊、不属于以上类别的）

请只返回一个JSON对象，格式如下：
{"intent": "类别名称", "keywords": ["关键词1", "关键词2"], "detail": "简要说明用户的具体需求"}

注意：
- 如果用户说"帮我找一些XX题"、"搜一下XX"，归类为 search
- 如果用户说"生成PDF"、"导出"、"做成文档"，归类为 pdf
- 如果用户说"这道题怎么做"、"帮我解答"，归类为 homework
- 如果用户说"什么是XX"、"讲一下XX"、"XX的原理"，归类为 knowledge
- 如果用户说"制定计划"、"学习安排"，归类为 plan
- 如果用户说"打卡"、"学习了多久"、"统计"，归类为 habit
- 如果用户说"语音输入"、"说句话"、"朗读"、"读出来"，归类为 voice
- 如果用户说"分析作业"、"批改作业"、"检查我的作业"、"我做的作业"，归类为 assignment
"""


class IntentRecognizer:
    """意图识别器"""

    def __init__(self):
        self.client = None
        if DEEPSEEK_API_KEY:
            self.client = OpenAI(
                api_key=DEEPSEEK_API_KEY,
                base_url=DEEPSEEK_BASE_URL,
            )

    def recognize(self, user_input: str, context: list = None) -> dict:
        """识别用户输入的意图"""
        messages = [
            {"role": "system", "content": INTENT_PROMPT},
        ]

        if context:
            recent_context = context[-4:]
            for msg in recent_context:
                messages.append({"role": msg["role"], "content": msg["content"][:200]})

        messages.append({"role": "user", "content": user_input})

        if not self.client:
            return self._fallback_recognize(user_input)

        try:
            response = self.client.chat.completions.create(
                model="deepseek-chat",
                messages=messages,
                temperature=0.1,
                max_tokens=200,
            )
            result_text = response.choices[0].message.content.strip()

            if "```json" in result_text:
                result_text = result_text.split("```json")[1].split("```")[0].strip()
            elif "```" in result_text:
                result_text = result_text.split("```")[1].split("```")[0].strip()

            result = json.loads(result_text)
            return {
                "intent": result.get("intent", "chat"),
                "keywords": result.get("keywords", []),
                "detail": result.get("detail", ""),
            }
        except (json.JSONDecodeError, Exception):
            return self._fallback_recognize(user_input)

    def _fallback_recognize(self, user_input: str) -> dict:
        """基于规则的后备意图识别"""
        input_lower = user_input.lower()

        if any(kw in input_lower for kw in ["打卡", "统计", "学了多久", "学了", "连续", "成就"]):
            return {"intent": "habit", "keywords": [], "detail": user_input}

        if any(kw in input_lower for kw in ["计划", "规划", "安排", "目标"]):
            return {"intent": "plan", "keywords": [], "detail": user_input}

        if any(kw in input_lower for kw in ["pdf", "导出", "生成文档", "生成试卷"]):
            return {"intent": "pdf", "keywords": [], "detail": user_input}

        if any(kw in input_lower for kw in ["语音", "说话", "讲话", "朗读", "读出来", "读一下",
                                              "念一下", "念出来", "闭嘴", "别念了", "停止朗读",
                                              "语音对话", "语音聊天"]):
            return {"intent": "voice", "keywords": [], "detail": user_input}

        if any(kw in input_lower for kw in ["分析作业", "批改作业", "检查作业", "批改", "我做的作业",
                                              "上传作业", "我的作业"]):
            return {"intent": "assignment", "keywords": [], "detail": user_input}

        if any(kw in input_lower for kw in ["搜索", "搜一下", "找一些", "查找", "下载"]):
            return {"intent": "search", "keywords": [], "detail": user_input}

        if any(kw in input_lower for kw in ["这道题", "怎么做", "解答", "解题", "题目", "答案"]):
            return {"intent": "homework", "keywords": [], "detail": user_input}

        if any(kw in input_lower for kw in ["什么是", "讲一下", "原理", "概念", "方法", "区别", "特点"]):
            return {"intent": "knowledge", "keywords": [], "detail": user_input}

        return {"intent": "chat", "keywords": [], "detail": user_input}
