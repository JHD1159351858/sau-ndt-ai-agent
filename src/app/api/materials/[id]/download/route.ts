import { NextRequest, NextResponse } from 'next/server';
import { getMaterialDownload } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const materialId = Number(id);
  const item = await getMaterialDownload(materialId);
  if (!item) {
    return NextResponse.json({ detail: '资源文件不存在' }, { status: 404 });
  }
  return new NextResponse(new Uint8Array(item.buffer), {
    status: 200,
    headers: {
      'Content-Type': item.mime_type || 'application/octet-stream',
      'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(item.filename)}`,
    },
  });
}
