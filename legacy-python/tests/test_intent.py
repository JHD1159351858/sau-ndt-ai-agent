"""测试意图识别模块"""
import sys
import os
import io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8', errors='replace')
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from core.intent import IntentRecognizer


def test_fallback_recognize():
    """测试基于规则的后备意图识别"""
    recognizer = IntentRecognizer()

    test_cases = [
        # (输入, 期望意图)
        ("讲一下超声检测的原理", "knowledge"),
        ("什么是磁粉检测", "knowledge"),
        ("渗透检测的特点是什么", "knowledge"),
        ("这道题怎么做", "homework"),
        ("帮我解答一下这个问题", "homework"),
        ("帮我制定一个学习计划", "plan"),
        ("我想规划一下下周的学习安排", "plan"),
        ("学习打卡", "habit"),
        ("我今天学了2小时", "habit"),
        ("查看学习统计", "habit"),
        ("搜索一些射线检测的练习题", "search"),
        ("帮我找一些超声检测的资料", "search"),
        ("生成PDF", "pdf"),
        ("把刚才的内容导出", "pdf"),
        ("你好", "chat"),
        ("今天天气怎么样", "chat"),
    ]

    print("--- 意图识别测试（后备规则） ---\n")
    passed = 0
    total = len(test_cases)

    for user_input, expected_intent in test_cases:
        result = recognizer._fallback_recognize(user_input)
        actual = result["intent"]
        status = "✅" if actual == expected_intent else "❌"
        if actual == expected_intent:
            passed += 1
        print(f"  {status} '{user_input}' -> {actual} (期望: {expected_intent})")

    print(f"\n结果：{passed}/{total} 通过")
    return passed == total


if __name__ == "__main__":
    test_fallback_recognize()
