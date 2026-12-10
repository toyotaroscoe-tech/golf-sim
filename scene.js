import * as THREE from 'three';
import { terrainAt, YD, TARGETS, BUNKERS, WATER, FAIRWAY, PATH } from './course.js';

// 100% offline: every texture, sky and model below is generated procedurally.

const GREEN_BLEND = 1.2; // metres over which the visual terrain eases off a green edge

const THEMES = {
  magnolia: {
    zenith: '#7e9fc4', mid: '#bccbd6', horizon: '#f3e6c8', ground: '#6f8f66', cloud: 0.7, clouds: 10,
    fog: 0xd9d3b8, fogDensity: 0.0019, sun: 0xffd9a0, sunPower: 3.0, sunDir: [0.68, 0.34, -0.42],
    hemiSky: 0xdcefff, hemiGround: 0x3d6030, exposure: 1.05,
    rough: ['#31571f', '#3f6a27'], fairway: ['#5c9a30', '#427d26'], green: ['#62b447', '#59a940'],
    sand: '#f4f0e4', water: 0x173f45, ridges: [0x44705a, 0x7198a0], markers: 0xf2c94c, flag: 0xf2c94c,
    trees: { pine: 0.62, oak: 0.18, blossom: 0.1, cypress: 0.1 },
    shrubs: { azalea: 0.7, bush: 0.3 }
  },
  parkland: {
    zenith: '#8fa9c2', mid: '#cdd0c8', horizon: '#f6dfb0', ground: '#8a7448', cloud: 0.8, clouds: 22,
    fog: 0xd9c295, fogDensity: 0.0027, sun: 0xffc978, sunPower: 3.2, sunDir: [0.55, 0.3, -0.6],
    hemiSky: 0xf0e2c4, hemiGround: 0x5a4a22, exposure: 1.03,
    rough: ['#355820', '#436826'], fairway: ['#5d8c30', '#4a7728'], green: ['#6d9c3a', '#628f34'],
    straw: ['#b0742f', '#96591f'],
    sand: '#dcc08a', water: 0x24454a, ridges: [0x5c6a40, 0x998f70], markers: 0x2b6cb0, flag: 0xa8201a,
    trees: { longleaf: 1 }, treeDensity: 0.35,
    shrubs: { tuft: 0.75, bush: 0.25 }
  },
  links: {
    zenith: '#44688f', mid: '#8ea9bd', horizon: '#f0dcc0', ground: '#9a9168', cloud: 0.9, clouds: 48,
    fog: 0xd8d3c6, fogDensity: 0.00095, sun: 0xffdcae, sunPower: 2.1, sunDir: [-0.62, 0.32, -0.55],
    hemiSky: 0xcfdbe6, hemiGround: 0x6b623c, exposure: 1.08,
    rough: ['#8a8444', '#9d9252'], fairway: ['#7d9a45', '#75913f'], green: ['#76a64c', '#6e9c46'],
    sand: '#cdb487', water: 0x2c4c5c, ridges: [0x8d8658, 0x587c92], markers: 0xffffff, flag: 0xd93829,
    trees: { oak: 1 }, treeScale: 0.45, treeDensity: 0.06,
    shrubs: { gorse: 0.3, tuft: 0.7 }
  },
  desert: {
    zenith: '#1b4f9c', mid: '#6ba0d6', horizon: '#f6cf9e', ground: '#c08a60', cloud: 0.5, clouds: 8,
    fog: 0xe6bd98, fogDensity: 0.0007, sun: 0xffd9a8, sunPower: 2.6, sunDir: [0.65, 0.38, -0.28],
    hemiSky: 0xd6e4ff, hemiGround: 0x8a5530, exposure: 1.02,
    rough: ['#b4764c', '#c58a5c'], fairway: ['#4f8c3a', '#468033'], green: ['#62a448', '#599a41'],
    sand: '#ecd3a4', water: 0x1f5a66, ridges: [0xa65a3c, 0xb98a86], markers: 0xd9662b, flag: 0xd93829,
    trees: { saguaro: 0.65, palm: 0.2, juniper: 0.15 }, treeDensity: 0.5,
    shrubs: { sage: 0.65, tuft: 0.35 }
  }
};

function num(v, fallback = 0) {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

function getTier(quality) {
  const q = String(quality || '').toLowerCase();
  return /ultra|rtx|high|4k/.test(q) ? 'ultra' : 'fast';
}

function themeKey(name) {
  const k = String(name || '').toLowerCase();
  if (k === 'augusta') return 'magnolia';
  return THEMES[k] ? k : 'parkland';
}

function seededRandom(seed) {
  let s = Math.floor(num(seed, 1337)) % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

const smooth = (t) => t * t * (3 - 2 * t);
const clamp01 = (t) => Math.max(0, Math.min(1, t));

function segDist(px, pz, ax, az, bx, bz) {
  const dx = bx - ax;
  const dz = bz - az;
  const l = dx * dx + dz * dz;
  const t = l > 1e-6 ? clamp01(((px - ax) * dx + (pz - az) * dz) / l) : 0;
  return Math.hypot(px - ax - t * dx, pz - az - t * dz);
}

const inEllipse = (x, z, e, pad = 0) =>
  ((x - e.x) / (e.rx + pad)) ** 2 + ((z - e.z) / (e.rz + pad)) ** 2 <= 1;

// ---------------------------------------------------------------- textures

function canvasTexture(canvas, srgb, aniso) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = aniso;
  return tex;
}

function newCanvas(w, h = w) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

// Tileable value noise
function makeNoise(size, cells, rand) {
  const g = Array.from({ length: cells * cells }, rand);
  const out = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    const fy = (y / size) * cells;
    const y0 = Math.floor(fy);
    const y1 = (y0 + 1) % cells;
    const ty = smooth(fy - y0);
    for (let x = 0; x < size; x++) {
      const fx = (x / size) * cells;
      const x0 = Math.floor(fx);
      const x1 = (x0 + 1) % cells;
      const tx = smooth(fx - x0);
      const a = g[y0 * cells + x0] * (1 - tx) + g[y0 * cells + x1] * tx;
      const b = g[y1 * cells + x0] * (1 - tx) + g[y1 * cells + x1] * tx;
      out[y * size + x] = a * (1 - ty) + b * ty;
    }
  }
  return out;
}

// Returns { map, normal?, rough? } for 'rough' | 'fairway' | 'green' | 'sand' | 'stone' | 'water'
function surfaceTextures(kind, colors, size, ultra, aniso) {
  const rand = seededRandom(kind.length * 977 + size);
  const canvas = newCanvas(size);
  const ctx = canvas.getContext('2d');
  const [c1, c2 = c1] = colors;
  ctx.fillStyle = c1;
  ctx.fillRect(0, 0, size, size);

  if (kind === 'fairway') {
    ctx.fillStyle = c2;
    ctx.fillRect(0, 0, size / 2, size);
  } else if (kind === 'green') {
    ctx.fillStyle = c2;
    ctx.fillRect(0, 0, size / 2, size / 2);
    ctx.fillRect(size / 2, size / 2, size / 2, size / 2);
  } else if (kind === 'rough') {
    ctx.fillStyle = c2;
    for (let i = 0; i < 90; i++) {
      ctx.globalAlpha = 0.25;
      ctx.beginPath();
      const r = size * (0.02 + rand() * 0.07);
      ctx.arc(r + rand() * (size - 2 * r), r + rand() * (size - 2 * r), r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  if (kind === 'stone') {
    const rows = 8;
    const h = size / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = -1; c < 5; c++) {
        const v = 125 + Math.floor(rand() * 60);
        ctx.fillStyle = `rgb(${v + 8},${v + 3},${v - 10})`;
        ctx.fillRect(c * (size / 4) + (r % 2) * (size / 8) + 2, r * h + 2, size / 4 - 4, h - 4);
      }
    }
  }

  if (kind === 'straw') {
    for (let i = 0; i < size * 22; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const a = rand() * Math.PI * 2;
      const l = size * (0.012 + rand() * 0.025);
      ctx.strokeStyle = ['rgba(232,172,86,0.55)', 'rgba(105,58,20,0.45)', 'rgba(196,128,48,0.55)'][i % 3];
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
      ctx.stroke();
    }
  }

  const blades = kind === 'rough' ? 26 : kind === 'fairway' ? 20 : kind === 'green' ? 12 : 0;
  const len = (kind === 'rough' ? 9 : kind === 'fairway' ? 5 : 3) * (size / 512) + 1;
  for (let i = 0; i < size * blades; i++) {
    const x = rand() * size;
    const y = rand() * size;
    ctx.strokeStyle = rand() > 0.55 ? 'rgba(225,245,150,0.14)' : 'rgba(8,30,6,0.17)';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (rand() - 0.5) * len, y - len * (0.4 + rand()));
    ctx.stroke();
  }

  const img = ctx.getImageData(0, 0, size, size);
  const broad = makeNoise(size, 8, rand);
  const fine = makeNoise(size, size / 4, rand);
  const height = new Float32Array(size * size);
  const amp = kind === 'water' ? 0 : kind === 'sand' ? 0.1 : 0.16;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      const rake = kind === 'sand' ? Math.sin((y / size) * Math.PI * 48 + broad[i] * 5) * 0.025 : 0;
      const m = 1 + (broad[i] - 0.5) * amp + (fine[i] - 0.5) * amp + rake;
      const p = i * 4;
      img.data[p] *= m;
      img.data[p + 1] *= m;
      img.data[p + 2] *= m;
      const wave =
        Math.sin(((x * 3 + y * 5) / size) * Math.PI * 2 + broad[i] * 6) * 0.5 +
        Math.sin(((x * 11 - y * 7) / size) * Math.PI * 2) * 0.2;
      height[i] =
        kind === 'water' ? wave : kind === 'stone' ? img.data[p] / 255 : fine[i] * 0.7 + broad[i] * 0.3 + rake * 8;
    }
  }
  ctx.putImageData(img, 0, 0);

  const result = { map: canvasTexture(canvas, true, aniso) };
  if (!ultra) return result;

  const nCanvas = newCanvas(size);
  const rCanvas = newCanvas(size);
  const nImg = nCanvas.getContext('2d').createImageData(size, size);
  const rImg = rCanvas.getContext('2d').createImageData(size, size);
  const strength = kind === 'green' ? 0.7 : kind === 'water' ? 3.5 : kind === 'stone' ? 3 : 2;
  const at = (x, y) => height[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (at(x - 1, y) - at(x + 1, y)) * strength;
      const dy = (at(x, y + 1) - at(x, y - 1)) * strength;
      const l = Math.hypot(dx, dy, 1);
      const p = (y * size + x) * 4;
      nImg.data[p] = (dx / l) * 127 + 128;
      nImg.data[p + 1] = (dy / l) * 127 + 128;
      nImg.data[p + 2] = (1 / l) * 127 + 128;
      const rv = 205 + fine[y * size + x] * 50;
      rImg.data[p] = rImg.data[p + 1] = rImg.data[p + 2] = rv;
      nImg.data[p + 3] = rImg.data[p + 3] = 255;
    }
  }
  nCanvas.getContext('2d').putImageData(nImg, 0, 0);
  rCanvas.getContext('2d').putImageData(rImg, 0, 0);
  result.normal = canvasTexture(nCanvas, false, aniso);
  result.rough = canvasTexture(rCanvas, false, aniso);
  return result;
}

