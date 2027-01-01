import { describe, expect, it } from 'vitest';
import {
  describeMotionPreference,
  getNormalizedMotionPreference,
  MOTION_PREFERENCE_OPTIONS,
  resolveReducedMotion,
} from '../motionPreference';

describe('motion preference resolution', () => {
  it('migrates legacy boolean preferences cleanly', () => {
    expect(getNormalizedMotionPreference({ reducedMotion: false })).toBe('system');
    expect(getNormalizedMotionPreference({ reducedMotion: true })).toBe('reduced');
    expect(
      getNormalizedMotionPreference({ reducedMotion: false, motionPreference: 'full' }),
    ).toBe('full');
    expect(
      getNormalizedMotionPreference({ reducedMotion: true, motionPreference: 'system' }),
    ).toBe('system');
  });

  it('respects system prefers-reduced-motion by default and lets manual choices override it in both directions', () => {
    // Default ("system") tracks OS setting
    expect(resolveReducedMotion({ reducedMotion: false, motionPreference: 'system' }, false)).toBe(
      false,
    );
    expect(resolveReducedMotion({ reducedMotion: false, motionPreference: 'system' }, true)).toBe(
      true,
    );

    // Manual "full" overrides OS prefers-reduced-motion: reduce
    expect(resolveReducedMotion({ reducedMotion: false, motionPreference: 'full' }, true)).toBe(
      false,
    );
    expect(resolveReducedMotion({ reducedMotion: false, motionPreference: 'full' }, false)).toBe(
      false,
    );

    // Manual "reduced" overrides OS no-preference
    expect(resolveReducedMotion({ reducedMotion: true, motionPreference: 'reduced' }, false)).toBe(
      true,
    );
    expect(resolveReducedMotion({ reducedMotion: true, motionPreference: 'reduced' }, true)).toBe(
      true,
    );
  });

  it('produces clear German descriptions for all options and live system states', () => {
    expect(MOTION_PREFERENCE_OPTIONS).toHaveLength(3);
    expect(describeMotionPreference('system', true)).toContain('Bewegung reduziert');
    expect(describeMotionPreference('system', false)).toContain('Animationen an');
    expect(describeMotionPreference('full', true)).toContain('überschreibt die Systemeinstellung');
    expect(describeMotionPreference('reduced', false)).toContain('immer ausgeschaltet');
  });
});
