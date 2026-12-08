"""测试PDF生成模块"""
import sys
import os
import io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8', errors='replace')
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from tools.pdf_generator import PDFModule


def test_generate_general_pdf():
    """测试通用PDF生成"""
    pdf_module = PDFModule()

    test_content = """# 超声检测（UT）概述

## 1. 基本原理

超声检测是利用超声波在介质中传播时遇到不同声阻抗界面会产生反射、折射和衍射等物理现象，来发现材料内部缺陷的一种无损检测方法。

## 2. 主要优点

- 穿透能力强，可检测大厚度工件
- 灵敏度高，可发现微小缺陷
- 检测速度快，成本低
- 仅需单面接触即可检测
- 对人体无害

## 3. 主要设备

**超声波探伤仪**是超声检测的核心设备，主要由以下部分组成：
1. 发射电路
2. 接收电路
3. 显示器
4. 探头（换能器）

## 4. 思考题

超声波在不同介质界面传播时，影响反射系数的主要因素是什么？
"""

    try:
        filepath = pdf_module._generate_general_pdf(test_content)
        exists = os.path.exists(filepath)
        size = os.path.getsize(filepath) if exists else 0
        print(f"✅ PDF生成成功：{filepath}")
        print(f"   文件大小：{size} bytes")
        return exists and size > 0
    except Exception as e:
        print(f"❌ PDF生成失败：{e}")
        return False


def test_generate_exercise_pdf():
    """测试练习题PDF生成"""
    pdf_module = PDFModule()

    test_content = """# 超声检测练习题

1. 超声波的频率范围是多少？
   A. 低于20Hz
   B. 20Hz-20kHz
   C. 高于20kHz
   D. 任意频率

2. 超声检测中，探头的主要作用是什么？
   答：探头（换能器）的主要作用是将电能转换为声能（发射），或将声能转换为电能（接收）。

3. 简述超声检测的基本原理。
   答：超声检测利用超声波在介质中传播时遇到缺陷界面会产生反射的原理，通过分析反射信号的位置和幅度来判断缺陷的位置和大小。
"""

    try:
        filepath = pdf_module._generate_exercise_pdf(test_content)
        exists = os.path.exists(filepath)
        print(f"✅ 练习题PDF生成成功：{filepath}")
        return exists
    except Exception as e:
        print(f"❌ 练习题PDF生成失败：{e}")
        return False


if __name__ == "__main__":
    print("--- PDF生成模块测试 ---\n")
    test_generate_general_pdf()
    print()
    test_generate_exercise_pdf()
