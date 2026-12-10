// Shot packet validation. Shared by the browser and the Node bridge.
const BALL = {
  ballSpeedMph:   { alias: ['ballSpeed'],  min: 1,      max: 240 },
  launchAngleDeg: { alias: ['launchAngle'], min: -10,   max: 70 },
  azimuthDeg:     { alias: ['azimuth'],    min: -45,    max: 45,    def: 0 },
  backspinRpm:    { alias: ['backspin'],   min: -3000,  max: 15000, def: 0 },
  sidespinRpm:    { alias: ['sidespin'],   min: -8000,  max: 8000,  def: 0 },
};
const CLUB = {
  clubSpeedMph:   ['clubSpeed'],
  clubPathDeg:    ['clubPath'],
  faceAngleDeg:   ['faceAngle'],
  attackAngleDeg: ['attackAngle'],
  dynamicLoftDeg: ['dynamicLoft'],
  smashFactor:    [],
};

function pick(sources, names) {
  for (const src of sources) {
    for (const n of names) {
      const v = src?.[n];
      if (v !== undefined && v !== null && v !== '') return Number(v);
    }
  }
  return undefined;
}

/** Accepts the nested spec schema or flat keys. Throws Error on bad input. */
export function normalizeShot(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('Shot must be a JSON object');
  const ballData = {};
  for (const [key, r] of Object.entries(BALL)) {
    let v = pick([raw.ballData, raw], [key, ...r.alias]);
    if (v === undefined) v = r.def;
    if (v === undefined) throw new Error(`Missing ${key}`);
    if (!Number.isFinite(v) || v < r.min || v > r.max) throw new Error(`${key} out of range (${r.min} to ${r.max})`);
    ballData[key] = v;
  }
  const clubData = {};
  for (const [key, alias] of Object.entries(CLUB)) {
    const v = pick([raw.clubData, raw], [key, ...alias]);
    if (Number.isFinite(v)) clubData[key] = v;
  }
  if (clubData.smashFactor === undefined && clubData.clubSpeedMph > 0) {
    clubData.smashFactor = ballData.ballSpeedMph / clubData.clubSpeedMph;
  }
  return {
    shotId: String(raw.shotId ?? `shot-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`),
    ballData,
    clubData: Object.keys(clubData).length ? clubData : null,
  };
}
