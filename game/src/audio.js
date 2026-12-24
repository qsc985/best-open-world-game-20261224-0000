// Tiny WebAudio sound effects, synthesised on the fly — no audio files.
// Browsers require a user gesture first, so the context wakes on first input.

let ctx = null;

export function wakeAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return;
  }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
  } catch {
    ctx = null;
  }
}

function tone(freq, dur, type = 'sine', gain = 0.12, when = 0, slideTo = null) {
  if (!ctx) return;
  const t0 = ctx.currentTime + when;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

export function sfx(name) {
  if (!ctx) return;
  switch (name) {
    case 'mote':
      tone(880, 0.16, 'sine', 0.1);
      tone(1318, 0.22, 'sine', 0.08, 0.07);
      break;
    case 'apple':
      tone(520, 0.1, 'triangle', 0.12, 0, 760);
      break;
    case 'quest':
      [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.24, 'triangle', 0.11, i * 0.11));
      break;
    case 'talk':
      tone(440, 0.09, 'triangle', 0.07);
      tone(554, 0.1, 'triangle', 0.07, 0.08);
      break;
    case 'cart':
      tone(180, 0.14, 'square', 0.05, 0, 120);
      tone(90, 0.2, 'triangle', 0.1, 0.03);
      break;
    case 'discover':
      tone(659, 0.18, 'sine', 0.09);
      tone(988, 0.26, 'sine', 0.09, 0.1);
      break;
    case 'win':
      [523, 659, 784, 1046, 1318, 1568].forEach((f, i) => tone(f, 0.4, 'triangle', 0.11, i * 0.16));
      break;
    case 'pin':
      tone(1174, 0.12, 'sine', 0.08);
      break;
    default:
      break;
  }
}
