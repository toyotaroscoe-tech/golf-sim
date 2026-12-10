import * as THREE from 'three';
import { createWorld } from './scene.js';
import { createCameraRig } from './camera.js';
import { simulateShot, DEFAULT_ENV, YD, FT } from './physics.js';
import { COURSES, getCourse, getHole, terrainAt, surfaceAt } from './course.js';
import { initHud, PLAYER_COLORS } from './hud.js';
import {
  CLUBS,
  PUTTER_INDEX,
  recommendClubIndex,
  buildShotFromSwing,
  SimAudio
} from './phone_tracker.js';

const canvas = document.getElementById('c');
const world = createWorld(canvas);
const scene = world.scene;
const renderer = world.renderer;
const camera = world.camera;
const rig = createCameraRig(camera, renderer.domElement);
const audio = new SimAudio();

let currentQuality = 'medium';
if (world.setQuality) world.setQuality(currentQuality);

// Active Ball Mesh
const ballGeo = new THREE.SphereGeometry(0.055, 16, 16);
const ballMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.25, metalness: 0.05 });
const ballMesh = new THREE.Mesh(ballGeo, ballMat);
ballMesh.castShadow = true;
scene.add(ballMesh);

// Landing Marker Ring
const markerGeo = new THREE.RingGeometry(0.28, 0.45, 24);
markerGeo.rotateX(-Math.PI / 2);
const markerMat = new THREE.MeshBasicMaterial({ color: 0xfde047, side: THREE.DoubleSide, transparent: true, opacity: 0.85 });
const landingMarker = new THREE.Mesh(markerGeo, markerMat);
landingMarker.visible = false;
scene.add(landingMarker);

// Persistent Resting Ball Markers for Players 1..4 on the Course
const restingBalls = PLAYER_COLORS.map((hex) => {
  const m = new THREE.Mesh(
    new THREE.SphereGeometry(0.065, 14, 14),
    new THREE.MeshStandardMaterial({ color: hex, roughness: 0.28, metalness: 0.08 })
  );
  m.castShadow = true;
  m.visible = false;
  scene.add(m);
  return m;
});

// Aim Line (course mode)
const aimLineGeo = new THREE.BufferGeometry();
const aimLineMat = new THREE.LineBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.72 });
const aimLine = new THREE.Line(aimLineGeo, aimLineMat);
aimLine.visible = false;
scene.add(aimLine);

// Shot Tracers (progressive draw behind ball — never spoils landing spot early)
let tracers = [];
function clearTracers() {
  tracers.forEach(t => {
    scene.remove(t);
    t.geometry?.dispose();
    t.material?.dispose();
  });
  tracers = [];
}

// Phase 0.5 Tracker & Game Settings
const trackerState = {
  clubIndex: 0,
  foamBall: false,
  autoGimmeFt: 6
};

// Mode & Course State
let mode = 'range'; // 'range' | 'course'
let activeCourseId = 'magnolia-national';
let activeHoleIndex = 0; // 0..17
let amenCornerOnly = false;
let playerNames = ['Player 1'];
let players = [];
let activePlayerIdx = 0;
let aimDeg = 0;
let anim = null;
let camPreset = 'auto';

// Reusable scratch vectors
const _camGoal = new THREE.Vector3();
const _lookGoal = new THREE.Vector3();

function setCameraView(camX, camY, camZ, lookX, lookY, lookZ) {
  camera.position.set(camX, camY, camZ);
  camera.lookAt(lookX, lookY, lookZ);
  if (rig.controls) {
    rig.controls.target.set(lookX, lookY, lookZ);
    rig.controls.update();
  }
}

function positionCameraAtLie(x, y, z, deg) {
  const rad = (deg * Math.PI) / 180;
  const backDist = 5.2;
  const height = 2.25;
  setCameraView(
    x - Math.sin(rad) * backDist,
    y + height,
    z + Math.cos(rad) * backDist,
    x + Math.sin(rad) * 24,
    y + 1.1,
    z - Math.cos(rad) * 24
  );
}

function positionCameraAtGreen(hole) {
  if (!hole?.pin) return;
  const px = hole.pin.x;
  const pz = hole.pin.z;
  const py = terrainAt(px, pz, hole);
  const rad = (aimDeg * Math.PI) / 180;
  setCameraView(px + Math.sin(rad) * 14, py + 7.5, pz - Math.cos(rad) * 14, px, py + 0.5, pz);
}

