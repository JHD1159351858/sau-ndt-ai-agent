import { NextRequest, NextResponse } from 'next/server';
import { getStudentById, getStudentReportByFilename } from '@/lib/db';
import { renderPrintableReportHtml } from '@/lib/reportHtml';

export const dynamic = 'force-dynamic';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string; filename: string }> },
) {
  const { id, filename } = await context.params;
  const studentId = Number(id);
  const decodedName = decodeURIComponent(filename);
  const stu = await getStudentById(studentId);
  if (!stu) return NextResponse.json({ detail: '学生不存在' }, { status: 404 });

  const report = await getStudentReportByFilename(studentId, decodedName);
  if (!report) {
    return NextResponse.json({ detail: '文档不存在' }, { status: 404 });
  }

  const isDownload = req.nextUrl.searchParams.get('download') === '1';
  const html = renderPrintableReportHtml(report, stu.name);
  const safeHtmlName = decodedName.replace(/\.pdf$/i, '') + '.html';

  return new NextResponse(html, {
    status: 200,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      ...(isDownload
        ? {
            'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(safeHtmlName)}`,
          }
        : {}),
    },
  });
}
