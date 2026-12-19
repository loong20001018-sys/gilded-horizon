/**
 * 6-DOF coastal grand-tourer flight dynamics model.
 * Simulates propeller thrust, lift/drag polar, flaps, bank-to-turn aerodynamics,
 * stall onset & nose-drop buffet, G-load, smoothness jerk tracking, and ground/runway contact.
 */

import { clamp, lerp, wrapAngle, orientationBasis } from '../math/vec3.js';
import { getTerrainHeight, isOnHeadlandRunway } from '../world/terrain.js';
import { HEADLAND_RUNWAY } from '../data/landmarks.js';

const GRAVITY = 9.81;

export function createAircraftState(startPose) {
  return {
    x: startPose.x,
    y: startPose.y,
    z: startPose.z,
    yaw: startPose.yaw || 0,
    pitch: startPose.pitch || 0,
    roll: startPose.roll || 0,
    speed: startPose.speed || 70,
    throttle: 0.78,
    rpm: 2300,
    flaps: 0,
    pitchRate: 0,
    rollRate: 0,
    yawRate: 0,
    gLoad: 1.0,
    vsi: 0,
    aoa: 0.04,
    angularJerk: 0,
    propAngle: 0,
    controlPitch: 0,
    controlRoll: 0,
    controlYaw: 0,
    stallWarning: false,
    lowAltWarning: false,
    overGWarning: false,
    onRunway: false,
    crashed: false,
    crashReason: '',
    terrainAltitude: 0,
    agl: startPose.y,
  };
}

/**
 * Steps aircraft flight dynamics by dt seconds.
 * Returns { landedOnRunway: boolean, crashed: boolean, crashReason: string }.
 */
