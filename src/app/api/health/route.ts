import { NextResponse } from 'next/server';
import { formatDateTime } from '@/lib/db';
import { getLlmConfig } from '@/lib/llm';
import { isSupabaseConfigured } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

export async function GET() {
  return NextResponse.json({
    status: 'ok',
    runtime: 'nextjs-api-routes',
    database: isSupabaseConfigured() ? 'supabase' : 'local-fallback',
    llm_configured: Boolean(getLlmConfig()),
    time: formatDateTime(new Date()),
  });
}
