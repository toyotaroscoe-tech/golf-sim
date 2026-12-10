// Phone Camera Ball-Zone Tracker, 14-Club Bag & Web Audio SFX
// Uses ResizeObserver for crisp non-stretched reticle/text + realistic shot dispersion

export const CLUBS = [
  ['Driver', 230, 12.0, 2700, 150, 25],
  ['3-Wood', 210, 11.5, 3600, 140, 18],
  ['5-Wood', 195, 12.5, 4300, 133, 14],
  ['4-Iron', 175, 14.5, 4800, 122,  9],
  ['5-Iron', 165, 15.5, 5300, 117,  8],
  ['6-Iron', 155, 17.0, 6000, 112,  7],
  ['7-Iron', 145, 18.5, 6800, 106,  6],
  ['8-Iron', 135, 20.0, 7600, 101,  5],
  ['9-Iron', 125, 22.0, 8400,  95,  4],
  ['PW',     113, 25.0, 9000,  89,  3],
  ['GW',     100, 27.0, 9500,  82,  2],
  ['SW',      85, 30.0, 10000, 75,  2],
  ['LW',      70, 33.0, 10500, 66,  1],
  ['Putter',   0,  0.0,   300, 14,  0]
].map(a => ({
  name: a[0],
  carry: a[1],
  launch: a[2],
  spin: a[3],
  speed: a[4],
  roll: a[5]
}));

