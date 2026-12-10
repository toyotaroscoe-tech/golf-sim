export const YD = 0.9144;

export const SURFACES = {
  tee:     { bounce: 0.42, friction: 0.22, rollDrag: 0.55 },
  fairway: { bounce: 0.40, friction: 0.24, rollDrag: 0.62 },
  green:   { bounce: 0.28, friction: 0.14, rollDrag: 0.26 },
  rough:   { bounce: 0.22, friction: 0.48, rollDrag: 1.85 },
  bunker:  { bounce: 0.06, friction: 0.88, rollDrag: 6.50 },
  water:   { bounce: 0.00, friction: 1.00, rollDrag: 99.0 },
  path:    { bounce: 0.68, friction: 0.12, rollDrag: 0.22 },
  oob:     { bounce: 0.25, friction: 0.45, rollDrag: 1.60 }
};

export const TARGETS = [
  { name: '50 yd',  x: -14 * YD, z: -50 * YD,  r: 8 * YD },
  { name: '100 yd', x:  12 * YD, z: -100 * YD, r: 10 * YD },
  { name: '150 yd', x: -10 * YD, z: -150 * YD, r: 12 * YD },
  { name: '200 yd', x:  14 * YD, z: -200 * YD, r: 14 * YD },
  { name: '250 yd', x: -12 * YD, z: -250 * YD, r: 16 * YD },
  { name: '300 yd', x:   8 * YD, z: -300 * YD, r: 18 * YD }
];

export const GREENS = TARGETS.map(t => ({ x: t.x, z: t.z, r: t.r }));

export const BUNKERS = [
  { x: -24 * YD, z: -96 * YD,  rx: 7 * YD, rz: 5 * YD },
  { x:  24 * YD, z: -145 * YD, rx: 8 * YD, rz: 6 * YD },
  { x: -25 * YD, z: -195 * YD, rx: 9 * YD, rz: 6 * YD },
  { x:  28 * YD, z: -245 * YD, rx: 10 * YD, rz: 7 * YD }
];

export const WATER = [
  { x:  34 * YD, z: -122 * YD, rx: 14 * YD, rz: 10 * YD },
  { x: -36 * YD, z: -225 * YD, rx: 16 * YD, rz: 12 * YD }
];

export const FAIRWAY = { halfWidth: 38 * YD, maxDist: 360 * YD };
export const PATH = { x: 42 * YD, halfWidth: 2.2 * YD };

