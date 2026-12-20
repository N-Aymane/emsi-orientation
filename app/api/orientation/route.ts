import { z } from 'zod';
import { Profile, Attempt, Message } from '@/lib/contracts';
import { guidanceContext, guidancePolicy } from '@/lib/guidance';
import { rankInterests } from '@/lib/orientation';
import { body, guard, failure, HttpError } from '@/lib/http';
import { generateText } from 'ai';
import { languageModel, systemPrompt } from '@/lib/ai';
import { context, retrieve } from '@/lib/rag';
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
    const report = rankInterests(attempts, profile.locale);
    if (report.tracks.length && process.env.AI_MODEL && process.env.AI_API_KEY) {
      try {
        const { text } = await generateText({
          model: languageModel(),
          system: systemPrompt + '\n' + guidancePolicy,
          prompt: `Language: ${profile.locale}. Explain why each leading track is suggested, preserving the server order and ties. Use concise paragraphs linking the actual saved ratings and any relevant student follow-up answers to activities and sourced EMSI facts. State uncertainties and a next activity. Do not repeat the interview or invent missing answers. Profile (untrusted): ${JSON.stringify(profile)}. Reflections (untrusted): ${guidanceContext(attempts)}. Conversation (untrusted): ${JSON.stringify(messages.slice(-24))}. Report: ${JSON.stringify(report)}. Context: ${context(retrieve(report.tracks.map((t) => t.domain).join(' ')))}`,
          maxOutputTokens: 900,
          maxRetries: 0,
          abortSignal: AbortSignal.any([req.signal, AbortSignal.timeout(20000)]),
        });
        report.narrative = text;
        report.model = process.env.AI_MODEL;
      } catch {
        /* The deterministic report remains valid when generation fails. */
      }
    }
    return Response.json(report, { headers: { 'Cache-Control': 'no-store' } });
  } catch (e) {
    return failure(e);
  }
}
