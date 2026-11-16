import 'server-only';
import { cookies } from 'next/headers';
import { createServerClient } from '@supabase/ssr';
import { HttpError } from './http';
export async function serverDb() {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY)
    throw new HttpError(503, 'AUTH_NOT_CONFIGURED');
  const jar = await cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {
      cookies: {
        getAll: () => jar.getAll(),
        setAll: (values) => {
          values.forEach(({ name, value, options }) => jar.set(name, value, options));
        },
      },
    },
  );
}
export async function authenticatedDb() {
  const db = await serverDb();
  const { data, error } = await db.auth.getUser();
  if (error || !data.user) throw new HttpError(401, 'LOGIN_REQUIRED');
  return { db, user: data.user };
}
