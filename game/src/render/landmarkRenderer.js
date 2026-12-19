/**
 * 3D coastal landmark renderer:
 * - Aurelia Headland Runway (asphalt strip, threshold piano keys, centerline, edge & PAPI lights, hangar, windsock)
 * - Cape Aurelia Lighthouse (red-and-ivory striped tower, brass lantern room, sweeping volumetric beam)
 * - Port Solis Harbour Town (stone breakwater, pier, terracotta-roofed stucco houses, bell tower, sailboats)
 */

import { toCameraSpace, clipPolygonNear, projectCameraPoint, projectPoint } from '../math/projection.js';
import { HEADLAND_RUNWAY, CAPE_LIGHTHOUSE, PORT_SOLIS_HARBOUR } from '../data/landmarks.js';
import { getTerrainHeight } from '../world/terrain.js';
import { clamp } from '../math/vec3.js';

function drawWorldPoly(ctx, camera, worldPts, fillStyle, strokeStyle = null, lineWidth = 1) {
  const camPts = worldPts.map((pt) => toCameraSpace(camera, pt.x, pt.y, pt.z));
  if (camPts.every((p) => p.z < 2.0)) return null;
  const clipped = clipPolygonNear(camPts, 2.2);
  if (clipped.length < 3) return null;
  const pts2d = clipped.map((p) => projectCameraPoint(camera, p));

  ctx.beginPath();
  ctx.moveTo(pts2d[0].x, pts2d[0].y);
  for (let i = 1; i < pts2d.length; i++) {
    ctx.lineTo(pts2d[i].x, pts2d[i].y);
  }
  ctx.closePath();
  if (fillStyle) {
    ctx.fillStyle = fillStyle;
    ctx.fill();
  }
  if (strokeStyle) {
    ctx.strokeStyle = strokeStyle;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
  return pts2d;
}

function drawWorldBox(ctx, camera, cx, baseY, cz, w, h, d, colors) {
  const hw = w * 0.5;
  const hd = d * 0.5;
  const y0 = baseY;
  const y1 = baseY + h;

  const corners = [
    { x: cx - hw, y: y0, z: cz - hd }, // 0 SW bottom
    { x: cx + hw, y: y0, z: cz - hd }, // 1 SE bottom
    { x: cx + hw, y: y0, z: cz + hd }, // 2 NE bottom
    { x: cx - hw, y: y0, z: cz + hd }, // 3 NW bottom
    { x: cx - hw, y: y1, z: cz - hd }, // 4 SW top
    { x: cx + hw, y: y1, z: cz - hd }, // 5 SE top
    { x: cx + hw, y: y1, z: cz + hd }, // 6 NE top
    { x: cx - hw, y: y1, z: cz + hd }, // 7 NW top
  ];

  const faces = [
    { idx: [0, 1, 5, 4], color: colors.south },
    { idx: [2, 3, 7, 6], color: colors.north },
    { idx: [3, 0, 4, 7], color: colors.west },
    { idx: [1, 2, 6, 5], color: colors.east },
    { idx: [4, 5, 6, 7], color: colors.roof },
  ];

  const sortable = faces.map((f) => {
    const pts = f.idx.map((k) => corners[k]);
    let depth = 0;
    for (let i = 0; i < pts.length; i++) {
      depth += toCameraSpace(camera, pts[i].x, pts[i].y, pts[i].z).z;
    }
    return { pts, color: f.color, depth: depth / pts.length };
  });

  sortable.sort((a, b) => b.depth - a.depth);
  for (let i = 0; i < sortable.length; i++) {
    drawWorldPoly(ctx, camera, sortable[i].pts, sortable[i].color);
  }
}

/**
 * Renders all coastal landmarks sorted back-to-front relative to the camera.
 */
export function renderCoastalLandmarks(ctx, camera, lighting, timeSec) {
  const items = [
    {
      depth: toCameraSpace(camera, HEADLAND_RUNWAY.centerX, HEADLAND_RUNWAY.elevation, (HEADLAND_RUNWAY.startZ + HEADLAND_RUNWAY.endZ) * 0.5).z,
      render: () => renderHeadlandRunway(ctx, camera, lighting, timeSec),
    },
    {
      depth: toCameraSpace(camera, CAPE_LIGHTHOUSE.x, 70, CAPE_LIGHTHOUSE.z).z,
      render: () => renderCapeLighthouse(ctx, camera, lighting, timeSec),
    },
    {
      depth: toCameraSpace(camera, PORT_SOLIS_HARBOUR.centerX, 12, PORT_SOLIS_HARBOUR.centerZ).z,
      render: () => renderPortSolisHarbour(ctx, camera, lighting, timeSec),
    },
  ];

  items.sort((a, b) => b.depth - a.depth);
  for (let i = 0; i < items.length; i++) {
    if (items[i].depth > -450 && items[i].depth < 4200) {
      items[i].render();
    }
  }
}

function renderHeadlandRunway(ctx, camera, lighting, timeSec) {
  const rw = HEADLAND_RUNWAY;
  const y = rw.elevation + 0.55;
  const hw = rw.width * 0.5;

  // Warm limestone shoulder apron
  drawWorldPoly(
    ctx,
    camera,
    [
      { x: rw.centerX - hw - 11, y: y - 0.15, z: rw.startZ - 14 },
      { x: rw.centerX + hw + 11, y: y - 0.15, z: rw.startZ - 14 },
      { x: rw.centerX + hw + 11, y: y - 0.15, z: rw.endZ + 14 },
      { x: rw.centerX - hw - 11, y: y - 0.15, z: rw.endZ + 14 },
    ],
    '#5e543f'
  );

  // Dark charcoal-slate asphalt runway deck
  drawWorldPoly(
    ctx,
    camera,
    [
      { x: rw.centerX - hw, y, z: rw.startZ },
      { x: rw.centerX + hw, y, z: rw.startZ },
      { x: rw.centerX + hw, y, z: rw.endZ },
      { x: rw.centerX - hw, y, z: rw.endZ },
    ],
    '#1b232a',
    'rgba(246, 226, 178, 0.55)',
    1.1
  );

  // Crisp ivory threshold piano keys (South approach end)
  for (let k = -3; k <= 3; k++) {
    if (k === 0) continue;
    const sx = rw.centerX + k * 6.2;
    drawWorldPoly(
      ctx,
      camera,
      [
        { x: sx - 1.9, y: y + 0.15, z: rw.startZ + 10 },
        { x: sx + 1.9, y: y + 0.15, z: rw.startZ + 10 },
        { x: sx + 1.9, y: y + 0.15, z: rw.startZ + 44 },
        { x: sx - 1.9, y: y + 0.15, z: rw.startZ + 44 },
      ],
      '#f6ecd2'
    );
  }

  // Dashed ivory centerline stripes
  for (let z = rw.startZ + 72; z < rw.endZ - 50; z += 56) {
    drawWorldPoly(
      ctx,
      camera,
      [
        { x: rw.centerX - 1.4, y: y + 0.15, z },
        { x: rw.centerX + 1.4, y: y + 0.15, z },
        { x: rw.centerX + 1.4, y: y + 0.15, z: z + 26 },
        { x: rw.centerX - 1.4, y: y + 0.15, z: z + 26 },
      ],
      '#f7e6ba'
    );
  }

  // Glowing golden-amber runway edge lights & green threshold lamps
  const lightBoost = lighting.runwayLightBoost;
  ctx.save();
  for (let z = rw.startZ; z <= rw.endZ; z += 76) {
    const isThreshold = z <= rw.startZ + 10;
    const isEnd = z >= rw.endZ - 10;
    for (let side = -1; side <= 1; side += 2) {
      const lx = rw.centerX + side * (hw + 2.5);
      const p = projectPoint(camera, lx, y + 1.4, z);
      if (!p || p.z > 3200) continue;
      const rad = clamp(p.scale * 2.2, 1.8, 7.5) * (0.85 + lightBoost * 0.35);
      const glow = ctx.createRadialGradient(p.x, p.y, 0.2, p.x, p.y, rad * 2.5);
      if (isThreshold) {
        glow.addColorStop(0, '#c2ffdc');
        glow.addColorStop(0.45, 'rgba(64, 232, 152, 0.75)');
        glow.addColorStop(1, 'rgba(64, 232, 152, 0)');
      } else if (isEnd) {
        glow.addColorStop(0, '#ffd0c4');
        glow.addColorStop(0.45, 'rgba(244, 88, 62, 0.72)');
        glow.addColorStop(1, 'rgba(244, 88, 62, 0)');
      } else {
        glow.addColorStop(0, '#fff7cf');
        glow.addColorStop(0.45, 'rgba(255, 190, 74, 0.75)');
        glow.addColorStop(1, 'rgba(255, 190, 74, 0)');
      }
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(p.x, p.y, rad * 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 4-lamp PAPI approach glideslope lights on left of threshold
  for (let i = 0; i < 4; i++) {
    const px = rw.centerX - hw - 16 - i * 7;
    const pz = rw.startZ + 62;
    const p = projectPoint(camera, px, y + 1.8, pz);
    if (!p || p.z > 2800) continue;
    const rad = clamp(p.scale * 2.5, 2.2, 8);
    const isWhite = i < 2;
    ctx.fillStyle = isWhite ? '#fff7d6' : '#ff6a45';
    ctx.beginPath();
    ctx.arc(p.x, p.y, rad, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Coastal Brass-Roofed Hangar beside runway
  const h = rw.hangar;
  drawWorldBox(ctx, camera, h.x, rw.elevation, h.z, h.width, h.height, h.depth, {
    west: '#e8d6b4',
    south: '#d8be92',
    east: '#7d694c',
    north: '#6e5c44',
    roof: '#b87f32',
  });

  // Windsock pole & fluttering amber cone
  const ws = rw.windsock;
  const pBase = projectPoint(camera, ws.x, rw.elevation, ws.z);
  const pTop = projectPoint(camera, ws.x, rw.elevation + ws.height, ws.z);
  const sway = Math.sin(timeSec * 3.1) * 2.4;
  const pTip = projectPoint(camera, ws.x + 11, rw.elevation + ws.height - 1.5 + sway * 0.4, ws.z + sway);
  if (pBase && pTop && pTip && pTop.z < 1800) {
    ctx.save();
    ctx.strokeStyle = '#efe2c6';
    ctx.lineWidth = clamp(pTop.scale * 0.7, 1, 3);
    ctx.beginPath();
    ctx.moveTo(pBase.x, pBase.y);
    ctx.lineTo(pTop.x, pTop.y);
    ctx.stroke();

    ctx.strokeStyle = '#f26a30';
    ctx.lineWidth = clamp(pTop.scale * 2.4, 2, 7);
    ctx.beginPath();
    ctx.moveTo(pTop.x, pTop.y);
    ctx.lineTo(pTip.x, pTip.y);
    ctx.stroke();
    ctx.restore();
  }
}

function renderCapeLighthouse(ctx, camera, lighting, timeSec) {
  const lh = CAPE_LIGHTHOUSE;
  const baseY = Math.max(54, getTerrainHeight(lh.x, lh.z));

  // Keeper's coastal cottage beside the tower
  const kh = lh.keeperHouse;
  drawWorldBox(ctx, camera, kh.x, baseY - 1, kh.z, kh.width, kh.height, kh.depth, {
    west: '#f5e6ca',
    south: '#e4cca4',
    east: '#8c7558',
    north: '#78654e',
    roof: '#b5462a',
  });

  // Tapered 4-band red-and-ivory lighthouse tower
  const bands = [
    { y0: 0, y1: 11, r0: lh.baseRadius, r1: 9.8, lit: '#f5ebd4', shade: '#b59d78' },
    { y0: 11, y1: 22, r0: 9.8, r1: 8.6, lit: '#c8422c', shade: '#7b2217' },
    { y0: 22, y1: 33, r0: 8.6, r1: 7.6, lit: '#f5ebd4', shade: '#b59d78' },
    { y0: 33, y1: lh.towerHeight, r0: 7.6, r1: lh.topRadius, lit: '#c8422c', shade: '#7b2217' },
  ];

  for (let b = 0; b < bands.length; b++) {
    const seg = bands[b];
    const y0 = baseY + seg.y0;
    const y1 = baseY + seg.y1;
    // Render front/west lit face and south/east shaded face
    drawWorldPoly(
      ctx,
      camera,
      [
        { x: lh.x - seg.r0, y: y0, z: lh.z - seg.r0 * 0.4 },
        { x: lh.x, y: y0, z: lh.z - seg.r0 },
        { x: lh.x, y: y1, z: lh.z - seg.r1 },
        { x: lh.x - seg.r1, y: y1, z: lh.z - seg.r1 * 0.4 },
      ],
      seg.lit
    );
    drawWorldPoly(
      ctx,
      camera,
      [
        { x: lh.x, y: y0, z: lh.z - seg.r0 },
        { x: lh.x + seg.r0, y: y0, z: lh.z - seg.r0 * 0.2 },
        { x: lh.x + seg.r1, y: y1, z: lh.z - seg.r1 * 0.2 },
        { x: lh.x, y: y1, z: lh.z - seg.r1 },
      ],
      seg.shade
    );
  }

  // Brass gallery ring & glowing lantern room
  const lanternY = baseY + lh.towerHeight + 3.5;
  const pLantern = projectPoint(camera, lh.x, lanternY, lh.z);
  if (pLantern && pLantern.z < 3600) {
    const r = clamp(pLantern.scale * 7.2, 2.5, 22);

    // Sweeping golden volumetric lighthouse beam
    const beamAngle = 0.65 + timeSec * 0.38;
    const bx = lh.x + Math.cos(beamAngle) * lh.beamLength;
    const bz = lh.z + Math.sin(beamAngle) * lh.beamLength;
    const pBeamEnd = projectPoint(camera, bx, lanternY - 12, bz);
    if (pBeamEnd && lighting.lighthouseBeamAlpha > 0.05) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const dx = pBeamEnd.x - pLantern.x;
      const dy = pBeamEnd.y - pLantern.y;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;
      const spread = clamp(len * 0.14, 18, 95);

      const beamGrad = ctx.createLinearGradient(pLantern.x, pLantern.y, pBeamEnd.x, pBeamEnd.y);
      beamGrad.addColorStop(0, `rgba(255, 232, 152, ${lighting.lighthouseBeamAlpha})`);
      beamGrad.addColorStop(0.55, `rgba(255, 198, 96, ${lighting.lighthouseBeamAlpha * 0.35})`);
      beamGrad.addColorStop(1, 'rgba(255, 184, 80, 0)');
      ctx.fillStyle = beamGrad;
      ctx.beginPath();
      ctx.moveTo(pLantern.x, pLantern.y);
      ctx.lineTo(pBeamEnd.x + nx * spread, pBeamEnd.y + ny * spread);
      ctx.lineTo(pBeamEnd.x - nx * spread, pBeamEnd.y - ny * spread);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Glowing lantern halo
    ctx.save();
    const halo = ctx.createRadialGradient(pLantern.x, pLantern.y, r * 0.15, pLantern.x, pLantern.y, r * 3.8);
    halo.addColorStop(0, '#fffce2');
    halo.addColorStop(0.35, 'rgba(255, 210, 102, 0.85)');
    halo.addColorStop(1, 'rgba(255, 174, 58, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(pLantern.x, pLantern.y, r * 3.8, 0, Math.PI * 2);
    ctx.fill();

    // Brass cupola dome
    ctx.fillStyle = '#c88c28';
    ctx.beginPath();
    ctx.arc(pLantern.x, pLantern.y - r * 0.55, r * 0.72, Math.PI, 0);
    ctx.fill();
    ctx.restore();
  }
}

function renderPortSolisHarbour(ctx, camera, lighting, timeSec) {
  const hb = PORT_SOLIS_HARBOUR;

  // Stone harbour breakwater arm jutting into the golden sea
  for (let i = 0; i < hb.breakwater.length - 1; i++) {
    const a = hb.breakwater[i];
    const b = hb.breakwater[i + 1];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const len = Math.hypot(dx, dz) || 1;
    const nx = (-dz / len) * 9;
    const nz = (dx / len) * 9;
    drawWorldPoly(
      ctx,
      camera,
      [
        { x: a.x - nx, y: 3.5, z: a.z - nz },
        { x: a.x + nx, y: 3.5, z: a.z + nz },
        { x: b.x + nx, y: 3.5, z: b.z + nz },
        { x: b.x - nx, y: 3.5, z: b.z - nz },
      ],
      '#9c896a',
      '#cbb792',
      0.8
    );
  }

  // Timber waterfront pier
  const pier = hb.pier;
  drawWorldPoly(
    ctx,
    camera,
    [
      { x: pier.x1, y: 3.2, z: pier.z1 - pier.width * 0.5 },
      { x: pier.x2, y: 3.2, z: pier.z2 - pier.width * 0.5 },
      { x: pier.x2, y: 3.2, z: pier.z2 + pier.width * 0.5 },
      { x: pier.x1, y: 3.2, z: pier.z1 + pier.width * 0.5 },
    ],
    '#7c5634'
  );

  // Mediterranean waterfront stucco buildings with terracotta roofs
  const sortedBldgs = hb.buildings
    .map((b) => ({
      ...b,
      depth: toCameraSpace(camera, b.x, 12, b.z).z,
    }))
    .sort((a, b) => b.depth - a.depth);

  for (let i = 0; i < sortedBldgs.length; i++) {
    const b = sortedBldgs[i];
    if (b.depth < 10 || b.depth > 3000) continue;
    const groundY = Math.max(2.5, getTerrainHeight(b.x, b.z) - 1.5);
    drawWorldBox(ctx, camera, b.x, groundY, b.z, b.w, b.h, b.d, {
      west: b.wall,
      south: '#d9be94',
      east: '#7d664c',
      north: '#6e5842',
      roof: b.roof,
    });

    // Warm glowing harbour town windows at dusk/night
    if (lighting.runwayLightBoost > 0.7 && b.depth < 2100) {
      const pWin = projectPoint(camera, b.x - b.w * 0.51, groundY + b.h * 0.58, b.z);
      if (pWin) {
        const wr = clamp(pWin.scale * 2.8, 1.3, 5);
        ctx.fillStyle = 'rgba(255, 214, 118, 0.88)';
        ctx.fillRect(pWin.x - wr, pWin.y - wr * 0.6, wr * 2, wr * 1.2);
      }
    }
  }

  // Moored harbour sailboats bobbing gently in the bay
  for (let i = 0; i < hb.boats.length; i++) {
    const boat = hb.boats[i];
    const bob = Math.sin(timeSec * 1.8 + i * 1.7) * 0.6;
    const pHull = projectPoint(camera, boat.x, 1.8 + bob, boat.z);
    const pTop = projectPoint(camera, boat.x, 1.8 + boat.mast + bob, boat.z);
    const pSail = projectPoint(camera, boat.x + 8, 4.2 + bob, boat.z + 3);
    if (!pHull || !pTop || !pSail || pHull.z > 2400) continue;

    ctx.save();
    // Hull
    const hw = clamp(pHull.scale * 7.5, 2.5, 18);
    const hh = clamp(pHull.scale * 2.2, 1.2, 5.5);
    ctx.fillStyle = boat.hull;
    ctx.beginPath();
    ctx.ellipse(pHull.x, pHull.y, hw, hh, 0, 0, Math.PI * 2);
    ctx.fill();

    // Cream sunlit sail triangle
    ctx.fillStyle = boat.sail;
    ctx.beginPath();
    ctx.moveTo(pHull.x, pHull.y - hh * 0.5);
    ctx.lineTo(pTop.x, pTop.y);
    ctx.lineTo(pSail.x, pSail.y);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}