export function stepFlightPhysics(aircraft, input, dt) {
  if (aircraft.crashed || aircraft.onRunway) {
    return { landedOnRunway: aircraft.onRunway, crashed: aircraft.crashed, crashReason: aircraft.crashReason };
  }

  // Throttle control
  aircraft.throttle = clamp(aircraft.throttle + input.throttleDelta * dt * 0.58, 0.12, 1.0);
  if (input.flapsTarget !== undefined) {
    aircraft.flaps = lerp(aircraft.flaps, input.flapsTarget, clamp(dt * 4.0, 0, 1));
  }

  // Smooth control inputs for realistic yoke feel & smoothness telemetry
  const prevControlPitch = aircraft.controlPitch;
  const prevControlRoll = aircraft.controlRoll;
  aircraft.controlPitch = lerp(aircraft.controlPitch, input.pitch, clamp(dt * 8.5, 0, 1));
  aircraft.controlRoll = lerp(aircraft.controlRoll, input.roll, clamp(dt * 8.5, 0, 1));
  aircraft.controlYaw = lerp(aircraft.controlYaw, input.yaw, clamp(dt * 7.5, 0, 1));

  // Track angular jerk for smoothness bonus scoring
  const pitchJerk = Math.abs(aircraft.controlPitch - prevControlPitch) / Math.max(dt, 0.004);
  const rollJerk = Math.abs(aircraft.controlRoll - prevControlRoll) / Math.max(dt, 0.004);
  aircraft.angularJerk = lerp(aircraft.angularJerk, pitchJerk * 0.6 + rollJerk * 0.4, clamp(dt * 6, 0, 1));

  // Aerodynamic speeds & stall envelope
  const stallSpeed = lerp(36.0, 28.5, aircraft.flaps);
  const warnSpeed = stallSpeed + 5.5;
  const controlAuthority = clamp((aircraft.speed - 20) / 48, 0.28, 1.15);

  const isStalling = aircraft.speed < stallSpeed;
  aircraft.stallWarning = aircraft.speed < warnSpeed;

  // Angular rates
  const targetRollRate = aircraft.controlRoll * 1.48 * controlAuthority;
  const targetPitchRate = aircraft.controlPitch * 1.05 * controlAuthority;
  aircraft.rollRate = lerp(aircraft.rollRate, targetRollRate, clamp(dt * 7.2, 0, 1));
  aircraft.pitchRate = lerp(aircraft.pitchRate, targetPitchRate, clamp(dt * 6.8, 0, 1));

  // Gentle auto-leveling tendency when yoke is released near level flight
  if (Math.abs(input.roll) < 0.05 && Math.abs(aircraft.roll) < 0.55) {
    aircraft.rollRate -= aircraft.roll * 0.42 * dt;
  }

  // Stall nose-drop & buffet
  if (isStalling) {
    const stallDepth = clamp((stallSpeed - aircraft.speed) / 14, 0, 1);
    aircraft.pitchRate -= (0.48 + stallDepth * 0.65) * dt * 2.6;
    aircraft.rollRate += Math.sin(aircraft.propAngle * 3.7) * 0.35 * stallDepth * dt * 4.0;
  }

  // Coordinated bank-to-turn yaw plus manual rudder
  const bankTurnRate = Math.sin(aircraft.roll) * 0.62 * clamp(aircraft.speed / 70, 0.45, 1.25);
  aircraft.yawRate = lerp(
    aircraft.yawRate,
    bankTurnRate + aircraft.controlYaw * 0.68 * controlAuthority,
    clamp(dt * 5.2, 0, 1)
  );

  // Integrate Euler attitude
  aircraft.roll = clamp(aircraft.roll + aircraft.rollRate * dt, -1.25, 1.25);
  aircraft.pitch = clamp(aircraft.pitch + aircraft.pitchRate * dt, -0.78, 0.72);
  aircraft.yaw = wrapAngle(aircraft.yaw + aircraft.yawRate * dt);

  // Thrust, drag, and pitch energy exchange
  const maxThrustAccel = 21.5;
  const thrustAccel = aircraft.throttle * maxThrustAccel;
  const inducedDrag = 0.00225 * aircraft.speed * aircraft.speed;
  const flapDrag = aircraft.flaps * 0.0018 * aircraft.speed * aircraft.speed;
  const bankDrag = Math.abs(Math.sin(aircraft.roll)) * 2.2;
  const gravitySlope = -Math.sin(aircraft.pitch) * GRAVITY * 1.42;

  const accel = thrustAccel - inducedDrag - flapDrag - bankDrag + gravitySlope;
  aircraft.speed = clamp(aircraft.speed + accel * dt, 22, 114);

  // Engine RPM and propeller spin
  const targetRpm = 880 + aircraft.throttle * 1820 + (aircraft.speed - 55) * 4.2;
  aircraft.rpm = lerp(aircraft.rpm, clamp(targetRpm, 780, 2850), clamp(dt * 4.5, 0, 1));
  aircraft.propAngle = (aircraft.propAngle + (aircraft.rpm / 60) * dt * 2.4) % (Math.PI * 2);

  // World velocity vector from orientation basis + gentle stall sink
  const basis = orientationBasis(aircraft.yaw, aircraft.pitch, aircraft.roll);
  const sinkSpeed = isStalling ? (stallSpeed - aircraft.speed) * 0.58 : 0;
  const vx = basis.forward.x * aircraft.speed;
  const vy = basis.forward.y * aircraft.speed - sinkSpeed;
  const vz = basis.forward.z * aircraft.speed;

  aircraft.x += vx * dt;
  aircraft.y += vy * dt;
  aircraft.z += vz * dt;
  aircraft.vsi = vy;

  // Compute physical G-load (1G level, rises in steep banks and pull-ups)
  const bankG = 1 / Math.max(0.32, Math.cos(aircraft.roll));
  const pullG = (aircraft.pitchRate * aircraft.speed) / GRAVITY;
  const rawG = clamp(bankG * Math.cos(aircraft.pitch) + pullG * 0.55, -1.5, 4.8);
  aircraft.gLoad = lerp(aircraft.gLoad, rawG, clamp(dt * 6.5, 0, 1));
  aircraft.aoa = clamp(0.04 + aircraft.pitchRate * 0.14 + (isStalling ? 0.14 : 0), -0.1, 0.32);
  aircraft.overGWarning = aircraft.gLoad > 2.6 || aircraft.gLoad < 0.2;

  // Ground clearance & terrain / runway collision
  const terrainH = Math.max(0, getTerrainHeight(aircraft.x, aircraft.z));
  aircraft.terrainAltitude = terrainH;
  aircraft.agl = Math.max(0, aircraft.y - terrainH);

  const onRunwayPad = isOnHeadlandRunway(aircraft.x, aircraft.z, 10);
  aircraft.lowAltWarning = !onRunwayPad && aircraft.agl < 26;

  // Keep aircraft inside coastal flyable corridor softly
  if (aircraft.z > 4850) {
    aircraft.z = 4850;
  }

  // Runway touchdown check
  if (onRunwayPad && aircraft.y <= HEADLAND_RUNWAY.elevation + 2.6) {
    aircraft.y = HEADLAND_RUNWAY.elevation + 2.6;
    aircraft.onRunway = true;
    return { landedOnRunway: true, crashed: false, crashReason: '' };
  }

  // Water or terrain impact check
  if (aircraft.y <= 2.4) {
    aircraft.y = 2.4;
    aircraft.crashed = true;
    aircraft.crashReason = 'Water impact off the Aurelia Coast. Maintain altitude above the surf.';
    return { landedOnRunway: false, crashed: true, crashReason: aircraft.crashReason };
  }

  if (terrainH > 0.5 && aircraft.y <= terrainH + 2.4) {
    aircraft.y = terrainH + 2.4;
    aircraft.crashed = true;
    aircraft.crashReason = 'Terrain impact on the coastal cliffs. Watch your altimeter and clearance.';
    return { landedOnRunway: false, crashed: true, crashReason: aircraft.crashReason };
  }

  return { landedOnRunway: false, crashed: false, crashReason: '' };
}
