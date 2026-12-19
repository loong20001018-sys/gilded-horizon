/**
 * Hero Golden-Hour Cockpit Interior & Instrument Panel Renderer.
 * Renders:
 * - Visible polished brass-and-cream nose cowling & spinning golden-lit propeller blur
 * - Curved riveted canopy windshield frame arches with sunset specular reflections
 * - Mahogany & brushed-brass instrument panel filling the bottom third
 * - SIX lit round gauges (Airspeed, Artificial Horizon, Altimeter, VSI, Heading Compass, G-Meter/RPM)
 *   each with amber backlighting, crisp radial ticks, live moving needles, and curved glass sheen
 * - Glowing warning lamps (STALL, LOW ALT, OVER-G, FLAPS, SMOOTH) & left brass throttle quadrant
 * - Articulated leather-and-brass control yoke responding to live pitch & roll
 * Also exports renderChaseInstrumentBar() for Chase View so lit instruments are always visible.
 */

import { clamp } from '../math/vec3.js';

/**
 * Renders the hero full cockpit interior (nose/propeller, canopy frame, 6 lit round gauges, lamps, yoke).
 */
export function renderHeroCockpit(ctx, width, height, aircraft, livery, lighting, courseState, timeSec) {
  const panelTop = height * 0.675;
  const gBobY = clamp((aircraft.gLoad - 1.0) * 6.5, -10, 12);
  const bankShiftX = clamp(-aircraft.controlRoll * 9, -11, 11);

  ctx.save();
  ctx.translate(bankShiftX, gBobY);

  // 1. Sculpted aircraft nose cowling & spinning propeller blur rising gracefully above the glare shield
  renderCockpitNoseAndProp(ctx, width, height, panelTop, aircraft, livery, lighting, timeSec);

  // 2. Curved canopy windshield frame arches & warm diagonal glass reflections
  renderCanopyFrame(ctx, width, height, panelTop, livery, lighting);

  // 3. Curved mahogany-and-brass instrument panel body filling the bottom third
  renderInstrumentPanelChassis(ctx, width, height, panelTop, livery, lighting);

  // 4. Six lit round gauges with amber backlight, needles, and glass reflections
  const panelH = height - panelTop;
  const gaugeRadius = clamp(Math.min(width * 0.056, panelH * 0.345), 32, 66);
  const gaugeCenterY = panelTop + panelH * 0.56;
  const spanW = Math.min(width * 0.78, gaugeRadius * 14.4);
  const startX = width * 0.5 - spanW * 0.5;
  const stepX = spanW / 5;
  const backlight = lighting.cockpitBacklight;

  const speedKts = aircraft.speed * 1.94384;
  const altFt = aircraft.y * 3.28084;
  const vsiFpm = aircraft.vsi * 196.85;
  const headingDeg = (((aircraft.yaw * 180) / Math.PI) % 360 + 360) % 360;

  drawAirspeedGauge(ctx, startX + stepX * 0, gaugeCenterY, gaugeRadius, speedKts, backlight);
  drawAttitudeGauge(ctx, startX + stepX * 1, gaugeCenterY, gaugeRadius, aircraft.pitch, aircraft.roll, backlight);
  drawAltimeterGauge(ctx, startX + stepX * 2, gaugeCenterY, gaugeRadius, altFt, backlight);
  drawVsiGauge(ctx, startX + stepX * 3, gaugeCenterY, gaugeRadius, vsiFpm, backlight);
  drawHeadingGauge(ctx, startX + stepX * 4, gaugeCenterY, gaugeRadius, headingDeg, backlight);
  drawGMeterRpmGauge(ctx, startX + stepX * 5, gaugeCenterY, gaugeRadius, aircraft.gLoad, aircraft.rpm, backlight);

  // 5. Glowing warning lamps & brass status bar along upper dashboard bezel
  renderWarningLampStrip(ctx, width, panelTop, panelH, aircraft, courseState, backlight);

  // 6. Left brass throttle lever quadrant
  renderThrottleQuadrant(ctx, width, height, panelTop, aircraft.throttle, livery);

  // 7. Articulated control yoke at bottom center
  renderControlYoke(ctx, width, height, panelTop, aircraft.controlRoll, aircraft.controlPitch, livery);

  ctx.restore();
}

