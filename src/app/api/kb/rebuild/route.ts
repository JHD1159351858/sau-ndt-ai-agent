import { NextResponse } from 'next/server';
import { getKbOverview } from '@/lib/kb';

export const dynamic = 'force-dynamic';

export async function POST() {
  const kb = getKbOverview();
  return NextResponse.json({ success: true, total: kb.total });
}