function buildHole(num, par, yds, doglegX, elevY, slopeX, slopeZ, theme, custom = {}) {
  const distM = yds * YD;
  const pinX = doglegX * YD;
  const pinZ = -distM;
  const greenR = (custom.greenR || (par === 3 ? 13.5 : par === 4 ? 15.5 : 17.5)) * YD;

  const bunkers = custom.bunkers ? [...custom.bunkers] : [];
  const water = custom.water ? [...custom.water] : [];
  const azaleas = custom.azaleas ? [...custom.azaleas] : [];

  if (!custom.skipDefaultHazards) {
    if (theme === 'magnolia') {
      // Augusta / Magnolia National style: bright white silica bunkers & lush azaleas
      bunkers.push({ x: pinX - greenR * 1.12, z: pinZ + greenR * 0.42, rx: 5.8 * YD, rz: 4.4 * YD });
      bunkers.push({ x: pinX + greenR * 1.15, z: pinZ - greenR * 0.30, rx: 5.2 * YD, rz: 4.6 * YD });
      if (par >= 4) {
        bunkers.push({ x: pinX * 0.50 + (doglegX >= 0 ? -15 : 15) * YD, z: pinZ * 0.56, rx: 6.2 * YD, rz: 4.5 * YD });
      }
      // Signature azalea clusters framing the tee, fairway turn, and green backdrop
      azaleas.push(
        { x: pinX - greenR * 1.65, z: pinZ - greenR * 1.25, count: 6 },
        { x: pinX + greenR * 1.65, z: pinZ - greenR * 1.15, count: 6 },
        { x: pinX, z: pinZ - greenR * 1.85, count: 8 }
      );
      if (par >= 4) {
        azaleas.push({ x: pinX * 0.45 + (doglegX >= 0 ? 26 : -26) * YD, z: pinZ * 0.52, count: 5 });
      }
    } else if (theme === 'parkland') {
      bunkers.push({ x: pinX - greenR * 1.15, z: pinZ + greenR * 0.45, rx: 5.5 * YD, rz: 4.2 * YD });
      bunkers.push({ x: pinX + greenR * 1.15, z: pinZ - greenR * 0.35, rx: 5.0 * YD, rz: 4.5 * YD });
      if (par >= 4) {
        bunkers.push({ x: pinX * 0.52 + 16 * YD, z: pinZ * 0.58, rx: 6.5 * YD, rz: 4.8 * YD });
      }
      if (num % 4 === 0) {
        water.push({ x: pinX + greenR * 1.85, z: pinZ + 12 * YD, rx: 13 * YD, rz: 10 * YD });
      }
    } else if (theme === 'links') {
      bunkers.push({ x: pinX - greenR * 0.95, z: pinZ + greenR * 0.75, rx: 4.2 * YD, rz: 3.6 * YD });
      bunkers.push({ x: pinX + greenR * 1.05, z: pinZ + greenR * 0.55, rx: 4.5 * YD, rz: 3.8 * YD });
      if (par >= 4) {
        bunkers.push({ x: pinX * 0.48 - 14 * YD, z: pinZ * 0.52, rx: 4.8 * YD, rz: 3.8 * YD });
        bunkers.push({ x: pinX * 0.65 + 15 * YD, z: pinZ * 0.68, rx: 5.0 * YD, rz: 4.0 * YD });
      }
      if (num === 7 || num === 13 || num === 17) {
        water.push({ x: pinX - greenR * 2.1, z: pinZ - 10 * YD, rx: 18 * YD, rz: 22 * YD });
      }
    } else {
      // Desert canyon theme
      bunkers.push({ x: pinX - greenR * 1.1, z: pinZ + greenR * 0.6, rx: 6.2 * YD, rz: 4.6 * YD });
      bunkers.push({ x: pinX + greenR * 1.2, z: pinZ - greenR * 0.5, rx: 5.8 * YD, rz: 4.4 * YD });
      if (par >= 4) {
        water.push({ x: pinX * 0.45, z: pinZ * 0.46, rx: 16 * YD, rz: 8 * YD });
      }
      if (num === 6 || num === 12 || num === 16) {
        water.push({ x: pinX + greenR * 1.75, z: pinZ + 8 * YD, rx: 12 * YD, rz: 11 * YD });
      }
    }
  }

  return {
    hole: num,
    name: custom.name || `Hole ${num}`,
    par,
    yards: yds,
    theme,
    amenCorner: Boolean(custom.amenCorner),
    tee: { x: 0, y: 0, z: 0 },
    pin: { x: pinX, y: elevY, z: pinZ },
    green: { x: pinX, z: pinZ, r: greenR },
    fairwayHalfWidth: (custom.fairwayHalfWidth || (theme === 'links' ? 23 : theme === 'magnolia' ? 22 : 20)) * YD,
    greenSlope: { x: slopeX, z: slopeZ },
    bunkers,
    water,
    azaleas
  };
}

