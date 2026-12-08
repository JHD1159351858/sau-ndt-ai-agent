import { NextResponse } from 'next/server';
import { getPublicStats } from '@/lib/db';
import { getKbOverview } from '@/lib/kb';

export const dynamic = 'force-dynamic';

export async function GET() {
  const kb = getKbOverview();
  const stats = await getPublicStats(kb.total);
  return NextResponse.json(stats);
}