function renderCockpitNoseAndProp(ctx, width, height, panelTop, aircraft, livery, lighting, timeSec) {
  const cx = width * 0.5;
  const nosePeakY = panelTop - height * 0.092;
  const noseBaseW = width * 0.28;
  const noseTipW = width * 0.068;

  ctx.save();

  // Translucent golden-lit spinning propeller blur arc above the nose spinner
  const propCx = cx;
  const propCy = nosePeakY + height * 0.012;
  const propR = width * 0.145;
  const propGrad = ctx.createRadialGradient(propCx, propCy, propR * 0.1, propCx, propCy, propR);
  propGrad.addColorStop(0, 'rgba(255, 224, 152, 0.18)');
  propGrad.addColorStop(0.55, 'rgba(255, 206, 126, 0.09)');
  propGrad.addColorStop(0.88, 'rgba(255, 230, 162, 0.18)');
  propGrad.addColorStop(1, 'rgba(255, 210, 130, 0)');
  ctx.fillStyle = propGrad;
  ctx.beginPath();
  ctx.arc(propCx, propCy, propR, Math.PI * 1.06, Math.PI * 1.94);
  ctx.fill();

  // Subtle spinning motion-blurred propeller blades
  const bladeAng = aircraft.propAngle + timeSec * 14;
  ctx.strokeStyle = 'rgba(255, 232, 178, 0.24)';
  ctx.lineWidth = Math.max(4, width * 0.008);
  for (let i = 0; i < 2; i++) {
    const a = bladeAng + i * Math.PI;
    ctx.beginPath();
    ctx.moveTo(propCx, propCy);
    ctx.lineTo(propCx + Math.cos(a) * propR * 0.94, propCy + Math.sin(a) * propR * 0.55);
    ctx.stroke();
  }

  // Polished brass spinner tip poking above cowling
  const spinGrad = ctx.createLinearGradient(cx - 18, nosePeakY - 14, cx + 18, nosePeakY + 8);
  spinGrad.addColorStop(0, livery.brassHighlight);
  spinGrad.addColorStop(0.5, livery.brassMid);
  spinGrad.addColorStop(1, livery.brassDark);
  ctx.fillStyle = spinGrad;
  ctx.beginPath();
  ctx.ellipse(cx, nosePeakY + 2, noseTipW * 0.32, height * 0.022, 0, Math.PI, 0);
  ctx.fill();

  // Sculpted brass-and-cream tapered engine cowling hood
  const hoodGrad = ctx.createLinearGradient(cx - noseBaseW * 0.55, nosePeakY, cx + noseBaseW * 0.55, panelTop + 20);
  hoodGrad.addColorStop(0, livery.cowlingTop);
  hoodGrad.addColorStop(0.32, livery.fuselageTop);
  hoodGrad.addColorStop(0.58, livery.fuselageSide);
  hoodGrad.addColorStop(1, livery.cowlingSide);

  ctx.fillStyle = hoodGrad;
  ctx.beginPath();
  ctx.moveTo(cx - noseBaseW * 0.58, panelTop + 18);
  ctx.quadraticCurveTo(cx - noseBaseW * 0.26, nosePeakY + height * 0.02, cx - noseTipW * 0.5, nosePeakY + 6);
  ctx.quadraticCurveTo(cx, nosePeakY - 4, cx + noseTipW * 0.5, nosePeakY + 6);
  ctx.quadraticCurveTo(cx + noseBaseW * 0.26, nosePeakY + height * 0.02, cx + noseBaseW * 0.58, panelTop + 18);
  ctx.closePath();
  ctx.fill();

  // Warm sunset rim reflection along the left sunlit shoulder of the cowling
  ctx.strokeStyle = 'rgba(255, 232, 168, 0.72)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(cx - noseBaseW * 0.52, panelTop + 6);
  ctx.quadraticCurveTo(cx - noseBaseW * 0.24, nosePeakY + height * 0.022, cx - noseTipW * 0.44, nosePeakY + 7);
  ctx.stroke();

  // Center riveted brass cowling spine & livery racing stripe
  ctx.fillStyle = livery.accentStripe;
  ctx.beginPath();
  ctx.moveTo(cx - 10, panelTop + 12);
  ctx.lineTo(cx - 3.5, nosePeakY + 3);
  ctx.lineTo(cx + 3.5, nosePeakY + 3);
  ctx.lineTo(cx + 10, panelTop + 12);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = livery.brassHighlight;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(cx, panelTop + 10);
  ctx.lineTo(cx, nosePeakY + 2);
  ctx.stroke();

  // Subtle brass engine vent louvers on cowling sides
  ctx.strokeStyle = 'rgba(42, 24, 12, 0.55)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    const t = 0.25 + i * 0.14;
    const ly = nosePeakY + (panelTop - nosePeakY) * t;
    const lx = noseTipW * 0.45 + (noseBaseW * 0.42 - noseTipW * 0.45) * t;
    ctx.beginPath();
    ctx.moveTo(cx - lx, ly);
    ctx.lineTo(cx - lx + 14, ly + 4);
    ctx.moveTo(cx + lx, ly);
    ctx.lineTo(cx + lx - 14, ly + 4);
    ctx.stroke();
  }

  ctx.restore();
}

