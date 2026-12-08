import { NextRequest, NextResponse } from 'next/server';
import { updateStudentProfile } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function PUT(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const studentId = Number(id);
  const body = await req.json();
  const updated = await updateStudentProfile(studentId, body || {});
  if (!updated) {
    return NextResponse.json({ detail: '学生不存在或更新失败' }, { status: 404 });
  }
  return NextResponse.json({ student: updated });
}
