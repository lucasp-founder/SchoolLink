/* The hero classroom: a toy diorama whose whole state is a function of the time of day.
   Sections: the day (data) > choreography (pure) > scene (three.js) > controls. */

/* ---------- The day ---------- */

const START = 480, END = 900;             // minutes after midnight, 8:00 to 3:00
const rad = (deg) => (deg * Math.PI) / 180;

const MOMENTS = [
  { at: 480, move: 0, title: 'Arrival', text: 'The aide greets students at the door and helps them unpack.' },
  { at: 540, move: 55, title: 'Reading with one child', text: 'The aide sits beside one student and follows along as they read aloud.' },
  { at: 630, move: 35, title: 'Small-group math', text: 'The aide works through counting problems with four students at the round table.' },
  { at: 720, move: 35, title: 'Story on the rug', text: 'The aide sits with the group and helps everyone listen while the teacher reads.' },
  { at: 795, move: 35, title: 'One-to-one help', text: 'The aide helps one student with a writing task while the teacher leads the class.' },
  { at: 885, move: 35, title: 'Pack up', text: 'The aide helps with backpacks while the class lines up at the door.' },
];

// Floor plan. x runs left to right, z runs from the back wall (-4) to the front (4).
const SEAT = 0.36, TABLE = 0.7;
const TABLE_A = { x: -1.9, z: 2.4, w: 2.2, d: 0.95 };
const TABLE_B = { x: 2.2, z: 2.5, w: 2.2, d: 0.95 };
const ROUND = { x: 1.75, z: -0.85, r: 0.92 };
const RUG = { x: -2.3, z: -1.42, r: 2 };
const around = (c, r, deg) => ({ x: c.x + r * Math.sin(rad(deg)), z: c.z + r * Math.cos(rad(deg)), f: deg - 180 });

const CHAIRS = {
  A1: { x: -1.38, z: 1.6, f: 0 },
  A2: { x: -3.42, z: 2.4, f: 90 },
  B1: { x: 2.72, z: 1.7, f: 0 },
  B3: { x: 0.68, z: 2.5, f: 90 },
  R1: around(ROUND, 1.32, 274),
  R2: around(ROUND, 1.32, 230),
  R3: around(ROUND, 1.32, 140),
  R4: around(ROUND, 1.32, 98),
};
// Places the yellow chair can stand.
const SPOTS = {
  A: { x: -2.42, z: 1.6, f: 0 },
  B: { x: 1.68, z: 1.7, f: 0 },
  R: around(ROUND, 1.32, 185),
};
const YELLOW = ['A', 'A', 'R', 'A', 'B', 'A'].map((k) => SPOTS[k]);
const STOOL = around(RUG, 1.66, 212);

const sit = (c, extra) => ({ x: c.x, z: c.z, f: c.f, y: SEAT, sit: 1, l: 0.95, r: 0.95, ...extra });
const stand = (x, z, f, extra) => ({ x, z, f, y: 0, sit: 0, l: 0.1, r: 0.1, ...extra });
const onRug = (deg, extra) => ({ ...around(RUG, 1.62, deg), y: 0.05, sit: 1, l: 0.55, r: 0.55, look: [STOOL.x, 1.5, STOOL.z], ...extra });

const bookA = [-1.55, TABLE, 2.25], pageB = [2.6, TABLE, 2.3], centreR = [ROUND.x, TABLE, ROUND.z];
const viewer = [6, 2, 9];

// One entry per moment. l and r are arm raises in radians, look is a point the head turns to,
// via lists stepping stones where the straight way would pass over someone's head.
const CAST = {
  aide: [
    stand(2.72, -2.72, 58, { r: 2.6, l: 0.3, look: [3.9, 1.3, -1.8] }),
    sit(SPOTS.A, { f: 20, l: 1.3, r: 0.8, look: [-1.0, 1.3, 2.6] }),
    sit(SPOTS.R, { via: [[-1.05, 0.75], [0.15, -2.95]], r: 1.3, l: 0.95, look: [ROUND.x + 0.3, 0.7, ROUND.z + 0.3] }),
    onRug(181, { l: 0.7, r: 0.7, look: [-1.6, 1.2, 0.6] }),
    sit(SPOTS.B, { f: 20, l: 1.3, r: 0.8, look: [3.1, 1.3, 2.7] }),
    stand(-1.0, 0.78, 72, { via: [[0.05, -0.15]], l: 1.15, r: 1.15, look: [-0.2, 0.9, 0.95] }),
  ],
  teacher: [
    stand(-0.3, -3.05, 25, { l: 1.0, r: 0.2, look: [1.8, 1.3, 0.8] }),
    stand(SPOTS.R.x, SPOTS.R.z - 0.1, 5, { l: 0.9, r: 1.1, look: centreR }),
    stand(-2.45, 1.4, 20, { via: [[0.1, -3.0], [-1.7, -1.1]], l: 1.0, r: 0.2, look: [-1.4, 0.9, 2.4] }),
    { ...STOOL, y: SEAT, sit: 1, l: 1.25, r: 1.25, look: [-2.0, 0.9, -0.6] },
    stand(0.05, -3.15, 20, { r: 1.9, l: 0.3, look: [-0.2, 1.0, 1.5] }),
    stand(4.45, -2.75, -48, { r: 0.4, l: 1.9, look: [2.2, 1.0, -2.6] }),
  ],
  kids: [
    [ // the child the aide reads with
      stand(3.95, -2.75, 0, { pack: 1, l: 2.6, look: [3.6, 1.6, 1] }),
      sit(CHAIRS.A1, { f: 4, look: [-1.4, TABLE, 2.6] }),
      sit(CHAIRS.R1, { l: 1.2, look: centreR }),
      onRug(88),
      sit(CHAIRS.A1, { look: [-1.3, TABLE, 2.5] }),
      stand(-0.2, 1.0, 66, { pack: 1, look: viewer }),
    ],
    [
      stand(4.32, -1.15, 0, { pack: 1, look: viewer }),
      sit(CHAIRS.B1, { look: [2.7, TABLE, 2.6] }),
      sit(CHAIRS.A1, { look: [-1.3, TABLE, 2.5] }),
      onRug(119),
      sit(CHAIRS.A2, { look: [-0.5, 1.6, -2.6], r: 2.75 }),
      stand(3.35, -2.95, 78, { pack: 1, look: [4.4, 1.7, -2.7] }),
    ],
    [
      stand(3.75, 0.55, -12, { pack: 1, l: 0.6, look: [1, 1.2, 2.2] }),
      sit(CHAIRS.B3, { look: [1.3, TABLE, 2.5] }),
      sit(CHAIRS.A2, { look: [-2.0, 1.7, 1.6] }),
      onRug(150),
      sit(CHAIRS.R4, { look: centreR }),
      stand(2.57, -3.05, 90, { pack: 1, look: viewer }),
    ],
    [
      stand(1.55, -3.2, 60, { pack: 1, look: [2.6, 1.7, -3.0] }),
      sit(CHAIRS.R1, { look: centreR }),
      sit(CHAIRS.B1, { look: [2.7, TABLE, 2.6] }),
      onRug(274),
      sit(CHAIRS.R2, { look: [2.2, 1.2, 1.4] }),
      stand(1.79, -3.0, 86, { pack: 1, look: [3.4, 1.2, -2.9] }),
    ],
    [ // the child who gets help with writing
      sit(CHAIRS.B1, { look: viewer }),
      sit(CHAIRS.R2, { r: 2.8, look: [1.6, 1.8, -2.2] }),
      sit(CHAIRS.R2, { look: centreR }),
      onRug(243),
      sit(CHAIRS.B1, { f: 4, l: 1.2, look: [2.7, TABLE, 2.7] }),
      stand(1.01, -3.05, 92, { pack: 1, r: 0.8, look: viewer }),
    ],
    [
      stand(-0.25, 0.7, 15, { pack: 1, look: [-0.4, 1.5, 3] }),
      sit(CHAIRS.R3, { look: centreR }),
      sit(CHAIRS.R3, { l: 1.3, look: centreR }),
      onRug(305, { r: 2.7 }),
      sit(CHAIRS.R3, { look: centreR }),
      stand(0.23, -2.98, 84, { pack: 1, look: [2, 1.2, -3] }),
    ],
    [
      sit(CHAIRS.R2, { look: [2.3, 1.3, 1] }),
      sit(CHAIRS.R4, { look: centreR }),
      sit(CHAIRS.R4, { r: 2.7, look: [1.6, 1.4, -2.2] }),
      onRug(336),
      stand(-0.95, -3.15, 62, { l: 1.7, look: [-0.4, 1.8, -3.1] }),
      stand(-0.55, -3.05, 88, { pack: 1, look: viewer }),
    ],
  ],
};

/* ---------- Choreography: time in, positions out ---------- */

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, k) => a + (b - a) * k;
const smooth = (k) => { k = clamp(k); return k * k * (3 - 2 * k); };
const popIn = (k) => { k = clamp(k) - 1; return 1 + 2.4 * k * k * k + 1.4 * k * k; };
const turn = (a, b, k) => a + (((((b - a) % 360) + 540) % 360) - 180) * k;

// Which moment we are leaving (i) and how far into the move to the next one (u, 0 to 1).
function phaseAt(t) {
  let i = 0;
  while (i < MOMENTS.length - 1 && t >= MOMENTS[i + 1].at) i++;
  const next = MOMENTS[i + 1];
  return { i, u: next ? clamp((t - (next.at - next.move)) / next.move) : 0 };
}
const currentMoment = ({ i, u }) => (u > 0.5 ? i + 1 : i);

const BOXES = [
  { ...TABLE_A }, { ...TABLE_B },
  { x: ROUND.x, z: ROUND.z, w: 1.84, d: 1.84 },
  { x: -4.68, z: -1.1, w: 0.6, d: 4.2 }, { x: -4.45, z: 2.95, w: 0.7, d: 0.7 },
  ...Object.values(CHAIRS).map((c) => ({ x: c.x, z: c.z, w: 0.55, d: 0.55 })),
  ...Object.values(SPOTS).map((c) => ({ x: c.x, z: c.z, w: 0.55, d: 0.55 })),
  { x: STOOL.x, z: STOOL.z, w: 0.5, d: 0.5 },
];