function positionCameraTop(x, y, z, hole) {
  if (hole?.pin) {
    const mx = (x + hole.pin.x) * 0.5;
    const mz = (z + hole.pin.z) * 0.5;
    const span = Math.max(45, Math.hypot(hole.pin.x - x, hole.pin.z - z) * 0.95);
    setCameraView(mx, y + span, mz + 8, mx, y, mz);
  } else {
    setCameraView(0, 145, -110, 0, 0, -135);
  }
}

function createPlayer(idx, name) {
  return {
    id: idx,
    name: name || `Player ${idx + 1}`,
    color: PLAYER_COLORS[idx] || '#fbbf24',
    pos: { x: 0, z: 0 },
    strokes: 0,
    holed: false,
    lie: 'tee',
    scores: Array(18).fill(null)
  };
}

function getActiveHole() {
  return getHole(activeHoleIndex + 1, activeCourseId);
}

function distToPinYds(pos, hole) {
  if (!pos || !hole?.pin) return 0;
  return Math.hypot(hole.pin.x - pos.x, hole.pin.z - pos.z) / YD;
}

function syncRestingBalls() {
  restingBalls.forEach((mesh, idx) => {
    if (mode !== 'course' || idx >= players.length) {
      mesh.visible = false;
      return;
    }
    const p = players[idx];
    const show = p.strokes > 0 && !p.holed && !(anim && idx === activePlayerIdx);
    mesh.visible = show;
    if (show) {
      const h = getActiveHole();
      const y = terrainAt(p.pos.x, p.pos.z, h);
      mesh.position.set(p.pos.x, y + 0.065, p.pos.z);
    }
  });
}

function updateAimLine() {
  if (mode !== 'course' || !players[activePlayerIdx] || anim) {
    aimLine.visible = false;
    return;
  }
  const p = players[activePlayerIdx];
  const h = getActiveHole();
  const rad = (aimDeg * Math.PI) / 180;
  const maxDist = Math.min(260 * YD, Math.max(12 * YD, Math.hypot(h.pin.x - p.pos.x, h.pin.z - p.pos.z)));
  const pts = [];
  const steps = 28;
  for (let i = 0; i <= steps; i++) {
    const d = (maxDist * i) / steps;
    const x = p.pos.x + Math.sin(rad) * d;
    const z = p.pos.z - Math.cos(rad) * d;
    const y = terrainAt(x, z, h) + 0.16;
    pts.push(new THREE.Vector3(x, y, z));
  }
  aimLineGeo.setFromPoints(pts);
  aimLine.visible = true;
}

function aimAtPin(announce = false) {
  if (mode !== 'course' || !players[activePlayerIdx]) return;
  const p = players[activePlayerIdx];
  const h = getActiveHole();
  const dx = h.pin.x - p.pos.x;
  const dz = -(h.pin.z - p.pos.z);
  aimDeg = (Math.atan2(dx, dz) * 180) / Math.PI;
  updateAimLine();
  const y = terrainAt(p.pos.x, p.pos.z, h);
  positionCameraAtLie(p.pos.x, y, p.pos.z, aimDeg);
  if (announce) hud.toast(`Aimed at Hole ${h.num ?? activeHoleIndex + 1} pin`);
}

function autoSelectClubForPlayer() {
  if (mode !== 'course' || !players[activePlayerIdx]) return;
  const p = players[activePlayerIdx];
  const h = getActiveHole();
  const dYds = distToPinYds(p.pos, h);
  trackerState.clubIndex = recommendClubIndex(dYds, p.lie === 'green');
  hud.updateTrackerState({
    clubName: CLUBS[trackerState.clubIndex].name,
    foamBall: trackerState.foamBall,
    autoGimmeFt: trackerState.autoGimmeFt
  });
}

function positionActiveBallAtLie() {
  const h = mode === 'course' ? getActiveHole() : null;
  const p = mode === 'course' ? players[activePlayerIdx] : null;
  const x = p ? p.pos.x : 0;
  const z = p ? p.pos.z : 0;
  const y = terrainAt(x, z, h);
  ballMat.color.set(p ? p.color : '#ffffff');
  ballMesh.visible = true;
  ballMesh.position.set(x, y + 0.055, z);
  landingMarker.visible = false;
  updateAimLine();
  syncRestingBalls();
  positionCameraAtLie(x, y, z, aimDeg);
}

