"""
语音交互工具模块 — 提供语音合成(TTS)和语音识别(STT)能力

- TextToSpeech: 将文本转为语音朗读（基于 pyttsx3 / Windows SAPI5）
- SpeechToText: 将麦克风语音转为文字（Whisper本地离线 + Google在线 + Sphinx降级）
"""
import os
import threading
import warnings
from typing import Optional
from config import TTS_ENABLED, TTS_SPEED

# 忽略 pyttsx3 的弃用警告
warnings.filterwarnings("ignore", category=DeprecationWarning)


class TextToSpeech:
    """文本转语音 — 基于 pyttsx3（离线，使用系统语音引擎）"""

    def __init__(self):
        self._engine = None
        self._available = False
        self._chinese_voice_id = None
        self._init_engine()

    def _init_engine(self):
        """初始化 TTS 引擎，检测中文语音包"""
        if not TTS_ENABLED:
            return

        try:
            import pyttsx3
            self._engine = pyttsx3.init()
            self._engine.setProperty("rate", TTS_SPEED)

            # 检测中文语音
            voices = self._engine.getProperty("voices")
            for voice in voices:
                langs = voice.languages if voice.languages else []
                if any("zh" in str(lang).lower() for lang in langs):
                    self._chinese_voice_id = voice.id
                    break

            if self._chinese_voice_id:
                self._engine.setProperty("voice", self._chinese_voice_id)

            self._available = True
        except Exception:
            self._engine = None
            self._available = False

    @property
    def is_available(self) -> bool:
        return self._available

    def _clean_text(self, text: str) -> str:
        """清理文本中的特殊字符，保留可朗读内容"""
        import re
        # 移除 emoji 和特殊符号
        text = re.sub(r'[^一-鿿　-〿＀-￯a-zA-Z0-9\s.,!?;:，。！？；：、""''（）()《》\[\]【】/\-+=×÷→]', '', text)
        # 压缩多余空白
        text = re.sub(r'\s+', ' ', text).strip()
        return text

    def speak(self, text: str, block: bool = True) -> bool:
        """同步朗读文本（阻塞直到朗读完成）

        Args:
            text: 要朗读的文本
            block: True=阻塞等待完成，False=后台线程异步朗读

        Returns:
            bool: 是否成功启动朗读
        """
        if not self._available or not self._engine:
            return False

        clean = self._clean_text(text)
        if not clean:
            return False

        try:
            if block:
                self._engine.say(clean)
                self._engine.runAndWait()
            else:
                threading.Thread(
                    target=self._speak_thread, args=(clean,), daemon=True
                ).start()
            return True
        except Exception:
            return False

    def _speak_thread(self, text: str):
        """后台线程朗读"""
        try:
            self._engine.say(text)
            self._engine.runAndWait()
        except Exception:
            pass

    def stop(self):
        """中断正在进行的朗读"""
        if self._engine:
            try:
                self._engine.stop()
            except Exception:
                pass


