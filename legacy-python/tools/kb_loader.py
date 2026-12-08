"""课程知识库加载器

扫描 knowledge_base/ 目录下的 .md / .txt / .pdf 文件，建立倒排索引，
当 Agent 处理用户问题时，根据关键词从本地资料中检索相关片段，
作为额外的上下文注入 LLM。
"""
import os
import re
from typing import List, Dict, Optional

KB_ROOT = os.path.join(
    os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
    "knowledge_base",
)

SUPPORTED_EXTS = {".md", ".txt", ".pdf"}

# 文件名/内容里这些关键词用于"练习题类"识别
EXERCISE_KEYWORDS = ["习题", "试卷", "题集", "练习", "真题", "考题", "模拟卷"]


def _read_pdf_text(path: str) -> str:
    """从 PDF 抽取纯文本，失败返回空串"""
    try:
        import pypdf
        reader = pypdf.PdfReader(path)
        return "\n".join((p.extract_text() or "") for p in reader.pages)
    except Exception:
        try:
            from pdfminer.high_level import extract_text
            return extract_text(path) or ""
        except Exception:
            return ""


def _read_text(path: str) -> str:
    """读取 md/txt 文件，自动尝试常见编码"""
    for enc in ("utf-8", "gbk", "gb18030", "utf-8-sig"):
        try:
            with open(path, "r", encoding=enc) as f:
                return f.read()
        except Exception:
            continue
    return ""


class KnowledgeBase:
    """课程知识库 - 单例"""

    _instance: Optional["KnowledgeBase"] = None

    def __new__(cls):
        if cls._instance is None:
            cls._instance = super().__new__(cls)
            cls._instance._loaded = False
        return cls._instance

    def __init__(self):
        if self._loaded:
            return
        self.docs: List[Dict] = []
        self.rebuild_index()
        self._loaded = True

    def rebuild_index(self) -> int:
        """扫描知识库目录，重建索引"""
        self.docs = []
        if not os.path.isdir(KB_ROOT):
            return 0

        for root, _, files in os.walk(KB_ROOT):
            for fname in files:
                if fname.lower() == "readme.md":
                    continue
                ext = os.path.splitext(fname)[1].lower()
                if ext not in SUPPORTED_EXTS:
                    continue

                fpath = os.path.join(root, fname)
                if ext == ".pdf":
                    text = _read_pdf_text(fpath)
                else:
                    text = _read_text(fpath)
                if not text.strip():
                    continue

                category = os.path.relpath(root, KB_ROOT).split(os.sep)[0]
                self.docs.append({
                    "path": fpath,
                    "filename": fname,
                    "category": category,
                    "text": text,
                    "is_exercise": any(k in fname or k in text[:500] for k in EXERCISE_KEYWORDS),
                })

        return len(self.docs)

    def search(self, keywords: List[str], top_k: int = 3, exercise_only: bool = False) -> List[Dict]:
        """根据关键词搜索本地资料

        返回前 top_k 个最相关的片段，每项包含 filename / category / snippet / score
        """
        if not self.docs or not keywords:
            return []

        keywords = [k.strip() for k in keywords if k and k.strip()]
        if not keywords:
            return []

        scored = []
        for doc in self.docs:
            if exercise_only and not doc["is_exercise"]:
                continue

            score = 0
            for kw in keywords:
                # 文件名命中权重高
                if kw in doc["filename"]:
                    score += 5
                # 分类命中
                if kw in doc["category"]:
                    score += 2
                # 正文命中按出现次数
                score += doc["text"].count(kw)

            if score > 0:
                snippet = self._extract_snippet(doc["text"], keywords)
                scored.append({
                    "filename": doc["filename"],
                    "category": doc["category"],
                    "snippet": snippet,
                    "score": score,
                })

        scored.sort(key=lambda x: x["score"], reverse=True)
        return scored[:top_k]

    @staticmethod
    def _extract_snippet(text: str, keywords: List[str], window: int = 200) -> str:
        """提取关键词周围的上下文片段"""
        for kw in keywords:
            idx = text.find(kw)
            if idx >= 0:
                start = max(0, idx - window // 2)
                end = min(len(text), idx + window // 2)
                snippet = text[start:end].strip()
                snippet = re.sub(r"\s+", " ", snippet)
                return ("..." if start > 0 else "") + snippet + ("..." if end < len(text) else "")
        return text[:window].strip()

    def stats(self) -> Dict:
        """知识库统计信息"""
        by_cat = {}
        for d in self.docs:
            by_cat[d["category"]] = by_cat.get(d["category"], 0) + 1
        return {
            "total": len(self.docs),
            "exercises": sum(1 for d in self.docs if d["is_exercise"]),
            "by_category": by_cat,
        }

    def format_context(self, results: List[Dict]) -> str:
        """把检索结果格式化为可注入 LLM 的上下文字符串"""
        if not results:
            return ""
        lines = ["以下是从本地课程资料中检索到的相关内容："]
        for i, r in enumerate(results, 1):
            lines.append(f"\n【参考 {i}】来自 {r['category']} / {r['filename']}")
            lines.append(r["snippet"])
        return "\n".join(lines)
