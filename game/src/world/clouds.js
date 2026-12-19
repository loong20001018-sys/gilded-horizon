/**
 * Deterministic volumetric-looking cloud bank generator.
 * Places sunlit coastal cumulus clusters below and beside the flight path
 * without obscuring target rings or the headland runway.
 */

import { createSeededRandom } from '../math/vec3.js';

export function createCoastalCloudBanks() {
  const rand = createSeededRandom(20261219);
  const banks = [];

  // Hand-curated hero cloud bank anchors framing the sunset sea, mountain flanks, and lower mist deck
  const heroAnchors = [
    // Low coastal mist/cumulus banks flanking the western sea horizon
    { x: -640, y: 112, z: 1680, scale: 1.35, puffs: 7 },
    { x: -780, y: 138, z: 2420, scale: 1.55, puffs: 8 },
    { x: -620, y: 105, z: 3120, scale: 1.4, puffs: 7 },
    { x: -920, y: 185, z: 3880, scale: 1.85, puffs: 8 },
    { x: -490, y: 84, z: 2220, scale: 1.0, puffs: 6 },
    // High sunlit cumulus decks beside and above the eastern mountain ridges
    { x: 520, y: 245, z: 1920, scale: 1.5, puffs: 8 },
    { x: 640, y: 278, z: 2680, scale: 1.75, puffs: 8 },
    { x: 480, y: 235, z: 3340, scale: 1.55, puffs: 7 },
    { x: 760, y: 315, z: 4250, scale: 2.1, puffs: 8 },
    // Dramatic soft lower cloud pillows floating below the flight corridor
    { x: -355, y: 66, z: 1380, scale: 0.92, puffs: 6 },
    { x: 245, y: 162, z: 2380, scale: 1.15, puffs: 6 },
    { x: -395, y: 78, z: 2880, scale: 1.05, puffs: 6 },
    // High golden-hour sky clouds for poster framing
    { x: -420, y: 345, z: 3450, scale: 1.9, puffs: 7 },
    { x: 260, y: 365, z: 3680, scale: 1.8, puffs: 7 },
    { x: -110, y: 390, z: 4650, scale: 2.25, puffs: 8 },
  ];

  for (let i = 0; i < heroAnchors.length; i++) {
    const a = heroAnchors[i];
    const puffs = [];
    for (let p = 0; p < a.puffs; p++) {
      const spread = p === 0 ? 0 : 1;
      const ox = (rand() - 0.5) * 190 * a.scale * spread;
      const oy = (rand() - 0.38) * 38 * a.scale * spread;
      const oz = (rand() - 0.5) * 150 * a.scale * spread;
      const rx = (52 + rand() * 44) * a.scale;
      const ry = (22 + rand() * 22) * a.scale;
      const shadeBias = 0.25 + (oy / (42 * a.scale + 1)) * 0.5 + rand() * 0.25;
      puffs.push({ ox, oy, oz, rx, ry, shadeBias });
    }
    banks.push({
      id: i,
      x: a.x,
      y: a.y,
      z: a.z,
      scale: a.scale,
      puffs,
    });
  }

  return banks;
}
