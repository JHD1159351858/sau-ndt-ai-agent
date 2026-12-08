"""资料搜索模块 - 从互联网搜索学习资料、练习题、参考内容"""
import requests
from bs4 import BeautifulSoup
from openai import OpenAI
from config import DEEPSEEK_API_KEY, DEEPSEEK_BASE_URL, SYSTEM_PROMPT


class SearchModule:
    """资料搜索模块"""

    def __init__(self):
        self.client = None
        if DEEPSEEK_API_KEY:
            self.client = OpenAI(
                api_key=DEEPSEEK_API_KEY,
                base_url=DEEPSEEK_BASE_URL,
            )
        self.headers = {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
                          "(KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
            "Accept-Language": "zh-CN,zh;q=0.9,en;q=0.8",
        }

    def execute(self, user_input: str, keywords: list, context=None) -> str:
        """执行资料搜索：优先本地知识库，再走网络"""
        query = self._build_query(user_input, keywords)

        # 先查本地知识库
        local_context = ""
        try:
            from tools.kb_loader import KnowledgeBase
            kb = KnowledgeBase()
            exercise_only = any(k in user_input for k in ["习题", "练习", "题目", "试卷", "真题"])
            local_hits = kb.search(keywords or [user_input], top_k=3, exercise_only=exercise_only)
            if local_hits:
                local_context = kb.format_context(local_hits)
        except Exception:
            pass

        print(f"  🔍 正在搜索：{query} ...")

        results = self.search_web(query, max_results=5)

        if not results and not local_context:
            return self._generate_content(user_input, context)

        return self._organize_results(user_input, results, context, local_context)

    def search_web(self, query: str, max_results: int = 5) -> list:
        """使用DuckDuckGo搜索"""
        results = []

        # 方法1：DuckDuckGo HTML搜索
        try:
            url = "https://html.duckduckgo.com/html/"
            data = {"q": query, "kl": "cn-zh"}
            resp = requests.post(url, data=data, headers=self.headers, timeout=10)
            resp.encoding = "utf-8"

            soup = BeautifulSoup(resp.text, "html.parser")
            result_items = soup.select(".result__body")

            for item in result_items[:max_results]:
                title_elem = item.select_one(".result__a")
                snippet_elem = item.select_one(".result__snippet")

                if title_elem:
                    title = title_elem.get_text(strip=True)
                    link = title_elem.get("href", "")
                    snippet = snippet_elem.get_text(strip=True) if snippet_elem else ""

                    results.append({
                        "title": title,
                        "link": link,
                        "snippet": snippet,
                    })

            if results:
                return results
        except Exception:
            pass

        # 方法2：Bing搜索备用
        try:
            url = f"https://www.bing.com/search?q={requests.utils.quote(query)}&setlang=zh-CN"
            resp = requests.get(url, headers=self.headers, timeout=10)
            resp.encoding = "utf-8"

            soup = BeautifulSoup(resp.text, "html.parser")
            result_items = soup.select(".b_algo")

            for item in result_items[:max_results]:
                title_elem = item.select_one("h2 a")
                snippet_elem = item.select_one(".b_caption p")

                if title_elem:
                    title = title_elem.get_text(strip=True)
                    link = title_elem.get("href", "")
                    snippet = snippet_elem.get_text(strip=True) if snippet_elem else ""

                    results.append({
                        "title": title,
                        "link": link,
                        "snippet": snippet,
                    })
        except Exception:
            pass

        return results

    def fetch_page_content(self, url: str, max_length: int = 3000) -> str:
        """抓取网页正文内容"""
        try:
            resp = requests.get(url, headers=self.headers, timeout=10)
            resp.encoding = resp.apparent_encoding
            soup = BeautifulSoup(resp.text, "html.parser")

            # 移除无关元素
            for tag in soup(["script", "style", "nav", "header", "footer", "aside"]):
                tag.decompose()

            text = soup.get_text(separator="\n", strip=True)

            # 截取前max_length个字符
            if len(text) > max_length:
                text = text[:max_length] + "..."

            return text
        except Exception:
            return ""

    def _build_query(self, user_input: str, keywords: list) -> str:
        """构建搜索查询"""
        if keywords:
            base = " ".join(keywords)
        else:
            base = user_input

        # 如果不包含"无损检测"关键词，自动添加
        if "无损检测" not in base and "NDT" not in base.upper():
            base = f"无损检测 {base}"

        return base

    def _organize_results(self, user_input: str, results: list, context=None, local_context: str = "") -> str:
        """用DeepSeek整理搜索结果"""
        results_text = ""
        for i, r in enumerate(results, 1):
            results_text += f"{i}. {r['title']}\n   {r['snippet']}\n   链接：{r['link']}\n\n"

        # 尝试抓取前2个结果的详细内容
        detailed_content = ""
        for r in results[:2]:
            if r.get("link"):
                content = self.fetch_page_content(r["link"])
                if content:
                    detailed_content += f"\n--- {r['title']} ---\n{content[:1500]}\n"

        messages = [
            {"role": "system", "content": SYSTEM_PROMPT + "\n\n请根据本地资料和网络搜索结果，整理出与用户需求相关的学习资料。"
             "优先使用本地资料，网络结果作为补充。格式要清晰，重点突出，如果是练习题请标注题号。"},
        ]

        content_msg = f"用户需求：{user_input}\n"
        if local_context:
            content_msg += f"\n{local_context}\n"
        if results_text:
            content_msg += f"\n网络搜索结果摘要：\n{results_text}"
        if detailed_content:
            content_msg += f"\n网页详细内容：\n{detailed_content}"

        messages.append({"role": "user", "content": content_msg})

        try:
            response = self.client.chat.completions.create(
                model="deepseek-chat",
                messages=messages,
                temperature=0.5,
                max_tokens=2000,
            )
            result = response.choices[0].message.content.strip()

            if context:
                context.set_last_content(result)

            if results:
                result += "\n\n📎 参考来源：\n"
                for i, r in enumerate(results[:3], 1):
                    result += f"  {i}. {r['title']}: {r['link']}\n"
            if local_context:
                result += "\n📚 已结合本地课程资料\n"

            result += "\n💡 提示：输入「生成PDF」可以将以上内容导出为PDF文档。"
            return result
        except Exception as e:
            return f"整理搜索结果时出错：{str(e)}"

    def _generate_content(self, user_input: str, context=None) -> str:
        """搜索失败时，直接用DeepSeek生成内容"""
        messages = [
            {"role": "system", "content": SYSTEM_PROMPT + "\n\n网络搜索暂时不可用，请根据你的知识直接回答用户需求。"
             "如果是找练习题，请自行出题（5-10道），包含答案。"},
            {"role": "user", "content": user_input},
        ]

        try:
            response = self.client.chat.completions.create(
                model="deepseek-chat",
                messages=messages,
                temperature=0.7,
                max_tokens=2000,
            )
            content = response.choices[0].message.content.strip()

            if context:
                context.set_last_content(content)

            content += "\n\n⚠️ 注意：以上内容由AI生成（网络搜索暂时不可用），建议对照教材核实。"
            content += "\n💡 提示：输入「生成PDF」可以将以上内容导出为PDF文档。"
            return content
        except Exception as e:
            return f"抱歉，搜索和生成服务暂时不可用：{str(e)}"
