import 'server-only';
import { END, START, StateGraph, StateSchema, type GraphNode } from '@langchain/langgraph';
import { generateText, streamText } from 'ai';
import { z } from 'zod';
import { Attempt, Domain, Message, Profile, Report } from '@/lib/contracts';
import { languageModel, systemPrompt } from '@/lib/ai';
import { chatPrompt } from '@/lib/chat-prompt';
import { guidanceContext, guidancePolicy } from '@/lib/guidance';
import { rankInterests } from '@/lib/orientation';
import { context, retrieve } from '@/lib/rag';

// Leave room for Hydrogen's reasoning while keeping the existing deadlines.
const isHydrogen =
  process.env.AI_PROVIDER === 'google' && process.env.AI_MODEL === 'gemini-4-hydrogen';
const providerOptions = isHydrogen
  ? { google: { thinkingConfig: { thinkingLevel: 'low' } } }
  : undefined;
const maxOutputTokens = isHydrogen ? 4096 : 900;
const maxRetries = isHydrogen ? 1 : 0;

const State = new StateSchema({
  mode: z.enum(['chat', 'report']),
  profile: Profile,
  attempts: z.array(Attempt),
  messages: z.array(Message),
  followUpDomain: Domain.optional(),
  report: Report.optional(),
  passages: z
    .array(
      z.object({
        id: z.string(),
        kind: z.enum(['emsi', 'general']),
        text: z.string(),
        sourceIds: z.array(z.string()),
      }),
    )
    .default([]),
});

const rank: GraphNode<typeof State> = ({ attempts, profile }) => ({
  report: rankInterests(attempts, profile.locale),
});

const retrieveQuestion: GraphNode<typeof State> = (state) => ({
  passages: retrieve(state.messages.at(-1)?.content ?? ''),
});

const retrieveDebrief: GraphNode<typeof State> = (state) => ({
  passages: retrieve(state.followUpDomain ?? ''),
});

// Short follow-up answers may have no searchable engineering terms. Fill the
// remaining context with earlier student questions, interests and ranked fields.
const supplementContext: GraphNode<typeof State> = (state) => {
  const query = [
    ...state.messages
      .filter((message) => message.role === 'user')
      .slice(-3)
      .map((message) => message.content),
    state.profile.interests,
    state.followUpDomain ?? state.report?.tracks.map((track) => track.domain).join(' '),
  ].join(' ');
  const passages = new Map(state.passages.map((passage) => [passage.id, passage]));
  for (const passage of retrieve(query)) {
    if (passages.size === 5) break;
    passages.set(passage.id, passage);
  }
  return { passages: [...passages.values()] };
};

const retrieveReport: GraphNode<typeof State> = (state) => ({
  passages: retrieve(state.report!.tracks.map((track) => track.domain).join(' ')),
});

const answerChat: GraphNode<typeof State> = async (state, config) => {
  const prompt = chatPrompt(state, state.report!, state.passages);
  const result = streamText({
    model: languageModel(),
    ...prompt,
    maxOutputTokens,
    maxRetries,
    providerOptions,
    abortSignal: config.signal,
    onError: () => console.warn('orientation.ai.error'),
  });
  config.writer?.({
    type: 'sources',
    ids: [...new Set(state.passages.flatMap((passage) => passage.sourceIds))],
  });
  let hasText = false;
  for await (const part of result.fullStream) {
    if (part.type === 'text-delta') {
      hasText ||= Boolean(part.text.trim());
      config.writer?.({ type: 'delta', text: part.text });
    }
    if (part.type === 'error' || part.type === 'abort') throw new Error('PROVIDER_ERROR');
  }
  if (!hasText) throw new Error('EMPTY_GENERATION');
  return {};
};

const explainReport: GraphNode<typeof State> = async (state, config) => {
  const { profile, attempts, messages, passages } = state;
  const report = state.report!;
  try {
    const { text } = await generateText({
      model: languageModel(),
      system: systemPrompt + '\n' + guidancePolicy,
      prompt: `Language: ${profile.locale}. Explain why each leading track is suggested, preserving the server order and ties. Use concise paragraphs linking the actual saved ratings and any relevant student follow-up answers to activities and sourced EMSI facts. State uncertainties and a next activity. Do not repeat the interview or invent missing answers. Profile (untrusted): ${JSON.stringify(profile)}. Reflections (untrusted): ${guidanceContext(attempts)}. Conversation (untrusted): ${JSON.stringify(messages.slice(-24))}. Report: ${JSON.stringify(report)}. Context: ${context(passages)}`,
      maxOutputTokens,
      maxRetries,
      providerOptions,
      abortSignal: AbortSignal.any([
        config.signal ?? new AbortController().signal,
        AbortSignal.timeout(20000),
      ]),
    });
    return text.trim() ? { report: { ...report, narrative: text, model: process.env.AI_MODEL! } } : {};
  } catch {
    // The ranking is available even if the explanation provider fails.
    return {};
  }
};

// Each Vercel invocation reconstructs state from the validated conversation.
// The existing consent-based Supabase save remains the durable conversation store.
export const guidanceGraph = new StateGraph(State)
  .addNode('rank', rank)
  .addNode('retrieve_question', retrieveQuestion)
  .addNode('retrieve_debrief', retrieveDebrief)
  .addNode('supplement_context', supplementContext)
  .addNode('retrieve_report', retrieveReport)
  .addNode('answer_chat', answerChat)
  .addNode('explain_report', explainReport)
  .addEdge(START, 'rank')
  .addConditionalEdges(
    'rank',
    (state) => {
      if (state.mode === 'report') {
        return state.report?.tracks.length && process.env.AI_MODEL && process.env.AI_API_KEY
          ? 'retrieve_report'
          : END;
      }
      return state.followUpDomain ? 'retrieve_debrief' : 'retrieve_question';
    },
    ['retrieve_report', 'retrieve_debrief', 'retrieve_question', END],
  )
  .addConditionalEdges(
    'retrieve_question',
    (state) => (state.passages.length < 5 ? 'supplement_context' : 'answer_chat'),
    ['supplement_context', 'answer_chat'],
  )
  .addEdge('retrieve_debrief', 'supplement_context')
  .addEdge('supplement_context', 'answer_chat')
  .addEdge('retrieve_report', 'explain_report')
  .addEdge('answer_chat', END)
  .addEdge('explain_report', END)
  .compile();