// A stepping stone is free when it is clear of furniture, walls and everyone standing still.
function isFree(x, z, people) {
  if (Math.abs(x) > 4.55 || z < -3.4 || z > 3.15) return false;
  if (BOXES.some((b) => Math.abs(x - b.x) < b.w / 2 + 0.3 && Math.abs(z - b.z) < b.d / 2 + 0.3)) return false;
  return !people.some((p) => Math.hypot(x - p.x, z - p.z) < 0.62);
}
function nudge(x, z, people) {
  for (let r = 0; r < 2.4; r += 0.12) {
    for (let k = 0; k < 16; k++) {
      const a = (k * Math.PI) / 8, nx = x + r * Math.sin(a), nz = z + r * Math.cos(a);
      if (isFree(nx, nz, people)) return { x: nx, z: nz };
    }
  }
  return { x, z };
}

const BIG = 1.16;     // toys read better a little larger than life
const HOP = 0.165;    // share of a move that one hop takes
const everyone = [CAST.aide, CAST.teacher, ...CAST.kids];
// Who sets off when, per move (teacher, then kids 0 to 6). The aide always lands last.
// These orders were searched for: they keep people from meeting in mid-air.
const ORDER = [
  [1, 2, 7, 0, 3, 6, 4, 5],
  [3, 2, 4, 1, 5, 0, 6, 7],
  [4, 6, 1, 7, 2, 0, 3, 5],
  [1, 5, 0, 2, 6, 7, 4, 3],
  [0, 2, 3, 6, 1, 7, 5, 4],
];

function planMove(track, i, who) {
  const a = track[i], b = track[i + 1];
  const dist = Math.hypot(b.x - a.x, b.z - a.z);
  const slot = who ? ORDER[i][who - 1] : 7;
  if (dist < 0.05) return { a, b, stops: null, start: 0.1 + slot * 0.07 };
  const others = everyone.filter((o) => o !== track).flatMap((o) => [o[i], o[i + 1]]);
  const n = b.via ? b.via.length + 1 : Math.max(1, Math.ceil(dist / 2.5));
  const stops = [a];
  if (b.via) stops.push(...b.via.map(([x, z]) => ({ x, z, y: 0 })));
  else for (let k = 1; k < n; k++) stops.push({ ...nudge(lerp(a.x, b.x, k / n), lerp(a.z, b.z, k / n), others), y: 0 });
  stops.push(b);
  const last = 0.95 - n * HOP;
  return { a, b, stops, start: who ? Math.min(0.02 + slot * 0.062, last) : last };
}
const PLANS = everyone.map((track, who) => MOMENTS.slice(1).map((_, i) => planMove(track, i, who)));

// Position, facing and pose of one person (0 aide, 1 teacher, 2 to 8 kids).
function personAt(who, { i, u }) {
  const track = everyone[who];
  if (u <= 0 || i >= MOMENTS.length - 1) return { ...track[i], squash: 1, air: 0, from: track[i], k: 0 };
  const { a, b, stops, start } = PLANS[who][i];
  const out = { squash: 1, air: 0, from: a, to: b };
  if (!stops) {
    const k = smooth((u - start) / 0.25);
    return { ...out, x: b.x, z: b.z, y: b.y, sit: b.sit, f: turn(a.f, b.f, k), l: lerp(a.l, b.l, k), r: lerp(a.r, b.r, k), k };
  }
  const n = stops.length - 1;
  const p = (u - start) / HOP;                     // progress in hops
  if (p <= 0) {
    out.squash = 1 - 0.14 * smooth(1 + p / 0.25);  // crouch before the jump
    return { ...out, ...a, squash: out.squash, k: 0 };
  }
  if (p >= n) {
    const w = (p - n) / 0.3;                       // settle after landing
    return { ...out, ...b, squash: 1 - 0.14 * Math.exp(-3.2 * w) * Math.cos(5 * w), k: 1 };
  }
  const h = Math.floor(p), q = p - h, s = stops[h], e = stops[h + 1];
  const d = Math.hypot(e.x - s.x, e.z - s.z);
  const lift = 4 * (1.0 + 0.24 * d) * q * (1 - q);
  const heading = (Math.atan2(e.x - s.x, e.z - s.z) * 180) / Math.PI;
  const before = h === 0 ? a.f : (Math.atan2(s.x - stops[h - 1].x, s.z - stops[h - 1].z) * 180) / Math.PI;
  const facing = h === n - 1
    ? turn(turn(before, heading, smooth(q / 0.35)), b.f, smooth((q - 0.4) / 0.55))
    : turn(before, heading, smooth(q / 0.5));
  const k = smooth(p / n);
  const arms = 1.1 * Math.sin(Math.PI * q);        // arms swing up in the air
  return {
    ...out,
    x: lerp(s.x, e.x, q), z: lerp(s.z, e.z, q), y: lerp(s.y, e.y, q) + lift, f: facing,
    sit: h === 0 && a.sit ? 1 - smooth(q / 0.4) : h === n - 1 && b.sit ? smooth((q - 0.55) / 0.4) : 0,
    l: lerp(a.l, b.l, k) + arms * 0.5, r: lerp(a.r, b.r, k) + arms * 0.5,
    squash: 1 + 0.1 * Math.sin(Math.PI * q) - 0.14 * (Math.exp(-q * 14) + Math.exp(-(1 - q) * 14)),
    air: Math.sin(Math.PI * q), k,
  };
}

// The yellow chair follows the aide: one big hop, landing just before they do.
function chairAt({ i, u }) {
  const a = YELLOW[i], b = YELLOW[i + 1];
  if (!b || a === b) return { ...a, y: 0, squash: 1 };
  const from = i === 3 ? 0.42 : Math.max(0.3, PLANS[0][i].start + 0.13);
  const q = clamp((u - from) / 0.27);
  return {
    x: lerp(a.x, b.x, q), z: lerp(a.z, b.z, q), y: 4 * 2.1 * q * (1 - q), f: turn(a.f, b.f, smooth(q)),
    squash: 1 + 0.08 * Math.sin(Math.PI * q),
  };
}

// 0 to 1 for things that belong to some moments only (books, packs, papers).
function presence(flags, { i, u }) {
  const a = flags[i] ? 1 : 0, b = flags[i + 1] ? 1 : 0;
  if (a && b) return 1;
  if (a) return 1 - smooth(u / 0.16);
  return b ? popIn((u - 0.72) / 0.2) * (u > 0.72 ? 1 : 0) : 0;
}

/* ---------- Scene ---------- */

const PAINT = {
  wood: '#e2b27a', woodLight: '#f0cfa0', woodDark: '#b9824c', white: '#fbfaf6', sky: '#dfe7f5', skyMid: '#a9bfe8',
  blue: '#17408b', blueMid: '#4a78cc', yellow: '#ffc21f', coral: '#ee7761', ink: '#1a2440', leaf: '#5d9a72',
};

const LOOKS = {
  aide: { adult: true, shirt: PAINT.yellow, legs: '#2b3a63', skin: '#a5673f', hair: '#2a1a14', style: 'curls', lanyard: true },
  teacher: { adult: true, shirt: '#2558b5', legs: '#e9e3d6', skin: '#f2c6a4', hair: '#7b3f24', style: 'bun', glasses: true, collar: PAINT.white },
  kids: [
    { shirt: PAINT.coral, legs: '#38558f', skin: '#8a5636', hair: '#1f1512', style: 'puffs', pack: PAINT.blueMid },
    { shirt: PAINT.white, legs: '#4a78cc', skin: '#f6d0b1', hair: '#c98b45', style: 'short', pack: PAINT.coral, stripe: PAINT.blueMid },
    { shirt: '#8fb0ea', legs: '#f3efe6', skin: '#d79b6c', hair: '#33201a', style: 'bob', pack: PAINT.white },
    { shirt: '#3f6fc6', legs: '#c79a68', skin: '#5e3a27', hair: '#17110f', style: 'short', pack: PAINT.skyMid, stripe: PAINT.white },
    { shirt: '#f7f3ea', legs: '#ee7761', skin: '#e8b48b', hair: '#5a3220', style: 'pigtails', pack: '#7da2e3', stripe: PAINT.coral },
    { shirt: '#6f9be6', legs: '#2f4a86', skin: '#c08552', hair: PAINT.coral, style: 'scarf', pack: PAINT.blue },
    { shirt: '#cfdcf4', legs: '#5a79b5', skin: '#f9dcc6', hair: '#8e4a2a', style: 'curls', pack: '#d9623f', glasses: true },
  ],
};

