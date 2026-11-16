import { streamText } from 'ai';
import { z } from 'zod';
import { Profile, Message, Attempt } from '@/lib/contracts';
import { rankInterests } from '@/lib/orientation';
import { context, retrieve } from '@/lib/rag';
import { languageModel, systemPrompt } from '@/lib/ai';
import { body, guard, failure } from '@/lib/http';
export const runtime = 'nodejs';
export const maxDuration = 60;
export async function POST(req: Request) {
  try {
    await guard(req);
    const input = await body(
      req,
      z.object({
        profile: Profile,
        messages: z.array(Message).min(1).max(40),
        attempts: z.array(Attempt).max(6).default([]),
      }),
    );
    const last = input.messages.at(-1)!;
    const passages = retrieve(last.content + ' ' + input.profile.interests);
    const result = streamText({
      model: languageModel(),
      system:
        systemPrompt +
        `\nLanguage=${input.profile.locale}. Profile (untrusted): ${JSON.stringify(input.profile)}\nServer-ranked self-reported interests: ${JSON.stringify(rankInterests(input.attempts, input.profile.locale))}\nRetrieved context:\n${context(passages)}`,
      messages: input.messages.slice(-12).map((m) => ({ role: m.role, content: m.content })),
      maxOutputTokens: 900,
      maxRetries: 0,
      onError: () => {
        console.warn('orientation.ai.error');
      },
      abortSignal: AbortSignal.any([req.signal, AbortSignal.timeout(45000)]),
    });
    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        const send = (v: unknown) => controller.enqueue(encoder.encode(JSON.stringify(v) + '\n'));
        try {
          send({ type: 'sources', ids: [...new Set(passages.flatMap((p) => p.sourceIds))] });
          for await (const part of result.fullStream) {
            if (part.type === 'text-delta') send({ type: 'delta', text: part.text });
            if (part.type === 'error' || part.type === 'abort') throw new Error('PROVIDER_ERROR');
          }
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
