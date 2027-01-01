import { useCallback, useEffect, useState } from 'react';
import { AnalyticsView } from './components/AnalyticsView';
import { HomeView } from './components/HomeView';
import { LearnEinmaleinsView } from './components/LearnEinmaleinsView';
import { LearnVerliebteZahlenView } from './components/LearnVerliebteZahlenView';
import { OnboardingView } from './components/OnboardingView';
import { PracticeView } from './components/PracticeView';
import { SettingsView } from './components/SettingsView';
import { UpdateBanner } from './components/UpdateBanner';
import { PRACTICE_MODULES } from './modules/registry';
import { useAppUpdate } from './pwa/useAppUpdate';
import {
  clearActivePracticeState,
  getActivePracticeState,
  getAllAttempts,
  getAllCards,
  getAllLearningProgress,
  getAllSessions,
  getAppPreferences,
  getRawModuleSettings,
  saveAppPreferences,
} from './storage/repository';
import {
  ActivePracticeState,
  AppPreferences,
  AttemptRecord,
  DEFAULT_APP_PREFERENCES,
  LearningUnitProgress,
  LeitnerCard,
  TrainingSession,
} from './storage/schema';
import { isResumablePracticeState } from './utils/activePractice';
import { useScrollToTop } from './utils/useScrollToTop';

type TopTab = 'home' | 'analytics' | 'settings';

type ActiveRoute =
  | { type: 'tab'; tab: TopTab }
  | {
      type: 'practice';
      moduleId: string;
      configOverride?: Record<string, unknown> | null;
      autoStart?: boolean;
      resumeActive?: boolean;
    }
  | { type: 'learn'; moduleId: string };