function refreshCourseHud() {
  if (mode !== 'course') return;
  const c = getCourse(activeCourseId);
  const h = getActiveHole();
  const p = players[activePlayerIdx];
  hud.updateCourseUI({
    course: c,
    hole: h,
    holeNum: h.num ?? (activeHoleIndex + 1),
    allHoles: c.holes,
    players,
    activeIdx: activePlayerIdx,
    distToPinYds: distToPinYds(p.pos, h),
    amenCornerOnly
  });
}

function setupHole(holeIdx) {
  activeHoleIndex = Math.max(0, Math.min(17, holeIdx));
  const h = getActiveHole();
  clearTracers();
  if (world.loadHole) world.loadHole(h);
  players.forEach(p => {
    p.pos = { x: h.tee.x, z: h.tee.z };
    p.strokes = 0;
    p.holed = false;
    p.lie = 'tee';
  });
  activePlayerIdx = 0;
  aimAtPin(false);
  autoSelectClubForPlayer();
  positionActiveBallAtLie();
  refreshCourseHud();
}

function startCourseMode({ amenCorner = false } = {}) {
  mode = 'course';
  amenCornerOnly = amenCorner;
  if (amenCorner) activeCourseId = 'magnolia-national';
  const prevScores = players.map(p => p.scores);
  players = playerNames.map((nm, idx) => {
    const pl = createPlayer(idx, nm);
    if (prevScores[idx]) pl.scores = prevScores[idx];
    return pl;
  });
  hud.setMode('course');
  setupHole(amenCorner ? 10 : 0);
  hud.toast(amenCorner ? 'Amen Corner Match • Hole 11 (White Dogwood)' : '18-Hole Course Mode');
}

function switchToRange() {
  mode = 'range';
  amenCornerOnly = false;
  aimDeg = 0;
  aimLine.visible = false;
  clearTracers();
  if (world.loadRange) world.loadRange();
  syncRestingBalls();
  positionActiveBallAtLie();
  hud.setMode('range');
}

function advanceTurnOrHole() {
  const h = getActiveHole();
  const unfinished = players.map((p, idx) => ({ p, idx })).filter(x => !x.p.holed);

  if (unfinished.length === 0) {
    const lastIdx = amenCornerOnly ? 12 : 17;
    if (activeHoleIndex < lastIdx) {
      const nextNum = (activeHoleIndex + 2);
      hud.toast(`Hole ${h.num ?? activeHoleIndex + 1} complete! Moving to Hole ${nextNum}...`);
      setTimeout(() => setupHole(activeHoleIndex + 1), 1500);
    } else {
      const summary = players
        .map(p => {
          const played = p.scores.filter(s => s != null);
          const tot = played.reduce((a, b) => a + b, 0);
          return `${p.name}: ${tot}`;
        })
        .join('  |  ');
      hud.toast(`Round Complete! ${summary}`);
    }
    return;
  }

  unfinished.sort((a, b) => distToPinYds(b.p.pos, h) - distToPinYds(a.p.pos, h));
  activePlayerIdx = unfinished[0].idx;
  aimAtPin(false);
  autoSelectClubForPlayer();
  positionActiveBallAtLie();
  refreshCourseHud();
}

