/* The three friends who walk the page with you: Chair, Backpack and Clipboard. Built from code, no model files.
   Backpack is the college student, Chair is the job waiting to be filled, Clipboard is the district that decides.
   Each one is 1 unit tall, stands with its feet at y = 0 and faces +z.
   createFriend(kind) returns { root, pose(state, dt, now) }; js/world.js decides where they are and what they feel. */
import * as THREE from '../assets/vendor/three.module.min.js';
import { RoundedBoxGeometry } from '../assets/vendor/RoundedBoxGeometry.js';

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, k) => a + (b - a) * k;
export const smooth = (k) => { k = clamp(k); return k * k * (3 - 2 * k); };

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const CREAM = '#ffffff', INK = '#14213d', METAL = '#2450a4', MOUTH = '#3a1226', TONGUE = '#ff7d8f';

/* ---------- Shape tools ---------- */

// Collects painted pieces and joins them into one geometry, so a friend costs few draw calls.
class Clay {
  constructor() { this.parts = []; }
  add(geo, color, { pos = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1], matrix, tip } = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    const m = matrix || new THREE.Matrix4().compose(V(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), V(...scale));
    const n = g.attributes.position.count, colors = new Float32Array(n * 3);
    const base = new THREE.Color(color), end = tip ? new THREE.Color(tip) : base, c = new THREE.Color();
    for (let i = 0; i < n; i++) c.lerpColors(base, end, tip ? clamp(g.attributes.position.getY(i)) : 0).toArray(colors, i * 3);
    g.applyMatrix4(m);
    this.parts.push({ g, colors });
    return this;
  }
  mesh(material) {
    const total = this.parts.reduce((sum, { g }) => sum + g.attributes.position.count, 0);
    const position = new Float32Array(total * 3), normal = new Float32Array(total * 3), color = new Float32Array(total * 3);
    let at = 0;
    for (const { g, colors } of this.parts) {
      position.set(g.attributes.position.array, at); normal.set(g.attributes.normal.array, at); color.set(colors, at);
      at += g.attributes.position.array.length;
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(position, 3));
    out.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
    out.setAttribute('color', new THREE.BufferAttribute(color, 3));
    const m = new THREE.Mesh(out, material);
    m.castShadow = true; m.receiveShadow = true;
    return m;
  }
}

// A body is a soft block whose width, depth, squareness and pear shape can be chosen.
// Its front is a known surface, so faces and patches can be laid exactly on top of it.
function makeBody({ cy, ry, rw, rd, m, n, pear, pearD = pear }) {
  const ring = (y) => {
    const ny = clamp((y - cy) / ry, -1, 1), rad = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(ny), m)), 1 / m);
    return { w: rw * rad * (1 - pear * ny), d: rd * rad * (1 - pearD * ny) };
  };
  const z = (x, y) => {
    const { w, d } = ring(y);
    return w < 1e-5 ? 0 : d * Math.pow(Math.max(0, 1 - Math.pow(Math.min(1, Math.abs(x) / w), n)), 1 / n);
  };
  const at = (angle, y) => {                                   // angle 0 looks at the viewer
    const { w, d } = ring(y), s = Math.sin(angle), c = Math.cos(angle);
    const k = 1 / Math.pow(Math.pow(Math.abs(s), n) + Math.pow(Math.abs(c), n), 1 / n);
    return V(s * k * w, y, c * k * d);
  };
  const normalAt = (angle, y) => {
    const e = 0.004;
    return at(angle + 0.02, y).sub(at(angle - 0.02, y)).cross(at(angle, y + e).sub(at(angle, y - e))).normalize();
  };
  const frontNormal = (x, y) => {
    const e = 0.004;
    return V(z(x - e, y) - z(x + e, y), z(x, y - e) - z(x, y + e), 2 * e).normalize();
  };
  const rows = 44, cols = 56, pos = [], idx = [];
  for (let r = 0; r <= rows; r++) for (let c = 0; c < cols; c++) {
    const p = at((c / cols) * Math.PI * 2, cy - ry * Math.cos((r / rows) * Math.PI));
    pos.push(p.x, p.y, p.z);
  }
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const a = r * cols + c, b = r * cols + ((c + 1) % cols);
    idx.push(a, b, a + cols, b, b + cols, a + cols);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx); geo.computeVertexNormals();
  return { geo, z, at, normalAt, frontNormal };
}