function buildScene(THREE, RoundedBoxGeometry, canvas, small) {
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  // Khronos neutral tone mapping: keeps the brand yellow and blue true, rolls off only the highlights.
  THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace(
    'vec3 CustomToneMapping( vec3 color ) { return color; }',
    `vec3 CustomToneMapping( vec3 color ) {
      color *= toneMappingExposure;
      float x = min( color.r, min( color.g, color.b ) );
      float offset = x < 0.08 ? x - 6.25 * x * x : 0.04;
      color -= offset;
      float peak = max( color.r, max( color.g, color.b ) );
      if ( peak < 0.76 ) return color;
      float newPeak = 1.0 - 0.0576 / ( peak + 0.24 - 0.76 );
      color *= newPeak / peak;
      float g = 1.0 - 1.0 / ( 0.15 * ( peak - newPeak ) + 1.0 );
      return mix( color, vec3( newPeak ), g );
    }`);
  renderer.toneMapping = THREE.CustomToneMapping;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(22, 1, 1, 90);

  /* Geometry helpers: many small shapes become one mesh with painted vertices. */
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();
  class Kit {
    constructor() { this.parts = []; }
    add(geo, color, pos = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1]) {
      const g = geo.index ? geo.toNonIndexed() : geo.clone();
      M.compose(V(...pos), Q.setFromEuler(E.set(...rot)), V(...scale));
      this.parts.push({ g: g.applyMatrix4(M), color: new THREE.Color(color) });
      return this;
    }
    place(kit, pos, turnY = 0) {                     // stamp a finished kit somewhere
      const m = new THREE.Matrix4().makeRotationY(turnY).setPosition(...pos);
      for (const { g, color } of kit.parts) this.parts.push({ g: g.clone().applyMatrix4(m), color });
      return this;
    }
    build() {
      const count = this.parts.reduce((n, { g }) => n + g.attributes.position.count, 0);
      const position = new Float32Array(count * 3), normal = new Float32Array(count * 3), colors = new Float32Array(count * 3);
      let at = 0;
      for (const { g, color } of this.parts) {
        position.set(g.attributes.position.array, at * 3);
        normal.set(g.attributes.normal.array, at * 3);
        for (let k = 0; k < g.attributes.position.count; k++) color.toArray(colors, (at + k) * 3);
        at += g.attributes.position.count;
      }
      const out = new THREE.BufferGeometry();
      out.setAttribute('position', new THREE.BufferAttribute(position, 3));
      out.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
      out.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      return out;
    }
  }
  const box = (w, h, d, r = 0.04) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
  const ball = (r, s = 24) => new THREE.SphereGeometry(r, s, Math.round(s * 0.7));
  const rod = (r1, r2, h, s = 14) => new THREE.CylinderGeometry(r1, r2, h, s);
  const pill = (r, len) => new THREE.CapsuleGeometry(r, len, 6, 14);
  const lathe = (pts, s = 32) => new THREE.LatheGeometry(   // profiles run from the bottom up
    new THREE.SplineCurve((pts[0][1] > pts[pts.length - 1][1] ? [...pts].reverse() : pts).map(([x, y]) => new THREE.Vector2(x, y))).getPoints(26).map((p) => new THREE.Vector2(Math.max(0, p.x), p.y)), s);

  const painted = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.52 });   // satin toy paint
  const matte = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
  const mesh = (kit, material = painted, cast = true) => {
    const m = new THREE.Mesh(kit.build(), material);
    m.castShadow = cast; m.receiveShadow = true;
    return m;
  };
  const drawn = (w, h, draw) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    return t;
  };
  const FONT = '"Bricolage Grotesque", Arial, sans-serif';

  /* ----- Light ----- */
  // A small studio of soft boxes gives the painted wood its sheen.
  const studio = new THREE.Scene();
  studio.background = new THREE.Color('#8b97ad');
  const panel = (color, power, pos, size) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(...size), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power) }));
    m.position.set(...pos); studio.add(m);
  };
  panel('#ffffff', 5, [0, 9, 0], [9, 0.2, 9]);
  panel('#fff1dd', 4, [9, 4, 6], [0.2, 6, 6]);
  panel('#dce8ff', 3, [-8, 3, 5], [0.2, 5, 7]);
  panel('#c79d70', 1, [0, -6, 0], [16, 0.2, 16]);
  const bake = () => { const pmrem = new THREE.PMREMGenerator(renderer); scene.environment = pmrem.fromScene(studio, 0.03).texture; pmrem.dispose(); };
  bake();
  for (const m of [painted, matte]) m.envMapIntensity = 0.42;

  const hemi = new THREE.HemisphereLight('#e8f0ff', '#d8b48c', 1.05);
  const fill = new THREE.DirectionalLight('#fff4e6', 0.7);
  fill.position.set(7, 6, 11);
  const sun = new THREE.DirectionalLight('#ffffff', 3);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(small ? 1536 : 2560);
  Object.assign(sun.shadow.camera, { left: -8.5, right: 8.5, top: 7.5, bottom: -7.5, near: 1, far: 40 });
  sun.shadow.radius = small ? 2.2 : 3.4; sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
  scene.add(hemi, fill, sun, sun.target);

  /* ----- Room ----- */
  const WALL = 3.5, T = 0.24;
  const FRONT = 3.5, DEEP = FRONT + 4, MID = (FRONT - 4) / 2;   // the room runs from z = -4 to FRONT
  const WINDOWS = [-2.6, -0.2, 2.2].map((z) => ({ z, w: 1.75, y0: 1.32, y1: 2.95 }));
  const DOOR = { x: 3.72, w: 1.25, h: 2.5 };

  const hole = (x0, y0, x1, y1) => new THREE.Path().moveTo(x0, y0).lineTo(x0, y1).lineTo(x1, y1).lineTo(x1, y0).closePath();
  const slab = (x0, x1, holes) => {
    const s = new THREE.Shape().moveTo(x0, 0).lineTo(x1, 0).lineTo(x1, WALL).lineTo(x0, WALL).closePath();
    s.holes.push(...holes);
    return new THREE.ExtrudeGeometry(s, { depth: T, bevelEnabled: false });
  };
  const room = new Kit();
  room.add(slab(-5 - T, 5, [hole(DOOR.x - DOOR.w / 2, 0.001, DOOR.x + DOOR.w / 2, DOOR.h)]), '#fffdf8', [0, 0, -4 - T]);
  room.add(slab(-FRONT, 4, WINDOWS.map((w) => hole(-w.z - w.w / 2, w.y0, -w.z + w.w / 2, w.y1))), '#fafcff', [-5 - T, 0, 0], [0, Math.PI / 2, 0]);
  // caps, base slab, wainscot, rails
  room.add(box(10.34 + T, 0.12, T + 0.12, 0.05), PAINT.white, [-T / 2, WALL + 0.03, -4 - T / 2]);
  room.add(box(T + 0.12, 0.12, DEEP + 0.1, 0.05), PAINT.white, [-5 - T / 2, WALL + 0.03, MID + 0.02]);
  room.add(box(10.4 + T, 0.42, DEEP + 0.4 + T, 0.14), PAINT.white, [-T / 2, -0.215, MID - T / 2]);
  room.add(box(10.1, 0.3, DEEP + 0.1, 0.12), PAINT.skyMid, [-T / 2, -0.52, MID - T / 2]);
  const panelTo = 1.08, dl = DOOR.x - DOOR.w / 2 - 0.12, dr = DOOR.x + DOOR.w / 2 + 0.12;
  for (const [x0, x1] of [[-5, dl], [dr, 5]]) {
    const w = x1 - x0, x = (x0 + x1) / 2;
    room.add(box(w, panelTo, 0.04, 0.01), '#bfd0ee', [x, panelTo / 2, -3.98]);
    room.add(box(w, 0.09, 0.09, 0.03), PAINT.white, [x, panelTo, -3.96]);
    room.add(box(w, 0.16, 0.08, 0.03), PAINT.white, [x, 0.08, -3.96]);
  }
  room.add(box(0.04, panelTo, DEEP, 0.01), '#bfd0ee', [-4.98, panelTo / 2, MID]);
  room.add(box(0.09, 0.09, DEEP, 0.03), PAINT.white, [-4.96, panelTo, MID]);
  room.add(box(0.08, 0.16, DEEP, 0.03), PAINT.white, [-4.96, 0.08, MID]);
  // window frames
  for (const w of WINDOWS) {
    const h = w.y1 - w.y0, y = (w.y0 + w.y1) / 2, x = -5 - T / 2;
    for (const s of [-1, 1]) room.add(box(T + 0.12, h + 0.14, 0.09, 0.03), PAINT.white, [x, y, w.z + (s * w.w) / 2]);
    room.add(box(T + 0.12, 0.09, w.w + 0.14, 0.03), PAINT.white, [x, w.y1, w.z]);
    room.add(box(T + 0.34, 0.09, w.w + 0.24, 0.03), PAINT.white, [x + 0.08, w.y0, w.z]);
    room.add(box(0.06, h, 0.06, 0.02), PAINT.white, [x, y, w.z]);
    room.add(box(0.06, 0.06, w.w, 0.02), PAINT.white, [x, y + 0.12, w.z]);
  }
  // door frame
  for (const s of [-1, 1]) room.add(box(0.13, DOOR.h + 0.1, T + 0.1, 0.03), PAINT.white, [DOOR.x + s * (DOOR.w / 2 + 0.04), DOOR.h / 2, -4 - T / 2 + 0.02]);
  room.add(box(DOOR.w + 0.22, 0.13, T + 0.1, 0.03), PAINT.white, [DOOR.x, DOOR.h + 0.04, -4 - T / 2 + 0.02]);
  scene.add(mesh(room, matte));

  // floor: planks with the shade under each piece of furniture painted in
  const px = small ? 110 : 170;
  const floorMap = drawn(10 * px, DEEP * px, (g, w, h) => {
    const rows = 20, tones = ['#e8c493', '#ebc99a', '#e5bf8c', '#edcda1', '#e6c190'];
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let r = 0; r < rows; r++) {
      let x = -rnd() * 2 * px;
      while (x < w) {
        const len = (1.6 + rnd() * 1.6) * px, y = (r * h) / rows;
        g.fillStyle = tones[Math.floor(rnd() * tones.length)]; g.fillRect(x, y, len, h / rows + 1);
        g.strokeStyle = 'rgb(150 98 50 / .07)'; g.lineWidth = 1;
        for (let k = 0; k < 3; k++) { const yy = y + (0.2 + rnd() * 0.6) * (h / rows); g.beginPath(); g.moveTo(x, yy); g.bezierCurveTo(x + len * 0.3, yy + 5, x + len * 0.6, yy - 5, x + len, yy); g.stroke(); }
        g.fillStyle = 'rgb(130 82 40 / .3)'; g.fillRect(x, y, 1.5, h / rows); x += len;
      }
      g.fillStyle = 'rgb(130 82 40 / .26)'; g.fillRect(0, (r * h) / rows, w, 1.6);
    }
    const shade = (alpha, blur, path) => {
      g.save(); g.shadowColor = `rgb(74 44 24 / ${alpha})`; g.shadowBlur = blur * px; g.shadowOffsetX = w * 2;
      g.fillStyle = '#000'; g.beginPath(); path(); g.fill(); g.restore();
    };
    const rect = (x, z, rw, rd) => g.rect((x - rw / 2 + 5) * px - w * 2, (z - rd / 2 + 4) * px, rw * px, rd * px);
    const disc = (x, z, r) => g.arc((x + 5) * px - w * 2, (z + 4) * px, r * px, 0, 7);
    for (const t of [TABLE_A, TABLE_B]) shade(0.3, 0.5, () => rect(t.x, t.z, t.w, t.d));
    shade(0.3, 0.5, () => disc(ROUND.x, ROUND.z, ROUND.r));
    shade(0.42, 0.14, () => disc(RUG.x, RUG.z, RUG.r + 0.02));
    for (const c of Object.values(CHAIRS)) shade(0.34, 0.25, () => disc(c.x, c.z, 0.24));
    shade(0.5, 0.3, () => rect(-4.7, -1.1, 0.6, 4.1));
    shade(0.45, 0.3, () => disc(-4.45, 2.95, 0.27));
    shade(0.4, 0.5, () => rect(0, -4.2, 11, 0.5));
    shade(0.4, 0.5, () => rect(-5.2, 0, 0.5, 9));
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(10, DEEP), new THREE.MeshStandardMaterial({ map: floorMap, roughness: 0.62, envMapIntensity: 0.42 }));
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0.004, MID); floor.receiveShadow = true;
  scene.add(floor);

  // glass, tinted by the hour
  const glass = new THREE.MeshBasicMaterial({ color: '#cfe0ff', transparent: true, opacity: 0.74, toneMapped: false });
  for (const w of WINDOWS) {
    const g = new THREE.Mesh(new THREE.PlaneGeometry(w.w, w.y1 - w.y0), glass);
    g.rotation.y = Math.PI / 2; g.position.set(-5 - T / 2 - 0.05, (w.y0 + w.y1) / 2, w.z); scene.add(g);
  }

  // the soft shadow the whole toy drops onto the page
  const softDot = drawn(256, 256, (g) => {
    const r = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    r.addColorStop(0, 'rgb(255 255 255 / 1)'); r.addColorStop(0.45, 'rgb(255 255 255 / .62)'); r.addColorStop(1, 'rgb(255 255 255 / 0)');
    g.fillStyle = r; g.fillRect(0, 0, 256, 256);
  });
  const dropMat = new THREE.MeshBasicMaterial({ color: '#0a2150', map: softDot, transparent: true, opacity: 0.6, depthWrite: false, toneMapped: false });
  const drop = new THREE.Mesh(new THREE.PlaneGeometry(12.6, 10.2), dropMat);
  drop.rotation.x = -Math.PI / 2; drop.position.set(0, -1.4, MID); scene.add(drop);

  /* ----- Furniture ----- */
  const chairKit = (paint, legs) => {
    const k = new Kit();
    k.add(box(0.56, 0.075, 0.52, 0.036), paint, [0, SEAT - 0.035, 0]);
    k.add(box(0.54, 0.27, 0.065, 0.032), paint, [0, SEAT + 0.43, -0.285], [-0.14, 0, 0]);
    for (const s of [-1, 1]) {
      k.add(rod(0.028, 0.028, 0.42), legs, [s * 0.2, SEAT + 0.2, -0.25], [-0.14, 0, 0]);
      k.add(rod(0.036, 0.028, SEAT), legs, [s * 0.225, SEAT / 2 - 0.02, 0.2], [-0.1, 0, s * 0.1]);
      k.add(rod(0.036, 0.028, SEAT), legs, [s * 0.225, SEAT / 2 - 0.02, -0.2], [0.1, 0, s * 0.1]);
    }
    return k;
  };
  const things = new Kit();
  const kidChair = chairKit('#9db8ea', PAINT.woodLight);
  for (const c of Object.values(CHAIRS)) things.place(kidChair, [c.x, 0, c.z], rad(c.f));
  for (const t of [TABLE_A, TABLE_B]) {
    things.add(box(t.w, 0.09, t.d, 0.044), PAINT.woodLight, [t.x, TABLE - 0.045, t.z]);
    things.add(box(t.w - 0.3, 0.09, t.d - 0.26, 0.02), PAINT.wood, [t.x, TABLE - 0.12, t.z]);
    for (const a of [-1, 1]) for (const b of [-1, 1])
      things.add(rod(0.06, 0.042, TABLE - 0.08), PAINT.white, [t.x + a * (t.w / 2 - 0.17), (TABLE - 0.08) / 2, t.z + b * (t.d / 2 - 0.15)], [b * 0.05, 0, -a * -0.05]);
  }
  things.add(lathe([[0, 0], [0.86, 0], [0.92, 0.045], [0.86, 0.09], [0, 0.09]], 56), PAINT.woodLight, [ROUND.x, TABLE - 0.09, ROUND.z]);
  things.add(rod(0.09, 0.12, TABLE - 0.1), PAINT.white, [ROUND.x, TABLE / 2, ROUND.z]);
  things.add(lathe([[0, 0.1], [0.12, 0.09], [0.4, 0.05], [0.44, 0], [0, 0]], 40), PAINT.white, [ROUND.x, 0.005, ROUND.z]);
  // stool on the rug
  things.add(rod(0.25, 0.25, 0.08, 28), PAINT.woodLight, [STOOL.x, SEAT - 0.04, STOOL.z]);
  for (let k = 0; k < 3; k++) things.add(rod(0.035, 0.028, SEAT), PAINT.wood, [STOOL.x + 0.16 * Math.sin(k * 2.09), SEAT / 2, STOOL.z + 0.16 * Math.cos(k * 2.09)]);
  // low bookshelf under the windows
  const shelf = { x: -4.7, z: -1.1, len: 4, d: 0.46, h: 0.98 };
  things.add(box(shelf.d + 0.06, 0.07, shelf.len + 0.06, 0.03), PAINT.woodLight, [shelf.x, shelf.h, shelf.z]);
  things.add(box(shelf.d, 0.09, shelf.len, 0.02), PAINT.wood, [shelf.x, 0.06, shelf.z]);
  things.add(box(shelf.d - 0.02, 0.05, shelf.len, 0.02), PAINT.wood, [shelf.x, 0.52, shelf.z]);
  things.add(box(0.04, shelf.h, shelf.len, 0.01), PAINT.woodDark, [shelf.x - shelf.d / 2 + 0.03, shelf.h / 2, shelf.z]);
  for (let k = 0; k <= 4; k++) things.add(box(shelf.d, shelf.h, 0.06, 0.02), PAINT.wood, [shelf.x, shelf.h / 2, shelf.z - shelf.len / 2 + (k * shelf.len) / 4]);
  const spines = ['#4a78cc', '#fbfaf6', '#ee7761', '#a9bfe8', '#17408b', '#dfe7f5', '#c9925a', '#7da2e3'];
  let pick = 3;
  for (let bay = 0; bay < 4; bay++) for (const base of [0.105, 0.545]) {
    let z = shelf.z - 2 + bay + 0.06;
    const stopAt = shelf.z - 2 + bay + 0.94 - ((bay * 3 + (base > 0.2 ? 1 : 0)) % 3) * 0.14;
    while (z < stopAt - 0.11) {
      pick = (pick * 5 + 3) % 64;
      const w = 0.055 + (pick % 5) * 0.011, h = 0.27 + (pick % 7) * 0.013;
      things.add(box(0.3, h, w, 0.01), spines[pick % 8], [shelf.x + 0.05, base + h / 2, z + w / 2]);
      z += w + 0.005;
    }
  }
  // globe
  const gz = -2.55, gx = -4.68, gy = shelf.h + 0.03;
  things.add(rod(0.13, 0.17, 0.05, 24), PAINT.woodDark, [gx, gy + 0.025, gz]);
  things.add(rod(0.022, 0.022, 0.14), PAINT.woodDark, [gx, gy + 0.1, gz]);
  things.add(new THREE.TorusGeometry(0.29, 0.018, 8, 28, Math.PI * 1.05), PAINT.woodDark, [gx, gy + 0.41, gz], [0, Math.PI / 2 - 0.5, -2]);
  things.add(ball(0.25, 30), '#5d92e0', [gx, gy + 0.41, gz]);
  for (const [a, b, s] of [[0.5, 0.35, 0.13], [1.35, -0.1, 0.14], [2.0, 0.55, 0.1], [0.75, -0.5, 0.1], [-0.4, 0.2, 0.13], [2.6, -0.3, 0.12]])
    things.add(ball(s, 14), '#eef0e2', [gx + 0.155 * Math.sin(a) * Math.cos(b) * (0.268 - s * 0.38) / 0.155, gy + 0.41 + Math.sin(b) * (0.268 - s * 0.38), gz + Math.cos(a) * Math.cos(b) * (0.268 - s * 0.38)], [0, 0, 0], [0.6, 0.75, 0.6]);
  // tray of blocks and stacked books on the shelf
  things.add(box(0.34, 0.06, 0.26, 0.015), PAINT.coral, [-4.7, gy + 0.03, -0.3], [0, 0.2, 0]);
  things.add(box(0.32, 0.06, 0.25, 0.015), PAINT.white, [-4.69, gy + 0.09, -0.3], [0, -0.1, 0]);
  things.add(box(0.3, 0.06, 0.23, 0.015), PAINT.blueMid, [-4.7, gy + 0.15, -0.3], [0, 0.3, 0]);
  // plant
  const plant = { x: -4.45, z: 2.95 };
  things.add(lathe([[0, 0], [0.2, 0], [0.24, 0.05], [0.3, 0.42], [0.3, 0.47], [0.25, 0.47], [0.24, 0.4], [0, 0.4]]), PAINT.white, [plant.x, 0, plant.z]);
  for (let k = 0; k < 13; k++) {
    const a = k * 2.4, tilt = 0.08 + (k % 4) * 0.22, len = 0.95 - (k % 4) * 0.12;
    const leaf = ball(0.5, 14).scale(0.2, len, 0.08).translate(0, len / 2, 0).rotateX(tilt).rotateY(a);
    things.add(leaf, k % 3 ? PAINT.leaf : '#79b38b', [plant.x, 0.38, plant.z]);
  }
  // pencil cups
  for (const [x, z, c] of [[TABLE_A.x + 0.92, TABLE_A.z + 0.28, PAINT.blueMid], [TABLE_B.x - 0.1, TABLE_B.z + 0.26, PAINT.coral]]) {
    things.add(rod(0.075, 0.065, 0.17, 20), c, [x, TABLE + 0.085, z]);
    [[0.02, 0.1, PAINT.coral], [-0.03, -0.16, PAINT.blueMid], [0.01, 0.2, PAINT.white]].forEach(([d, lean, pc], k) =>
      things.add(rod(0.014, 0.014, 0.26, 8), pc, [x + d, TABLE + 0.2, z + (k - 1) * 0.03], [lean, 0, -lean]));
  }
  // coat rail
  const hooks = LOOKS.kids.map((_, k) => 0.02 + k * 0.4);
  things.add(box(2.75, 0.12, 0.06, 0.025), PAINT.wood, [1.22, 1.72, -3.96]);
  for (const x of hooks) things.add(rod(0.025, 0.025, 0.12, 10), PAINT.woodDark, [x, 1.71, -3.89], [Math.PI / 2, 0, 0]);
  // whiteboard frame and tray
  const BOARD = { x: -2.05, y: 2.05, w: 3.3, h: 1.5 };
  things.add(box(BOARD.w + 0.16, BOARD.h + 0.16, 0.08, 0.035), PAINT.woodLight, [BOARD.x, BOARD.y, -3.96]);
  things.add(box(BOARD.w * 0.6, 0.05, 0.15, 0.02), PAINT.woodLight, [BOARD.x, BOARD.y - BOARD.h / 2 - 0.09, -3.9]);
  [PAINT.blue, PAINT.coral, PAINT.blueMid].forEach((c, k) => things.add(pill(0.02, 0.13), c, [BOARD.x - 0.4 + k * 0.24, BOARD.y - BOARD.h / 2 - 0.045, -3.88], [0, 0, Math.PI / 2]));
  // clock body
  const CLOCK = { x: 1.2, y: 2.72, r: 0.44 };
  things.add(rod(CLOCK.r, CLOCK.r, 0.1, 48), PAINT.blue, [CLOCK.x, CLOCK.y, -3.94], [Math.PI / 2, 0, 0]);
  scene.add(mesh(things));

  // rug
  const rug = new Kit();
  [[RUG.r, '#7fa2e2'], [RUG.r - 0.16, '#f4f1e8'], [RUG.r - 0.34, '#a9c1ee'], [RUG.r - 0.95, '#f4f1e8'], [RUG.r - 1.1, '#7fa2e2']].forEach(([r, c], k) =>
    rug.add(lathe([[0, 0.028], [r - 0.03, 0.028], [r, 0.014], [r, 0]], 72), c, [RUG.x, 0.005 + k * 0.0045, RUG.z]));
  scene.add(mesh(rug, matte, false));

  // clock face and hands
  const clockFace = new THREE.Mesh(new THREE.CircleGeometry(CLOCK.r - 0.055, 48), new THREE.MeshStandardMaterial({
    roughness: 0.6, envMapIntensity: 0.4, map: drawn(320, 320, (g) => {
      g.fillStyle = '#fffdf8'; g.fillRect(0, 0, 320, 320); g.fillStyle = PAINT.ink; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = `800 46px ${FONT}`;
      for (let h = 1; h <= 12; h++) {
        const a = (h * Math.PI) / 6, big = h % 3 === 0;
        if (big) g.fillText(h, 160 + 118 * Math.sin(a), 163 - 118 * Math.cos(a));
        else { g.beginPath(); g.arc(160 + 128 * Math.sin(a), 160 - 128 * Math.cos(a), 7, 0, 7); g.fill(); }
      }
    }) }));
  clockFace.position.set(CLOCK.x, CLOCK.y, -3.885); scene.add(clockFace);
  const hand = (len, w, color, z) => {
    const m = mesh(new Kit().add(box(w, len, 0.02, 0.01), color, [0, len / 2 - 0.04, 0]), painted, false);
    m.position.set(CLOCK.x, CLOCK.y, z); scene.add(m); return m;
  };
  const hourHand = hand(0.22, 0.05, PAINT.ink, -3.865), minuteHand = hand(0.33, 0.034, PAINT.coral, -3.845);

  // alphabet strip and two drawings
  const flat = (w, h, x, y, map) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map, roughness: 0.85, envMapIntensity: 0.4 }));
    m.position.set(x, y, -3.975); m.receiveShadow = true; scene.add(m); return m;
  };
  flat(3.46, 0.3, BOARD.x, 3.13, drawn(1384, 120, (g) => {
    g.fillStyle = '#fffdf8'; g.fillRect(0, 0, 1384, 120);
    const tone = ['#17408b', '#ee7761', '#4a78cc'];
    [...'AaBbCcDdEe'].forEach((c, k) => {
      if (k % 2) return;
      const pair = c + 'AaBbCcDdEe'[k + 1], x = (k / 2) * 280;
      g.fillStyle = tone[(k / 2) % 3]; g.fillRect(x, 0, 264, 120);
      g.fillStyle = '#fffdf8'; g.font = `800 92px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(pair, x + 132, 64);
    });
  }));
  const crayon = (g, color, w = 12) => { g.strokeStyle = g.fillStyle = color; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; };
  const line = (g, ...pts) => { g.beginPath(); pts.forEach(([x, y], k) => (k ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); };
  const circle = (g, x, y, r, fill) => { g.beginPath(); g.arc(x, y, r, 0, 7); fill ? g.fill() : g.stroke(); };
  flat(0.62, 0.74, 0.28, 2.66, drawn(248, 296, (g) => {     // a house
    g.fillStyle = '#fffdf8'; g.fillRect(0, 0, 248, 296);
    crayon(g, '#4a78cc'); g.strokeRect(62, 142, 124, 96); crayon(g, '#ee7761'); line(g, [46, 146], [124, 74], [202, 146]);
    crayon(g, '#b9824c'); g.fillRect(108, 186, 32, 52); crayon(g, PAINT.leaf, 14); line(g, [24, 252], [224, 252]);
  })).rotation.z = 0.05;
  flat(0.62, 0.74, 2.14, 2.66, drawn(248, 296, (g) => {     // two people holding hands
    g.fillStyle = '#e8effc'; g.fillRect(0, 0, 248, 296); crayon(g, '#17408b');
    for (const [x, s] of [[82, 1], [168, 0.76]]) {
      const b = 236; circle(g, x, b - 142 * s, 24 * s); line(g, [x, b - 116 * s], [x, b - 52 * s]); line(g, [x - 22 * s, b], [x, b - 52 * s], [x + 22 * s, b]);
      line(g, [x - 32 * s, b - 78 * s], [x, b - 98 * s], [x + 34 * s, b - 74 * s]);
    }
    crayon(g, '#ee7761', 10); line(g, [30, 252], [218, 252]);
  })).rotation.z = -0.04;

  /* Whiteboard: one marker drawing per moment, wiped across as the activity changes. */
  const boardArt = [
    (g) => { word(g, 'Good morning', 88, 56, 150); crayon(g, '#ee7761', 13); circle(g, 580, 300, 50); for (let k = 0; k < 10; k++) { const a = k * 0.628; line(g, [580 + 72 * Math.cos(a), 300 + 72 * Math.sin(a)], [580 + 100 * Math.cos(a), 300 + 100 * Math.sin(a)]); } crayon(g, '#4a78cc', 10); [[70, 230, 330], [70, 290, 380], [70, 350, 280]].forEach(([x, y, w]) => { circle(g, x + 4, y, 9, true); line(g, [x + 44, y], [x + w, y]); }); },
    (g) => { word(g, 'Reading', 104, 56, 150); crayon(g, '#4a78cc', 13); for (const s of [-1, 1]) { g.beginPath(); g.moveTo(690, 210); g.quadraticCurveTo(690 + s * 80, 160, 690 + s * 170, 200); g.lineTo(690 + s * 170, 350); g.quadraticCurveTo(690 + s * 80, 312, 690, 362); g.closePath(); g.stroke(); } crayon(g, '#ee7761', 9); [[560, 245], [560, 285], [730, 245], [730, 285]].forEach(([x, y]) => line(g, [x, y], [x + 90, y - 6])); word(g, 'sh  ch  th', 78, 60, 300, '#ee7761'); },
    (g) => { word(g, '3 + 4 = 7', 170, 56, 190); [3, 4].forEach((n, k) => { for (let j = 0; j < n; j++) { crayon(g, k ? '#4a78cc' : '#ee7761'); circle(g, 90 + (k ? 330 : 0) + j * 84, 330, 32, true); } }); },
    (g) => { word(g, 'Story time', 104, 56, 150); crayon(g, '#4a78cc', 13); g.beginPath(); g.moveTo(560, 320); g.lineTo(870, 320); g.quadraticCurveTo(830, 392, 760, 392); g.lineTo(660, 392); g.quadraticCurveTo(590, 388, 560, 320); g.closePath(); g.stroke(); crayon(g, '#ee7761', 13); line(g, [710, 312], [710, 190], [820, 290], [710, 290]); crayon(g, '#a9bfe8', 11); g.beginPath(); g.moveTo(60, 350); for (let k = 0; k < 4; k++) g.quadraticCurveTo(90 + k * 110, 300, 115 + k * 110, 350); g.stroke(); },
    (g) => { word(g, 'I like to …', 104, 56, 150); crayon(g, '#a9bfe8', 7); [250, 325, 400].forEach((y) => line(g, [60, y], [920, y])); word(g, 'read and draw', 70, 62, 246, '#ee7761'); crayon(g, '#4a78cc', 9); g.beginPath(); g.moveTo(66, 312); for (let k = 0; k < 9; k++) g.quadraticCurveTo(84 + k * 52, 268 + (k % 2) * 60, 112 + k * 52, 308); g.stroke(); },
    (g) => { word(g, 'See you', 118, 56, 160); word(g, 'tomorrow', 118, 56, 290); crayon(g, '#ee7761', 13); circle(g, 780, 250, 82); circle(g, 752, 228, 9, true); circle(g, 808, 228, 9, true); g.beginPath(); g.arc(780, 250, 44, 0.35, 2.8); g.stroke(); },
  ];
  function word(g, text, size, x, y, color = '#17408b') {
    g.fillStyle = color; g.font = `700 ${size}px ${FONT}`; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillText(text, x, y);
  }
  const boardMap = drawn(990, 450, () => {});
  const boardFace = new THREE.Mesh(new THREE.PlaneGeometry(BOARD.w, BOARD.h), new THREE.MeshStandardMaterial({ map: boardMap, roughness: 0.4, envMapIntensity: 0.4 }));
  boardFace.position.set(BOARD.x, BOARD.y, -3.915); boardFace.receiveShadow = true; scene.add(boardFace);
  let boardKey = '';
  function drawBoard({ i, u }) {
    const wipe = Math.round(clamp((u - 0.4) / 0.2) * 14) / 14, key = `${i}:${wipe}`;
    if (key === boardKey) return;
    boardKey = key;
    const g = boardMap.image.getContext('2d');
    const side = (n, x0, x1) => { g.save(); g.beginPath(); g.rect(x0, 0, x1 - x0, 450); g.clip(); boardArt[n](g); g.restore(); };
    g.fillStyle = '#fefefd'; g.fillRect(0, 0, 990, 450);
    if (wipe < 1) side(i, wipe * 990, 990);
    if (wipe > 0) side(i + 1, 0, wipe * 990);
    boardMap.needsUpdate = true;
  }

  // door, hinged on the right and opening away from the room
  const doorKit = new Kit().add(box(DOOR.w - 0.04, DOOR.h - 0.03, 0.09, 0.03), '#4f7fd4', [-DOOR.w / 2, DOOR.h / 2, 0]);
  doorKit.add(box(0.62, 0.78, 0.11, 0.03), PAINT.white, [-DOOR.w / 2, 1.75, 0]).add(box(0.5, 0.66, 0.125, 0.02), '#cfe0fb', [-DOOR.w / 2, 1.75, 0]);
  doorKit.add(box(0.74, 0.62, 0.105, 0.03), '#6a94de', [-DOOR.w / 2, 0.62, 0]).add(ball(0.055, 16), PAINT.woodLight, [-DOOR.w + 0.14, 1.12, 0.1]);
  const door = mesh(doorKit); door.position.set(DOOR.x + DOOR.w / 2, 0.015, -4.1); scene.add(door);

  const yellowChair = mesh(chairKit(PAINT.yellow, PAINT.yellow)); scene.add(yellowChair);

  /* ----- People ----- */
  const packKit = (color, trim) => new Kit()
    .add(box(0.36, 0.42, 0.2, 0.085), color, [0, 0, 0]).add(box(0.27, 0.19, 0.1, 0.04), trim, [0, -0.08, -0.095])
    .add(new THREE.TorusGeometry(0.055, 0.016, 8, 16), trim, [0, 0.22, 0]);

  function makePerson(look) {
    const kid = !look.adult, R = kid ? 0.32 : 0.315;
    const hip = kid ? 0.42 : 0.78, torsoH = kid ? 0.5 : 0.64, w = kid ? 1 : 1.08;
    const root = new THREE.Group(), body = new THREE.Group(), upper = new THREE.Group(), head = new THREE.Group();
    root.add(body); body.add(upper); upper.add(head); scene.add(root);

    const legs = mesh(new Kit()
      .add(lathe([[0, 0], [0.17 * w, 0], [0.215 * w, 0.05], [0.235 * w, 0.5], [0.25 * w, 1], [0, 1]]), look.legs, [0, 0, 0], [0, 0, 0], [1, hip, 1]));
    body.add(legs);
    // legs stretched out in front, only while sitting
    const lap = mesh((() => {
      const k = new Kit();
      for (const s of [-1, 1]) k.add(pill(0.1 * w, kid ? 0.2 : 0.28), look.legs, [s * 0.12, 0, 0.17], [Math.PI / 2, 0, 0]).add(ball(0.105 * w, 16), kid ? PAINT.white : PAINT.ink, [s * 0.12, 0.02, kid ? 0.37 : 0.45], [0, 0, 0], [0.9, 1, 0.8]);
      return k;
    })());
    body.add(lap);

    const torso = new Kit();
    const prof = [[0, -0.02], [0.24 * w, -0.02], [0.262 * w, 0.05], [0.255 * w, torsoH * 0.42], [0.225 * w, torsoH * 0.74], [0.15 * w, torsoH * 0.94], [0.085, torsoH], [0, torsoH + 0.005]];
    torso.add(lathe(prof), look.shirt);
    torso.add(rod(0.085, 0.095, 0.14), look.skin, [0, torsoH + 0.03, 0]);
    if (look.stripe) for (const y of [0.13, 0.25]) torso.add(new THREE.TorusGeometry(0.246 - y * 0.03, 0.022, 8, 40), look.stripe, [0, y, 0], [Math.PI / 2, 0, 0], [1.01, 1.01, 1]);
    if (look.collar) torso.add(new THREE.TorusGeometry(0.125, 0.032, 8, 28), look.collar, [0, torsoH * 0.95, 0], [Math.PI / 2, 0, 0]);
    if (look.lanyard) {
      const cord = new THREE.CatmullRomCurve3([V(0, 0.61, -0.15), V(0.13, 0.6, -0.06), V(0.15, 0.545, 0.1), V(0.1, 0.43, 0.243), V(0, 0.27, 0.292), V(-0.1, 0.43, 0.243), V(-0.15, 0.545, 0.1), V(-0.13, 0.6, -0.06)], true);
      torso.add(new THREE.TubeGeometry(cord, 60, 0.018, 8, true), PAINT.blue);
      torso.add(box(0.17, 0.21, 0.025, 0.012), PAINT.white, [0, 0.165, 0.302]).add(box(0.17, 0.055, 0.028, 0.01), PAINT.blue, [0, 0.235, 0.303]).add(ball(0.03, 12), look.skin, [-0.04, 0.165, 0.312], [0, 0, 0], [1, 1, 0.3]);
      torso.add(box(0.07, 0.014, 0.028, 0.005), PAINT.skyMid, [0.032, 0.165, 0.303]).add(box(0.07, 0.014, 0.028, 0.005), PAINT.skyMid, [0.032, 0.135, 0.303]);
    }
    upper.add(mesh(torso));

    // head: face on +z
    const h = new Kit(), on = (yaw, pitch, k = 1) => [R * k * Math.sin(yaw) * Math.cos(pitch), R * k * Math.sin(pitch), R * k * Math.cos(yaw) * Math.cos(pitch)];
    const blush = '#' + new THREE.Color(look.skin).lerp(new THREE.Color('#e8604c'), 0.26).getHexString();
    h.add(ball(R, 34), look.skin, [0, 0, 0], [0, 0, 0], [1, 0.97, 0.98]);
    for (const s of [-1, 1]) {
      h.add(ball(0.04, 16), '#1b1614', on(s * 0.36, 0.02, 0.965), [0, s * 0.36, 0], [0.9, 1.15, 0.6]);
      h.add(ball(0.011, 8), '#ffffff', on(s * 0.36 + 0.045, 0.08, 1.028));
      h.add(ball(0.055, 14), blush, on(s * 0.72, -0.24, 0.95), [0, s * 0.72, 0], [0.9, 0.7, 0.45]);
      if (look.style !== 'scarf') h.add(ball(0.06, 14), look.skin, [s * R * 0.98, -0.02, 0], [0, 0, 0], [0.6, 1, 0.9]);
      if (look.glasses) h.add(new THREE.TorusGeometry(0.082, 0.013, 8, 24), PAINT.blue, on(s * 0.38, 0.02, 1.04), [0, s * 0.34, 0]);
    }
    if (look.glasses) h.add(rod(0.012, 0.012, 0.09, 8), PAINT.blue, [0, 0.015, R * 1.03], [0, 0, Math.PI / 2]);
    const lips = '#' + new THREE.Color(look.skin).lerp(new THREE.Color('#3a0d0a'), 0.78).getHexString();
    h.add(new THREE.TorusGeometry(0.08, 0.013, 8, 18, Math.PI * 0.76), lips, on(0, -0.13, 0.975), [0.27, 0, Math.PI * 1.12]);

    const cap = (dy, dz, k = 1.05) => h.add(ball(R * k, 34), look.hair, [0, R * dy, R * dz]);
    if (look.style === 'short') { cap(0.17, -0.13, 1.045); h.add(ball(R * 0.42, 18), look.hair, [0.05, R * 0.98, R * 0.4], [0.5, 0, -0.25], [1.5, 0.5, 0.85]); }
    if (look.style === 'bun') { cap(0.15, -0.14); h.add(ball(R * 0.42, 22), look.hair, [0, R * 1.2, -R * 0.42]); }
    if (look.style === 'puffs') { cap(0.13, -0.13, 1.04); for (const s of [-1, 1]) h.add(ball(R * 0.47, 22), look.hair, [s * R * 0.86, R * 0.82, -R * 0.2]).add(new THREE.TorusGeometry(R * 0.2, 0.025, 8, 18), PAINT.white, [s * R * 0.62, R * 0.62, -R * 0.16], [0, Math.PI / 2, s * 0.75]); }
    if (look.style === 'pigtails') { cap(0.15, -0.13); for (const s of [-1, 1]) h.add(pill(R * 0.23, 0.16), look.hair, [s * R * 1.12, -R * 0.42, -R * 0.2], [0, 0, s * 0.3]).add(ball(0.05, 12), PAINT.coral, [s * R * 1.0, -R * 0.02, -R * 0.18]); }
    if (look.style === 'bob') { cap(0.15, -0.13, 1.06); h.add(lathe([[0, 0.3], [0.31, 0.24], [0.36, 0], [0.355, -0.2], [0.29, -0.26], [0, -0.26]]), look.hair, [0, 0, -R * 0.56], [0, 0, 0], [0.98, 1, 0.62]); }
    if (look.style === 'curls') {
      cap(0.16, -0.16, 1.03);
      for (let k = 0; k < 26; k++) {
        const y = 1 - (k / 25) * 1.05, r = Math.sqrt(Math.max(0, 1 - y * y)), a = k * 2.4;
        let p = V(r * Math.sin(a), y, r * Math.cos(a));
        if (p.z > 0.3 && p.y < 0.56) continue;          // keep the face clear
        h.add(ball(R * 0.31, 14), look.hair, [p.x * R * 0.98, p.y * R + R * 0.07, p.z * R * 0.95 - R * 0.08]);
      }
    }
    if (look.style === 'scarf') {
      h.add(ball(R * 1.12, 34), look.hair, [0, R * 0.09, -R * 0.2]);
      h.add(new THREE.TorusGeometry(R * 0.86, 0.045, 10, 40), look.hair, [0, 0, R * 0.42], [-0.08, 0, 0], [1, 1.04, 1.2]);
      h.add(lathe([[0, 0.12], [0.2, 0.1], [0.27, -0.03], [0.275, -0.1], [0.24, -0.12], [0, -0.1]]), look.hair, [0, -R * 0.92, -0.01]);
    }
    const headMesh = mesh(h); head.add(headMesh);
    head.position.y = torsoH + R * 0.98;

    const arm = (s) => {
      const pivot = new THREE.Group(), len = kid ? 0.2 : 0.33, r = kid ? 0.068 : 0.074;
      pivot.add(mesh(new Kit().add(pill(r, len), look.shirt, [0, -len / 2, 0]).add(ball(r * 1.1, 16), look.skin, [0, -len - r * 1.1, 0])));
      pivot.position.set(s * 0.215 * w, torsoH * 0.78, 0); upper.add(pivot);
      return pivot;
    };
    const left = arm(1), right = arm(-1);                // the person's own left is +x when facing +z

    let pack = null, hung = null;
    if (look.pack) {
      const trim = look.pack === PAINT.white ? PAINT.blueMid : PAINT.white;
      pack = mesh(packKit(look.pack, trim)); pack.position.set(0, torsoH * 0.5, -0.33); upper.add(pack);
      const straps = mesh((() => { const k = new Kit(); for (const s of [-1, 1]) k.add(new THREE.TorusGeometry(0.17, 0.021, 8, 20, Math.PI), trim, [s * 0.14, 0, 0.33 - 0.09], [0, -Math.PI / 2, 0], [1.05, 1.12, 1]); return k; })());
      straps.scale.set(1, 1, 1); pack.add(straps);
      hung = mesh(packKit(look.pack, trim)); hung.rotation.y = Math.PI; scene.add(hung);
    }
    return { look, root, body, upper, head, legs, lap, left, right, pack, hung, hip, torsoH, R };
  }
  const people = [makePerson(LOOKS.aide), makePerson(LOOKS.teacher), ...LOOKS.kids.map(makePerson)];
  people.slice(2).forEach((p, k) => p.hung.position.set(hooks[k], 1.45, -3.84));

  // contact shadows that shrink as people leave the floor
  const blobGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const blobs = [...people, yellowChair].map(() => {
    const m = new THREE.Mesh(blobGeo, new THREE.MeshBasicMaterial({ color: '#4a2c18', map: softDot, transparent: true, depthWrite: false }));
    m.renderOrder = 1; scene.add(m); return m;
  });

  /* ----- Things that come and go with the activity ----- */
  const openBook = (cover) => {
    const k = new Kit();
    k.add(box(0.62, 0.025, 0.42, 0.01), cover, [0, 0.013, 0]);
    for (const s of [-1, 1]) {
      k.add(box(0.29, 0.03, 0.38, 0.013), '#fffdf6', [s * 0.148, 0.042, 0], [0, 0, s * 0.09]);
      for (let n = 0; n < 4; n++) k.add(box(0.19, 0.004, 0.018, 0.001), n === 0 && s < 0 ? PAINT.coral : '#8ea3cc', [s * 0.15, 0.0595, -0.1 + n * 0.065], [0, 0, s * 0.09]);
    }
    return k;
  };
  const sheet = (k, x, z, a, y = TABLE) => {
    k.add(box(0.3, 0.008, 0.38, 0.003), '#fffefa', [x, y + 0.006, z], [0, a, 0]);
    for (let n = 0; n < 3; n++) k.add(box(0.2, 0.004, 0.016, 0.001), '#8ea3cc', [x + Math.sin(a) * (n - 1) * 0.08, y + 0.012, z + Math.cos(a) * (n - 1) * 0.08], [0, a, 0]);
    k.add(rod(0.013, 0.013, 0.22, 8), PAINT.coral, [x + 0.21, y + 0.014, z], [Math.PI / 2, 0, 0.4 + a]);
  };
  const reading = new Kit().place(openBook(PAINT.coral), [bookA[0], TABLE, bookA[2]], 0.03);
  reading.place(openBook(PAINT.blueMid), [2.7, TABLE, 2.35]).place(openBook(PAINT.blue), [1.4, TABLE, 2.55], 1.5);
  for (const d of [274, 230, 140, 98]) { const p = around(ROUND, 0.55, d); reading.place(openBook(d % 4 ? PAINT.blueMid : PAINT.blue), [p.x, TABLE, p.z], rad(p.f)); }
  const maths = new Kit();
  [[-0.32, 0.1, 3, PAINT.coral], [0.12, 0.22, 4, PAINT.blueMid], [0.42, -0.12, 2, PAINT.white]].forEach(([x, z, n, c]) => {
    for (let k = 0; k < n; k++) maths.add(box(0.13, 0.13, 0.13, 0.02), c, [ROUND.x + x, TABLE + 0.066 + k * 0.131, ROUND.z + z], [0, 0.3 + x, 0]);
  });
  for (let k = 0; k < 7; k++) maths.add(rod(0.055, 0.055, 0.03, 20), k < 3 ? PAINT.coral : PAINT.blueMid, [ROUND.x - 0.42 + k * 0.14, TABLE + 0.016, ROUND.z - 0.32 + (k % 2) * 0.07]);
  sheet(maths, -1.38, 2.25, 0); sheet(maths, -2.65, 2.5, 1.5); sheet(maths, 2.72, 2.3, 0);
  const writing = new Kit();
  sheet(writing, pageB[0], pageB[2], 0.06); sheet(writing, -1.38, 2.25, 0); sheet(writing, -2.65, 2.6, 1.5);
  for (const d of [230, 140, 98]) { const p = around(ROUND, 0.56, d); sheet(writing, p.x, p.z, rad(p.f)); }
  const props = [
    { on: [0, 1, 0, 0, 0, 0], kit: reading }, { on: [0, 0, 1, 0, 0, 0], kit: maths }, { on: [0, 0, 0, 0, 1, 0], kit: writing },
  ].map(({ on, kit }) => {
    const m = mesh(kit); m.geometry.translate(0, -TABLE, 0); m.position.y = TABLE; scene.add(m);
    return { on, m };
  });
  const storyBook = mesh(openBook(PAINT.coral));
  storyBook.position.set(0, 0.43, 0.46); storyBook.rotation.set(1.15, Math.PI, 0); storyBook.scale.setScalar(1.05);
  people[1].upper.add(storyBook);

  /* ----- Apply a time to the scene ----- */
  const colour = (stops, t) => {                          // [[minute, hex], ...]
    let k = 0; while (k < stops.length - 2 && t > stops[k + 1][0]) k++;
    const [a, ca] = stops[k], [b, cb] = stops[k + 1];
    return new THREE.Color(ca).lerp(new THREE.Color(cb), clamp((t - a) / (b - a)));
  };
  const eye = V(0, 0, 0);
  function headAim(p, s, look) {
    if (!look) return [0, 0];
    eye.set(s.x, s.y + BIG * (p.upper.position.y + p.head.position.y), s.z);
    const dx = look[0] - eye.x, dy = look[1] - eye.y, dz = look[2] - eye.z;
    let yaw = Math.atan2(dx, dz) - rad(s.f);
    yaw = Math.atan2(Math.sin(yaw), Math.cos(yaw));
    return [clamp(yaw, -0.95, 0.95), clamp(-Math.atan2(dy, Math.hypot(dx, dz)) * 0.5, -0.3, 0.24)];
  }
  const inward = (a) => 0.42 * smooth((a - 0.5) / 0.3) * (1 - smooth((a - 1.4) / 0.4));   // hands meet in front
  const outward = (a) => 0.42 * smooth((a - 1.8) / 0.6);                                  // a raised arm clears the head
  function setTime(t, snap) {
    let ph = phaseAt(t);
    if (snap) ph = { i: currentMoment(ph), u: 0 };        // reduced motion: only the six still scenes
    people.forEach((p, who) => {
      const s = personAt(who, ph);
      p.root.position.set(s.x, s.y, s.z); p.root.rotation.y = rad(s.f);
      const wide = 1 / Math.sqrt(s.squash);
      p.body.scale.set(BIG * wide, BIG * s.squash, BIG * wide);
      const hipY = lerp(p.hip, 0.14, s.sit);
      p.legs.scale.y = hipY / p.hip; p.upper.position.y = hipY;
      p.lap.position.y = 0.1; p.lap.scale.set(0.6 + 0.4 * s.sit, 0.6 + 0.4 * s.sit, Math.max(0.05, s.sit)); p.lap.visible = s.sit > 0.05;
      p.left.rotation.set(-s.l, 0, 0.2 + 0.1 * s.air - inward(s.l) + outward(s.l));
      p.right.rotation.set(-s.r, 0, -0.2 - 0.1 * s.air + inward(s.r) - outward(s.r));
      const a = headAim(p, s, s.from.look), b = s.to ? headAim(p, s, s.to.look) : a, k = s.k || 0;
      p.head.rotation.set(lerp(a[1], b[1], k), lerp(a[0], b[0], k), 0);
      if (p.pack) {
        const worn = presence(everyone[who].map((m) => m.pack), ph), off = 1 - clamp(worn);
        p.pack.visible = worn > 0.02; p.pack.scale.setScalar(Math.max(0.02, worn));
        p.hung.visible = off > 0.02; p.hung.scale.setScalar(Math.max(0.02, off));
      }
      const ground = s.y > 0.04 && Math.hypot(s.x - RUG.x, s.z - RUG.z) < RUG.r ? 0.056 : 0.03;
      blobs[who].position.set(s.x, ground, s.z);
      blobs[who].scale.setScalar(lerp(0.95, 0.6, s.air)); blobs[who].material.opacity = lerp(0.42, 0.14, s.air);
    });
    const c = chairAt(ph);
    yellowChair.position.set(c.x, c.y, c.z); yellowChair.rotation.y = rad(c.f); yellowChair.scale.set(1, c.squash, 1);
    const cb = blobs[people.length]; cb.position.set(c.x, 0.028, c.z); cb.scale.setScalar(0.95); cb.material.opacity = 0.4 / (1 + c.y);

    for (const { on, m } of props) { const k = presence(on, ph); m.visible = k > 0.02; m.scale.y = Math.max(0.02, k); }
    const story = presence([0, 0, 0, 1, 0, 0], ph);
    storyBook.visible = story > 0.02; storyBook.scale.setScalar(1.05 * Math.max(0.02, story));
    door.rotation.y = -1.25 * presence([1, 0, 0, 0, 0, 1], ph);
    drawBoard(ph);
    hourHand.rotation.z = -((t / 60) % 12) * (Math.PI / 6); minuteHand.rotation.z = -(t % 60) * (Math.PI / 30);

    const day = (t - START) / (END - START);
    const height = rad(lerp(33, 57, Math.sin(Math.PI * clamp(day * 0.94 + 0.03))));
    const swing = rad(lerp(20, 54, day));                  // from square-on to the windows, towards the front
    sun.position.set(-Math.cos(height) * Math.cos(swing) * 18, Math.sin(height) * 18, Math.cos(height) * Math.sin(swing) * 18);
    sun.color.copy(colour([[480, '#ffd0a0'], [560, '#ffe3bf'], [690, '#fff6ea'], [790, '#fff0d8'], [900, '#ffcb96']], t));
    sun.intensity = lerp(3.7, 3.4, Math.sin(Math.PI * day));
    hemi.color.copy(colour([[480, '#e6e6fb'], [700, '#eaf2ff'], [900, '#f0eaf2']], t));
    hemi.intensity = lerp(1.0, 1.2, Math.sin(Math.PI * day));
    glass.color.copy(colour([[480, '#ffe9cf'], [570, '#d6e6ff'], [780, '#cfe2ff'], [900, '#ffe6c8']], t));
    renderer.shadowMap.needsUpdate = true;
  }

  /* ----- Camera: always frames the whole toy ----- */
  const corners = [];
  for (const x of [-5.42, 5.08]) for (const z of [-4.42, 3.68]) corners.push([x, -0.67, z], [x, x < 0 || z < 0 ? 3.6 : 0, z]);
  corners.push([3.5, -1.2, 3], [-3.5, -1.2, 3]);
  const right = V(0, 0, 0), up = V(0, 0, 0), out = V(0, 0, 0), aim = V(0, 0, 0);
  function setView(az, el) {
    out.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
    right.set(Math.cos(az), 0, -Math.sin(az)); up.crossVectors(out, right);
    const tanV = Math.tan(rad(camera.fov / 2)) * 0.985, tanH = tanV * camera.aspect;
    let D = 32, ox = 0, oy = 0;
    for (let n = 0; n < 8; n++) {
      let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
      for (const c of corners) {
        const v = V(...c), depth = D - v.dot(out), x = (v.dot(right) - ox) / depth / tanH, y = (v.dot(up) - oy) / depth / tanV;
        x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      }
      ox += ((x0 + x1) / 2) * D * tanH; oy += ((y0 + y1) / 2) * D * tanV;
      D *= Math.max((x1 - x0) / 2, (y1 - y0) / 2);
    }
    aim.set(0, 0, 0).addScaledVector(right, ox).addScaledVector(up, oy);
    camera.position.copy(aim).addScaledVector(out, D); camera.up.copy(up); camera.lookAt(aim);
  }

  return {
    setTime, setView, bake,
    render: () => renderer.render(scene, camera),
    resize(w, h, ratio) { renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); },
    dispose: () => renderer.dispose(),
  };
}

/* ---------- Controls ---------- */

const clockText = (t) => {
  const h = Math.floor(t / 60), m = String(Math.round(t) % 60).padStart(2, '0');
  return `${((h + 11) % 12) + 1}:${m} ${h < 12 ? 'am' : 'pm'}`;
};

// Playback speed in minutes per second: linger on each moment, then let the hops take their time.
function paceAt(t) {
  const { i, u } = phaseAt(t), next = MOMENTS[i + 1];
  if (!next) return (END - MOMENTS[i].at) / 1.6;
  if (u > 0 || t >= next.at - next.move) return next.move / 3.6;
  return (next.at - next.move - MOMENTS[i].at) / (i ? 2.6 : 0.4);
}

async function start(root) {
  const $ = (s) => root.querySelector(s);
  const canvas = $('.classroom-canvas'), stage = $('.classroom-stage'), range = $('.classroom-range');
  const play = $('.classroom-play'), stops = $('.classroom-stops'), live = $('[data-classroom-live]');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const small = matchMedia('(max-width: 699px)').matches;

  const giveUp = () => { root.classList.remove('is-live'); root.classList.add('is-static'); };
  let world;
  try {
    const [THREE, { RoundedBoxGeometry }] = await Promise.all([
      import('../assets/vendor/three.module.min.js'), import('../assets/vendor/RoundedBoxGeometry.js'),
      document.fonts?.load('800 40px "Bricolage Grotesque"').catch(() => {}),
    ]);
    world = buildScene(THREE, RoundedBoxGeometry, canvas, small);
  } catch (error) {
    giveUp();
    return;
  }

  let time = calm.matches ? 540 : START;       // what is on screen
  let target = time;                           // where a scrub is heading
  let mode = 'still';                          // still, scrub, glide or play
  let glide = null, until = END;
  let az = rad(28), el = rad(small ? 33 : 28), azTo = az, elTo = el, spin = 0, leanX = 0, leanY = 0;
  let shown = -1, moment = -1, ratio = Math.min(devicePixelRatio || 1, 2), slow = 0;
  let onScreen = false, queued = 0, last = 0, viewDirty = true, dead = false, introduced = calm.matches;

  const buttons = MOMENTS.map((m) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'classroom-stop'; b.textContent = clockText(m.at).slice(0, -3);
    b.setAttribute('aria-label', `${clockText(m.at)}, ${m.title}`);
    b.style.setProperty('--at', (m.at - START) / (END - START));
    b.addEventListener('click', () => goTo(m.at));
    stops.append(b);
    return b;
  });

  let speak = 0;
  function showWords() {
    root.dispatchEvent(new CustomEvent('classroom:time', { bubbles: true, detail: { minutes: time } }));
    const t = Math.round(time / 5) * 5, m = currentMoment(phaseAt(time));
    $('.classroom-time').textContent = clockText(t);
    if (mode !== 'scrub') range.value = t;
    range.setAttribute('aria-valuetext', `${clockText(t)}, ${MOMENTS[m].title}`);
    if (m === moment) return;
    const first = moment < 0;
    moment = m;
    $('.classroom-title').textContent = MOMENTS[m].title;
    $('.classroom-text').textContent = MOMENTS[m].text;
    buttons.forEach((b, k) => (k === m ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current')));
    clearTimeout(speak);
    if (!first && introduced) speak = setTimeout(() => { live.textContent = `${MOMENTS[m].title}. ${MOMENTS[m].text}`; }, 700);
  }

  function setMode(next) {
    mode = next;
    const playing = mode === 'play';
    play.classList.toggle('is-playing', playing);
    $('.classroom-play-label').textContent = playing ? 'Pause' : 'Play the day';
    wake();
  }
  function goTo(t) {
    introduced = true;
    if (calm.matches) { time = target = t; setMode('still'); return; }
    glide = { from: time, to: t, p: 0, secs: clamp(Math.abs(t - time) / 22, 0.4, 3.6) };
    setMode('glide');
  }

  function step(dt) {
    if (mode === 'play') {
      if (calm.matches) {                      // no travel: hold each scene, then cut to the next
        glide = (glide || 0) + dt;
        if (glide > 3.2) { glide = 0; const next = MOMENTS.find((m) => m.at > time); next ? (time = next.at) : setMode('still'); }
      } else {
        time = Math.min(until, time + paceAt(time) * dt);
        if (time >= until) { introduced = true; setMode('still'); }
      }
      target = time;
    } else if (mode === 'glide') {
      glide.p = Math.min(1, glide.p + dt / glide.secs);
      time = target = lerp(glide.from, glide.to, lerp(glide.p, smooth(glide.p), 0.6));
      if (glide.p >= 1) setMode('still');
    } else if (time !== target) {
      time = calm.matches ? target : lerp(time, target, 1 - Math.exp(-dt * 11));
      if (Math.abs(time - target) < 0.15) time = target;
    }
    const wantAz = clamp(azTo + spin + leanX, rad(4), rad(64)), wantEl = elTo + leanY;
    const k = calm.matches ? 1 : 1 - Math.exp(-dt * 9);
    if (Math.abs(wantAz - az) + Math.abs(wantEl - el) > 0.0004) { az = lerp(az, wantAz, k); el = lerp(el, wantEl, k); viewDirty = true; }
  }

  function frame(now) {
    queued = 0;
    if (dead || !onScreen || document.hidden) { last = 0; return; }
    const gap = last ? (now - last) / 1000 : 0.016;
    last = now;
    step(Math.min(gap, 0.2));
    const moved = time !== shown;
    if (moved) { world.setTime(time, calm.matches); showWords(); shown = time; }
    if (viewDirty) world.setView(az, el);
    if (moved || viewDirty) {
      // a device that cannot keep up gets fewer pixels
      slow = gap > 0.045 ? slow + 1 : Math.max(0, slow - 1);
      if (slow > 14 && ratio > 1) { ratio = Math.max(1, ratio * 0.75); slow = 0; fit(); }
      world.render();
      if (!root.classList.contains('is-live')) root.classList.add('is-live');
    }
    viewDirty = false;
    const wantAz = clamp(azTo + spin + leanX, rad(4), rad(64));
    if (mode === 'play' || mode === 'glide' || time !== target || Math.abs(wantAz - az) + Math.abs(elTo + leanY - el) > 0.0004) wake();
    else last = 0;
  }
  function wake() { if (!queued && !dead) queued = requestAnimationFrame(frame); }

  function fit() {
    const w = stage.clientWidth, h = stage.clientHeight;
    if (!w || !h) return;
    world.resize(w, h, ratio); viewDirty = true; wake();
  }
  new ResizeObserver(fit).observe(stage);

  new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting; last = 0;
    if (onScreen) wake();
  }, { rootMargin: '80px' }).observe(stage);
  document.addEventListener('visibilitychange', () => { last = 0; wake(); });
  canvas.addEventListener('webglcontextlost', () => { dead = true; root.classList.remove('is-live'); });
  canvas.addEventListener('webglcontextrestored', () => { dead = false; world.bake(); shown = -1; viewDirty = true; wake(); });

  // the opening move, once at least a third of the room is in view
  if (!introduced) {
    const opening = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      opening.disconnect();
      setTimeout(() => { if (!introduced && mode === 'still') { until = 540; setMode('play'); } }, 450);
    }, { threshold: 0.35 });
    opening.observe(stage);
  }

  range.addEventListener('input', () => {
    introduced = true; target = Number(range.value); setMode('scrub');
  });
  range.addEventListener('change', () => { if (mode === 'scrub') setMode('still'); });
  play.addEventListener('click', () => {
    const playing = mode === 'play';
    introduced = true; until = END; glide = 0;
    if (!playing && time >= END - 1) time = target = START;
    setMode(playing ? 'still' : 'play');
  });

  // drag sideways to turn the room; vertical swipes still scroll the page
  let grab = null;
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    grab = { id: e.pointerId, x: e.clientX, az: azTo };
    canvas.setPointerCapture(e.pointerId); canvas.classList.add('is-dragging');
    leanX = leanY = 0;
  });
  canvas.addEventListener('pointermove', (e) => {
    if (grab && grab.id === e.pointerId) {
      azTo = clamp(grab.az - ((e.clientX - grab.x) / stage.clientWidth) * 1.5, rad(6), rad(62)); wake();
    } else if (!grab && e.pointerType === 'mouse' && !calm.matches) {
      const box = stage.getBoundingClientRect();
      leanX = ((e.clientX - box.left) / box.width - 0.5) * 0.09;
      leanY = ((e.clientY - box.top) / box.height - 0.5) * 0.05; wake();
    }
  });
  const letGo = () => { grab = null; canvas.classList.remove('is-dragging'); };
  canvas.addEventListener('pointerup', letGo);
  canvas.addEventListener('pointercancel', letGo);
  canvas.addEventListener('pointerleave', () => { if (!grab) { leanX = leanY = 0; wake(); } });

  fit();
}

const root = document.querySelector('[data-classroom]');
if (root) start(root);

// Pure functions, exported so the choreography can be checked on its own.
export { MOMENTS, BOXES, phaseAt, personAt, chairAt };
