/**
 * Golden-hour sky dome, stars, low sun disc with multi-layered lens glow & anamorphic flares,
 * and distant layered mountain ridge silhouettes in atmospheric haze.
 */

import { projectDirection, getHorizonScreenLine } from '../math/projection.js';
import { createSeededRandom, clamp } from '../math/vec3.js';

const STAR_FIELD = (() => {
  const rand = createSeededRandom(90421);
  const stars = [];
  for (let i = 0; i < 110; i++) {
    const az = rand() * Math.PI * 2;
    const el = 0.08 + rand() * 0.85;
    stars.push({
      dir: {
        x: Math.sin(az) * Math.cos(el),
        y: Math.sin(el),
        z: Math.cos(az) * Math.cos(el),
      },
      size: 0.9 + rand() * 1.6,
      brightness: 0.45 + rand() * 0.55,
    });
  }
  return stars;
})();

function rgbStr(rgb, alpha = 1) {
  return alpha >= 1
    ? `rgb(${Math.round(rgb[0])},${Math.round(rgb[1])},${Math.round(rgb[2])})`
    : `rgba(${Math.round(rgb[0])},${Math.round(rgb[1])},${Math.round(rgb[2])},${alpha})`;
}

/**
 * Renders the tilted sky gradient, stars, low sun with lens glow, and distant hazy mountain ridges.
 */