// A flat sticker shaped to the front of the body: bellies, muzzles, freckles.
function sticker(body, cx, cy, rx, ry, lift = 0.004, squareness = 2) {
  const pos = [], nor = [], idx = [], rings = 10, seg = 44;
  for (let r = 0; r <= rings; r++) for (let s = 0; s < seg; s++) {
    const a = (s / seg) * Math.PI * 2, k = r / rings, ca = Math.cos(a), sa = Math.sin(a);
    const x = cx + k * rx * Math.sign(ca) * Math.pow(Math.abs(ca), 2 / squareness), y = cy + k * ry * Math.sign(sa) * Math.pow(Math.abs(sa), 2 / squareness);
    const nn = body.frontNormal(x, y);
    pos.push(x + nn.x * lift, y + nn.y * lift, body.z(x, y) + nn.z * lift); nor.push(nn.x, nn.y, nn.z);
  }
  for (let r = 0; r < rings; r++) for (let s = 0; s < seg; s++) {
    const a = r * seg + s, b = r * seg + ((s + 1) % seg);
    idx.push(a, a + seg, b, b, a + seg, b + seg);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setIndex(idx);
  return geo;
}

// A tapering tube through points: horns, tails, arms. ridges adds the rings of a horn.
function tube(points, radii, { ridges = 0, seg = 16, steps = 26 } = {}) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => V(...p))), frames = curve.computeFrenetFrames(steps, false);
  const pos = [], idx = [];
  const radius = (u) => {
    const f = u * (radii.length - 1), i = Math.min(radii.length - 2, Math.floor(f));
    return lerp(radii[i], radii[i + 1], smooth(f - i));
  };
  for (let i = 0; i <= steps; i++) {
    const u = i / steps, c = curve.getPointAt(u);
    const cap = u > 0.94 ? Math.sqrt(Math.max(0, 1 - Math.pow((u - 0.94) / 0.06, 2))) : 1;
    const r = radius(u) * Math.max(0.02, cap) * (1 + (ridges ? 0.11 * Math.abs(Math.sin(u * Math.PI * ridges)) : 0));
    for (let s = 0; s < seg; s++) {
      const a = (s / seg) * Math.PI * 2, q = c.clone().addScaledVector(frames.normals[i], Math.cos(a) * r).addScaledVector(frames.binormals[i], Math.sin(a) * r);
      pos.push(q.x, q.y, q.z);
    }
  }
  for (let i = 0; i < steps; i++) for (let s = 0; s < seg; s++) {
    const a = i * seg + s, b = i * seg + ((s + 1) % seg);
    idx.push(a, b, a + seg, b, b + seg, a + seg);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx); geo.computeVertexNormals();
  return geo;
}

const ball = (r, s = 22) => new THREE.SphereGeometry(r, s, Math.round(s * 0.7));
/* ---------- Skin ---------- */

// Satin toy plastic with a soft light edge.
function skin() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, envMapIntensity: 0.5 });
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `
      float edge = pow( 1.0 - clamp( dot( normal, normalize( vViewPosition ) ), 0.0, 1.0 ), 2.6 );
      outgoingLight += diffuseColor.rgb * edge * 0.42 * ( 0.45 + 0.55 * normal.y );
      #include <opaque_fragment>`);
  };
  return m;
}

/* ---------- The three friends ---------- */

