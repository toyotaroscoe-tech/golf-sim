import { COURSES } from './course.js';
import { PhoneBallTracker } from './phone_tracker.js';

export const PLAYER_COLORS = ['#fbbf24', '#38bdf8', '#f87171', '#4ade80'];

export const CLUB_PRESETS = [
  { name: 'Driver', ballSpeed: 158, launchAngle: 11.2, azimuth: 0, backspin: 2450, sidespin: -120, clubPath: 0.8, faceAngle: 0.2 },
  { name: '3-Wood', ballSpeed: 146, launchAngle: 11.8, azimuth: 0, backspin: 3400, sidespin: 0, clubPath: 0, faceAngle: 0 },
  { name: '5-Iron', ballSpeed: 128, launchAngle: 15.0, azimuth: 0, backspin: 5200, sidespin: 100, clubPath: -0.4, faceAngle: 0.1 },
  { name: '7-Iron', ballSpeed: 118, launchAngle: 17.5, azimuth: 0, backspin: 6900, sidespin: 0, clubPath: 0, faceAngle: 0 },
  { name: 'PW',     ballSpeed: 98,  launchAngle: 24.5, azimuth: 0, backspin: 9100, sidespin: 0, clubPath: 0, faceAngle: 0 },
  { name: 'SW',     ballSpeed: 82,  launchAngle: 30.0, azimuth: 0, backspin: 10200, sidespin: 0, clubPath: 0, faceAngle: 0 },
  { name: 'Putter', ballSpeed: 14,  launchAngle: 1.5,  azimuth: 0, backspin: 300, sidespin: 0, clubPath: 0, faceAngle: 0 }
];

const $ = (id) => document.getElementById(id);

function injectStyles() {
  if ($('unified-hud-styles')) return;
  const style = document.createElement('style');
  style.id = 'unified-hud-styles';
  style.textContent = `
    .pt-section {
      margin-top: 8px;
      padding: 9px 10px;
      border-radius: 10px;
      background: rgba(15, 23, 42, 0.84);
      border: 1px solid rgba(148, 163, 184, 0.22);
    }
    .pt-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
      font-size: 11px;
      font-weight: 800;
      letter-spacing: 0.06em;
      text-transform: uppercase;
      color: #86efac;
      margin-bottom: 6px;
    }
    .pt-cam-wrap {
      position: relative;
      width: 100%;
      height: 112px;
      border-radius: 8px;
      overflow: hidden;
      background: #020617;
      border: 1px solid rgba(148, 163, 184, 0.25);
      margin-bottom: 8px;
      transition: height 0.2s ease;
    }
    #panel.clean-play .pt-cam-wrap {
      height: 44px;
    }
    .pt-cam-wrap video, .pt-cam-wrap canvas {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
    .pt-row {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 6px;
      margin-top: 6px;
    }
    .pt-club-row {
      display: grid;
      grid-template-columns: 54px 1fr 54px;
      gap: 6px;
      align-items: center;
    }
    .pt-club-pill {
      text-align: center;
      font-weight: 800;
      font-size: 13px;
      padding: 6px 4px;
      border-radius: 8px;
      background: rgba(30, 41, 59, 0.9);
      border: 1px solid rgba(250, 204, 21, 0.45);
      color: #fde047;
    }
    .pt-btn {
      border: 1px solid rgba(148, 163, 184, 0.28);
      background: rgba(30, 41, 59, 0.92);
      color: #f8fafc;
      border-radius: 8px;
      padding: 6px 8px;
      font-size: 11.5px;
      font-weight: 700;
      cursor: pointer;
    }
    .pt-btn:hover { background: rgba(51, 65, 85, 0.95); }
    .pt-btn.arm { background: #15803d; border-color: #4ade80; }
    .pt-btn.armed { background: #b91c1c; border-color: #f87171; }
    .pt-btn.amen {
      grid-column: 1 / -1;
      background: linear-gradient(135deg, #065f46, #047857);
      border-color: #34d399;
      color: #ecfdf5;
    }
    .pt-btn.clean-toggle {
      padding: 3px 8px;
      font-size: 10px;
      border-radius: 6px;
      background: rgba(30, 41, 59, 0.95);
      border-color: rgba(56, 189, 248, 0.45);
      color: #7dd3fc;
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }
    .pt-btn.clean-toggle.active {
      background: #0284c7;
      color: #fff;
      border-color: #bae6fd;
    }
    .pt-status {
      margin-top: 5px;
      font-size: 11px;
      color: #cbd5e1;
      text-align: center;
    }
    #panel.clean-play .hide-in-clean {
      display: none !important;
    }
    #panel.clean-play {
      width: 268px !important;
      max-width: 90vw;
      padding: 8px !important;
    }
    .sc-drawer {
      margin-top: 8px;
      padding: 8px;
      border-radius: 9px;
      background: rgba(2, 6, 23, 0.88);
      border: 1px solid rgba(148, 163, 184, 0.25);
      overflow-x: auto;
    }
    .sc-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 10.5px;
      text-align: center;
      color: #e2e8f0;
    }
    .sc-table th, .sc-table td {
      padding: 3px 4px;
      border-bottom: 1px solid rgba(148, 163, 184, 0.14);
      white-space: nowrap;
    }
    .sc-table th {
      color: #94a3b8;
      font-weight: 700;
    }
    .sc-table td.p-name {
      text-align: left;
      font-weight: 700;
    }
    .sc-birdie { color: #4ade80; font-weight: 800; }
    .sc-bogey { color: #f87171; font-weight: 700; }
    .sc-par { color: #f8fafc; font-weight: 700; }
    .sc-tot { color: #fde047; font-weight: 800; }
    .course-panel {
      margin-top: 8px;
      padding: 9px 10px;
      border-radius: 10px;
      background: rgba(15, 23, 42, 0.84);
      border: 1px solid rgba(148, 163, 184, 0.22);
      font-size: 12px;
    }
    .course-panel[hidden] { display: none; }
    .toast-banner {
      position: fixed;
      top: 66px;
      left: 50%;
      transform: translateX(-50%);
      background: rgba(15, 23, 42, 0.94);
      color: #f8fafc;
      border: 1px solid rgba(74, 222, 128, 0.55);
      padding: 8px 16px;
      border-radius: 999px;
      font-size: 13px;
      font-weight: 700;
      z-index: 50;
      pointer-events: none;
      opacity: 0;
      transition: opacity 0.25s ease;
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.45);
    }
    .toast-banner.show { opacity: 1; }
  `;
  document.head.appendChild(style);
}

