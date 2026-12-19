/**
 * Perspective glittering ocean renderer with tilted horizon sea gradient,
 * golden sun-path specular water reflections, and subtle perspective wave swells.
 */

import { projectPoint } from '../math/projection.js';
import { clamp } from '../math/vec3.js';

/**
 * Renders the ocean surface below the horizon, perspective swells, and glittering sun-path sparkles.
 */
export function renderGlitteringSea(ctx, camera, lighting, horizon, sunProj, timeSec) {
  const { width, height } = camera;
  const diag = Math.hypot(width, height) * 1.45;

  ctx.save();
  ctx.translate(horizon.x, horizon.y);
  ctx.rotate(horizon.angle);

  // Ocean base gradient from warm sunlit horizon to deep saturated coastal teal
  const seaGrad = ctx.createLinearGradient(0, 0, 0, height * 0.95);
  seaGrad.addColorStop(0.0, lighting.seaHorizon);
  seaGrad.addColorStop(0.14, lighting.seaMid);
  seaGrad.addColorStop(0.58, lighting.seaDeep);
  seaGrad.addColorStop(1.0, '#041a24');
  ctx.fillStyle = seaGrad;
  ctx.fillRect(-diag, -2, diag * 2, diag);

  // Subtle horizontal atmospheric water reflection bands near the horizon
  const shimmerBand = ctx.createLinearGradient(0, 0, 0, height * 0.16);
  shimmerBand.addColorStop(0, lighting.horizonBand);
  shimmerBand.addColorStop(1, 'rgba(255, 180, 90, 0)');
  ctx.fillStyle = shimmerBand;
  ctx.fillRect(-diag, 0, diag * 2, height * 0.16);

  // Golden sun-path glitter column directly beneath the sun azimuth
  if (sunProj) {
    // Transform sun screen position into horizon-aligned coordinates
    const dx = sunProj.x - horizon.x;
    const dy = sunProj.y - horizon.y;
    const cosA = Math.cos(-horizon.angle);
    const sinA = Math.sin(-horizon.angle);
    const localSunX = dx * cosA - dy * sinA;

    // Soft molten reflection column across the waves
    const colGrad = ctx.createLinearGradient(localSunX, 0, localSunX, height * 0.72);
    colGrad.addColorStop(0, 'rgba(255, 224, 138, 0.52)');
    colGrad.addColorStop(0.28, 'rgba(255, 184, 86, 0.24)');
    colGrad.addColorStop(0.75, 'rgba(255, 164, 72, 0.06)');
    colGrad.addColorStop(1, 'rgba(255, 164, 72, 0)');

    ctx.fillStyle = colGrad;
    ctx.beginPath();
    ctx.moveTo(localSunX - width * 0.045, 0);
    ctx.lineTo(localSunX + width * 0.045, 0);
    ctx.lineTo(localSunX + width * 0.28, height * 0.78);
    ctx.lineTo(localSunX - width * 0.28, height * 0.78);
    ctx.closePath();
    ctx.fill();

    // Crisp individual glittering water specular ribbons tapering toward horizon
    ctx.fillStyle = lighting.seaGlint;
    const glintRows = 56;
    for (let i = 0; i < glintRows; i++) {
      const t = (i + 0.5) / glintRows;
      // Non-linear perspective spacing (denser near horizon)
      const depthCurve = t * t;
      const y = 3 + depthCurve * height * 0.68;
      const spread = width * (0.032 + depthCurve * 0.22);
      const count = 3 + Math.floor((1 - t) * 4);
      const ribH = 1.1 + depthCurve * 3.1;

      for (let j = 0; j < count; j++) {
        // Deterministic wave phase using timeSec
        const seed = i * 19.37 + j * 47.13;
        const waveShift = Math.sin(seed + timeSec * (1.2 + (i % 4) * 0.25)) * 0.85;
        const gx = localSunX + waveShift * spread;
        const gw = (8 + (1 - Math.abs(waveShift)) * 34) * (0.35 + depthCurve * 1.15);
        const alpha = clamp((0.88 - Math.abs(waveShift) * 0.68) * (0.38 + (1 - t) * 0.58), 0.08, 0.92);
        ctx.globalAlpha = alpha;
        ctx.fillRect(gx - gw * 0.5, y, gw, ribH);
      }
    }
    ctx.globalAlpha = 1;
  }

  // Subtle golden-teal ocean swell highlights across the wider sea
  ctx.strokeStyle = 'rgba(130, 214, 216, 0.09)';
  ctx.lineWidth = 1.1;
  for (let i = 0; i < 18; i++) {
    const t = (i + 1) / 18;
    const y = 10 + t * t * height * 0.75;
    const offset = ((timeSec * 36 * (0.3 + t)) % 180) - 90;
    ctx.beginPath();
    ctx.moveTo(-diag * 0.6 + offset, y);
    ctx.lineTo(diag * 0.6 + offset, y);
    ctx.stroke();
  }

  ctx.restore();

  // Subtle projected coastal surf foam glints along the western shoreline
  renderCoastalSurf(ctx, camera, lighting, timeSec);
}

function renderCoastalSurf(ctx, camera, lighting, timeSec) {
  const startZ = Math.max(0, Math.floor((camera.pos.z - 150) / 120) * 120);
  const endZ = camera.pos.z + 2400;

  ctx.save();
  ctx.fillStyle = lighting.seaFoam;
  for (let z = startZ; z <= endZ; z += 120) {
    // Soft foam swells around Cape Aurelia and offshore sea stacks
    const pulse = 0.5 + 0.5 * Math.sin(timeSec * 1.6 + z * 0.015);
    const waveX = 12 + Math.sin(z * 0.00145) * 85 - 22;
    const p = projectPoint(camera, waveX, 0.8, z);
    if (!p || p.z > 2400 || p.x < -80 || p.x > camera.width + 80) continue;
    const w = clamp(p.scale * (22 + pulse * 10), 2, 42);
    const h = clamp(p.scale * 2.4, 0.8, 3.6);
    ctx.globalAlpha = clamp(1 - p.z / 2400, 0.1, 0.55) * (0.6 + pulse * 0.4);
    ctx.fillRect(p.x - w * 0.5, p.y - h * 0.5, w, h);
  }
  ctx.restore();
}
