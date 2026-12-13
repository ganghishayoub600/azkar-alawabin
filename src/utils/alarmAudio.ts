/**
 * نغمات تنبيه وتفاعل لطيفة عبر Web Audio API للاستخدام الفوري داخل واجهة أندرويد.
 */

let sharedAudioCtx: AudioContext | null = null;
let visibilitySuspendBound = false;

function bindVisibilitySuspend(): void {
  if (visibilitySuspendBound || typeof document === 'undefined') return;
  visibilitySuspendBound = true;
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden' && sharedAudioCtx && sharedAudioCtx.state === 'running') {
      sharedAudioCtx.suspend().catch(() => {});
    }
  });
}

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined' || typeof window.AudioContext === 'undefined') {
    return null;
  }
  bindVisibilitySuspend();
  if (sharedAudioCtx && sharedAudioCtx.state === 'closed') {
    sharedAudioCtx = null;
  }
  if (!sharedAudioCtx) {
    sharedAudioCtx = new window.AudioContext();
  }
  return sharedAudioCtx;
}

function runWithAudioContext(fn: (ctx: AudioContext) => void): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  if (ctx.state === 'running') {
    fn(ctx);
    return;
  }
  if (ctx.state === 'suspended') {
    ctx.resume()
      .then(() => {
        if (ctx.state === 'running') {
          fn(ctx);
        }
      })
      .catch(() => {});
  }
}

/**
 * يصدر نغمة جرس روحانية هادئة ومنسجمة (سلم خماسي دافئ) لمعاينة صوت التنبيه داخل الواجهة.
 */
export function playSereneChime(): void {
  runWithAudioContext((ctx) => {
    try {
      const now = ctx.currentTime;
      // Gentle warm harmonic notes (D4 -> F#4 -> A4 -> D5)
      const notes = [293.66, 369.99, 440.0, 587.33];

      notes.forEach((freq, idx) => {
        const start = now + idx * 0.28;
        const duration = 1.4;

        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, start);

        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(0.14, start + 0.06);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.start(start);
        osc.stop(start + duration + 0.05);
      });
    } catch {
      // Gracefully ignore audio playback blocks
    }
  });
}

/**
 * نقرة صوتية لطيفة وهادئة عند التسبيح أو عدّ الذكر.
 */
export function playTasbeehTapSound(): void {
  runWithAudioContext((ctx) => {
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(540, now);
      osc.frequency.exponentialRampToValueAtTime(380, now + 0.045);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.045, now + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + 0.06);
    } catch {
      // Gracefully ignore audio playback blocks
    }
  });
}

/**
 * نغمة هادئة قصيرة عند إتمام الذكر الواحد.
 */
export function playDhikrCompleteChime(): void {
  runWithAudioContext((ctx) => {
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(528, now);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.08, now + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.55);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + 0.6);
    } catch {
      // Gracefully ignore audio playback blocks
    }
  });
}

/**
 * نغمة ختامية هادئة متصاعدة عند إتمام جميع أذكار الباب أو إتمام دورة السبحة.
 */
export function playChapterCompleteChime(): void {
  runWithAudioContext((ctx) => {
    try {
      const now = ctx.currentTime;
      const notes = [528, 660];

      notes.forEach((freq, idx) => {
        const startTime = now + idx * 0.14;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, startTime);

        gain.gain.setValueAtTime(0.001, startTime);
        gain.gain.exponentialRampToValueAtTime(0.09, startTime + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.75);

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.start(startTime);
        osc.stop(startTime + 0.8);
      });
    } catch {
      // Gracefully ignore audio playback blocks
    }
  });
}
