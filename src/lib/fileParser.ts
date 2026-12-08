import mammoth from 'mammoth';

export async function parseUploadedFile(buffer: Buffer, filename: string): Promise<string> {
  const lower = (filename || '').toLowerCase();

  if (lower.endsWith('.txt') || lower.endsWith('.md') || lower.endsWith('.csv')) {
    return buffer.toString('utf8').trim();
  }

  if (lower.endsWith('.docx')) {
    try {
      const res = await mammoth.extractRawText({ buffer });
      const text = (res.value || '').trim();
      return text || '[Word 文档中未检测到可读取文本内容]';
    } catch (e: any) {
      return `[Word 文档解析失败：${e?.message || '格式损坏'}]`;
    }
  }

  if (lower.endsWith('.pdf')) {
    // 轻量提取未加密 PDF 文本流，兼容无原生二进制依赖的 Serverless 环境
    try {
      const raw = buffer.toString('latin1');
      const matches = raw.match(/\(([^()\\]{2,})\)/g) || [];
      const extracted = matches
        .map((m) => m.slice(1, -1))
        .filter((s) => /[a-zA-Z0-9\u4e00-\u9fa5]/.test(s))
        .join(' ')
        .trim();
      if (extracted.length > 20) return extracted.slice(0, 6000);
      return '[该 PDF 为扫描版或压缩流格式，建议导出为 Word (.docx) 或复制文本上传以获得更精准的逐题批改]';
    } catch {
      return '[PDF 解析失败，建议转换为 .docx 或 .txt 上传]';
    }
  }

  if (/\.(png|jpg|jpeg|webp|bmp)$/.test(lower)) {
    return '[当前云端 Serverless 环境暂未开启本地 EasyOCR 引擎，建议直接上传 .docx / .txt 格式作业，或在对话中粘贴题目与作答内容进行批改]';
  }

  return `[暂不支持的文件格式：${filename}，推荐使用 .docx / .txt / .md / .pdf]`;
}