function launchShot(rawShot) {
  if (anim) return;
  clearTracers();
  aimLine.visible = false;

  const h = mode === 'course' ? getActiveHole() : null;
  const p = mode === 'course' ? players[activePlayerIdx] : null;
  const origin = p ? { x: p.pos.x, z: p.pos.z } : { x: 0, z: 0 };

  const sim = simulateShot(rawShot, DEFAULT_ENV, {
    mode,
    hole: h,
    holeIndex: activeHoleIndex + 1,
    courseId: activeCourseId,
    origin,
    aimDeg
  });

  if (!sim?.samples?.length) return;

  // Pre-build buffer geometry, but reveal progressively via setDrawRange(0, count)
  const tracerPts = sim.samples.map(s => new THREE.Vector3(s.x, Math.max(s.y, terrainAt(s.x, s.z, h) + 0.05), s.z));
  const tracerGeo = new THREE.BufferGeometry().setFromPoints(tracerPts);
  tracerGeo.setDrawRange(0, 1);
  const tracerMat = new THREE.LineBasicMaterial({
    color: p ? p.color : 0xfde047,
    transparent: true,
    opacity: 0.9
  });
  const tracerLine = new THREE.Line(tracerGeo, tracerMat);
  scene.add(tracerLine);
  tracers.push(tracerLine);

  audio.impact(trackerState.clubIndex);
  const flightSample = sim.samples.find(s => s.phase !== 'flight');
  const flightDur = flightSample ? flightSample.t : 1.2;
  if (flightDur > 0.35) audio.whoosh(Math.min(2.4, flightDur));

  landingMarker.visible = false;
  syncRestingBalls();

  anim = {
    samples: sim.samples,
    summary: sim.summary,
    shot: rawShot,
    tracerGeo,
    origin,
    t: 0,
    maxT: sim.samples[sim.samples.length - 1].t,
    bounced: false
  };
}

function onShotFinished(animData) {
  const { samples, summary, shot, tracerGeo } = animData;
  const end = samples[samples.length - 1];
  const h = mode === 'course' ? getActiveHole() : null;

  if (tracerGeo) tracerGeo.setDrawRange(0, samples.length);
  hud.showShot(shot, summary);

  if (samples.length > 3) {
    const landPt = samples.find(s => s.phase !== 'flight') || end;
    const ly = terrainAt(landPt.x, landPt.z, h);
    landingMarker.position.set(landPt.x, ly + 0.05, landPt.z);
    landingMarker.visible = true;
  }

  if (mode !== 'course') {
    anim = null;
    setTimeout(() => {
      if (!anim) {
        clearTracers();
        positionActiveBallAtLie();
      }
    }, 2200);
    return;
  }

  const p = players[activePlayerIdx];
  p.strokes += 1;
  const lie = summary.finishLie || surfaceAt(end.x, end.z, h);

  if (lie === 'water') {
    audio.splash();
    p.strokes += 1;
    const dx = h.tee.x - end.x;
    const dz = h.tee.z - end.z;
    const len = Math.hypot(dx, dz) || 1;
    p.pos = {
      x: end.x + (dx / len) * 18 * YD,
      z: end.z + (dz / len) * 18 * YD
    };
    p.lie = surfaceAt(p.pos.x, p.pos.z, h);
    hud.toast(`${p.name}: Water hazard (+1 penalty) • Drop at ${Math.round(distToPinYds(p.pos, h))} yds`);
  } else {
    p.pos = { x: end.x, z: end.z };
    p.lie = lie;
    const remFt = distToPinYds(p.pos, h) * 3;

    if (summary.holed) {
      audio.cup();
      p.holed = true;
      p.scores[activeHoleIndex] = p.strokes;
      hud.toast(`${p.name} holed out for ${p.strokes}!`);
    } else if (trackerState.autoGimmeFt > 0 && remFt <= trackerState.autoGimmeFt) {
      audio.cup();
      p.strokes += 1;
      p.holed = true;
      p.scores[activeHoleIndex] = p.strokes;
      hud.toast(`${p.name}: Inside ${trackerState.autoGimmeFt} ft — Auto-Gimme! (${p.strokes})`);
    } else {
      audio.thud();
      hud.toast(`${p.name}: ${Math.round(summary.total)} yds • ${Math.round(remFt / 3)} yds (${Math.round(remFt)} ft) left (${lie})`);
    }
  }

  refreshCourseHud();
  anim = null;

  setTimeout(() => {
    clearTracers();
    advanceTurnOrHole();
  }, 1800);
}