function renderCanopyFrame(ctx, width, height, panelTop, livery, lighting) {
  ctx.save();

  // Subtle diagonal canopy windshield glass specular glints (golden sunset reflection)
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const glintGrad = ctx.createLinearGradient(width * 0.08, 0, width * 0.36, panelTop * 0.8);
  glintGrad.addColorStop(0, 'rgba(255, 224, 152, 0.08)');
  glintGrad.addColorStop(0.45, 'rgba(255, 206, 124, 0.02)');
  glintGrad.addColorStop(1, 'rgba(255, 206, 124, 0)');
  ctx.fillStyle = glintGrad;
  ctx.beginPath();
  ctx.moveTo(width * 0.04, 0);
  ctx.lineTo(width * 0.24, 0);
  ctx.lineTo(width * 0.14, panelTop);
  ctx.lineTo(0, panelTop);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Left & right angled riveted brass-trimmed canopy pillars
  const pillarW = Math.max(16, width * 0.022);
  const topArchH = Math.max(12, height * 0.022);

  const frameGrad = ctx.createLinearGradient(0, 0, 0, panelTop);
  frameGrad.addColorStop(0, '#1e140d');
  frameGrad.addColorStop(0.5, livery.canopyFrame);
  frameGrad.addColorStop(1, '#140c08');

  ctx.fillStyle = frameGrad;
  // Left pillar
  ctx.beginPath();
  ctx.moveTo(-20, -20);
  ctx.lineTo(width * 0.085, -20);
  ctx.lineTo(width * 0.032, panelTop + 20);
  ctx.lineTo(-20, panelTop + 20);
  ctx.closePath();
  ctx.fill();

  // Right pillar
  ctx.beginPath();
  ctx.moveTo(width + 20, -20);
  ctx.lineTo(width * 0.915, -20);
  ctx.lineTo(width * 0.968, panelTop + 20);
  ctx.lineTo(width + 20, panelTop + 20);
  ctx.closePath();
  ctx.fill();

  // Subtle upper canopy brow arch
  ctx.beginPath();
  ctx.moveTo(-20, -20);
  ctx.lineTo(width + 20, -20);
  ctx.lineTo(width + 20, topArchH * 1.4);
  ctx.quadraticCurveTo(width * 0.5, topArchH * 0.25, -20, topArchH * 1.4);
  ctx.closePath();
  ctx.fill();

  // Golden sunset specular brass edge piping along interior canopy struts
  ctx.strokeStyle = lighting.cockpitBacklight > 0.9 ? 'rgba(255, 206, 114, 0.65)' : 'rgba(232, 186, 108, 0.48)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(width * 0.083, 0);
  ctx.lineTo(width * 0.032, panelTop + 10);
  ctx.moveTo(width * 0.917, 0);
  ctx.lineTo(width * 0.968, panelTop + 10);
  ctx.stroke();

  // Tiny sunlit brass rivets along side canopy struts
  ctx.fillStyle = livery.brassHighlight;
  for (let i = 1; i <= 7; i++) {
    const t = i / 8;
    const ry = t * panelTop;
    const lx = width * (0.072 - t * 0.048);
    const rx = width - lx;
    ctx.beginPath();
    ctx.arc(lx, ry, 2.0, 0, Math.PI * 2);
    ctx.arc(rx, ry, 2.0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function renderInstrumentPanelChassis(ctx, width, height, panelTop, livery, lighting) {
  ctx.save();

  // Soft golden glare-shield shadow lip
  const coamingCurve = (x) => {
    const nx = (x / width) * 2 - 1;
    return panelTop - (1 - nx * nx) * (height * 0.036);
  };

  // Outer stitched leather glare-shield coaming
  ctx.beginPath();
  ctx.moveTo(-24, height + 30);
  ctx.lineTo(-24, panelTop + 22);
  ctx.quadraticCurveTo(width * 0.5, panelTop - height * 0.074, width + 24, panelTop + 22);
  ctx.lineTo(width + 24, height + 30);
  ctx.closePath();

  const coamingGrad = ctx.createLinearGradient(0, panelTop - 36, 0, panelTop + 34);
  coamingGrad.addColorStop(0, '#462c1c');
  coamingGrad.addColorStop(0.28, '#28170e');
  coamingGrad.addColorStop(1, '#120a06');
  ctx.fillStyle = coamingGrad;
  ctx.fill();

  // Warm sunset rim highlight along top leather edge
  ctx.strokeStyle = 'rgba(255, 208, 122, 0.58)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-10, panelTop + 20);
  ctx.quadraticCurveTo(width * 0.5, panelTop - height * 0.072, width + 10, panelTop + 20);
  ctx.stroke();

  // Recessed polished mahogany & brushed-metal instrument faceplate
  ctx.beginPath();
  ctx.moveTo(-20, height + 30);
  ctx.lineTo(-20, panelTop + 34);
  ctx.quadraticCurveTo(width * 0.5, panelTop - height * 0.042, width + 20, panelTop + 34);
  ctx.lineTo(width + 20, height + 30);
  ctx.closePath();

  const plateGrad = ctx.createLinearGradient(0, panelTop, 0, height);
  plateGrad.addColorStop(0, livery.panelWood);
  plateGrad.addColorStop(0.25, '#1d130d');
  plateGrad.addColorStop(0.85, '#110b08');
  plateGrad.addColorStop(1, '#090604');
  ctx.fillStyle = plateGrad;
  ctx.fill();

  // Subtle horizontal brushed wood/metal grain bands
  ctx.strokeStyle = 'rgba(255, 198, 114, 0.05)';
  ctx.lineWidth = 1;
  for (let y = panelTop + 18; y < height; y += 7) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }

  // Warm amber under-coaming floodlight wash illuminating the instruments
  const floodAlpha = 0.16 * lighting.cockpitBacklight;
  const flood = ctx.createRadialGradient(width * 0.5, panelTop + 18, 20, width * 0.5, panelTop + 70, width * 0.48);
  flood.addColorStop(0, `rgba(255, 178, 64, ${floodAlpha})`);
  flood.addColorStop(1, 'rgba(255, 150, 40, 0)');
  ctx.fillStyle = flood;
  ctx.fillRect(0, panelTop - 30, width, height - panelTop + 40);

  // Brass inlay trim pinstripe following the dashboard curve
  ctx.strokeStyle = 'rgba(224, 168, 72, 0.55)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(width * 0.06, coamingCurve(width * 0.06) + 26);
  ctx.quadraticCurveTo(width * 0.5, panelTop - height * 0.022, width * 0.94, coamingCurve(width * 0.94) + 26);
  ctx.stroke();

  ctx.restore();
}

/**
 * Shared brass bezel, warm amber backlight, and curved glass reflection for every round gauge.
 */
function beginRoundGauge(ctx, cx, cy, r, backlight) {
  ctx.save();

  // Subtle recessed drop shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.62)';
  ctx.beginPath();
  ctx.arc(cx, cy + 3, r * 1.13, 0, Math.PI * 2);
  ctx.fill();

  // Sculpted burnished brass outer bezel
  const bezelGrad = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
  bezelGrad.addColorStop(0, '#ffe396');
  bezelGrad.addColorStop(0.28, '#c98e2c');
  bezelGrad.addColorStop(0.65, '#6e4714');
  bezelGrad.addColorStop(1, '#d89d3a');
  ctx.fillStyle = bezelGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 1.11, 0, Math.PI * 2);
  ctx.fill();

  // Inner recessed dark bezel ring
  ctx.fillStyle = '#140e0a';
  ctx.beginPath();
  ctx.arc(cx, cy, r * 1.0, 0, Math.PI * 2);
  ctx.fill();

  // Warm amber-backlit instrument dial face
  const faceGrad = ctx.createRadialGradient(cx, cy - r * 0.15, r * 0.06, cx, cy, r * 0.98);
  faceGrad.addColorStop(0, `rgba(42, 34, 24, 1)`);
  faceGrad.addColorStop(0.7, `rgba(18, 22, 24, 1)`);
  faceGrad.addColorStop(1, `rgba(8, 13, 16, 1)`);
  ctx.fillStyle = faceGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.96, 0, Math.PI * 2);
  ctx.fill();

  // Amber perimeter backlight glow ring
  const glowGrad = ctx.createRadialGradient(cx, cy, r * 0.62, cx, cy, r * 0.98);
  glowGrad.addColorStop(0, 'rgba(255, 174, 58, 0)');
  glowGrad.addColorStop(1, `rgba(255, 168, 52, ${clamp(0.32 * backlight, 0.14, 0.45)})`);
  ctx.fillStyle = glowGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.96, 0, Math.PI * 2);
  ctx.fill();

  // 4 tiny corner mounting screws on brass housing
  ctx.fillStyle = '#5a3a14';
  for (let i = 0; i < 4; i++) {
    const ang = Math.PI * 0.25 + i * Math.PI * 0.5;
    ctx.beginPath();
    ctx.arc(cx + Math.cos(ang) * r * 1.05, cy + Math.sin(ang) * r * 1.05, Math.max(1.5, r * 0.045), 0, Math.PI * 2);
    ctx.fill();
  }
}

