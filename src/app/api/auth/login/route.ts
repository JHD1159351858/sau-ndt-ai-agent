import { NextRequest, NextResponse } from 'next/server';
import { getOrCreateStudent } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const role = body?.role === 'teacher' ? 'teacher' : 'student';
    if (role === 'teacher') {
      return NextResponse.json({
        role: 'teacher',
        id: 0,
        name: '任课教师',
      });
    }
    const name = String(body?.name || '').trim();
    if (!name) {
      return NextResponse.json({ detail: '请输入学生姓名' }, { status: 400 });
    }
    const stu = await getOrCreateStudent(name);
    return NextResponse.json(stu);
  } catch (err: any) {
    return NextResponse.json({ detail: err?.message || '登录失败' }, { status: 500 });
  }
}
