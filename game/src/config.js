// Ridgewind — tuning and course data. One place for every number the
// flight model, the world and the missions share, so a tweak lands once.

export const WORLD = {
  size: 2400, // terrain spans -1200 .. +1200 on x and z
  segments: 128, // heightmap resolution (segments per side)
  maxHill: 86, // tallest hill height in metres
  baseHeight: 4, // valley floor height
  runwayHeight: 4, // the flattened airfield height
  waterLevel: 5.6, // lake surface height
  bounds: 1150, // soft edge of the flyable valley
};

export const RUNWAY = {
  x: 0,
  z: 0,
  length: 300, // along z
  width: 26,
  heading: 0, // runway points north (-z)
  runwayHeight: 4, // the flattened airfield height
};

// Ring course: [x, y, z] centres the pilot threads through the valley.
// The first ring sits just past the runway threshold; the last climbs
// over the far ridge and back toward the field.
export const RING_COURSE = [
  [0, 42, -260],
  [150, 55, -520],
  [330, 70, -700],
  [180, 88, -950],
  [-120, 95, -880],
  [-380, 80, -620],
  [-300, 60, -330],
  [-60, 48, -180],
];

export const RING_RADIUS = 9;

export const FLIGHT = {
  maxSpeed: 74, // m/s at full throttle, level flight
  minSpeed: 16, // below this the wing stops flying
  stallSpeed: 24, // below this the nose drops
  cruiseThrottle: 0.62,
  pitchRate: 0.85, // rad/s at full elevator
  rollRate: 1.7, // rad/s at full aileron
  maxPitch: 0.55,
  maxRoll: 1.15,
  turnRate: 0.55, // heading change per radian of bank, scaled by speed
  rudderRate: 0.22,
  throttleRate: 0.55, // per second
  climbBleed: 0.35, // speed lost per second while climbing steeply
  sinkRate: 7, // m/s extra sink while stalled
  groundClearance: 1.6, // plane centre height above terrain when touching
};

export const FUEL = {
  start: 100,
  drainBase: 0.1, // per second, engine idling
  drainThrottle: 0.42, // per second at full throttle
};

export const MISSIONS = {
  ringRun: {
    id: 'ringRun',
    name: 'Ring Run',
    blurb: 'Thread all 8 rings, then land on the strip. Fuel is the clock.',
    timeLimit: 300,
    rings: 8,
  },
  landing: {
    id: 'landing',
    name: 'Landing Challenge',
    blurb: 'Take off, fly the valley circuit, and put her down on the numbers.',
    timeLimit: 420,
    rings: 3,
  },
};

export const SCORE = {
  ring: 100,
  ringTimeBonus: 12, // per second left on the clock when a ring is taken
  landing: 250,
  softLandingBonus: 150, // gentle touchdown on the runway
  participation: 10, // each ring also pays a little just for flying
};

export const COLORS = {
  sky: 0x8ec9e8,
  fog: 0xa8c8dd,
  sun: 0xfff2d0,
  grassLow: 0x5f9e4d,
  grassHigh: 0x7fae5a,
  rock: 0x8a7f72,
  snow: 0xeef2f5,
  sand: 0xcbb27f,
  water: 0x3f7fb8,
  runway: 0x3a3f46,
  runwayMark: 0xf2f2e8,
  planeBody: 0xf3e6c8,
  planeWing: 0x2e7f7a,
  planeAccent: 0xe86a2c,
  planeGlass: 0x223344,
  ring: 0xffb020,
  ringNext: 0x37e08a,
  treeTrunk: 0x6b4a2f,
  treeTop: 0x2f6b3a,
  cloud: 0xffffff,
};
