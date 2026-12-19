/**
 * Master 3D Golden-Hour Scene Composition Pipeline.
 * Coordinates camera setup (hero cockpit vs dynamic chase view) and draws all visual layers
 * in strict atmospheric depth order:
 * Sky & Low Sun -> Distant Ridges -> Glittering Sea -> Shaded 3D Terrain Mesh ->
 * Coastal Landmarks -> Volumetric Cloud Banks -> Glowing 3D Amber Rings ->
 * Chase Monoplane OR Hero Cockpit Panel -> Crisp Art-Deco HUD.
 */

import { createCamera, updateCameraPose } from '../math/projection.js';
import { orientationBasis } from '../math/vec3.js';
import { renderSkyAndHorizon } from './skyRenderer.js';
import { renderGlitteringSea } from './seaRenderer.js';
import { renderTerrainMesh } from './terrainRenderer.js';
import { renderCoastalLandmarks } from './landmarkRenderer.js';
import { renderCloudBanks } from './cloudRenderer.js';
import { renderCourseRings } from './ringRenderer.js';
import { renderChaseAircraft } from './aircraftRenderer.js';
import { renderHeroCockpit, renderChaseInstrumentBar } from './cockpitRenderer.js';
import { renderFlightHud } from './hudRenderer.js';

export function createSceneRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const camera = createCamera(canvas.width || 1280, canvas.height || 720, 58, 0.42);

  function renderFrame(world) {
    const width = world.width || canvas.width;
    const height = world.height || canvas.height;
    const { aircraft, courseState, lighting, livery, cloudBanks, cameraMode, timeSec, hudOptions } = world;

    // Configure 3D camera pose for Cockpit vs Chase mode
    if (cameraMode === 'chase') {
      const basis = orientationBasis(aircraft.yaw, aircraft.pitch, aircraft.roll);
      // Camera sits 16.5m behind and 4.0m above aircraft so the polished plane frames the lower center
      // while looking straight ahead through the next glowing amber ring!
      const camPos = {
        x: aircraft.x - basis.forward.x * 16.8 + basis.up.x * 3.8,
        y: aircraft.y - basis.forward.y * 16.8 + basis.up.y * 3.8,
        z: aircraft.z - basis.forward.z * 16.8 + basis.up.z * 3.8,
      };
      // Slight horizon pitch offset so the plane sits gracefully below dead-center ring
      updateCameraPose(
        camera,
        camPos,
        aircraft.yaw,
        aircraft.pitch - 0.04,
        aircraft.roll * 0.35,
        width,
        height,
        0.44,
        58
      );
    } else {
      // Hero cockpit view: eye right inside greenhouse canopy looking over brass-and-cream nose
      // Horizon placed at 36% height so bottom third holds the 6-gauge mahogany instrument panel
      // while ring dead-centre ahead sits cleanly in the middle of the windshield!
      updateCameraPose(
        camera,
        { x: aircraft.x, y: aircraft.y + 1.0, z: aircraft.z },
        aircraft.yaw,
        aircraft.pitch,
        aircraft.roll,
        width,
        height,
        0.37,
        56
      );
    }

    // Layer 1: Golden-hour sky dome, stars, low sun lens glow, & distant hazy mountain ridges
    const { horizon, sunProj } = renderSkyAndHorizon(ctx, camera, lighting);

    // Layer 2: Glittering perspective ocean & sun-path water reflections
    renderGlitteringSea(ctx, camera, lighting, horizon, sunProj, timeSec);

    // Layer 3: Shaded 3D heightfield coastal terrain mesh with long golden-hour terrain shadows
    renderTerrainMesh(ctx, camera, lighting);

    // Layer 4: 3D Coastal Landmarks (Headland Runway, Cape Aurelia Lighthouse, Port Solis Harbour)
    renderCoastalLandmarks(ctx, camera, lighting, timeSec);

    // Layer 5: Volumetric sunlit cloud banks below and beside the flight corridor
    renderCloudBanks(ctx, camera, cloudBanks, lighting, timeSec);

    // Layer 6: Glowing 3D amber target hoops & slalom guide beads
    renderCourseRings(ctx, camera, courseState, timeSec);

    // Layer 7: Aircraft interior (Hero Cockpit) OR 3D Chase Monoplane + Chase Instrument Console
    if (cameraMode === 'chase') {
      renderChaseAircraft(ctx, camera, aircraft, livery, timeSec);
      if (!hudOptions.photoMode) {
        renderChaseInstrumentBar(ctx, width, height, aircraft, livery, lighting, courseState);
      }
    } else {
      renderHeroCockpit(ctx, width, height, aircraft, livery, lighting, courseState, timeSec);
    }

    // Layer 8: Crisp warm cinema vignette (subtle edge framing, zero flatness)
    renderCinemaVignette(ctx, width, height);

    // Layer 9: Huge readable ALT/SPD/HDG HUD, compass, minimap, & cover banner
    if (hudOptions.showHud !== false) {
      renderFlightHud(ctx, camera, aircraft, courseState, hudOptions);
    }
  }

  return { renderFrame, camera };
}

function renderCinemaVignette(ctx, width, height) {
  ctx.save();
  const vig = ctx.createRadialGradient(
    width * 0.5,
    height * 0.45,
    Math.min(width, height) * 0.36,
    width * 0.5,
    height * 0.5,
    Math.hypot(width, height) * 0.6
  );
  vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vig.addColorStop(1, 'rgba(4, 16, 22, 0.34)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();
}
