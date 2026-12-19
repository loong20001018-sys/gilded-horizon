/**
 * 3D triangulated heightfield coastal terrain renderer.
 * Builds an adaptive forward-biased terrain mesh around the camera, computes
 * height/slope coastal biome colors, directional sun shading, cast terrain shadows,
 * shoreline foam, and exponential golden-hour aerial perspective haze.
 */

import { toCameraSpace, clipPolygonNear, projectCameraPoint } from '../math/projection.js';
import { getTerrainHeight, getTerrainNormal, getTerrainShadow, isOnHeadlandRunway } from '../world/terrain.js';
import { clamp, dot3 } from '../math/vec3.js';

function mixRgb(a, b, t) {
  return [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ];
}

/**
 * Evaluates saturated Mediterranean / Golden Coastland albedo by altitude and slope.
 */
function sampleBiomeAlbedo(x, y, z, slope) {
  if (isOnHeadlandRunway(x, z, 28)) {
    // Warm sunlit limestone headland grass surrounding the airstrip
    return [148, 128, 76];
  }

  // Sheer coastal cliffs & craggy sea stacks: warm ochre-terracotta rock
  if (slope > 0.36) {
    const rockFactor = clamp((slope - 0.36) / 0.34, 0, 1);
    const lowRock = [146, 98, 66];
    const highRock = [176, 126, 78];
    const rock = mixRgb(lowRock, highRock, clamp(y / 260, 0, 1));
    return mixRgb([118, 96, 62], rock, rockFactor);
  }

  // Golden beach & surf ledge near sea level
  if (y < 9) {
    return mixRgb([214, 174, 110], [148, 134, 82], clamp(y / 9, 0, 1));
  }

  // Lush coastal cypress / Mediterranean pine-teal hills
  if (y < 95) {
    return mixRgb([44, 102, 82], [96, 124, 72], clamp((y - 9) / 86, 0, 1));
  }

  // Sunlit golden upland slopes & ridge crests
  if (y < 235) {
    return mixRgb([96, 124, 72], [178, 138, 82], clamp((y - 95) / 140, 0, 1));
  }

  // High craggy sunlit ochre-amber peaks
  return mixRgb([178, 138, 82], [204, 164, 114], clamp((y - 235) / 180, 0, 1));
}

/**
 * Computes shaded triangle CSS color with directional sun diffuse, cast shadow,
 * ambient teal sky fill, and distance haze blend.
 */
function shadeTerrainTriangle(cx, cy, cz, normal, lighting, depth) {
  const slope = 1 - clamp(normal.y, 0, 1);
  const albedo = sampleBiomeAlbedo(cx, cy, cz, slope);

  const ndotl = clamp(dot3(normal, lighting.sunDir), 0, 1);
  const shadow = ndotl > 0.06 ? getTerrainShadow(cx, cy, cz, lighting.sunDir) : 0.28;
  const sunTerm = ndotl * (1 - lighting.shadowStrength * (1 - shadow));

  // Combine teal ambient fill + warm golden directional sun
  let r = (albedo[0] * (lighting.ambientColor[0] * 0.92 + lighting.sunLightColor[0] * sunTerm * 1.18)) / 255;
  let g = (albedo[1] * (lighting.ambientColor[1] * 0.92 + lighting.sunLightColor[1] * sunTerm * 1.15)) / 255;
  let b = (albedo[2] * (lighting.ambientColor[2] * 0.98 + lighting.sunLightColor[2] * sunTerm * 1.06)) / 255;

  // Deepen shadow valleys toward rich twilight teal (never muddy grey!)
  const shadowMix = clamp((1 - sunTerm) * 0.34, 0, 0.42);
  r = r * (1 - shadowMix) + lighting.shadowTint[0] * shadowMix;
  g = g * (1 - shadowMix) + lighting.shadowTint[1] * shadowMix;
  b = b * (1 - shadowMix) + lighting.shadowTint[2] * shadowMix;

  // Exponential golden-hour aerial perspective haze
  const fogFactor = clamp(1 - Math.exp(-depth * 0.00046), 0, 0.88);
  r = r * (1 - fogFactor) + lighting.fogColor[0] * fogFactor;
  g = g * (1 - fogFactor) + lighting.fogColor[1] * fogFactor;
  b = b * (1 - fogFactor) + lighting.fogColor[2] * fogFactor;

  return `rgb(${clamp(Math.round(r), 0, 255)},${clamp(Math.round(g), 0, 255)},${clamp(Math.round(b), 0, 255)})`;
}

/**
 * Renders the 3D shaded coastal heightfield mesh ahead of the camera.
 */
