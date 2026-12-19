/**
 * Gilded Horizon — Application Entry Point & Flight Simulation Loop.
 * Bootstraps canvas rendering, fixed-timestep flight dynamics, course progression,
 * WebAudio synthesis, keyboard+mouse controls, UI overlays, and deterministic ?shot= scenes.
 */

import { COASTAL_COURSES, getCourseById } from './data/courses.js';
import { LIGHTING_PRESETS, getLightingById } from './data/lighting.js';
import { AIRCRAFT_LIVERIES, getLiveryById } from './data/liveries.js';
import { getShotPreset } from './data/shots.js';
import { createCoastalCloudBanks } from './world/clouds.js';
import { createCourseState, updateCourseProgress, evaluateRunwayLanding } from './world/courseManager.js';
import { createAircraftState, stepFlightPhysics } from './sim/flightPhysics.js';
import { createInputController } from './sim/inputController.js';
import { createSceneRenderer } from './render/sceneRenderer.js';
import { createFlightAudio } from './audio/flightAudio.js';
import { createOverlayManager } from './ui/overlayManager.js';

const canvas = document.getElementById('flight-canvas');
const uiRoot = document.getElementById('ui-root');

const cloudBanks = createCoastalCloudBanks();
const renderer = createSceneRenderer(canvas);
const audio = createFlightAudio();

const queryParams = new URLSearchParams(window.location.search);
const activeShotPreset = getShotPreset(queryParams.get('shot'));

const app = {
  mode: 'menu', // 'menu' | 'playing' | 'paused' | 'results' | 'crashed'
  helpOpen: false,
  photoMode: false,
  showCoverBanner: false,
  frozenShot: Boolean(activeShotPreset),
  courseId: COASTAL_COURSES[0].id,
  lightingId: 'dusk',
  liveryId: AIRCRAFT_LIVERIES[0].id,
  cameraMode: 'cockpit',
  timeSec: 0,
  aircraft: null,
  courseState: null,
};

function loadCourseSession(courseId, lightingOverride = null) {
  const course = getCourseById(courseId);
  app.courseId = course.id;
  app.lightingId = lightingOverride || app.lightingId || course.defaultLighting;
  app.aircraft = createAircraftState(course.start);
  app.courseState = createCourseState(course);
  app.timeSec = 0;
  inputController.resetFlightControls();
}

function applyShotPreset(preset) {
  const course = getCourseById(preset.courseId);
  app.mode = preset.mode;
  app.showCoverBanner = Boolean(preset.showCoverBanner);
  app.cameraMode = preset.cameraMode;
  app.courseId = course.id;
  app.lightingId = preset.lightingId;
  app.liveryId = preset.liveryId;
  app.timeSec = preset.timeSec;
  app.helpOpen = false;
  app.photoMode = false;

  app.aircraft = {
    ...createAircraftState(course.start),
    ...preset.aircraft,
  };

  app.courseState = createCourseState(course);
  app.courseState.nextRingIndex = preset.courseState.nextRingIndex;
  app.courseState.ringsCleared = preset.courseState.ringsCleared;
  app.courseState.score = preset.courseState.score;
  app.courseState.smoothness = preset.courseState.smoothness;
  app.courseState.elapsedSec = preset.courseState.elapsedSec;
  for (let i = 0; i < app.courseState.rings.length; i++) {
    app.courseState.rings[i].cleared = i < preset.courseState.ringsCleared;
  }
  if (preset.results) {
    app.courseState.finished = true;
    app.courseState.results = { ...preset.results };
  }
}

