import { NextResponse } from 'next/server';
import { PROVINCES } from '@/lib/db';

export async function GET() {
  return NextResponse.json({ provinces: PROVINCES });
}
