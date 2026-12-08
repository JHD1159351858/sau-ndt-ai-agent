import { NextRequest, NextResponse } from 'next/server';
import {
  getStudentById,
  getStudentOverview,
  getStudyLogs,
  listAssignmentRecords,
  listExamScores,
  listMaterials,
  listStudentReports,
  listStudyPlans,
} from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const studentId = Number(id);
  if (!studentId) {
    return NextResponse.json({ detail: '无效的学生 ID' }, { status: 400 });
  }

  const student = await getStudentById(studentId);
  if (!student) {
    return NextResponse.json({ detail: '学生不存在' }, { status: 404 });
  }

  const [overview, logs, scores, plans, assignments, pdfs, materials] = await Promise.all([
    getStudentOverview(studentId),
    getStudyLogs(studentId),
    listExamScores(studentId),
    listStudyPlans(studentId),
    listAssignmentRecords(studentId),
    listStudentReports(studentId),
    listMaterials(),
  ]);

  const latest_plan_text = assignments.find((r) => r.plan_text)?.plan_text || '';

  return NextResponse.json({
    student,
    overview,
    logs: logs.slice(-20).reverse(),
    scores,
    plans,
    latest_plan_text,
    assignments,
    pdfs,
    materials,
  });
}
