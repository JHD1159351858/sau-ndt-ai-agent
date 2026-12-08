"""
文件解析工具 — 读取学生上传的作业内容

支持格式：
- .docx  Word 文档（python-docx）
- .pptx  PowerPoint（python-pptx）
- .pdf   PDF（pypdf）
- .txt/.md  纯文本
- .jpg/.png/.jpeg/.webp/.bmp  图片（EasyOCR 离线中文识别）
"""
import os
import io
import tempfile
import uuid


# ============ 图片 OCR 单例（EasyOCR 加载较慢，全局复用）============
_ocr_reader = None
_ocr_available = None


def _get_ocr():
    """惰性加载 EasyOCR 中文+英文识别器"""
    global _ocr_reader, _ocr_available
    if _ocr_available is not None:
        return _ocr_reader
    try:
        import easyocr
        # 中文简体 + 英文，CPU 模式
        _ocr_reader = easyocr.Reader(["ch_sim", "en"], gpu=False)
        _ocr_available = True
    except Exception:
        _ocr_reader = None
        _ocr_available = False
    return _ocr_reader


# ============ 各格式解析 ============

def _read_docx(path: str) -> str:
    """读取 Word 文档：段落 + 表格"""
    from docx import Document
    doc = Document(path)
    parts = []
    for p in doc.paragraphs:
        if p.text.strip():
            parts.append(p.text)
    for table in doc.tables:
        for row in table.rows:
            cells = [c.text.strip() for c in row.cells if c.text.strip()]
            if cells:
                parts.append(" | ".join(cells))
    return "\n".join(parts)


def _read_pptx(path: str) -> str:
    """读取 PPT：遍历所有幻灯片的文字"""
    from pptx import Presentation
    prs = Presentation(path)
    parts = []
    for i, slide in enumerate(prs.slides, 1):
        slide_texts = []
        for shape in slide.shapes:
            if shape.has_text_frame:
                for para in shape.text_frame.paragraphs:
                    t = "".join(run.text for run in para.runs)
                    if t.strip():
                        slide_texts.append(t)
            if shape.has_table:
                for row in shape.table.rows:
                    cells = [c.text.strip() for c in row.cells if c.text.strip()]
                    if cells:
                        slide_texts.append(" | ".join(cells))
        if slide_texts:
            parts.append(f"【第{i}页】\n" + "\n".join(slide_texts))
    return "\n\n".join(parts)


def _read_pdf(path: str) -> str:
    """读取 PDF 文字"""
    from pypdf import PdfReader
    reader = PdfReader(path)
    parts = []
    for i, page in enumerate(reader.pages, 1):
        text = page.extract_text() or ""
        if text.strip():
            parts.append(text.strip())
    return "\n".join(parts)


def _read_text(path: str) -> str:
    """读取纯文本"""
    for enc in ("utf-8", "gbk", "latin-1"):
        try:
            with open(path, "r", encoding=enc) as f:
                return f.read()
        except Exception:
            continue
    return ""


def _read_image(path: str) -> str:
    """OCR 识别图片中的文字"""
    reader = _get_ocr()
    if reader is None:
        return "[图片识别不可用：未安装 easyocr。请 pip install easyocr，或上传文本格式作业]"
    try:
        results = reader.readtext(path, detail=0, paragraph=True)
        text = "\n".join(results).strip()
        return text if text else "[未能从图片中识别出文字，请确保图片清晰]"
    except Exception as e:
        return f"[图片识别失败：{str(e)[:80]}]"


# ============ 统一入口 ============

# 扩展名 → 解析函数
_PARSERS = {
    ".docx": _read_docx,
    ".pptx": _read_pptx,
    ".pdf": _read_pdf,
    ".txt": _read_text,
    ".md": _read_text,
    ".jpg": _read_image,
    ".jpeg": _read_image,
    ".png": _read_image,
    ".webp": _read_image,
    ".bmp": _read_image,
}

SUPPORTED_EXTS = list(_PARSERS.keys())


def read_file(path: str) -> str:
    """按扩展名解析文件，返回文本内容

    Args:
        path: 文件路径

    Returns:
        提取的文本内容；失败返回错误说明
    """
    if not os.path.exists(path):
        return f"[文件不存在：{path}]"

    ext = os.path.splitext(path)[1].lower()
    parser = _PARSERS.get(ext)
    if parser is None:
        return f"[暂不支持的文件格式：{ext}。支持：{', '.join(SUPPORTED_EXTS)}]"

    try:
        content = parser(path)
        return content if content.strip() else "[文件内容为空或无法提取文字]"
    except Exception as e:
        return f"[解析文件出错：{str(e)[:100]}]"


def read_bytes(data: bytes, filename: str) -> str:
    """从字节流解析文件（供 Web 上传复用），先落临时文件再解析

    Args:
        data: 文件字节内容
        filename: 原文件名（用于判断扩展名）

    Returns:
        提取的文本内容
    """
    ext = os.path.splitext(filename)[1].lower()
    if ext not in _PARSERS:
        return f"[暂不支持的文件格式：{ext}。支持：{', '.join(SUPPORTED_EXTS)}]"

    tmp_path = os.path.join(tempfile.gettempdir(), f"upload_{uuid.uuid4().hex}{ext}")
    try:
        with open(tmp_path, "wb") as f:
            f.write(data)
        return read_file(tmp_path)
    finally:
        try:
            os.unlink(tmp_path)
        except Exception:
            pass


def is_ocr_available() -> bool:
    """OCR 是否可用（用于 UI 提示）"""
    _get_ocr()
    return bool(_ocr_available)
