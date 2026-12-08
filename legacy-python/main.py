"""NDT智能学伴Agent - 主入口"""
import sys
from core.orchestrator import Orchestrator
from database.connection import init_database


def print_banner():
    print("=" * 60)
    print("       无损探伤Ai智能体 - 无损检测概论智能学伴")
    print("=" * 60)
    print()
    print("  功能列表：")
    print("  1. 知识点讲解 - 输入任何无损检测相关问题")
    print("  2. 作业答疑   - 描述题目获取解题思路")
    print("  3. 学习规划   - 制定个性化学习计划")
    print("  4. 习惯培养   - 学习打卡与统计")
    print("  5. 搜索资料   - 在线搜索学习资源")
    print("  6. 生成PDF    - 导出练习题/笔记/计划")
    print("  7. 语音交互   - 语音输入 / 朗读内容（Web界面有🎤录音按钮）")
    print("  8. 作业批改   - 上传作业(Word/PPT/PDF/图片)，AI批改+调计划")
    print()
    print("  输入 /help 查看帮助 | /quit 退出")
    print("=" * 60)
    print()


def print_help(role="student"):
    print("\n--- 帮助信息 ---")
    if role == "teacher":
        print("/students       - 查看全班学习概览")
        print("/student <姓名>  - 查看某位学生的详细情况（含短板/批改/计划）")
        print("/materials      - 查看已发布的作业/课件")
        print("/quit           - 退出程序")
        print("----------------\n")
        return
    print("/plan      - 查看/制定学习计划")
    print("/checkin   - 学习打卡")
    print("/stats     - 查看学习统计")
    print("/report    - 生成学习报告PDF")
    print("/search    - 搜索学习资料")
    print("/pdf       - 生成PDF文档")
    print("/voice     - 语音输入")
    print("/speak     - 朗读上一次回复")
    print("/voicechat - 语音对话模式")
    print("/homework <路径> - 上传作业批改并调整计划")
    print("/profile   - 查看/编辑个人信息")
    print("/quit      - 退出程序")
    print("----------------\n")


def login():
    """启动登录：选择身份并返回 (student_id, name, role)。"""
    print("请选择身份：")
    print("  1. 学生")
    print("  2. 教师")
    while True:
        choice = input("输入 1 或 2: ").strip()
        if choice == "1":
            from database.service import get_or_create_student
            name = input("请输入你的姓名: ").strip() or "同学"
            stu = get_or_create_student(name)
            print(f"\n[系统] 欢迎你，{stu['name']}！\n")
            return stu["id"], stu["name"], "student"
        elif choice == "2":
            print("\n[系统] 已进入教师端。\n")
            return 0, "老师", "teacher"
        else:
            print("输入无效，请输入 1 或 2。")


def main():
    print_banner()

    print("[系统] 正在初始化数据库...")
    try:
        init_database()
        print("[系统] 数据库初始化完成。\n")
    except Exception as e:
        print(f"[警告] 数据库连接失败: {e}")
        print("[系统] 将以无数据库模式运行（部分功能受限）。\n")

    # 登录分流
    student_id, name, role = login()
    orchestrator = Orchestrator(student_id=student_id, student_name=name, role=role)

    if role == "teacher":
        print("无损探伤Ai智能体（教师端）：以下是全班学习概览。\n")
        print(orchestrator.teacher_overview())
        print("\n输入 /students 刷新概览，/student <姓名> 查看单人，/quit 退出。\n")
    else:
        print(f"无损探伤Ai智能体：你好，{name}！我是你的无损检测概论学习伙伴。")
        print("无损探伤Ai智能体：你可以问我任何关于无损检测的问题，或者让我帮你制定学习计划。\n")

    while True:
        try:
            prompt = "教师: " if role == "teacher" else "你: "
            user_input = input(prompt).strip()
        except (KeyboardInterrupt, EOFError):
            print("\n\n无损探伤Ai智能体：再见！祝你学习愉快！")
            break

        if not user_input:
            continue

        if user_input == "/quit":
            print("\n无损探伤Ai智能体：再见！祝你学习愉快！")
            break
        elif user_input == "/help":
            print_help(role)
            continue

        response = orchestrator.process(user_input)
        print(f"\n无损探伤Ai智能体：{response}\n")


if __name__ == "__main__":
    main()
