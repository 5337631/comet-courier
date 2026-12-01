// Synthesized WebAudio effects — no audio files, no network. Created lazily on
// the first user gesture so browsers allow it; silent until then.
export function createAudio() {
  let context = null;
  let muted = false;

  function ensure() {
    if (context === null) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        context = new AC();
      } catch {
        return null;
      }
    }
    if (context.state === 'suspended') context.resume().catch(() => {});
    return context;
  }

  function tone(freq, dur, type, gain, when, slideTo) {
    const ctx = ensure();
    if (ctx === null || muted) return;
    const t0 = ctx.currentTime + (when ?? 0);
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo !== undefined) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    amp.gain.setValueAtTime(0.0001, t0);
    amp.gain.exponentialRampToValueAtTime(gain, t0 + 0.012);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(amp).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  // Pickup pitch climbs with the combo multiplier: the reward is audible.
  function pickup(multiplier) {
    const base = 520 * (1 + 0.09 * (multiplier - 1));
    tone(base, 0.09, 'sine', 0.16);
    tone(base * 1.5, 0.12, 'sine', 0.12, 0.05);
  }
  function hit() {
    tone(160, 0.28, 'sawtooth', 0.2, 0, 55);
    tone(90, 0.2, 'square', 0.1, 0, 45);
  }
  function shieldUp() {
    tone(440, 0.1, 'triangle', 0.14);
    tone(660, 0.14, 'triangle', 0.14, 0.08);
  }
  function wave() {
    tone(392, 0.12, 'triangle', 0.15);
    tone(523, 0.12, 'triangle', 0.15, 0.1);
    tone(659, 0.2, 'triangle', 0.15, 0.2);
  }
  function dash() {
    tone(300, 0.16, 'sine', 0.1, 0, 900);
  }
  function over() {
    tone(392, 0.22, 'triangle', 0.16);
    tone(311, 0.22, 'triangle', 0.16, 0.2);
    tone(233, 0.4, 'triangle', 0.16, 0.4);
  }

  return {
    unlock() { ensure(); },
    pickup, hit, shieldUp, wave, dash, over,
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() { return muted; },
  };
}
