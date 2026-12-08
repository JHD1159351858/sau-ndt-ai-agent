"""
语音交互模块 — 处理语音输入、语音朗读和语音对话

提供以下交互模式：
- voice_input: 语音输入，将语音转为文字
- speak: 朗读上一次生成的内容
- voice_chat: 连续语音对话循环
"""
from tools.speech import get_tts, get_stt


class VoiceModule:
    """语音交互模块 — 桥接 STT/TTS 工具与 Agent 调度器"""

    def __init__(self):
        self._tts = get_tts()
        self._stt = get_stt()
        self._voice_chat_active = False

    def execute(self, user_input: str, keywords: list, context=None) -> str:
        """执行语音交互

        Args:
            user_input: 用户输入文本
            keywords: 意图识别提取的关键词
            context: 会话上下文管理器

        Returns:
            str: 语音交互结果信息
        """
        # 判断子操作类型
        if any(kw in user_input for kw in ["朗读", "读出来", "读一下", "念一下", "念出来"]):
            return self._speak_last_content(context)
        elif any(kw in user_input for kw in ["语音对话", "语音聊天", "连续对话"]):
            return self._start_voice_chat(context)
        elif any(kw in user_input for kw in ["停止朗读", "停止语音", "闭嘴", "别念了"]):
            return self._stop_speaking()
        else:
            # 默认：语音输入模式
            return self._voice_input()

    def _voice_input(self) -> str:
        """语音输入 → 录音转文字"""
        if not self._stt.is_microphone_available():
            return (
                "⚠️ 未检测到麦克风设备。\n\n"
                "请确认麦克风已正确连接，或使用文字输入继续交流。\n\n"
                "💡 提示：你可以直接输入问题，例如「什么是超声检测？」"
            )

        print("\n  🎤 正在聆听... (请说话，最长10秒)")
        print("  (安静环境下效果最佳)\n")

        result = self._stt.listen(timeout=5, phrase_time_limit=10)

        if result["success"]:
            engine_label = "Google" if result["engine"] == "google" else "Sphinx（离线）"
            text = result["text"]
            response = (
                f"🎤 语音识别成功 ({engine_label})\n"
                f"━━━━━━━━━━━━━━━━━━━━━━\n"
                f"📝 识别内容：{text}\n"
                f"━━━━━━━━━━━━━━━━━━━━━━\n\n"
                f"💡 提示：输入「朗读一下」可以让无损探伤Ai智能体读出回答内容\n"
                f"💡 提示：输入「/voicechat」进入连续语音对话模式"
            )

            # 可选：TTS 朗读转写确认
            if self._tts.is_available:
                self._tts.speak(f"识别结果：{text}", block=False)

            return response
        else:
            return (
                f"❌ 语音识别失败\n"
                f"原因：{result['error']}\n\n"
                f"💡 请重试，或直接输入文字。"
            )

    def _speak_last_content(self, context=None) -> str:
        """朗读上一次 Agent 生成的内容"""
        if not self._tts.is_available:
            return (
                "⚠️ 语音朗读功能暂不可用。\n"
                "可能原因：系统未安装中文语音包，或 TTS 引擎初始化失败。\n\n"
                "💡 Windows 用户可通过「设置 → 时间和语言 → 语音 → 添加语音」安装中文语音包。"
            )

        content = ""
        if context:
            # 优先朗读最近一条对话回复（老师的课堂讲解口头版），而非 PDF 详细讲义
            for msg in reversed(context.history):
                if msg["role"] == "assistant":
                    content = msg["content"]
                    break
            if not content:
                content = context.get_last_content()

        if not content:
            return "📢 暂时没有可朗读的内容。请先进行学习（如知识讲解、搜索资料等），然后再试。"

        # 去掉操作提示后缀，只朗读讲解正文
        speak_text = content.split("━━━")[0].strip()
        if not speak_text:
            speak_text = content

        # 异步朗读
        self._tts.speak(speak_text, block=False)
        preview = speak_text[:80].replace("\n", " ") + ("..." if len(speak_text) > 80 else "")
        return (
            f"🔊 正在朗读上次内容...\n"
            f"━━━━━━━━━━━━━━━━━━━━━━\n"
            f"📄 {preview}\n"
            f"━━━━━━━━━━━━━━━━━━━━━━\n\n"
            f"💡 输入「停止朗读」可以中断播放。"
        )

    def _stop_speaking(self) -> str:
        """停止朗读"""
        if self._tts.is_available:
            self._tts.stop()
            return "🔇 已停止朗读。"
        return "当前没有正在进行的朗读。"

    def _start_voice_chat(self, context=None) -> str:
        """连续语音对话模式"""
        if not self._stt.is_microphone_available():
            return (
                "⚠️ 未检测到麦克风，无法启动语音对话模式。\n"
                "💡 请连接麦克风后重试。"
            )

        # 连续语音对话的提示
        hints = []
        if self._tts.is_available:
            hints.append("🔊 语音朗读：已就绪（中文语音）")
        else:
            hints.append("⚠️ 语音朗读：不可用（仅文本输出）")

        return (
            "🎙️ === 语音对话模式 ===\n\n"
            f"{chr(10).join(hints)}\n\n"
            "📋 使用说明：\n"
            "  1. 输入「/voice」开始语音输入\n"
            "  2. 输入「朗读一下」让助手读出回答\n"
            "  3. 输入「停止朗读」中断播放\n\n"
            "💡 快捷命令：\n"
            "  /voice     → 语音输入\n"
            "  /speak     → 朗读上次回答\n"
            "  /voicechat → 显示此帮助"
        )

    def voice_to_orchestrator(self, orchestrator):
        """语音输入 → 直接送入 Orchestrator 处理（用于语音对话循环）

        Args:
            orchestrator: Orchestrator 实例

        Returns:
            str or None: 转写的文字，失败返回 None
        """
        print("\n  🎤 请说话...")

        result = self._stt.listen(timeout=5, phrase_time_limit=10)

        if not result["success"]:
            print(f"  ❌ {result['error']}")
            return None

        text = result["text"]
        print(f"  📝 识别: {text}")

        # 送入 Orchestrator 正常处理
        response = orchestrator.process(text)
        print(f"\n无损探伤Ai智能体：{response}\n")

        # 朗读回复
        if self._tts.is_available:
            self._tts.speak(response, block=False)

        return text
