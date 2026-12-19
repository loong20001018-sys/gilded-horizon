/**
 * Depth-sorted volumetric-looking sunlit coastal cloud bank renderer.
 * Renders multi-layered soft-shaded puffs with molten golden crowns,
 * coral-amber mid-bodies, and twilight teal undersides.
 */

import { projectPoint } from '../math/projection.js';
import { clamp } from '../math/vec3.js';

function rgba(rgb, alpha) {
  return `rgba(${Math.round(rgb[0])},${Math.round(rgb[1])},${Math.round(rgb[2])},${alpha})`;
}

/**
 * Projects and renders all visible cloud banks back-to-front.
 */
export function renderCloudBanks(ctx, camera, cloudBanks, lighting, timeSec) {
  const projectedPuffs = [];
  const { width, height } = camera;

  // Very subtle drift in live gameplay; deterministic for any fixed timeSec
  const driftX = Math.sin(timeSec * 0.04) * 18;

  for (let b = 0; b < cloudBanks.length; b++) {
    const bank = cloudBanks[b];
    for (let i = 0; i < bank.puffs.length; i++) {
      const puff = bank.puffs[i];
      const wx = bank.x + puff.ox + driftX;
      const wy = bank.y + puff.oy;
      const wz = bank.z + puff.oz;
      const p = projectPoint(camera, wx, wy, wz);
      if (!p || p.z < 90 || p.z > 6200) continue;

      const rx = p.scale * puff.rx;
      const ry = p.scale * puff.ry;
      if (p.x + rx * 1.4 < -40 || p.x - rx * 1.4 > width + 40) continue;
      if (p.y + ry * 1.6 < -40 || p.y - ry * 1.6 > height + 40) continue;

      projectedPuffs.push({
        x: p.x,
        y: p.y,
        z: p.z,
        rx: clamp(rx, 8, width * 0.42),
        ry: clamp(ry, 5, height * 0.22),
        shadeBias: puff.shadeBias,
      });
    }
  }

  projectedPuffs.sort((a, b) => b.z - a.z);

  ctx.save();
  for (let i = 0; i < projectedPuffs.length; i++) {
    const puff = projectedPuffs[i];
    const distFade = clamp(1 - (puff.z - 1600) / 4800, 0.22, 0.92);
    const nearFade = clamp((puff.z - 90) / 240, 0, 1);
    const alpha = distFade * nearFade * 0.78;

    ctx.save();
    ctx.translate(puff.x, puff.y);
    ctx.rotate(-camera.roll * 0.85);
    ctx.scale(1, puff.ry / Math.max(1, puff.rx));

    // Shadowed cool-teal volumetric belly
    const bellyGrad = ctx.createRadialGradient(
      puff.rx * 0.08,
      puff.rx * 0.28,
      puff.rx * 0.06,
      0,
      puff.rx * 0.14,
      puff.rx * 1.08
    );
    bellyGrad.addColorStop(0, rgba(lighting.cloudBottom, alpha * 0.85));
    bellyGrad.addColorStop(0.58, rgba(lighting.cloudMid, alpha * 0.55));
    bellyGrad.addColorStop(1, rgba(lighting.cloudBottom, 0));
    ctx.fillStyle = bellyGrad;
    ctx.beginPath();
    ctx.arc(0, puff.rx * 0.12, puff.rx * 1.08, 0, Math.PI * 2);
    ctx.fill();

    // Warm sunlit golden-amber crown shifted toward sun side (upper-left)
    const crownGrad = ctx.createRadialGradient(
      -puff.rx * 0.24,
      -puff.rx * 0.26,
      puff.rx * 0.04,
      -puff.rx * 0.1,
      -puff.rx * 0.12,
      puff.rx * 0.92
    );
    crownGrad.addColorStop(0, rgba(lighting.cloudTop, alpha * (0.78 + puff.shadeBias * 0.2)));
    crownGrad.addColorStop(0.45, rgba(lighting.cloudMid, alpha * 0.62));
    crownGrad.addColorStop(1, rgba(lighting.cloudMid, 0));
    ctx.fillStyle = crownGrad;
    ctx.beginPath();
    ctx.arc(-puff.rx * 0.06, -puff.rx * 0.08, puff.rx * 0.92, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
  ctx.restore();
}