export function initHud(callbacks = {}) {
  injectStyles();

  const panel = $('panel');
  const toggleHudBtn = $('toggleHud');
  const modeSelect = $('modeSelect');
  const qualitySelect = $('qualitySelect');
  const bridgeBadge = $('bridgeBadge');

  let cleanPlayMode = false;
  let scorecardOpen = false;
  let lastCourseState = null;

  // Toast banner
  let toastEl = $('sim-toast');
  if (!toastEl) {
    toastEl = document.createElement('div');
    toastEl.id = 'sim-toast';
    toastEl.className = 'toast-banner';
    document.body.appendChild(toastEl);
  }
  let toastTimer = null;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 3200);
  }

  // Mark manual slider & preset sections so Clean Play Mode hides them cleanly
  if (panel) {
    Array.from(panel.children).forEach(child => {
      const txt = (child.textContent || '').toUpperCase();
      if (txt.includes('MANUAL SHOT') || txt.includes('PRESETS')) {
        child.classList.add('hide-in-clean');
      }
    });
  }

  // Inject Phase 0.5 Phone Tracker & Clean Play UI at top of #panel
  let ptWrap = $('pt-section');
  if (!ptWrap && panel) {
    ptWrap = document.createElement('div');
    ptWrap.id = 'pt-section';
    ptWrap.className = 'pt-section';
    ptWrap.innerHTML = `
      <div class="pt-header">
        <span>Phase 0.5 Tracker</span>
        <div style="display:flex;align-items:center;gap:6px;">
          <span id="pt-scale-tag" style="color:#fde047;">Real 1.0x</span>
          <button type="button" id="pt-clean-btn" class="pt-btn clean-toggle" title="Collapse sliders for clean TV/phone play">Clean View</button>
        </div>
      </div>
      <div class="pt-cam-wrap">
        <video id="pt-video" playsinline muted></video>
        <canvas id="pt-overlay"></canvas>
      </div>
      <div class="pt-club-row">
        <button type="button" id="pt-club-prev" class="pt-btn">Club -</button>
        <div id="pt-club-name" class="pt-club-pill">Driver</div>
        <button type="button" id="pt-club-next" class="pt-btn">Club +</button>
      </div>
      <div class="pt-row">
        <button type="button" id="pt-arm-btn" class="pt-btn arm">Arm Camera</button>
        <button type="button" id="pt-test-btn" class="pt-btn">Test Swing</button>
        <button type="button" id="pt-foam-btn" class="pt-btn">Ball: Real (1.0x)</button>
        <button type="button" id="pt-gimme-btn" class="pt-btn">Gimme: 6 ft</button>
        <button type="button" id="pt-amen-btn" class="pt-btn amen">Play Amen Corner (Holes 11–13)</button>
      </div>
      <div id="pt-status" class="pt-status">Place ball in ring or tap Test Swing</div>
    `;
    panel.insertBefore(ptWrap, panel.firstChild);
  }

  // Inject Course Play & Live Scorecard section directly below Phase 0.5 Tracker (no scrolling required)
  let coursePanel = $('course-panel');
  if (!coursePanel && panel) {
    coursePanel = document.createElement('div');
    coursePanel.id = 'course-panel';
    coursePanel.className = 'course-panel';
    coursePanel.hidden = true;
    coursePanel.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:5px;gap:6px;">
        <strong id="cp-hole-title" style="color:#fde047;font-size:11.5px;">Hole 11 • Par 4</strong>
        <span id="cp-hole-yds" style="color:#38bdf8;font-weight:800;font-size:12px;">505 yds</span>
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;font-size:11px;">
        <span id="cp-active-player" style="color:#fbbf24;font-weight:700;">Player 1 • Shot 1</span>
        <span id="cp-to-pin" style="color:#86efac;font-weight:700;">505 yds to pin</span>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;align-items:center;margin-bottom:6px;">
        <select id="cp-player-count" style="background:#0f172a;color:#f8fafc;border:1px solid rgba(148,163,184,0.3);border-radius:6px;padding:5px 6px;font-size:11px;font-weight:700;">
          <option value="1">1 Player</option>
          <option value="2">2 Players</option>
          <option value="3">3 Players</option>
          <option value="4">4 Players</option>
        </select>
        <button type="button" id="cp-scorecard-btn" class="pt-btn" style="padding:5px 6px;border-color:rgba(250,204,21,0.45);color:#fde047;">Scorecard</button>
      </div>
      <div id="cp-player-names" class="hide-in-clean" style="display:grid;grid-template-columns:1fr 1fr;gap:4px;margin-bottom:6px;"></div>
      <div id="cp-scorecard-drawer" class="sc-drawer" hidden></div>
      <div class="hide-in-clean" style="display:grid;grid-template-columns:1fr 82px;gap:6px;margin-bottom:6px;">
        <select id="cp-course-select" style="background:#0f172a;color:#f8fafc;border:1px solid rgba(148,163,184,0.3);border-radius:6px;padding:4px 6px;font-size:11px;"></select>
        <select id="cp-hole-select" style="background:#0f172a;color:#f8fafc;border:1px solid rgba(148,163,184,0.3);border-radius:6px;padding:4px 6px;font-size:11px;"></select>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1.2fr 1fr;gap:5px;">
        <button type="button" id="cp-aim-left" class="pt-btn" style="padding:5px 4px;">Aim &larr;</button>
        <button type="button" id="cp-aim-pin" class="pt-btn" style="padding:5px 4px;">Aim Pin (T)</button>
        <button type="button" id="cp-aim-right" class="pt-btn" style="padding:5px 4px;">Aim &rarr;</button>
      </div>
    `;
    ptWrap.insertAdjacentElement('afterend', coursePanel);
  }

  // Clean Play toggle handler
  const cleanBtn = $('pt-clean-btn');
  function setCleanPlay(enabled) {
    cleanPlayMode = Boolean(enabled);
    if (panel) panel.classList.toggle('clean-play', cleanPlayMode);
    if (cleanBtn) {
      cleanBtn.classList.toggle('active', cleanPlayMode);
      cleanBtn.textContent = cleanPlayMode ? 'Full HUD' : 'Clean View';
    }
    tracker?.drawOverlay();
  }
  cleanBtn?.addEventListener('click', () => setCleanPlay(!cleanPlayMode));

  // Toggle Scorecard drawer
  const scBtn = $('cp-scorecard-btn');
  const scDrawer = $('cp-scorecard-drawer');
  scBtn?.addEventListener('click', () => {
    scorecardOpen = !scorecardOpen;
    if (scDrawer) scDrawer.hidden = !scorecardOpen;
    if (scBtn) scBtn.textContent = scorecardOpen ? 'Hide Card' : 'Scorecard';
    if (scorecardOpen && lastCourseState) renderScorecard(lastCourseState);
  });

  function renderScorecard(state) {
    if (!scDrawer || !state) return;
    const { players = [], allHoles = [], amenCornerOnly = false, holeNum = 1 } = state;
    const indices = amenCornerOnly ? [10, 11, 12] : allHoles.map((_, i) => i);
    const parTotal = indices.reduce((sum, idx) => sum + (allHoles[idx]?.par || 4), 0);

    let html = '<table class="sc-table"><thead><tr><th>Hole</th>';
    indices.forEach(idx => {
      const h = allHoles[idx];
      const num = h?.num ?? (idx + 1);
      const isCur = num === holeNum;
      html += `<th style="${isCur ? 'color:#fde047;text-decoration:underline;' : ''}">${num}</th>`;
    });
    html += '<th>Tot</th><th>+/-</th></tr><tr><th>Par</th>';
    indices.forEach(idx => {
      html += `<th>${allHoles[idx]?.par || 4}</th>`;
    });
    html += `<th>${parTotal}</th><th>E</th></tr></thead><tbody>`;

    players.forEach((p, pIdx) => {
      const color = p.color || PLAYER_COLORS[pIdx] || '#fbbf24';
      let playedStrokes = 0;
      let playedPar = 0;
      html += `<tr><td class="p-name" style="color:${color};">${p.name}</td>`;
      indices.forEach(idx => {
        const sc = p.scores?.[idx];
        const par = allHoles[idx]?.par || 4;
        if (sc != null) {
          playedStrokes += sc;
          playedPar += par;
          const cls = sc < par ? 'sc-birdie' : sc > par ? 'sc-bogey' : 'sc-par';
          html += `<td class="${cls}">${sc}</td>`;
        } else {
          html += '<td>-</td>';
        }
      });
      const diff = playedStrokes - playedPar;
      const diffStr = playedStrokes === 0 ? 'E' : diff === 0 ? 'E' : diff > 0 ? `+${diff}` : `${diff}`;
      html += `<td class="sc-tot">${playedStrokes || '-'}</td><td class="sc-tot">${diffStr}</td></tr>`;
    });

    html += '</tbody></table>';
    scDrawer.innerHTML = html;
  }

  // Populate Course & Hole selectors
  const courseSel = $('cp-course-select');
  const holeSel = $('cp-hole-select');
  if (courseSel && COURSES?.length) {
    courseSel.innerHTML = COURSES.map(c => `<option value="${c.id}">${c.name}</option>`).join('');
    courseSel.addEventListener('change', () => callbacks.onCourseChange?.(courseSel.value));
  }
  if (holeSel) {
    holeSel.innerHTML = Array.from({ length: 18 }, (_, i) => `<option value="${i + 1}">Hole ${i + 1}</option>`).join('');
    holeSel.addEventListener('change', () => callbacks.onSelectHole?.(Number(holeSel.value)));
  }

  // Phone Camera Tracker instance
  const armBtn = $('pt-arm-btn');
  const statusEl = $('pt-status');
  const tracker = new PhoneBallTracker({
    videoEl: $('pt-video'),
    overlayEl: $('pt-overlay'),
    onSwing: (swingData) => callbacks.onSwingDetected?.(swingData),
    onStatus: (state, msg) => {
      if (statusEl) statusEl.textContent = msg;
      if (armBtn) {
        if (state === 'off') {
          armBtn.textContent = 'Arm Camera';
          armBtn.className = 'pt-btn arm';
        } else {
          armBtn.textContent = 'Disarm';
          armBtn.className = 'pt-btn armed';
        }
      }
      if (state === 'ready' && !cleanPlayMode) {
        setCleanPlay(true);
      }
    }
  });
  tracker.canTrigger = () => (callbacks.canAcceptSwing ? callbacks.canAcceptSwing() : true);
  tracker.drawOverlay();

  armBtn?.addEventListener('click', () => tracker.toggle());
  $('pt-test-btn')?.addEventListener('click', () => tracker.triggerTestSwing());
  $('pt-club-prev')?.addEventListener('click', () => callbacks.onClubStep?.(-1));
  $('pt-club-next')?.addEventListener('click', () => callbacks.onClubStep?.(1));
  $('pt-foam-btn')?.addEventListener('click', () => callbacks.onToggleFoam?.());
  $('pt-gimme-btn')?.addEventListener('click', () => callbacks.onCycleGimme?.());
  $('pt-amen-btn')?.addEventListener('click', () => callbacks.onStartAmenCorner?.());

  // Course aim & player controls
  $('cp-aim-left')?.addEventListener('click', () => callbacks.onAimAdjust?.(-2.5, false));
  $('cp-aim-right')?.addEventListener('click', () => callbacks.onAimAdjust?.(2.5, false));
  $('cp-aim-pin')?.addEventListener('click', () => callbacks.onAimPin?.());
  $('cp-player-count')?.addEventListener('change', (e) => {
    callbacks.onPlayerCountChange?.(Number(e.target.value));
  });

  function renderPlayerInputs(names = ['Player 1']) {
    const box = $('cp-player-names');
    if (!box) return;
    box.innerHTML = '';
    names.forEach((nm, idx) => {
      const inp = document.createElement('input');
      inp.type = 'text';
      inp.value = nm;
      inp.style.cssText = `background:#0f172a;color:${PLAYER_COLORS[idx] || '#fff'};border:1px solid rgba(148,163,184,0.3);border-radius:6px;padding:3px 6px;font-size:11px;width:100%;`;
      inp.addEventListener('change', () => callbacks.onRenamePlayer?.(idx, inp.value.trim() || `Player ${idx + 1}`));
      box.appendChild(inp);
    });
  }
  renderPlayerInputs(['Player 1']);

  // Existing Sliders & Presets
  const sliders = {
    ballSpeed: $('ballSpeed'),
    launchAngle: $('launchAngle'),
    azimuth: $('azimuth'),
    backspin: $('backspin'),
    sidespin: $('sidespin')
  };

  function syncSliderLabels() {
    if ($('ballSpeedVal') && sliders.ballSpeed) $('ballSpeedVal').textContent = sliders.ballSpeed.value;
    if ($('launchAngleVal') && sliders.launchAngle) $('launchAngleVal').textContent = Number(sliders.launchAngle.value).toFixed(1);
    if ($('azimuthVal') && sliders.azimuth) $('azimuthVal').textContent = Number(sliders.azimuth.value).toFixed(1);
    if ($('backspinVal') && sliders.backspin) $('backspinVal').textContent = sliders.backspin.value;
    if ($('sidespinVal') && sliders.sidespin) $('sidespinVal').textContent = sliders.sidespin.value;
  }

  Object.values(sliders).forEach(el => el?.addEventListener('input', syncSliderLabels));
  syncSliderLabels();

  function applyPreset(p) {
    if (!p) return;
    if (sliders.ballSpeed) sliders.ballSpeed.value = p.ballSpeed;
    if (sliders.launchAngle) sliders.launchAngle.value = p.launchAngle;
    if (sliders.azimuth) sliders.azimuth.value = p.azimuth;
    if (sliders.backspin) sliders.backspin.value = p.backspin;
    if (sliders.sidespin) sliders.sidespin.value = p.sidespin;
    syncSliderLabels();
  }

  document.querySelectorAll('[data-preset]').forEach(btn => {
    btn.addEventListener('click', () => {
      const name = btn.getAttribute('data-preset');
      if (name === 'Clear') {
        callbacks.onClear?.();
        return;
      }
      const p = CLUB_PRESETS.find(x => x.name.toLowerCase() === name.toLowerCase());
      if (p) applyPreset(p);
    });
  });

  $('hitBtn')?.addEventListener('click', () => callbacks.onShot?.(getShotParams()));

  toggleHudBtn?.addEventListener('click', () => {
    if (panel) panel.hidden = !panel.hidden;
  });

  modeSelect?.addEventListener('change', () => {
    const m = modeSelect.value;
    if (coursePanel) coursePanel.hidden = (m !== 'course');
    callbacks.onModeChange?.(m);
  });

  qualitySelect?.addEventListener('change', () => {
    callbacks.onQualityChange?.(qualitySelect.value);
  });

  document.querySelectorAll('[data-cam]').forEach(btn => {
    btn.addEventListener('click', () => {
      const cam = btn.getAttribute('data-cam');
      callbacks.onCamera?.(cam);
    });
  });

  function getShotParams() {
    return {
      ballSpeed: Number(sliders.ballSpeed?.value || 158),
      launchAngle: Number(sliders.launchAngle?.value || 11.2),
      azimuth: Number(sliders.azimuth?.value || 0),
      backspin: Number(sliders.backspin?.value || 2450),
      sidespin: Number(sliders.sidespin?.value || 0),
      clubPath: 0,
      faceAngle: 0
    };
  }

  function showShot(shot, summary) {
    if (!summary) return;
    if ($('statCarry')) $('statCarry').textContent = `${summary.carry.toFixed(1)} yd`;
    if ($('statTotal')) $('statTotal').textContent = `${summary.total.toFixed(1)} yd`;
    if ($('statApex')) $('statApex').textContent = `${Math.round(summary.apex)} ft`;
    if ($('statOffline')) {
      const dir = summary.offline >= 0 ? 'R' : 'L';
      $('statOffline').textContent = `${Math.abs(summary.offline).toFixed(1)} yd ${dir}`;
    }
    if ($('statBallSpd')) $('statBallSpd').textContent = `${Number(shot.ballSpeed).toFixed(1)} mph`;
    if ($('statLaunch')) $('statLaunch').textContent = `${Number(shot.launchAngle).toFixed(1)}°`;
    if ($('statSpin')) $('statSpin').textContent = `${Math.round(shot.backspin)} rpm`;
  }

  function updateTrackerState({ clubName, foamBall, autoGimmeFt }) {
    if ($('pt-club-name') && clubName) $('pt-club-name').textContent = clubName;
    if ($('pt-foam-btn')) $('pt-foam-btn').textContent = foamBall ? 'Ball: Foam (1.35x)' : 'Ball: Real (1.0x)';
    if ($('pt-scale-tag')) $('pt-scale-tag').textContent = foamBall ? 'Foam 1.35x' : 'Real 1.0x';
    if ($('pt-gimme-btn')) $('pt-gimme-btn').textContent = autoGimmeFt > 0 ? `Gimme: ${autoGimmeFt} ft` : 'Gimme: Off';
  }

  function updateCourseUI(state) {
    if (!state) return;
    lastCourseState = state;
    const { course, hole, holeNum, players, activeIdx, distToPinYds, amenCornerOnly } = state;
    if (coursePanel) coursePanel.hidden = false;
    const hNum = holeNum ?? hole?.num ?? 1;
    if ($('cp-hole-title')) {
      const prefix = amenCornerOnly ? 'AMEN CORNER • ' : '';
      $('cp-hole-title').textContent = `${prefix}Hole ${hNum} • Par ${hole.par}${hole.name ? ' — ' + hole.name : ''}`;
    }
    if ($('cp-hole-yds')) $('cp-hole-yds').textContent = `${hole.yards || Math.round(distToPinYds)} yds`;
    const cur = players?.[activeIdx];
    if ($('cp-active-player') && cur) {
      $('cp-active-player').textContent = `${cur.name} • Shot ${cur.strokes + 1} (${cur.lie})`;
      $('cp-active-player').style.color = cur.color || '#fbbf24';
    }
    if ($('cp-to-pin')) {
      $('cp-to-pin').textContent = `${Math.round(distToPinYds)} yds (${Math.round(distToPinYds * 3)} ft)`;
    }
    if (courseSel && course?.id) courseSel.value = course.id;
    if (holeSel) holeSel.value = String(hNum);
    if (scorecardOpen) renderScorecard(state);
  }

  function setMode(m) {
    if (modeSelect) modeSelect.value = m;
    if (coursePanel) coursePanel.hidden = (m !== 'course');
  }

  function setActiveCamera(cam) {
    document.querySelectorAll('[data-cam]').forEach(btn => {
      btn.classList.toggle('active', btn.getAttribute('data-cam') === cam);
    });
  }

  function setBridgeStatus(connected) {
    if (!bridgeBadge) return;
    bridgeBadge.textContent = connected ? 'BRIDGE LIVE' : 'BRIDGE OFFLINE';
    bridgeBadge.style.background = connected ? '#15803d' : '';
  }

  function selectPresetByName(name) {
    const p = CLUB_PRESETS.find(x => x.name.toLowerCase() === String(name).toLowerCase());
    if (p) applyPreset(p);
  }

  return {
    getShotParams,
    showShot,
    updateTrackerState,
    updateCourseUI,
    setMode,
    setActiveCamera,
    setBridgeStatus,
    selectPresetByName,
    renderPlayerInputs,
    toast
  };
}
