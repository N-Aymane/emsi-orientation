import { z } from 'zod';
import { Attempt, Locale } from '@/lib/contracts';
import { evaluate } from '@/lib/missions';
import { body, guard, failure, HttpError } from '@/lib/http';
export async function POST(req: Request) {
  try {
    await guard(req, 60);
    const { attempt, locale } = await body(req, z.object({ attempt: Attempt, locale: Locale }));
    try {
      return Response.json(evaluate(attempt, locale));
    } catch {
      throw new HttpError(400, 'INVALID_ANSWERS');
    }
  } catch (e) {
    return failure(e);
  }
}