function skyTexture(T, size) {
  const W = size * 2;
  const H = size;
  const canvas = newCanvas(W, H);
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(W, H);
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const zenith = rgb(T.zenith);
  const mid = rgb(T.mid);
  const horizon = rgb(T.horizon);
  const ground = rgb(T.ground);
  const mix = (a, b, t) => a + (b - a) * t;
  const sun = new THREE.Vector3(...T.sunDir).normalize().toArray();

  const N = 256;
  const noise = makeNoise(N, 32, seededRandom(773 + T.clouds));
  const sample = (x, y) => {
    const fx = Math.floor(x);
    const fy = Math.floor(y);
    const tx = x - fx;
    const ty = y - fy;
    const x0 = fx & (N - 1);
    const x1 = (fx + 1) & (N - 1);
    const y0 = (fy & (N - 1)) * N;
    const y1 = ((fy + 1) & (N - 1)) * N;
    return mix(mix(noise[y0 + x0], noise[y0 + x1], tx), mix(noise[y1 + x0], noise[y1 + x1], tx), ty);
  };
  const fbm = (x, y, octaves) => {
    let v = 0;
    let a = 0.5;
    for (let o = 0; o < octaves; o++) {
      v += a * sample(x, y);
      x = x * 2.03 + 37.1;
      y = y * 2.03 + 11.7;
      a *= 0.5;
    }
    return v / (1 - a * 2);
  };
  const octaves = size >= 1024 ? 6 : 5;
  // Cloud amount per theme: higher cover value gives more cloud
  const cover = 0.57 - Math.min(T.clouds, 50) * 0.0024;

  for (let y = 0; y < H; y++) {
    const theta = ((y + 0.5) / H) * Math.PI;
    const dy = Math.cos(theta);
    const st = Math.sin(theta);
    for (let x = 0; x < W; x++) {
      const phi = ((x + 0.5) / W) * Math.PI * 2;
      const dx = -Math.cos(phi) * st;
      const dz = Math.sin(phi) * st;
      const up = clamp01(dy);
      const a = clamp01(up / 0.16);
      const b = Math.pow(clamp01((up - 0.16) / 0.74), 0.75);
      const below = clamp01((-dy - 0.02) / 0.16);
      const c = [0, 1, 2].map((k) =>
        dy >= 0 ? mix(mix(horizon[k], mid[k], smooth(a)), zenith[k], b) : mix(horizon[k], ground[k], below));
      const facing = Math.max(0, dx * sun[0] + dy * sun[1] + dz * sun[2]);

      if (dy > 0.005) {
        // Project onto a flat cloud layer so clouds shrink toward the horizon
        const k = 1 / (dy + 0.11);
        const px = dx * k * 4.2;
        const pz = dz * k * 4.2;
        const warp = fbm(px * 0.7 + 90, pz * 0.7 + 40, 3) * 2.4;
        const d = fbm(px + warp, pz + warp, octaves);
        const density = smooth(clamp01((d - cover) / 0.2)) * clamp01(dy / 0.09);
        if (density > 0) {
          const toward = fbm(px + warp + sun[0] * 0.55, pz + warp + sun[2] * 0.55, octaves);
          const lit = clamp01(0.62 + (d - toward) * 3.2 - clamp01((d - cover - 0.16) * 2.2) * 0.35);
          const edge = Math.pow(facing, 12) * (1 - density) * 60;
          const shadow = [mix(horizon[0], 118, 0.65), mix(horizon[1], 132, 0.65), mix(horizon[2], 158, 0.65)];
          const light = [255, 250, 242];
          for (let i = 0; i < 3; i++) c[i] = mix(c[i], mix(shadow[i], light[i], lit) + edge, density * 0.96);
        }
        // High thin cirrus
        const wisp = smooth(clamp01((fbm(px * 0.35 + 7, pz * 1.7 + 3, 4) - 0.55) / 0.3)) * clamp01(dy / 0.2) * 0.35;
        for (let i = 0; i < 3; i++) c[i] = mix(c[i], 250, wisp);
      }

      const glow = Math.pow(facing, 8) * 0.22 + Math.pow(facing, 120) * 0.5 + (facing > 0.9996 ? 1 : 0);
      const dither = ((x * 13 + y * 7) % 5) / 5 - 0.4;
      const p = (y * W + x) * 4;
      img.data[p] = c[0] + glow * 255 + dither;
      img.data[p + 1] = c[1] + glow * 225 + dither;
      img.data[p + 2] = c[2] + glow * 180 + dither;
      img.data[p + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  return tex;
}

// Atlas: leaves (top left), pine needles (top right), blossoms (bottom left), solid white (bottom right)
function foliageTexture(size, aniso) {
  const canvas = newCanvas(size);
  const ctx = canvas.getContext('2d');
  const h = size / 2;
  const rand = seededRandom(3301);
  const gray = (lo, hi) => {
    const v = Math.floor(lo + rand() * (hi - lo));
    return `rgb(${v},${v},${v})`;
  };
  const spot = (cx, cy, radius) => {
    const a = rand() * Math.PI * 2;
    const r = Math.sqrt(rand()) * radius;
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
  };
  const leaf = (x, y, rx, ry) => {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  };
  for (let i = 0; i < 230; i++) {
    const [x, y] = spot(h * 0.5, h * 0.5, h * 0.43);
    ctx.fillStyle = gray(160, 255);
    leaf(x, y, h * 0.048, h * 0.023);
  }
  ctx.lineWidth = Math.max(1, size / 300);
  for (let i = 0; i < 90; i++) {
    const [x, y] = spot(h * 1.5, h * 0.5, h * 0.34);
    ctx.strokeStyle = gray(150, 255);
    for (let k = 0; k < 11; k++) {
      const a = rand() * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(a) * h * 0.11, y + Math.sin(a) * h * 0.07);
      ctx.stroke();
    }
  }
  for (let i = 0; i < 75; i++) {
    const [x, y] = spot(h * 0.5, h * 1.5, h * 0.4);
    ctx.fillStyle = gray(200, 256);
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2;
      leaf(x + Math.cos(a) * h * 0.025, y + Math.sin(a) * h * 0.025, h * 0.032, h * 0.022);
    }
  }
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(h, h, h, h);
  const tex = canvasTexture(canvas, true, aniso);
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

// ---------------------------------------------------------------- geometry

// Merge coloured parts into one geometry so each species is a single instanced draw call
function mergeParts(parts) {
  const pos = [];
  const nor = [];
  const col = [];
  const uvs = [];
  const c = new THREE.Color();
  for (const { geo, color, card, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1] } of parts) {
    let g = geo;
    if (!card) {
      g = geo.index ? geo.toNonIndexed() : geo.clone();
      g.applyMatrix4(new THREE.Matrix4().compose(
        new THREE.Vector3(...p),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)),
        new THREE.Vector3(...s)
      ));
    }
    c.set(color);
    const a = g.attributes.position.array;
    const n = g.attributes.normal.array;
    for (let i = 0; i < a.length; i += 3) {
      const v = i / 3;
      const shade = card ? g.attributes.shade.array[v] : 1;
      pos.push(a[i], a[i + 1], a[i + 2]);
      nor.push(n[i], n[i + 1], n[i + 2]);
      col.push(c.r * shade, c.g * shade, c.b * shade);
      if (card) uvs.push(g.attributes.uv.array[v * 2], g.attributes.uv.array[v * 2 + 1]);
      else uvs.push(0.75, 0.25);
    }
    if (g !== geo) g.dispose();
    geo.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  return out;
}