// Magnolia National (Augusta tribute featuring Amen Corner on Holes 11-13 & azalea blooms)
const MAGNOLIA_NATIONAL = {
  id: 'magnolia-national',
  name: 'Magnolia National (Augusta Tribute)',
  theme: 'magnolia',
  parTotal: 72,
  holes: [
    buildHole(1,  4, 445,  14,  3.2,  0.016, -0.012, 'magnolia', { name: 'Tea Olive' }),
    buildHole(2,  5, 575, -26, -4.5, -0.018,  0.014, 'magnolia', { name: 'Pink Dogwood' }),
    buildHole(3,  4, 350, -12,  1.8,  0.022,  0.010, 'magnolia', { name: 'Flowering Peach' }),
    buildHole(4,  3, 240,   8, -1.6, -0.020, -0.014, 'magnolia', { name: 'Flowering Crab Apple' }),
    buildHole(5,  4, 495, -20,  2.8,  0.019,  0.012, 'magnolia', { name: 'Magnolia' }),
    buildHole(6,  3, 180,  -6, -3.4, -0.024,  0.011, 'magnolia', { name: 'Juniper' }),
    buildHole(7,  4, 450,  12,  2.1,  0.017, -0.015, 'magnolia', { name: 'Pampas' }),
    buildHole(8,  5, 570, -22,  4.8, -0.015,  0.016, 'magnolia', { name: 'Yellow Jasmine' }),
    buildHole(9,  4, 460, -16,  3.6,  0.021, -0.018, 'magnolia', { name: 'Carolina Cherry' }),
    buildHole(10, 4, 495, -24, -5.2, -0.022,  0.014, 'magnolia', { name: 'Camellia' }),
    // Hole 11 - White Dogwood (Amen Corner Start): pond guarding left of green
    buildHole(11, 4, 520,  18, -3.8,  0.020,  0.013, 'magnolia', {
      name: 'White Dogwood (Amen Corner)',
      amenCorner: true,
      skipDefaultHazards: true,
      water: [
        { x: 18 * YD - 22 * YD, z: -520 * YD + 6 * YD, rx: 14 * YD, rz: 24 * YD }
      ],
      bunkers: [
        { x: 18 * YD + 17 * YD, z: -520 * YD - 4 * YD, rx: 5.5 * YD, rz: 6.5 * YD }
      ],
      azaleas: [
        { x: 18 * YD - 28 * YD, z: -520 * YD - 18 * YD, count: 8 },
        { x: 18 * YD + 22 * YD, z: -520 * YD - 20 * YD, count: 7 },
        { x: 0, z: -520 * YD - 24 * YD, count: 9 }
      ]
    }),
    // Hole 12 - Golden Bell (Amen Corner): Rae's Creek short of shallow wide green, 3 bunkers, dense azaleas
    buildHole(12, 3, 155,   6, -1.2, -0.025,  0.016, 'magnolia', {
      name: 'Golden Bell (Amen Corner)',
      amenCorner: true,
      greenR: 12.5,
      skipDefaultHazards: true,
      water: [
        // Rae's Creek crossing right in front of the green
        { x: 6 * YD, z: -155 * YD + 21 * YD, rx: 42 * YD, rz: 7.5 * YD }
      ],
      bunkers: [
        { x: 6 * YD - 9 * YD, z: -155 * YD + 10 * YD, rx: 5.2 * YD, rz: 3.4 * YD },
        { x: 6 * YD + 10 * YD, z: -155 * YD + 9 * YD, rx: 4.8 * YD, rz: 3.2 * YD },
        { x: 6 * YD, z: -155 * YD - 14.5 * YD, rx: 6.5 * YD, rz: 3.8 * YD }
      ],
      azaleas: [
        { x: 6 * YD - 18 * YD, z: -155 * YD - 20 * YD, count: 10 },
        { x: 6 * YD, z: -155 * YD - 22 * YD, count: 12 },
        { x: 6 * YD + 18 * YD, z: -155 * YD - 20 * YD, count: 10 }
      ]
    }),
    // Hole 13 - Azalea (Amen Corner Finale): sweeping dogleg left with tributary creek guarding green front/right
    buildHole(13, 5, 545, -34,  1.6,  0.023, -0.015, 'magnolia', {
      name: 'Azalea (Amen Corner)',
      amenCorner: true,
      skipDefaultHazards: true,
      water: [
        // Tributary crossing front of green and running along right side
        { x: -34 * YD + 6 * YD, z: -545 * YD + 22 * YD, rx: 28 * YD, rz: 6.5 * YD },
        { x: -34 * YD + 22 * YD, z: -545 * YD + 2 * YD, rx: 8 * YD, rz: 22 * YD }
      ],
      bunkers: [
        { x: -34 * YD - 12 * YD, z: -545 * YD - 14 * YD, rx: 5.5 * YD, rz: 4.0 * YD },
        { x: -34 * YD + 4 * YD, z: -545 * YD - 16 * YD, rx: 5.8 * YD, rz: 4.2 * YD },
        { x: -34 * YD + 16 * YD, z: -545 * YD - 10 * YD, rx: 5.0 * YD, rz: 4.0 * YD }
      ],
      azaleas: [
        { x: -24 * YD, z: -270 * YD, count: 9 },
        { x: -34 * YD - 22 * YD, z: -545 * YD - 18 * YD, count: 12 },
        { x: -34 * YD, z: -545 * YD - 24 * YD, count: 14 },
        { x: -34 * YD + 20 * YD, z: -545 * YD - 20 * YD, count: 10 }
      ]
    }),
    buildHole(14, 4, 440,  14,  2.9, -0.021,  0.017, 'magnolia', { name: 'Chinese Fir' }),
    // Hole 15 - Firethorn: risk-reward par 5 with pond short of the green
    buildHole(15, 5, 550, -18, -1.4,  0.019,  0.015, 'magnolia', {
      name: 'Firethorn',
      skipDefaultHazards: true,
      water: [
        { x: -18 * YD, z: -550 * YD + 26 * YD, rx: 28 * YD, rz: 10 * YD }
      ],
      bunkers: [
        { x: -18 * YD + 18 * YD, z: -550 * YD + 2 * YD, rx: 5.5 * YD, rz: 5.0 * YD }
      ],
      azaleas: [
        { x: -18 * YD - 20 * YD, z: -550 * YD - 18 * YD, count: 8 },
        { x: -18 * YD + 16 * YD, z: -550 * YD - 20 * YD, count: 8 }
      ]
    }),
    // Hole 16 - Redbud: iconic par 3 over water
    buildHole(16, 3, 170, -10, -1.8, -0.026,  0.014, 'magnolia', {
      name: 'Redbud',
      skipDefaultHazards: true,
      water: [
        { x: -10 * YD - 12 * YD, z: -170 * YD + 24 * YD, rx: 26 * YD, rz: 24 * YD }
      ],
      bunkers: [
        { x: -10 * YD + 15 * YD, z: -170 * YD + 4 * YD, rx: 5.0 * YD, rz: 5.5 * YD },
        { x: -10 * YD + 8 * YD, z: -170 * YD - 14 * YD, rx: 5.5 * YD, rz: 4.0 * YD }
      ],
      azaleas: [
        { x: -10 * YD + 22 * YD, z: -170 * YD - 16 * YD, count: 9 },
        { x: -10 * YD - 8 * YD, z: -170 * YD - 20 * YD, count: 8 }
      ]
    }),
    buildHole(17, 4, 440,  10,  2.4,  0.018, -0.014, 'magnolia', { name: 'Nandina' }),
    buildHole(18, 4, 465,  16,  5.0, -0.020,  0.018, 'magnolia', { name: 'Holly' })
  ]
};

