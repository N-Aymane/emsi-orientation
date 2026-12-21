import { z } from 'zod';
import { Profile, Message, Attempt, Domain } from '@/lib/contracts';
import { languageModel } from '@/lib/ai';
import { body, guard, failure, HttpError } from '@/lib/http';
import { guidanceGraph } from '@/lib/guidance-graph';
export const runtime = 'nodejs';
export const maxDuration = 60;
export async function POST(req: Request) {
  try {
    await guard(req);
    const input = await body(
      req,
      z.object({
        profile: Profile,
        messages: z.array(Message).max(40),
        attempts: z.array(Attempt).max(6).default([]),
        followUpDomain: Domain.optional(),
      }),
    );
    if (new Set(input.attempts.map((a) => a.missionId)).size !== input.attempts.length)
      throw new HttpError(400, 'DUPLICATE_MISSION');
    if (
      input.followUpDomain &&
      !input.attempts.some((a) => a.missionId === input.followUpDomain && !a.skipped)
    )
      throw new HttpError(400, 'MISSING_MISSION');
    if (!input.followUpDomain && !input.messages.length)
      throw new HttpError(400, 'MISSING_MESSAGE');
    languageModel(); // Preserve configuration errors before opening the stream.
    const signal = AbortSignal.any([req.signal, AbortSignal.timeout(45000)]);
    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        const send = (v: unknown) => controller.enqueue(encoder.encode(JSON.stringify(v) + '\n'));
        try {
          const events = await guidanceGraph.stream(
            { mode: 'chat', ...input },
            { streamMode: 'custom', signal, recursionLimit: 12 },
          );
          for await (const event of events) send(event);
          send({ type: 'done', model: process.env.AI_MODEL });
        } catch {
          send({ type: 'error', error: 'GENERATION_INTERRUPTED' });
        } finally {
          controller.close();
        }
      },
    });
    return new Response(stream, {
      headers: { 'Content-Type': 'application/x-ndjson', 'Cache-Control': 'no-store' },
    });
  } catch (e) {
    return failure(e);
  }
}
