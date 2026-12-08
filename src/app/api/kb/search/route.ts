import { NextRequest, NextResponse } from 'next/server';
import { searchKb } from '@/lib/kb';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const q = (req.nextUrl.searchParams.get('q') || '').trim();
  if (!q) return NextResponse.json({ results: [] });
  const kws = q.split(/\s+/).filter(Boolean);
  return NextResponse.json({ results: searchKb(kws, 8) });
}
