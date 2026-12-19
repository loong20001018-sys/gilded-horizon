/**
 * 3D perspective camera projection, frustum clipping, and screen-space mapping.
 */

import { orientationBasis } from './vec3.js';

export function createCamera(width, height, fovDeg = 60, horizonOffsetRatio = 0.42) {
  const fovRad = (fovDeg * Math.PI) / 180;
  const focal = (height * 0.5) / Math.tan(fovRad * 0.5);
  return {
    pos: { x: 0, y: 120, z: 0 },
    yaw: 0,
    pitch: 0,
    roll: 0,
    basis: orientationBasis(0, 0, 0),
    width,
    height,
    cx: width * 0.5,
    cy: height * horizonOffsetRatio,
    focal,
    near: 1.8,
    far: 9500,
  };
}

export function updateCameraPose(camera, pos, yaw, pitch, roll, width, height, horizonOffsetRatio = 0.42, fovDeg = 60) {
  camera.pos.x = pos.x;
  camera.pos.y = pos.y;
  camera.pos.z = pos.z;
  camera.yaw = yaw;
  camera.pitch = pitch;
  camera.roll = roll;
  camera.basis = orientationBasis(yaw, pitch, roll);
  camera.width = width;
  camera.height = height;
  camera.cx = width * 0.5;
  camera.cy = height * horizonOffsetRatio;
  const fovRad = (fovDeg * Math.PI) / 180;
  camera.focal = (height * 0.5) / Math.tan(fovRad * 0.5);
}

/**
 * Transforms a world point to camera space (cx = right, cy = up, cz = forward depth).
 */
export function toCameraSpace(camera, x, y, z) {
  const dx = x - camera.pos.x;
  const dy = y - camera.pos.y;
  const dz = z - camera.pos.z;
  const { right, up, forward } = camera.basis;
  return {
    x: dx * right.x + dy * right.y + dz * right.z,
    y: dx * up.x + dy * up.y + dz * up.z,
    z: dx * forward.x + dy * forward.y + dz * forward.z,
  };
}

/**
 * Projects a world point to 2D canvas coordinates. Returns null if behind near plane.
 */
export function projectPoint(camera, x, y, z, allowBehind = false) {
  const c = toCameraSpace(camera, x, y, z);
  if (!allowBehind && c.z < camera.near) return null;
  const depth = Math.max(c.z, 0.5);
  const scale = camera.focal / depth;
  return {
    x: camera.cx + c.x * scale,
    y: camera.cy - c.y * scale,
    z: c.z,
    scale,
    camX: c.x,
    camY: c.y,
  };
}

/**
 * Projects a unit direction vector (infinite distance, e.g. sun, sky ridge, stars).
 */
export function projectDirection(camera, dir) {
  const { right, up, forward } = camera.basis;
  const cx = dir.x * right.x + dir.y * right.y + dir.z * right.z;
  const cy = dir.x * up.x + dir.y * up.y + dir.z * up.z;
  const cz = dir.x * forward.x + dir.y * forward.y + dir.z * forward.z;
  if (cz <= 0.04) return null;
  const scale = camera.focal / cz;
  return {
    x: camera.cx + cx * scale,
    y: camera.cy - cy * scale,
    z: cz,
    scale,
  };
}

/**
 * Clips a camera-space polygon against z >= nearPlane so large triangles never invert.
 */
export function clipPolygonNear(camPts, nearPlane = 2.0) {
  const out = [];
  const count = camPts.length;
  if (count < 3) return out;
  for (let i = 0; i < count; i++) {
    const cur = camPts[i];
    const next = camPts[(i + 1) % count];
    const curIn = cur.z >= nearPlane;
    const nextIn = next.z >= nearPlane;
    if (curIn) out.push(cur);
    if (curIn !== nextIn) {
      const t = (nearPlane - cur.z) / (next.z - cur.z);
      out.push({
        x: cur.x + (next.x - cur.x) * t,
        y: cur.y + (next.y - cur.y) * t,
        z: nearPlane,
      });
    }
  }
  return out;
}

export function projectCameraPoint(camera, c) {
  const scale = camera.focal / c.z;
  return {
    x: camera.cx + c.x * scale,
    y: camera.cy - c.y * scale,
    z: c.z,
    scale,
  };
}

/**
 * Computes screen-space horizon line (center point + tilt angle from roll).
 */
export function getHorizonScreenLine(camera) {
  const { forward, right, up } = camera.basis;
  // Horizontal forward direction (y = 0)
  const horizLen = Math.hypot(forward.x, forward.z);
  const hx = horizLen > 1e-5 ? forward.x / horizLen : 0;
  const hz = horizLen > 1e-5 ? forward.z / horizLen : 1;

  // Center point on horizon directly ahead in azimuth (hx, 0, hz)
  const cz = hx * forward.x + hz * forward.z;
  const cy = hx * up.x + hz * up.z;
  const cx = hx * right.x + hz * right.z;
  const safeZ = Math.max(cz, 0.15);
  const screenX = camera.cx + (cx / safeZ) * camera.focal;
  const screenY = camera.cy - (cy / safeZ) * camera.focal;

  // Tangent along horizon to the right: perpendicular to (hx, 0, hz)
  const tx = hz;
  const tz = -hx;
  const tRight = tx * right.x + tz * right.z;
  const tUp = tx * up.x + tz * up.z;
  const angle = Math.atan2(-tUp, tRight);

  return { x: screenX, y: screenY, angle };
}