class SpeechToText:
    """语音转文字 — 支持 Whisper（离线主力）+ Google + Sphinx 多引擎"""

    def __init__(self):
        self._recognizer = None
        self._mic_available = None
        self._whisper_model = None
        self._whisper_available = False
        self._init_recognizer()
        self._init_whisper()

    def _init_recognizer(self):
        """初始化 speech_recognition 引擎"""
        try:
            import speech_recognition as sr
            self._recognizer = sr.Recognizer()
            # 预热麦克风检测
            self.is_microphone_available()
        except Exception:
            self._recognizer = None
            self._mic_available = False

    def _init_whisper(self):
        """初始化 Whisper 模型（离线、高精度中文）"""
        try:
            import whisper
            from config import WHISPER_MODEL
            # 模型越大越准：tiny<base<small<medium<large，默认 small
            self._whisper_model = whisper.load_model(WHISPER_MODEL)
            self._whisper_available = True
        except Exception:
            self._whisper_model = None
            self._whisper_available = False

    def _whisper_transcribe(self, audio):
        """统一的 Whisper 转写调用，注入领域词汇提升准确率

        Args:
            audio: 文件路径 或 numpy 音频数组
        """
        from config import NDT_SPEECH_PROMPT
        return self._whisper_model.transcribe(
            audio,
            language="zh",
            fp16=False,
            initial_prompt=NDT_SPEECH_PROMPT,  # 领域词汇引导
            temperature=0.0,                   # 确定性解码，更稳定
            beam_size=5,                       # 集束搜索，提升准确率
            best_of=5,
            condition_on_previous_text=False,  # 避免上文干扰
        )

    def is_microphone_available(self) -> bool:
        """检测麦克风是否可用"""
        if self._mic_available is not None:
            return self._mic_available

        try:
            import speech_recognition as sr
            mic_list = sr.Microphone.list_microphone_names()
            self._mic_available = len(mic_list) > 0
        except Exception:
            self._mic_available = False
        return self._mic_available

    def listen(self, timeout: int = 5, phrase_time_limit: int = 10) -> dict:
        """从麦克风录制并转写为文字

        Args:
            timeout: 等待开始说话的超时秒数
            phrase_time_limit: 单次录制最大秒数

        Returns:
            dict: {"success": bool, "text": str, "engine": str, "error": str}
        """
        if not self._recognizer and not self._whisper_available:
            return self._result(False, "", "none", "语音识别模块未初始化")

        if not self.is_microphone_available():
            return self._result(False, "", "none", "未检测到麦克风设备")

        import speech_recognition as sr
        import tempfile

        try:
            with sr.Microphone() as source:
                # 环境噪音校准
                self._recognizer.adjust_for_ambient_noise(source, duration=1)

                # 录音
                try:
                    audio = self._recognizer.listen(
                        source,
                        timeout=timeout,
                        phrase_time_limit=phrase_time_limit,
                    )
                except sr.WaitTimeoutError:
                    return self._result(False, "", "none", "等待语音输入超时，请重试")

            # ===== 方案1：Whisper 本地离线（首选，无需 ffmpeg）=====
            if self._whisper_available:
                try:
                    wav_data = audio.get_wav_data()
                    import io as io_mod
                    import soundfile as sf
                    audio_np, sr_wav = sf.read(io_mod.BytesIO(wav_data), dtype="float32")
                    if audio_np.ndim > 1:
                        audio_np = audio_np.mean(axis=1)
                    result = self._whisper_transcribe(audio_np)
                    text = result["text"].strip()
                    if text:
                        return self._result(True, text, "whisper")
                except Exception:
                    pass  # 降级

            # ===== 方案2：Google Web Speech（在线）=====
            try:
                text = self._recognizer.recognize_google(audio, language="zh-CN")
                return self._result(True, text, "google")
            except sr.UnknownValueError:
                return self._result(False, "", "google", "未能识别语音内容，请说清楚一些")
            except sr.RequestError:
                # Google 不可用，尝试离线 Sphinx
                try:
                    text = self._recognizer.recognize_sphinx(audio, language="zh-CN")
                    return self._result(True, text, "sphinx")
                except Exception:
                    return self._result(False, "", "google",
                                        "语音识别服务暂不可用（需要网络连接）")

        except Exception as e:
            return self._result(False, "", "none", f"录音失败：{str(e)}")

    def transcribe_bytes(self, audio_bytes: bytes) -> dict:
        """从音频字节数据转写文字（用于 Web UI 上传的音频）

        引擎优先级：Whisper（本地离线）→ Google（在线）→ Sphinx（离线降级）

        Args:
            audio_bytes: WAV/音频文件字节数据

        Returns:
            dict: {"success": bool, "text": str, "engine": str, "error": str}
        """
        if not self._recognizer and not self._whisper_available:
            return self._result(False, "", "none", "语音识别模块未初始化")

        import speech_recognition as sr
        import io
        import tempfile
        import numpy as np
        import uuid

        # ===== 方案1：Whisper 本地离线（首选，国内可用）=====
        if self._whisper_available:
            whisper_error = ""
            try:
                # 将 WAV bytes 解码为 numpy 数组（无需 ffmpeg）
                import io as io_mod
                import soundfile as sf

                audio_np, sample_rate = sf.read(
                    io_mod.BytesIO(audio_bytes),
                    dtype="float32",
                )

                # 转为单声道
                if audio_np.ndim > 1:
                    audio_np = audio_np.mean(axis=1)

                # Whisper 直接转写 numpy 数组（不经过文件，无需 ffmpeg）
                result = self._whisper_transcribe(audio_np)

                text = result["text"].strip()
                if text:
                    return self._result(True, text, "whisper")
                else:
                    return self._result(False, "", "whisper", "未能识别语音内容，请说清楚一些")
            except Exception as e:
                whisper_error = f"Whisper失败: {str(e)[:80]}"
                self._last_whisper_error = whisper_error

        # ===== 方案2：Google Web Speech（在线，需网络）=====
        if self._recognizer:
            try:
                with io.BytesIO(audio_bytes) as f:
                    with sr.AudioFile(f) as source:
                        audio = self._recognizer.record(source)

                try:
                    text = self._recognizer.recognize_google(audio, language="zh-CN")
                    return self._result(True, text, "google")
                except sr.UnknownValueError:
                    return self._result(False, "", "google", "未能识别语音内容，请说清楚一些")
                except sr.RequestError:
                    # Google 不可用，尝试 Sphinx
                    try:
                        text = self._recognizer.recognize_sphinx(audio, language="zh-CN")
                        return self._result(True, text, "sphinx")
                    except Exception:
                        extra = ""
                        if self._last_whisper_error:
                            extra = f" ({self._last_whisper_error})"
                        return self._result(False, "", "none",
                                            f"所有语音引擎均失败。请确保已安装 Whisper：pip install openai-whisper{extra}")
            except Exception as e:
                return self._result(False, "", "none", f"音频处理失败：{str(e)}")

        extra = ""
        if getattr(self, '_last_whisper_error', None):
            extra = f" ({self._last_whisper_error})"
        return self._result(False, "", "none",
                            f"无可用识别引擎。请安装：pip install openai-whisper{extra}")

    def _result(self, success: bool, text: str, engine: str, error: str = "") -> dict:
        return {"success": success, "text": text, "engine": engine, "error": error}


# 全局单例（供模块间共享）
_tts_instance: Optional[TextToSpeech] = None
_stt_instance: Optional[SpeechToText] = None


def get_tts() -> TextToSpeech:
    """获取 TTS 全局单例"""
    global _tts_instance
    if _tts_instance is None:
        _tts_instance = TextToSpeech()
    return _tts_instance


def get_stt() -> SpeechToText:
    """获取 STT 全局单例"""
    global _stt_instance
    if _stt_instance is None:
        _stt_instance = SpeechToText()
    return _stt_instance
