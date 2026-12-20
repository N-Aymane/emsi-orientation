import { z } from 'zod';
import { GameSubmission } from './games/logicflow';
import { TrussSubmission } from './games/truss';
import { FactorySubmission } from './games/factory';
import { CircuitSubmission } from './games/circuit';
import { AutomationSubmission } from './games/automation';
import { FinanceSubmission } from './games/finance';
export const domainIds = ['GC', 'GI', 'IIR', 'GESI', 'IAII', 'GF'] as const;
export const Domain = z.enum(domainIds);
export type DomainId = z.infer<typeof Domain>;
export const Locale = z.enum(['fr', 'en']);
export type Locale = z.infer<typeof Locale>;
export const Profile = z.object({
  locale: Locale,
  level: z.enum(['bac', 'prepa']),
  interests: z.string().max(1200),
  experiences: z.string().max(1200),
  constraints: z.string().max(1200),
});
export type StudentProfile = z.infer<typeof Profile>;
export const Reflection = z.object({
  enjoyment: z.number().int().min(1).max(5).nullable(),
  curiosity: z.number().int().min(1).max(5).nullable(),
  repeat: z.number().int().min(1).max(5).nullable(),
});
export const Attempt = z.object({
  missionId: Domain,
  difficulty: z.enum(['bac', 'prepa']),
  answers: z.array(z.number().int().min(0).max(100)).max(8),
  helpUsed: z.boolean(),
  skipped: z.boolean(),
  reflection: Reflection,
  game: GameSubmission.optional(),
  truss: TrussSubmission.optional(),
  factory: FactorySubmission.optional(),
  circuit: CircuitSubmission.optional(),
  automation: AutomationSubmission.optional(),
  finance: FinanceSubmission.optional(),
});
export type MissionAttempt = z.infer<typeof Attempt>;
export const Message = z.object({
  id: z.string().uuid(),
  role: z.enum(['user', 'assistant']),
  content: z.string().max(8000),
  sourceIds: z.array(z.string().max(60)).max(12).default([]),
});
export type ChatMessage = z.infer<typeof Message>;
export const Report = z.object({
  provisional: z.boolean(),
  tracks: z.array(
    z.object({
      domain: Domain,
      rank: z.number().int(),
      interest: z.number(),
      observations: z.array(z.string()),
      nextActivity: z.string(),
      sourceIds: z.array(z.string()),
    }),
  ),
  uncertainties: z.array(z.string()),
  narrative: z.string().max(12000),
  model: z.string(),
});
export type OrientationReport = z.infer<typeof Report>;
export const Conversation = z.object({
  id: z.string().uuid(),
  profile: Profile,
  attempts: z.array(Attempt).max(6),
  messages: z.array(Message).max(80),
  report: Report.nullable(),
  stage: z.enum(['profile', 'missions', 'report']),
  activeMission: Domain,
  softwareDraft: GameSubmission.optional(),
  trussDraft: TrussSubmission.optional(),
  factoryDraft: FactorySubmission.optional(),
  circuitDraft: CircuitSubmission.optional(),
  automationDraft: AutomationSubmission.optional(),
  financeDraft: FinanceSubmission.optional(),
  versions: z.object({
    corpus: z.string().max(60),
    missions: z.string().max(60),
    model: z.string().max(100),
  }),
});
export type Conversation = z.infer<typeof Conversation>;
export const versions = { corpus: 'emsi-2026-11-16-v1', missions: '7', model: 'not-called' };
export function newConversation(): Conversation {
  return {
    id: crypto.randomUUID(),
    profile: { locale: 'fr', level: 'bac', interests: '', experiences: '', constraints: '' },
    attempts: [],
    messages: [],
    report: null,
    stage: 'profile',
    activeMission: 'GC',
    versions: { ...versions },
  };
}