export const COURSES = [
  MAGNOLIA_NATIONAL,
  {
    id: 'pinehurst-ridge',
    name: 'Pinehurst Ridge Championship',
    theme: 'parkland',
    parTotal: 72,
    holes: [
      buildHole(1,  4, 395,   0,  1.2,  0.012, -0.008, 'parkland'),
      buildHole(2,  4, 430,  18,  2.4, -0.015,  0.010, 'parkland'),
      buildHole(3,  3, 168,  -6, -0.8,  0.018,  0.006, 'parkland'),
      buildHole(4,  5, 535, -24,  3.5, -0.010, -0.014, 'parkland'),
      buildHole(5,  4, 412,  14,  0.5,  0.014,  0.009, 'parkland'),
      buildHole(6,  3, 192,   8,  1.8, -0.016, -0.008, 'parkland'),
      buildHole(7,  4, 448, -19, -1.4,  0.011,  0.015, 'parkland'),
      buildHole(8,  5, 515,  22,  2.9, -0.018,  0.007, 'parkland'),
      buildHole(9,  4, 388,  -8,  1.0,  0.009, -0.012, 'parkland'),
      buildHole(10, 4, 425, -16,  2.1,  0.015,  0.011, 'parkland'),
      buildHole(11, 3, 154,   5, -1.2, -0.020,  0.008, 'parkland'),
      buildHole(12, 5, 550,  26,  4.0,  0.012, -0.016, 'parkland'),
      buildHole(13, 4, 405, -12,  0.8, -0.014,  0.012, 'parkland'),
      buildHole(14, 4, 456,  20,  3.1,  0.017, -0.009, 'parkland'),
      buildHole(15, 3, 205,  -9,  2.2, -0.013, -0.015, 'parkland'),
      buildHole(16, 4, 378,  11, -0.6,  0.019,  0.007, 'parkland'),
      buildHole(17, 5, 528, -22,  2.7, -0.011,  0.014, 'parkland'),
      buildHole(18, 4, 442,  15,  1.9,  0.016, -0.011, 'parkland')
    ]
  },
  {
    id: 'st-andrews-links',
    name: 'Highland Coastal Links',
    theme: 'links',
    parTotal: 72,
    holes: [
      buildHole(1,  4, 382,  -6,  0.4,  0.016, -0.010, 'links'),
      buildHole(2,  4, 418,  16,  1.1, -0.018,  0.012, 'links'),
      buildHole(3,  3, 158,   4, -0.5,  0.022,  0.008, 'links'),
      buildHole(4,  4, 462, -22,  1.9, -0.014, -0.016, 'links'),
      buildHole(5,  5, 542,  25,  2.6,  0.015,  0.011, 'links'),
      buildHole(6,  4, 396, -11,  0.8, -0.019, -0.009, 'links'),
      buildHole(7,  3, 184,  -8,  1.4,  0.017,  0.014, 'links'),
      buildHole(8,  5, 518,  19,  2.1, -0.021,  0.009, 'links'),
      buildHole(9,  4, 368,   7, -0.4,  0.012, -0.014, 'links'),
      buildHole(10, 4, 410, -14,  1.5,  0.018,  0.010, 'links'),
      buildHole(11, 3, 172,   6,  0.9, -0.022,  0.011, 'links'),
      buildHole(12, 4, 438,  18,  2.3,  0.014, -0.018, 'links'),
      buildHole(13, 5, 560, -26,  3.0, -0.016,  0.013, 'links'),
      buildHole(14, 4, 424,  12,  1.2,  0.019, -0.010, 'links'),
      buildHole(15, 4, 452, -17,  1.8, -0.015, -0.014, 'links'),
      buildHole(16, 3, 146,  -5, -0.7,  0.021,  0.009, 'links'),
      buildHole(17, 5, 530,  21,  2.5, -0.013,  0.016, 'links'),
      buildHole(18, 4, 402,  -9,  0.7,  0.017, -0.012, 'links')
    ]
  },
  {
    id: 'red-rock-canyon',
    name: 'Red Rock Desert Canyon',
    theme: 'desert',
    parTotal: 72,
    holes: [
      buildHole(1,  4, 405,   8, -1.5,  0.014, -0.009, 'desert'),
      buildHole(2,  5, 545, -24,  3.8, -0.016,  0.012, 'desert'),
      buildHole(3,  3, 176,   7, -2.2,  0.019,  0.007, 'desert'),
      buildHole(4,  4, 436,  19,  2.5, -0.012, -0.015, 'desert'),
      buildHole(5,  4, 392, -13,  1.1,  0.015,  0.010, 'desert'),
      buildHole(6,  3, 198,  -9,  2.9, -0.017, -0.010, 'desert'),
      buildHole(7,  5, 525,  22,  4.2,  0.013,  0.016, 'desert'),
      buildHole(8,  4, 450, -18, -1.8, -0.020,  0.008, 'desert'),
      buildHole(9,  4, 384,  10,  1.4,  0.011, -0.013, 'desert'),
      buildHole(10, 5, 558, -26,  4.5,  0.016,  0.012, 'desert'),
      buildHole(11, 3, 162,   5, -1.6, -0.021,  0.009, 'desert'),
      buildHole(12, 4, 428,  17,  2.8,  0.014, -0.017, 'desert'),
      buildHole(13, 4, 414, -15,  1.6, -0.015,  0.013, 'desert'),
      buildHole(14, 3, 210,  10,  3.4,  0.018, -0.011, 'desert'),
      buildHole(15, 5, 536, -21,  3.9, -0.014, -0.015, 'desert'),
      buildHole(16, 4, 375,  12, -0.9,  0.020,  0.008, 'desert'),
      buildHole(17, 4, 464, -20,  3.1, -0.012,  0.015, 'desert'),
      buildHole(18, 4, 432,  14,  2.2,  0.017, -0.012, 'desert')
    ]
  }
];

