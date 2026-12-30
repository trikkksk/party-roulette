let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioContextCtor =
      window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextCtor) return null;
    audioCtx = new AudioContextCtor();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(freq: number, duration: number, type: OscillatorType = 'sine', gain = 0.08, delay = 0) {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const vol = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  vol.gain.setValueAtTime(0.0001, now);
  vol.gain.exponentialRampToValueAtTime(gain, now + 0.015);
  vol.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(vol);
  vol.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export const soundFX = {
  flip(enabled: boolean) {
    if (!enabled) return;
    playTone(320, 0.09, 'triangle', 0.06, 0);
    playTone(540, 0.12, 'sine', 0.05, 0.045);
  },
  tick(enabled: boolean) {
    if (!enabled) return;
    playTone(880, 0.035, 'square', 0.03, 0);
  },
  countdown(enabled: boolean, final = false) {
    if (!enabled) return;
    playTone(final ? 880 : 480, final ? 0.25 : 0.08, final ? 'triangle' : 'sine', final ? 0.1 : 0.06);
  },
  voteReveal(enabled: boolean) {
    if (!enabled) return;
    playTone(392, 0.16, 'triangle', 0.07, 0);
    playTone(494, 0.16, 'triangle', 0.07, 0.09);
    playTone(587, 0.24, 'triangle', 0.08, 0.18);
  },
  victory(enabled: boolean) {
    if (!enabled) return;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      playTone(freq, 0.22, 'triangle', 0.075, i * 0.08);
    });
  },
  pop(enabled: boolean) {
    if (!enabled) return;
    playTone(620, 0.06, 'sine', 0.05);
  },
  wheelStop(enabled: boolean) {
    if (!enabled) return;
    playTone(440, 0.12, 'triangle', 0.08, 0);
    playTone(660, 0.22, 'triangle', 0.08, 0.08);
    playTone(880, 0.3, 'sine', 0.09, 0.18);
  },
};

export function triggerHaptic(enabled: boolean, pattern: number | number[] = 18) {
  if (!enabled) return;
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(pattern);
    } catch {
      // ignore unsupported devices
    }
  }
}
