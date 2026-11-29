// The link materials a player builds with. Each one has a price per pixel of length, a mass per
// pixel, a strength (the load in force units at which it snaps), a compliance (0 is rigid) and
// how it looks and sounds. Ropes carry tension only; springs are soft on purpose.

export const MATERIALS = {
  wood: {
    id: 'wood',
    name: 'Timber',
    costPerPx: 0.45,
    massPerPx: 0.02,
    strength: 80000,
    compliance: 2e-8,
    maxLength: 120,
    thick: 4,
    collide: true,
    tensionOnly: false,
    snap: 'splinter',
  },
  steel: {
    id: 'steel',
    name: 'Steel girder',
    costPerPx: 1.1,
    massPerPx: 0.06,
    strength: 160000,
    compliance: 4e-9,
    maxLength: 160,
    thick: 4.5,
    collide: true,
    tensionOnly: false,
    snap: 'sparks',
  },
  road: {
    id: 'road',
    name: 'Road deck',
    costPerPx: 0.8,
    massPerPx: 0.05,
    strength: 95000,
    compliance: 1e-8,
    maxLength: 100,
    thick: 5,
    collide: true,
    tensionOnly: false,
    snap: 'chunks',
  },
  rope: {
    id: 'rope',
    name: 'Hemp rope',
    costPerPx: 0.12,
    massPerPx: 0.004,
    strength: 50000,
    compliance: 6e-8,
    maxLength: 260,
    thick: 1.5,
    collide: false,
    tensionOnly: true,
    snap: 'fibres',
  },
  spring: {
    id: 'spring',
    name: 'Coil spring',
    costPerPx: 0.35,
    massPerPx: 0.02,
    strength: 40000,
    compliance: 0.0025,
    maxLength: 90,
    thick: 3,
    collide: false,
    tensionOnly: false,
    snap: 'sparks',
  },
  // A hydraulic ram: rigid like steel, but its rest length runs out to `stroke` times longer
  // while the player has the pistons out (H), and back in again.
  piston: {
    id: 'piston',
    name: 'Hydraulic piston',
    costPerPx: 1.4,
    massPerPx: 0.05,
    strength: 320000,
    compliance: 4e-9,
    maxLength: 110,
    thick: 5,
    collide: true,
    tensionOnly: false,
    snap: 'sparks',
    stroke: 1.7,
    speed: 3.2,
  },
  // Links the game makes itself (wheel spokes, crate frames, thruster housings): never bought.
  frame: {
    id: 'frame',
    name: 'Frame',
    costPerPx: 0,
    massPerPx: 0.03,
    strength: Infinity,
    compliance: 0,
    maxLength: Infinity,
    thick: 3,
    collide: true,
    tensionOnly: false,
    snap: 'splinter',
  },
};

/** What a link of `material` and `length` costs, in whole dollars (never less than $5). */
export function linkCost(material, length) {
  if (material.costPerPx === 0) return 0;
  return Math.max(5, Math.round(material.costPerPx * length));
}
