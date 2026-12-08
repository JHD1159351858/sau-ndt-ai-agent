import { NextRequest, NextResponse } from 'next/server';
import { clearChatHistory, getStudentById, loadRecentChats } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const studentId = Number(id);
  const stu = await getStudentById(studentId);
  if (!stu) return NextResponse.json({ detail: '学生不存在' }, { status: 404 });

  const limit = Number(req.nextUrl.searchParams.get('limit') || '40');
  const messages = await loadRecentChats(studentId, limit);
  return NextResponse.json({ messages });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const studentId = Number(id);
  const stu = await getStudentById(studentId);
  if (!stu) return NextResponse.json({ detail: '学生不存在' }, { status: 404 });

  await clearChatHistory(studentId);
  return NextResponse.json({ success: true });
}