// Initialize HUD & Bind Callbacks
const hud = initHud({
  canAcceptSwing: () => !anim,

  onSwingDetected: ({ energy, sideBias }) => {
    const h = mode === 'course' ? getActiveHole() : null;
    const p = mode === 'course' ? players[activePlayerIdx] : null;
    const dYds = p && h ? distToPinYds(p.pos, h) : CLUBS[trackerState.clubIndex].carry || 150;
    const shot = buildShotFromSwing({
      clubIndex: trackerState.clubIndex,
      energy,
      sideBias,
      foamBall: trackerState.foamBall,
      distToPinYds: dYds,
      onGreen: p?.lie === 'green'
    });
    launchShot(shot);
  },

  onShot: (sliderShot) => {
    const spread = mode === 'course' && players.length > 1 ? 1 : 0;
    const jittered = {
      ...sliderShot,
      ballSpeed: Number((sliderShot.ballSpeed * (1 + (Math.random() - 0.5) * 0.03 * spread)).toFixed(1)),
      azimuth: Number((sliderShot.azimuth + (Math.random() - 0.5) * 2.4 * spread).toFixed(2))
    };
    launchShot(jittered);
  },

  onClear: () => {
    anim = null;
    clearTracers();
    positionActiveBallAtLie();
  },

  onClubStep: (delta) => {
    trackerState.clubIndex = (trackerState.clubIndex + delta + CLUBS.length) % CLUBS.length;
    const c = CLUBS[trackerState.clubIndex];
    hud.updateTrackerState({
      clubName: c.name,
      foamBall: trackerState.foamBall,
      autoGimmeFt: trackerState.autoGimmeFt
    });
    hud.selectPresetByName(c.name);
  },

  onToggleFoam: () => {
    trackerState.foamBall = !trackerState.foamBall;
    hud.updateTrackerState({
      clubName: CLUBS[trackerState.clubIndex].name,
      foamBall: trackerState.foamBall,
      autoGimmeFt: trackerState.autoGimmeFt
    });
    hud.toast(trackerState.foamBall ? 'Foam Ball Mode (1.35x speed scaling)' : 'Real Golf Ball Mode (1.0x)');
  },

  onCycleGimme: () => {
    const order = [6, 10, 0];
    const next = order[(order.indexOf(trackerState.autoGimmeFt) + 1) % order.length];
    trackerState.autoGimmeFt = next;
    hud.updateTrackerState({
      clubName: CLUBS[trackerState.clubIndex].name,
      foamBall: trackerState.foamBall,
      autoGimmeFt: trackerState.autoGimmeFt
    });
    hud.toast(next > 0 ? `Auto-Gimme set to ${next} ft` : 'Auto-Gimme turned Off');
  },

  onStartAmenCorner: () => startCourseMode({ amenCorner: true }),

  onModeChange: (m) => {
    if (m === 'course') startCourseMode({ amenCorner: false });
    else switchToRange();
  },

  onCourseChange: (courseId) => {
    activeCourseId = courseId;
    amenCornerOnly = false;
    setupHole(0);
  },

  onSelectHole: (holeNum) => {
    setupHole(holeNum - 1);
  },

  onAimAdjust: (degDelta) => {
    aimDeg += degDelta;
    updateAimLine();
    const h = mode === 'course' ? getActiveHole() : null;
    const p = mode === 'course' ? players[activePlayerIdx] : null;
    if (p && h) positionCameraAtLie(p.pos.x, terrainAt(p.pos.x, p.pos.z, h), p.pos.z, aimDeg);
  },

  onAimPin: () => aimAtPin(true),

  onPlayerCountChange: (count) => {
    const n = Math.max(1, Math.min(4, count));
    while (playerNames.length < n) playerNames.push(`Player ${playerNames.length + 1}`);
    playerNames = playerNames.slice(0, n);
    hud.renderPlayerInputs(playerNames);
    if (mode === 'course') startCourseMode({ amenCorner: amenCornerOnly });
  },

  onRenamePlayer: (idx, newName) => {
    playerNames[idx] = newName;
    if (players[idx]) players[idx].name = newName;
    refreshCourseHud();
  },

  onQualityChange: (q) => {
    currentQuality = q;
    if (world.setQuality) world.setQuality(q);
  },

  onCamera: (preset) => {
    camPreset = preset;
    hud.setActiveCamera(preset);
    const h = mode === 'course' ? getActiveHole() : null;
    const p = mode === 'course' ? players[activePlayerIdx] : null;
    const x = p ? p.pos.x : 0;
    const z = p ? p.pos.z : 0;
    const y = terrainAt(x, z, h);
    if (preset === 'green' && h) positionCameraAtGreen(h);
    else if (preset === 'top') positionCameraTop(x, y, z, h);
    else positionCameraAtLie(x, y, z, aimDeg);
  }
});