// A cloud of leaf cards filling an ellipsoid. Normals point outward for soft, rounded shading.
function leafCards({ center, radius, count, size, tile = 'leaf', seed }) {
  const rand = seededRandom(seed);
  const [u0, v0] = { leaf: [0, 0.5], needle: [0.5, 0.5], flower: [0, 0] }[tile];
  const pos = [];
  const nor = [];
  const uv = [];
  const shade = [];
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const v = new THREE.Vector3();
  const quad = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]];
  const back = [0, 2, 1, 3, 5, 4]; // reversed winding, same normals
  for (let i = 0; i < count; i++) {
    const y = 1 - (2 * (i + 0.5)) / count;
    const a = i * 2.39996 + rand() * 0.5;
    const ring = Math.sqrt(1 - y * y);
    const dir = [Math.cos(a) * ring, y, Math.sin(a) * ring];
    const depth = 0.5 + Math.pow(rand(), 0.5) * 0.5;
    const flatNeedle = tile === 'needle';
    e.set((rand() - 0.5) * (flatNeedle ? 0.9 : 2.2) - (flatNeedle ? 1.15 : 0), rand() * Math.PI * 2, (rand() - 0.5) * 0.8, 'YXZ');
    q.setFromEuler(e);
    const s = size * (0.75 + rand() * 0.5) * 0.5;
    const light = (0.55 + 0.3 * depth + 0.22 * dir[1]) * (0.88 + rand() * 0.24);
    const corners = quad.map(([qx, qy]) => {
      v.set(qx * s, qy * s, 0).applyQuaternion(q);
      return [
        center[0] + dir[0] * radius[0] * depth + v.x,
        center[1] + dir[1] * radius[1] * depth + v.y,
        center[2] + dir[2] * radius[2] * depth + v.z
      ];
    });
    const nl = Math.hypot(dir[0], dir[1] + 0.45, dir[2]) || 1;
    for (const order of [[0, 1, 2, 3, 4, 5], back]) {
      for (const k of order) {
        pos.push(...corners[k]);
        nor.push(dir[0] / nl, (dir[1] + 0.45) / nl, dir[2] / nl);
        uv.push(u0 + (quad[k][0] + 1) * 0.25, v0 + (quad[k][1] + 1) * 0.25);
        shade.push(light);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('shade', new THREE.Float32BufferAttribute(shade, 1));
  return g;
}

function speciesGeometry(kind, ultra) {
  const seg = ultra ? 10 : 6;
  const cyl = (rt, rb, h) => new THREE.CylinderGeometry(rt, rb, h, seg);
  const parts = [];
  const add = (geo, color, p, s, r) => parts.push({ geo, color, p, s, r });
  // Fast tier uses fewer, larger cards
  const leaves = (center, radius, color, count, size, tile) => parts.push({
    card: true,
    color,
    geo: leafCards({
      center, radius, tile, seed: parts.length * 131 + kind.length,
      count: ultra ? count : Math.max(6, Math.round(count * 0.24)),
      size: ultra ? size : size * 1.7
    })
  });
  const limb = (from, to, rad, color) => {
    const a = new THREE.Vector3(...from);
    const d = new THREE.Vector3(...to).sub(a);
    const len = d.length();
    const e = new THREE.Euler().setFromQuaternion(
      new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
    add(cyl(rad * 0.45, rad, len), color,
      [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2], undefined, [e.x, e.y, e.z]);
  };

  if (kind === 'longleaf') {
    add(cyl(0.16, 0.4, 17), '#7a5238', [0, 8.5, 0]);
    [[0, 18, 0, 2.3], [1.5, 15.8, 0.4, 1.9], [-1.6, 14.6, -0.3, 1.8], [0.3, 13, 1.4, 1.5], [-0.2, 16.5, -1.5, 1.7]]
      .forEach(([x, y, z, r], i) => {
        limb([0, y - 1.6, 0], [x, y - 0.2, z], 0.13, '#664430');
        leaves([x, y, z], [r, r * 0.65, r], i % 2 ? '#5f8440' : '#4c7236', 48, 1.25, 'needle');
      });
  } else if (kind === 'pine') {
    // Tall southern pine: bare lower trunk, layered irregular boughs
    add(cyl(0.1, 0.42, 14), '#6e4a33', [0, 7, 0]);
    const n = ultra ? 9 : 5;
    for (let i = 0; i < n; i++) {
      const f = i / (n - 1);
      const r = 3.1 - f * 2.3;
      const a = i * 2.4;
      leaves([Math.cos(a) * r * 0.22, 6.4 + f * 8, Math.sin(a) * r * 0.22], [r, 0.85, r],
        i % 2 ? '#5d8c4a' : '#4a7a40', Math.round(75 - f * 35), 1.5, 'needle');
    }
  } else if (kind === 'oak') {
    add(cyl(0.28, 0.6, 4.4), '#665040', [0, 2.2, 0]);
    const blobs = [[0, 6.6, 0, 2.7], [2.4, 5.4, 0.6, 2], [-2.3, 5.6, -0.4, 2.1], [0.4, 5.2, 2.2, 1.8],
      [-0.3, 5.5, -2.3, 1.8], [0.7, 8.2, -0.3, 1.8]];
    blobs.forEach(([x, y, z, r], i) => {
      limb([0, 3.4, 0], [x * 0.85, y - 0.4, z * 0.85], 0.24, '#5c4838');
      leaves([x, y, z], [r, r * 0.78, r], ['#6a9c42', '#7cac4a', '#5a8a3a'][i % 3], 85, 1.15, 'leaf');
    });
  } else if (kind === 'blossom') {
    add(cyl(0.12, 0.28, 2.6), '#6a5242', [0, 1.3, 0]);
    [[0, 3.5, 0, 1.7], [1.2, 2.9, 0.3, 1.2], [-1.1, 3, -0.4, 1.3], [0.1, 4.4, -0.2, 1]].forEach(([x, y, z, r], i) => {
      limb([0, 2, 0], [x * 0.8, y - 0.2, z * 0.8], 0.12, '#5b4433');
      leaves([x, y, z], [r, r * 0.75, r], ['#fff4f6', '#f4bfd2', '#fffaf4'][i % 3], 65, 0.75, 'flower');
    });
  } else if (kind === 'cypress') {
    add(cyl(0.12, 0.3, 8), '#5a4436', [0, 4, 0]);
    for (let i = 0; i < 7; i++) {
      const r = 1.35 * Math.sin(((i + 1) / 8.6) * Math.PI) + 0.25;
      leaves([0, 1.6 + i * 1.35, 0], [r, 1.15, r], i % 2 ? '#47763f' : '#3b6836', 55, 0.85, 'needle');
    }
  } else if (kind === 'juniper') {
    add(cyl(0.2, 0.35, 1.4), '#6a5040', [0, 0.7, 0]);
    leaves([0, 2.2, 0], [1.7, 1.4, 1.7], '#798f58', 110, 0.8, 'needle');
    leaves([1, 1.5, 0.4], [1.1, 0.9, 1.1], '#687e4a', 55, 0.7, 'needle');
  } else if (kind === 'palm') {
    add(cyl(0.2, 0.34, 8), '#8a6a48', [0, 4, 0]);
    const n = ultra ? 11 : 6;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      add(new THREE.ConeGeometry(0.55, 4.2, 4), i % 2 ? '#4d7a32' : '#3d6929',
        [Math.cos(a) * 1.8, 8, -Math.sin(a) * 1.8], [1, 1, 0.18], [0, a, -Math.PI / 2 - 0.3]);
    }
  } else if (kind === 'saguaro') {
    const green = '#4e7344';
    const tip = (x, y, rad) => add(new THREE.SphereGeometry(rad, seg, 5), green, [x, y, 0]);
    add(cyl(0.42, 0.48, 6), green, [0, 3, 0]);
    tip(0, 6, 0.42);
    for (const [side, y, h] of [[1, 2.6, 2.2], [-1, 3.5, 1.7]]) {
      add(cyl(0.26, 0.26, 1.3), green, [side * 0.75, y, 0], undefined, [0, 0, Math.PI / 2]);
      add(cyl(0.26, 0.26, h), green, [side * 1.35, y + h / 2, 0]);
      tip(side * 1.35, y, 0.26);
      tip(side * 1.35, y + h, 0.26);
    }
  } else if (kind === 'azalea' || kind === 'gorse' || kind === 'bush' || kind === 'sage') {
    const leaf = { azalea: '#4f8040', gorse: '#74883a', bush: '#5c8c44', sage: '#aab592' }[kind];
    const blobs = [[0, 0.55, 0, 0.9], [0.7, 0.4, 0.2, 0.65], [-0.65, 0.45, -0.15, 0.7]];
    blobs.forEach(([x, y, z, r], i) => {
      leaves([x, y, z], [r, r * 0.7, r], leaf, 36, 0.5, 'leaf');
      if (kind === 'azalea' || kind === 'gorse') {
        const bloom = kind === 'gorse' ? ['#ffd426'] : ['#ff4f9c', '#ff8cbc', '#e0287a'];
        leaves([x, y + 0.08, z], [r * 1.08, r * 0.78, r * 1.08], bloom[i % bloom.length], kind === 'gorse' ? 22 : 44, 0.4, 'flower');
      }
    });
  } else {
    // grass tuft
    const n = ultra ? 9 : 4;
    for (let i = 0; i < n; i++) {
      const a = i * 2.4;
      add(new THREE.ConeGeometry(0.07, 0.9, 3), i % 2 ? '#c2ae68' : '#a89a54',
        [Math.cos(a) * 0.22, 0.38, Math.sin(a) * 0.22], undefined, [Math.sin(a) * 0.38, 0, -Math.cos(a) * 0.38]);
    }
  }
  return mergeParts(parts);
}

function pick(weights, r) {
  let acc = 0;
  for (const [k, w] of Object.entries(weights)) {
    acc += w;
    if (r <= acc) return k;
  }
  return Object.keys(weights)[0];
}

// ---------------------------------------------------------------- world

export function createWorld(canvas, initialQuality = 'fast') {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = false;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  canvas.style.display = 'block';
  canvas.style.width = '100vw';
  canvas.style.height = '100vh';
  const viewSize = () => ({
    width: Math.max(1, canvas.clientWidth || window.innerWidth || 1280),
    height: Math.max(1, canvas.clientHeight || window.innerHeight || 720)
  });

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(THEMES.magnolia.fog, THEMES.magnolia.fogDensity);
  const init = viewSize();
  const camera = new THREE.PerspectiveCamera(46, init.width / init.height, 0.15, 2400);
  camera.position.set(0, 2.2, 5.5);

  const hemiLight = new THREE.HemisphereLight(0xffffff, 0x444444, 1);
  const sunLight = new THREE.DirectionalLight(0xffffff, 2);
  const sunDir = new THREE.Vector3(0.5, 0.6, 0.4).normalize();
  sunLight.shadow.mapSize.set(2048, 2048);
  Object.assign(sunLight.shadow.camera, { near: 10, far: 700, left: -130, right: 130, top: 130, bottom: -130 });
  sunLight.shadow.bias = -0.0004;
  sunLight.shadow.normalBias = 0.05;
  scene.add(hemiLight, sunLight, sunLight.target);

  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(1500, 48, 24),
    new THREE.MeshBasicMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false })
  );
  skyDome.renderOrder = -10;
  skyDome.frustumCulled = false;
  scene.add(skyDome);

  const rangeGroup = new THREE.Group();
  const courseGroup = new THREE.Group();
  courseGroup.visible = false;
  scene.add(rangeGroup, courseGroup);

  const ball = new THREE.Mesh(
    new THREE.SphereGeometry(0.043, 24, 18),
    new THREE.MeshStandardMaterial({
      color: 0xffffff, roughness: 0.25, metalness: 0.05, emissive: 0x333333,
      polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -80
    })
  );
  ball.position.set(0, terrainAt(0, 0, null) + 0.043, 0);
  ball.castShadow = true;
  scene.add(ball);

  const ballShadowGeo = new THREE.CircleGeometry(0.14, 16);
  ballShadowGeo.rotateX(-Math.PI / 2);
  const ballShadowMat = new THREE.MeshBasicMaterial({
    color: 0x09160a, transparent: true, opacity: 0.36, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -64
  });
  const ballShadow = new THREE.Mesh(ballShadowGeo, ballShadowMat);
  scene.add(ballShadow);

  let currentQuality = initialQuality;
  let lastMode = 'range';
  let lastHoleData = null;
  let lastThemeOverride;
  let activeTheme = 'magnolia';
  let animatedItems = [];
  let groundY = (x, z) => terrainAt(x, z, null);
  let clock = 0;

  const textureCache = new Map();
  const materialCache = new Map();
  const skyCache = new Map();
  const isUltra = () => getTier(currentQuality) === 'ultra';

  function textures(kind, colors) {
    const ultra = isUltra();
    const key = `${kind}|${colors}|${ultra}`;
    if (!textureCache.has(key)) {
      const aniso = Math.min(renderer.capabilities.getMaxAnisotropy(), ultra ? 8 : 2);
      const made = surfaceTextures(kind, colors, ultra ? 512 : 256, ultra, aniso);
      if (kind === 'fairway' && activeTheme === 'parkland') {
        for (const t of Object.values(made)) t.rotation = Math.PI / 2 + 0.2;
      }
      textureCache.set(key, made);
    }
    return textureCache.get(key);
  }

  // Cached, shared material. layer > 0 pulls overlays toward the camera to stop z-fighting.
  function material(key, { tex, color = 0xffffff, layer = 0, rough = 0.9, metal = 0, vertex = false, side } = {}) {
    const ultra = isUltra();
    const full = `${activeTheme}|${ultra}|${key}`;
    if (materialCache.has(full)) return materialCache.get(full);
    const opts = { color, vertexColors: vertex };
    if (side !== undefined) opts.side = side;
    if (tex) opts.map = tex.map;
    if (layer) Object.assign(opts, { polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -layer * 4 });
    if (ultra) {
      Object.assign(opts, { roughness: rough, metalness: metal, envMapIntensity: key === 'water' ? 1.1 : 0.4 });
      if (tex?.normal) {
        opts.normalMap = tex.normal;
        opts.normalScale = new THREE.Vector2(0.6, 0.6);
        if (key !== 'water') opts.roughnessMap = tex.rough;
      }
    }
    const m = ultra ? new THREE.MeshStandardMaterial(opts) : new THREE.MeshLambertMaterial(opts);
    materialCache.set(full, m);
    return m;
  }

  function surfaceMat(kind, layer, keySuffix = '') {
    const T = THEMES[activeTheme];
    const colors = kind === 'sand' ? [T.sand] : T[kind];
    const rough = kind === 'green' ? 0.8 : 0.96;
    return material(kind + layer + keySuffix, {
      tex: textures(kind, colors), layer, rough, vertex: kind === 'rough' || kind === 'sand'
    });
  }

  const flat = (name, color, rough = 0.7, metal = 0) => material(name, { color, rough, metal });

  function addMesh(group, geo, mat, { x = 0, y = 0, z = 0, cast = false, receive = true } = {}) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = cast;
    m.receiveShadow = receive;
    group.add(m);
    return m;
  }

  const box = (group, w, h, d, mat, x, y, z, cast = true) =>
    addMesh(group, new THREE.BoxGeometry(w, h, d), mat, { x, y, z, cast });

  // ---- terrain-draped surfaces ----

  // fn(u, v) -> [x, z, yOffset, shade]; u and v run 0..1
  function draped(nu, nv, fn, tile, { relief = false } = {}) {
    const pos = [];
    const nor = [];
    const uv = [];
    const col = [];
    const idx = [];
    const e = 0.3;
    for (let i = 0; i <= nu; i++) {
      for (let j = 0; j <= nv; j++) {
        const [x, z, off = 0, shade = 1] = fn(i / nu, j / nv);
        pos.push(x, groundY(x, z) + off, z);
        const gx = (groundY(x + e, z) - groundY(x - e, z)) / (2 * e);
        const gz = (groundY(x, z + e) - groundY(x, z - e)) / (2 * e);
        const l = Math.hypot(gx, 1, gz);
        nor.push(-gx / l, 1 / l, -gz / l);
        uv.push(x / tile, -z / tile);
        col.push(shade, shade, shade);
      }
    }
    // Pick the winding that faces upward
    let area = 0;
    for (let i = 0; i < nu; i++) {
      for (let j = 0; j < nv; j++) {
        const a = i * (nv + 1) + j;
        const b = a + 1;
        const c = a + nv + 1;
        const d = c + 1;
        idx.push(a, b, c, c, b, d);
        area +=
          (pos[b * 3 + 2] - pos[a * 3 + 2]) * (pos[c * 3] - pos[a * 3]) -
          (pos[b * 3] - pos[a * 3]) * (pos[c * 3 + 2] - pos[a * 3 + 2]);
      }
    }
    if (area < 0) {
      for (let k = 0; k < idx.length; k += 3) [idx[k + 1], idx[k + 2]] = [idx[k + 2], idx[k + 1]];
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    if (relief) g.computeVertexNormals();
    return g;
  }

  // Elliptical disc or ring; inner/outer are fractions of (rx, rz) plus optional metres
  function ring(group, e, mat, { inner = 0, outer = 1, pad0 = 0, pad1 = 0, lift = 0.01, tile = 8, rings, shade, height, relief } = {}) {
    const ultra = isUltra();
    const around = ultra ? 72 : 36;
    const n = rings || Math.max(2, Math.ceil((Math.max(e.rx, e.rz) * (outer - inner) + pad1 - pad0) / (ultra ? 1.2 : 2.5)));
    const geo = draped(n, around, (u, v) => {
      const k = inner + (outer - inner) * u;
      const pad = pad0 + (pad1 - pad0) * u;
      const a = v * Math.PI * 2;
      const x = e.x + Math.cos(a) * (e.rx * k + pad);
      const z = e.z + Math.sin(a) * (e.rz * k + pad);
      return [x, z, lift + (height ? height(u, a, x, z) : 0), shade ? shade(u, a) : 1];
    }, tile, { relief });
    return addMesh(group, geo, mat);
  }

  // Rounded strip matching the "distance to segment" fairway test in surfaceAt
  function capsule(group, ax, az, bx, bz, r, mat, lift, tile) {
    const len = Math.max(0.01, Math.hypot(bx - ax, bz - az));
    const dx = (bx - ax) / len;
    const dz = (bz - az) / len;
    const step = isUltra() ? 2 : 4;
    const cap = 8;
    const stations = [];
    for (let i = cap; i > 0; i--) stations.push(-r * Math.sin((i / cap) * Math.PI / 2));
    const n = Math.ceil(len / step);
    for (let i = 0; i <= n; i++) stations.push((i / n) * len);
    for (let i = 1; i <= cap; i++) stations.push(len + r * Math.sin((i / cap) * Math.PI / 2));
    const rows = stations.length - 1;
    const geo = draped(rows, Math.ceil((2 * r) / step), (u, v) => {
      const s = stations[Math.round(u * rows)];
      const over = s < 0 ? -s : Math.max(0, s - len);
      const t = (v * 2 - 1) * Math.sqrt(Math.max(0, r * r - over * over));
      return [ax + dx * s - dz * t, az + dz * s + dx * t, lift];
    }, tile);
    addMesh(group, geo, mat);
  }

  function addGround(group, hole, bounds) {
    const ultra = isUltra();
    const cell = ultra ? 2.5 : 4.5;
    const axis = (lo, hi) => {
      const out = [];
      for (let v = -850; v < lo; v += 35) out.push(v);
      const n = Math.ceil((hi - lo) / cell);
      for (let i = 0; i <= n; i++) out.push(lo + ((hi - lo) * i) / n);
      for (let v = hi + 35; v < 850; v += 35) out.push(v);
      out.push(Math.max(850, hi + 35));
      return out;
    };
    const xs = axis(bounds.x0, bounds.x1);
    const zs = axis(bounds.z0, bounds.z1);
    const noise = (x, z) => Math.sin(x * 0.047 + Math.sin(z * 0.021) * 2) * Math.sin(z * 0.038 + x * 0.013);
    const geo = draped(xs.length - 1, zs.length - 1, (u, v) => {
      const x = xs[Math.round(u * (xs.length - 1))];
      const z = zs[Math.round(v * (zs.length - 1))];
      // Tuck the grid under the green and its apron so it never pokes through
      const hidden = hole && Math.hypot(x - hole.pin.x, z - hole.pin.z) < hole.green.r + GREEN_BLEND + 0.5;
      return [x, z, hidden ? -0.8 : 0, 0.93 + noise(x, z) * 0.09];
    }, 9);
    const T = THEMES[activeTheme];
    addMesh(group, geo, hole && T.straw
      ? material('straw', { tex: textures('straw', T.straw), vertex: true, rough: 1 })
      : surfaceMat('rough', 0));
  }

  function addWater(group, w) {
    const T = THEMES[activeTheme];
    const tex = textures('water', ['#d8e8ee']);
    const mat = material('water', { tex, color: T.water, layer: 8, rough: 0.08, metal: 0.35 });
    if (!isUltra()) mat.emissive.setHex(T.water).multiplyScalar(0.35);
    ring(group, w, mat, { lift: 0.016, tile: 11 });
    ring(group, w, flat('bank', activeTheme === 'desert' ? 0x8a5a3a : 0x39462a, 1), { inner: 1, pad1: 0.8, lift: 0.002, rings: 2 })
      .material.polygonOffset = false;
    animatedItems.push({ type: 'water', map: tex.map, normal: tex.normal });
  }

  function addBunker(group, b, tee, onGreen) {
    const sand = surfaceMat('sand', 7);
    ring(group, b, sand, {
      lift: 0.014, tile: 5,
      shade: (u, a) => 1 - Math.pow(u, 4) * (0.18 + 0.14 * Math.max(0, Math.sin(a) * -1))
    });
    // Raised grass lip, tallest on the side facing away from the tee
    const away = Math.atan2(b.z - tee.z, b.x - tee.x);
    const peak = activeTheme === 'links' ? 0.14 : 0.08;
    const lipMat = material('lip', { tex: textures('rough', THEMES[activeTheme].fairway), layer: 5, rough: 0.95, vertex: true });
    ring(group, b, lipMat, {
      inner: 1, pad1: 1.2, rings: 6, tile: 4, relief: true, lift: 0.006,
      height: (u, a, x, z) => {
        if (onGreen(x, z)) return -0.004;
        const face = 0.35 + 0.65 * Math.max(0, Math.cos(a - away));
        return Math.sin(Math.PI * Math.pow(u, 0.6)) * peak * face;
      },
      shade: (u) => (u < 0.1 ? 0.45 : 0.95)
    });
  }

  function addFlagAndCup(group, x, z) {
    const T = THEMES[activeTheme];
    const y = groundY(x, z);
    addMesh(group, new THREE.CylinderGeometry(0.055, 0.055, 0.02, 16),
      material('cup', { color: 0x101010, layer: 12 }), { x, y: y + 0.018, z });
    addMesh(group, new THREE.CylinderGeometry(0.014, 0.018, 2.35, 8), flat('pole', 0xf4ecd0, 0.3, 0.4),
      { x, y: y + 1.18, z, cast: true });
    const geo = new THREE.PlaneGeometry(0.66, 0.42, 10, 3);
    geo.translate(0.33, 0, 0);
    const flag = addMesh(group, geo, material('flag', { color: T.flag, side: THREE.DoubleSide, rough: 0.6 }),
      { x, y: y + 2.12, z, cast: true });
    animatedItems.push({ type: 'flag', mesh: flag, base: geo.attributes.position.array.slice(), phase: x + z });
  }

  function addPlaque(group, x, z, lines, width = 1.5) {
    const c = newCanvas(256, 160);
    const g = c.getContext('2d');
    g.fillStyle = '#143d2a';
    g.fillRect(0, 0, 256, 160);
    g.strokeStyle = '#e8d28a';
    g.lineWidth = 8;
    g.strokeRect(8, 8, 240, 144);
    g.fillStyle = '#fdf8e8';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    lines.forEach((t, i) => {
      g.font = `bold ${i === 0 ? 44 : 28}px Georgia, serif`;
      g.fillText(t, 128, lines.length === 1 ? 80 : 48 + i * 40, 224);
    });
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.MeshBasicMaterial({ map: tex });
    mat.userData.owned = true;
    const y = groundY(x, z);
    const h = width * 0.625;
    box(group, width + 0.12, h + 0.12, 0.1, flat('wood', 0x4a3222, 0.9), x, y + 0.45 + h / 2, z);
    addMesh(group, new THREE.PlaneGeometry(width, h), mat, { x, y: y + 0.45 + h / 2, z: z + 0.056 });
    for (const s of [-1, 1]) box(group, 0.09, 0.6, 0.09, flat('wood'), x + s * width * 0.35, y + 0.27, z);
  }

  function addBridge(group, w, offset) {
    const bx = w.x + offset * w.rx;
    const half = w.rz * Math.sqrt(1 - offset * offset) + 1.8;
    const y0 = Math.min(groundY(bx, w.z - half), groundY(bx, w.z + half));
    const y1 = Math.max(groundY(bx, w.z - half), groundY(bx, w.z + half));
    const rise = 1.35 + (y1 - y0);
    const tex = textures('stone', ['#8f887a']);
    const stone = material('stone', { tex, color: 0xe6dfcf, rough: 0.95 });
    stone.map.repeat.set(0.35, 0.35);
    const deck = (s) => 0.18 + rise * Math.pow(Math.cos((s / half) * Math.PI / 2), 0.8);
    const profile = (top, bottom) => {
      const shape = new THREE.Shape();
      const n = 32;
      for (let i = 0; i <= n; i++) {
        const s = -half + (2 * half * i) / n;
        if (i === 0) shape.moveTo(s, top(s));
        else shape.lineTo(s, top(s));
      }
      for (let i = n; i >= 0; i--) {
        const s = -half + (2 * half * i) / n;
        shape.lineTo(s, bottom(s));
      }
      return shape;
    };
    const arch = (s) => {
      const k = Math.abs(s) / (half * 0.68);
      return k < 1 ? (rise - 0.25) * Math.sqrt(1 - k * k) : -0.25;
    };
    const slab = (shape, depth, x) => {
      const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false });
      g.rotateY(-Math.PI / 2); // shape x -> world z
      addMesh(group, g, stone, { x: x + depth / 2, y: y0, z: w.z, cast: true });
    };
    slab(profile(deck, arch), 2.8, bx);
    for (const s of [-1, 1]) slab(profile((v) => deck(v) + 0.5, (v) => deck(v) - 0.02), 0.28, bx + s * 1.42);
  }

  function addClubhouse(group, x, z) {
    const w = 34;
    let lo = Infinity;
    let hi = -Infinity;
    for (let i = -1; i <= 1; i++) {
      for (let k = -1; k <= 1; k++) {
        const h = groundY(x + i * 22, z + k * 11);
        lo = Math.min(lo, h);
        hi = Math.max(hi, h);
      }
    }
    const g = new THREE.Group();
    g.position.set(x, hi, z);
    group.add(g);
    const white = flat('white', 0xf7f4ea, 0.75);
    const roof = flat('roof', 0x2f3a36, 0.85);
    const glass = flat('glass', 0x243642, 0.15, 0.5);
    const shutter = flat('shutter', 0x1f4a33, 0.7);
    const brick = flat('brick', 0x9a4b36, 0.95);

    const base = hi - lo + 0.8;
    box(g, w + 8, base, 17, flat('plinth', 0xb9b0a0, 0.95), 0, 0.5 - base / 2, 1);
    box(g, w, 8.4, 10, white, 0, 4.7, -1);
    for (const s of [-1, 1]) {
      box(g, 9, 5.4, 8, white, s * (w / 2 + 3.5), 3.2, -1);
      box(g, 9.8, 0.5, 8.8, roof, s * (w / 2 + 3.5), 6.1, -1);
    }
    // Wraparound verandas and columns
    box(g, w + 1.4, 0.35, 5.2, white, 0, 4.6, 6);
    box(g, w + 1.8, 0.55, 5.8, white, 0, 9.1, 5.8);
    const columns = isUltra() ? 12 : 8;
    const colGeo = () => new THREE.CylinderGeometry(0.28, 0.34, 8.4, isUltra() ? 18 : 8);
    for (let i = 0; i < columns; i++) {
      const cx = -w / 2 + (w * i) / (columns - 1);
      addMesh(g, colGeo(), white, { x: cx, y: 4.7, z: 8.1, cast: true });
      box(g, 0.9, 0.3, 0.9, white, cx, 0.65, 8.1);
      box(g, 0.85, 0.28, 0.85, white, cx, 8.75, 8.1);
    }
    // Railing
    box(g, w + 1.2, 0.12, 0.12, white, 0, 5.75, 8.5);
    for (let rx = -w / 2; rx <= w / 2; rx += isUltra() ? 0.7 : 2) box(g, 0.09, 0.95, 0.09, white, rx, 5.25, 8.5, false);
    // Windows with shutters
    for (let i = -6; i <= 6; i++) {
      for (const wy of [2.4, 6.8]) {
        box(g, 1.2, 2.3, 0.12, glass, i * 2.5, wy, 4.05, false);
        if (isUltra()) for (const s of [-1, 1]) box(g, 0.32, 2.35, 0.16, shutter, i * 2.5 + s * 0.8, wy, 4.05, false);
      }
    }
    // Hipped roof, cupola and chimneys
    const hip = (rw, rh, rd, y, zz) => {
      const geo = new THREE.CylinderGeometry(0.35, 0.707, 1, 4, 1);
      geo.rotateY(Math.PI / 4);
      geo.scale(rw, rh, rd);
      addMesh(g, geo.toNonIndexed(), roof, { y, z: zz, cast: true }).geometry.computeVertexNormals();
      geo.dispose();
    };
    hip(w + 2.4, 3.6, 12.4, 11.1, -1);
    box(g, 4.2, 2.6, 4.2, white, 0, 13.8, -1);
    for (const s of [-1, 1]) box(g, 1.1, 1.6, 0.1, glass, s * 0.9, 13.9, 1.12, false);
    hip(5.2, 1.8, 5.2, 16, -1);
    addMesh(g, new THREE.ConeGeometry(0.18, 1.8, 8), flat('gold', 0xd4af37, 0.3, 0.7), { y: 17.7, z: -1 });
    for (const s of [-1, 1]) box(g, 1.3, 4, 1.3, brick, s * 12, 12, -2.5);
    // Front steps
    for (let i = 0; i < 3; i++) box(g, 9, 0.18, 0.6, white, 0, 0.45 - i * 0.18, 9.8 + i * 0.6);
  }

  // instances: [{ kind, x, z, s, rot }]
  function addInstanced(group, instances, { cast = true, contact = true } = {}) {
    const ultra = isUltra();
    const byKind = {};
    for (const it of instances) (byKind[it.kind] ||= []).push(it);
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    const rand = seededRandom(512);
    const size = ultra ? 1024 : 256;
    const key = `foliage|${size}`;
    if (!textureCache.has(key)) textureCache.set(key, { map: foliageTexture(size, ultra ? 8 : 2) });
    const mat = material('foliage', { tex: textureCache.get(key), vertex: true, rough: 0.92 });
    mat.alphaTest = 0.4;
    for (const [kind, list] of Object.entries(byKind)) {
      const mesh = new THREE.InstancedMesh(speciesGeometry(kind, ultra), mat, list.length);
      mesh.castShadow = cast;
      mesh.receiveShadow = ultra;
      mesh.frustumCulled = false;
      list.forEach((t, i) => {
        dummy.position.set(t.x, groundY(t.x, t.z) - 0.08, t.z);
        dummy.rotation.set(0, t.rot, 0);
        dummy.scale.set(t.s, t.s * (0.88 + rand() * 0.26), t.s);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
        const v = 0.85 + rand() * 0.28;
        mesh.setColorAt(i, color.setRGB(v, v * (0.96 + rand() * 0.08), v * 0.96));
      });
      group.add(mesh);
    }
    // Soft contact shadows stand in for shadow maps on the fast tier
    if (!ultra && contact) {
      const geo = new THREE.CircleGeometry(2.8, 10);
      geo.rotateX(-Math.PI / 2);
      const aoMat = new THREE.MeshBasicMaterial({
        color: 0x0b1a0a, transparent: true, opacity: 0.28, depthWrite: false,
        polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4
      });
      aoMat.userData.owned = true;
      const ao = new THREE.InstancedMesh(geo, aoMat, instances.length);
      ao.frustumCulled = false;
      instances.forEach((t, i) => {
        dummy.position.set(t.x, groundY(t.x, t.z) + 0.02, t.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(t.s);
        dummy.updateMatrix();
        ao.setMatrixAt(i, dummy.matrix);
      });
      group.add(ao);
    }
  }

  // path: [[x,z], ...] centreline, clear(x,z,pad) rejects play areas
  function addVegetation(group, path, innerEdge, clear, seed) {
    const T = THEMES[activeTheme];
    const ultra = isUltra();
    const rand = seededRandom(seed);
    const along = () => {
      const i = Math.floor(rand() * (path.length - 1));
      const t = rand();
      return [
        path[i][0] + (path[i + 1][0] - path[i][0]) * t,
        path[i][1] + (path[i + 1][1] - path[i][1]) * t
      ];
    };
    const end = path[path.length - 1];
    const scatter = (count, weights, minOff, spread, pad, scale, backdrop) => {
      const out = [];
      for (let tries = 0; out.length < count && tries < count * 8; tries++) {
        let x;
        let z;
        if (rand() < backdrop) {
          x = end[0] + (rand() - 0.5) * 220;
          z = end[1] - 22 - rand() * 130;
        } else {
          const [cx, cz] = along();
          x = cx + (rand() > 0.5 ? 1 : -1) * (minOff + Math.pow(rand(), 1.4) * spread);
          z = cz + (rand() - 0.5) * 50;
        }
        if (!clear(x, z, pad)) continue;
        out.push({ kind: pick(weights, rand()), x, z, s: scale * (0.7 + rand() * 0.65), rot: rand() * Math.PI * 2 });
      }
      return out;
    };
    const density = T.treeDensity ?? 1;
    addInstanced(group, scatter(Math.round((ultra ? 520 : 80) * density), T.trees,
      innerEdge + 9, 120, 7, T.treeScale ?? 1, 0.22), { cast: ultra });
    const shrubCount = ultra ? (activeTheme === 'links' ? 1100 : 360) : activeTheme === 'links' ? 140 : 50;
    addInstanced(group, scatter(shrubCount, T.shrubs, innerEdge + 3.5, 45, 2, 1, 0.1), { cast: ultra, contact: false });
    if (activeTheme === 'parkland') {
      addInstanced(group, scatter(ultra ? 520 : 90, { longleaf: 1 }, innerEdge + 11, 34, 9, 0.95, 0.12), { cast: ultra });
    }
    if (activeTheme === 'magnolia') {
      const banks = scatter(ultra ? 520 : 70, { azalea: 0.88, blossom: 0.12 }, innerEdge + 4.5, 9, 2.5, 1, 0.15);
      for (const b of banks) b.s *= b.kind === 'azalea' ? 1.35 : 0.9;
      addInstanced(group, banks, { cast: ultra, contact: false });
    }
  }

  function addHorizon(group) {
    const T = THEMES[activeTheme];
    const fog = new THREE.Color(T.fog);
    const segs = isUltra() ? 220 : 80;
    for (let layer = 1; layer >= 0; layer--) {
      const radius = 960 + layer * 220;
      const base = new THREE.Color(T.ridges[layer]).lerp(fog, 0.22 + layer * 0.22);
      const pos = [];
      const col = [];
      const idx = [];
      for (let i = 0; i <= segs; i++) {
        const a = (i / segs) * Math.PI * 2;
        const n = Math.sin(a * 5 + layer) * 0.5 + Math.sin(a * 13 + layer * 3) * 0.3 + Math.sin(a * 31) * 0.2;
        let h = 38 + layer * 38 + n * 24;
        const sea = activeTheme === 'links' && Math.cos(a - Math.PI) > 0.25;
        if (activeTheme === 'links') h = sea ? 5 : 14 + layer * 16 + n * 9;
        if (activeTheme === 'desert') {
          const mesa = clamp01((Math.sin(a * 7 + layer * 2) + Math.sin(a * 3)) * 2.2);
          h = 18 + layer * 20 + mesa * (62 + layer * 28) + n * 5;
        }
        const c = sea ? new THREE.Color(0x4f7890).lerp(fog, 0.25) : base;
        const x = Math.cos(a) * radius;
        const z = Math.sin(a) * radius - 220;
        pos.push(x, -30, z, x, h, z);
        col.push(fog.r, fog.g, fog.b, c.r, c.g, c.b);
        if (i < segs) {
          const k = i * 2;
          idx.push(k, k + 1, k + 2, k + 2, k + 1, k + 3);
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      geo.setIndex(idx);
      const mat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide });
      mat.userData.owned = true;
      group.add(new THREE.Mesh(geo, mat));
    }
  }

  function applyAtmosphere(name) {
    activeTheme = themeKey(name);
    const T = THEMES[activeTheme];
    const ultra = isUltra();
    const key = `${activeTheme}|${ultra}`;
    if (!skyCache.has(key)) {
      const tex = skyTexture(T, ultra ? 1024 : 512);
      let env = null;
      if (ultra) {
        // Image-based lighting generated from our own sky
        const envScene = new THREE.Scene();
        const dome = new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16),
          new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide }));
        envScene.add(dome);
        const pmrem = new THREE.PMREMGenerator(renderer);
        env = pmrem.fromScene(envScene).texture;
        pmrem.dispose();
        dome.geometry.dispose();
        dome.material.dispose();
      }
      skyCache.set(key, { tex, env });
    }
    const sky = skyCache.get(key);
    skyDome.material.map = sky.tex;
    skyDome.material.needsUpdate = true;
    scene.environment = sky.env;
    scene.background = null;
    scene.fog.color.setHex(T.fog);
    scene.fog.density = T.fogDensity * (ultra ? 1 : 0.9);
    sunDir.set(...T.sunDir).normalize();
    sunLight.color.setHex(T.sun);
    sunLight.intensity = T.sunPower;
    hemiLight.color.setHex(T.hemiSky);
    hemiLight.groundColor.setHex(T.hemiGround);
    hemiLight.intensity = ultra ? 0.5 : 1.05;
    renderer.toneMappingExposure = T.exposure;
  }

  function placeSun() {
    // Shadow frustum follows the ball; snapping reduces shimmer
    const x = Math.round(num(ball.position.x));
    const z = Math.round(num(ball.position.z) - 70);
    sunLight.target.position.set(x, 0, z);
    sunLight.position.set(x, 0, z).addScaledVector(sunDir, 320);
  }

  function clearGroup(grp) {
    for (let i = grp.children.length - 1; i >= 0; i--) {
      const child = grp.children[i];
      child.traverse((n) => {
        n.geometry?.dispose();
        if (n.isInstancedMesh) n.dispose();
        if (n.material?.userData.owned) {
          n.material.map?.dispose();
          n.material.dispose();
        }
      });
      grp.remove(child);
    }
  }

  function clearAllWorldGroups() {
    clearGroup(rangeGroup);
    clearGroup(courseGroup);
    animatedItems = [];
  }

  function setCourseMode(isCourse) {
    const active = Boolean(isCourse);
    lastMode = active ? 'course' : 'range';
    rangeGroup.visible = !active;
    courseGroup.visible = active;
    if (!active) {
      buildRangeGeometry();
    } else {
      clearGroup(rangeGroup);
      if (!courseGroup.children.length) animatedItems = [];
    }
  }

  function buildRangeGeometry() {
    lastMode = 'range';
    lastHoleData = null;
    clearAllWorldGroups();
    rangeGroup.visible = true;
    courseGroup.visible = false;
    applyAtmosphere('magnolia');
    groundY = (x, z) => terrainAt(x, z, null);
    scene.userData.groundY = groundY;
    const g = rangeGroup;
    const ultra = isUltra();
    const farZ = -FAIRWAY.maxDist;

    addGround(g, null, { x0: -150, x1: 150, z0: farZ - 120, z1: 80 });

    const fwGeo = draped(Math.ceil((FAIRWAY.halfWidth * 2) / 3), Math.ceil((5 - farZ) / 3),
      (u, v) => [(u * 2 - 1) * FAIRWAY.halfWidth, 5 + (farZ - 5) * v, 0.006], 12);
    addMesh(g, fwGeo, surfaceMat('fairway', 2));

    ring(g, { x: 0, z: 0, rx: 3.5 * YD, rz: 3.5 * YD }, surfaceMat('green', 3), { lift: 0.008, tile: 4 });

    const pathGeo = draped(2, Math.ceil((5 - farZ) / 3),
      (u, v) => [PATH.x + (u * 2 - 1) * PATH.halfWidth, 5 + (farZ - 5) * v, 0.01], 6);
    addMesh(g, pathGeo, material('path', { color: 0xaaa397, layer: 4 }));

    for (const t of TARGETS) {
      const e = { x: t.x, z: t.z, rx: t.r, rz: t.r };
      ring(g, e, surfaceMat('green', 5), { lift: 0.012, tile: 6 });
      ring(g, e, material('edge', { color: 0xf4f4ee, layer: 6 }), { inner: 1, pad0: -0.35, rings: 1, lift: 0.0125 });
      addFlagAndCup(g, t.x, t.z);
      const side = t.x < 0 ? -1 : 1;
      addPlaque(g, side * (FAIRWAY.halfWidth + 2), t.z, [t.name.toUpperCase()], 3.2);
    }
    for (const b of BUNKERS) {
      addBunker(g, b, { x: 0, z: 0 }, (x, z) => TARGETS.some((t) => Math.hypot(x - t.x, z - t.z) < t.r));
    }
    for (const w of WATER) addWater(g, w);

    for (const s of [-1, 1]) {
      addMesh(g, new THREE.SphereGeometry(0.16, 14, 10), flat('teeMarker', THEMES.magnolia.markers, 0.35),
        { x: s * 2.4, y: groundY(s * 2.4, -0.4) + 0.14, z: -0.4, cast: true });
    }

    const clear = (x, z, pad) =>
      !(Math.abs(x) < Math.max(FAIRWAY.halfWidth, PATH.x + PATH.halfWidth) + pad && z < 45 && z > farZ - 15) &&
      Math.hypot(x, z) > 25 &&
      ![...WATER, ...BUNKERS].some((e) => inEllipse(x, z, e, pad));
    addVegetation(g, [[0, 20], [0, farZ]], PATH.x, clear, 1934);
    addHorizon(g);
    placeSun();
  }

  function buildHoleGeometry(hole, themeOverride) {
    if (!hole || !hole.pin || !hole.green) return;
    lastMode = 'course';
    lastHoleData = hole;
    lastThemeOverride = themeOverride;
    clearAllWorldGroups();
    rangeGroup.visible = false;
    courseGroup.visible = true;
    applyAtmosphere(themeOverride || hole.theme || 'magnolia');

    const g = courseGroup;
    const ultra = isUltra();
    const magnolia = activeTheme === 'magnolia';
    const pin = hole.pin;
    const greenR = num(hole.green.r, 14);
    const tee = hole.tee || { x: 0, z: 0 };
    const number = num(hole.hole ?? hole.number, 1);
    const fw = num(hole.fairwayHalfWidth, 20 * YD);
    const bunkers = hole.bunkers || [];
    const waters = hole.water || [];

    groundY = (x, z) => {
      const dx = x - pin.x;
      const dz = z - pin.z;
      const d = Math.hypot(dx, dz);
      const h = terrainAt(x, z, hole);
      if (d <= greenR || d >= greenR + GREEN_BLEND) return h;
      const k = (greenR - 0.001) / d;
      const edge = terrainAt(pin.x + dx * k, pin.z + dz * k, hole);
      return edge + (h - edge) * smooth((d - greenR) / GREEN_BLEND);
    };
    scene.userData.groundY = groundY;

    // Same centreline as surfaceAt() in course.js
    const mid = [pin.x * 0.45, pin.z * 0.52];
    const path = [[tee.x, tee.z], mid, [pin.x, pin.z]];

    addGround(g, hole, {
      x0: Math.min(tee.x, pin.x, mid[0]) - 120,
      x1: Math.max(tee.x, pin.x, mid[0]) + 120,
      z0: pin.z - 130,
      z1: tee.z + 80
    });

    // Apron covering the tucked-under grid around the green
    const disc = { x: pin.x, z: pin.z, rx: greenR, rz: greenR };
    const cell = ultra ? 2.5 : 4.5;
    const apronOuter = GREEN_BLEND + cell * 1.5 + 0.6;
    ring(g, disc, surfaceMat('rough', 0), { inner: 1, pad1: apronOuter, lift: 0, tile: 9, rings: Math.ceil(apronOuter / 0.6), shade: () => 0.95 });

    for (let i = 0; i < path.length - 1; i++) {
      const [ax, az] = path[i];
      const [bx, bz] = path[i + 1];
      if (THEMES[activeTheme].straw) capsule(g, ax, az, bx, bz, fw + 9, surfaceMat('rough', 0.5, 'band'), 0.002, 9);
      capsule(g, ax, az, bx, bz, fw + 2.4, material('firstCut', {
        tex: textures('rough', THEMES[activeTheme].fairway), color: 0xd4dccb, layer: 1, vertex: false
      }), 0.003, 8);
      capsule(g, ax, az, bx, bz, fw, surfaceMat('fairway', 2), 0.007, 12);
    }

    ring(g, disc, material('collar', { tex: textures('fairway', THEMES[activeTheme].fairway), color: 0xcfe0c4, layer: 4 }),
      { inner: 1, pad1: 2.2, rings: 6, lift: 0.01, tile: 3 });
    ring(g, disc, surfaceMat('green', 10), { lift: 0.018, tile: 6, rings: ultra ? 20 : 12 });

    const onGreen = (x, z) => Math.hypot(x - pin.x, z - pin.z) < greenR + 0.2;
    for (const b of bunkers) addBunker(g, b, tee, onGreen);
    for (const w of waters) addWater(g, w);

    // Tee box, markers, yardage plaque
    const teeR = 4 * YD;
    ring(g, { x: tee.x, z: tee.z, rx: teeR, rz: teeR }, surfaceMat('green', 9, 'tee'), { lift: 0.012, tile: 4 });
    const markerMat = flat('teeMarker', THEMES[activeTheme].markers, 0.35);
    for (const s of [-1, 1]) {
      const mx = tee.x + s * 2.4;
      const my = groundY(mx, tee.z - 0.6);
      if (activeTheme === 'parkland') {
        box(g, 0.34, 0.34, 0.34, flat('wood', 0x4a3222, 0.9), mx, my + 0.17, tee.z - 0.6);
        const c = newCanvas(64);
        const cx = c.getContext('2d');
        cx.fillStyle = '#3a2618';
        cx.fillRect(0, 0, 64, 64);
        cx.fillStyle = '#e8cf8a';
        cx.font = 'bold 38px Georgia, serif';
        cx.textAlign = 'center';
        cx.textBaseline = 'middle';
        cx.fillText(String(number), 32, 34);
        const tex = new THREE.CanvasTexture(c);
        tex.colorSpace = THREE.SRGBColorSpace;
        const mat = new THREE.MeshBasicMaterial({ map: tex });
        mat.userData.owned = true;
        addMesh(g, new THREE.PlaneGeometry(0.3, 0.3), mat, { x: mx, y: my + 0.17, z: tee.z - 0.6 + 0.172 });
      } else {
        addMesh(g, new THREE.SphereGeometry(0.16, 14, 10), markerMat, { x: mx, y: my + 0.14, z: tee.z - 0.6, cast: true });
      }
    }
    const title = hole.name && hole.name !== `Hole ${number}` ? hole.name.replace(/\s*\(.*\)/, '') : '';
    const lines = [`HOLE ${number}`, `PAR ${hole.par}  •  ${hole.yards} YDS`];
    if (title) lines.push(title);
    addPlaque(g, tee.x - 5.2, tee.z - 3.5, lines);

    for (const [yds, color] of [[100, 0xd93829], [150, 0xffffff], [200, 0x2b6cb0]]) {
      const z = pin.z + yds * YD;
      if (z > -25) continue;
      const [a, b] = z > mid[1] ? [path[0], mid] : [mid, path[2]];
      const cx = a[0] + (b[0] - a[0]) * clamp01((z - a[1]) / (b[1] - a[1] || 1));
      for (const s of [-1, 1]) {
        const x = cx + s * (fw + 1.2);
        addMesh(g, new THREE.CylinderGeometry(0.06, 0.06, 0.8, 8), flat(`stake${yds}`, color, 0.45),
          { x, y: groundY(x, z) + 0.4, z, cast: true });
      }
    }

    addFlagAndCup(g, pin.x, pin.z);

    if (magnolia && (number === 12 || number === 13) && hole.amenCorner && waters.length) {
      addBridge(g, waters[0], number === 12 ? -0.5 : -0.55);
    }

    const clubhouse = magnolia && number === 18 ? { x: pin.x, z: pin.z - greenR - 48 } : null;
    if (clubhouse) addClubhouse(g, clubhouse.x, clubhouse.z);

    // Hand-placed azalea beds from the hole data
    const rand = seededRandom(1986 + number);
    const beds = [];
    for (const bed of hole.azaleas || []) {
      const count = Math.round(num(bed.count, 6) * (ultra ? 2.4 : 0.8));
      for (let i = 0; i < count; i++) {
        const x = bed.x + (rand() - 0.5) * 13;
        const z = bed.z + (rand() - 0.5) * 6;
        if (onGreen(x, z) || [...waters, ...bunkers].some((e) => inEllipse(x, z, e, 1.5))) continue;
        beds.push({ kind: magnolia ? 'azalea' : 'bush', x, z, s: 0.8 + rand() * 0.8, rot: rand() * Math.PI * 2 });
      }
    }
    if (beds.length) addInstanced(g, beds, { cast: ultra, contact: false });

    const clear = (x, z, pad) => {
      const d = Math.min(
        segDist(x, z, tee.x, tee.z, mid[0], mid[1]),
        segDist(x, z, mid[0], mid[1], pin.x, pin.z)
      );
      if (d < fw + pad) return false;
      if (Math.hypot(x - pin.x, z - pin.z) < greenR + 6 + pad) return false;
      if (Math.hypot(x - tee.x, z - tee.z) < 14 + pad) return false;
      if (clubhouse && Math.abs(x - clubhouse.x) < 32 + pad && z > clubhouse.z - 14 - pad && z < pin.z) return false;
      return ![...waters, ...bunkers].some((e) => inEllipse(x, z, e, pad));
    };
    addVegetation(g, path, fw, clear, number * 131 + Math.round(num(hole.yards, 400)));
    addHorizon(g);
    placeSun();
  }

  function rebuildActiveMode() {
    if (lastMode === 'range') buildRangeGeometry();
    else if (lastHoleData) buildHoleGeometry(lastHoleData, lastThemeOverride);
  }

  function resize() {
    const { width, height } = viewSize();
    renderer.setPixelRatio(isUltra() ? Math.min(window.devicePixelRatio || 1, 2) : 1);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }

  function setQuality(q) {
    const changed = getTier(currentQuality) !== getTier(q);
    currentQuality = q;
    const ultra = isUltra();
    renderer.shadowMap.enabled = ultra;
    sunLight.castShadow = ultra;
    resize();
    if (changed) {
      materialCache.forEach((m) => (m.needsUpdate = true));
      rebuildActiveMode();
    }
  }

  function update(dt = 0.016, elapsed) {
    clock = Number.isFinite(elapsed) && elapsed > 0 ? elapsed : clock + num(dt, 0.016);
    const bx = num(ball.position.x);
    const bz = num(ball.position.z);
    const gy = groundY(bx, bz);
    // Never let the ball rest below the drawn surface
    if (ball.position.y < gy + 0.06) ball.position.y = gy + 0.06;
    // Keep the ball at least a few pixels wide when far from the camera (visual only)
    ball.scale.setScalar(Math.max(1, Math.min(8, camera.position.distanceTo(ball.position) * 0.05)));
    const air = Math.max(0, num(ball.position.y) - gy);
    const f = Math.max(0.25, 1 - air * 0.035);
    ballShadow.position.set(bx, gy + 0.022, bz);
    ballShadow.scale.setScalar(f);
    ballShadowMat.opacity = 0.36 * f;
    skyDome.position.copy(camera.position);
    placeSun();

    for (const item of animatedItems) {
      if (item.type === 'flag') {
        const p = item.mesh.geometry.attributes.position;
        for (let i = 0; i < p.count; i++) {
          const x = item.base[i * 3];
          p.setZ(i, Math.sin(x * 9 - clock * 6 + item.phase) * x * 0.14);
        }
        p.needsUpdate = true;
        item.mesh.geometry.computeVertexNormals();
      } else {
        item.map.offset.set(clock * 0.012, clock * 0.008);
        item.normal?.offset.set(clock * 0.02, -clock * 0.014);
      }
    }
  }

  window.addEventListener('resize', resize);
  setQuality(initialQuality);
  renderer.shadowMap.enabled = isUltra();
  sunLight.castShadow = isUltra();
  buildRangeGeometry();

  return {
    scene,
    camera,
    renderer,
    ball,
    setQuality,
    setCourseMode,
    loadHole: buildHoleGeometry,
    buildRange: buildRangeGeometry,
    buildRangeGeometry,
    buildHole: buildHoleGeometry,
    buildHoleGeometry,
    update,
    resize
  };
}

