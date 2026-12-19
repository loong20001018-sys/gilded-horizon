/**
 * Static coastal landmarks along the Aurelia Coast:
 * - Aurelia Headland Runway (cliffside peninsula airstrip)
 * - Cape Aurelia Lighthouse (promontory beacon with sweeping light beam)
 * - Port Solis Harbour Town (breakwater, docks, stucco waterfront houses, sailboats)
 * - Offshore Sea Stacks
 */

export const HEADLAND_RUNWAY = {
  name: 'Aurelia Headland Airfield',
  centerX: -120,
  startZ: 3160,
  endZ: 3920,
  elevation: 62,
  width: 56,
  length: 760,
  headingDeg: 0,
  touchdownMinZ: 3150,
  touchdownMaxZ: 3860,
  hangar: { x: -42, z: 3560, width: 42, depth: 54, height: 18 },
  windsock: { x: -68, z: 3320, height: 16 },
};

export const CAPE_LIGHTHOUSE = {
  name: 'Cape Aurelia Lighthouse',
  x: -185,
  z: 2150,
  baseRadius: 11,
  topRadius: 7,
  towerHeight: 44,
  lanternHeight: 9,
  beamLength: 620,
  keeperHouse: { x: -162, z: 2135, width: 22, depth: 16, height: 10 },
};

export const PORT_SOLIS_HARBOUR = {
  name: 'Port Solis Harbour',
  centerX: 110,
  centerZ: 1340,
  breakwater: [
    { x: 90, z: 1210 },
    { x: -75, z: 1235 },
    { x: -105, z: 1335 },
  ],
  pier: { x1: 95, z1: 1355, x2: -25, z2: 1355, width: 14 },
  buildings: [
    { x: 135, z: 1255, w: 28, d: 24, h: 18, wall: '#f2dfc0', roof: '#b84f32' },
    { x: 175, z: 1275, w: 34, d: 26, h: 24, wall: '#ebd3ae', roof: '#a8442a' },
    { x: 142, z: 1305, w: 26, d: 28, h: 20, wall: '#f6e6cb', roof: '#c45a38' },
    { x: 188, z: 1320, w: 24, d: 24, h: 38, wall: '#f4e3c4', roof: '#b24b2e', isTower: true },
    { x: 138, z: 1352, w: 32, d: 24, h: 17, wall: '#ecd8b6', roof: '#b95134' },
    { x: 178, z: 1378, w: 36, d: 28, h: 22, wall: '#f2e0c2', roof: '#9f3e26' },
    { x: 136, z: 1405, w: 28, d: 24, h: 19, wall: '#e8d0aa', roof: '#c05736' },
    { x: 182, z: 1428, w: 30, d: 26, h: 25, wall: '#f6e7cc', roof: '#ad472c' },
    { x: 224, z: 1305, w: 32, d: 28, h: 26, wall: '#e8d2ae', roof: '#b44e32' },
    { x: 228, z: 1365, w: 34, d: 30, h: 28, wall: '#f2dfc0', roof: '#a54128' },
  ],
  boats: [
    { x: 18, z: 1290, mast: 16, hull: '#f4e6cc', sail: '#fff4da' },
    { x: -38, z: 1318, mast: 19, hull: '#1a5a68', sail: '#fde8be' },
    { x: 28, z: 1398, mast: 15, hull: '#a83c28', sail: '#fff1d0' },
    { x: -20, z: 1420, mast: 18, hull: '#f0dfc2', sail: '#ffe8b8' },
  ],
};

export const SEA_STACKS = [
  { x: -490, z: 820, radius: 72, height: 68 },
  { x: -560, z: 1680, radius: 85, height: 92 },
  { x: -460, z: 2580, radius: 66, height: 74 },
  { x: -540, z: 3480, radius: 92, height: 108 },
];