const CAST = {
  // Backpack: round shoulders, a front pocket, sneakers and a pencil that never got put away.
  pack: {
    color: '#3f7ff2', dark: '#2a5fc7', light: '#8db6ff', phase: 0,
    body: { cy: 0.535, ry: 0.4, rw: 0.345, rd: 0.25, m: 3.3, n: 2.9, pear: 0.1 },
    eyes: [{ x: -0.125, y: 0.68, r: 0.112, sink: 0.34, iris: '#17408b' }, { x: 0.125, y: 0.68, r: 0.112, sink: 0.34, iris: '#17408b' }],
    mouth: { y: 0.535, w: 0.135, teeth: [], tooth: 0.03 },
    arm: { y: 0.55, x: 0.33, len: 0.25, r: 0.05 }, hip: 0.2,
    leg(c, side) {                                             // sneakers
      c.add(tube([[0, 0.08, 0], [0, 0, 0], [0, -0.1, 0]], [0.062, 0.058, 0.055]), '#2a5fc7');
      c.add(new RoundedBoxGeometry(0.19, 0.05, 0.3, 3, 0.024), '#ffffff', { pos: [0, -0.175, 0.05] });
      c.add(ball(1), '#ff6f59', { pos: [0, -0.118, 0.03], scale: [0.088, 0.075, 0.12] });
      c.add(ball(1), '#ffffff', { pos: [0, -0.14, 0.135], scale: [0.08, 0.045, 0.06] });
      for (const z of [0.06, 0.1]) c.add(new THREE.CapsuleGeometry(0.009, 0.07, 4, 8), '#ffffff', { pos: [0, -0.052 - (z - 0.06) * 0.7, z], rot: [0, 0, Math.PI / 2] });
    },
    legX: 0.155,
    details(clay, body, c) {
      // pocket with a yellow zip, a flap seam and a loop on top
      clay.add(new RoundedBoxGeometry(0.47, 0.235, 0.16, 5, 0.07), c.dark, { pos: [0, 0.315, 0.235] });
      clay.add(new THREE.CapsuleGeometry(0.0115, 0.33, 4, 10), '#ffc93c', { pos: [0, 0.385, 0.312], rot: [0, 0, Math.PI / 2] });
      clay.add(tube([[0.15, 0.385, 0.318], [0.156, 0.35, 0.325], [0.15, 0.318, 0.322]], [0.012, 0.014, 0.019]), '#ffc93c');
      clay.add(sticker(body, 0, 0.845, 0.215, 0.011, 0.01, 4), c.dark);
      clay.add(new THREE.TorusGeometry(0.075, 0.021, 10, 24, Math.PI), c.dark, { pos: [0, 0.925, -0.03] });
      for (const s of [-1, 1]) {
        clay.add(tube([[s * 0.2, 0.9, -0.12], [s * 0.36, 0.76, -0.17], [s * 0.38, 0.5, -0.18], [s * 0.27, 0.26, -0.2]], [0.032, 0.036, 0.034, 0.03]), c.light);
        clay.add(new RoundedBoxGeometry(0.075, 0.2, 0.2, 4, 0.034), c.dark, { pos: [s * 0.335, 0.3, 0] });
      }
      // the pencil
      const tilt = -0.3, at = (y) => [0.2 + Math.sin(-tilt) * y, 0.86 + Math.cos(tilt) * y, -0.02];
      clay.add(new THREE.CylinderGeometry(0.031, 0.031, 0.24, 6), '#ffc93c', { pos: at(0.06), rot: [0, 0, tilt] });
      clay.add(new THREE.ConeGeometry(0.031, 0.07, 6), '#ffe2bd', { pos: at(0.215), rot: [0, 0, tilt] });
      clay.add(new THREE.ConeGeometry(0.0125, 0.03, 6), INK, { pos: at(0.24), rot: [0, 0, tilt] });
    },
    brow: { w: 0.075, y: 0.12, color: '#173b86' },
  },
  // Chair: the little yellow classroom chair from the logo, with its face on the backrest.
  chair: {
    color: '#ffc93c', dark: '#eda91c', light: '#ffe08a', phase: 2.1,
    body: { cy: 0.735, ry: 0.225, rw: 0.375, rd: 0.082, m: 4.2, n: 3.2, pear: 0 },
    eyes: [{ x: -0.13, y: 0.785, r: 0.092, sink: 0.12, iris: '#7a4a12' }, { x: 0.13, y: 0.785, r: 0.092, sink: 0.12, iris: '#7a4a12' }],
    mouth: { y: 0.668, w: 0.125, teeth: [], tooth: 0.03 },
    arm: { y: 0.67, x: 0.365, len: 0.22, r: 0.042 }, hip: 0.4,
    leg(c, side) {                                             // a front and a back leg that swing together
      for (const [z0, z1] of [[0.2, 0.3], [-0.12, -0.2]]) {
        c.add(tube([[0, 0.03, z0], [side * 0.015, -0.16, (z0 + z1) / 2], [side * 0.045, -0.365, z1]], [0.027, 0.027, 0.026]), METAL);
        c.add(ball(1), INK, { pos: [side * 0.047, -0.37, z1], scale: [0.043, 0.032, 0.043] });
      }
    },
    legX: 0.255,
    details(clay, body, c) {
      clay.add(sticker(body, 0, 0.918, 0.088, 0.014, 0.006, 4), INK);              // the handle slot
      clay.add(new RoundedBoxGeometry(0.72, 0.085, 0.6, 5, 0.042), c.color, { pos: [0, 0.415, 0.16] });
      clay.add(new RoundedBoxGeometry(0.62, 0.03, 0.5, 4, 0.014), c.light, { pos: [0, 0.452, 0.165] });
      for (const s of [-1, 1]) clay.add(tube([[s * 0.255, 0.4, -0.12], [s * 0.262, 0.5, -0.115], [s * 0.25, 0.7, -0.075]], [0.028, 0.028, 0.027]), METAL);
    },
    brow: { w: 0.062, y: 0.1, color: '#a8690a' },
  },
  // Clipboard: tall, thin and careful, with reading glasses and a list half ticked.
  board: {
    color: '#ff7f6b', dark: '#ffffff', light: '#ffffff', phase: 4.2,
    body: { cy: 0.525, ry: 0.42, rw: 0.325, rd: 0.05, m: 8, n: 5, pear: 0 },
    eyes: [{ x: -0.115, y: 0.735, r: 0.084, sink: 0.1, iris: '#0f7a63' }, { x: 0.115, y: 0.735, r: 0.084, sink: 0.1, iris: '#0f7a63' }],
    mouth: { y: 0.595, w: 0.115, teeth: [], tooth: 0.03 },
    arm: { y: 0.52, x: 0.33, len: 0.25, r: 0.04 }, hip: 0.2,
    leg(c) {                                                   // polished shoes
      c.add(tube([[0, 0, -0.02], [0, -0.07, -0.01], [0, -0.13, 0]], [0.03, 0.033, 0.034]), '#ff7f6b');
      c.add(ball(1), INK, { pos: [0, -0.153, 0.05], scale: [0.072, 0.052, 0.125] });
      c.add(new RoundedBoxGeometry(0.14, 0.026, 0.25, 3, 0.012), '#ffffff', { pos: [0, -0.187, 0.05] });
    },
    legX: 0.14,
    details(clay, body, c) {
      clay.add(sticker(body, 0, 0.525, 0.278, 0.365, 0.004, 14), '#ffffff');        // the paper
      clay.add(new RoundedBoxGeometry(0.27, 0.075, 0.13, 4, 0.03), METAL, { pos: [0, 0.945, 0.02] });
      clay.add(new THREE.TorusGeometry(0.05, 0.017, 10, 22), METAL, { pos: [0, 0.985, 0.01] });
      [[0.44, 1], [0.345, 1], [0.25, 0]].forEach(([y, done], k) => {               // the list
        clay.add(sticker(body, -0.185, y, 0.033, 0.033, 0.008, 6), done ? '#1f9d7f' : '#c7d3ea');
        if (done) { clay.add(new THREE.CapsuleGeometry(0.006, 0.02, 3, 6), '#ffffff', { pos: [-0.197, y - 0.004, 0.064], rot: [0, 0, 0.75] }); clay.add(new THREE.CapsuleGeometry(0.006, 0.036, 3, 6), '#ffffff', { pos: [-0.177, y + 0.003, 0.064], rot: [0, 0, -0.65] }); }
        clay.add(sticker(body, [0.045, 0.02, 0.055][k], y, [0.165, 0.14, 0.175][k], 0.011, 0.008, 4), '#9db3dc');
      });
      for (const s of [-1, 1]) clay.add(new THREE.TorusGeometry(0.1, 0.0125, 10, 36), INK, { pos: [s * 0.115, 0.735, 0.105] });
      clay.add(new THREE.CapsuleGeometry(0.011, 0.02, 4, 8), INK, { pos: [0, 0.742, 0.112], rot: [0, 0, Math.PI / 2] });
    },
    lid: '#ffb3a6', brow: { w: 0.062, y: 0.108, color: INK },
  },
};

