/**
 * High-contrast, thumbnail-readable Art-Deco HUD & Coastal Minimap Renderer.
 * Renders huge crisp ALT, SPD, HDG readouts with safe margins, compass ribbon,
 * next-ring 3D/off-screen arrow, score/smoothness/G-meter telemetry, warnings,
 * coastal minimap, and optional tasteful cover title banner.
 */

import { projectPoint } from '../math/projection.js';
import { getActiveObjective } from '../world/courseManager.js';
import { HEADLAND_RUNWAY, CAPE_LIGHTHOUSE } from '../data/landmarks.js';
import { getCoastlineX } from '../world/terrain.js';
import { clamp } from '../math/vec3.js';

function formatTime(sec) {
  const s = Math.max(0, Math.floor(sec));
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

function drawHudCard(ctx, x, y, w, h, border = 'rgba(244, 192, 92, 0.85)') {
  ctx.save();
  ctx.fillStyle = 'rgba(7, 29, 38, 0.82)';
  ctx.strokeStyle = border;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.stroke();

  // Subtle top brass highlight line
  ctx.strokeStyle = 'rgba(255, 232, 168, 0.4)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x + 10, y + 2);
  ctx.lineTo(x + w - 10, y + 2);
  ctx.stroke();
  ctx.restore();
}

/**
 * Renders the full flight HUD (skipped cleanly in photo mode).
 */
export function renderFlightHud(ctx, camera, aircraft, courseState, options) {
  const { width, height } = camera;
  const { photoMode, showCoverBanner, mouseYokeActive } = options;

  if (photoMode) {
    return;
  }

  const margin = Math.max(20, Math.round(width * 0.022));
  const speedKts = Math.round(aircraft.speed * 1.94384);
  const altFt = Math.round(aircraft.y * 3.28084);
  const headingDeg = Math.round((((aircraft.yaw * 180) / Math.PI) % 360 + 360) % 360) % 360;
  const hdgText = `${String(headingDeg).padStart(3, '0')}°`;

  const cardH = clamp(Math.round(height * 0.095), 58, 72);
  const bigCardW = clamp(Math.round(width * 0.128), 132, 168);
  const labelSize = clamp(Math.round(height * 0.019), 12, 15);
  const valueSize = clamp(Math.round(height * 0.044), 26, 36);
  const unitSize = clamp(Math.round(height * 0.018), 11, 14);

  // TOP-LEFT: Huge SPD & ALT telemetry cards
  drawPrimaryMetricCard(ctx, margin, margin, bigCardW, cardH, 'SPD', String(speedKts), 'KTS', labelSize, valueSize, unitSize, '#ffd978');
  drawPrimaryMetricCard(ctx, margin + bigCardW + 12, margin, bigCardW, cardH, 'ALT', String(altFt), 'FT', labelSize, valueSize, unitSize, '#7ff0dc');

  // TOP-RIGHT: Huge HDG card + Course Score / Ring / Smoothness card
  const hdgX = width - margin - bigCardW;
  drawPrimaryMetricCard(ctx, hdgX, margin, bigCardW, cardH, 'HDG', hdgText, 'MAG', labelSize, valueSize, unitSize, '#ffca64');

  const missionCardW = clamp(Math.round(width * 0.165), 165, 224);
  const missionX = hdgX - missionCardW - 12;
  drawMissionSummaryCard(ctx, missionX, margin, missionCardW, cardH, courseState, aircraft);

  // TOP-CENTER: Either Cover Title Banner (?shot=cover) OR Compass Tape + Objective
  if (showCoverBanner) {
    renderCoverTitleBanner(ctx, width, margin, cardH);
  } else {
    renderCompassAndObjective(ctx, width, margin, headingDeg, aircraft, courseState);
  }

  // 3D Next-Ring / Runway Directional Indicator & Distance
  renderObjectiveReticle(ctx, camera, aircraft, courseState);

  // Mid-Right Coastal Minimap (cleanly positioned above the instrument panel)
  renderCoastalMinimap(ctx, width, height, margin, margin + cardH + 14, aircraft, courseState);

  // Mid-Left Compact Flight Telemetry Badge (G-Meter, Smoothness %, Flaps, Camera Hint)
  renderLeftTelemetryPill(ctx, margin, margin + cardH + 14, aircraft, courseState, options.cameraMode, mouseYokeActive);

  // Ring Cleared Pop-up Flash
  if (courseState.lastRingEvent) {
    renderRingClearedCallout(ctx, width, height, courseState.lastRingEvent);
  }

  // Urgent Stall / Low Altitude / Over-G Warnings
  if (aircraft.stallWarning || aircraft.lowAltWarning) {
    renderUrgentWarningBanner(ctx, width, height, aircraft);
  }
}

function drawPrimaryMetricCard(ctx, x, y, w, h, label, value, unit, labelSize, valueSize, unitSize, accentColor) {
  drawHudCard(ctx, x, y, w, h);
  ctx.save();

  // Top label bar
  ctx.fillStyle = accentColor;
  ctx.font = `800 ${labelSize}px "Trebuchet MS", system-ui, sans-serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(label, x + 12, y + 8);

  ctx.fillStyle = 'rgba(232, 214, 178, 0.72)';
  ctx.font = `700 ${unitSize}px "Trebuchet MS", system-ui, sans-serif`;
  ctx.textAlign = 'right';
  ctx.fillText(unit, x + w - 12, y + 9);

  // Huge high-contrast numeral
  ctx.fillStyle = '#fff9e6';
  ctx.font = `800 ${valueSize}px ui-monospace, "Cascadia Mono", Consolas, monospace`;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'bottom';
  ctx.fillText(value, x + w - 12, y + h - 6);

  ctx.restore();
}

function drawMissionSummaryCard(ctx, x, y, w, h, courseState, aircraft) {
  drawHudCard(ctx, x, y, w, h, 'rgba(116, 224, 210, 0.65)');
  ctx.save();

  const ringsLabel = `RING ${Math.min(courseState.ringsCleared + 1, courseState.totalRings)}/${courseState.totalRings}`;
  const isFinalApproach = courseState.ringsCleared >= courseState.totalRings;

  ctx.fillStyle = isFinalApproach ? '#58f2b4' : '#ffd574';
  ctx.font = '800 13px "Trebuchet MS", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(isFinalApproach ? 'FINAL APPROACH' : ringsLabel, x + 12, y + 9);

  ctx.fillStyle = '#e5f5f2';
  ctx.font = '700 13px ui-monospace, monospace';
  ctx.textAlign = 'right';
  ctx.fillText(formatTime(courseState.elapsedSec), x + w - 12, y + 9);

  // Bottom row: Score & Smoothness %
  ctx.fillStyle = '#fff6dc';
  ctx.font = '800 20px ui-monospace, monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'bottom';
  ctx.fillText(`${courseState.score.toLocaleString()} PTS`, x + 12, y + h - 8);

  ctx.fillStyle = courseState.smoothness >= 88 ? '#4ef0b0' : '#ffcb62';
  ctx.font = '700 13px "Trebuchet MS", system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`${courseState.smoothness}% SM`, x + w - 12, y + h - 10);

  ctx.restore();
}

function renderCoverTitleBanner(ctx, width, margin, cardH) {
  const bannerW = clamp(Math.round(width * 0.285), 290, 390);
  const bannerH = cardH;
  const x = (width - bannerW) * 0.5;
  const y = margin;

  ctx.save();
  const grad = ctx.createLinearGradient(x, y, x, y + bannerH);
  grad.addColorStop(0, 'rgba(9, 34, 46, 0.88)');
  grad.addColorStop(1, 'rgba(18, 44, 52, 0.82)');
  ctx.fillStyle = grad;
  ctx.strokeStyle = '#f2be54';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.roundRect(x, y, bannerW, bannerH, 12);
  ctx.fill();
  ctx.stroke();

  // Art-deco inner gold rule
  ctx.strokeStyle = 'rgba(255, 224, 138, 0.45)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x + 5, y + 5, bannerW - 10, bannerH - 10, 8);
  ctx.stroke();

  // Game Title
  ctx.fillStyle = '#ffe290';
  ctx.font = `700 ${clamp(Math.round(bannerW * 0.088), 24, 34)}px Georgia, "Times New Roman", serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('GILDED HORIZON', width * 0.5, y + bannerH * 0.44);

  // Subtle subtitle
  ctx.fillStyle = '#9be8e0';
  ctx.font = '700 11px "Trebuchet MS", system-ui, sans-serif';
  ctx.fillText('AURELIA COASTAL FLIGHT  •  9 COURSES', width * 0.5, y + bannerH * 0.78);
  ctx.restore();
}

function renderCompassAndObjective(ctx, width, margin, headingDeg, aircraft, courseState) {
  const tapeW = clamp(Math.round(width * 0.27), 240, 350);
  const tapeH = 38;
  const x = (width - tapeW) * 0.5;
  const y = margin;

  drawHudCard(ctx, x, y, tapeW, tapeH, 'rgba(244, 192, 92, 0.7)');

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x + 6, y + 2, tapeW - 12, tapeH - 4, 6);
  ctx.clip();

  const pxPerDeg = tapeW / 90;
  const startDeg = Math.floor((headingDeg - 50) / 10) * 10;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (let d = startDeg; d <= headingDeg + 50; d += 10) {
    const norm = ((d % 360) + 360) % 360;
    const tx = width * 0.5 + (d - headingDeg) * pxPerDeg;
    const isCard = norm % 90 === 0;
    const label = norm === 0 ? 'N' : norm === 90 ? 'E' : norm === 180 ? 'S' : norm === 270 ? 'W' : String(norm / 10).padStart(2, '0');

    ctx.strokeStyle = isCard ? '#ffe28e' : 'rgba(255, 224, 152, 0.5)';
    ctx.lineWidth = isCard ? 1.8 : 1;
    ctx.beginPath();
    ctx.moveTo(tx, y + 4);
    ctx.lineTo(tx, y + (isCard ? 12 : 9));
    ctx.stroke();

    ctx.fillStyle = norm === 0 ? '#ff8b60' : isCard ? '#fff0bd' : 'rgba(232, 224, 200, 0.8)';
    ctx.font = isCard ? '800 13px "Trebuchet MS", sans-serif' : '700 11px ui-monospace, monospace';
    ctx.fillText(label, tx, y + 24);
  }

  // Active objective bearing diamond on compass tape
  const obj = getActiveObjective(courseState);
  const targetBearing = ((Math.atan2(obj.x - aircraft.x, obj.z - aircraft.z) * 180) / Math.PI + 360) % 360;
  let diff = targetBearing - headingDeg;
  if (diff > 180) diff -= 360;
  if (diff < -180) diff += 360;
  const markerX = clamp(width * 0.5 + diff * pxPerDeg, x + 14, x + tapeW - 14);
  ctx.fillStyle = '#ffbe3d';
  ctx.beginPath();
  ctx.moveTo(markerX, y + tapeH - 3);
  ctx.lineTo(markerX - 5, y + tapeH - 10);
  ctx.lineTo(markerX + 5, y + tapeH - 10);
  ctx.closePath();
  ctx.fill();

  ctx.restore();

  // Center heading lubber caret
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath();
  ctx.moveTo(width * 0.5, y + 2);
  ctx.lineTo(width * 0.5 - 5, y - 5);
  ctx.lineTo(width * 0.5 + 5, y - 5);
  ctx.closePath();
  ctx.fill();

  // Objective name pill below compass tape
  const distM = Math.round(Math.hypot(obj.x - aircraft.x, obj.y - aircraft.y, obj.z - aircraft.z));
  ctx.save();
  ctx.fillStyle = 'rgba(7, 29, 38, 0.78)';
  ctx.strokeStyle = 'rgba(244, 192, 92, 0.55)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(width * 0.5 - 135, y + tapeH + 6, 270, 24, 6);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#ffe49e';
  ctx.font = '700 12px "Trebuchet MS", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${obj.label}  •  ${distM}m`, width * 0.5, y + tapeH + 18);
  ctx.restore();
}

