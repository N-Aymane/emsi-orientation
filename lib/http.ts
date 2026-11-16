import { z } from 'zod';
import { Redis } from '@upstash/redis';
import { Ratelimit } from '@upstash/ratelimit';
import { createHmac, randomUUID } from 'node:crypto';
import { cookies } from 'next/headers';
const memory = new Map<string, { count: number; until: number }>();
let limiter: Ratelimit | undefined;
export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export async function guard(req: Request, budget = 30) {
  const origin = req.headers.get('origin');
  const expected = process.env.APP_URL || 'http://localhost:3000';
  if (origin && origin !== expected) throw new HttpError(403, 'ORIGIN_REJECTED');
  const jar = await cookies();
  let token = jar.get('orientation-client')?.value;
  if (!token) {
    token = randomUUID();
    jar.set('orientation-client', token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      maxAge: 86400,
      path: '/',
    });
  }
  const address =
    req.headers.get('x-vercel-forwarded-for')?.split(',')[0]?.trim() ||
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    token;
  const key = createHmac(
    'sha256',
    process.env.RATE_LIMIT_SECRET ||
      process.env.UPSTASH_REDIS_REST_TOKEN ||
      process.env.AI_API_KEY ||
      'local-dev',
  )
    .update(address)
    .digest('hex');
  if (process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN) {
    limiter ??= new Ratelimit({
      redis: Redis.fromEnv(),
      limiter: Ratelimit.slidingWindow(30, '1 m'),
      prefix: 'orientation',
    });
    if (!(await limiter.limit(key)).success) throw new HttpError(429, 'RATE_LIMIT');
  } else if (
    process.env.NODE_ENV === 'production' &&
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY &&
    process.env.RATE_LIMIT_SECRET
  ) {
    const response = await fetch(
      `${process.env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/rpc/orientation_consume_request_budget`,
      {
        method: 'POST',
        headers: {
          apikey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ p_bucket_key: key, p_token: process.env.RATE_LIMIT_SECRET }),
        cache: 'no-store',
        signal: AbortSignal.timeout(5000),
      },
    );
    if (!response.ok) throw new HttpError(503, 'RATE_LIMIT_UNAVAILABLE');
    if ((await response.json()) !== true) throw new HttpError(429, 'RATE_LIMIT');
  } else {
    if (process.env.NODE_ENV === 'production')
      throw new HttpError(503, 'RATE_LIMIT_NOT_CONFIGURED');
    const now = Date.now(),
      bucket = memory.get(key);
    if (bucket && bucket.until > now) {
      if (++bucket.count > budget) throw new HttpError(429, 'RATE_LIMIT');
    } else memory.set(key, { count: 1, until: now + 60000 });
    if (memory.size > 10000) for (const [k, v] of memory) if (v.until < now) memory.delete(k);
  }
}
export async function body<T>(req: Request, schema: z.ZodType<T>, limit = 120000): Promise<T> {
  const reader = req.body?.getReader();
  if (!reader) throw new HttpError(400, 'INVALID_BODY');
  let total = 0;
  const chunks: Uint8Array[] = [];
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    total += value.length;
    if (total > limit) {
      await reader.cancel();
      throw new HttpError(413, 'BODY_TOO_LARGE');
    }
    chunks.push(value);
  }
  try {
    const bytes = new Uint8Array(total);
    let pos = 0;
    for (const c of chunks) {
      bytes.set(c, pos);
      pos += c.length;
    }
    return schema.parse(JSON.parse(new TextDecoder().decode(bytes)));
  } catch {
    throw new HttpError(400, 'INVALID_BODY');
  }
}
export function failure(error: unknown) {
  const status =
    error instanceof HttpError
      ? error.status
      : error instanceof Error && error.message === 'AI_NOT_CONFIGURED'
        ? 503
        : 502;
  return Response.json(
    { error: status === 502 ? 'SERVICE_UNAVAILABLE' : (error as Error).message },
    { status, headers: { 'Cache-Control': 'no-store' } },
  );
}
