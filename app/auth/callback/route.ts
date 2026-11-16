import { NextResponse } from 'next/server';
import { serverDb } from '@/lib/supabase-server';
export async function GET(req: Request) {
  const url = new URL(req.url);
  const base = process.env.APP_URL || url.origin;
  const code = url.searchParams.get('code');
  if (code) {
    try {
      const db = await serverDb();
      const { error } = await db.auth.exchangeCodeForSession(code);
      if (!error) return NextResponse.redirect(new URL('/explore', base));
    } catch {}
  }
  return NextResponse.redirect(new URL('/explore?authError=1', base));
}
