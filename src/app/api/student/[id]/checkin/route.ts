import { NextRequest, NextResponse } from 'next/server';
import { addStudyLog, getStudentById } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const studentId = Number(id);
  const stu = await getStudentById(studentId);
  if (!stu) {
    return NextResponse.json({ detail: '学生不存在' }, { status: 404 });
  }
  const body = await req.json();
  const res = await addStudyLog(
    studentId,
    String(body?.topic || '无损检测概论'),
    Number(body?.duration || 30),
    String(body?.notes || ''),
  );
  return NextResponse.json({ success: true, ...res });
}