function finishRoundGaugeGlass(ctx, cx, cy, r) {
  // Curved diagonal glass specular reflection crescent
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.94, 0, Math.PI * 2);
  ctx.clip();

  const sheen = ctx.createLinearGradient(cx - r * 0.85, cy - r * 0.95, cx + r * 0.45, cy + r * 0.35);
  sheen.addColorStop(0, 'rgba(255, 244, 212, 0.32)');
  sheen.addColorStop(0.38, 'rgba(255, 224, 166, 0.09)');
  sheen.addColorStop(0.46, 'rgba(255, 224, 166, 0)');
  sheen.addColorStop(1, 'rgba(255, 224, 166, 0)');
  ctx.fillStyle = sheen;
  ctx.beginPath();
  ctx.ellipse(cx - r * 0.18, cy - r * 0.36, r * 0.95, r * 0.62, -0.45, 0, Math.PI * 2);
  ctx.fill();

  // Subtle secondary bottom rim caustic
  ctx.strokeStyle = 'rgba(255, 212, 134, 0.22)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.9, Math.PI * 0.12, Math.PI * 0.52);
  ctx.stroke();

  ctx.restore();
  ctx.restore();
}

function drawNeedle(ctx, cx, cy, r, angleRad, color = '#ffce64', tailRatio = 0.24, lenRatio = 0.78) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angleRad);

  // Needle glow
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(2, r * 0.06);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-r * tailRatio, 0);
  ctx.lineTo(r * lenRatio, 0);
  ctx.stroke();

  // Crisp bright needle core
  ctx.strokeStyle = '#fff9de';
  ctx.lineWidth = Math.max(1, r * 0.025);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(r * (lenRatio - 0.04), 0);
  ctx.stroke();

  // Brass center hub cap
  ctx.fillStyle = '#e5aa40';
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(3, r * 0.12), 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2d1c0c';
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(1.5, r * 0.055), 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawGaugeLabel(ctx, cx, cy, r, topText, bottomText) {
  ctx.fillStyle = '#f8d282';
  ctx.font = `700 ${Math.max(8, Math.round(r * 0.21))}px "Trebuchet MS", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (topText) ctx.fillText(topText, cx, cy - r * 0.34);
  if (bottomText) {
    ctx.fillStyle = '#ffbe4d';
    ctx.font = `700 ${Math.max(8, Math.round(r * 0.23))}px ui-monospace, monospace`;
    ctx.fillText(bottomText, cx, cy + r * 0.42);
  }
}

function drawAirspeedGauge(ctx, cx, cy, r, speedKts, backlight) {
  beginRoundGauge(ctx, cx, cy, r, backlight);

  const startA = -Math.PI * 1.25;
  const sweep = Math.PI * 1.5;

  // Colored operational speed arcs (green cruise, amber caution, red overspeed)
  ctx.lineWidth = Math.max(2.5, r * 0.08);
  ctx.strokeStyle = '#3cc48c';
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.84, startA + sweep * 0.2, startA + sweep * 0.72);
  ctx.stroke();

  ctx.strokeStyle = '#f5b038';
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.84, startA + sweep * 0.72, startA + sweep * 0.88);
  ctx.stroke();

  ctx.strokeStyle = '#e64d36';
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.84, startA + sweep * 0.88, startA + sweep * 0.98);
  ctx.stroke();

  // Radial ticks (40 to 220 kts)
  for (let i = 0; i <= 18; i++) {
    const a = startA + (i / 18) * sweep;
    const major = i % 2 === 0;
    const r0 = r * (major ? 0.68 : 0.76);
    const r1 = r * 0.88;
    ctx.strokeStyle = major ? '#ffe4a2' : 'rgba(255, 210, 128, 0.5)';
    ctx.lineWidth = major ? 1.6 : 1;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    ctx.stroke();
  }

  drawGaugeLabel(ctx, cx, cy, r, 'AIRSPEED', `${Math.round(speedKts)} KT`);

  const norm = clamp((speedKts - 40) / 180, 0, 1);
  drawNeedle(ctx, cx, cy, r, startA + norm * sweep, '#ffca52');

  finishRoundGaugeGlass(ctx, cx, cy, r);
}

function drawAttitudeGauge(ctx, cx, cy, r, pitch, roll, backlight) {
  beginRoundGauge(ctx, cx, cy, r, backlight);

  // Rotating golden-teal artificial horizon sphere clipped inside dial
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.88, 0, Math.PI * 2);
  ctx.clip();

  ctx.translate(cx, cy);
  ctx.rotate(-roll);
  const pitchOffset = clamp((pitch / 0.55) * r * 0.72, -r * 0.75, r * 0.75);

  // Sky half (rich teal)
  ctx.fillStyle = '#116375';
  ctx.fillRect(-r * 1.4, -r * 1.5 + pitchOffset, r * 2.8, r * 1.5);
  // Earth half (warm amber-mahogany)
  ctx.fillStyle = '#7c441e';
  ctx.fillRect(-r * 1.4, pitchOffset, r * 2.8, r * 1.5);
  // Crisp glowing horizon line
  ctx.strokeStyle = '#ffdf8c';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-r * 1.2, pitchOffset);
  ctx.lineTo(r * 1.2, pitchOffset);
  ctx.stroke();

  // Pitch ladder ticks
  ctx.strokeStyle = 'rgba(255, 232, 174, 0.75)';
  ctx.lineWidth = 1.2;
  for (let p = -2; p <= 2; p++) {
    if (p === 0) continue;
    const py = pitchOffset - p * r * 0.22;
    const hw = Math.abs(p) === 1 ? r * 0.28 : r * 0.18;
    ctx.beginPath();
    ctx.moveTo(-hw, py);
    ctx.lineTo(hw, py);
    ctx.stroke();
  }
  ctx.restore();

  // Fixed miniature brass aircraft wings silhouette at dial center
  ctx.strokeStyle = '#ffd666';
  ctx.lineWidth = Math.max(2.2, r * 0.075);
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.52, cy);
  ctx.lineTo(cx - r * 0.14, cy);
  ctx.lineTo(cx - r * 0.08, cy + r * 0.1);
  ctx.moveTo(cx + r * 0.52, cy);
  ctx.lineTo(cx + r * 0.14, cy);
  ctx.lineTo(cx + r * 0.08, cy + r * 0.1);
  ctx.stroke();

  ctx.fillStyle = '#fff5cc';
  ctx.beginPath();
  ctx.arc(cx, cy, Math.max(2.2, r * 0.07), 0, Math.PI * 2);
  ctx.fill();

  // Upper bank angle caret ticks
  for (let i = -3; i <= 3; i++) {
    const a = -Math.PI * 0.5 + i * 0.26;
    ctx.strokeStyle = i === 0 ? '#ffe594' : 'rgba(255, 212, 134, 0.65)';
    ctx.lineWidth = i === 0 ? 2 : 1.1;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r * 0.78, cy + Math.sin(a) * r * 0.78);
    ctx.lineTo(cx + Math.cos(a) * r * 0.9, cy + Math.sin(a) * r * 0.9);
    ctx.stroke();
  }

  finishRoundGaugeGlass(ctx, cx, cy, r);
}

function drawAltimeterGauge(ctx, cx, cy, r, altFt, backlight) {
  beginRoundGauge(ctx, cx, cy, r, backlight);

  // 10 major divisions (0-9)
  for (let i = 0; i < 50; i++) {
    const a = -Math.PI * 0.5 + (i / 50) * Math.PI * 2;
    const major = i % 5 === 0;
    const r0 = r * (major ? 0.68 : 0.78);
    const r1 = r * 0.89;
    ctx.strokeStyle = major ? '#ffe6a6' : 'rgba(255, 206, 118, 0.45)';
    ctx.lineWidth = major ? 1.7 : 0.9;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    ctx.stroke();
  }

  drawGaugeLabel(ctx, cx, cy, r, 'ALTITUDE', `${Math.round(altFt)} FT`);

  // Short thousands hand + long hundreds hand
  const thousandsA = -Math.PI * 0.5 + ((altFt / 10000) % 1) * Math.PI * 2;
  const hundredsA = -Math.PI * 0.5 + ((altFt / 1000) % 1) * Math.PI * 2;
  drawNeedle(ctx, cx, cy, r, thousandsA, '#d88e2e', 0.16, 0.52);
  drawNeedle(ctx, cx, cy, r, hundredsA, '#ffd872', 0.24, 0.8);

  finishRoundGaugeGlass(ctx, cx, cy, r);
}

function drawVsiGauge(ctx, cx, cy, r, vsiFpm, backlight) {
  beginRoundGauge(ctx, cx, cy, r, backlight);

  // Zero on left (PI), +2000 FPM upper-right, -2000 FPM lower-right
  for (let i = -8; i <= 8; i++) {
    const a = Math.PI + (i / 8) * (Math.PI * 0.84);
    const major = i % 2 === 0;
    const r0 = r * (major ? 0.68 : 0.78);
    const r1 = r * 0.88;
    ctx.strokeStyle = i === 0 ? '#ffe7a6' : major ? '#f5c774' : 'rgba(255, 204, 120, 0.45)';
    ctx.lineWidth = major ? 1.6 : 0.9;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    ctx.stroke();
  }

  const sign = vsiFpm >= 0 ? '+' : '';
  drawGaugeLabel(ctx, cx, cy, r, 'VERT SPD', `${sign}${Math.round(vsiFpm)}`);

  const norm = clamp(vsiFpm / 2000, -1, 1);
  const ang = Math.PI + norm * Math.PI * 0.84;
  drawNeedle(ctx, cx, cy, r, ang, Math.abs(vsiFpm) > 900 ? '#ff7c4c' : '#ffcf5c');

  finishRoundGaugeGlass(ctx, cx, cy, r);
}

function drawHeadingGauge(ctx, cx, cy, r, headingDeg, backlight) {
  beginRoundGauge(ctx, cx, cy, r, backlight);

  // Rotating compass card
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((-headingDeg * Math.PI) / 180);

  for (let i = 0; i < 36; i++) {
    const a = -Math.PI * 0.5 + (i / 36) * Math.PI * 2;
    const cardinal = i % 9 === 0;
    const major = i % 3 === 0;
    const r0 = r * (cardinal ? 0.62 : major ? 0.72 : 0.8);
    const r1 = r * 0.89;
    ctx.strokeStyle = cardinal ? '#fff0ba' : 'rgba(255, 206, 122, 0.58)';
    ctx.lineWidth = cardinal ? 2 : 1;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
    ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
    ctx.stroke();
  }

  // N / E / S / W cardinal letters
  const cards = [
    { ch: 'N', ang: -Math.PI * 0.5, col: '#ff7d4e' },
    { ch: 'E', ang: 0, col: '#ffe29c' },
    { ch: 'S', ang: Math.PI * 0.5, col: '#ffe29c' },
    { ch: 'W', ang: Math.PI, col: '#ffe29c' },
  ];
  ctx.font = `700 ${Math.max(9, Math.round(r * 0.25))}px "Trebuchet MS", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < cards.length; i++) {
    const c = cards[i];
    ctx.fillStyle = c.col;
    ctx.fillText(c.ch, Math.cos(c.ang) * r * 0.48, Math.sin(c.ang) * r * 0.48);
  }
  ctx.restore();

  // Fixed brass aircraft icon in center + top lubber triangle
  ctx.fillStyle = '#ffcf58';
  ctx.beginPath();
  ctx.moveTo(cx, cy - r * 0.92);
  ctx.lineTo(cx - r * 0.1, cy - r * 0.74);
  ctx.lineTo(cx + r * 0.1, cy - r * 0.74);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#ffdf8c';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(cx, cy - r * 0.22);
  ctx.lineTo(cx, cy + r * 0.2);
  ctx.moveTo(cx - r * 0.22, cy - r * 0.02);
  ctx.lineTo(cx + r * 0.22, cy - r * 0.02);
  ctx.stroke();

  finishRoundGaugeGlass(ctx, cx, cy, r);
}

