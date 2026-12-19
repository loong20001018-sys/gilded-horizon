/**
 * Detailed 3D chase-view aircraft renderer for the Gilded Horizon coastal monoplane.
 * Projects fuselage, brass cowling, swept wings, ailerons, tailplane, fin, canopy glass,
 * spinning propeller blur, brass spinner, and golden wingtip trails in real 3D aircraft space.
 */

import { orientationBasis, localToWorld } from '../math/vec3.js';
import { toCameraSpace, projectCameraPoint, projectPoint } from '../math/projection.js';
import { clamp } from '../math/vec3.js';

function projectLocal(camera, aircraft, basis, lx, ly, lz) {
  const w = localToWorld({ x: lx, y: ly, z: lz }, aircraft, basis);
  const c = toCameraSpace(camera, w.x, w.y, w.z);
  if (c.z < 1.2) return null;
  return { ...projectCameraPoint(camera, c), camZ: c.z };
}

/**
 * Renders the 3D monoplane in chase view with dynamic banking, livery colors, and prop blur.
 */
export function renderChaseAircraft(ctx, camera, aircraft, livery, timeSec) {
  const basis = orientationBasis(aircraft.yaw, aircraft.pitch, aircraft.roll);

  // Build 3D polygonal faces in aircraft local coordinates (x = right, y = up, z = forward)
  const polys = [];

  function addPoly(localPts, fill, stroke = null, strokeWidth = 1, biasZ = 0) {
    const projected = [];
    let depthSum = 0;
    for (let i = 0; i < localPts.length; i++) {
      const pt = localPts[i];
      const p = projectLocal(camera, aircraft, basis, pt[0], pt[1], pt[2]);
      if (!p) return;
      projected.push(p);
      depthSum += p.camZ;
    }
    polys.push({
      pts: projected,
      depth: depthSum / projected.length + biasZ,
      fill,
      stroke,
      strokeWidth,
    });
  }

  // Wingtip sunlit condensation ribbons trailing behind the wings
  for (let side = -1; side <= 1; side += 2) {
    const pTip = projectLocal(camera, aircraft, basis, side * 6.4, 0.08, 0.35);
    const pTrail1 = projectLocal(camera, aircraft, basis, side * 6.55, 0.14, -5.5);
    const pTrail2 = projectLocal(camera, aircraft, basis, side * 6.75, 0.28, -14.5);
    if (pTip && pTrail1 && pTrail2) {
      ctx.save();
      const grad = ctx.createLinearGradient(pTip.x, pTip.y, pTrail2.x, pTrail2.y);
      grad.addColorStop(0, 'rgba(255, 240, 198, 0.55)');
      grad.addColorStop(0.5, 'rgba(255, 214, 138, 0.22)');
      grad.addColorStop(1, 'rgba(255, 200, 120, 0)');
      ctx.strokeStyle = grad;
      ctx.lineWidth = clamp(pTip.scale * 0.18, 1.4, 4.2);
      ctx.beginPath();
      ctx.moveTo(pTip.x, pTip.y);
      ctx.quadraticCurveTo(pTrail1.x, pTrail1.y, pTrail2.x, pTrail2.y);
      ctx.stroke();
      ctx.restore();
    }
  }

  // Main swept wings (port & starboard, upper sunlit surface + darker underside + brass wingtips)
  for (let side = -1; side <= 1; side += 2) {
    const s = side;
    // Lower wing shadow surface
    addPoly(
      [
        [s * 0.72, -0.22, 1.55],
        [s * 6.15, -0.02, 0.62],
        [s * 6.0, -0.02, -0.45],
        [s * 0.72, -0.24, -0.68],
      ],
      livery.wingBottom,
      livery.brassDark,
      0.8,
      0.25
    );

    // Upper main wing
    addPoly(
      [
        [s * 0.68, -0.05, 1.62],
        [s * 6.18, 0.12, 0.66],
        [s * 6.02, 0.1, -0.46],
        [s * 0.68, -0.08, -0.68],
      ],
      livery.wingTop,
      livery.brassMid,
      0.9,
      -0.1
    );

    // Racing brass accent stripe across wing
    addPoly(
      [
        [s * 2.1, -0.01, 1.38],
        [s * 3.1, 0.03, 1.2],
        [s * 3.0, 0.02, -0.56],
        [s * 2.05, -0.03, -0.62],
      ],
      livery.accentStripe,
      null,
      0,
      -0.22
    );

    // Polished brass wingtip fairing
    addPoly(
      [
        [s * 6.1, 0.12, 0.66],
        [s * 6.52, 0.16, 0.25],
        [s * 6.45, 0.14, -0.35],
        [s * 5.96, 0.1, -0.46],
      ],
      livery.brassHighlight,
      livery.brassDark,
      0.7,
      -0.15
    );

    // Horizontal tailplane
    addPoly(
      [
        [s * 0.22, 0.22, -4.15],
        [s * 2.38, 0.28, -4.55],
        [s * 2.22, 0.26, -5.22],
        [s * 0.18, 0.2, -5.18],
      ],
      livery.wingTop,
      livery.brassMid,
      0.8,
      -0.12
    );
  }

  // Fuselage sides, belly, and sunlit upper spine (tapered classic grand-tourer silhouette)
  // Left & right mid-fuselage flanks
  for (let side = -1; side <= 1; side += 2) {
    const s = side;
    // Forward fuselage flank
    addPoly(
      [
        [s * 0.66, 0.44, 2.35],
        [s * 0.72, -0.42, 2.35],
        [s * 0.64, -0.46, -1.2],
        [s * 0.56, 0.48, -1.2],
      ],
      side < 0 ? livery.fuselageTop : livery.fuselageSide,
      livery.brassDark,
      0.7
    );
    // Aft tapered tail boom flank
    addPoly(
      [
        [s * 0.56, 0.48, -1.2],
        [s * 0.64, -0.46, -1.2],
        [s * 0.16, -0.14, -5.25],
        [s * 0.14, 0.34, -5.25],
      ],
      side < 0 ? livery.fuselageSide : livery.fuselageShadow,
      livery.brassDark,
      0.7
    );
    // Brass gold cheat-line stripe along fuselage
    addPoly(
      [
        [s * 0.69, 0.12, 2.35],
        [s * 0.71, -0.08, 2.35],
        [s * 0.18, 0.02, -5.1],
        [s * 0.17, 0.14, -5.1],
      ],
      livery.accentStripe,
      null,
      0,
      -0.18
    );
  }

  // Upper sunlit fuselage deck (front + aft)
  addPoly(
    [
      [-0.64, 0.46, 2.35],
      [0.64, 0.46, 2.35],
      [0.56, 0.5, -1.2],
      [-0.56, 0.5, -1.2],
    ],
    livery.fuselageTop,
    livery.brassMid,
    0.7,
    -0.08
  );
  addPoly(
    [
      [-0.56, 0.5, -1.2],
      [0.56, 0.5, -1.2],
      [0.14, 0.34, -5.25],
      [-0.14, 0.34, -5.25],
    ],
    livery.fuselageTop,
    livery.brassMid,
    0.7,
    -0.08
  );

  // Underbelly keel
  addPoly(
    [
      [-0.66, -0.44, 2.35],
      [0.66, -0.44, 2.35],
      [0.16, -0.14, -5.25],
      [-0.16, -0.14, -5.25],
    ],
    livery.fuselageShadow,
    null,
    0,
    0.15
  );

  // Sculpted Brass Radial Engine Cowling at Nose
  addPoly(
    [
      [-0.62, 0.42, 2.35],
      [0.62, 0.42, 2.35],
      [0.48, 0.32, 3.35],
      [-0.48, 0.32, 3.35],
    ],
    livery.cowlingTop,
    livery.brassHighlight,
    0.8,
    -0.12
  );
  addPoly(
    [
      [-0.66, -0.38, 2.35],
      [-0.62, 0.42, 2.35],
      [-0.48, 0.32, 3.35],
      [-0.5, -0.32, 3.35],
    ],
    livery.cowlingTop,
    livery.brassDark,
    0.7
  );
  addPoly(
    [
      [0.62, 0.42, 2.35],
      [0.66, -0.38, 2.35],
      [0.5, -0.32, 3.35],
      [0.48, 0.32, 3.35],
    ],
    livery.cowlingSide,
    livery.brassDark,
    0.7
  );

  // Greenhouse Cockpit Canopy with warm sunset sky reflection
  addPoly(
    [
      [-0.44, 0.5, 1.05],
      [0.44, 0.5, 1.05],
      [0.36, 1.06, 0.25],
      [-0.36, 1.06, 0.25],
    ],
    '#1b5868',
    livery.brassHighlight,
    1.1,
    -0.25
  );
  addPoly(
    [
      [-0.36, 1.06, 0.25],
      [0.36, 1.06, 0.25],
      [0.3, 0.96, -1.05],
      [-0.3, 0.96, -1.05],
    ],
    '#2a7684',
    livery.brassHighlight,
    1.0,
    -0.28
  );
  addPoly(
    [
      [-0.3, 0.96, -1.05],
      [0.3, 0.96, -1.05],
      [0.24, 0.52, -2.05],
      [-0.24, 0.52, -2.05],
    ],
    '#123f4d',
    livery.brassMid,
    0.9,
    -0.22
  );

  // Vertical Tail Fin & Rudder with golden leading stripe
  addPoly(
    [
      [0, 0.32, -3.55],
      [0, 2.08, -4.65],
      [0, 2.02, -5.28],
      [0, 0.28, -5.25],
    ],
    livery.tailFin,
    livery.brassHighlight,
    1.1,
    -0.3
  );
  addPoly(
    [
      [0, 1.38, -4.2],
      [0, 1.62, -4.36],
      [0, 1.56, -5.26],
      [0, 1.34, -5.26],
    ],
    livery.accentStripe,
    null,
    0,
    -0.34
  );

  // Painter's sort back-to-front
  polys.sort((a, b) => b.depth - a.depth);

  ctx.save();
  ctx.lineJoin = 'round';
  for (let i = 0; i < polys.length; i++) {
    const poly = polys[i];
    ctx.beginPath();
    ctx.moveTo(poly.pts[0].x, poly.pts[0].y);
    for (let k = 1; k < poly.pts.length; k++) {
      ctx.lineTo(poly.pts[k].x, poly.pts[k].y);
    }
    ctx.closePath();
    ctx.fillStyle = poly.fill;
    ctx.fill();
    if (poly.stroke) {
      ctx.strokeStyle = poly.stroke;
      ctx.lineWidth = poly.strokeWidth;
      ctx.stroke();
    }
  }

  // Spinning golden-lit propeller blur & brass spinner cone at nose tip
  const pNose = projectLocal(camera, aircraft, basis, 0, 0.0, 3.65);
  if (pNose) {
    const propR = clamp(pNose.scale * 1.48, 8, 56);
    const propGrad = ctx.createRadialGradient(pNose.x, pNose.y, propR * 0.14, pNose.x, pNose.y, propR);
    propGrad.addColorStop(0, 'rgba(255, 224, 148, 0.34)');
    propGrad.addColorStop(0.75, 'rgba(255, 204, 118, 0.16)');
    propGrad.addColorStop(0.95, 'rgba(255, 232, 168, 0.35)');
    propGrad.addColorStop(1, 'rgba(255, 210, 120, 0)');
    ctx.fillStyle = propGrad;
    ctx.beginPath();
    ctx.arc(pNose.x, pNose.y, propR, 0, Math.PI * 2);
    ctx.fill();

    // Twin motion-blurred blade streaks
    const ang = aircraft.propAngle + timeSec * 12;
    ctx.strokeStyle = 'rgba(255, 236, 184, 0.45)';
    ctx.lineWidth = Math.max(1.5, propR * 0.14);
    ctx.beginPath();
    ctx.moveTo(pNose.x - Math.cos(ang) * propR * 0.92, pNose.y - Math.sin(ang) * propR * 0.92);
    ctx.lineTo(pNose.x + Math.cos(ang) * propR * 0.92, pNose.y + Math.sin(ang) * propR * 0.92);
    ctx.stroke();

    // Brass spinner cone
    ctx.fillStyle = livery.brassHighlight;
    ctx.beginPath();
    ctx.arc(pNose.x, pNose.y, Math.max(2.5, propR * 0.22), 0, Math.PI * 2);
    ctx.fill();
  }

  // Wingtip navigation lights (port red, starboard emerald)
  const pLeftNav = projectPoint(
    camera,
    aircraft.x - basis.right.x * 6.5,
    aircraft.y - basis.right.y * 6.5,
    aircraft.z - basis.right.z * 6.5
  );
  const pRightNav = projectPoint(
    camera,
    aircraft.x + basis.right.x * 6.5,
    aircraft.y + basis.right.y * 6.5,
    aircraft.z + basis.right.z * 6.5
  );
  if (pLeftNav) {
    ctx.fillStyle = '#ff6b52';
    ctx.beginPath();
    ctx.arc(pLeftNav.x, pLeftNav.y, clamp(pLeftNav.scale * 0.22, 2.2, 5.5), 0, Math.PI * 2);
    ctx.fill();
  }
  if (pRightNav) {
    ctx.fillStyle = '#52f2a8';
    ctx.beginPath();
    ctx.arc(pRightNav.x, pRightNav.y, clamp(pRightNav.scale * 0.22, 2.2, 5.5), 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}