export function App() {
  const [route, setRoute] = useState<ActiveRoute>({ type: 'tab', tab: 'home' });
  const [preferences, setPreferences] = useState<AppPreferences>(DEFAULT_APP_PREFERENCES);
  const [prefsLoaded, setPrefsLoaded] = useState(false);
  const [replayingOnboarding, setReplayingOnboarding] = useState(false);
  const [cards, setCards] = useState<LeitnerCard[]>([]);
  const [sessions, setSessions] = useState<TrainingSession[]>([]);
  const [attempts, setAttempts] = useState<AttemptRecord[]>([]);
  const [learningProgress, setLearningProgress] = useState<LearningUnitProgress[]>([]);
  const [moduleConfigLabels, setModuleConfigLabels] = useState<Record<string, string>>({});
  const [activePractice, setActivePractice] = useState<ActivePracticeState | null>(null);

  const appUpdate = useAppUpdate();

  const refreshData = useCallback(async () => {
    const [prefs, allCards, allSessions, allAttempts, allLearn, savedActive] = await Promise.all([
      getAppPreferences(),
      getAllCards(),
      getAllSessions(),
      getAllAttempts(),
      getAllLearningProgress(),
      getActivePracticeState(),
    ]);

    const labels: Record<string, string> = {};
    await Promise.all(
      PRACTICE_MODULES.map(async (mod) => {
        const raw = await getRawModuleSettings(mod.id);
        const cfg = mod.normalizeConfig(raw);
        labels[mod.id] = mod.describeConfig(cfg);
      }),
    );

    let validActive: ActivePracticeState | null = null;
    if (savedActive) {
      if (isResumablePracticeState(savedActive)) {
        validActive = savedActive;
      } else {
        await clearActivePracticeState();
      }
    }

    setPreferences(prefs);
    setPrefsLoaded(true);
    setCards(allCards);
    setSessions(allSessions);
    setAttempts(allAttempts);
    setLearningProgress(allLearn);
    setModuleConfigLabels(labels);
    setActivePractice(validActive);
  }, []);

  useEffect(() => {
    void refreshData();
  }, [refreshData]);

  const handleDataChanged = useCallback(() => {
    void refreshData();
  }, [refreshData]);

  const handleUpdatePreferences = useCallback((patch: Partial<AppPreferences>) => {
    setPreferences((prev) => ({ ...prev, ...patch }));
    void saveAppPreferences(patch);
  }, []);

  const handleDiscardActivePractice = useCallback(() => {
    setActivePractice(null);
    void clearActivePracticeState().then(() => refreshData());
  }, [refreshData]);

  const isPracticeRoute = route.type === 'practice';
  const showOnboarding = prefsLoaded && (!preferences.onboardingCompleted || replayingOnboarding);
  const showUpdateBanner =
    appUpdate.needRefresh && !appUpdate.bannerDismissed && !isPracticeRoute && !showOnboarding;

  const navigationKey = showOnboarding
    ? 'onboarding'
    : route.type === 'tab'
      ? `tab:${route.tab}`
      : `${route.type}:${route.moduleId}`;

  useScrollToTop(navigationKey);

  if (!prefsLoaded) {
    return <div className="app-shell" />;
  }

  if (showOnboarding) {
    return (
      <div className={`app-shell ${preferences.reducedMotion ? '' : 'motion-enabled'}`}>
        <OnboardingView
          preferences={preferences}
          onSelectCompanion={(companion) => handleUpdatePreferences({ companion })}
          onFinish={() => {
            handleUpdatePreferences({ onboardingCompleted: true });
            setReplayingOnboarding(false);
            setRoute({ type: 'tab', tab: 'home' });
          }}
        />
      </div>
    );
  }

  return (
    <div
      className={`app-shell ${preferences.reducedMotion ? '' : 'motion-enabled'}`}
    >
      <UpdateBanner
        visible={showUpdateBanner}
        onUpdate={() => void appUpdate.applyUpdate()}
        onDismiss={appUpdate.dismissBanner}
      />

      {route.type === 'practice' && (
        <PracticeView
          key={`${route.moduleId}-${route.resumeActive ? 'resume' : JSON.stringify(route.configOverride ?? {})}`}
          moduleId={route.moduleId}
          initialConfigOverride={route.configOverride}
          autoStart={route.autoStart}
          resumeOnMount={route.resumeActive}
          activePractice={activePractice}
          preferences={preferences}
          onToggleSound={() =>
            handleUpdatePreferences({ soundEnabled: !preferences.soundEnabled })
          }
          onDiscardActivePractice={handleDiscardActivePractice}
          onExit={() => setRoute({ type: 'tab', tab: 'home' })}
          onDataChanged={handleDataChanged}
        />
      )}

      {route.type === 'learn' && route.moduleId === 'learn-einmaleins' && (
        <LearnEinmaleinsView
          preferences={preferences}
          onExit={() => setRoute({ type: 'tab', tab: 'home' })}
          onPracticeRow={(row) =>
            setRoute({
              type: 'practice',
              moduleId: 'multiplication',
              configOverride: { range: 100, rangeModel: 'zahlenraum', focusRow: row },
              autoStart: false,
            })
          }
          onDataChanged={handleDataChanged}
        />
      )}

      {route.type === 'learn' && route.moduleId === 'learn-verliebte-zahlen' && (
        <LearnVerliebteZahlenView
          preferences={preferences}
          onExit={() => setRoute({ type: 'tab', tab: 'home' })}
          onDataChanged={handleDataChanged}
        />
      )}

      {route.type === 'tab' && (
        <>
          <header className="top-bar">
            <span className="top-bar__title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <img src="./favicon.svg" alt="" width={28} height={28} aria-hidden="true" />
              Rechenfreund
            </span>
            <button
              type="button"
              className="icon-btn icon-btn--square"
              onClick={() =>
                handleUpdatePreferences({ soundEnabled: !preferences.soundEnabled })
              }
              aria-label={preferences.soundEnabled ? 'Ton ausschalten' : 'Ton einschalten'}
            >
              {preferences.soundEnabled ? '🔊' : '🔇'}
            </button>
          </header>

          {route.tab === 'home' && (
            <HomeView
              companion={preferences.companion}
              cards={cards}
              learningProgress={learningProgress}
              moduleConfigLabels={moduleConfigLabels}
              activePractice={activePractice}
              onOpenPractice={(moduleId) => setRoute({ type: 'practice', moduleId })}
              onResumePractice={() => {
                if (!activePractice) return;
                setRoute({
                  type: 'practice',
                  moduleId: activePractice.moduleId,
                  resumeActive: true,
                });
              }}
              onDiscardActivePractice={handleDiscardActivePractice}
              onOpenLearn={(moduleId) => setRoute({ type: 'learn', moduleId })}
            />
          )}

          {route.tab === 'analytics' && (
            <AnalyticsView
              cards={cards}
              sessions={sessions}
              attempts={attempts}
              learningProgress={learningProgress}
              onPracticePattern={(moduleId, configOverride) =>
                setRoute({ type: 'practice', moduleId, configOverride })
              }
              onDataChanged={handleDataChanged}
            />
          )}

          {route.tab === 'settings' && (
            <SettingsView
              preferences={preferences}
              appUpdate={appUpdate}
              onUpdatePreferences={handleUpdatePreferences}
              onReplayOnboarding={() => setReplayingOnboarding(true)}
              onDataChanged={handleDataChanged}
            />
          )}

          <nav className="bottom-nav" aria-label="Hauptnavigation">
            <button
              type="button"
              className={`bottom-nav__item ${route.tab === 'home' ? 'bottom-nav__item--active' : ''}`}
              aria-current={route.tab === 'home' ? 'page' : undefined}
              onClick={() => setRoute({ type: 'tab', tab: 'home' })}
            >
              <span aria-hidden="true" style={{ fontSize: '1.25rem' }}>🏠</span>
              <span>Themen</span>
            </button>
            <button
              type="button"
              className={`bottom-nav__item ${route.tab === 'analytics' ? 'bottom-nav__item--active' : ''}`}
              aria-current={route.tab === 'analytics' ? 'page' : undefined}
              onClick={() => setRoute({ type: 'tab', tab: 'analytics' })}
            >
              <span aria-hidden="true" style={{ fontSize: '1.25rem' }}>🌱</span>
              <span>Lernblick</span>
            </button>
            <button
              type="button"
              className={`bottom-nav__item ${route.tab === 'settings' ? 'bottom-nav__item--active' : ''}`}
              aria-current={route.tab === 'settings' ? 'page' : undefined}
              onClick={() => setRoute({ type: 'tab', tab: 'settings' })}
            >
              <span aria-hidden="true" style={{ fontSize: '1.25rem' }}>⚙️</span>
              <span>Einstellungen</span>
            </button>
          </nav>
        </>
      )}
    </div>
  );
}
