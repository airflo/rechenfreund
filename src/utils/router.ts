import { getModuleTitle, getPracticeModule } from '../modules/registry';

export type TopTab = 'home' | 'analytics' | 'settings';

export type AppRoute =
  | { type: 'tab'; tab: TopTab }
  | {
      type: 'practice';
      moduleId: string;
      stage: 'setup' | 'playing';
      configOverride?: Record<string, unknown> | null;
      autoStart?: boolean;
      resumeActive?: boolean;
    }
  | { type: 'learn'; moduleId: 'learn-einmaleins'; row?: number | null }
  | { type: 'learn'; moduleId: 'learn-verliebte-zahlen' }
  | { type: 'info'; page: 'zettelkasten' }
  | { type: 'onboarding' };

export const HOME_ROUTE: AppRoute = { type: 'tab', tab: 'home' };

export interface RouterHistoryState {
  __rf: true;
  kind: 'exit-guard' | 'route';
  index: number;
  hash: string;
  route?: AppRoute;
  parentHash?: string;
}

export function isRouterHistoryState(raw: unknown): raw is RouterHistoryState {
  if (!raw || typeof raw !== 'object') return false;
  const candidate = raw as Partial<RouterHistoryState>;
  return (
    candidate.__rf === true &&
    (candidate.kind === 'exit-guard' || candidate.kind === 'route') &&
    typeof candidate.index === 'number' &&
    typeof candidate.hash === 'string'
  );
}

/**
 * Serializes an AppRoute to a canonical hash URL that works reliably on static
 * hosts (e.g. GitHub Pages subpaths) and in installed PWA standalone mode.
 */
export function routeToHash(route: AppRoute): string {
  switch (route.type) {
    case 'tab':
      if (route.tab === 'analytics') return '#/lernblick';
      if (route.tab === 'settings') return '#/einstellungen';
      return '#/';
    case 'practice':
      return route.stage === 'playing'
        ? `#/ueben/${route.moduleId}/runde`
        : `#/ueben/${route.moduleId}`;
    case 'learn':
      if (route.moduleId === 'learn-einmaleins') {
        if (typeof route.row === 'number' && route.row >= 1 && route.row <= 10) {
          return `#/lernen/einmaleins/${route.row}`;
        }
        return '#/lernen/einmaleins';
      }
      return '#/lernen/verliebte-zahlen';
    case 'info':
      return '#/lernblick/zettelkasten';
    case 'onboarding':
      return '#/willkommen';
  }
}

/**
 * Parses a URL hash (e.g. "#/ueben/addition/runde") into a validated AppRoute.
 * Supports both canonical German slugs and English aliases; unknown hashes
 * safely fall back to the home screen.
 */
