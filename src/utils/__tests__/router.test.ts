import { describe, expect, it } from 'vitest';
import {
  AppRoute,
  buildHistoryUrl,
  getDeepLinkAncestors,
  getRouteDocumentTitle,
  HOME_ROUTE,
  isRouterHistoryState,
  normalizeRouteForHistory,
  parseHashToRoute,
  routeToHash,
} from '../router';

describe('hash router serialization and parsing', () => {
  it('round-trips every primary view and sub-view cleanly', () => {
    const routes: AppRoute[] = [
      HOME_ROUTE,
      { type: 'tab', tab: 'analytics' },
      { type: 'tab', tab: 'settings' },
      { type: 'practice', moduleId: 'addition', stage: 'setup' },
      { type: 'practice', moduleId: 'subtraction', stage: 'playing', resumeActive: true },
      { type: 'practice', moduleId: 'multiplication', stage: 'setup' },
      { type: 'practice', moduleId: 'division', stage: 'playing', resumeActive: true },
      { type: 'learn', moduleId: 'learn-einmaleins', row: null },
      { type: 'learn', moduleId: 'learn-einmaleins', row: 1 },
      { type: 'learn', moduleId: 'learn-einmaleins', row: 7 },
      { type: 'learn', moduleId: 'learn-verliebte-zahlen' },
      { type: 'info', page: 'zettelkasten' },
      { type: 'onboarding' },
    ];

    for (const route of routes) {
      const hash = routeToHash(route);
      expect(hash.startsWith('#/')).toBe(true);
      expect(parseHashToRoute(hash)).toEqual(route);
    }
  });

  it('parses canonical slugs, aliases, and gracefully falls back on unknown hashes', () => {
    expect(parseHashToRoute('')).toEqual(HOME_ROUTE);
    expect(parseHashToRoute('#')).toEqual(HOME_ROUTE);
    expect(parseHashToRoute('#/')).toEqual(HOME_ROUTE);
    expect(parseHashToRoute('#/analytics')).toEqual({ type: 'tab', tab: 'analytics' });
    expect(parseHashToRoute('#/analytics/zettelkasten')).toEqual({
      type: 'info',
      page: 'zettelkasten',
    });
    expect(parseHashToRoute('#/zettelkasten')).toEqual({
      type: 'info',
      page: 'zettelkasten',
    });
    expect(parseHashToRoute('#/settings')).toEqual({ type: 'tab', tab: 'settings' });
    expect(parseHashToRoute('#/practice/addition/play')).toEqual({
      type: 'practice',
      moduleId: 'addition',
      stage: 'playing',
      resumeActive: true,
    });
    expect(parseHashToRoute('#/learn/learn-einmaleins/4')).toEqual({
      type: 'learn',
      moduleId: 'learn-einmaleins',
      row: 4,
    });
    expect(parseHashToRoute('#/lernen/einmaleins/99')).toEqual({
      type: 'learn',
      moduleId: 'learn-einmaleins',
      row: null,
    });
    expect(parseHashToRoute('#/ueben/nonexistent')).toEqual(HOME_ROUTE);
    expect(parseHashToRoute('#/irgendwas/komisches')).toEqual(HOME_ROUTE);
  });

  it('computes deep-link ancestor chains so Back stays inside the app', () => {
    expect(getDeepLinkAncestors(HOME_ROUTE)).toEqual([]);
    expect(getDeepLinkAncestors({ type: 'tab', tab: 'analytics' })).toEqual([HOME_ROUTE]);
    expect(getDeepLinkAncestors({ type: 'info', page: 'zettelkasten' })).toEqual([
      HOME_ROUTE,
      { type: 'tab', tab: 'analytics' },
    ]);
    expect(
      getDeepLinkAncestors({ type: 'practice', moduleId: 'addition', stage: 'setup' }),
    ).toEqual([HOME_ROUTE]);
    expect(
      getDeepLinkAncestors({ type: 'practice', moduleId: 'addition', stage: 'playing' }),
    ).toEqual([HOME_ROUTE, { type: 'practice', moduleId: 'addition', stage: 'setup' }]);
    expect(
      getDeepLinkAncestors({ type: 'learn', moduleId: 'learn-einmaleins', row: 8 }),
    ).toEqual([HOME_ROUTE, { type: 'learn', moduleId: 'learn-einmaleins', row: null }]);
  });

  it('normalizes playing routes for history so forward/back resumes rather than auto-starting fresh', () => {
    const normalized = normalizeRouteForHistory({
      type: 'practice',
      moduleId: 'addition',
      stage: 'playing',
      autoStart: true,
      configOverride: { range: 20 },
    });
    expect(normalized).toEqual({
      type: 'practice',
      moduleId: 'addition',
      stage: 'playing',
      configOverride: { range: 20 },
      resumeActive: true,
    });
  });

  it('preserves GitHub Pages subpaths and query parameters in buildHistoryUrl', () => {
    expect(
      buildHistoryUrl('#/lernblick', { pathname: '/rechenfreund/', search: '?source=pwa' }),
    ).toBe('/rechenfreund/?source=pwa#/lernblick');
  });

  it('produces readable document titles and validates history state guards', () => {
    expect(getRouteDocumentTitle(HOME_ROUTE)).toBe('Rechenfreund – Stressfrei Mathe üben');
    expect(getRouteDocumentTitle({ type: 'tab', tab: 'analytics' })).toBe(
      'Lernblick · Rechenfreund',
    );
    expect(getRouteDocumentTitle({ type: 'info', page: 'zettelkasten' })).toBe(
      'Zettelkasten erklärt · Rechenfreund',
    );
    expect(
      getRouteDocumentTitle({ type: 'practice', moduleId: 'addition', stage: 'playing' }),
    ).toBe('Plusrechnen (Runde) · Rechenfreund');
    expect(
      getRouteDocumentTitle({ type: 'learn', moduleId: 'learn-einmaleins', row: 6 }),
    ).toBe('6er-Reihe · Rechenfreund');

    expect(isRouterHistoryState({ __rf: true, kind: 'exit-guard', index: 0, hash: '#/' })).toBe(
      true,
    );
    expect(isRouterHistoryState({ __rf: false })).toBe(false);
    expect(isRouterHistoryState(null)).toBe(false);
  });
});
