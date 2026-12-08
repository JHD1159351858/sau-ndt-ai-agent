"""测试功能模块的基本结构"""
import sys
import os
import io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8', errors='replace')
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))


def test_module_imports():
    """测试所有模块能正常导入"""
    print("--- 模块导入测试 ---\n")
    modules = [
        ("config", "SYSTEM_PROMPT"),
        ("core.intent", "IntentRecognizer"),
        ("core.context", "ContextManager"),
        ("core.orchestrator", "Orchestrator"),
        ("modules.knowledge", "KnowledgeModule"),
        ("modules.homework", "HomeworkModule"),
        ("modules.planner", "PlanModule"),
        ("modules.habit", "HabitModule"),
        ("tools.search", "SearchModule"),
        ("tools.pdf_generator", "PDFModule"),
        ("database.models", "Student"),
        ("database.connection", "init_database"),
    ]

    passed = 0
    for module_path, class_name in modules:
        try:
            mod = __import__(module_path, fromlist=[class_name])
            obj = getattr(mod, class_name)
            print(f"  ✅ {module_path}.{class_name}")
            passed += 1
        except Exception as e:
            print(f"  ❌ {module_path}.{class_name} - {e}")

    print(f"\n结果：{passed}/{len(modules)} 模块可正常导入")


def test_context_manager():
    """测试上下文管理器"""
    print("\n--- 上下文管理器测试 ---\n")
    from core.context import ContextManager

    ctx = ContextManager(max_history=5)

    # 测试添加消息
    ctx.add_message("user", "你好", "chat")
    ctx.add_message("assistant", "你好！我是无损探伤Ai智能体。", "chat")
    assert len(ctx.history) == 2, "消息数量不正确"
    print("  ✅ 添加消息正常")

    # 测试历史限制
    for i in range(10):
        ctx.add_message("user", f"消息{i}")
    assert len(ctx.history) == 5, "历史限制不生效"
    print("  ✅ 历史限制正常")

    # 测试设置/获取
    ctx.set_student(1)
    assert ctx.student_id == 1
    ctx.set_topic("超声检测")
    assert ctx.current_topic == "超声检测"
    ctx.set_last_content("测试内容")
    assert ctx.get_last_content() == "测试内容"
    print("  ✅ 状态管理正常")

    # 测试清空
    ctx.clear()
    assert len(ctx.history) == 0
    print("  ✅ 清空操作正常")


def test_habit_module():
    """测试习惯培养模块（不需要API）"""
    print("\n--- 习惯培养模块测试 ---\n")
    from modules.habit import HabitModule

    habit = HabitModule()

    # 测试时长解析
    assert habit._parse_duration("我学了30分钟") == 30
    assert habit._parse_duration("学习了2小时") == 120
    assert habit._parse_duration("打卡") == 30
    print("  ✅ 时长解析正常")

    # 测试主题解析
    assert habit._parse_topic("学习了超声检测") == "超声检测"
    assert habit._parse_topic("复习了RT") == "RT"
    print("  ✅ 主题解析正常")


if __name__ == "__main__":
    test_module_imports()
    test_context_manager()
    test_habit_module()
    print("\n✅ 所有基础测试通过！")