const inputController = createInputController(canvas, {
  onUserGesture: () => audio.initOnGesture(),
  onToggleCamera: () => {
    app.cameraMode = app.cameraMode === 'cockpit' ? 'chase' : 'cockpit';
    overlays.setSelection({ cameraMode: app.cameraMode });
  },
  onTogglePhotoMode: () => {
    if (app.mode === 'playing' || app.mode === 'paused') {
      app.photoMode = !app.photoMode;
      syncUi();
    }
  },
  onTogglePause: () => {
    if (app.helpOpen) {
      app.helpOpen = false;
      syncUi();
      return;
    }
    if (app.photoMode) {
      app.photoMode = false;
      syncUi();
      return;
    }
    if (app.mode === 'playing') {
      app.mode = 'paused';
      syncUi();
    } else if (app.mode === 'paused') {
      app.mode = 'playing';
      syncUi();
    }
  },
  onToggleHelp: () => {
    app.helpOpen = !app.helpOpen;
    if (app.helpOpen && app.mode === 'playing') {
      app.mode = 'paused';
    }
    syncUi();
  },
  onRestart: () => {
    if (app.mode !== 'menu') {
      startFlight();
    }
  },
  onCycleLivery: () => {
    const idx = AIRCRAFT_LIVERIES.findIndex((l) => l.id === app.liveryId);
    const next = AIRCRAFT_LIVERIES[(idx + 1) % AIRCRAFT_LIVERIES.length];
    app.liveryId = next.id;
    overlays.setSelection({ liveryId: app.liveryId });
  },
  onCycleLighting: () => {
    const idx = LIGHTING_PRESETS.findIndex((l) => l.id === app.lightingId);
    const next = LIGHTING_PRESETS[(idx + 1) % LIGHTING_PRESETS.length];
    app.lightingId = next.id;
    overlays.setSelection({ lightingId: app.lightingId });
  },
  onToggleMute: () => audio.toggleMute(),
});

const overlays = createOverlayManager(uiRoot, {
  onSelectionChange: (sel) => {
    audio.initOnGesture();
    app.courseId = sel.courseId;
    app.lightingId = sel.lightingId;
    app.liveryId = sel.liveryId;
    app.cameraMode = sel.cameraMode;
    if (app.mode === 'menu' && !app.frozenShot) {
      setupMenuShowcasePose();
    }
  },
  onLaunchFlight: () => {
    audio.initOnGesture();
    app.frozenShot = false;
    app.showCoverBanner = false;
    startFlight();
  },
  onResume: () => {
    app.helpOpen = false;
    app.mode = 'playing';
    syncUi();
  },
  onRestart: () => {
    audio.initOnGesture();
    app.frozenShot = false;
    app.showCoverBanner = false;
    startFlight();
  },
  onNextCourse: () => {
    audio.initOnGesture();
    app.frozenShot = false;
    app.showCoverBanner = false;
    const idx = COASTAL_COURSES.findIndex((c) => c.id === app.courseId);
    const next = COASTAL_COURSES[(idx + 1) % COASTAL_COURSES.length];
    app.courseId = next.id;
    app.lightingId = next.defaultLighting;
    overlays.setSelection({ courseId: app.courseId, lightingId: app.lightingId });
    startFlight();
  },
  onReturnMenu: () => {
    app.frozenShot = false;
    app.showCoverBanner = false;
    app.mode = 'menu';
    app.helpOpen = false;
    app.photoMode = false;
    setupMenuShowcasePose();
    syncUi();
  },
  onToggleHelp: () => {
    app.helpOpen = !app.helpOpen;
    syncUi();
  },
});

function setupMenuShowcasePose() {
  const course = getCourseById(app.courseId);
  app.courseState = createCourseState(course);
  app.courseState.nextRingIndex = Math.min(2, course.rings.length - 1);
  app.aircraft = {
    ...createAircraftState(course.start),
    x: -114,
    y: 150,
    z: 1720,
    yaw: -0.018,
    pitch: -0.048,
    roll: 0.06,
    speed: 72,
    throttle: 0.78,
    rpm: 2300,
    gLoad: 1.02,
    vsi: -2.2,
  };
}

function startFlight() {
  loadCourseSession(app.courseId, app.lightingId);
  app.mode = 'playing';
  app.helpOpen = false;
  app.photoMode = false;
  syncUi();
}

function syncUi() {
  overlays.syncVisibility({
    mode: app.mode,
    helpOpen: app.helpOpen,
    photoMode: app.photoMode,
    crashReason: app.courseState ? app.courseState.crashReason : '',
    results: app.courseState ? app.courseState.results : null,
    course: getCourseById(app.courseId),
  });
}

function resizeCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.max(320, Math.floor(window.innerWidth));
  const h = Math.max(240, Math.floor(window.innerHeight));
  canvas.width = Math.floor(w * dpr);
  canvas.height = Math.floor(h * dpr);
  canvas.style.width = `${w}px`;
  canvas.style.height = `${h}px`;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  // Keep camera dimensions in CSS logical pixels for crisp scaled rendering
  canvas._logicalWidth = w;
  canvas._logicalHeight = h;
}

function renderCurrentScene() {
  const w = canvas._logicalWidth || window.innerWidth;
  const h = canvas._logicalHeight || window.innerHeight;
  const ctx = canvas.getContext('2d');
  const dpr = canvas.width / Math.max(1, w);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const lighting = getLightingById(app.lightingId);
  const livery = getLiveryById(app.liveryId);
  const inputState = inputController.getState();

  renderer.renderFrame({
    width: w,
    height: h,
    aircraft: app.aircraft,
    courseState: app.courseState,
    lighting,
    livery,
    cloudBanks,
    cameraMode: app.cameraMode,
    timeSec: app.timeSec,
    hudOptions: {
      showHud: app.mode !== 'menu',
      photoMode: app.photoMode,
      showCoverBanner: app.showCoverBanner,
      cameraMode: app.cameraMode,
      mouseYokeActive: inputState.mouseYokeActive || inputState.mouseDragging,
    },
  });
}

// Initialize state
if (activeShotPreset) {
  applyShotPreset(activeShotPreset);
  overlays.setSelection({
    courseId: app.courseId,
    lightingId: app.lightingId,
    liveryId: app.liveryId,
    cameraMode: app.cameraMode,
  });
} else {
  setupMenuShowcasePose();
  overlays.setSelection({
    courseId: app.courseId,
    lightingId: app.lightingId,
    liveryId: app.liveryId,
    cameraMode: app.cameraMode,
  });
}

resizeCanvas();
syncUi();
renderCurrentScene();

window.addEventListener('resize', () => {
  resizeCanvas();
  renderCurrentScene();
});

// Expose readiness flag for headless screenshot verification
window.__GILDED_HORIZON_READY__ = true;

let lastFrameMs = performance.now();
const FIXED_DT = 1 / 60;
let accumulator = 0;

function tick(nowMs) {
  const rawDt = Math.min((nowMs - lastFrameMs) / 1000, 0.05);
  lastFrameMs = nowMs;

  if (!app.frozenShot) {
    if (app.mode === 'playing') {
      accumulator += rawDt;
      const input = inputController.sampleInput();

      while (accumulator >= FIXED_DT) {
        const prevPos = { x: app.aircraft.x, y: app.aircraft.y, z: app.aircraft.z };
        const simResult = stepFlightPhysics(app.aircraft, input, FIXED_DT);
        app.timeSec += FIXED_DT;

        updateCourseProgress(app.courseState, app.aircraft, prevPos, FIXED_DT, {
          onRingCleared: (accPct) => audio.playRingChime(accPct),
        });

        if (simResult.landedOnRunway) {
          const gradeRes = evaluateRunwayLanding(app.courseState, app.aircraft);
          if (gradeRes) {
            app.mode = 'results';
            audio.playLandingFanfare(gradeRes.grade);
          } else {
            app.mode = 'crashed';
            audio.playCrashThud();
          }
          syncUi();
          break;
        }

        if (simResult.crashed) {
          app.courseState.crashed = true;
          app.courseState.crashReason = simResult.crashReason;
          app.mode = 'crashed';
          audio.playCrashThud();
          syncUi();
          break;
        }

        accumulator -= FIXED_DT;
      }

      audio.update(app.aircraft, true, app.timeSec);
    } else if (app.mode === 'menu') {
      // Gentle cinematic golden-hour hover sway behind the menu
      app.timeSec += rawDt;
      app.aircraft.roll = 0.05 + Math.sin(app.timeSec * 0.45) * 0.035;
      app.aircraft.pitch = -0.048 + Math.cos(app.timeSec * 0.35) * 0.012;
      app.aircraft.propAngle = (app.aircraft.propAngle + rawDt * 24) % (Math.PI * 2);
      audio.update(app.aircraft, false, app.timeSec);
    } else {
      audio.update(app.aircraft, false, app.timeSec);
    }

    renderCurrentScene();
  }

  requestAnimationFrame(tick);
}

requestAnimationFrame(tick);