/* ---------- Moods: numbers that the face and arms ease towards ---------- */
// lid 0 wide open, 1 shut. low: lower lid. brow: height, tilt: worried (+) or cross (-). mw, mh, mc: mouth width, opening, smile.
const MOODS = {
  calm:      { lid: 0.27, low: 0.08, brow: 0, tilt: 0.02, mw: 0.72, mh: 0.012, mc: 0.05, grit: 0, armL: 0.3, armR: 0.3, pupil: 1, ear: 0, lean: 0 },
  happy:     { lid: 0.14, low: 0.36, brow: 0.35, tilt: 0.1, mw: 1, mh: 0.115, mc: 0.062, grit: 0, armL: 1.0, armR: 1.0, pupil: 1.12, ear: 0.25, lean: 0 },
  effort:    { lid: 0.42, low: 0.34, brow: -0.55, tilt: -0.34, mw: 0.92, mh: 0.062, mc: -0.012, grit: 1, armL: 0.9, armR: 0.9, pupil: 0.82, ear: -0.35, lean: 0.06 },
  surprised: { lid: 0, low: 0, brow: 0.9, tilt: 0.16, mw: 0.42, mh: 0.105, mc: -0.012, grit: 0, armL: 1.5, armR: 1.5, pupil: 0.7, ear: 0.5, lean: -0.05 },
  sleepy:    { lid: 0.7, low: 0.12, brow: -0.1, tilt: 0.14, mw: 0.36, mh: 0.022, mc: 0.014, grit: 0, armL: 0.12, armR: 0.12, pupil: 1, ear: -0.6, lean: 0.03 },
  look:      { lid: 0.1, low: 0.04, brow: 0.5, tilt: 0.06, mw: 0.5, mh: 0.02, mc: 0.022, grit: 0, armL: 0.42, armR: 0.42, pupil: 1.15, ear: 0.3, lean: 0.04 },
};
const FACE = Object.keys(MOODS.calm);