// --- Unlimited Procedural 18-Hole Course Generator with Seed Codes ---

const PROCEDURAL_CACHE = new Map();

const SEED_ADJECTIVES = [
  'Emerald', 'Golden', 'Whispering', 'Royal', 'Misty', 'Crimson',
  'Silver', 'Highland', 'Oak', 'Cypress', 'Grand', 'Shadow',
  'Sunlit', 'Ironwood', 'Majestic', 'Summit', 'Hidden', 'Heritage'
];

const SEED_NOUNS = [
  'Creek', 'Ridge', 'Pines', 'Valley', 'Bluffs', 'Hollow',
  'Meadows', 'Dunes', 'Canyon', 'Harbor', 'Glade', 'Links',
  'Estates', 'Springs', 'Reserve', 'Point', 'Crossing', 'Club'
];

const PROCEDURAL_THEMES = ['magnolia', 'parkland', 'links', 'desert'];

export function normalizeSeedCode(rawSeed) {
  const cleaned = String(rawSeed || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, '');
  return cleaned || generateRandomSeedCode();
}

export function generateRandomSeedCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let part1 = '';
  let part2 = '';
  for (let i = 0; i < 4; i++) {
    part1 += chars[Math.floor(Math.random() * chars.length)];
    part2 += chars[Math.floor(Math.random() * chars.length)];
  }
  return `GOLF-${part1}-${part2}`;
}