// Keyboard Shortcuts
window.addEventListener('keydown', (e) => {
  if (e.target && ['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName)) return;
  if (e.code === 'Space') {
    e.preventDefault();
    launchShot(hud.getShotParams());
  } else if (e.key === 't' || e.key === 'T') {
    aimAtPin(true);
  } else if (e.key === 'h' || e.key === 'H') {
    const p = document.getElementById('panel');
    if (p) p.hidden = !p.hidden;
  } else if (e.key === 'ArrowLeft') {
    aimDeg -= 2;
    updateAimLine();
  } else if (e.key === 'ArrowRight') {
    aimDeg += 2;
    updateAimLine();
  } else if (e.key === '1' || e.key === '2' || e.key === '3' || e.key === '4') {
    const map = { '1': 'auto', '2': 'tee', '3': 'follow', '4': 'green' };
    camPreset = map[e.key];
    hud.setActiveCamera(camPreset);
  }
});

// ProTee VX / Launch Monitor WebSocket Bridge Listener
function connectBridge() {
  try {
    const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${proto}//${location.host}/ws`);
    ws.onopen = () => hud.setBridgeStatus(true);
    ws.onclose = () => {
      hud.setBridgeStatus(false);
      setTimeout(connectBridge, 5000);
    };
    ws.onerror = () => ws.close();
    ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data);
        if (msg?.ballSpeed) launchShot(msg);
      } catch (_) {}
    };
  } catch (_) {
    hud.setBridgeStatus(false);
  }
}
if (location.hostname === 'localhost' || location.hostname === '127.0.0.1') {
  connectBridge();
}

// Resize Handler
window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
});

// Start in Driving Range Ready
switchToRange();

// Main Animation Loop
let lastNow = performance.now();
function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, (now - lastNow) / 1000);
  lastNow = now;

  if (anim) {
    anim.t += dt;
    const samples = anim.samples;
    let idx = 0;
    while (idx < samples.length - 2 && samples[idx + 1].t < anim.t) idx++;
    const a = samples[idx];
    const b = samples[idx + 1] || a;
    const span = Math.max(0.0001, b.t - a.t);
    const alpha = Math.max(0, Math.min(1, (anim.t - a.t) / span));

    const x = a.x + (b.x - a.x) * alpha;
    const y = a.y + (b.y - a.y) * alpha;
    const z = a.z + (b.z - a.z) * alpha;
    ballMesh.position.set(x, y, z);

    // Draw tracer progressively behind the ball so landing spot isn't spoiled early
    if (anim.tracerGeo) {
      anim.tracerGeo.setDrawRange(0, Math.min(samples.length, idx + 2));
    }

    if (!anim.bounced && b.phase !== 'flight') {
      anim.bounced = true;
      audio.thud();
    }

    // Smooth single-owner camera chase
    if (camPreset === 'auto' || camPreset === 'follow') {
      const h = mode === 'course' ? getActiveHole() : null;
      const groundY = terrainAt(x, z, h);
      const rad = (aimDeg * Math.PI) / 180;
      const followDist = camPreset === 'follow' ? 6.5 : (anim.t < 0.55 ? 5.2 : 8.5);
      const followHeight = camPreset === 'follow' ? 2.8 : (anim.t < 0.55 ? 2.25 : 4.2);

      _camGoal.set(
        x - Math.sin(rad) * followDist,
        Math.max(groundY + 1.6, y * 0.45 + followHeight),
        z + Math.cos(rad) * followDist
      );
      _lookGoal.set(
        x + Math.sin(rad) * 10,
        Math.max(groundY + 0.5, y * 0.65),
        z - Math.cos(rad) * 10
      );

      camera.position.lerp(_camGoal, Math.min(1, dt * 6.5));
      camera.lookAt(_lookGoal);
      if (rig.controls) {
        rig.controls.target.copy(_lookGoal);
      }
    }

    if (anim.t >= anim.maxT) {
      const done = anim;
      onShotFinished(done);
    }
  } else if (rig.controls) {
    rig.controls.update();
  }

  if (world.update) world.update(dt);
  renderer.render(scene, camera);
}

requestAnimationFrame(animate);
