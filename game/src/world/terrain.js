/**
 * Analytical 3D coastal heightfield terrain with headland runway plateau,
 * Port Solis sheltered harbour cove, Cape Aurelia lighthouse promontory,
 * offshore sea stacks, layered inland mountain ridges, surface normals,
 * and directional shadow raymarching.
 */

import { clamp, lerp, smoothstep, normalize3 } from '../math/vec3.js';
import { HEADLAND_RUNWAY, CAPE_LIGHTHOUSE, SEA_STACKS } from '../data/landmarks.js';

function ridgeWave(x, z) {
  const n1 = Math.sin(x * 0.0022 + z * 0.0017) * Math.cos(z * 0.0024 - x * 0.0009);
  const n2 = Math.sin(x * 0.0051 - z * 0.0038 + 1.4) * 0.5;
  const n3 = Math.cos(x * 0.0108 + z * 0.0094 + 2.7) * 0.24;
  const ridged = 1 - Math.abs(Math.sin(x * 0.0031 + z * 0.0023 + 0.6));
  return n1 * 0.45 + n2 * 0.3 + n3 * 0.15 + ridged * ridged * 0.55;
}

/**
 * Returns approximate X coordinate of the main shoreline at world Z.
 * West of shoreline (x < coastX) is open sea; East is cliffs and mountain ridges.
 */
export function getCoastlineX(z) {
  let coast =
    18 +
    Math.sin(z * 0.00145) * 85 +
    Math.cos(z * 0.0031 + 0.7) * 42 +
    Math.sin(z * 0.00065 - 0.5) * 65;

  // Sheltered cove around Port Solis Harbour (z ~ 1340)
  const harbourDist = Math.abs(z - 1340);
  if (harbourDist < 340) {
    const cove = 1 - smoothstep(40, 340, harbourDist);
    coast = lerp(coast, 118, cove * 0.85);
  }

  // Slight inward sweep before the headland so the peninsula juts dramatically
  const approachBay = Math.abs(z - 2660);
  if (approachBay < 360) {
    const bay = 1 - smoothstep(60, 360, approachBay);
    coast += bay * 85;
  }

  return coast;
}

/**
 * Evaluates terrain elevation (meters above sea level) at world (x, z).
 * Values <= 0 represent ocean water.
 */
