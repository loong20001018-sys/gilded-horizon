/**
 * Course progression, glowing target ring pass detection, smoothness/G-load scoring,
 * and Aurelia Headland Runway landing grading (S / A / B / C).
 */

import { clamp, distance3 } from '../math/vec3.js';
import { HEADLAND_RUNWAY } from '../data/landmarks.js';

export function createCourseState(course) {
  return {
    course,
    rings: course.rings.map((ring, idx) => ({
      ...ring,
      index: idx,
      cleared: false,
      accuracyPct: 0,
      pointsAwarded: 0,
    })),
    nextRingIndex: 0,
    ringsCleared: 0,
    totalRings: course.rings.length,
    elapsedSec: 0,
    score: 0,
    ringScore: 0,
    ringAccuracySum: 0,
    smoothnessAccum: 0,
    smoothnessSamples: 0,
    smoothness: 100,
    maxGLoad: 1.0,
    finished: false,
    crashed: false,
    crashReason: '',
    lastRingEvent: null,
    results: null,
  };
}

/**
 * Advances course timer, checks ring traversal, tracks smoothness & max G-load,
 * and evaluates touchdown grading on the Aurelia Headland Runway.
 */
export function updateCourseProgress(courseState, aircraft, prevPos, dt, audioCallbacks = null) {
  if (courseState.finished || courseState.crashed) return;

  courseState.elapsedSec += dt;
  courseState.maxGLoad = Math.max(courseState.maxGLoad, Math.abs(aircraft.gLoad));

  // Smoothness metric: rewards gentle G-loads near 1.0G and low control jerk
  const gPenalty = Math.max(0, Math.abs(aircraft.gLoad - 1.0) - 0.35) * 32;
  const jerkPenalty = (aircraft.angularJerk || 0) * 18;
  const instantSmoothness = clamp(100 - gPenalty - jerkPenalty, 25, 100);
  courseState.smoothnessAccum += instantSmoothness * dt;
  courseState.smoothnessSamples += dt;
  courseState.smoothness = Math.round(
    courseState.smoothnessSamples > 0 ? courseState.smoothnessAccum / courseState.smoothnessSamples : 100
  );

  // Decay brief ring banner flash
  if (courseState.lastRingEvent && courseState.elapsedSec - courseState.lastRingEvent.time > 2.2) {
    courseState.lastRingEvent = null;
  }

  // Check active target ring passage (segment vs ring sphere/plane)
  if (courseState.nextRingIndex < courseState.totalRings) {
    const ring = courseState.rings[courseState.nextRingIndex];
    const distNow = distance3(aircraft, ring);
    const crossedZ = prevPos.z <= ring.z + 10 && aircraft.z >= ring.z - 10;
    const radialDist = Math.hypot(aircraft.x - ring.x, aircraft.y - ring.y);

    if (distNow <= ring.radius * 1.18 || (crossedZ && radialDist <= ring.radius * 1.25)) {
      const accuracy = clamp(1 - radialDist / (ring.radius * 1.25), 0.15, 1.0);
      const accuracyPct = Math.round(accuracy * 100);
      const pts = Math.round(800 + accuracy * 500);
      ring.cleared = true;
      ring.accuracyPct = accuracyPct;
      ring.pointsAwarded = pts;
      courseState.ringsCleared += 1;
      courseState.ringScore += pts;
      courseState.score += pts;
      courseState.ringAccuracySum += accuracyPct;
      courseState.nextRingIndex += 1;
      courseState.lastRingEvent = {
        label: ring.label,
        points: pts,
        accuracyPct,
        time: courseState.elapsedSec,
      };
      if (audioCallbacks && audioCallbacks.onRingCleared) {
        audioCallbacks.onRingCleared(accuracyPct);
      }
    } else if (aircraft.z > ring.z + 115 && courseState.nextRingIndex < courseState.totalRings) {
      // Allow advancing target arrow if pilot flew far past a ring without getting stuck
      courseState.nextRingIndex += 1;
    }
  }
}

/**
 * Evaluates a landing touchdown on the Aurelia Headland Runway and builds the full results breakdown.
 */
