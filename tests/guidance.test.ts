import { test } from 'node:test';
import assert from 'node:assert/strict';
import { guidanceContext } from '../lib/guidance';
import { domainIds, type MissionAttempt } from '../lib/contracts';
import { starterFactory } from '../lib/games/factory';

test('Guidance includes feedback for all domains, not only the top three', () => {
  const attempts: MissionAttempt[] = domainIds.map((missionId) => ({
    missionId,
    difficulty: 'bac',
    answers: [],
    helpUsed: false,
    skipped: false,
    reflection: { enjoyment: null, curiosity: 5, repeat: 1 },
  }));
  const context = JSON.parse(guidanceContext(attempts, 'GF'));
  assert.equal(context.focus, 'GF');
  assert.equal(context.missions.length, 6);
  assert.ok(
    context.missions.every(
      (m: { reflection: { enjoyment: null; curiosity: number } }) =>
        m.reflection.enjoyment === null && m.reflection.curiosity === 5,
    ),
  );
});

test('A skipped or mismatched-level design cannot become play evidence', () => {
  const attempt: MissionAttempt = {
    missionId: 'GI',
    difficulty: 'bac',
    answers: [],
    helpUsed: true,
    skipped: false,
    reflection: { enjoyment: 3, curiosity: 4, repeat: null },
    factory: starterFactory('prepa'),
  };
  assert.equal(JSON.parse(guidanceContext([attempt])).missions[0].savedDesign, null);
  attempt.factory = starterFactory('bac');
  assert.equal(JSON.parse(guidanceContext([attempt])).missions[0].savedDesign.engine, 'factory-v1');
  attempt.skipped = true;
  assert.equal(JSON.parse(guidanceContext([attempt])).missions[0].savedDesign, null);
});
