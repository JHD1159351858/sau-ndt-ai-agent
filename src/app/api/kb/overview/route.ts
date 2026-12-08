import { NextResponse } from 'next/server';
import { getKbOverview } from '@/lib/kb';

export const dynamic = 'force-dynamic';

export async function GET() {
  return NextResponse.json(getKbOverview());
}
