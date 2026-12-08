import { NextRequest, NextResponse } from 'next/server';
import { getStudentById } from '@/lib/db';
import { processStudentChat } from '@/lib/orchestrator';

export const dynamic = 'force-dynamic';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const studentId = Number(id);
  const stu = await getStudentById(studentId);
  if (!stu) return NextResponse.json({ detail: '学生不存在' }, { status: 404 });

  const body = await req.json();
  const message = String(body?.message || '').trim();
  if (!message) {
    return NextResponse.json({ detail: '消息不能为空' }, { status: 400 });
  }

  const res = await processStudentChat(studentId, message);
  const now = new Date();
  const timestamp = `${String(now.getHours()).padStart(2, '0')}:${String(
    now.getMinutes(),
  ).padStart(2, '0')}`;
  return NextResponse.json({ ...res, timestamp });
}
