import { NextResponse } from 'next/server';
import { listStudents } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  const all = await listStudents();
  const students = all
    .filter((s) => s.name && s.name !== '同学')
    .slice(0, 16)
    .map((s) => ({
      id: s.id,
      name: s.name,
      class_name: s.class_name || '',
      province: s.province || '',
    }));
  return NextResponse.json({ students });
}
