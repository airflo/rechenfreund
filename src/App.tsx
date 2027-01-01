import { useCallback, useEffect, useRef, useState } from 'react';
import { AnalyticsView } from './components/AnalyticsView';
import { ExitAppDialog } from './components/ExitAppDialog';
import { HomeView } from './components/HomeView';
import { LearnEinmaleinsView } from './components/LearnEinmaleinsView';
import { LearnVerliebteZahlenView } from './components/LearnVerliebteZahlenView';
import { OnboardingView } from './components/OnboardingView';
import { PracticeView } from './components/PracticeView';
import { SettingsView } from './components/SettingsView';
import { UpdateBanner } from './components/UpdateBanner';
import { ZettelkastenInfoView } from './components/ZettelkastenInfoView';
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
import { resolveReducedMotion } from './utils/motionPreference';
import {
  AppRoute,
  buildHistoryUrl,
  getDeepLinkAncestors,
  getRouteDocumentTitle,
  HOME_ROUTE,
  isRouterHistoryState,
  normalizeRouteForHistory,
  parseHashToRoute,
  RouterHistoryState,
  routeToHash,
} from './utils/router';
import { useScrollToTop } from './utils/useScrollToTop';
import { useSystemReducedMotion } from './utils/useSystemReducedMotion';

export function App() {
  const [route, setRoute] = useState<AppRoute>(() => {
    const hashRoute = parseHashToRoute(window.location.hash);
    const existing = window.history.state;
    if (
      isRouterHistoryState(existing) &&
      existing.kind === 'route' &&
      existing.route &&
      routeToHash(existing.route) === routeToHash(hashRoute)
    ) {
      return existing.route;
    }
    return hashRoute;
  });

  const [preferences, setPreferences] = useState<AppPreferences>(DEFAULT_APP_PREFERENCES);
  const [prefsLoaded, setPrefsLoaded] = useState(false);
  const [cards, setCards] = useState<LeitnerCard[]>([]);
  const [sessions, setSessions] = useState<TrainingSession[]>([]);
  const [attempts, setAttempts] = useState<AttemptRecord[]>([]);
  const [learningProgress, setLearningProgress] = useState<LearningUnitProgress[]>([]);
  const [moduleConfigLabels, setModuleConfigLabels] = useState<Record<string, string>>({});
  const [activePractice, setActivePractice] = useState<ActivePracticeState | null>(null);
  const [exitDialogOpen, setExitDialogOpen] = useState(false);
  const [exitCloseBlocked, setExitCloseBlocked] = useState(false);

  const routeRef = useRef<AppRoute>(route);
  routeRef.current = route;

  const pendingCloseBlockedRef = useRef<boolean>(false);
  const historyIndexRef = useRef<number>(0);
  const guardArmedRef = useRef<boolean>(false);
  const allowingExitRef = useRef<boolean>(false);
  const exitFallbackTimerRef = useRef<number | null>(null);
  const entriesByIndexRef = useRef<Map<number, string>>(new Map());

  const appUpdate = useAppUpdate();
  const systemReducedMotion = useSystemReducedMotion();

  const clearExitFallbackTimer = useCallback(() => {
    if (exitFallbackTimerRef.current !== null) {
      window.clearTimeout(exitFallbackTimerRef.current);
      exitFallbackTimerRef.current = null;
    }
  }, []);

  /**
   * Arms the root exit-guard sentinel under user activation so Chromium's
   * history-manipulation intervention never marks the sentinel as skippable.
   * For directly opened deep links, also seeds ancestor entries behind the
   * current view so Back walks upward inside the app before asking to exit.
   */
  const ensureExitGuardArmed = useCallback(() => {
    if (guardArmedRef.current) return;
    guardArmedRef.current = true;

    const current = routeRef.current;
    const currentHash = routeToHash(current);
    const ancestors = getDeepLinkAncestors(current);

    const guardState: RouterHistoryState = {
      __rf: true,
      kind: 'exit-guard',
      index: 0,
      hash: '#/',
    };
    window.history.replaceState(guardState, '', buildHistoryUrl('#/'));
    entriesByIndexRef.current.clear();
    entriesByIndexRef.current.set(0, '#/');

    let idx = 0;
    let prevHash: string | undefined;

    for (const ancestor of ancestors) {
      idx += 1;
      const ancestorHash = routeToHash(ancestor);
      const ancestorState: RouterHistoryState = {
        __rf: true,
        kind: 'route',
        index: idx,
        hash: ancestorHash,
        route: normalizeRouteForHistory(ancestor),
        parentHash: prevHash,
      };
      window.history.pushState(ancestorState, '', buildHistoryUrl(ancestorHash));
      entriesByIndexRef.current.set(idx, ancestorHash);
      prevHash = ancestorHash;
    }

    idx += 1;
    const currentState: RouterHistoryState = {
      __rf: true,
      kind: 'route',
      index: idx,
      hash: currentHash,
      route: normalizeRouteForHistory(current),
      parentHash: prevHash,
    };
    window.history.pushState(currentState, '', buildHistoryUrl(currentHash));
    entriesByIndexRef.current.set(idx, currentHash);
    historyIndexRef.current = idx;
  }, []);

  // Initialize history state on mount and attach popstate + first-gesture guard arming
  useEffect(() => {
    const existing = window.history.state;
    const hashRoute = parseHashToRoute(window.location.hash);
    const canonicalHash = routeToHash(hashRoute);

    if (isRouterHistoryState(existing)) {
      if (existing.kind === 'exit-guard') {
        guardArmedRef.current = true;
        const homeState: RouterHistoryState = {
          __rf: true,
          kind: 'route',
          index: 1,
          hash: '#/',
          route: HOME_ROUTE,
        };
        window.history.pushState(homeState, '', buildHistoryUrl('#/'));
        historyIndexRef.current = 1;
        entriesByIndexRef.current.set(0, '#/');
        entriesByIndexRef.current.set(1, '#/');
        setRoute(HOME_ROUTE);
      } else {
        historyIndexRef.current = existing.index;
        if (existing.index >= 1) {
          guardArmedRef.current = true;
          entriesByIndexRef.current.set(0, '#/');
        }
        entriesByIndexRef.current.set(existing.index, canonicalHash);

        const resolvedRoute =
          existing.route && routeToHash(existing.route) === canonicalHash
            ? existing.route
            : hashRoute;

        if (window.location.hash !== canonicalHash) {
          window.history.replaceState(
            {
              ...existing,
              hash: canonicalHash,
              route: normalizeRouteForHistory(resolvedRoute),
            } satisfies RouterHistoryState,
            '',
            buildHistoryUrl(canonicalHash),
          );
        }
        setRoute(resolvedRoute);
      }
    } else {
      const initialState: RouterHistoryState = {
        __rf: true,
        kind: 'route',
        index: 0,
        hash: canonicalHash,
        route: normalizeRouteForHistory(hashRoute),
      };
      window.history.replaceState(initialState, '', buildHistoryUrl(canonicalHash));
      historyIndexRef.current = 0;
      guardArmedRef.current = false;
      entriesByIndexRef.current.set(0, canonicalHash);
    }

    const armOnFirstGesture = () => {
      ensureExitGuardArmed();
      window.removeEventListener('pointerdown', armOnFirstGesture, true);
      window.removeEventListener('keydown', armOnFirstGesture, true);
    };

    if (!guardArmedRef.current) {
      window.addEventListener('pointerdown', armOnFirstGesture, true);
      window.addEventListener('keydown', armOnFirstGesture, true);
    }

    const handlePopState = (event: PopStateEvent) => {
      clearExitFallbackTimer();
      const state = event.state;

      if (isRouterHistoryState(state) && state.kind === 'exit-guard') {
        // Stay on index 0 without calling pushState inside popstate (which browsers
        // flag as a skippable history manipulation). Staying uses history.forward()
        // back to index 1; confirming exit steps 1 back past the sentinel.
        historyIndexRef.current = 0;
        setRoute(HOME_ROUTE);
        allowingExitRef.current = false;
        setExitCloseBlocked(false);
        setExitDialogOpen(true);
        return;
      }

      allowingExitRef.current = false;
      if (pendingCloseBlockedRef.current) {
        pendingCloseBlockedRef.current = false;
        setExitCloseBlocked(true);
        setExitDialogOpen(true);
      } else {
        setExitDialogOpen(false);
        setExitCloseBlocked(false);
      }

      const nextHashRoute = parseHashToRoute(window.location.hash);
      const nextCanonicalHash = routeToHash(nextHashRoute);

      if (isRouterHistoryState(state) && state.kind === 'route') {
        historyIndexRef.current = state.index;
        if (state.index >= 1) {
          guardArmedRef.current = true;
        }
        entriesByIndexRef.current.set(state.index, nextCanonicalHash);
        const resolved =
          state.route && routeToHash(state.route) === nextCanonicalHash
            ? state.route
            : nextHashRoute;
        setRoute(resolved);
      } else {
        setRoute(nextHashRoute);
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => {
      clearExitFallbackTimer();
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('pointerdown', armOnFirstGesture, true);
      window.removeEventListener('keydown', armOnFirstGesture, true);
    };
  }, [ensureExitGuardArmed, clearExitFallbackTimer]);

  const navigateTo = useCallback(
    (nextRoute: AppRoute, options?: { replace?: boolean }) => {
      ensureExitGuardArmed();
      allowingExitRef.current = false;
      setExitDialogOpen(false);
      setExitCloseBlocked(false);

      const nextHash = routeToHash(nextRoute);
      const currentHash = routeToHash(routeRef.current);

      if (options?.replace) {
        const currentState = window.history.state;
        const parentHash =
          isRouterHistoryState(currentState) && currentState.kind === 'route'
            ? currentState.parentHash
            : undefined;
        const replacedState: RouterHistoryState = {
          __rf: true,
          kind: 'route',
          index: historyIndexRef.current,
          hash: nextHash,
          route: normalizeRouteForHistory(nextRoute),
          parentHash,
        };
        window.history.replaceState(replacedState, '', buildHistoryUrl(nextHash));
        entriesByIndexRef.current.set(historyIndexRef.current, nextHash);
        setRoute(nextRoute);
        return;
      }

      if (nextHash === currentHash) {
        const currentState = window.history.state;
        const parentHash =
          isRouterHistoryState(currentState) && currentState.kind === 'route'
            ? currentState.parentHash
            : undefined;
        const updatedState: RouterHistoryState = {
          __rf: true,
          kind: 'route',
          index: historyIndexRef.current,
          hash: nextHash,
          route: normalizeRouteForHistory(nextRoute),
          parentHash,
        };
        window.history.replaceState(updatedState, '', buildHistoryUrl(nextHash));
        setRoute(nextRoute);
        return;
      }

      const nextIndex = historyIndexRef.current + 1;
      for (const idx of entriesByIndexRef.current.keys()) {
        if (idx >= nextIndex) {
          entriesByIndexRef.current.delete(idx);
        }
      }

      const pushedState: RouterHistoryState = {
        __rf: true,
        kind: 'route',
        index: nextIndex,
        hash: nextHash,
        route: normalizeRouteForHistory(nextRoute),
        parentHash: currentHash,
      };
      window.history.pushState(pushedState, '', buildHistoryUrl(nextHash));
      historyIndexRef.current = nextIndex;
      entriesByIndexRef.current.set(nextIndex, nextHash);
      setRoute(nextRoute);
    },
    [ensureExitGuardArmed],
  );

  /**
   * Navigates back cleanly via browser history when the target matches the
   * immediately preceding entry (or home behind setup -> round), avoiding
   * redundant back-and-forth history stacks.
   */
  const goBackOrNavigate = useCallback(
    (fallbackRoute: AppRoute, options?: { unwindPracticeToHome?: string }) => {
      ensureExitGuardArmed();
      const targetHash = routeToHash(fallbackRoute);
      const currentState = window.history.state;

      if (
        isRouterHistoryState(currentState) &&
        currentState.kind === 'route' &&
        currentState.index > 1
      ) {
        if (currentState.parentHash === targetHash) {
          window.history.back();
          return;
        }

        // e.g. Home (#/) -> Setup (#/ueben/addition) -> Round (#/ueben/addition/runde):
        // pausing to Home cleanly rewinds both round and setup back to Home.
        if (
          options?.unwindPracticeToHome &&
          targetHash === '#/' &&
          currentState.index >= 3 &&
          entriesByIndexRef.current.get(currentState.index - 1) ===
            `#/ueben/${options.unwindPracticeToHome}` &&
          entriesByIndexRef.current.get(currentState.index - 2) === '#/'
        ) {
          window.history.go(-2);
          return;
        }
      }

      navigateTo(fallbackRoute);
    },
    [ensureExitGuardArmed, navigateTo],
  );

  const handleStayInApp = useCallback(() => {
    clearExitFallbackTimer();
    allowingExitRef.current = false;
    setExitDialogOpen(false);
    setExitCloseBlocked(false);

    // Step forward from index 0 (exit-guard) back to index 1 (home) without pushState
    const currentState = window.history.state;
    if (isRouterHistoryState(currentState) && currentState.kind === 'exit-guard') {
      window.history.forward();
    }
  }, [clearExitFallbackTimer]);

  const handleConfirmExitApp = useCallback(() => {
    clearExitFallbackTimer();
    allowingExitRef.current = true;
    setExitDialogOpen(false);
    setExitCloseBlocked(false);

    // Currently at index 0 (exit-guard): try closing standalone PWA and step back past sentinel
    try {
      window.close();
    } catch {
      // Ignore in browsers that disallow scripted close
    }
    window.history.back();

    // If this was a fresh desktop tab with no prior history and window.close() was blocked,
    // step forward cleanly back to Home and explain that the tab can be closed directly.
    exitFallbackTimerRef.current = window.setTimeout(() => {
      exitFallbackTimerRef.current = null;
      if (!allowingExitRef.current) return;
      allowingExitRef.current = false;
      const currentState = window.history.state;
      if (isRouterHistoryState(currentState) && currentState.kind === 'exit-guard') {
        pendingCloseBlockedRef.current = true;
        window.history.forward();
      }
      setExitCloseBlocked(true);
      setExitDialogOpen(true);
    }, 280);
  }, [clearExitFallbackTimer]);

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

  const handleActivePracticeSnapshot = useCallback((snapshot: ActivePracticeState) => {
    setActivePractice(snapshot);
  }, []);

  const handleUpdatePreferences = useCallback((patch: Partial<AppPreferences>) => {
    setPreferences((prev) => ({ ...prev, ...patch }));
    void saveAppPreferences(patch);
  }, []);

  const handleDiscardActivePractice = useCallback(() => {
    setActivePractice(null);
    void clearActivePracticeState().then(() => refreshData());
  }, [refreshData]);

  const isPracticeRoute = route.type === 'practice';
  const showOnboarding =
    prefsLoaded && (!preferences.onboardingCompleted || route.type === 'onboarding');
  const showUpdateBanner =
    appUpdate.needRefresh && !appUpdate.bannerDismissed && !isPracticeRoute && !showOnboarding;

  const navigationKey = showOnboarding
    ? 'onboarding'
    : route.type === 'tab'
      ? `tab:${route.tab}`
      : route.type === 'practice'
        ? `practice:${route.moduleId}:${route.stage}`
        : route.type === 'learn'
          ? route.moduleId === 'learn-einmaleins'
            ? `learn:einmaleins:${route.row ?? 'all'}`
            : `learn:${route.moduleId}`
          : route.type === 'info'
            ? `info:${route.page}`
            : 'onboarding';

  useScrollToTop(navigationKey);

  useEffect(() => {
    document.title = showOnboarding
      ? 'Willkommen · Rechenfreund'
      : getRouteDocumentTitle(route);
  }, [route, showOnboarding]);

  const effectiveReducedMotion = resolveReducedMotion(preferences, systemReducedMotion);
  const effectivePreferences: AppPreferences = {
    ...preferences,
    reducedMotion: effectiveReducedMotion,
  };
  const motionShellClass = effectiveReducedMotion ? 'motion-reduced' : 'motion-enabled';
  const motionAttr = effectiveReducedMotion ? 'reduced' : 'full';

  if (!prefsLoaded) {
    return <div className={`app-shell ${motionShellClass}`} data-motion={motionAttr} />;
  }

  if (showOnboarding) {
    return (
      <div className={`app-shell ${motionShellClass}`} data-motion={motionAttr}>
        <OnboardingView
          preferences={effectivePreferences}
          onSelectCompanion={(companion) => handleUpdatePreferences({ companion })}
          onFinish={() => {
            handleUpdatePreferences({ onboardingCompleted: true });
            if (route.type === 'onboarding') {
              navigateTo(HOME_ROUTE, { replace: true });
            }
          }}
        />
      </div>
    );
  }

  return (
    <div className={`app-shell ${motionShellClass}`} data-motion={motionAttr}>
      <UpdateBanner
        visible={showUpdateBanner}
        onUpdate={() => void appUpdate.applyUpdate()}
        onDismiss={appUpdate.dismissBanner}
      />

      {route.type === 'practice' && (
        <PracticeView
          key={route.moduleId}
          moduleId={route.moduleId}
          routeStage={route.stage}
          initialConfigOverride={route.configOverride}
          autoStart={route.autoStart}
          resumeOnMount={route.resumeActive}
          activePractice={activePractice}
          preferences={effectivePreferences}
          onToggleSound={() =>
            handleUpdatePreferences({ soundEnabled: !preferences.soundEnabled })
          }
          onEnterRound={() =>
            navigateTo({
              type: 'practice',
              moduleId: route.moduleId,
              stage: 'playing',
              configOverride: route.configOverride ?? null,
              resumeActive: true,
            })
          }
          onLeaveRoundToSetup={() =>
            goBackOrNavigate({
              type: 'practice',
              moduleId: route.moduleId,
              stage: 'setup',
              configOverride: route.configOverride ?? null,
            })
          }
          onReplaceWithSetup={() =>
            navigateTo(
              {
                type: 'practice',
                moduleId: route.moduleId,
                stage: 'setup',
                configOverride: route.configOverride ?? null,
              },
              { replace: true },
            )
          }
          onActivePracticeSnapshot={handleActivePracticeSnapshot}
          onDiscardActivePractice={handleDiscardActivePractice}
          onExit={() =>
            goBackOrNavigate(HOME_ROUTE, {
              unwindPracticeToHome: route.stage === 'playing' ? route.moduleId : undefined,
            })
          }
          onDataChanged={handleDataChanged}
        />
      )}

      {route.type === 'learn' && route.moduleId === 'learn-einmaleins' && (
        <LearnEinmaleinsView
          preferences={effectivePreferences}
          selectedRowNumber={route.row ?? null}
          onSelectRow={(row) => {
            if (row === null) {
              goBackOrNavigate({ type: 'learn', moduleId: 'learn-einmaleins', row: null });
            } else {
              navigateTo({ type: 'learn', moduleId: 'learn-einmaleins', row });
            }
          }}
          onExit={() => goBackOrNavigate(HOME_ROUTE)}
          onPracticeRow={(row) =>
            navigateTo({
              type: 'practice',
              moduleId: 'multiplication',
              stage: 'setup',
              configOverride: { range: 100, rangeModel: 'zahlenraum', focusRow: row },
              autoStart: false,
            })
          }
          onDataChanged={handleDataChanged}
        />
      )}

      {route.type === 'learn' && route.moduleId === 'learn-verliebte-zahlen' && (
        <LearnVerliebteZahlenView
          preferences={effectivePreferences}
          onExit={() => goBackOrNavigate(HOME_ROUTE)}
          onDataChanged={handleDataChanged}
        />
      )}

      {route.type === 'info' && route.page === 'zettelkasten' && (
        <ZettelkastenInfoView
          companion={preferences.companion}
          onBack={() => goBackOrNavigate({ type: 'tab', tab: 'analytics' })}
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
              onOpenPractice={(moduleId) =>
                navigateTo({ type: 'practice', moduleId, stage: 'setup' })
              }
              onResumePractice={() => {
                if (!activePractice) return;
                navigateTo({
                  type: 'practice',
                  moduleId: activePractice.moduleId,
                  stage: 'playing',
                  resumeActive: true,
                });
              }}
              onDiscardActivePractice={handleDiscardActivePractice}
              onOpenLearn={(moduleId) => {
                if (moduleId === 'learn-einmaleins') {
                  navigateTo({ type: 'learn', moduleId: 'learn-einmaleins', row: null });
                } else {
                  navigateTo({ type: 'learn', moduleId: 'learn-verliebte-zahlen' });
                }
              }}
            />
          )}

          {route.tab === 'analytics' && (
            <AnalyticsView
              cards={cards}
              sessions={sessions}
              attempts={attempts}
              learningProgress={learningProgress}
              onPracticePattern={(moduleId, configOverride) =>
                navigateTo({ type: 'practice', moduleId, stage: 'setup', configOverride })
              }
              onOpenZettelkastenInfo={() => navigateTo({ type: 'info', page: 'zettelkasten' })}
              onDataChanged={handleDataChanged}
            />
          )}

          {route.tab === 'settings' && (
            <SettingsView
              preferences={preferences}
              systemReducedMotion={systemReducedMotion}
              appUpdate={appUpdate}
              onUpdatePreferences={handleUpdatePreferences}
              onReplayOnboarding={() => navigateTo({ type: 'onboarding' })}
              onDataChanged={handleDataChanged}
            />
          )}

          <nav className="bottom-nav" aria-label="Hauptnavigation">
            <button
              type="button"
              className={`bottom-nav__item ${route.tab === 'home' ? 'bottom-nav__item--active' : ''}`}
              aria-current={route.tab === 'home' ? 'page' : undefined}
              onClick={() => goBackOrNavigate(HOME_ROUTE)}
            >
              <span aria-hidden="true" style={{ fontSize: '1.25rem' }}>🏠</span>
              <span>Themen</span>
            </button>
            <button
              type="button"
              className={`bottom-nav__item ${route.tab === 'analytics' ? 'bottom-nav__item--active' : ''}`}
              aria-current={route.tab === 'analytics' ? 'page' : undefined}
              onClick={() => navigateTo({ type: 'tab', tab: 'analytics' })}
            >
              <span aria-hidden="true" style={{ fontSize: '1.25rem' }}>🌱</span>
              <span>Lernblick</span>
            </button>
            <button
              type="button"
              className={`bottom-nav__item ${route.tab === 'settings' ? 'bottom-nav__item--active' : ''}`}
              aria-current={route.tab === 'settings' ? 'page' : undefined}
              onClick={() => navigateTo({ type: 'tab', tab: 'settings' })}
            >
              <span aria-hidden="true" style={{ fontSize: '1.25rem' }}>⚙️</span>
              <span>Einstellungen</span>
            </button>
          </nav>
        </>
      )}

      <ExitAppDialog
        open={exitDialogOpen}
        companion={preferences.companion}
        closeBlocked={exitCloseBlocked}
        onStay={handleStayInApp}
        onConfirmExit={handleConfirmExitApp}
      />
    </div>
  );
}