export function createRange(canvas, initialQuality = 'fast') {
  return createWorld(canvas, initialQuality);
}

export function createTracer(scene, color = 0x38bdf8) {
  const maxPoints = 600;
  const positions = new Float32Array(maxPoints * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setDrawRange(0, 0);

  const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.92 });
  const line = new THREE.Line(geo, mat);
  line.frustumCulled = false;
  scene?.add?.(line);

  let count = 0;
  return {
    line,
    add(x, y, z) {
      if (count >= maxPoints) return;
      positions[count * 3] = num(x, 0);
      positions[count * 3 + 1] = num(y, 0.04);
      positions[count * 3 + 2] = num(z, 0);
      count += 1;
      geo.attributes.position.needsUpdate = true;
      geo.setDrawRange(0, count);
    },
    dispose() {
      scene?.remove?.(line);
      geo.dispose();
      mat.dispose();
    }
  };
}

export function createDispersion(scene, color = 0xfbbf24) {
  const ringGeo = new THREE.RingGeometry(0.4, 0.65, 48);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({
    color, side: THREE.DoubleSide, transparent: true, opacity: 0.75, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -14, polygonOffsetUnits: -28
  });
  const mesh = new THREE.Mesh(ringGeo, ringMat);
  mesh.visible = false;
  mesh.frustumCulled = false;
  scene?.add?.(mesh);

  return {
    mesh,
    show(x, z, radius = 4) {
      const cx = num(x, 0);
      const cz = num(z, 0);
      const r = Math.max(0.5, num(radius, 4));
      const ground = scene?.userData?.groundY || ((px, pz) => terrainAt(px, pz, null));
      const base = ground(cx, cz);
      const p = ringGeo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        // Local Y is divided by r because the mesh is scaled uniformly
        p.setY(i, (ground(cx + p.getX(i) * r, cz + p.getZ(i) * r) - base) / r);
      }
      p.needsUpdate = true;
      mesh.position.set(cx, base + 0.035, cz);
      mesh.scale.setScalar(r);
      mesh.visible = true;
    },
    hide() {
      mesh.visible = false;
    },
    dispose() {
      scene?.remove?.(mesh);
      ringGeo.dispose();
      ringMat.dispose();
    }
  };
}
