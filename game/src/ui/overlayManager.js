/**
 * Interactive Art-Deco UI Overlay Manager.
 * Controls Title/Course Menu, Pause, Help/Controls Reference, Crash Recovery,
 * Photo-Mode toast, and Landing Grade Results overlay rendered over the live 3D scene.
 */

import { COASTAL_COURSES } from '../data/courses.js';
import { LIGHTING_PRESETS } from '../data/lighting.js';
import { AIRCRAFT_LIVERIES } from '../data/liveries.js';

export function createOverlayManager(rootEl, callbacks) {
  const els = {
    menu: rootEl.querySelector('#menu-overlay'),
    pause: rootEl.querySelector('#pause-overlay'),
    help: rootEl.querySelector('#help-overlay'),
    results: rootEl.querySelector('#results-overlay'),
    crash: rootEl.querySelector('#crash-overlay'),
    photoToast: rootEl.querySelector('#photo-toast'),
    courseGrid: rootEl.querySelector('#course-grid'),
    lightingRow: rootEl.querySelector('#lighting-row'),
    liveryRow: rootEl.querySelector('#livery-row'),
    cameraToggleBtn: rootEl.querySelector('#menu-camera-btn'),
    launchBtn: rootEl.querySelector('#launch-flight-btn'),
    menuHelpBtn: rootEl.querySelector('#menu-help-btn'),
    resultsGrade: rootEl.querySelector('#results-grade'),
    resultsTitle: rootEl.querySelector('#results-title'),
    resultsCourseName: rootEl.querySelector('#results-course-name'),
    resultsScore: rootEl.querySelector('#results-score'),
    resultsMetrics: rootEl.querySelector('#results-metrics'),
    crashReason: rootEl.querySelector('#crash-reason'),
  };

  let selectedCourseId = COASTAL_COURSES[0].id;
  let selectedLightingId = 'dusk';
  let selectedLiveryId = AIRCRAFT_LIVERIES[0].id;
  let selectedCameraMode = 'cockpit';

  function renderCourseCards() {
    els.courseGrid.innerHTML = '';
    for (let i = 0; i < COASTAL_COURSES.length; i++) {
      const c = COASTAL_COURSES[i];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `course-card${c.id === selectedCourseId ? ' active' : ''}`;
      btn.innerHTML = `
        <div class="course-card-top">
          <span class="course-num">0${c.index}</span>
          <span class="course-tag">${c.defaultLighting.toUpperCase()}</span>
          <span class="course-diff diff-${c.difficulty.toLowerCase()}">${c.difficulty}</span>
        </div>
        <div class="course-name">${c.name}</div>
        <div class="course-meta">${c.rings.length} Rings • Par ${c.parTimeSec}s • ${c.region}</div>
      `;
      btn.addEventListener('click', () => {
        selectedCourseId = c.id;
        selectedLightingId = c.defaultLighting;
        renderSelectors();
        callbacks.onSelectionChange({
          courseId: selectedCourseId,
          lightingId: selectedLightingId,
          liveryId: selectedLiveryId,
          cameraMode: selectedCameraMode,
        });
      });
      els.courseGrid.appendChild(btn);
    }
  }

  function renderLightingPills() {
    els.lightingRow.innerHTML = '';
    for (let i = 0; i < LIGHTING_PRESETS.length; i++) {
      const p = LIGHTING_PRESETS[i];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `pill-btn${p.id === selectedLightingId ? ' active' : ''}`;
      btn.textContent = p.name;
      btn.addEventListener('click', () => {
        selectedLightingId = p.id;
        renderLightingPills();
        callbacks.onSelectionChange({
          courseId: selectedCourseId,
          lightingId: selectedLightingId,
          liveryId: selectedLiveryId,
          cameraMode: selectedCameraMode,
        });
      });
      els.lightingRow.appendChild(btn);
    }
  }

  function renderLiveryPills() {
    els.liveryRow.innerHTML = '';
    for (let i = 0; i < AIRCRAFT_LIVERIES.length; i++) {
      const liv = AIRCRAFT_LIVERIES[i];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `pill-btn livery-btn${liv.id === selectedLiveryId ? ' active' : ''}`;
      btn.innerHTML = `<span class="swatch" style="background:${liv.badgeColor}"></span>${liv.name}`;
      btn.addEventListener('click', () => {
        selectedLiveryId = liv.id;
        renderLiveryPills();
        callbacks.onSelectionChange({
          courseId: selectedCourseId,
          lightingId: selectedLightingId,
          liveryId: selectedLiveryId,
          cameraMode: selectedCameraMode,
        });
      });
      els.liveryRow.appendChild(btn);
    }
  }

  function renderSelectors() {
    renderCourseCards();
    renderLightingPills();
    renderLiveryPills();
    if (els.cameraToggleBtn) {
      els.cameraToggleBtn.textContent = selectedCameraMode === 'cockpit' ? 'VIEW: HERO COCKPIT' : 'VIEW: CHASE PLANE';
    }
  }

  // Bind static UI buttons
  els.launchBtn.addEventListener('click', () => callbacks.onLaunchFlight());
  els.menuHelpBtn.addEventListener('click', () => callbacks.onToggleHelp());
  els.cameraToggleBtn.addEventListener('click', () => {
    selectedCameraMode = selectedCameraMode === 'cockpit' ? 'chase' : 'cockpit';
    renderSelectors();
    callbacks.onSelectionChange({
      courseId: selectedCourseId,
      lightingId: selectedLightingId,
      liveryId: selectedLiveryId,
      cameraMode: selectedCameraMode,
    });
  });

  rootEl.querySelector('#pause-resume-btn').addEventListener('click', () => callbacks.onResume());
  rootEl.querySelector('#pause-restart-btn').addEventListener('click', () => callbacks.onRestart());
  rootEl.querySelector('#pause-help-btn').addEventListener('click', () => callbacks.onToggleHelp());
  rootEl.querySelector('#pause-menu-btn').addEventListener('click', () => callbacks.onReturnMenu());

  rootEl.querySelector('#help-close-btn').addEventListener('click', () => callbacks.onToggleHelp());

  rootEl.querySelector('#results-next-btn').addEventListener('click', () => callbacks.onNextCourse());
  rootEl.querySelector('#results-retry-btn').addEventListener('click', () => callbacks.onRestart());
  rootEl.querySelector('#results-menu-btn').addEventListener('click', () => callbacks.onReturnMenu());

  rootEl.querySelector('#crash-retry-btn').addEventListener('click', () => callbacks.onRestart());
  rootEl.querySelector('#crash-menu-btn').addEventListener('click', () => callbacks.onReturnMenu());

  function setSelection(sel) {
    if (sel.courseId) selectedCourseId = sel.courseId;
    if (sel.lightingId) selectedLightingId = sel.lightingId;
    if (sel.liveryId) selectedLiveryId = sel.liveryId;
    if (sel.cameraMode) selectedCameraMode = sel.cameraMode;
    renderSelectors();
  }

  function populateResults(results, course) {
    if (!results) return;
    els.resultsGrade.textContent = results.grade;
    els.resultsGrade.className = `grade-medal grade-${results.grade.toLowerCase()}`;
    els.resultsTitle.textContent = results.gradeTitle;
    els.resultsCourseName.textContent = `${course.name}  •  ${course.region}`;
    els.resultsScore.textContent = `${results.totalScore.toLocaleString()} PTS`;

    els.resultsMetrics.innerHTML = `
      <div class="metric-row"><span>Amber Rings Cleared</span><strong>${results.ringsCleared} / ${results.totalRings} (${results.ringAccuracyPct}% Acc)</strong></div>
      <div class="metric-row"><span>Ring Accuracy Score</span><strong>+${results.ringScore.toLocaleString()}</strong></div>
      <div class="metric-row"><span>Smoothness Bonus (${results.smoothnessPct}%)</span><strong>+${results.smoothnessBonus.toLocaleString()}</strong></div>
      <div class="metric-row"><span>Flight Time (${results.elapsedSec}s / Par ${results.parTimeSec}s)</span><strong>+${results.timeBonus.toLocaleString()}</strong></div>
      <div class="metric-row"><span>Headland Landing Bonus</span><strong>+${results.landingBonus.toLocaleString()}</strong></div>
      <div class="metric-row"><span>Touchdown Rate &amp; Centerline</span><strong>${results.touchdownFpm} fpm • ${results.centerlineOffsetM}m off</strong></div>
      <div class="metric-row"><span>Peak G-Load</span><strong>${results.maxGLoad.toFixed(2)} G</strong></div>
    `;
  }

  function syncVisibility({ mode, helpOpen, photoMode, crashReason, results, course }) {
    els.menu.classList.toggle('hidden', mode !== 'menu' || photoMode);
    els.pause.classList.toggle('hidden', mode !== 'paused' || helpOpen || photoMode);
    els.help.classList.toggle('hidden', !helpOpen || photoMode);
    els.results.classList.toggle('hidden', mode !== 'results' || photoMode);
    els.crash.classList.toggle('hidden', mode !== 'crashed' || photoMode);
    els.photoToast.classList.toggle('hidden', !photoMode);

    if (mode === 'results' && results) {
      populateResults(results, course);
    }
    if (mode === 'crashed' && crashReason) {
      els.crashReason.textContent = crashReason;
    }
  }

  renderSelectors();

  return {
    setSelection,
    syncVisibility,
  };
}
