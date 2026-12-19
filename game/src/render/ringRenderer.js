/**
 * Glowing 3D amber target ring renderer.
 * Projects true 3D circular hoops in world space with molten gold bloom halos,
 * brass mounting brackets, active-ring pulsing chevrons, and subtle slalom guide beads.
 */

import { projectPoint } from '../math/projection.js';
import { clamp } from '../math/vec3.js';

/**
 * Renders all course rings sorted far-to-near plus luminous guide beads between upcoming rings.
 */
export function renderCourseRings(ctx, camera, courseState, timeSec) {
  const rings = courseState.rings;
  const activeIdx = courseState.nextRingIndex;

  // Draw subtle golden aerial guide beads leading from active ring to subsequent rings
  ctx.save();
  for (let i = activeIdx; i < rings.length - 1; i++) {
    const a = rings[i];
    const b = rings[i + 1];
    const steps = 6;
    for (let s = 1; s < steps; s++) {
      const t = s / steps;
      const wx = a.x + (b.x - a.x) * t;
      const wy = a.y + (b.y - a.y) * t;
      const wz = a.z + (b.z - a.z) * t;
      const p = projectPoint(camera, wx, wy, wz);
      if (!p || p.z < 30 || p.z > 2800) continue;
      const rad = clamp(p.scale * 2.2, 1.4, 5.2);
      ctx.fillStyle = i === activeIdx ? 'rgba(255, 214, 112, 0.62)' : 'rgba(255, 190, 88, 0.32)';
      ctx.beginPath();
      ctx.arc(p.x, p.y, rad, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  // Sort rings far-to-near
  const sortable = rings
    .map((ring, idx) => {
      const center = projectPoint(camera, ring.x, ring.y, ring.z);
      return { ring, idx, center };
    })
    .filter((item) => item.center && item.center.z > 12 && item.center.z < 3600)
    .sort((a, b) => b.center.z - a.center.z);

  for (let i = 0; i < sortable.length; i++) {
    const { ring, idx, center } = sortable[i];
    const isActive = idx === activeIdx;
    const isCleared = ring.cleared;
    drawSingleRing(ctx, camera, ring, center, isActive, isCleared, timeSec);
  }
}

function drawSingleRing(ctx, camera, ring, center, isActive, isCleared, timeSec) {
  const segments = 32;
  const outerPts = [];
  const innerPts = [];
  const rimWidth = ring.radius * (isActive ? 0.13 : 0.1);
  const innerR = ring.radius - rimWidth;

  for (let s = 0; s <= segments; s++) {
    const ang = (s / segments) * Math.PI * 2;
    const cos = Math.cos(ang);
    const sin = Math.sin(ang);
    const po = projectPoint(camera, ring.x + cos * ring.radius, ring.y + sin * ring.radius, ring.z);
    const pi = projectPoint(camera, ring.x + cos * innerR, ring.y + sin * innerR, ring.z);
    if (!po || !pi) return;
    outerPts.push(po);
    innerPts.push(pi);
  }

  const pulse = isActive ? 0.88 + 0.12 * Math.sin(timeSec * 4.5) : 0.72;
  const strokeThickness = clamp(center.scale * ring.radius * (isActive ? 0.16 : 0.12), 2.2, 22);
  const alpha = isCleared ? 0.22 : isActive ? 1.0 : clamp(0.75 - center.z / 3800, 0.28, 0.75);

  ctx.save();
  ctx.globalAlpha = alpha;

  // Soft golden-amber radial halo glow behind active & upcoming rings
  if (!isCleared) {
    const screenR = clamp(center.scale * ring.radius, 8, camera.width * 0.48);
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const halo = ctx.createRadialGradient(center.x, center.y, screenR * 0.55, center.x, center.y, screenR * 1.48);
    halo.addColorStop(0, 'rgba(255, 194, 72, 0)');
    halo.addColorStop(0.55, isActive ? `rgba(255, 184, 58, ${0.42 * pulse})` : 'rgba(255, 168, 52, 0.18)');
    halo.addColorStop(1, 'rgba(255, 130, 32, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(center.x, center.y, screenR * 1.48, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Outer molten-amber glow pass
  ctx.beginPath();
  for (let s = 0; s <= segments; s++) {
    const p = outerPts[s];
    if (s === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  }
  ctx.closePath();
  ctx.strokeStyle = isCleared
    ? 'rgba(116, 226, 184, 0.65)'
    : isActive
      ? `rgba(255, 152, 34, ${0.85 * pulse})`
      : 'rgba(242, 156, 48, 0.68)';
  ctx.lineWidth = strokeThickness * 1.55;
  ctx.stroke();

  // Mid burnished brass torus body
  ctx.strokeStyle = isCleared ? '#7fe8bc' : isActive ? '#ffc442' : '#e09b32';
  ctx.lineWidth = strokeThickness * 0.9;
  ctx.stroke();

  // Blazing sunlit cream-gold core rim
  ctx.strokeStyle = isCleared ? '#d8fff0' : isActive ? '#fff8d4' : '#ffe194';
  ctx.lineWidth = Math.max(1.4, strokeThickness * 0.34);
  ctx.stroke();

  // Crisp inner brass wire accent
  ctx.beginPath();
  for (let s = 0; s <= segments; s++) {
    const p = innerPts[s];
    if (s === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  }
  ctx.closePath();
  ctx.strokeStyle = isCleared ? 'rgba(140, 240, 198, 0.5)' : 'rgba(130, 74, 16, 0.65)';
  ctx.lineWidth = Math.max(1, strokeThickness * 0.18);
  ctx.stroke();

  // 4 Art-Deco cardinal brass brackets & glowing inward chevrons on the active target ring
  if (isActive && !isCleared) {
    const cardinals = [0, Math.PI * 0.5, Math.PI, Math.PI * 1.5];
    for (let c = 0; c < cardinals.length; c++) {
      const ang = cardinals[c];
      const pOuter = projectPoint(
        camera,
        ring.x + Math.cos(ang) * (ring.radius * 1.18),
        ring.y + Math.sin(ang) * (ring.radius * 1.18),
        ring.z
      );
      const pTip = projectPoint(
        camera,
        ring.x + Math.cos(ang) * (ring.radius * 0.84),
        ring.y + Math.sin(ang) * (ring.radius * 0.84),
        ring.z
      );
      if (!pOuter || !pTip) continue;
      ctx.strokeStyle = '#fff5c8';
      ctx.lineWidth = clamp(strokeThickness * 0.42, 1.8, 5);
      ctx.beginPath();
      ctx.moveTo(pOuter.x, pOuter.y);
      ctx.lineTo(pTip.x, pTip.y);
      ctx.stroke();
    }
  }

  ctx.restore();
}
