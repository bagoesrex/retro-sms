// Web Audio API procedural sound synthesis for retro Nokia-style phone

let audioCtx: AudioContext | null = null;
let melodyTimer: ReturnType<typeof setTimeout> | null = null;
let melodyPlaying = false;

const KEY_FREQS: Record<string, number> = {
  '1': 697,
  '2': 770,
  '3': 852,
  '4': 740,
  '5': 810,
  '6': 890,
  '7': 780,
  '8': 860,
  '9': 941,
  '*': 660,
  '0': 720,
  '#': 980,
  ok: 1046,
  c: 523,
  nav: 880,
};

const MELODY_SEQUENCE: ReadonlyArray<readonly [number, number]> = [
  [659, 0.22],
  [784, 0.22],
  [880, 0.36],
  [784, 0.22],
  [659, 0.22],
  [587, 0.22],
  [523, 0.42],
  [0, 0.14],
  [587, 0.22],
  [659, 0.22],
  [784, 0.36],
  [659, 0.22],
  [587, 0.22],
  [523, 0.48],
  [0, 0.2],
];

function ensureAudio(soundEnabled: boolean): AudioContext | null {
  if (!soundEnabled || typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioContextClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (AudioContextClass) {
      audioCtx = new AudioContextClass();
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function warmupAudio(): void {
  ensureAudio(true);
}

function playTone(
  soundEnabled: boolean,
  freq: number,
  duration: number,
  type: OscillatorType = 'square',
  volume = 0.045,
  delay = 0
): void {
  const ctx = ensureAudio(soundEnabled);
  if (!ctx) return;

  const start = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(0.0008, start + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(start);
  osc.stop(start + duration + 0.01);
}

export function playKeyBeep(soundEnabled: boolean, key: string): void {
  playTone(soundEnabled, KEY_FREQS[key] ?? 840, 0.065, 'square', 0.038);
}

export function playSmsAlert(soundEnabled: boolean): void {
  playTone(soundEnabled, 1568, 0.07, 'square', 0.04, 0.0);
  playTone(soundEnabled, 1568, 0.07, 'square', 0.04, 0.11);
  playTone(soundEnabled, 1568, 0.07, 'square', 0.04, 0.34);
  playTone(soundEnabled, 1568, 0.07, 'square', 0.04, 0.45);
}

export function playUnlockChime(soundEnabled: boolean): void {
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((freq, idx) => {
    playTone(soundEnabled, freq, 0.11, 'square', 0.045, idx * 0.085);
  });
}

export function playErrorBuzz(soundEnabled: boolean): void {
  playTone(soundEnabled, 220, 0.12, 'sawtooth', 0.05, 0);
  playTone(soundEnabled, 185, 0.16, 'sawtooth', 0.05, 0.13);
}

export function isMelodyPlaying(): boolean {
  return melodyPlaying;
}

export function stopMelody(): void {
  if (melodyTimer !== null) {
    clearTimeout(melodyTimer);
    melodyTimer = null;
  }
  melodyPlaying = false;
}

export function startMelody(soundEnabled: boolean, onStop?: () => void): boolean {
  stopMelody();
  if (!soundEnabled || typeof window === 'undefined') {
    onStop?.();
    return false;
  }

  melodyPlaying = true;
  let idx = 0;

  const step = () => {
    if (!melodyPlaying) return;
    const [freq, dur] = MELODY_SEQUENCE[idx];
    if (freq > 0) {
      playTone(true, freq, dur * 0.85, 'square', 0.036);
    }
    idx = (idx + 1) % MELODY_SEQUENCE.length;
    melodyTimer = setTimeout(step, dur * 1000);
  };

  step();
  return true;
}
