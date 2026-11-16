import { NextResponse } from 'next/server';
import { serverDb } from '@/lib/supabase-server';
export async function GET(req: Request) {
  const url = new URL(req.url),
    base = process.env.APP_URL || url.origin;
  const token = url.searchParams.get('token_hash');
  if (token) {
    try {
      const db = await serverDb();
      const { error } = await db.auth.verifyOtp({ token_hash: token, type: 'email' });
      if (!error) return NextResponse.redirect(new URL('/explore', base));
    } catch {}
  }
  return NextResponse.redirect(new URL('/explore?authError=1', base));
}
