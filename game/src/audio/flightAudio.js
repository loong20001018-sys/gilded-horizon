/**
 * Procedural WebAudio synthesizer for Gilded Horizon.
 * Generates RPM-linked radial piston engine purr, airspeed-linked slipstream wind,
 * glowing amber ring harmonic chimes, stall warning tone, and landing fanfare.
 * Initializes strictly on first user gesture; zero external audio assets.
 */

import { clamp } from '../math/vec3.js';

export function createFlightAudio() {
  let ctx = null;
  let masterGain = null;
  let engineOsc1 = null;
  let engineOsc2 = null;
  let engineGain = null;
  let engineFilter = null;
  let windGain = null;
  let windFilter = null;
  let stallOsc = null;
  let stallGain = null;
  let muted = false;
  let initialized = false;

  function initOnGesture() {
    if (initialized) {
      if (ctx && ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    try {
      ctx = new AudioCtx();
      masterGain = ctx.createGain();
      masterGain.gain.value = muted ? 0 : 0.34;
      masterGain.connect(ctx.destination);

      // Warm radial propeller engine dual-oscillator drone through lowpass filter
      engineFilter = ctx.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 260;
      engineFilter.Q.value = 2.2;

      engineGain = ctx.createGain();
      engineGain.gain.value = 0.0;

      engineOsc1 = ctx.createOscillator();
      engineOsc1.type = 'sawtooth';
      engineOsc1.frequency.value = 68;

      engineOsc2 = ctx.createOscillator();
      engineOsc2.type = 'triangle';
      engineOsc2.frequency.value = 136;

      engineOsc1.connect(engineFilter);
      engineOsc2.connect(engineFilter);
      engineFilter.connect(engineGain);
      engineGain.connect(masterGain);
      engineOsc1.start();
      engineOsc2.start();

      // Slipstream canopy wind noise (deterministic procedural white-noise buffer)
      const bufSize = ctx.sampleRate * 2;
      const noiseBuf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      let seed = 1337;
      for (let i = 0; i < bufSize; i++) {
        seed = (seed * 16807) % 2147483647;
        data[i] = (seed / 1073741824) - 1;
      }

      const windSource = ctx.createBufferSource();
      windSource.buffer = noiseBuf;
      windSource.loop = true;

      windFilter = ctx.createBiquadFilter();
      windFilter.type = 'bandpass';
      windFilter.frequency.value = 520;
      windFilter.Q.value = 1.4;

      windGain = ctx.createGain();
      windGain.gain.value = 0.0;

      windSource.connect(windFilter);
      windFilter.connect(windGain);
      windGain.connect(masterGain);
      windSource.start();

      // Stall horn buzzer
      stallOsc = ctx.createOscillator();
      stallOsc.type = 'square';
      stallOsc.frequency.value = 460;
      stallGain = ctx.createGain();
      stallGain.gain.value = 0.0;
      stallOsc.connect(stallGain);
      stallGain.connect(masterGain);
      stallOsc.start();

      initialized = true;
    } catch {
      initialized = false;
    }
  }

  function update(aircraft, isFlying, timeSec) {
    if (!initialized || !ctx) return;
    const now = ctx.currentTime;

    if (!isFlying || muted) {
      engineGain.gain.setTargetAtTime(0, now, 0.12);
      windGain.gain.setTargetAtTime(0, now, 0.12);
      stallGain.gain.setTargetAtTime(0, now, 0.06);
      return;
    }

    const rpmNorm = clamp((aircraft.rpm - 750) / 2100, 0, 1);
    const baseFreq = 46 + rpmNorm * 62;
    engineOsc1.frequency.setTargetAtTime(baseFreq, now, 0.08);
    engineOsc2.frequency.setTargetAtTime(baseFreq * 1.98, now, 0.08);
    engineFilter.frequency.setTargetAtTime(180 + rpmNorm * 260, now, 0.08);
    engineGain.gain.setTargetAtTime(0.16 + rpmNorm * 0.12, now, 0.1);

    const speedNorm = clamp((aircraft.speed - 28) / 80, 0, 1);
    windFilter.frequency.setTargetAtTime(340 + speedNorm * 620, now, 0.1);
    windGain.gain.setTargetAtTime(0.03 + speedNorm * 0.14, now, 0.12);

    const stallBeep = aircraft.stallWarning && Math.sin(timeSec * 22) > 0 ? 0.08 : 0;
    stallGain.gain.setTargetAtTime(stallBeep, now, 0.02);
  }

  function playRingChime(accuracyPct = 90) {
    if (!initialized || !ctx || muted) return;
    const now = ctx.currentTime;
    const notes = accuracyPct >= 88 ? [523.25, 659.25, 783.99, 1046.5] : [440, 554.37, 659.25];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.001, now + idx * 0.055);
      gain.gain.exponentialRampToValueAtTime(0.22, now + idx * 0.055 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.055 + 0.36);
      osc.connect(gain);
      gain.connect(masterGain);
      osc.start(now + idx * 0.055);
      osc.stop(now + idx * 0.055 + 0.38);
    });
  }

  function playLandingFanfare(grade = 'A') {
    if (!initialized || !ctx || muted) return;
    const now = ctx.currentTime;
    const chord = grade === 'S' ? [392, 493.88, 587.33, 783.99, 987.77] : [349.23, 440, 523.25, 698.46];
    chord.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.001, now + idx * 0.09);
      gain.gain.exponentialRampToValueAtTime(0.24, now + idx * 0.09 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.09 + 0.85);
      osc.connect(gain);
      gain.connect(masterGain);
      osc.start(now + idx * 0.09);
      osc.stop(now + idx * 0.09 + 0.9);
    });
  }

  function playCrashThud() {
    if (!initialized || !ctx || muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(115, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 0.42);
    gain.gain.setValueAtTime(0.32, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    osc.connect(gain);
    gain.connect(masterGain);
    osc.start(now);
    osc.stop(now + 0.46);
  }

  function toggleMute() {
    muted = !muted;
    if (masterGain && ctx) {
      masterGain.gain.setTargetAtTime(muted ? 0 : 0.34, ctx.currentTime, 0.05);
    }
    return muted;
  }

  return {
    initOnGesture,
    update,
    playRingChime,
    playLandingFanfare,
    playCrashThud,
    toggleMute,
    isMuted: () => muted,
  };
}
