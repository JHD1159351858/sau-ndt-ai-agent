import { NextRequest, NextResponse } from 'next/server';
import { listMaterials } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const kind = req.nextUrl.searchParams.get('kind') || undefined;
  const materials = await listMaterials(kind);
  return NextResponse.json({ materials });
}