export const PUTTER_INDEX = 13;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function gauss() {
  let u = 0, v = 0;
  while (!u) u = Math.random();
  while (!v) v = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

export function recommendClubIndex(distYds, onGreen = false) {
  if (onGreen || distYds <= 16) return PUTTER_INDEX;
  for (let i = 12; i >= 0; i--) {
    if (CLUBS[i].carry + CLUBS[i].roll * 0.5 >= distYds) return i;
  }
  return 0;
}

export function buildShotFromSwing({
  clubIndex = 0,
  energy = 0.85,
  sideBias = 0,
  foamBall = false,
  distToPinYds = 150,
  onGreen = false
}) {
  const club = CLUBS[clamp(clubIndex, 0, PUTTER_INDEX)];
  const foamScale = foamBall ? 1.35 : 1.0;

  if (club.name === 'Putter' || onGreen) {
    const targetFt = Math.max(2, distToPinYds * 3);
    const speedJitter = 1 + gauss() * 0.08;
    const baseMph = clamp(Math.sqrt(targetFt) * 2.15 * (0.85 + 0.3 * energy) * speedJitter, 2.5, 26);
    const az = sideBias * 4.5 + gauss() * 1.4;
    return {
      club: 'Putter',
      ballSpeed: Number(baseMph.toFixed(1)),
      launchAngle: 1.5,
      azimuth: Number(az.toFixed(2)),
      backspin: 300,
      sidespin: Math.round(az * 70),
      clubPath: Number((az * 0.7).toFixed(1)),
      faceAngle: Number(az.toFixed(1))
    };
  }

  let q = clamp((0.55 + 0.35 * energy + gauss() * 0.055) * foamScale, 0.5, 1.15);
  if (clubIndex >= 9 && distToPinYds < club.carry + club.roll) {
    q *= clamp((distToPinYds - club.roll) / Math.max(1, club.carry), 0.25, 1);
  }

  const ballSpeed = club.speed * q;
  const launchAngle = club.launch + gauss() * 1.6 + (1 - Math.min(q, 1)) * 3.0;
  const azimuth = sideBias * 8.0 + gauss() * 3.2;
  const backspin = club.spin * (0.88 + Math.random() * 0.24) * (1 + (1 - Math.min(q, 1)) * 0.2);
  const sidespin = Math.round(sideBias * 1150 + gauss() * 420);

  return {
    club: club.name,
    ballSpeed: Number(ballSpeed.toFixed(1)),
    launchAngle: Number(launchAngle.toFixed(1)),
    azimuth: Number(azimuth.toFixed(2)),
    backspin: Math.round(backspin),
    sidespin,
    clubPath: Number((sideBias * 3.4 + gauss() * 1.2).toFixed(1)),
    faceAngle: Number((azimuth * 0.85).toFixed(1))
  };
}

/* ---------------- Web Audio Synthesizer ---------------- */
export class SimAudio {
  constructor() {
    this.ctx = null;
    this.noiseBuf = null;
    this.enabled = true;
  }

  ensure() {
    if (!this.ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        this.ctx = new AC();
        const len = this.ctx.sampleRate * 2;
        this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const data = this.noiseBuf.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      } catch (_) {}
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  _noise(dur, type, f0, f1, g0, q = 1, delay = 0) {
    if (!this.ctx || !this.enabled || !this.noiseBuf) return;
    const t = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(f0, t);
    filter.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(g0, t + Math.min(0.02, dur / 4));
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter).connect(gain).connect(this.ctx.destination);
    src.start(t);
    src.stop(t + dur + 0.05);
  }

  _tone(f0, f1, dur, g0, type = 'sine', delay = 0) {
    if (!this.ctx || !this.enabled) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, t);
    osc.frequency.exponentialRampToValueAtTime(f1, t + dur);
    gain.gain.setValueAtTime(g0, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  impact(clubIndex = 0) {
    this.ensure();
    if (clubIndex === PUTTER_INDEX) {
      this._tone(1300, 900, 0.05, 0.2, 'triangle');
      return;
    }
    const k = clubIndex < 3 ? 1 : 0.75;
    this._noise(0.07, 'bandpass', 3200, 1400, 0.9 * k, 2);
    this._tone(2400, 450, 0.05, 0.3 * k, 'square');
  }

  whoosh(dur = 1.4) {
    this.ensure();
    this._noise(Math.max(0.4, dur), 'bandpass', 1100, 260, 0.22, 0.8);
  }

  thud() {
    this.ensure();
    this._noise(0.14, 'lowpass', 700, 150, 0.35);
  }

  splash() {
    this.ensure();
    this._noise(0.9, 'lowpass', 2600, 300, 0.6, 0.7);
    this._tone(420, 180, 0.15, 0.15, 'sine', 0.05);
    this._tone(620, 260, 0.12, 0.1, 'sine', 0.22);
    this._tone(500, 220, 0.1, 0.08, 'sine', 0.35);
  }

  cup() {
    this.ensure();
    this._tone(1500, 1400, 0.05, 0.3, 'triangle');
    this._tone(1100, 1000, 0.06, 0.3, 'triangle', 0.09);
    this._tone(720, 650, 0.09, 0.25, 'triangle', 0.18);
    this._noise(0.15, 'bandpass', 2000, 1200, 0.15, 3, 0.2);
  }
}

/* ---------------- Ball-Zone Camera Detector ---------------- */
export class PhoneBallTracker {
  constructor({ videoEl, overlayEl, onSwing, onStatus }) {
    this.vid = videoEl;
    this.ov = overlayEl;
    this.octx = overlayEl ? overlayEl.getContext('2d') : null;
    this.onSwing = onSwing || (() => {});
    this.onStatus = onStatus || (() => {});

    this.proc = document.createElement('canvas');
    this.proc.width = 80;
    this.proc.height = 60;
    this.pctx = this.proc.getContext('2d', { willReadFrequently: true });

    this.stream = null;
    this.state = 'off';
    this.prevGray = null;
    this.noiseLvl = 0;
    this.calFrames = 0;
    this.threshold = 0.08;
    this.cooldownUntil = 0;
    this.lastFrac = 0;
    this.timer = null;
    this.canTrigger = () => true;

    if (this.ov && typeof ResizeObserver !== 'undefined') {
      this._ro = new ResizeObserver(() => this.drawOverlay());
      this._ro.observe(this.ov);
    }
    window.addEventListener('resize', () => this.drawOverlay());
    setTimeout(() => this.drawOverlay(), 60);
    setTimeout(() => this.drawOverlay(), 300);
  }

  get isArmed() {
    return Boolean(this.stream);
  }

  async toggle() {
    if (this.stream) {
      this.stop();
    } else {
      await this.start();
    }
  }

  async start() {
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 640 },
          height: { ideal: 480 },
          frameRate: { ideal: 60 }
        },
        audio: false
      });
      if (this.vid) {
        this.vid.srcObject = this.stream;
        await this.vid.play();
      }
      this.state = 'cal';
      this.calFrames = 0;
      this.noiseLvl = 0;
      this.prevGray = null;
      this.onStatus('cal', 'Calibrating — keep still');
      this.timer = setInterval(() => this._tick(), 30);
      this.drawOverlay();
    } catch (err) {
      this.stream = null;
      this.state = 'off';
      this.onStatus('off', `Camera unavailable (${err.name})`);
      this.drawOverlay();
    }
  }

  stop() {
    if (this.stream) {
      this.stream.getTracks().forEach(t => t.stop());
      this.stream = null;
    }
    if (this.vid) this.vid.srcObject = null;
    clearInterval(this.timer);
    this.timer = null;
    this.state = 'off';
    this.onStatus('off', 'Camera disarmed');
    this.drawOverlay();
  }

  triggerTestSwing() {
    const energy = clamp(0.82 + gauss() * 0.16, 0.25, 1.0);
    const sideBias = clamp(gauss() * 0.55, -1, 1);
    this.onSwing({ energy, sideBias, source: 'test' });
  }

  _tick() {
    if (!this.vid || this.vid.readyState < 2) return;
    this.pctx.drawImage(this.vid, 0, 0, 80, 60);
    const d = this.pctx.getImageData(0, 0, 80, 60).data;
    const gray = new Uint8Array(4800);
    for (let i = 0; i < 4800; i++) {
      gray[i] = (d[i * 4] * 77 + d[i * 4 + 1] * 150 + d[i * 4 + 2] * 29) >> 8;
    }

    if (this.prevGray) {
      const R = 60 * 0.22 * 1.6;
      let cnt = 0;
      let area = 0;
      let sx = 0;
      for (let y = 0; y < 60; y++) {
        for (let x = 0; x < 80; x++) {
          if ((x - 40) ** 2 + (y - 30) ** 2 < R * R) {
            area++;
            const idx = y * 80 + x;
            if (Math.abs(gray[idx] - this.prevGray[idx]) > 22) {
              cnt++;
              sx += x;
            }
          }
        }
      }

      const frac = cnt / Math.max(1, area);
      this.lastFrac = frac;
      const now = performance.now();

      if (this.state === 'cal') {
        this.noiseLvl += frac;
        if (++this.calFrames >= 40) {
          this.noiseLvl /= this.calFrames;
          this.threshold = Math.max(0.05, this.noiseLvl * 4 + 0.03);
          this.state = 'ready';
          this.onStatus('ready', 'Camera armed — swing away');
        }
      } else if (this.state === 'ready') {
        if (frac > this.threshold && now > this.cooldownUntil && this.canTrigger()) {
          const energy = clamp((frac - this.threshold) / 0.45, 0, 1) * 0.8 + 0.2;
          const sideBias = cnt ? clamp((sx / cnt - 40) / R, -1, 1) * 0.5 : 0;
          this.state = 'hit';
          this.cooldownUntil = now + 2600;
          this.onStatus('hit', 'Shot detected!');
          this.onSwing({ energy, sideBias, source: 'camera' });
          setTimeout(() => {
            if (this.stream) {
              this.state = 'ready';
              this.onStatus('ready', 'ARMED · READY');
            }
          }, 2600);
        } else {
          this.noiseLvl = this.noiseLvl * 0.98 + frac * 0.02;
          this.threshold = Math.max(0.05, this.noiseLvl * 4 + 0.03);
        }
      }
    }

    this.prevGray = gray;
    this.drawOverlay();
  }

  drawOverlay() {
    if (!this.ov || !this.octx) return;
    const rect = this.ov.getBoundingClientRect();
    const cssW = Math.max(180, Math.round(rect.width || this.ov.clientWidth || 280));
    const cssH = Math.max(40, Math.round(rect.height || this.ov.clientHeight || 112));
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = cssW * dpr;
    const h = cssH * dpr;
    if (this.ov.width !== w || this.ov.height !== h) {
      this.ov.width = w;
      this.ov.height = h;
    }

    const ctx = this.octx;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssW, cssH);

    const compact = cssH < 64;
    const cx = compact ? cssW - 28 : cssW / 2;
    const cy = compact ? cssH / 2 : cssH * 0.58;
    const r = compact ? 11 : Math.min(cssW * 0.08, cssH * 0.22);

    const col = {
      off: 'rgba(255,255,255,0.5)',
      cal: '#ffd23f',
      ready: '#3cff8a',
      hit: '#ff4d4d'
    }[this.state];

    ctx.lineWidth = 1.75;
    ctx.strokeStyle = col;
    ctx.setLineDash(this.state === 'cal' ? [5, 4] : []);
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, 2 * Math.PI);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.globalAlpha = 0.45;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 1.5, 0, 2 * Math.PI);
    ctx.stroke();
    ctx.globalAlpha = 1;

    ctx.beginPath();
    ctx.moveTo(cx - 5, cy);
    ctx.lineTo(cx + 5, cy);
    ctx.moveTo(cx, cy - 5);
    ctx.lineTo(cx, cy + 5);
    ctx.stroke();

    ctx.font = '700 10.5px system-ui, -apple-system, sans-serif';
    ctx.fillStyle = col;
    const label = {
      off: 'CAMERA OFF · place ball in ring',
      cal: 'CALIBRATING…',
      ready: 'ARMED · READY',
      hit: 'SHOT DETECTED'
    }[this.state];
    ctx.fillText(label, 8, compact ? cssH / 2 + 4 : 14);

    if (this.stream) {
      const bw = compact ? cssW - 64 : cssW - 16;
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(8, cssH - 8, bw, 4);
      ctx.fillStyle = col;
      ctx.fillRect(8, cssH - 8, bw * clamp(this.lastFrac / (this.threshold * 2), 0, 1), 4);
      ctx.fillStyle = '#fff';
      ctx.fillRect(8 + bw * 0.5, cssH - 10, 2, 8);
    }
  }
}