export function getTerrainHeight(x, z) {
  const coastX = getCoastlineX(z);
  const inland = x - coastX;

  // Base mainland coastal cliffs and layered mountain ridges
  let h = -12;
  if (inland > -95) {
    const shoreRamp = smoothstep(-50, 95, inland);
    const cliffStep = smoothstep(5, 165, inland) * 78;
    const midMountains = smoothstep(140, 950, inland) * 235;
    const highRidges = smoothstep(550, 2100, inland) * 320;
    const detail = ridgeWave(x, z);
    const coastalSlope = shoreRamp * (18 + detail * 28);
    h = -10 + coastalSlope + cliffStep * (0.55 + detail * 0.52) + midMountains * (0.48 + detail * 0.65) + highRidges * (0.42 + detail * 0.72);
  }

  // Gently sloped harbour terrace around Port Solis (x ~ 115..250, z ~ 1200..1480)
  const hx = (x - 165) / 115;
  const hz = (z - 1340) / 165;
  const hDist = Math.hypot(hx, hz);
  if (hDist < 1.35) {
    const terraceBlend = 1 - smoothstep(0.45, 1.35, hDist);
    const terraceTarget = clamp((x - 108) * 0.24, -4, 32);
    h = lerp(h, terraceTarget, terraceBlend * 0.88);
  }

  // Cape Aurelia Lighthouse promontory jutting into the sea (x: -185, z: 2150)
  const lhDx = (x - CAPE_LIGHTHOUSE.x) / 112;
  const lhDz = (z - CAPE_LIGHTHOUSE.z) / 140;
  const lhDist = Math.hypot(lhDx, lhDz);
  if (lhDist < 1.35) {
    const promFactor = 1 - smoothstep(0.28, 1.25, lhDist);
    const crag = Math.sin(x * 0.045) * Math.cos(z * 0.045) * 4.5 * (1 - promFactor);
    const promHeight = 58 * promFactor + crag - 6 * (1 - promFactor);
    if (promHeight > h) h = lerp(h, promHeight, smoothstep(0.0, 0.45, promFactor));
    if (lhDist < 0.36) {
      h = lerp(h, 58, 1 - smoothstep(0.2, 0.36, lhDist));
    }
  }

  // Offshore Sea Stacks
  for (let i = 0; i < SEA_STACKS.length; i++) {
    const stack = SEA_STACKS[i];
    const sd = Math.hypot(x - stack.x, z - stack.z) / stack.radius;
    if (sd < 1.35) {
      const profile = Math.pow(1 - smoothstep(0.05, 1.28, sd), 0.72);
      const crag = 1 + 0.16 * Math.sin(x * 0.055 + i) * Math.cos(z * 0.055 - i);
      const stackH = stack.height * profile * crag - 8 * (1 - profile);
      if (stackH > h) h = stackH;
    }
  }

  // Aurelia Headland Runway Plateau (flat cliffside airstrip at Y = 62m)
  const rwCx = HEADLAND_RUNWAY.centerX;
  const rwMidZ = (HEADLAND_RUNWAY.startZ + HEADLAND_RUNWAY.endZ) * 0.5;
  const rwHalfW = HEADLAND_RUNWAY.width * 0.5 + 48;
  const rwHalfL = HEADLAND_RUNWAY.length * 0.5 + 105;

  const dxRw = Math.max(0, Math.abs(x - rwCx) - rwHalfW);
  const dzRw = Math.max(0, Math.abs(z - rwMidZ) - rwHalfL);
  const edgeDist = Math.hypot(dxRw, dzRw);

  if (edgeDist < 220) {
    const flatBlend = 1 - smoothstep(0, 48, edgeDist);
    const cliffBlend = 1 - smoothstep(18, 220, edgeDist);
    const headlandH = HEADLAND_RUNWAY.elevation * cliffBlend - 10 * (1 - cliffBlend);
    const merged = Math.max(h, headlandH);
    h = lerp(merged, HEADLAND_RUNWAY.elevation, flatBlend);
  }

  return h;
}

/**
 * Computes unit terrain surface normal via central finite differences.
 */
export function getTerrainNormal(x, z, step = 14) {
  const hL = Math.max(0, getTerrainHeight(x - step, z));
  const hR = Math.max(0, getTerrainHeight(x + step, z));
  const hD = Math.max(0, getTerrainHeight(x, z - step));
  const hU = Math.max(0, getTerrainHeight(x, z + step));
  return normalize3({
    x: hL - hR,
    y: step * 2,
    z: hD - hU,
  });
}

/**
 * Fast directional shadow factor [0 = full shadow, 1 = full sun] by marching toward sunDir.
 * Produces dramatic long golden-hour terrain shadows across coastal valleys.
 */
export function getTerrainShadow(x, y, z, sunDir) {
  if (y <= 0.5) return 1.0;
  const steps = [75, 190, 380, 680];
  let shadow = 1.0;
  for (let i = 0; i < steps.length; i++) {
    const dist = steps[i];
    const sx = x + sunDir.x * dist;
    const sy = y + sunDir.y * dist;
    const sz = z + sunDir.z * dist;
    const terrainY = getTerrainHeight(sx, sz);
    const diff = terrainY - sy;
    if (diff > 2) {
      shadow = Math.min(shadow, clamp(1 - diff / 42, 0.12, 1.0));
    }
  }
  return shadow;
}

/**
 * Determines if world (x, z) lies directly on the paved Aurelia Headland Runway deck.
 */
export function isOnHeadlandRunway(x, z, margin = 0) {
  return (
    Math.abs(x - HEADLAND_RUNWAY.centerX) <= HEADLAND_RUNWAY.width * 0.5 + margin &&
    z >= HEADLAND_RUNWAY.startZ - margin &&
    z <= HEADLAND_RUNWAY.endZ + margin
  );
}