function renderObjectiveReticle(ctx, camera, aircraft, courseState) {
  const obj = getActiveObjective(courseState);
  const distM = Math.round(Math.hypot(obj.x - aircraft.x, obj.y - aircraft.y, obj.z - aircraft.z));
  const p = projectPoint(camera, obj.x, obj.y, obj.z);
  const { width, height } = camera;
  const padX = 72;
  const padTop = 104;
  const padBottom = height * 0.36;

  ctx.save();
  if (p && p.x > padX && p.x < width - padX && p.y > padTop && p.y < height - padBottom) {
    // Crisp golden distance tag just above the projected ring/runway center (keeps ring interior clear!)
    const tagY = Math.max(padTop, p.y - clamp(p.scale * 38, 22, 110));
    ctx.fillStyle = 'rgba(8, 30, 40, 0.75)';
    ctx.strokeStyle = obj.type === 'runway' ? '#58f2b4' : '#ffca52';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(p.x - 42, tagY - 12, 84, 22, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = obj.type === 'runway' ? '#a6ffda' : '#fff0be';
    ctx.font = '800 12px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(obj.type === 'runway' ? `RWY ${distM}m` : `${distM}m`, p.x, tagY - 1);
  } else {
    // Off-screen directional arrow along safe frame edge
    const raw = projectPoint(camera, obj.x, obj.y, obj.z, true);
    let dx = raw ? raw.x - camera.cx : 0;
    let dy = raw ? raw.y - camera.cy : -1;
    if (raw && raw.z < 0) {
      dx = -dx;
      dy = -dy;
    }
    const ang = Math.atan2(dy, dx);
    const rx = width * 0.38;
    const ry = height * 0.26;
    const ax = clamp(camera.cx + Math.cos(ang) * rx, padX, width - padX);
    const ay = clamp(camera.cy + Math.sin(ang) * ry, padTop, height - padBottom);

    ctx.translate(ax, ay);
    ctx.rotate(ang);
    ctx.fillStyle = '#ffc94a';
    ctx.strokeStyle = '#140c06';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(16, 0);
    ctx.lineTo(-10, -10);
    ctx.lineTo(-5, 0);
    ctx.lineTo(-10, 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function renderCoastalMinimap(ctx, width, height, margin, topY, aircraft, courseState) {
  const mapW = clamp(Math.round(width * 0.105), 108, 138);
  const mapH = clamp(Math.round(height * 0.21), 124, 162);
  const x = width - margin - mapW;
  const y = topY;

  drawHudCard(ctx, x, y, mapW, mapH, 'rgba(244, 192, 92, 0.72)');

  const worldMinX = -650;
  const worldMaxX = 550;
  const worldMinZ = 200;
  const worldMaxZ = 4150;

  const mapX = (wx) => x + 8 + clamp((wx - worldMinX) / (worldMaxX - worldMinX), 0, 1) * (mapW - 16);
  const mapY = (wz) => y + mapH - 10 - clamp((wz - worldMinZ) / (worldMaxZ - worldMinZ), 0, 1) * (mapH - 28);

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x + 4, y + 18, mapW - 8, mapH - 22, 6);
  ctx.clip();

  // Sea fill
  ctx.fillStyle = '#073140';
  ctx.fillRect(x + 4, y + 18, mapW - 8, mapH - 22);

  // Mainland coastal silhouette
  ctx.fillStyle = '#6c7a52';
  ctx.beginPath();
  ctx.moveTo(x + mapW, y + mapH);
  for (let wz = worldMinZ; wz <= worldMaxZ; wz += 140) {
    ctx.lineTo(mapX(getCoastlineX(wz)), mapY(wz));
  }
  ctx.lineTo(x + mapW, y + 18);
  ctx.closePath();
  ctx.fill();

  // Headland runway strip on minimap
  ctx.strokeStyle = '#f8efd4';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(mapX(HEADLAND_RUNWAY.centerX), mapY(HEADLAND_RUNWAY.startZ));
  ctx.lineTo(mapX(HEADLAND_RUNWAY.centerX), mapY(HEADLAND_RUNWAY.endZ));
  ctx.stroke();

  // Cape Aurelia Lighthouse dot
  ctx.fillStyle = '#ff7248';
  ctx.beginPath();
  ctx.arc(mapX(CAPE_LIGHTHOUSE.x), mapY(CAPE_LIGHTHOUSE.z), 3.2, 0, Math.PI * 2);
  ctx.fill();

  // Course rings (amber upcoming, emerald cleared)
  for (let i = 0; i < courseState.rings.length; i++) {
    const r = courseState.rings[i];
    const rx = mapX(r.x);
    const ry = mapY(r.z);
    const isNext = i === courseState.nextRingIndex;
    ctx.strokeStyle = r.cleared ? '#4ce8a8' : isNext ? '#fff3b8' : '#f2aa3c';
    ctx.lineWidth = isNext ? 2.4 : 1.5;
    ctx.beginPath();
    ctx.arc(rx, ry, isNext ? 5.2 : 3.5, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Player heading chevron
  const px = mapX(aircraft.x);
  const py = mapY(aircraft.z);
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(aircraft.yaw);
  ctx.fillStyle = '#ffd966';
  ctx.strokeStyle = '#071c26';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(0, -7);
  ctx.lineTo(5, 6);
  ctx.lineTo(0, 3);
  ctx.lineTo(-5, 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  ctx.restore();

  // Minimap header label
  ctx.fillStyle = '#f7d384';
  ctx.font = '800 10px "Trebuchet MS", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText('AURELIA CHART', x + mapW * 0.5, y + 5);
}

function renderLeftTelemetryPill(ctx, x, y, aircraft, courseState, cameraMode, mouseYokeActive) {
  const w = 188;
  const h = 52;
  drawHudCard(ctx, x, y, w, h, 'rgba(244, 192, 92, 0.55)');

  ctx.save();
  ctx.font = '700 12px ui-monospace, monospace';
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';

  ctx.fillStyle = aircraft.gLoad > 2.3 ? '#ff7654' : '#ffe39a';
  ctx.fillText(`G-LOAD ${aircraft.gLoad.toFixed(2)}G`, x + 11, y + 9);

  ctx.fillStyle = '#8ef0e0';
  ctx.textAlign = 'right';
  ctx.fillText(`THR ${Math.round(aircraft.throttle * 100)}%`, x + w - 11, y + 9);

  ctx.fillStyle = 'rgba(232, 224, 200, 0.85)';
  ctx.font = '700 11px "Trebuchet MS", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(cameraMode === 'cockpit' ? 'CAM: COCKPIT [C]' : 'CAM: CHASE [C]', x + 11, y + 30);

  ctx.fillStyle = mouseYokeActive ? '#56f2b4' : 'rgba(232, 214, 174, 0.72)';
  ctx.textAlign = 'right';
  ctx.fillText(mouseYokeActive ? 'YOKE: ON' : '[H] HELP', x + w - 11, y + 30);
  ctx.restore();
}

function renderRingClearedCallout(ctx, width, height, ev) {
  ctx.save();
  const w = 260;
  const h = 44;
  const x = (width - w) * 0.5;
  const y = height * 0.2;
  drawHudCard(ctx, x, y, w, h, '#ffd86b');
  ctx.fillStyle = '#fff5cc';
  ctx.font = '800 15px "Trebuchet MS", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${ev.label.toUpperCase()}  +${ev.points} (${ev.accuracyPct}%)`, width * 0.5, y + h * 0.52);
  ctx.restore();
}

function renderUrgentWarningBanner(ctx, width, height, aircraft) {
  const text = aircraft.stallWarning ? 'STALL WARNING — LOWER NOSE & ADD THROTTLE' : 'LOW ALTITUDE — PULL UP';
  const color = aircraft.stallWarning ? '#ff523d' : '#ff9836';
  const w = 390;
  const h = 38;
  const x = (width - w) * 0.5;
  const y = height * 0.145;

  ctx.save();
  ctx.fillStyle = 'rgba(42, 10, 8, 0.88)';
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#ffeae4';
  ctx.font = '800 14px "Trebuchet MS", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, width * 0.5, y + h * 0.52);
  ctx.restore();
}