export function renderSkyAndHorizon(ctx, camera, lighting) {
  const { width, height } = camera;
  const horizon = getHorizonScreenLine(camera);
  const diag = Math.hypot(width, height) * 1.45;

  ctx.save();
  ctx.translate(horizon.x, horizon.y);
  ctx.rotate(horizon.angle);

  // Sky gradient above the horizon line
  const skyHeight = diag * 0.68;
  const skyGrad = ctx.createLinearGradient(0, -skyHeight, 0, 12);
  for (let i = 0; i < lighting.skyStops.length; i++) {
    const stop = lighting.skyStops[i];
    skyGrad.addColorStop(stop.pos, stop.color);
  }
  ctx.fillStyle = skyGrad;
  ctx.fillRect(-diag, -diag, diag * 2, diag + 16);

  // Warm atmospheric glow band kissing the horizon
  const bandGrad = ctx.createLinearGradient(0, -height * 0.24, 0, height * 0.06);
  bandGrad.addColorStop(0, 'rgba(255, 190, 96, 0)');
  bandGrad.addColorStop(0.75, lighting.horizonBand);
  bandGrad.addColorStop(1, 'rgba(255, 190, 96, 0)');
  ctx.fillStyle = bandGrad;
  ctx.fillRect(-diag, -height * 0.24, diag * 2, height * 0.3);

  ctx.restore();

  // Subtle upper-sky stars in dusk / dawn / night
  if (lighting.starAlpha > 0.02) {
    ctx.save();
    for (let i = 0; i < STAR_FIELD.length; i++) {
      const star = STAR_FIELD[i];
      const p = projectDirection(camera, star.dir);
      if (!p || p.x < -10 || p.x > width + 10 || p.y < -10 || p.y > height * 0.65) continue;
      ctx.fillStyle = `rgba(255, 246, 224, ${lighting.starAlpha * star.brightness})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, star.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Sun / Moon disc & multi-layered golden lens glow
  const sunProj = projectDirection(camera, lighting.sunDir);
  if (sunProj) {
    renderSunGlow(ctx, sunProj, camera, lighting);
  }

  // Layered distant coastal mountain ranges along the Eastern & Northern horizon in atmospheric haze
  renderDistantRidges(ctx, camera, lighting, horizon);

  return { horizon, sunProj };
}

function renderSunGlow(ctx, sunProj, camera, lighting) {
  const { width, height } = camera;
  const sx = sunProj.x;
  const sy = sunProj.y;
  const baseRadius = Math.min(width, height) * 0.042;

  ctx.save();

  // Wide atmospheric sunset bloom
  const wideR = baseRadius * 11.5;
  const wideGrad = ctx.createRadialGradient(sx, sy, baseRadius * 0.4, sx, sy, wideR);
  wideGrad.addColorStop(0, lighting.sunGlowMid);
  wideGrad.addColorStop(0.32, lighting.sunGlowOuter);
  wideGrad.addColorStop(1, 'rgba(255, 140, 48, 0)');
  ctx.fillStyle = wideGrad;
  ctx.beginPath();
  ctx.arc(sx, sy, wideR, 0, Math.PI * 2);
  ctx.fill();

  // Warm horizontal anamorphic lens streak
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const streakW = width * 0.42;
  const streakH = baseRadius * 0.72;
  const streakGrad = ctx.createRadialGradient(sx, sy, 2, sx, sy, streakW * 0.5);
  streakGrad.addColorStop(0, lighting.sunFlareTint);
  streakGrad.addColorStop(0.5, 'rgba(255, 184, 82, 0.08)');
  streakGrad.addColorStop(1, 'rgba(255, 184, 82, 0)');
  ctx.fillStyle = streakGrad;
  ctx.beginPath();
  ctx.ellipse(sx, sy, streakW * 0.5, streakH, -camera.roll, 0, Math.PI * 2);
  ctx.fill();

  // Subtle diagonal lens flare bokeh ghosts toward screen center
  const dx = camera.cx - sx;
  const dy = camera.cy - sy;
  const ghosts = [
    { t: 0.42, r: baseRadius * 0.65, a: 0.14 },
    { t: 0.76, r: baseRadius * 1.15, a: 0.1 },
    { t: 1.18, r: baseRadius * 0.48, a: 0.12 },
  ];
  for (let i = 0; i < ghosts.length; i++) {
    const g = ghosts[i];
    const gx = sx + dx * g.t;
    const gy = sy + dy * g.t;
    const gGrad = ctx.createRadialGradient(gx, gy, 0, gx, gy, g.r);
    gGrad.addColorStop(0, `rgba(255, 224, 152, ${g.a})`);
    gGrad.addColorStop(0.7, `rgba(244, 156, 72, ${g.a * 0.45})`);
    gGrad.addColorStop(1, 'rgba(244, 156, 72, 0)');
    ctx.fillStyle = gGrad;
    ctx.beginPath();
    ctx.arc(gx, gy, g.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Inner golden corona & blazing sun disc
  const coronaGrad = ctx.createRadialGradient(sx, sy, baseRadius * 0.25, sx, sy, baseRadius * 2.4);
  coronaGrad.addColorStop(0, lighting.sunGlowCore);
  coronaGrad.addColorStop(0.45, lighting.sunGlowMid);
  coronaGrad.addColorStop(1, 'rgba(255, 190, 90, 0)');
  ctx.fillStyle = coronaGrad;
  ctx.beginPath();
  ctx.arc(sx, sy, baseRadius * 2.4, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = lighting.sunGlowCore;
  ctx.beginPath();
  ctx.arc(sx, sy, baseRadius * 0.76, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

/**
 * Draws 3 atmospheric mountain ridge silhouettes anchored in world azimuth so they track
 * yaw, pitch, and roll seamlessly behind the 3D terrain mesh.
 */
function renderDistantRidges(ctx, camera, lighting, horizon) {
  const { width, height } = camera;
  const diag = Math.hypot(width, height) * 1.35;

  const layers = [
    { color: lighting.distantRidgeFar, haze: 0.62, amp: height * 0.145, freq: 1.9, phase: 0.4, minAz: -0.18, maxAz: 2.35 },
    { color: lighting.distantRidgeMid, haze: 0.42, amp: height * 0.11, freq: 2.6, phase: 1.7, minAz: -0.05, maxAz: 2.45 },
    { color: lighting.distantRidgeNear, haze: 0.22, amp: height * 0.078, freq: 3.4, phase: 2.9, minAz: 0.06, maxAz: 2.55 },
  ];

  ctx.save();
  ctx.translate(horizon.x, horizon.y);
  ctx.rotate(horizon.angle);

  const steps = 72;
  const spanX = diag * 1.5;

  for (let l = 0; l < layers.length; l++) {
    const layer = layers[l];
    const r = layer.color[0] * (1 - layer.haze) + lighting.fogColor[0] * layer.haze;
    const g = layer.color[1] * (1 - layer.haze) + lighting.fogColor[1] * layer.haze;
    const b = layer.color[2] * (1 - layer.haze) + lighting.fogColor[2] * layer.haze;

    ctx.beginPath();
    ctx.moveTo(-spanX * 0.5, 16);

    for (let i = 0; i <= steps; i++) {
      const sx = -spanX * 0.5 + (i / steps) * spanX;
      // Convert horizontal screen offset to approximate world azimuth angle
      const relAz = Math.atan2(sx, camera.focal);
      const worldAz = camera.yaw + relAz;
      // Mountains rise primarily on the East/Northeast inland side (worldAz > -0.15)
      const normAz = ((worldAz + Math.PI) % (Math.PI * 2)) - Math.PI;
      const inlandMask = clamp((normAz - layer.minAz) / 0.48, 0, 1) * clamp((layer.maxAz - normAz) / 0.55, 0, 1);

      const wave =
        0.5 +
        0.3 * Math.sin(worldAz * layer.freq * 3.1 + layer.phase) +
        0.22 * Math.cos(worldAz * layer.freq * 6.3 - layer.phase * 1.4) +
        0.12 * Math.sin(worldAz * layer.freq * 11.7 + l * 2.1);

      const ridgeH = Math.max(0, wave * layer.amp * inlandMask);
      ctx.lineTo(sx, 2 - ridgeH);
    }

    ctx.lineTo(spanX * 0.5, 16);
    ctx.closePath();

    const grad = ctx.createLinearGradient(0, -layer.amp, 0, 12);
    grad.addColorStop(0, rgbStr([r * 1.08, g * 1.04, b * 0.98], 0.94));
    grad.addColorStop(1, rgbStr(lighting.fogColor, 0.78));
    ctx.fillStyle = grad;
    ctx.fill();
  }

  ctx.restore();
}