export function renderTerrainMesh(ctx, camera, lighting) {
  // Forward-looking adaptive grid anchored to camera horizontal direction
  const fx = camera.basis.forward.x;
  const fz = camera.basis.forward.z;
  const fLen = Math.hypot(fx, fz) || 1;
  const dirX = fx / fLen;
  const dirZ = fz / fLen;
  const rightX = dirZ;
  const rightZ = -dirX;

  // Non-linear forward distance rings (high resolution near plane/landmarks, wide out to 3600m)
  const depthRings = [
    -120, 40, 140, 250, 380, 520, 680, 860, 1060, 1280,
    1520, 1780, 2060, 2380, 2740, 3140, 3580, 4080,
  ];
  const cols = 30;
  const rows = depthRings.length;

  // Sample grid vertices
  const grid = new Array(rows);
  const gridSnap = 45;
  const baseCamX = Math.round(camera.pos.x / gridSnap) * gridSnap;
  const baseCamZ = Math.round(camera.pos.z / gridSnap) * gridSnap;

  for (let r = 0; r < rows; r++) {
    const d = depthRings[r];
    const halfSpan = 560 + Math.max(0, d) * 0.86;
    const rowPts = new Array(cols + 1);
    for (let c = 0; c <= cols; c++) {
      const u = (c / cols) * 2 - 1;
      const lat = u * halfSpan;
      const wx = baseCamX + dirX * d + rightX * lat;
      const wz = baseCamZ + dirZ * d + rightZ * lat;
      const rawH = getTerrainHeight(wx, wz);
      const wy = Math.max(-2.5, rawH);
      const camPt = toCameraSpace(camera, wx, wy, wz);
      rowPts[c] = { wx, wy, wz, rawH, camPt };
    }
    grid[r] = rowPts;
  }

  // Collect visible land triangles for back-to-front painter's sort
  const tris = [];
  const { width, height } = camera;

  function pushTriangle(v0, v1, v2) {
    // Skip pure deep-water triangles (handled by glittering sea renderer)
    if (v0.rawH <= -1.2 && v1.rawH <= -1.2 && v2.rawH <= -1.2) return;
    // Frustum quick reject behind near plane
    if (v0.camPt.z < 2 && v1.camPt.z < 2 && v2.camPt.z < 2) return;

    const avgDepth = (v0.camPt.z + v1.camPt.z + v2.camPt.z) / 3;
    if (avgDepth > 4400) return;

    const clipped = clipPolygonNear([v0.camPt, v1.camPt, v2.camPt], 2.2);
    if (clipped.length < 3) return;

    const pts2d = new Array(clipped.length);
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (let i = 0; i < clipped.length; i++) {
      const p = projectCameraPoint(camera, clipped[i]);
      pts2d[i] = p;
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
    }

    if (maxX < -40 || minX > width + 40 || maxY < -40 || minY > height + 40) return;

    const cx = (v0.wx + v1.wx + v2.wx) / 3;
    const cy = Math.max(0, (v0.wy + v1.wy + v2.wy) / 3);
    const cz = (v0.wz + v1.wz + v2.wz) / 3;
    const normal = getTerrainNormal(cx, cz, avgDepth > 1400 ? 28 : 14);
    const isShore = (v0.rawH <= 1.2 || v1.rawH <= 1.2 || v2.rawH <= 1.2) && (v0.rawH > 1.2 || v1.rawH > 1.2 || v2.rawH > 1.2);
    const color = shadeTerrainTriangle(cx, cy, cz, normal, lighting, avgDepth);

    tris.push({ depth: avgDepth, pts2d, color, isShore });
  }

  for (let r = 0; r < rows - 1; r++) {
    const rowA = grid[r];
    const rowB = grid[r + 1];
    for (let c = 0; c < cols; c++) {
      const a0 = rowA[c];
      const a1 = rowA[c + 1];
      const b0 = rowB[c];
      const b1 = rowB[c + 1];
      pushTriangle(a0, a1, b1);
      pushTriangle(a0, b1, b0);
    }
  }

  // Painter's sort far-to-near
  tris.sort((a, b) => b.depth - a.depth);

  ctx.save();
  ctx.lineJoin = 'round';
  for (let i = 0; i < tris.length; i++) {
    const tri = tris[i];
    const pts = tri.pts2d;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let k = 1; k < pts.length; k++) {
      ctx.lineTo(pts[k].x, pts[k].y);
    }
    ctx.closePath();
    ctx.fillStyle = tri.color;
    ctx.fill();
    // Hairline matching stroke eliminates hairline subpixel cracks between adjacent triangles
    ctx.strokeStyle = tri.isShore ? lighting.seaFoam : tri.color;
    ctx.lineWidth = tri.isShore ? 1.0 : 0.7;
    ctx.stroke();
  }
  ctx.restore();
}
