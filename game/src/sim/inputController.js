/**
 * Unified keyboard and mouse-yoke flight input controller.
 * Supports Arrows / WASD pitch & roll, Q/E rudder yaw, Shift/Ctrl (+/-) throttle,
 * mouse drag or toggled mouse yoke (M), flaps (F), camera toggle (C), photo mode (P),
 * pause (Esc), restart (R), help (H), livery cycle (L), time-of-day cycle (T), mute (N).
 */

import { clamp } from '../math/vec3.js';

export function createInputController(canvas, handlers) {
  const keys = new Set();
  const state = {
    mouseYokeActive: false,
    mouseDragging: false,
    mousePitch: 0,
    mouseRoll: 0,
    flapsDeployed: false,
  };

  function onKeyDown(e) {
    const code = e.code;
    if (
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'Space'
    ) {
      e.preventDefault();
    }

    const firstPress = !keys.has(code);
    keys.add(code);

    if (!firstPress) return;

    if (handlers.onUserGesture) handlers.onUserGesture();

    if (code === 'KeyC' && handlers.onToggleCamera) handlers.onToggleCamera();
    if (code === 'KeyP' && handlers.onTogglePhotoMode) handlers.onTogglePhotoMode();
    if (code === 'Escape' && handlers.onTogglePause) handlers.onTogglePause();
    if (code === 'KeyH' && handlers.onToggleHelp) handlers.onToggleHelp();
    if (code === 'KeyR' && handlers.onRestart) handlers.onRestart();
    if (code === 'KeyL' && handlers.onCycleLivery) handlers.onCycleLivery();
    if (code === 'KeyT' && handlers.onCycleLighting) handlers.onCycleLighting();
    if (code === 'KeyN' && handlers.onToggleMute) handlers.onToggleMute();
    if (code === 'KeyM') {
      state.mouseYokeActive = !state.mouseYokeActive;
      if (!state.mouseYokeActive) {
        state.mousePitch = 0;
        state.mouseRoll = 0;
      }
      if (handlers.onMouseYokeToggle) handlers.onMouseYokeToggle(state.mouseYokeActive);
    }
    if (code === 'KeyF') {
      state.flapsDeployed = !state.flapsDeployed;
      if (handlers.onFlapsToggle) handlers.onFlapsToggle(state.flapsDeployed);
    }
  }

  function onKeyUp(e) {
    keys.delete(e.code);
  }

  function updateMouseFromEvent(e) {
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    // Apply gentle deadzone near screen center
    const applyDeadzone = (val) => {
      const mag = Math.abs(val);
      if (mag < 0.08) return 0;
      return Math.sign(val) * clamp((mag - 0.08) / 0.82, 0, 1);
    };
    state.mouseRoll = applyDeadzone(nx);
    // Moving mouse up (ny < 0) pitches nose down slightly or natural flight stick: pull mouse down = pitch up
    state.mousePitch = applyDeadzone(ny);
  }

  function onMouseDown(e) {
    if (e.button !== 0) return;
    if (handlers.onUserGesture) handlers.onUserGesture();
    state.mouseDragging = true;
    updateMouseFromEvent(e);
  }

  function onMouseMove(e) {
    if (state.mouseDragging || state.mouseYokeActive) {
      updateMouseFromEvent(e);
    }
  }

  function onMouseUp() {
    state.mouseDragging = false;
    if (!state.mouseYokeActive) {
      state.mousePitch = 0;
      state.mouseRoll = 0;
    }
  }

  function onBlur() {
    keys.clear();
    state.mouseDragging = false;
    state.mousePitch = 0;
    state.mouseRoll = 0;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mousemove', onMouseMove);
  window.addEventListener('mouseup', onMouseUp);

  function sampleInput() {
    // Pitch: Down/S pulls back (nose UP +1), Up/W pushes forward (nose DOWN -1) — classic aircraft yoke!
    let pitch = 0;
    if (keys.has('ArrowDown') || keys.has('KeyS')) pitch += 1;
    if (keys.has('ArrowUp') || keys.has('KeyW')) pitch -= 1;

    // Roll: Right/D banks right (+1), Left/A banks left (-1)
    let roll = 0;
    if (keys.has('ArrowRight') || keys.has('KeyD')) roll += 1;
    if (keys.has('ArrowLeft') || keys.has('KeyA')) roll -= 1;

    // Rudder Yaw: E yaws right (+1), Q yaws left (-1)
    let yaw = 0;
    if (keys.has('KeyE')) yaw += 1;
    if (keys.has('KeyQ')) yaw -= 1;

    // Throttle: Shift / Equal / NumpadAdd increases; Control / KeyX / Minus decreases
    let throttleDelta = 0;
    if (keys.has('ShiftLeft') || keys.has('ShiftRight') || keys.has('Equal') || keys.has('NumpadAdd')) {
      throttleDelta += 1;
    }
    if (keys.has('ControlLeft') || keys.has('ControlRight') || keys.has('KeyX') || keys.has('Minus') || keys.has('NumpadSubtract')) {
      throttleDelta -= 1;
    }

    if (state.mouseDragging || state.mouseYokeActive) {
      if (Math.abs(pitch) < 0.01) pitch = state.mousePitch;
      if (Math.abs(roll) < 0.01) roll = state.mouseRoll;
    }

    return {
      pitch: clamp(pitch, -1, 1),
      roll: clamp(roll, -1, 1),
      yaw: clamp(yaw, -1, 1),
      throttleDelta,
      flapsTarget: state.flapsDeployed ? 1 : 0,
      mouseYokeActive: state.mouseYokeActive || state.mouseDragging,
    };
  }

  function resetFlightControls() {
    state.flapsDeployed = false;
    state.mousePitch = 0;
    state.mouseRoll = 0;
  }

  return {
    sampleInput,
    resetFlightControls,
    getState: () => state,
  };
}