function drawGMeterRpmGauge(ctx, cx, cy, r, gLoad, rpm, backlight) {
  beginRoundGauge(ctx, cx, cy, r, backlight);

  const startA = -Math.PI * 1.2;
  const sweep = Math.PI * 1.4;

  // Smooth-flight green G arc (0.7G to 1.6G) & red Over-G zone
  ctx.lineWidth = Math.max(2.5, r * 0.08);
  ctx.strokeStyle = '#38d49c';
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.84, startA + sweep * 0.34, startA + sweep * 0.56);
  ctx.stroke();

  ctx.strokeStyle = '#e85238';
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.84, startA + sweep * 0.76, startA + sweep * 1.0);
  ctx.stroke();

  for (let i = 0; i <= 15; i++) {
    const a = startA + (i / 15) * sweep;
    const major = i % 3 === 0;
    const r0 = r * (major ? 0.68 : 0.78);
    const r1 = r * 0.88;
    ctx.strokeStyle = major ? '#ffe4a2' : 'rgba(255, 206, 122, 0.45)';
    ctx.lineWidth = major ? 1.6 : 0.9;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    ctx.stroke();
  }

  drawGaugeLabel(ctx, cx, cy, r, `${Math.round(rpm)} RPM`, `${gLoad.toFixed(2)} G`);

  // Secondary subtle RPM needle + primary bright G-load needle
  const rpmNorm = clamp((rpm - 600) / 2300, 0, 1);
  const gNorm = clamp((gLoad + 1.0) / 5.0, 0, 1);
  drawNeedle(ctx, cx, cy, r, startA + rpmNorm * sweep, '#4fd6c4', 0.14, 0.58);
  drawNeedle(ctx, cx, cy, r, startA + gNorm * sweep, gLoad > 2.4 ? '#ff6444' : '#ffd25a', 0.22, 0.8);

  finishRoundGaugeGlass(ctx, cx, cy, r);
}

