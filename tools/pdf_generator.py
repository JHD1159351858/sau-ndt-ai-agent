"""PDF生成模块 - 将内容格式化生成PDF文件"""
import os
from datetime import datetime
from fpdf import FPDF
from config import OUTPUT_DIR, student_output_dir


class ChinesePDF(FPDF):
    """支持中文的PDF类"""

    def __init__(self):
        super().__init__()
        self.set_auto_page_break(auto=True, margin=15)
        # 使用内置字体，通过unicode支持中文
        # 实际部署时需要添加中文字体文件
        self._setup_font()

    def _setup_font(self):
        """设置中文字体"""
        # 尝试加载中文字体
        font_paths = [
            "C:/Windows/Fonts/msyh.ttc",  # 微软雅黑
            "C:/Windows/Fonts/simhei.ttf",  # 黑体
            "C:/Windows/Fonts/simsun.ttc",  # 宋体
            "/usr/share/fonts/truetype/wqy/wqy-microhei.ttc",  # Linux
            "/System/Library/Fonts/PingFang.ttc",  # macOS
        ]

        for font_path in font_paths:
            if os.path.exists(font_path):
                try:
                    self.add_font("Chinese", "", font_path, uni=True)
                    self.add_font("Chinese", "B", font_path, uni=True)
                    return
                except Exception:
                    continue

        # 如果没有找到中文字体，使用默认字体（中文可能显示异常）
        pass

    def set_chinese_font(self, style="", size=12):
        """设置中文字体"""
        try:
            self.set_font("Chinese", style, size)
        except Exception:
            self.set_font("Helvetica", style, size)

    def header(self):
        """页眉"""
        self.set_chinese_font(style="B", size=10)
        self.cell(0, 8, "无损探伤Ai智能体 - 无损检测概论智能学伴", 0, 1, "C")
        self.line(10, self.get_y(), 200, self.get_y())
        self.ln(5)

    def footer(self):
        """页脚"""
        self.set_y(-15)
        self.set_chinese_font(size=8)
        self.cell(0, 10, f"第 {self.page_no()} 页", 0, 0, "C")