export function evaluateRunwayLanding(courseState, aircraft) {
  const centerlineOffsetM = Math.abs(aircraft.x - HEADLAND_RUNWAY.centerX);
  const touchdownFpm = Math.round(aircraft.vsi * 196.85); // m/s to feet per minute
  const absFpm = Math.abs(touchdownFpm);
  const rollDeg = Math.abs((aircraft.roll * 180) / Math.PI);

  // Too hard or wing-strike crash on landing
  if (absFpm > 1250 || rollDeg > 28) {
    courseState.crashed = true;
    courseState.crashReason =
      absFpm > 1250
        ? `Hard impact on headland runway (${touchdownFpm} fpm). Flare gently before touchdown.`
        : `Wingtip strike on touchdown (${Math.round(rollDeg)}° bank). Level wings over the threshold.`;
    return null;
  }

  const ringAccuracyPct =
    courseState.ringsCleared > 0 ? Math.round(courseState.ringAccuracySum / courseState.ringsCleared) : 0;
  const smoothnessPct = clamp(courseState.smoothness, 0, 100);
  const smoothnessBonus = Math.round(smoothnessPct * 35);

  const parSec = courseState.course.parTimeSec;
  const timeDelta = Math.max(0, parSec + 18 - courseState.elapsedSec);
  const timeBonus = Math.round(clamp(timeDelta * 95, 250, 2600));

  // Landing quality score based on vertical rate, centerline precision, and wing levelness
  const flareScore = clamp(1 - Math.max(0, absFpm - 140) / 800, 0, 1);
  const alignScore = clamp(1 - centerlineOffsetM / (HEADLAND_RUNWAY.width * 0.55), 0, 1);
  const levelScore = clamp(1 - rollDeg / 22, 0, 1);
  const landingQuality = flareScore * 0.52 + alignScore * 0.33 + levelScore * 0.15;
  const landingBonus = Math.round(800 + landingQuality * 2400);

  const completionRatio = courseState.ringsCleared / Math.max(1, courseState.totalRings);
  const totalScore = courseState.ringScore + smoothnessBonus + timeBonus + landingBonus;

  let grade = 'C';
  let gradeTitle = 'Safe Headland Arrival';
  if (completionRatio >= 0.99 && landingQuality >= 0.78 && smoothnessPct >= 86) {
    grade = 'S';
    gradeTitle = 'Gilded Ace Touchdown';
  } else if (completionRatio >= 0.8 && landingQuality >= 0.6) {
    grade = 'A';
    gradeTitle = 'Master Coastal Approach';
  } else if (completionRatio >= 0.6 && landingQuality >= 0.4) {
    grade = 'B';
    gradeTitle = 'Clean Horizon Landing';
  }

  courseState.score = totalScore;
  courseState.finished = true;
  courseState.results = {
    grade,
    gradeTitle,
    totalScore,
    ringScore: courseState.ringScore,
    ringAccuracyPct,
    ringsCleared: courseState.ringsCleared,
    totalRings: courseState.totalRings,
    smoothnessPct,
    smoothnessBonus,
    timeBonus,
    landingBonus,
    elapsedSec: Number(courseState.elapsedSec.toFixed(1)),
    parTimeSec: parSec,
    touchdownFpm,
    centerlineOffsetM: Number(centerlineOffsetM.toFixed(1)),
    maxGLoad: Number(courseState.maxGLoad.toFixed(2)),
  };

  return courseState.results;
}

/**
 * Returns the active navigation target (next ring, or the headland runway threshold once rings are done).
 */
export function getActiveObjective(courseState) {
  if (courseState.nextRingIndex < courseState.totalRings) {
    const ring = courseState.rings[courseState.nextRingIndex];
    return {
      type: 'ring',
      x: ring.x,
      y: ring.y,
      z: ring.z,
      label: `RING ${courseState.nextRingIndex + 1}/${courseState.totalRings}: ${ring.label}`,
    };
  }
  return {
    type: 'runway',
    x: HEADLAND_RUNWAY.centerX,
    y: HEADLAND_RUNWAY.elevation + 8,
    z: HEADLAND_RUNWAY.startZ + 95,
    label: 'LAND: AURELIA HEADLAND RWY 36',
  };
}
