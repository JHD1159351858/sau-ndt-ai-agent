import { NextRequest, NextResponse } from 'next/server';
import { addMaterial } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const form = await req.formData();
  const kind = String(form.get('kind') || 'assignment');
  const title = String(form.get('title') || '').trim();
  const note = String(form.get('note') || '').trim();
  const file = form.get('file');

  if (!title) {
    return NextResponse.json({ detail: '请填写标题' }, { status: 400 });
  }
  if (!file || !(file instanceof File)) {
    return NextResponse.json({ detail: '请上传文件' }, { status: 400 });
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  if (!buffer.length) {
    return NextResponse.json({ detail: '上传文件不能为空' }, { status: 400 });
  }
  if (buffer.length > 10 * 1024 * 1024) {
    return NextResponse.json({ detail: '单文件大小请控制在 10MB 以内' }, { status: 413 });
  }

  const material = await addMaterial({
    kind: kind === 'lecture' ? 'lecture' : 'assignment',
    title,
    filename: file.name || 'material',
    mime_type: file.type || 'application/octet-stream',
    size_bytes: buffer.length,
    content_base64: buffer.toString('base64'),
    note,
  });

  return NextResponse.json({ success: true, material });
}