export function parseHashToRoute(rawHash: string): AppRoute {
  const cleaned = rawHash
    .replace(/^#/, '')
    .split('?')[0]
    .replace(/^\/+|\/+$/g, '')
    .trim();

  if (!cleaned) return HOME_ROUTE;

  const segments = cleaned.split('/').map((s) => decodeURIComponent(s).toLowerCase());
  const [first, second, third] = segments;

  if (first === 'home' || first === 'themen') {
    return HOME_ROUTE;
  }
  if (first === 'lernblick' || first === 'analytics') {
    if (second === 'zettelkasten' || second === 'info') {
      return { type: 'info', page: 'zettelkasten' };
    }
    return { type: 'tab', tab: 'analytics' };
  }
  if (first === 'zettelkasten') {
    return { type: 'info', page: 'zettelkasten' };
  }
  if (first === 'einstellungen' || first === 'settings') {
    return { type: 'tab', tab: 'settings' };
  }
  if (first === 'willkommen' || first === 'onboarding') {
    return { type: 'onboarding' };
  }

  if ((first === 'ueben' || first === 'practice') && second) {
    const mod = getPracticeModule(second);
    if (!mod) return HOME_ROUTE;
    if (third === 'runde' || third === 'play') {
      return {
        type: 'practice',
        moduleId: mod.id,
        stage: 'playing',
        resumeActive: true,
      };
    }
    return {
      type: 'practice',
      moduleId: mod.id,
      stage: 'setup',
    };
  }

  if ((first === 'lernen' || first === 'learn') && second) {
    if (second === 'einmaleins' || second === 'learn-einmaleins') {
      const parsedRow = third ? Number(third) : NaN;
      const validRow =
        Number.isInteger(parsedRow) && parsedRow >= 1 && parsedRow <= 10 ? parsedRow : null;
      return {
        type: 'learn',
        moduleId: 'learn-einmaleins',
        row: validRow,
      };
    }
    if (second === 'verliebte-zahlen' || second === 'learn-verliebte-zahlen') {
      return {
        type: 'learn',
        moduleId: 'learn-verliebte-zahlen',
      };
    }
  }

  return HOME_ROUTE;
}

/**
 * Returns the parent route chain that should sit behind a directly opened deep link
 * so pressing Back navigates internally instead of leaving the app immediately.
 */
export function getDeepLinkAncestors(route: AppRoute): AppRoute[] {
  switch (route.type) {
    case 'tab':
      return route.tab === 'home' ? [] : [HOME_ROUTE];
    case 'practice':
      return route.stage === 'playing'
        ? [HOME_ROUTE, { type: 'practice', moduleId: route.moduleId, stage: 'setup' }]
        : [HOME_ROUTE];
    case 'learn':
      if (route.moduleId === 'learn-einmaleins' && typeof route.row === 'number') {
        return [HOME_ROUTE, { type: 'learn', moduleId: 'learn-einmaleins', row: null }];
      }
      return [HOME_ROUTE];
    case 'info':
      return [HOME_ROUTE, { type: 'tab', tab: 'analytics' }];
    case 'onboarding':
      return [HOME_ROUTE];
  }
}

export function getRouteDocumentTitle(route: AppRoute): string {
  switch (route.type) {
    case 'tab':
      if (route.tab === 'analytics') return 'Lernblick · Rechenfreund';
      if (route.tab === 'settings') return 'Einstellungen · Rechenfreund';
      return 'Rechenfreund – Stressfrei Mathe üben';
    case 'practice': {
      const title = getModuleTitle(route.moduleId);
      return route.stage === 'playing'
        ? `${title} (Runde) · Rechenfreund`
        : `${title} · Rechenfreund`;
    }
    case 'learn':
      if (route.moduleId === 'learn-einmaleins') {
        return typeof route.row === 'number'
          ? `${route.row}er-Reihe · Rechenfreund`
          : 'Einmaleins lernen · Rechenfreund';
      }
      return 'Verliebte Zahlen · Rechenfreund';
    case 'info':
      return 'Zettelkasten erklärt · Rechenfreund';
    case 'onboarding':
      return 'Willkommen · Rechenfreund';
  }
}

export function isSameRouteLocation(a: AppRoute, b: AppRoute): boolean {
  return routeToHash(a) === routeToHash(b);
}

/**
 * Normalizes a route before saving it into history.state so re-visiting a
 * playing entry via Back/Forward resumes the persisted round instead of
 * triggering a brand-new auto-start.
 */
export function normalizeRouteForHistory(route: AppRoute): AppRoute {
  if (route.type === 'practice') {
    if (route.stage === 'playing') {
      return {
        type: 'practice',
        moduleId: route.moduleId,
        stage: 'playing',
        configOverride: route.configOverride ?? null,
        resumeActive: true,
      };
    }
    return {
      type: 'practice',
      moduleId: route.moduleId,
      stage: 'setup',
      configOverride: route.configOverride ?? null,
    };
  }
  return route;
}

export function buildHistoryUrl(
  hash: string,
  loc: { pathname: string; search: string } = window.location,
): string {
  return `${loc.pathname}${loc.search}${hash}`;
}
