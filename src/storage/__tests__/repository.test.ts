import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { resetDbConnectionCache } from '../db';
import {
  clearAllData,
  deleteTrainingSession,
  getAllAttempts,
  getAllCards,
  getAllLearningProgress,
  getAllSessions,
  getAppPreferences,
  getRawModuleSettings,
  resetModuleData,
  saveAppPreferences,
  saveAttempt,
  saveCard,
  saveLearningUnitProgress,
  saveModuleSettings,
  saveSession,
} from '../repository';

describe('IndexedDB repository', () => {
  beforeEach(async () => {
    resetDbConnectionCache();
    await clearAllData(false);
  });

  it('persists module settings independently so new modules never overwrite old settings', async () => {
    await saveModuleSettings('addition', { range: 100, carryMode: 'without', mode: 'free' });
    await saveModuleSettings('future-geometry-module', { shapes: ['triangle'] });

    const addCfg = await getRawModuleSettings('addition');
    expect(addCfg).toEqual({ range: 100, carryMode: 'without', mode: 'free' });
  });

  it('deletes a single training session and its attempts without touching other sessions', async () => {
    await saveSession({
      id: 'sess-1',
      moduleId: 'addition',
      startedAt: 1000,
      endedAt: 2000,
      mode: 'round',
      configLabel: 'bis 10',
      configSnapshot: {},
      solvedCount: 1,
      firstTryCount: 1,
    });
    await saveSession({
      id: 'sess-2',
      moduleId: 'division',
      startedAt: 3000,
      endedAt: 4000,
      mode: 'free',
      configLabel: 'bis 10',
      configSnapshot: {},
      solvedCount: 1,
      firstTryCount: 1,
    });
    await saveAttempt({
      id: 'att-1',
      sessionId: 'sess-1',
      moduleId: 'addition',
      taskKey: 'addition:2+3:r10',
      prompt: '2 + 3',
      firstTryCorrect: true,
      tries: 1,
      usedHint: false,
      revealedSolution: false,
      responseMs: 2500,
      tags: ['range:10', 'carry:no'],
      timestamp: 1500,
    });
    await saveAttempt({
      id: 'att-2',
      sessionId: 'sess-2',
      moduleId: 'division',
      taskKey: 'division:12/3:r10:exact',
      prompt: '12 ÷ 3',
      firstTryCorrect: true,
      tries: 1,
      usedHint: false,
      revealedSolution: false,
      responseMs: 3000,
      tags: ['range:10', 'remainder:exact'],
      timestamp: 3500,
    });

    await deleteTrainingSession('sess-1');

    const sessions = await getAllSessions();
    const attempts = await getAllAttempts();
    expect(sessions.map((s) => s.id)).toEqual(['sess-2']);
    expect(attempts.map((a) => a.id)).toEqual(['att-2']);
  });

  it('resets a single module without affecting other modules or app preferences', async () => {
    await saveAppPreferences({ companion: 'owl', soundEnabled: false });
    await saveCard({
      taskKey: 'addition:3+4:r10',
      moduleId: 'addition',
      box: 4,
      nextDueAt: 99999,
      seenCount: 3,
      firstTryCount: 3,
      lastResponseMs: 2000,
      avgResponseMs: 2000,
      lastSeenAt: 1000,
      tags: ['range:10'],
    });
    await saveCard({
      taskKey: 'multiplication:3x4:r10:std',
      moduleId: 'multiplication',
      box: 3,
      nextDueAt: 99999,
      seenCount: 2,
      firstTryCount: 2,
      lastResponseMs: 2500,
      avgResponseMs: 2500,
      lastSeenAt: 1000,
      tags: ['range:10'],
    });
    await saveLearningUnitProgress({
      unitKey: 'learn-einmaleins:row-3',
      moduleId: 'learn-einmaleins',
      completed: true,
      completedAt: 1000,
      viewCount: 1,
      lastViewedAt: 1000,
    });

    await resetModuleData('addition', false);

    const remainingCards = await getAllCards();
    expect(remainingCards.map((c) => c.moduleId)).toEqual(['multiplication']);
    expect((await getAllLearningProgress()).length).toBe(1);
    expect((await getAppPreferences()).companion).toBe('owl');
  });

  it('defaults onboardingCompleted to false and persists completion without losing companion choice', async () => {
    const initial = await getAppPreferences();
    expect(initial.onboardingCompleted).toBe(false);

    await saveAppPreferences({ companion: 'panda' });
    await saveAppPreferences({ onboardingCompleted: true });

    const updated = await getAppPreferences();
    expect(updated.companion).toBe('panda');
    expect(updated.onboardingCompleted).toBe(true);
    expect(updated.soundEnabled).toBe(true);
  });
});
