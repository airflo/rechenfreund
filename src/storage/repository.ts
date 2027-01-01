import { openDatabase, reqToPromise, txDone } from './db';
import {
  ActivePracticeState,
  AppPreferences,
  AttemptRecord,
  DEFAULT_APP_PREFERENCES,
  LearningUnitProgress,
  LeitnerCard,
  ModuleSettingRecord,
  STORES,
  TrainingSession,
} from './schema';

const PREFERENCES_KEY = 'app-preferences';
const ACTIVE_PRACTICE_KEY = 'active-practice-session';

export async function getAppPreferences(): Promise<AppPreferences> {
  const db = await openDatabase();
  const tx = db.transaction(STORES.META, 'readonly');
  const record = await reqToPromise<{ key: string; value: Partial<AppPreferences> } | undefined>(
    tx.objectStore(STORES.META).get(PREFERENCES_KEY),
  );
  return {
    ...DEFAULT_APP_PREFERENCES,
    ...(record?.value ?? {}),
  };
}

export async function saveAppPreferences(partial: Partial<AppPreferences>): Promise<AppPreferences> {
  const current = await getAppPreferences();
  const merged: AppPreferences = { ...current, ...partial };
  const db = await openDatabase();
  const tx = db.transaction(STORES.META, 'readwrite');
  tx.objectStore(STORES.META).put({ key: PREFERENCES_KEY, value: merged });
  await txDone(tx);
  return merged;
}

export async function getActivePracticeState(): Promise<ActivePracticeState | null> {
  const db = await openDatabase();
  const tx = db.transaction(STORES.META, 'readonly');
  const record = await reqToPromise<{ key: string; value: ActivePracticeState } | undefined>(
    tx.objectStore(STORES.META).get(ACTIVE_PRACTICE_KEY),
  );
  const value = record?.value;
  if (
    !value ||
    value.version !== 1 ||
    typeof value.moduleId !== 'string' ||
    !value.currentTask ||
    !value.session
  ) {
    return null;
  }
  return value;
}

export async function saveActivePracticeState(state: ActivePracticeState): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORES.META, 'readwrite');
  tx.objectStore(STORES.META).put({ key: ACTIVE_PRACTICE_KEY, value: state });
  await txDone(tx);
}

export async function clearActivePracticeState(): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORES.META, 'readwrite');
  tx.objectStore(STORES.META).delete(ACTIVE_PRACTICE_KEY);
  await txDone(tx);
}

export async function getRawModuleSettings(moduleId: string): Promise<Record<string, unknown> | null> {
  const db = await openDatabase();
  const tx = db.transaction(STORES.MODULE_SETTINGS, 'readonly');
  const rec = await reqToPromise<ModuleSettingRecord | undefined>(
    tx.objectStore(STORES.MODULE_SETTINGS).get(moduleId),
  );
  return rec?.config ?? null;
}

export async function saveModuleSettings(moduleId: string, config: Record<string, unknown>): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORES.MODULE_SETTINGS, 'readwrite');
  const record: ModuleSettingRecord = {
    moduleId,
    config,
    updatedAt: Date.now(),
  };
  tx.objectStore(STORES.MODULE_SETTINGS).put(record);
  await txDone(tx);
}

export async function getCardsByModule(moduleId: string): Promise<LeitnerCard[]> {
  const db = await openDatabase();
  const tx = db.transaction(STORES.CARDS, 'readonly');
  const index = tx.objectStore(STORES.CARDS).index('byModule');
  return reqToPromise<LeitnerCard[]>(index.getAll(moduleId));
}

export async function getAllCards(): Promise<LeitnerCard[]> {
  const db = await openDatabase();
  const tx = db.transaction(STORES.CARDS, 'readonly');
  return reqToPromise<LeitnerCard[]>(tx.objectStore(STORES.CARDS).getAll());
}

export async function getCard(taskKey: string): Promise<LeitnerCard | undefined> {
  const db = await openDatabase();
  const tx = db.transaction(STORES.CARDS, 'readonly');
  return reqToPromise<LeitnerCard | undefined>(tx.objectStore(STORES.CARDS).get(taskKey));
}

export async function saveCard(card: LeitnerCard): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORES.CARDS, 'readwrite');
  tx.objectStore(STORES.CARDS).put(card);
  await txDone(tx);
}

export async function saveSession(session: TrainingSession): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORES.SESSIONS, 'readwrite');
  tx.objectStore(STORES.SESSIONS).put(session);
  await txDone(tx);
}

export async function getAllSessions(): Promise<TrainingSession[]> {
  const db = await openDatabase();
  const tx = db.transaction(STORES.SESSIONS, 'readonly');
  const all = await reqToPromise<TrainingSession[]>(tx.objectStore(STORES.SESSIONS).getAll());
  return all.sort((a, b) => b.startedAt - a.startedAt);
}

export async function saveAttempt(attempt: AttemptRecord): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORES.ATTEMPTS, 'readwrite');
  tx.objectStore(STORES.ATTEMPTS).put(attempt);
  await txDone(tx);
}

export async function getAllAttempts(): Promise<AttemptRecord[]> {
  const db = await openDatabase();
  const tx = db.transaction(STORES.ATTEMPTS, 'readonly');
  return reqToPromise<AttemptRecord[]>(tx.objectStore(STORES.ATTEMPTS).getAll());
}

