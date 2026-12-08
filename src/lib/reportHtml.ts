import type { StudentReportRow } from './db';

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function simpleMarkdownToHtml(md: string): string {
  const lines = (md || '').replace(/\r\n/g, '\n').split('\n');
  const out: string[] = [];
  let inList = false;

  const inlineFormat = (s: string) =>
    escapeHtml(s)
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/`([^`]+)`/g, '<code>$1</code>');

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      if (inList) {
        out.push('</ul>');
        inList = false;
      }
      continue;
    }
    if (line.startsWith('### ')) {
      if (inList) { out.push('</ul>'); inList = false; }
      out.push(`<h3>${inlineFormat(line.slice(4))}</h3>`);
    } else if (line.startsWith('## ')) {
      if (inList) { out.push('</ul>'); inList = false; }
      out.push(`<h2>${inlineFormat(line.slice(3))}</h2>`);
    } else if (line.startsWith('# ')) {
      if (inList) { out.push('</ul>'); inList = false; }
      out.push(`<h1>${inlineFormat(line.slice(2))}</h1>`);
    } else if (line.startsWith('- ') || line.startsWith('* ') || line.startsWith('• ')) {
      if (!inList) {
        out.push('<ul>');
        inList = true;
      }
      out.push(`<li>${inlineFormat(line.slice(2))}</li>`);
    } else if (line.startsWith('---') || line.startsWith('━━━')) {
      if (inList) { out.push('</ul>'); inList = false; }
      out.push('<hr />');
    } else {
      if (inList) { out.push('</ul>'); inList = false; }
      out.push(`<p>${inlineFormat(line)}</p>`);
    }
  }
  if (inList) out.push('</ul>');
  return out.join('\n');
}

export function renderPrintableReportHtml(report: StudentReportRow, studentName: string): string {
  const bodyHtml = simpleMarkdownToHtml(report.markdown_content);
  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(report.title || report.filename)}</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 32px 20px;
      background: #eef2f7;
      color: #0f172a;
      font-family: "PingFang SC", "Microsoft YaHei", system-ui, sans-serif;
      line-height: 1.75;
    }
    .toolbar {
      max-width: 820px;
      margin: 0 auto 18px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
    }
    .btn {
      background: linear-gradient(90deg, #0f52ba, #0284c7);
      color: #fff;
      border: none;
      padding: 10px 18px;
      border-radius: 10px;
      font-weight: 700;
      font-size: 13px;
      cursor: pointer;
    }
    .sheet {
      max-width: 820px;
      margin: 0 auto;
      background: #ffffff;
      border: 1px solid #dbe4ef;
      border-radius: 16px;
      padding: 42px 48px;
      box-shadow: 0 12px 32px rgba(15, 23, 42, 0.08);
    }
    .doc-header {
      border-bottom: 2px solid #0f52ba;
      padding-bottom: 14px;
      margin-bottom: 24px;
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      flex-wrap: wrap;
      gap: 12px;
    }
    .brand { font-size: 12px; color: #0f52ba; font-weight: 700; letter-spacing: 0.08em; }
    .meta { font-size: 12px; color: #64748b; }
    h1 { font-size: 22px; margin: 0 0 14px; color: #0f172a; }
    h2 { font-size: 17px; margin: 22px 0 10px; color: #0f52ba; border-left: 3px solid #0f52ba; padding-left: 10px; }
    h3 { font-size: 15px; margin: 16px 0 8px; color: #1e293b; }
    p { margin: 8px 0; font-size: 14px; }
    ul { margin: 8px 0; padding-left: 22px; font-size: 14px; }
    li { margin: 4px 0; }
    code {
      background: #f1f5f9;
      padding: 2px 6px;
      border-radius: 5px;
      font-family: ui-monospace, Consolas, monospace;
      font-size: 13px;
    }
    hr { border: none; border-top: 1px solid #e2e8f0; margin: 18px 0; }
    @media print {
      body { background: #fff; padding: 0; }
      .toolbar { display: none; }
      .sheet { box-shadow: none; border: none; padding: 12px 0; max-width: 100%; }
    }
  </style>
</head>
<body>
  <div class="toolbar">
    <span style="font-size:13px;color:#475569;">无损探伤 AI 智能体 · 文档预览与打印归档</span>
    <button class="btn" onclick="window.print()">打印 / 另存为 PDF</button>
  </div>
  <article class="sheet">
    <div class="doc-header">
      <div>
        <div class="brand">SAU · NDT COPILOT STUDY ARCHIVE</div>
        <div style="font-size:16px;font-weight:800;margin-top:4px;">沈阳航空航天大学 · 《无损检测概论》智能学伴文档</div>
      </div>
      <div class="meta">
        学生：${escapeHtml(studentName)}<br />
        归档时间：${escapeHtml(report.created_at || '')}
      </div>
    </div>
    ${bodyHtml}
  </article>
</body>
</html>`;
}
