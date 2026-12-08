import { NextRequest, NextResponse } from 'next/server';
import { getStudentById } from '@/lib/db';
import { parseUploadedFile } from '@/lib/fileParser';
import { gradeUploadedAssignment } from '@/lib/orchestrator';

export const dynamic = 'force-dynamic';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const studentId = Number(id);
  const stu = await getStudentById(studentId);
  if (!stu) return NextResponse.json({ detail: '学生不存在' }, { status: 404 });

  const form = await req.formData();
  const file = form.get('file');
  if (!file || !(file instanceof File)) {
    return NextResponse.json({ detail: '请上传作业文件' }, { status: 400 });
  }

  const filename = file.name || '作业';
  const buffer = Buffer.from(await file.arrayBuffer());
  if (!buffer.length) {
    return NextResponse.json({ detail: '上传文件为空' }, { status: 400 });
  }

  const content = await parseUploadedFile(buffer, filename);
  if (content.startsWith('[')) {
    return NextResponse.json({ detail: content }, { status: 422 });
  }

  const result = await gradeUploadedAssignment(studentId, filename, content);
  return NextResponse.json({
    success: true,
    filename,
    ...result,
  });
}
