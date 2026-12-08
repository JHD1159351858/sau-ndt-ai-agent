import { NextRequest, NextResponse } from 'next/server';
import { deleteMaterial } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const ok = await deleteMaterial(Number(id));
  if (!ok) {
    return NextResponse.json({ detail: '物料不存在' }, { status: 404 });
  }
  return NextResponse.json({ success: true });
}