function renderWarningLampStrip(ctx, width, panelTop, panelH, aircraft, courseState, backlight) {
  const lamps = [
    { label: 'STALL', active: aircraft.stallWarning, onColor: '#ff4b36', glow: 'rgba(255, 75, 54, 0.75)' },
    { label: 'LOW ALT', active: aircraft.lowAltWarning, onColor: '#ff9632', glow: 'rgba(255, 150, 50, 0.72)' },
    { label: 'OVER-G', active: aircraft.overGWarning, onColor: '#ff5244', glow: 'rgba(255, 82, 68, 0.75)' },
    { label: 'FLAPS', active: aircraft.flaps > 0.25, onColor: '#ffd258', glow: 'rgba(255, 210, 88, 0.72)' },
    { label: 'SMOOTH', active: (courseState ? courseState.smoothness : 100) >= 88 && !aircraft.stallWarning, onColor: '#3ce8a4', glow: 'rgba(60, 232, 164, 0.72)' },
  ];

  const stripW = Math.min(width * 0.44, 430);
  const lampW = stripW / lamps.length - 8;
  const lampH = clamp(panelH * 0.11, 16, 22);
  const startX = width * 0.5 - stripW * 0.5;
  const y = panelTop + panelH * 0.075;

  ctx.save();
  for (let i = 0; i < lamps.length; i++) {
    const lamp = lamps[i];
    const x = startX + i * (lampW + 8);

    // Brass lamp housing
    ctx.fillStyle = '#24180f';
    ctx.strokeStyle = 'rgba(218, 164, 72, 0.55)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(x, y, lampW, lampH, 4);
    ctx.fill();
    ctx.stroke();

    // Lit glow halo when active
    if (lamp.active) {
      ctx.save();
      ctx.shadowColor = lamp.glow;
      ctx.shadowBlur = 12 * backlight;
      ctx.fillStyle = lamp.onColor;
      ctx.beginPath();
      ctx.roundRect(x + 2, y + 2, lampW - 4, lampH - 4, 3);
      ctx.fill();
      ctx.restore();
    } else {
      ctx.fillStyle = 'rgba(42, 34, 28, 0.85)';
      ctx.beginPath();
      ctx.roundRect(x + 2, y + 2, lampW - 4, lampH - 4, 3);
      ctx.fill();
    }

    ctx.fillStyle = lamp.active ? '#160d06' : 'rgba(210, 184, 142, 0.4)';
    ctx.font = `700 ${Math.max(9, Math.round(lampH * 0.54))}px "Trebuchet MS", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(lamp.label, x + lampW * 0.5, y + lampH * 0.53);
  }
  ctx.restore();
}

function renderThrottleQuadrant(ctx, width, height, panelTop, throttle, livery) {
  const qx = width * 0.048;
  const qy = panelTop + (height - panelTop) * 0.24;
  const qh = (height - panelTop) * 0.58;
  const qw = clamp(width * 0.028, 22, 36);

  ctx.save();
  ctx.fillStyle = '#18100a';
  ctx.strokeStyle = livery.brassMid;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(qx, qy, qw, qh, 6);
  ctx.fill();
  ctx.stroke();

  // Slot & amber fill bar
  const slotX = qx + qw * 0.5 - 3;
  const slotTop = qy + 12;
  const slotH = qh - 24;
  ctx.fillStyle = '#090604';
  ctx.fillRect(slotX, slotTop, 6, slotH);

  const fillH = slotH * clamp(throttle, 0, 1);
  ctx.fillStyle = '#f5b23c';
  ctx.fillRect(slotX + 1, slotTop + slotH - fillH, 4, fillH);

  // Brass throttle knob
  const knobY = slotTop + slotH - fillH;
  const knobGrad = ctx.createLinearGradient(qx - 4, knobY - 8, qx + qw + 4, knobY + 8);
  knobGrad.addColorStop(0, '#ffe394');
  knobGrad.addColorStop(0.5, '#c88c28');
  knobGrad.addColorStop(1, '#6e4512');
  ctx.fillStyle = knobGrad;
  ctx.beginPath();
  ctx.roundRect(qx - 5, knobY - 8, qw + 10, 16, 5);
  ctx.fill();

  ctx.fillStyle = '#f7d486';
  ctx.font = '700 10px "Trebuchet MS", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('THR', qx + qw * 0.5, qy - 7);
  ctx.restore();
}

function renderControlYoke(ctx, width, height, panelTop, controlRoll, controlPitch, livery) {
  const cx = width * 0.5;
  const baseY = height + 18 + controlPitch * 16;
  const yokeW = clamp(width * 0.21, 180, 290);
  const yokeH = clamp((height - panelTop) * 0.44, 72, 118);

  ctx.save();
  ctx.translate(cx, baseY - yokeH * 0.36);
  ctx.rotate(controlRoll * 0.34);

  // Central steering column shaft
  ctx.fillStyle = '#18110c';
  ctx.fillRect(-14, 0, 28, yokeH * 0.9);

  // Curved stitched leather & brass yoke horn arc
  ctx.strokeStyle = '#1c120d';
  ctx.lineWidth = 22;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-yokeW * 0.5, -yokeH * 0.44);
  ctx.quadraticCurveTo(-yokeW * 0.46, yokeH * 0.08, 0, yokeH * 0.04);
  ctx.quadraticCurveTo(yokeW * 0.46, yokeH * 0.08, yokeW * 0.5, -yokeH * 0.44);
  ctx.stroke();

  // Warm leather highlight along upper edge of yoke horns
  ctx.strokeStyle = 'rgba(218, 164, 88, 0.32)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-yokeW * 0.49, -yokeH * 0.44);
  ctx.quadraticCurveTo(-yokeW * 0.44, yokeH * 0.02, 0, -2);
  ctx.quadraticCurveTo(yokeW * 0.44, yokeH * 0.02, yokeW * 0.49, -yokeH * 0.44);
  ctx.stroke();

  // Center art-deco brass medallion boss
  const hubGrad = ctx.createRadialGradient(-6, -6, 2, 0, 0, 26);
  hubGrad.addColorStop(0, livery.brassHighlight);
  hubGrad.addColorStop(0.55, livery.brassMid);
  hubGrad.addColorStop(1, livery.brassDark);
  ctx.fillStyle = hubGrad;
  ctx.beginPath();
  ctx.arc(0, 2, 23, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#1a110a';
  ctx.beginPath();
  ctx.arc(0, 2, 16, 0, Math.PI * 2);
  ctx.fill();

  // Winged GH emblem inside yoke hub
  ctx.fillStyle = '#ffd978';
  ctx.font = '700 11px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('GH', 0, 3);

  ctx.restore();
}

/**
 * Compact illuminated 6-gauge brass console strip for Chase View so every chase screenshot
 * also features crisp lit round instruments and warning lamps at the bottom margin.
 */
export function renderChaseInstrumentBar(ctx, width, height, aircraft, livery, lighting, courseState) {
  const barW = Math.min(width * 0.72, 760);
  const barH = clamp(height * 0.145, 86, 114);
  const bx = (width - barW) * 0.5;
  const by = height - barH - 14;

  ctx.save();

  // Translucent dark-mahogany & brass instrument pod
  const podGrad = ctx.createLinearGradient(bx, by, bx, by + barH);
  podGrad.addColorStop(0, 'rgba(30, 20, 14, 0.9)');
  podGrad.addColorStop(1, 'rgba(12, 14, 16, 0.94)');
  ctx.fillStyle = podGrad;
  ctx.strokeStyle = 'rgba(235, 182, 82, 0.78)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(bx, by, barW, barH, 16);
  ctx.fill();
  ctx.stroke();

  const r = clamp(barH * 0.36, 26, 40);
  const cy = by + barH * 0.54;
  const span = barW - r * 3.1;
  const startX = bx + r * 1.55;
  const step = span / 5;
  const bl = lighting.cockpitBacklight;

  const speedKts = aircraft.speed * 1.94384;
  const altFt = aircraft.y * 3.28084;
  const vsiFpm = aircraft.vsi * 196.85;
  const headingDeg = (((aircraft.yaw * 180) / Math.PI) % 360 + 360) % 360;

  drawAirspeedGauge(ctx, startX + step * 0, cy, r, speedKts, bl);
  drawAttitudeGauge(ctx, startX + step * 1, cy, r, aircraft.pitch, aircraft.roll, bl);
  drawAltimeterGauge(ctx, startX + step * 2, cy, r, altFt, bl);
  drawVsiGauge(ctx, startX + step * 3, cy, r, vsiFpm, bl);
  drawHeadingGauge(ctx, startX + step * 4, cy, r, headingDeg, bl);
  drawGMeterRpmGauge(ctx, startX + step * 5, cy, r, aircraft.gLoad, aircraft.rpm, bl);

  // Subtle lit status dots on top border of chase pod
  const smoothOk = (courseState ? courseState.smoothness : 100) >= 88;
  const indicators = [
    { x: bx + 26, on: aircraft.stallWarning, col: '#ff4b36' },
    { x: bx + 42, on: aircraft.lowAltWarning, col: '#ff9632' },
    { x: bx + barW - 42, on: aircraft.flaps > 0.25, col: '#ffd258' },
    { x: bx + barW - 26, on: smoothOk, col: '#3ce8a4' },
  ];
  for (let i = 0; i < indicators.length; i++) {
    const ind = indicators[i];
    ctx.fillStyle = ind.on ? ind.col : 'rgba(120, 108, 92, 0.32)';
    ctx.beginPath();
    ctx.arc(ind.x, by + 11, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}
