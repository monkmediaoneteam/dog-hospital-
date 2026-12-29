"use client";

let sharedAudioCtx: AudioContext | null = null;
let ringIntervalId: ReturnType<typeof setInterval> | null = null;
let isRinging = false;
let ringSessionToken = 0;
let activeStopCallbacks: Array<() => void> = [];

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctx();
  }
  return sharedAudioCtx;
}

export async function unlockAlertAudio(): Promise<boolean> {
  const ctx = getAudioContext();
  if (!ctx) return false;
  try {
    if (ctx.state === "suspended") {
      await ctx.resume();
    }
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    gain.gain.value = 0.0001;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.02);
    return ctx.state === "running";
  } catch {
    return false;
  }
}

export function isAlertAudioUnlocked(): boolean {
  return sharedAudioCtx !== null && sharedAudioCtx.state === "running";
}

function playSingleTrin(
  ctx: AudioContext,
  startOffsetSec: number,
  durationSec: number
) {
  const start = ctx.currentTime + startOffsetSec;
  const end = start + durationSec;

  const osc1 = ctx.createOscillator();
  const osc2 = ctx.createOscillator();
  const lfo = ctx.createOscillator();
  const lfoGain = ctx.createGain();
  const masterGain = ctx.createGain();

  osc1.type = "sine";
  osc1.frequency.setValueAtTime(1120, start);

  osc2.type = "triangle";
  osc2.frequency.setValueAtTime(1480, start);

  lfo.type = "sine";
  lfo.frequency.setValueAtTime(18, start);
  lfoGain.gain.setValueAtTime(0.16, start);

  masterGain.gain.setValueAtTime(0.001, start);
  masterGain.gain.exponentialRampToValueAtTime(0.28, start + 0.03);
  masterGain.gain.setValueAtTime(0.28, end - 0.05);
  masterGain.gain.exponentialRampToValueAtTime(0.001, end);

  lfo.connect(lfoGain);
  lfoGain.connect(masterGain.gain);

  osc1.connect(masterGain);
  osc2.connect(masterGain);
  masterGain.connect(ctx.destination);

  osc1.start(start);
  osc2.start(start);
  lfo.start(start);

  osc1.stop(end + 0.02);
  osc2.stop(end + 0.02);
  lfo.stop(end + 0.02);

  const stopNow = () => {
    try {
      masterGain.disconnect();
      osc1.stop();
      osc2.stop();
      lfo.stop();
    } catch {
      // already stopped
    }
  };
  activeStopCallbacks.push(stopNow);
}

function playTrinTrinBurst() {
  if (!isRinging) return;
  const ctx = getAudioContext();
  if (!ctx || ctx.state !== "running") return;
  activeStopCallbacks = [];
  playSingleTrin(ctx, 0, 0.42);
  playSingleTrin(ctx, 0.56, 0.42);
}

export async function startRingtoneLoop(): Promise<boolean> {
  if (isRinging) return true;
  const myToken = ++ringSessionToken;

  const unlocked = await unlockAlertAudio();
  if (!unlocked) return false;

  // If stopRingtoneLoop() or another startRingtoneLoop() ran while awaiting, abort
  if (myToken !== ringSessionToken || isRinging) {
    return isRinging;
  }

  if (ringIntervalId) {
    clearInterval(ringIntervalId);
    ringIntervalId = null;
  }

  isRinging = true;
  playTrinTrinBurst();
  ringIntervalId = setInterval(() => {
    if (isRinging) {
      playTrinTrinBurst();
    }
  }, 1900);
  return true;
}

export function stopRingtoneLoop(): void {
  ringSessionToken++;
  isRinging = false;
  if (ringIntervalId) {
    clearInterval(ringIntervalId);
    ringIntervalId = null;
  }
  for (const stopFn of activeStopCallbacks) {
    stopFn();
  }
  activeStopCallbacks = [];
  if (sharedAudioCtx) {
    const ctxToClose = sharedAudioCtx;
    sharedAudioCtx = null;
    ctxToClose.close().catch(() => {});
  }
}
