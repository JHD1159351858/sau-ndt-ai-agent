import { NextResponse } from 'next/server';
import { getTeacherOverview } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  const data = await getTeacherOverview();
  return NextResponse.json(data);
}
