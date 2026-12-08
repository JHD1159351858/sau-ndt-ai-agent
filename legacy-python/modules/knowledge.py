"""知识讲解模块 - 像真正的老师一样讲解无损检测概论知识点

讲解分两层：
- 课堂讲解：老师口吻，亲切口语化，简明领着回顾，适合朗读
- 详细讲义：系统完整的知识点，存入上下文供 PDF 导出
"""
from openai import OpenAI
from config import DEEPSEEK_API_KEY, DEEPSEEK_BASE_URL, SYSTEM_PROMPT


KNOWLEDGE_PROMPT = """你是一位经验丰富、亲切耐心的无损检测课程老师。学生向你请教一个知识点，请像在课堂上一样，分两部分回应。

**第一部分【课堂讲解】**（口头领读，适合朗读）：
像老师当面授课一样，用亲切、口语化的方式，简明扼要地领着学生回顾这个知识点的核心脉络。
- 控制在 200~350 字，朗朗上口，适合语音朗读
- 用"我们来看看""你记住这一点""简单来说""打个比方"这样的引导口吻
- 抓住最关键的 2~3 个要点，点到为止，不堆砌细节
- 结尾用一句话引导学生："详细的内容我都整理好了，需要的话可以导出讲义慢慢看。"

**第二部分【详细讲义】**（书面讲义，用于 PDF 导出）：
系统、完整、详细的知识点讲义，供学生课后深入学习。要充实、结构化，包含：
1. 定义与重要性
2. 核心原理（含通俗解释和类比）
3. 相关公式（列出公式并解释各参数）
4. 实际应用举例
5. 关键要点总结（编号列表）
6. 常见易错点 / 注意事项
7. 思考题
用 Markdown 格式（# 标题、**加粗**、- 列表、数字列表）。

**严格按以下格式输出，两个标记必须原样保留：**
[课堂讲解]
（这里写口头领读内容）
[详细讲义]
（这里写详细讲义内容）
"""


class KnowledgeModule:
    """知识讲解模块"""

    def __init__(self):
        self.client = None
        if DEEPSEEK_API_KEY:
            self.client = OpenAI(
                api_key=DEEPSEEK_API_KEY,
                base_url=DEEPSEEK_BASE_URL,
            )

    def execute(self, user_input: str, keywords: list, context=None) -> str:
        """执行知识讲解"""
        messages = [
            {"role": "system", "content": SYSTEM_PROMPT + "\n\n" + KNOWLEDGE_PROMPT},
        ]

        if context:
            messages.extend(context.get_recent_history())

        search_results = self._search_reference(keywords)
        if search_results:
            messages.append({
                "role": "system",
                "content": f"以下是从本地知识库/网络搜索到的参考资料，请结合这些资料讲解：\n{search_results}",
            })

        messages.append({"role": "user", "content": user_input})

        try:
            response = self.client.chat.completions.create(
                model="deepseek-chat",
                messages=messages,
                temperature=0.7,
                max_tokens=2500,
            )
            content = response.choices[0].message.content.strip()

            # 拆分课堂讲解（口头版）和详细讲义（PDF版）
            oral, detail = self._split_content(content)

            topic = keywords[0] if keywords else user_input[:20]
            detail_full = f"# {topic} · 知识讲义\n\n{detail}"
            if context:
                context.set_topic(topic)
                # last_content 存详细讲义，供 Orchestrator 统一生成 PDF
                context.set_last_content(detail_full)

            # 只返回简要课堂讲解，语音播报和 PDF 由 Orchestrator 统一处理
            return oral
        except Exception as e:
            return f"抱歉，知识讲解服务暂时不可用：{str(e)}"

    def _split_content(self, content: str):
        """拆分课堂讲解和详细讲义两部分"""
        detail_marker = "[详细讲义]"
        oral_marker = "[课堂讲解]"

        if detail_marker in content:
            parts = content.split(detail_marker, 1)
            oral = parts[0].replace(oral_marker, "").strip()
            detail = parts[1].strip()
            # 防止 LLM 把口头部分写空
            if not oral:
                oral = detail[:200]
            return oral, detail

        # LLM 未按格式输出时，整体作为两者
        cleaned = content.replace(oral_marker, "").replace(detail_marker, "").strip()
        return cleaned, cleaned

    def _search_reference(self, keywords: list) -> str:
        """搜索参考资料：优先本地知识库，其次网络搜索"""
        if not keywords:
            return ""

        # 1) 本地知识库
        try:
            from tools.kb_loader import KnowledgeBase
            kb = KnowledgeBase()
            local = kb.search(keywords, top_k=3)
            if local:
                return kb.format_context(local)
        except Exception:
            pass

        # 2) 网络搜索（兜底）
        try:
            from tools.search import SearchModule
            searcher = SearchModule()
            query = f"无损检测 {' '.join(keywords)}"
            results = searcher.search_web(query, max_results=3)
            if results:
                return "\n".join([f"- {r['title']}: {r['snippet']}" for r in results])
        except Exception:
            pass
        return ""