export async function getLearningProgressByModule(moduleId: string): Promise<LearningUnitProgress[]> {
  const db = await openDatabase();
  const tx = db.transaction(STORES.LEARNING_PROGRESS, 'readonly');
  const index = tx.objectStore(STORES.LEARNING_PROGRESS).index('byModule');
  return reqToPromise<LearningUnitProgress[]>(index.getAll(moduleId));
}

export async function getAllLearningProgress(): Promise<LearningUnitProgress[]> {
  const db = await openDatabase();
  const tx = db.transaction(STORES.LEARNING_PROGRESS, 'readonly');
  return reqToPromise<LearningUnitProgress[]>(tx.objectStore(STORES.LEARNING_PROGRESS).getAll());
}

export async function saveLearningUnitProgress(unit: LearningUnitProgress): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORES.LEARNING_PROGRESS, 'readwrite');
  tx.objectStore(STORES.LEARNING_PROGRESS).put(unit);
  await txDone(tx);
}

/**
 * Deletes a single training session and all attempt records belonging to it.
 * Also clears a matching active/paused round snapshot so no stale resume entry remains.
 */
export async function deleteTrainingSession(sessionId: string): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction([STORES.SESSIONS, STORES.ATTEMPTS, STORES.META], 'readwrite');
  tx.objectStore(STORES.SESSIONS).delete(sessionId);

  const attemptIndex = tx.objectStore(STORES.ATTEMPTS).index('bySession');
  const keys = await reqToPromise<IDBValidKey[]>(attemptIndex.getAllKeys(sessionId));
  for (const key of keys) {
    tx.objectStore(STORES.ATTEMPTS).delete(key);
  }

  const activeRecord = await reqToPromise<{ key: string; value: ActivePracticeState } | undefined>(
    tx.objectStore(STORES.META).get(ACTIVE_PRACTICE_KEY),
  );
  if (activeRecord?.value?.session?.id === sessionId) {
    tx.objectStore(STORES.META).delete(ACTIVE_PRACTICE_KEY);
  }

  await txDone(tx);
}

/**
 * Resets progress (cards, sessions, attempts, learning checkmarks) for a single module
 * while keeping saved module settings intact unless includeSettings is true.
 */
export async function resetModuleData(moduleId: string, includeSettings = false): Promise<void> {
  const db = await openDatabase();
  const stores: string[] = [
    STORES.CARDS,
    STORES.SESSIONS,
    STORES.ATTEMPTS,
    STORES.LEARNING_PROGRESS,
    STORES.META,
  ];
  if (includeSettings) {
    stores.push(STORES.MODULE_SETTINGS);
  }

  const tx = db.transaction(stores, 'readwrite');

  const cardKeys = await reqToPromise<IDBValidKey[]>(
    tx.objectStore(STORES.CARDS).index('byModule').getAllKeys(moduleId),
  );
  for (const key of cardKeys) tx.objectStore(STORES.CARDS).delete(key);

  const sessionKeys = await reqToPromise<IDBValidKey[]>(
    tx.objectStore(STORES.SESSIONS).index('byModule').getAllKeys(moduleId),
  );
  for (const key of sessionKeys) tx.objectStore(STORES.SESSIONS).delete(key);

  const attemptKeys = await reqToPromise<IDBValidKey[]>(
    tx.objectStore(STORES.ATTEMPTS).index('byModule').getAllKeys(moduleId),
  );
  for (const key of attemptKeys) tx.objectStore(STORES.ATTEMPTS).delete(key);

  const learnKeys = await reqToPromise<IDBValidKey[]>(
    tx.objectStore(STORES.LEARNING_PROGRESS).index('byModule').getAllKeys(moduleId),
  );
  for (const key of learnKeys) tx.objectStore(STORES.LEARNING_PROGRESS).delete(key);

  const activeRecord = await reqToPromise<{ key: string; value: ActivePracticeState } | undefined>(
    tx.objectStore(STORES.META).get(ACTIVE_PRACTICE_KEY),
  );
  if (activeRecord?.value?.moduleId === moduleId) {
    tx.objectStore(STORES.META).delete(ACTIVE_PRACTICE_KEY);
  }

  if (includeSettings) {
    tx.objectStore(STORES.MODULE_SETTINGS).delete(moduleId);
  }

  await txDone(tx);
}

/**
 * Clears all practice, learning, and optionally preference/settings data to start fresh.
 */
export async function clearAllData(keepPreferences = true): Promise<void> {
  const db = await openDatabase();
  const storesToClear: string[] = [
    STORES.CARDS,
    STORES.SESSIONS,
    STORES.ATTEMPTS,
    STORES.LEARNING_PROGRESS,
    STORES.MODULE_SETTINGS,
  ];
  const txStores = [...storesToClear, STORES.META];
  const tx = db.transaction(txStores, 'readwrite');
  for (const name of storesToClear) {
    tx.objectStore(name).clear();
  }
  if (keepPreferences) {
    tx.objectStore(STORES.META).delete(ACTIVE_PRACTICE_KEY);
  } else {
    tx.objectStore(STORES.META).clear();
  }
  await txDone(tx);
}
