import { NextRequest, NextResponse } from 'next/server';
import {
  getStudentOverview,
  listAssignmentRecords,
  listExamScores,
  listStudentReports,
} from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const studentId = Number(id);
  const student = await getStudentOverview(studentId);
  if (!student) {
    return NextResponse.json({ detail: '学生不存在' }, { status: 404 });
  }

  const [assignments, pdfs, scores] = await Promise.all([
    listAssignmentRecords(studentId),
    listStudentReports(studentId),
    listExamScores(studentId),
  ]);

  return NextResponse.json({ student, assignments, pdfs, scores });
}