/* ---------- Assembly ---------- */

const shared = {};
export function createFriend(kind) {
  const cast = CAST[kind], body = makeBody(cast.body);
  shared.skin ||= skin();
  shared.gloss ||= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.16, envMapIntensity: 0.7 });
  shared.flat ||= new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, side: THREE.DoubleSide });

  const root = new THREE.Group(), spin = new THREE.Group(), stand = new THREE.Group(), torso = new THREE.Group();
  root.add(spin); spin.add(stand); stand.add(torso);
  spin.position.y = 0.5; stand.position.y = -0.5;            // rolls turn around the middle of the body

  const clay = new Clay();
  clay.add(body.geo, cast.color);
  cast.details(clay, body, cast);
  torso.add(clay.mesh(shared.skin));

  /* arms: mittens with three fingers and a thumb, turning at the shoulder */
  const arms = [-1, 1].map((side) => {
    const { y, x, len, r } = cast.arm, c = new Clay();
    c.add(tube([[0, 0.03, 0], [0.012, -len * 0.35, 0], [0.014, -len * 0.75, 0.012], [0, -len, 0.03]], [r * 1.12, r, r * 0.92, r]), cast.color);
    c.add(ball(1), cast.color, { pos: [0, -len - 0.01, 0.034], scale: [r * 1.32, r * 1.22, r * 1.12] });
    for (let k = -1; k <= 1; k++) c.add(ball(1, 14), k ? cast.color : cast.color, { pos: [k * r * 0.82, -len - r * 1.12 + Math.abs(k) * 0.012, 0.05], rot: [0, 0, k * 0.35], scale: [r * 0.5, r * 0.78, r * 0.56] });
    c.add(ball(1, 14), cast.color, { pos: [-r * 1.15, -len + 0.01, 0.06], rot: [0, 0, -0.9], scale: [r * 0.46, r * 0.72, r * 0.5] });
    const flip = new THREE.Group(), g = new THREE.Group();
    flip.scale.x = side; flip.position.set(side * (x - 0.03), y, 0.03);
    g.add(c.mesh(shared.skin)); flip.add(g); torso.add(flip);
    return g;
  });

  /* legs stay on the ground while the body squashes above them */
  const hip = cast.hip;
  const legs = [-1, 1].map((side) => {
    const c = new Clay(), g = new THREE.Group();
    cast.leg(c, side);
    g.position.set(side * cast.legX, hip, kind === 'pack' ? 0.02 : kind === 'board' ? -0.005 : 0); g.rotation.y = kind === 'chair' ? 0 : side * 0.18;
    g.add(c.mesh(shared.skin)); stand.add(g);
    return g;
  });

  /* eyes: ball, lids that roll over it, a glint that stays put */
  const lidColor = cast.lid || cast.dark;
  const eyes = cast.eyes.map((e, i) => {
    const g = new THREE.Group(), n = body.frontNormal(e.x, e.y);
    g.position.set(e.x, e.y, body.z(e.x, e.y)).addScaledVector(n, -e.r * e.sink);
    g.rotation.y = Math.atan2(n.x, n.z) * 0.45; g.scale.setScalar(e.r);
    const eyeball = new Clay(), look = new THREE.Group();
    eyeball.add(ball(1, 34), '#ffffff');
    const cap = (radius, angle) => new THREE.SphereGeometry(radius, 34, 10, 0, 6.2832, 0, angle).rotateX(Math.PI / 2);
    eyeball.add(cap(1.006, 0.66), INK).add(cap(1.011, 0.6), e.iris);
    const ballMesh = eyeball.mesh(shared.gloss); ballMesh.castShadow = false;
    const pupil = new Clay().add(cap(1.018, 0.36), '#17111f').mesh(shared.gloss); pupil.castShadow = false; pupil.receiveShadow = false;
    look.add(ballMesh, pupil);
    const glint = new THREE.Mesh(new Clay().add(cap(1.03, 0.15), '#ffffff', { rot: [-0.42, -0.42, 0] }).add(cap(1.03, 0.07), '#ffffff', { rot: [0.3, 0.36, 0] }).mesh(shared.flat).geometry, shared.flat);
    const half = () => new THREE.SphereGeometry(1.075, 34, 14, 0, 6.2832, 0, Math.PI / 2);
    const upper = new Clay().add(half(), lidColor).add(new THREE.TorusGeometry(1.06, 0.05, 8, 40).rotateX(Math.PI / 2), cast.brow.color).mesh(shared.skin);
    const lower = new Clay().add(half().rotateX(Math.PI), lidColor).mesh(shared.skin);
    upper.castShadow = lower.castShadow = false;
    // eyebrow: one rounded bar
    const brow = new THREE.Group(), side = Math.sign(e.x);
    const b = new Clay().add(new THREE.CapsuleGeometry(0.13, (cast.brow.w / e.r) * 1.15, 6, 14), cast.brow.color, { rot: [0, 0, Math.PI / 2], scale: [1, 1, 0.7] });
    brow.add(b.mesh(shared.skin)); brow.position.set(0, 1.1, 0.42);
    g.add(look, glint, upper, lower, brow);
    torso.add(g);
    return { g, look, pupil, upper, lower, brow, side, i };
  });

  /* mouth: a small grid laid on the body, redrawn as the mood changes */
  const COLS = 26;
  const strip = (color, quads) => {
    const geo = new THREE.BufferGeometry(), count = quads ? quads * 4 : (COLS + 1) * 2, idx = [];
    if (quads) for (let q = 0; q < quads; q++) idx.push(q * 4, q * 4 + 1, q * 4 + 2, q * 4 + 1, q * 4 + 3, q * 4 + 2);
    else for (let i = 0; i < COLS; i++) idx.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 2, i * 2 + 3, i * 2 + 1);
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    const col = new Float32Array(count * 3), c = new THREE.Color(color);
    for (let i = 0; i < count; i++) c.toArray(col, i * 3);
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setIndex(idx);
    const m = new THREE.Mesh(geo, shared.flat); m.frustumCulled = false; torso.add(m);
    return m;
  };
  const hole = strip(MOUTH), tongue = strip(TONGUE), grit = strip(CREAM, 6);
  const teeth = cast.mouth.teeth.map(() => {
    const t = new Clay().add(new THREE.CapsuleGeometry(0.5, 0.5, 6, 14), CREAM, { scale: [0.8, 0.9, 0.5] }).mesh(shared.gloss);
    t.castShadow = false; torso.add(t); return t;
  });
  const lift = kind === 'chair' ? 0.02 : 0.012;
  function drawMouth(f) {
    const { y: my, w } = cast.mouth, W = w * f.mw, bow = (u) => Math.sqrt(Math.max(0, 1 - u * u));
    const top = (u) => my + f.mc * u * u * (0.5 + f.mw * 0.5), bottom = (u) => top(u) - (0.017 + f.mh) * Math.pow(bow(u), 0.8) - 0.0005;
    const put = (mesh, i, x, y, off) => mesh.geometry.attributes.position.setXYZ(i, x, y, body.z(x, y) + off);
    for (let i = 0; i <= COLS; i++) {
      const u = -Math.cos((i / COLS) * Math.PI), x = u * W;
      put(hole, i * 2, x, top(u) + 0.004 * bow(u), lift); put(hole, i * 2 + 1, x, bottom(u), lift);
      const tu = u * 0.72, low = bottom(tu) + 0.007, high = Math.min(top(tu) - 0.012, low + f.mh * (0.44 * bow(u)) * (1 - f.grit));
      put(tongue, i * 2, tu * W, Math.max(low, high), lift + 0.003); put(tongue, i * 2 + 1, tu * W, low, lift + 0.003);
    }
    for (let q = 0; q < 6; q++) {
      const a = -0.86 + q * 0.29, b = a + 0.262, on = f.grit;
      const y = (u, k) => lerp(bottom(u) + 0.009, top(u) - 0.006, 0.5 + (k - 0.5) * on);
      put(grit, q * 4, a * W, y(a, 1), lift + 0.004); put(grit, q * 4 + 1, a * W, y(a, 0), lift + 0.004);
      put(grit, q * 4 + 2, b * W, y(b, 1), lift + 0.004); put(grit, q * 4 + 3, b * W, y(b, 0), lift + 0.004);
    }
    grit.visible = f.grit > 0.25; tongue.visible = f.mh > 0.03 && f.grit < 0.8;
    for (const m of [hole, tongue, grit]) m.geometry.attributes.position.needsUpdate = true;
    teeth.forEach((t, k) => {
      const u = cast.mouth.teeth[k], size = cast.mouth.tooth * (1 - f.grit * 0.98), x = u * W, up = cast.mouth.up;
      const y = up ? bottom(u) + size * 0.42 : top(u) - size * 0.42;
      t.position.set(x, y, body.z(x, y) + lift + 0.002); t.scale.setScalar(Math.max(0.001, size)); t.visible = size > 0.004;
    });
  }

  /* ----- pose ----- */
  const f = { ...MOODS.calm }, want = { ...MOODS.calm };
  const eye = { x: 0, y: 0 };
  let blinkAt = 1.2 + Math.random() * 2, blink = 0, mouthKey = '', turn = 0;
  const phase = cast.phase;

  /* state: { rotY, rotZ, roll, squash, air, walk, stride, mood, armL, armR, reach, gazeX, gazeY, life }
     roll: turns around the middle. walk: distance walked in body heights. stride: 0 to 1, how much the legs swing.
     armL, armR: 0 hangs, 3 straight up. reach: arms swing forward. gazeX, gazeY: -1 to 1. life: 0 to 1, breathing. */
  function pose(state, dt, now) {
    const mood = MOODS[state.mood] || MOODS.calm, ease = dt >= 1 ? 1 : 1 - Math.exp(-dt * 11);
    Object.assign(want, mood);
    if (state.armL != null) want.armL = state.armL;
    if (state.armR != null) want.armR = state.armR;
    for (const key of FACE) f[key] = lerp(f[key], want[key], key.startsWith('arm') && state.stiff ? 1 : ease);

    const life = state.life ?? 1, breath = Math.sin(now * 2.1 + phase) * life;
    const roll = state.roll || 0, air = state.air || 0, stride = state.stride || 0, step = (state.walk || 0) * 9;
    const tuck = state.tuck || 0;

    root.rotation.set(state.tilt || 0, state.rotY || 0, state.rotZ || 0);
    spin.rotation.z = roll;
    const squash = (state.squash ?? 1) * (1 + 0.012 * breath), wide = 1 / Math.sqrt(Math.max(0.3, squash));
    torso.scale.set(wide, squash, wide);
    torso.position.y = 0.1 * (squash - 1) * -1 + stride * 0.02 * Math.abs(Math.sin(step));
    torso.rotation.z = stride * 0.13 * Math.sin(step) + 0.012 * breath * (kind === 'chair' ? -1 : 1);
    torso.rotation.x = f.lean + (state.lean || 0);
    turn = lerp(turn, (state.gazeX || 0) * 0.3 * (1 - tuck), ease * 0.6); torso.rotation.y = turn;

    legs.forEach((leg, i) => {
      const s = i ? 1 : -1;
      leg.rotation.x = -stride * (kind === 'chair' ? 0.24 : 0.75) * Math.sin(step + (i ? Math.PI : 0)) + air * 0.5 * (i ? 1 : -0.6) - tuck * (kind === 'chair' ? 0.35 : 1.1);
      leg.position.y = hip + stride * 0.05 * Math.max(0, Math.cos(step + (i ? Math.PI : 0))) + tuck * 0.07;
      leg.rotation.z = s * air * 0.22;
    });
    arms.forEach((arm, i) => {
      const raise = i ? f.armR : f.armL;
      arm.rotation.z = lerp(raise + 0.03 * breath + stride * 0.18 * Math.sin(step + i * 2), 0.55, tuck);
      arm.rotation.x = -(state.reach || 0) - tuck * 1.25 + stride * 0.4 * Math.sin(step + (i ? 0 : Math.PI)) * (raise > 2 ? 0 : 1);
    });
    /* blink now and then; look towards the target */
    if (now > blinkAt) { blink = 1; blinkAt = now + (Math.random() < 0.2 ? 0.28 : 2.2 + Math.random() * 3.4); }
    blink = Math.max(0, blink - dt * 6.5);
    const shut = blink > 0 ? Math.sin(Math.PI * clamp(blink)) : 0;
    const follow = dt >= 1 ? 1 : 1 - Math.exp(-dt * 14);
    eye.x = lerp(eye.x, clamp(state.gazeX || 0, -1, 1), follow); eye.y = lerp(eye.y, clamp(state.gazeY || 0, -1, 1), follow);
    for (const e of eyes) {
      const lid = lerp(f.lid, 1, shut), low = lerp(f.low, 0.55, shut);
      e.look.rotation.set(-eye.y * 0.5, eye.x * 0.6 - e.g.rotation.y * 0.6, 0);
      e.pupil.scale.setScalar(1); e.pupil.scale.x = e.pupil.scale.y = f.pupil;
      e.upper.rotation.set(lerp(-1.15, 1.02, lid) - eye.y * 0.12 * (1 - shut), 0, 0);
      e.upper.rotation.z = (e.side || 0) * -f.tilt * 0.9;
      e.lower.rotation.x = lerp(1.1, -0.62, low);
      e.brow.position.y = 1.02 + 0.3 * f.brow - 0.28 * shut * 0.5; e.brow.rotation.z = -(e.side || 0.25) * f.tilt * 1.3; e.brow.rotation.x = -0.15;
    }
    const key = [f.mw, f.mh, f.mc, f.grit].map((v) => v.toFixed(3)).join();
    if (key !== mouthKey) { mouthKey = key; drawMouth(f); }
    return blink > 0;
  }
  drawMouth(f);
  return { kind, root, pose, get nextBlink() { return blinkAt; } };
}