class PDFModule:
    """PDF生成模块"""

    def __init__(self):
        os.makedirs(OUTPUT_DIR, exist_ok=True)

    def _out_dir(self, context=None) -> str:
        """根据当前登录学生返回 PDF 输出目录；无 context 时回退默认目录。"""
        if context and getattr(context, "student_id", None):
            return student_output_dir(context.student_id, getattr(context, "student_name", ""))
        return OUTPUT_DIR

    def execute(self, user_input: str, keywords: list, context=None) -> str:
        """执行PDF生成"""
        # 获取要导出的内容
        content = ""
        if context:
            content = context.get_last_content()

        if not content:
            return "暂时没有可导出的内容。请先进行学习（如知识讲解、搜索资料、制定计划），然后再生成PDF。"

        # 判断PDF类型
        pdf_type = self._determine_type(user_input, context)
        out_dir = self._out_dir(context)

        # 生成PDF
        try:
            if pdf_type == "exercise":
                filepath = self._generate_exercise_pdf(content, out_dir)
            elif pdf_type == "summary":
                filepath = self._generate_summary_pdf(content, out_dir)
            elif pdf_type == "plan":
                filepath = self._generate_plan_pdf(content, out_dir)
            else:
                filepath = self._generate_general_pdf(content, out_dir)

            return f"✅ PDF已生成！\n📄 文件路径：{filepath}\n💡 你可以直接打开查看。"
        except Exception as e:
            return f"生成PDF时出错：{str(e)}\n请确保已安装fpdf2库：pip install fpdf2"

    def _determine_type(self, user_input: str, context=None) -> str:
        """判断PDF类型"""
        if any(kw in user_input for kw in ["练习", "题目", "试题", "习题", "试卷"]):
            return "exercise"
        elif any(kw in user_input for kw in ["总结", "笔记", "知识点", "讲解"]):
            return "summary"
        elif any(kw in user_input for kw in ["计划", "规划", "安排"]):
            return "plan"

        # 根据内容特征判断（知识讲解模块存的详细讲义带「知识讲义」标记）
        if context:
            head = (context.get_last_content() or "")[:40]
            if "知识讲义" in head:
                return "summary"

        # 根据上下文判断
        if context and context.last_intent:
            intent_map = {
                "search": "exercise",
                "knowledge": "summary",
                "plan": "plan",
                "homework": "exercise",
            }
            return intent_map.get(context.last_intent, "general")

        return "general"

    def _generate_exercise_pdf(self, content: str, out_dir: str = OUTPUT_DIR) -> str:
        """生成练习题集PDF"""
        pdf = ChinesePDF()
        pdf.add_page()

        # 标题
        pdf.set_chinese_font(style="B", size=16)
        pdf.cell(0, 12, "无损检测概论 - 练习题集", 0, 1, "C")
        pdf.ln(3)

        # 信息栏
        pdf.set_chinese_font(size=10)
        pdf.cell(0, 6, f"生成日期：{datetime.now().strftime('%Y-%m-%d %H:%M')}", 0, 1)
        pdf.cell(0, 6, "课程：无损检测概论", 0, 1)
        pdf.ln(5)

        # 分割线
        pdf.line(10, pdf.get_y(), 200, pdf.get_y())
        pdf.ln(5)

        # 正文内容
        pdf.set_chinese_font(size=11)
        self._write_content(pdf, content)

        # 保存
        filename = f"练习题集_{datetime.now().strftime('%Y%m%d_%H%M%S')}.pdf"
        filepath = os.path.join(out_dir, filename)
        pdf.output(filepath)
        return filepath

    def _generate_summary_pdf(self, content: str, out_dir: str = OUTPUT_DIR) -> str:
        """生成知识点总结PDF"""
        pdf = ChinesePDF()
        pdf.add_page()

        # 标题
        pdf.set_chinese_font(style="B", size=16)
        pdf.cell(0, 12, "无损检测概论 - 知识点总结", 0, 1, "C")
        pdf.ln(3)

        # 信息栏
        pdf.set_chinese_font(size=10)
        pdf.cell(0, 6, f"生成日期：{datetime.now().strftime('%Y-%m-%d %H:%M')}", 0, 1)
        pdf.ln(5)

        pdf.line(10, pdf.get_y(), 200, pdf.get_y())
        pdf.ln(5)

        # 正文
        pdf.set_chinese_font(size=11)
        self._write_content(pdf, content)

        # 保存
        filename = f"知识总结_{datetime.now().strftime('%Y%m%d_%H%M%S')}.pdf"
        filepath = os.path.join(out_dir, filename)
        pdf.output(filepath)
        return filepath

    def _generate_plan_pdf(self, content: str, out_dir: str = OUTPUT_DIR) -> str:
        """生成学习计划PDF"""
        pdf = ChinesePDF()
        pdf.add_page()

        # 标题
        pdf.set_chinese_font(style="B", size=16)
        pdf.cell(0, 12, "个性化学习计划", 0, 1, "C")
        pdf.ln(3)

        # 信息栏
        pdf.set_chinese_font(size=10)
        pdf.cell(0, 6, f"制定日期：{datetime.now().strftime('%Y-%m-%d')}", 0, 1)
        pdf.cell(0, 6, "课程：无损检测概论", 0, 1)
        pdf.ln(5)

        pdf.line(10, pdf.get_y(), 200, pdf.get_y())
        pdf.ln(5)

        # 正文
        pdf.set_chinese_font(size=11)
        self._write_content(pdf, content)

        # 保存
        filename = f"学习计划_{datetime.now().strftime('%Y%m%d_%H%M%S')}.pdf"
        filepath = os.path.join(out_dir, filename)
        pdf.output(filepath)
        return filepath

    def _generate_general_pdf(self, content: str, out_dir: str = OUTPUT_DIR) -> str:
        """生成通用PDF"""
        pdf = ChinesePDF()
        pdf.add_page()

        # 标题
        pdf.set_chinese_font(style="B", size=16)
        pdf.cell(0, 12, "无损检测概论 - 学习资料", 0, 1, "C")
        pdf.ln(3)

        pdf.set_chinese_font(size=10)
        pdf.cell(0, 6, f"生成日期：{datetime.now().strftime('%Y-%m-%d %H:%M')}", 0, 1)
        pdf.ln(5)

        pdf.line(10, pdf.get_y(), 200, pdf.get_y())
        pdf.ln(5)

        # 正文
        pdf.set_chinese_font(size=11)
        self._write_content(pdf, content)

        # 保存
        filename = f"学习资料_{datetime.now().strftime('%Y%m%d_%H%M%S')}.pdf"
        filepath = os.path.join(out_dir, filename)
        pdf.output(filepath)
        return filepath

    def _write_content(self, pdf: ChinesePDF, content: str):
        """将文本内容写入PDF，处理格式"""
        lines = content.split("\n")

        for line in lines:
            line = line.strip()
            if not line:
                pdf.ln(3)
                continue

            # multi_cell后X位置会跳到右边缘，每次输出前必须重置
            pdf.set_x(pdf.l_margin)

            # 处理标题（以#开头）
            if line.startswith("### "):
                pdf.ln(3)
                pdf.set_chinese_font(style="B", size=12)
                pdf.multi_cell(0, 7, line[4:])
                pdf.set_chinese_font(size=11)
            elif line.startswith("## "):
                pdf.ln(4)
                pdf.set_chinese_font(style="B", size=13)
                pdf.multi_cell(0, 8, line[3:])
                pdf.set_chinese_font(size=11)
            elif line.startswith("# "):
                pdf.ln(5)
                pdf.set_chinese_font(style="B", size=14)
                pdf.multi_cell(0, 9, line[2:])
                pdf.set_chinese_font(size=11)
            elif line.startswith("**") and line.endswith("**"):
                # 加粗文本
                pdf.set_chinese_font(style="B", size=11)
                pdf.multi_cell(0, 6, line.strip("*"))
                pdf.set_chinese_font(size=11)
            elif line.startswith("- ") or line.startswith("• "):
                # 列表项
                pdf.set_x(15)
                pdf.multi_cell(0, 6, line)
            elif line.startswith(("1.", "2.", "3.", "4.", "5.", "6.", "7.", "8.", "9.")):
                # 编号列表
                pdf.set_x(pdf.l_margin)
                pdf.multi_cell(0, 6, f"  {line}")
            else:
                # 普通文本
                pdf.multi_cell(0, 6, line)

    def generate_exercise_from_search(self, topic: str, questions: list, context=None) -> str:
        """从搜索结果直接生成练习题PDF"""
        out_dir = self._out_dir(context)
        pdf = ChinesePDF()
        pdf.add_page()

        # 标题
        pdf.set_chinese_font(style="B", size=16)
        pdf.cell(0, 12, f"无损检测概论 - {topic}练习题", 0, 1, "C")
        pdf.ln(3)

        pdf.set_chinese_font(size=10)
        pdf.cell(0, 6, f"生成日期：{datetime.now().strftime('%Y-%m-%d %H:%M')}", 0, 1)
        pdf.cell(0, 6, f"主题：{topic}", 0, 1)
        pdf.cell(0, 6, f"题目数量：{len(questions)} 题", 0, 1)
        pdf.ln(5)

        pdf.line(10, pdf.get_y(), 200, pdf.get_y())
        pdf.ln(5)

        # 题目部分
        pdf.set_chinese_font(style="B", size=12)
        pdf.cell(0, 8, "一、练习题", 0, 1)
        pdf.ln(3)

        pdf.set_chinese_font(size=11)
        for i, q in enumerate(questions, 1):
            pdf.set_x(pdf.l_margin)
            pdf.multi_cell(0, 6, f"{i}. {q.get('question', '')}")
            if q.get("options"):
                for opt in q["options"]:
                    pdf.set_x(pdf.l_margin + 5)
                    pdf.multi_cell(0, 6, opt)
            pdf.ln(3)

        # 答案部分（新页）
        pdf.add_page()
        pdf.set_chinese_font(style="B", size=12)
        pdf.cell(0, 8, "二、参考答案", 0, 1)
        pdf.ln(3)

        pdf.set_chinese_font(size=11)
        for i, q in enumerate(questions, 1):
            if q.get("answer"):
                pdf.set_x(pdf.l_margin)
                pdf.multi_cell(0, 6, f"{i}. {q['answer']}")
                pdf.ln(2)

        # 保存
        filename = f"练习题_{topic}_{datetime.now().strftime('%Y%m%d_%H%M%S')}.pdf"
        filepath = os.path.join(out_dir, filename)
        pdf.output(filepath)
        return filepath