function hashSeed(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function createMulberry32(seedInt) {
  let a = seedInt >>> 0;
  return function rng() {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function generateNinePars(rng) {
  // Standard Par 36 nine: two Par 3s, five Par 4s, two Par 5s
  const pars = [3, 3, 4, 4, 4, 4, 4, 5, 5];
  for (let i = pars.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [pars[i], pars[j]] = [pars[j], pars[i]];
  }
  // Avoid starting or ending with a Par 3 if possible, and prevent back-to-back Par 3s
  if (pars[0] === 3) {
    const idx = pars.findIndex(p => p === 4);
    if (idx > 0) [pars[0], pars[idx]] = [pars[idx], pars[0]];
  }
  if (pars[8] === 3) {
    const idx = pars.findIndex((p, i) => i > 0 && i < 8 && p === 4);
    if (idx > 0) [pars[8], pars[idx]] = [pars[idx], pars[8]];
  }
  for (let i = 1; i < pars.length; i++) {
    if (pars[i] === 3 && pars[i - 1] === 3) {
      const swapIdx = pars.findIndex((p, idx) => p === 4 && Math.abs(idx - i) > 1);
      if (swapIdx >= 0) [pars[i], pars[swapIdx]] = [pars[swapIdx], pars[i]];
    }
  }
  return pars;
}

export function generateProceduralCourse(seedInput, preferredTheme = null) {
  const seed = normalizeSeedCode(seedInput);
  const cacheKey = `${seed}:${preferredTheme || 'auto'}`;
  if (PROCEDURAL_CACHE.has(cacheKey)) {
    return PROCEDURAL_CACHE.get(cacheKey);
  }

  const rng = createMulberry32(hashSeed(seed));
  const theme = preferredTheme && PROCEDURAL_THEMES.includes(preferredTheme)
    ? preferredTheme
    : PROCEDURAL_THEMES[Math.floor(rng() * PROCEDURAL_THEMES.length)];

  const adj = SEED_ADJECTIVES[Math.floor(rng() * SEED_ADJECTIVES.length)];
  const noun = SEED_NOUNS[Math.floor(rng() * SEED_NOUNS.length)];

  const frontPars = generateNinePars(rng);
  const backPars = generateNinePars(rng);
  const allPars = [...frontPars, ...backPars];

  const holes = allPars.map((par, index) => {
    const num = index + 1;
    let yds;
    let maxDogleg;
    if (par === 3) {
      yds = Math.round(135 + rng() * 95); // 135 - 230 yds
      maxDogleg = 12;
    } else if (par === 4) {
      yds = Math.round(355 + rng() * 135); // 355 - 490 yds
      maxDogleg = 26;
    } else {
      yds = Math.round(505 + rng() * 85); // 505 - 590 yds
      maxDogleg = 34;
    }

    const dir = rng() < 0.5 ? -1 : 1;
    const doglegX = Math.round(dir * (4 + rng() * (maxDogleg - 4)));
    const elevY = Number(((rng() - 0.45) * 9.5).toFixed(1));
    const slopeX = Number(((rng() < 0.5 ? -1 : 1) * (0.010 + rng() * 0.015)).toFixed(4));
    const slopeZ = Number(((rng() < 0.5 ? -1 : 1) * (0.008 + rng() * 0.012)).toFixed(4));

    const holeObj = buildHole(num, par, yds, doglegX, elevY, slopeX, slopeZ, theme);

    // Add extra seed-driven water hazards on select holes
    if (rng() < 0.28 && holeObj.water.length === 0) {
      const side = rng() < 0.5 ? -1 : 1;
      holeObj.water.push({
        x: holeObj.pin.x + side * (holeObj.green.r + 14 * YD),
        z: holeObj.pin.z + (8 + rng() * 16) * YD,
        rx: (11 + rng() * 9) * YD,
        rz: (9 + rng() * 11) * YD
      });
    }

    return holeObj;
  });

  const course = {
    id: `proc:${seed}`,
    seed,
    isProcedural: true,
    name: `${adj} ${noun} [${seed}]`,
    theme,
    parTotal: holes.reduce((sum, h) => sum + h.par, 0),
    holes
  };

  PROCEDURAL_CACHE.set(cacheKey, course);
  return course;
}

export function getCourse(courseId = 'magnolia-national') {
  if (typeof courseId === 'string' && courseId.startsWith('proc:')) {
    const raw = courseId.slice(5);
    const [seedPart, themePart] = raw.split(':');
    return generateProceduralCourse(seedPart, themePart || null);
  }
  return COURSES.find(c => c.id === courseId) || COURSES[0];
}

export function getHole(holeNumber = 1, courseId = 'magnolia-national') {
  const course = getCourse(courseId);
  const idx = Math.max(0, Math.min(course.holes.length - 1, (holeNumber | 0) - 1));
  return course.holes[idx];
}

function pointToSegmentDist(px, pz, ax, az, bx, bz) {
  const dx = bx - ax;
  const dz = bz - az;
  const lenSq = dx * dx + dz * dz;
  if (lenSq < 1e-6) return Math.hypot(px - ax, pz - az);
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / lenSq));
  return Math.hypot(px - (ax + t * dx), pz - (az + t * dz));
}

export function terrainAt(x, z, hole = null) {
  if (!hole) {
    return 0.18 * Math.sin(x * 0.035) * Math.cos(z * 0.025);
  }
  const distToPin = Math.hypot(x - hole.pin.x, z - hole.pin.z);
  const totalDist = Math.max(1, Math.hypot(hole.pin.x, hole.pin.z));
  const progress = Math.max(0, Math.min(1, 1 - distToPin / totalDist));
  const baseSlope = hole.pin.y * (progress * progress * (3 - 2 * progress));
  const undulation = (hole.theme === 'magnolia' ? 0.28 : 0.22) * Math.sin(x * 0.04) * Math.cos(z * 0.03);
  if (distToPin <= hole.green.r) {
    const gx = (x - hole.pin.x) * (hole.greenSlope?.x || 0);
    const gz = (z - hole.pin.z) * (hole.greenSlope?.z || 0);
    return hole.pin.y + gx + gz;
  }
  return baseSlope + undulation;
}

export function slopeAt(x, z, hole = null) {
  const eps = 0.35;
  const hx1 = terrainAt(x + eps, z, hole);
  const hx0 = terrainAt(x - eps, z, hole);
  const hz1 = terrainAt(x, z + eps, hole);
  const hz0 = terrainAt(x, z - eps, hole);
  return {
    x: (hx1 - hx0) / (2 * eps),
    z: (hz1 - hz0) / (2 * eps)
  };
}

export function surfaceAt(x, z, hole = null) {
  if (!hole) {
    for (const w of WATER) {
      if (((x - w.x) / w.rx) ** 2 + ((z - w.z) / w.rz) ** 2 <= 1) return 'water';
    }
    for (const b of BUNKERS) {
      if (((x - b.x) / b.rx) ** 2 + ((z - b.z) / b.rz) ** 2 <= 1) return 'bunker';
    }
    for (const g of GREENS) {
      if (Math.hypot(x - g.x, z - g.z) <= g.r) return 'green';
    }
    if (Math.abs(x - PATH.x) <= PATH.halfWidth && z <= 5 && z >= -FAIRWAY.maxDist) return 'path';
    if (Math.hypot(x, z) <= 3.5 * YD) return 'tee';
    if (Math.abs(x) <= FAIRWAY.halfWidth && z <= 5 && z >= -FAIRWAY.maxDist) return 'fairway';
    return 'rough';
  }

  if (Math.hypot(x - hole.pin.x, z - hole.pin.z) <= hole.green.r) return 'green';
  for (const w of hole.water || []) {
    if (((x - w.x) / w.rx) ** 2 + ((z - w.z) / w.rz) ** 2 <= 1) return 'water';
  }
  for (const b of hole.bunkers || []) {
    if (((x - b.x) / b.rx) ** 2 + ((z - b.z) / b.rz) ** 2 <= 1) return 'bunker';
  }
  if (Math.hypot(x - hole.tee.x, z - hole.tee.z) <= 4 * YD) return 'tee';

  const midX = hole.pin.x * 0.45;
  const midZ = hole.pin.z * 0.52;
  const d1 = pointToSegmentDist(x, z, hole.tee.x, hole.tee.z, midX, midZ);
  const d2 = pointToSegmentDist(x, z, midX, midZ, hole.pin.x, hole.pin.z);
  const d = Math.min(d1, d2);
  const fw = hole.fairwayHalfWidth || 20 * YD;
  if (d <= fw) return 'fairway';
  if (d <= fw + 24 * YD) return 'rough';
  return 'oob';
}
