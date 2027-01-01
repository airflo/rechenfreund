/**
 * Gentle offline Web Audio API sound synthesizer.
 * Uses warm sine/triangle marimba-like tones — never harsh buzzers.
 */

let audioCtx: AudioContext | null = null;

function getContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume().catch(() => undefined);
  }
  return audioCtx;
}

function playTone(
  ctx: AudioContext,
  freq: number,
  startOffset: number,
  duration: number,
  gainPeak: number,
  type: OscillatorType = 'triangle',
): void {
  const now = ctx.currentTime + startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

/** Cheerful soft marimba arpeggio on correct answer */
export function playCorrectSound(enabled: boolean): void {
  if (!enabled) return;
  const ctx = getContext();
  if (!ctx) return;
  playTone(ctx, 523.25, 0, 0.22, 0.14, 'triangle'); // C5
  playTone(ctx, 659.25, 0.08, 0.24, 0.14, 'triangle'); // E5
  playTone(ctx, 783.99, 0.16, 0.34, 0.16, 'sine'); // G5
}

/** Soft, non-punishing warm wood tap when encouraging another try */
export function playGentleTryAgainSound(enabled: boolean): void {
  if (!enabled) return;
  const ctx = getContext();
  if (!ctx) return;
  playTone(ctx, 349.23, 0, 0.16, 0.08, 'sine'); // F4
  playTone(ctx, 329.63, 0.1, 0.22, 0.06, 'sine'); // E4
}

/** Joyful celebration chime at the end of a round or checking off a learning row */
export function playCelebrationSound(enabled: boolean): void {
  if (!enabled) return;
  const ctx = getContext();
  if (!ctx) return;
  const notes = [523.25, 659.25, 783.99, 1046.5]; // C5 E5 G5 C6
  notes.forEach((freq, i) => {
    playTone(ctx, freq, i * 0.09, 0.38, 0.15, 'triangle');
  });
}
