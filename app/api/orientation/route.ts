import { z } from 'zod';
import { Profile, Attempt, Message } from '@/lib/contracts';
import { body, guard, failure, HttpError } from '@/lib/http';
import { guidanceGraph } from '@/lib/guidance-graph';
export const maxDuration = 60;
export async function POST(req: Request) {
  try {
    await guard(req);
    const { profile, attempts, messages } = await body(
      req,
      z.object({
        profile: Profile,
        attempts: z.array(Attempt).max(6),
        messages: z.array(Message).max(40).default([]),
      }),
    );
    if (new Set(attempts.map((a) => a.missionId)).size !== attempts.length)
      throw new HttpError(400, 'DUPLICATE_MISSION');
    const { report } = await guidanceGraph.invoke(
      { mode: 'report', profile, attempts, messages },
      { signal: req.signal, recursionLimit: 12 },
    );
    return Response.json(report, { headers: { 'Cache-Control': 'no-store' } });
  } catch (e) {
    return failure(e);
  }
}
