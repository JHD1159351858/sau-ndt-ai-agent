import { NextRequest, NextResponse } from 'next/server';
import { getStudentById, listAssignmentRecords } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const studentId = Number(id);
  const stu = await getStudentById(studentId);
  if (!stu) return NextResponse.json({ detail: '学生不存在' }, { status: 404 });

  const assignments = await listAssignmentRecords(studentId);
  return NextResponse.json({ assignments });
}
