/* The world: one see-through 3D canvas behind the whole page, where Backpack, Chair and Clipboard live.
   Sections: light > toy box > the opening (a student gets ready to be hired) > travelling > the loop.
   One world unit is one CSS pixel at z = 0, so every [data-slot] in the page can be drawn into exactly. */
import * as THREE from '../assets/vendor/three.module.min.js';
import { RoundedBoxGeometry } from '../assets/vendor/RoundedBoxGeometry.js';
import { createFriend, clamp, lerp, smooth } from './friends.js';

const CORAL = 0xff7f6b, YELLOW = 0xffc93c, BLUE = 0x3f7ff2, NAVY = 0x17408b, INK = 0x14213d, WHITE = 0xffffff, MINT = 0xbdeed8, SKY = 0xcfe5ff, GREEN = 0x1f9d7f, WOOD = 0xe0a765;
const KINDS = ['pack', 'chair', 'board'];
const FOV = 28, TAU = Math.PI * 2;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const span = (v, a, b) => clamp((v - a) / (b - a));
const bell = (q) => Math.sin(Math.PI * clamp(q));
// What is left of a bump some time after it happened: 1 at the hit, wobbling to 0.
const wobble = (u) => (u <= 0 ? 0 : Math.exp(-3.4 * u) * Math.cos(9 * u));

/* ---------- Light ---------- */

export function studio(renderer, scene) {
  // Khronos neutral tone mapping: keeps the brand colours true and only rolls off highlights.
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
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;

  const room = new THREE.Scene();                  // soft boxes that give the toys their sheen
  room.background = new THREE.Color('#a2a7b4');
  const panel = (color, power, pos, size) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(...size), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power) }));
    m.position.set(...pos); room.add(m);
  };
  panel('#ffffff', 5, [0, 9, 1], [9, 0.2, 9]);
  panel('#fff3e2', 4, [-9, 4, 6], [0.2, 6, 6]);
  panel('#e2ebff', 3, [8, 3, 5], [0.2, 5, 7]);
  panel('#d3dbea', 1, [0, -6, 0], [16, 0.2, 16]);
  const bake = () => { const pmrem = new THREE.PMREMGenerator(renderer); scene.environment = pmrem.fromScene(room, 0.03).texture; pmrem.dispose(); };
  bake();

  const hemi = new THREE.HemisphereLight('#ffffff', '#bfcbe2', 1.25);
  const sun = new THREE.DirectionalLight('#fff8ee', 2.5), fill = new THREE.DirectionalLight('#eef0ff', 0.7);
  sun.position.set(-520, 1050, 1000); fill.position.set(900, 200, 900);
  sun.castShadow = true;
  scene.add(hemi, sun, sun.target, fill);
  for (const l of [hemi, sun, fill]) l.layers.enableAll();
  return { sun, bake };
}

/* ---------- Toy box: what js/props.js builds with ---------- */

export function toyBox() {
  const mats = new Map(), boxes = new Map();
  return {
    CORAL, YELLOW, BLUE, NAVY, INK, WHITE, MINT, SKY, GREEN, WOOD,
    mat(hex) {
      if (!mats.has(hex)) mats.set(hex, new THREE.MeshStandardMaterial({ color: hex, roughness: 0.46, envMapIntensity: 0.45 }));
      return mats.get(hex);
    },
    box(w, h, d, r = 0.12) {
      const key = [w, h, d, r].join();
      if (!boxes.has(key)) boxes.set(key, new RoundedBoxGeometry(w, h, d, 4, Math.min(r, w / 2.01, h / 2.01, d / 2.01)));
      return boxes.get(key);
    },
  };
}

const dress = (group) => group.traverse((o) => {
  if (o.isMesh && o.material.isMeshStandardMaterial && !o.material.transparent) { o.castShadow = true; o.receiveShadow = true; }
});

/* ---------- The opening: the three friends put a student's file together ----------
   Everything is a function of p, the scroll progress of the section, so it runs both ways. */

// When each thing hits. The friends flinch at the same moments.
const HIT = { slab: 0.28, bar: 0.505, head: 0.558, picture: 0.598, button: 0.668, card0: 0.69, card1: 0.715, card2: 0.74 };
const LEVER = 0.762, CLICK = 0.822, SWING = 0.89;
const FLINCH = [[HIT.slab, 1], [HIT.bar, 0.5], [HIT.head, 0.6], [HIT.picture, 0.85], [HIT.button, 0.35], [HIT.card0, 0.3], [HIT.card1, 0.3], [HIT.card2, 0.3]];
const BOARD = { w: 7.7, h: 6.1, y: 3.4, z: 0.36 };    // z is the front of the white face
const TOP = BOARD.y + BOARD.h / 2;
const SCREEN = { x: 1.93, y: 3.72, w: 3.2, h: 3.1, d: 0.44 };

// Each friend's path: [p, position and feeling at p, how it gets there from the row before].
// Units are the slot's own; the floor is y = 0. L and R are the sides, OFF is out of the window.
function script({ L, R, OFF, end }) {
  const up = { armL: 2.75, armR: 2.75 };
  return {
    pack: [
      [0.00, { x: L + 0.7, z: 2.2, rotY: 0.35, mood: 'happy' }],
      [0.20, { x: L + 0.7, z: 2.2, rotY: 0.55, mood: 'look', look: [0, 9, 0] }],
      [0.272, { x: L + 0.7, z: 2.2, rotY: 0.6, mood: 'surprised', look: [0, 6, 0] }],
      [0.30, { x: L + 0.7, z: 2.2, rotY: 0.6, mood: 'surprised', look: [0, 3, 0] }],
      [0.335, { x: L + 1.3, z: 2.0, rotY: 1.0, mood: 'look', look: [0, 3.4, 0] }, 'walk'],
      [0.385, { x: L + 1.3, z: 2.0, rotY: 0.85, mood: 'look', look: [0, 4.5, 0] }],
      [0.44, { x: OFF, z: 3.2, rotY: 1.3, mood: 'happy' }, 'walk'],
      [0.462, { x: OFF + 1.8, z: 2.5, rotY: -0.8, mood: 'effort', ...up }],
      [0.53, { x: -0.9, z: 2.4, rotY: -0.25, mood: 'effort', ...up }, 'walk'],
      [0.558, { x: -0.9, z: 2.4, rotY: -0.15, mood: 'happy', armL: 2.4, armR: 2.4, look: [-1.7, 4.5, 0] }, 'throw'],
      [0.60, { x: -2.5, z: 2.2, rotY: 0.5, mood: 'surprised', ...up, look: [2, 5, 2] }, 'walk'],
      [0.64, { x: -2.5, z: 2.2, rotY: 0.15, mood: 'effort', ...up }],
      [0.668, { x: -2.5, z: 2.2, rotY: 0.1, mood: 'happy', armL: 2.2, armR: 2.2 }, 'throw'],
      [0.69, { x: -2.5, z: 2.2, rotY: 0.4, mood: 'happy' }],
      [0.735, { x: L, z: 0.95, rotY: 0.75, mood: 'look', look: [-4, 3, 0] }, 'walk'],
      [0.745, { x: L, z: 0.95, rotY: 0.7, mood: 'effort', armR: 2.5, armL: 0.5 }],
      [0.765, { x: L, z: 0.95, rotY: 0.6, mood: 'happy', armR: 1.2, armL: 1 }],
      [0.815, { x: L, z: 0.95, rotY: 0.35, mood: 'look', look: [-2, 2, 1] }],
      [0.85, { x: L, z: 0.95, rotY: 0.2, mood: 'happy', ...up }, 'jump'],
      [0.875, { x: L, z: 0.95, rotY: 0.2, mood: 'happy' }],
      [0.945, { ...end[0], rotY: 0.2, mood: 'happy', ...up }, 'leap'],
      [0.985, { ...end[0], rotY: 0.12, mood: 'happy' }],
    ],
    chair: [
      [0.00, { x: R - 0.6, z: 1.9, rotY: -0.3, mood: 'calm' }],
      [0.21, { x: R - 0.6, z: 1.9, rotY: -0.5, mood: 'look', look: [0, 9, 0] }],
      [0.272, { x: R - 0.6, z: 1.9, rotY: -0.5, mood: 'surprised', look: [0, 6, 0] }],
      [0.295, { x: R - 0.6, z: 1.9, rotY: -0.6, mood: 'surprised' }],
      [0.332, { x: 1.5, y: TOP, z: 0, rotY: -0.1, mood: 'look', lean: 0.42, look: [0.8, 1, 4] }, 'leap'],
      [0.375, { x: 1.5, y: TOP, z: 0, rotY: 0.15, mood: 'look', lean: 0.42, look: [-1.5, 1, 4] }],
      [0.402, { x: R - 0.6, z: 1.9, rotY: 0.9, mood: 'happy' }, 'leap'],
      [0.42, { x: OFF, z: 2, rotY: 1.2, mood: 'happy' }, 'walk'],
      [0.422, { x: OFF + 3, z: 2.7, rotY: -0.8, mood: 'effort', ...up }],
      [0.478, { x: 0.6, z: 2.7, rotY: -0.25, mood: 'effort', ...up }, 'walk'],
      [0.505, { x: 0.6, z: 2.7, rotY: 0, mood: 'happy', armL: 2.4, armR: 2.4, look: [0, 6, 0] }, 'throw'],
      [0.55, { x: OFF, z: 3.4, rotY: 1.2, mood: 'happy' }, 'walk'],
      [0.595, { x: OFF + 1, z: 1.9, rotY: -0.8, mood: 'effort', ...up }],
      [0.655, { x: R - 0.1, z: 1.7, rotY: -0.45, mood: 'effort', ...up }, 'walk'],
      [0.68, { x: R - 0.1, z: 1.7, rotY: -0.45, mood: 'effort', ...up }, 'throw'],
      [0.706, { x: R - 0.1, z: 1.7, rotY: -0.45, mood: 'effort', ...up }, 'throw'],
      [0.732, { x: R - 0.1, z: 1.7, rotY: -0.4, mood: 'happy', armL: 2.2, armR: 2.2 }, 'throw'],
      [0.765, { x: R - 0.1, z: 1.7, rotY: -0.3, mood: 'surprised', look: [0, 6.5, 1] }],
      [0.815, { x: R - 0.1, z: 1.7, rotY: -0.35, mood: 'look', look: [-2, 2, 1] }],
      [0.855, { x: R - 0.1, z: 1.7, rotY: -0.2, mood: 'happy', ...up }, 'jump'],
      [0.88, { x: R - 0.1, z: 1.7, rotY: -0.2, mood: 'happy' }],
      [0.95, { ...end[1], rotY: -0.2, mood: 'happy', ...up }, 'leap'],
      [0.985, { ...end[1], rotY: -0.15, mood: 'happy' }],
    ],
    board: [
      [0.00, { x: 0.5, z: 3.1, rotY: 0, mood: 'happy' }],
      [0.215, { x: 0.5, z: 3.1, rotY: 0.2, mood: 'look', look: [0, 9, 0] }],
      [0.272, { x: 0.5, z: 3.1, rotY: 0.2, mood: 'surprised', look: [0, 6, 0] }],
      [0.298, { x: 0.5, z: 3.1, rotY: 0.2, mood: 'surprised' }],
      [0.33, { x: -0.5, z: 1.9, rotY: 2.75, mood: 'look', armR: 1.9, look: [0, 4, 0] }, 'walk'],
      [0.35, { x: -0.5, z: 1.9, rotY: 2.75, mood: 'look', armR: 1.1, look: [0, 4, 0] }],
      [0.365, { x: -0.5, z: 1.9, rotY: 2.75, mood: 'look', armR: 1.9, look: [0, 4, 0] }],
      [0.385, { x: -0.5, z: 1.9, rotY: 0.5, mood: 'happy', armL: 1.7, armR: 1.7 }],
      [0.425, { x: OFF, z: 2.6, rotY: 1.2, mood: 'happy' }, 'walk'],
      [0.475, { x: OFF + 3.4, z: 2.3, rotY: -1.0, mood: 'effort', reach: 1.35, armL: 0.35, armR: 0.35, lean: 0.25 }],
      [0.565, { x: SCREEN.x + 2.45, z: 2.3, rotY: -1.0, mood: 'effort', reach: 1.35, armL: 0.35, armR: 0.35, lean: 0.25 }, 'walk'],
      [0.598, { x: SCREEN.x + 1.9, z: 2.3, rotY: -0.5, mood: 'effort', ...up, look: [2, 4, 0] }, 'throw'],
      [0.622, { x: SCREEN.x + 1.6, z: 2.3, rotY: -0.3, mood: 'happy' }],
      [0.664, { x: -1.5, y: TOP, z: 0, rotY: 0.1, mood: 'happy' }, 'leap'],
      [0.735, { x: -1.5, y: TOP, z: 0, rotY: 0.2, mood: 'look', lean: 0.3, look: [1, 1, 3] }],
      [0.77, { x: -1.5, y: TOP, z: 0, rotY: 0, mood: 'surprised', lean: 0.1 }],
      [0.815, { x: -1.5, y: TOP, z: 0, rotY: 0, mood: 'look', lean: 0.35, look: [-2, 2, 2] }],
      [0.845, { x: -1.5, y: TOP, z: 0, rotY: 0, mood: 'happy', ...up }, 'jump'],
      [0.87, { x: -1.5, y: TOP, z: 0, rotY: 0, mood: 'happy' }],
      [0.94, { ...end[2], rotY: 0, mood: 'happy', ...up }, 'leap'],
      [0.985, { ...end[2], rotY: 0, mood: 'happy' }],
    ],
  };
}

const HEIGHT = { pack: 2.3, chair: 2.3, board: 2.45 };

// Reads a path at p.
function follow(kind, path, p) {
  let i = 0;
  while (i < path.length - 1 && p >= path[i + 1][0]) i++;
  const [p0, a, how0] = path[i], next = path[i + 1], s = HEIGHT[kind];
  const out = { s: a.s ?? s, x: a.x, y: a.y || 0, z: a.z, rotY: a.rotY, mood: a.mood, armL: a.armL, armR: a.armR, reach: a.reach || 0, lean: a.lean || 0, look: a.look, squash: 1, air: 0, stride: 0, walk: 0, roll: 0 };
  if (!next) return out;
  const [p1, b, how] = next, q = (p - p0) / (p1 - p0), k = smooth(q), dx = b.x - a.x;
  out.x = lerp(a.x, b.x, k); out.z = lerp(a.z, b.z, k); out.y = lerp(a.y || 0, b.y || 0, k); out.s = lerp(a.s ?? s, b.s ?? s, k);
  out.lean = lerp(a.lean || 0, b.lean || 0, k); out.reach = lerp(a.reach || 0, b.reach || 0, k); out.rotY = lerp(a.rotY, b.rotY, k);
  if (q > 0.5) { out.mood = b.mood; out.armL = b.armL; out.armR = b.armR; out.look = b.look; }
  if (how === 'walk') {
    const e = lerp(q, smooth(q), 0.35);
    out.x = lerp(a.x, b.x, e); out.z = lerp(a.z, b.z, e);
    out.walk = (dx / s) * e; out.stride = Math.min(1, Math.abs(dx) / 1.2) * Math.min(1, bell(q) * 3);
    if (!b.reach) out.rotY = lerp(lerp(a.rotY, Math.sign(dx) * 0.95, smooth(q / 0.18)), b.rotY, smooth((q - 0.8) / 0.2));
    out.armL = b.armL ?? a.armL; out.armR = b.armR ?? a.armR; out.mood = b.mood;
  } else if (how === 'leap' || how === 'jump' || how === 'throw') {
    const fly = clamp((q - 0.16) / 0.68), high = how === 'leap' ? 2 + Math.max(0, -((b.y || 0) - (a.y || 0)) * 0.12) : how === 'jump' ? 1.5 : 0.5;
    const e = lerp(fly, smooth(fly), 0.3);
    out.x = lerp(a.x, b.x, e); out.z = lerp(a.z, b.z, e); out.s = lerp(a.s ?? s, b.s ?? s, e);
    out.y = lerp(a.y || 0, b.y || 0, how === 'leap' ? smooth(fly) : fly) + high * 4 * fly * (1 - fly);
    out.air = bell(fly);
    out.squash = 1 - 0.22 * bell(q / 0.17) * (q < 0.17 ? 1 : 0) + 0.12 * out.air - 0.24 * bell((q - 0.82) / 0.18) * (q > 0.82 ? 1 : 0);
    if (how === 'leap') out.roll = -Math.sign(dx || 1) * TAU * smooth(fly);
    if (how === 'leap' && fly > 0 && fly < 1) out.mood = 'happy';
  }
  return out;
}

const FONT = '"Bricolage Grotesque", Arial, sans-serif';
function sign(w, h, draw) {
  const c = document.createElement('canvas'), px = 150; c.width = w * px; c.height = h * px;
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const paint = () => { const g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height); g.save(); g.scale(px, px); draw(g, w, h); g.restore(); map.needsUpdate = true; };
  paint();
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, transparent: true, toneMapped: false, depthWrite: false }));
  mesh.userData.paint = paint;
  return mesh;
}
const write = (text, size, color, x, y, align = 'center') => (g) => {
  g.fillStyle = color; g.font = `800 ${size}px ${FONT}`; g.textAlign = align; g.textBaseline = 'middle'; g.letterSpacing = `${-0.04 * size}px`; g.fillText(text, x, y);
};

function buildOpening(kit) {
  const { mat, box } = kit;
  const frame = new THREE.Group(), site = new THREE.Group(), signs = [];
  const put = (parent, geo, material, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, material); m.position.set(x, y, z); parent.add(m); return m; };
  const label = (parent, s, x, y, z) => { s.position.set(x, y, z); parent.add(s); signs.push(s); return s; };

  /* the noticeboard: a blue frame with a blank face, on two feet */
  put(site, box(BOARD.w, BOARD.h, 0.62, 0.36), mat(NAVY), 0, BOARD.y, 0);
  const paper = new THREE.MeshStandardMaterial({ color: '#d6dbe6', roughness: 0.6, envMapIntensity: 0.4 });
  put(site, box(BOARD.w - 0.5, BOARD.h - 0.5, 0.16, 0.08), paper, 0, BOARD.y, BOARD.z - 0.08);
  for (const s of [-1, 1]) put(site, box(1.3, 0.42, 1.7, 0.2), mat(NAVY), s * 2.5, 0.21, 0);

  /* bulbs around the frame, dark until the lever goes up */
  const spots = [];
  const bx = BOARD.w / 2 - 0.125, by = BOARD.h / 2 - 0.125;
  for (let k = 0; k <= 12; k++) spots.push([-bx + 0.22 + (k / 12) * (2 * bx - 0.44), BOARD.y + by]);
  for (let k = 1; k <= 9; k++) for (const s of [-1, 1]) spots.push([s * bx, BOARD.y + by - 0.2 - (k / 9) * (2 * by - 0.6)]);
  const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.115, 16, 12), new THREE.MeshStandardMaterial({ roughness: 0.25, envMapIntensity: 0.5 }), spots.length);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), C = new THREE.Color();
  spots.forEach(([x, y], k) => { bulbs.setMatrixAt(k, M.makeTranslation(x, y, 0.33)); bulbs.setColorAt(k, C.set('#6d6679')); });
  site.add(bulbs);

  /* the lever that switches it on */
  const lever = new THREE.Group(), handle = new THREE.Group();
  put(lever, box(0.42, 0.95, 0.5, 0.14), mat(INK)); lever.position.set(-BOARD.w / 2 - 0.14, 2.35, 0.1); lever.add(handle);
  put(handle, new THREE.CapsuleGeometry(0.075, 0.62, 6, 14), mat(WHITE), 0, 0.36, 0); put(handle, new THREE.SphereGeometry(0.19, 22, 16), mat(CORAL), 0, 0.82, 0);
  handle.position.set(-0.05, 0, 0.3); site.add(lever);

  /* the pieces. Each one's origin is the middle of its back, home is where it belongs on the slab */
  const pieces = {};
  const piece = (name, x, y, w, h, d) => { const g = new THREE.Group(); site.add(g); pieces[name] = { g, home: V(x, y, BOARD.z), w, h, d }; return g; };

  const text = (parent, words, size, w, h, x, y, z, { color = '#14213d', align = 'left' } = {}) =>
    label(parent, sign(w, h, (g) => write(words, size, color, align === 'left' ? 0.06 : w / 2, h / 2, align)(g)), x, y, z);
  const tick = (() => { const s = new THREE.Shape(); [[-0.3, 0.02], [-0.18, 0.14], [-0.06, 0.02], [0.2, 0.28], [0.32, 0.16], [-0.06, -0.22]].forEach(([x, y], k) => s[k ? 'lineTo' : 'moveTo'](x, y)); s.closePath(); return s; })();

  const bar = piece('bar', 0, 5.72, 6.85, 0.78, 0.5);
  put(bar, box(6.85, 0.78, 0.5, 0.2), mat(SKY), 0, 0, 0.25);
  [CORAL, YELLOW, BLUE].forEach((c, k) => { const m = put(bar, new THREE.CylinderGeometry(0.17, 0.17, 0.2, 24), mat(c), 2.2 + k * 0.45, 0, 0.53); m.rotation.x = Math.PI / 2; });
  text(bar, 'Ready for the classroom', 0.4, 5, 0.6, -0.72, 0, 0.51);

  // the name badge
  const head = piece('head', -1.72, 4.42, 3.4, 1.62, 0.6);
  put(head, box(3.4, 1.62, 0.6, 0.24), mat(YELLOW), 0, 0, 0.3);
  put(head, box(3.0, 0.8, 0.1, 0.05), mat(WHITE), 0, -0.24, 0.6);
  text(head, 'Hello, I’m', 0.32, 3, 0.44, 0.02, 0.5, 0.61); text(head, 'your next aide', 0.42, 3, 0.6, 0.06, -0.24, 0.66);

  // a blue classroom door, which is also the way into the next section
  const picture = piece('picture', SCREEN.x, SCREEN.y, SCREEN.w, SCREEN.h, SCREEN.d);
  put(picture, box(SCREEN.w, SCREEN.h, SCREEN.d, 0.2), mat(NAVY), 0, 0, SCREEN.d / 2);
  const flat = new THREE.MeshBasicMaterial({ color: NAVY, toneMapped: false });
  const faceShape = new THREE.Shape(), fw = SCREEN.w / 2 - 0.1, fh = SCREEN.h / 2 - 0.1, fr = 0.16;
  faceShape.moveTo(-fw + fr, -fh); faceShape.lineTo(fw - fr, -fh); faceShape.quadraticCurveTo(fw, -fh, fw, -fh + fr); faceShape.lineTo(fw, fh - fr); faceShape.quadraticCurveTo(fw, fh, fw - fr, fh);
  faceShape.lineTo(-fw + fr, fh); faceShape.quadraticCurveTo(-fw, fh, -fw, fh - fr); faceShape.lineTo(-fw, -fh + fr); faceShape.quadraticCurveTo(-fw, -fh, -fw + fr, -fh);
  put(picture, new THREE.ShapeGeometry(faceShape), flat, 0, 0, SCREEN.d + 0.006);
  const view = new THREE.Group(); view.position.set(0, -SCREEN.h / 2 + 0.1, SCREEN.d); picture.add(view);
  put(view, box(1.9, 2.5, 0.14, 0.06), mat(WHITE), 0, 1.28, 0.06); put(view, box(1.62, 2.32, 0.16, 0.05), mat(BLUE), 0, 1.2, 0.12);
  put(view, box(0.86, 0.86, 0.1, 0.05), mat(SKY), 0, 1.72, 0.19); put(view, box(0.07, 0.86, 0.06, 0.02), mat(WHITE), 0, 1.72, 0.25); put(view, box(0.86, 0.07, 0.06, 0.02), mat(WHITE), 0, 1.72, 0.25);
  put(view, new THREE.SphereGeometry(0.11, 20, 14), mat(YELLOW), 0.58, 1.0, 0.27);

  const button = piece('button', -2.22, 2.62, 2.35, 0.78, 0.56);
  const cap = new THREE.Group(); button.add(cap);
  put(cap, box(2.35, 0.78, 0.56, 0.27), mat(INK), 0, 0, 0.28);
  const book = text(cap, 'Interview', 0.36, 2.2, 0.7, 0, 0, 0.57, { color: '#ffffff', align: 'center' });
  const done = text(cap, 'Hired!', 0.44, 2.2, 0.7, 0, 0, 0.57, { color: '#ffffff', align: 'center' });

  [['Units', SKY, BLUE], ['Test', MINT, GREEN], ['Refs', 0xffd3ca, CORAL]].forEach(([word, color, ink], k) => {
    const card = piece(`card${k}`, -2.34 + k * 2.34, 1.27, 2.12, 1.12, 0.48);
    put(card, box(2.12, 1.12, 0.48, 0.2), mat(color), 0, 0, 0.24);
    const g = new THREE.ExtrudeGeometry(tick, { depth: 0.12, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 3 }); g.center();
    put(card, g, mat(ink), -0.62, 0, 0.57);
    text(card, word, 0.42, 1.25, 0.6, 0.34, 0, 0.49);
  });
  // two lines of small print that come with the badge
  const lines = new THREE.Group(); lines.position.set(-3.4, 3.35, BOARD.z); site.add(lines);
  put(lines, box(3.1, 0.13, 0.1, 0.04), mat(INK), 1.57, 0, 0.03);

  /* the district's rubber stamp. Its rubber face is at the origin and points at the board */
  const cursor = new THREE.Group();
  const turnX = (geo, material, z, r = 0) => { const m = put(cursor, geo, material, 0, 0, z); m.rotation.x = Math.PI / 2; return m; };
  put(cursor, box(2.1, 0.86, 0.16, 0.07), mat(INK), 0, 0, 0.08); put(cursor, box(2.3, 1.02, 0.4, 0.14), mat(CORAL), 0, 0, 0.34);
  turnX(new THREE.CylinderGeometry(0.17, 0.3, 0.75, 28), mat(WOOD), 0.9); put(cursor, new THREE.SphereGeometry(0.42, 30, 22), mat(WOOD), 0, 0, 1.45); site.add(cursor);

  /* confetti blocks, and the marks that fly off when something heavy lands */
  const N = 110, confetti = new THREE.InstancedMesh(box(0.27, 0.27, 0.27, 0.06), new THREE.MeshStandardMaterial({ roughness: 0.46, envMapIntensity: 0.45 }), N);
  confetti.frustumCulled = false;
  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const bits = Array.from({ length: N }, (_, k) => {
    confetti.setColorAt(k, C.setHex([CORAL, YELLOW, BLUE, MINT, WHITE, CORAL, YELLOW, GREEN][k % 8]));
    const a = rnd() * TAU, r = 0.6 + rnd() * 2.6;
    return { vx: Math.cos(a) * r * 1.25 + 0.7, vy: 5.2 + rnd() * 6.2, vz: 0.9 + rnd() * 2.6, sx: rnd() * 9 - 4.5, sy: rnd() * 9 - 4.5, size: 0.6 + rnd() * 0.8, rest: rnd() * 0.12 };
  });
  site.add(confetti);
  const marks = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.05, 0.42, 4, 8), mat(INK), 60); marks.frustumCulled = false; site.add(marks);

  dress(site); cursor.traverse((o) => { o.castShadow = true; });
  for (const s of signs) { s.castShadow = false; }
  site.matrixAutoUpdate = false;

  document.fonts?.load(`800 40px ${FONT}`).then(() => { for (const s of signs) s.userData.paint(); }).catch(() => {});

  const at = V(), from = V(), turned = V(), up = V(0, 1, 0), base = new THREE.Matrix4(), pos = V(), quat = new THREE.Quaternion(), size = V(), swingQ = new THREE.Quaternion(), still = new THREE.Quaternion();
  const TILT = 0.13;

  function env({ W, k, cx }) {
    const halfR = (W / 2 - cx) / k, halfL = Math.min(6, (W / 2 + cx) / k), halfSlot = Math.min(halfR, halfL), wide = W >= 860;
    const L = -Math.min(4.75, halfSlot - 0.95), R = Math.min(4.7, halfSlot - 0.95);
    // where they stand when the pink fills the window: spread over the whole window, in slot units
    const s = wide ? 2.6 : 2.5, at = (fx) => ((fx * W) / 2 - cx) / k;
    const end = [{ x: at(wide ? -0.62 : -0.62), y: 0, z: 1.4, s }, { x: at(wide ? 0.66 : 0.6), y: 0, z: 1.4, s: s * 1.08 }, { x: at(wide ? 0.04 : 0), y: 0, z: 2.1, s: s * 0.95 }];
    return script({ L, R, OFF: halfR + 1.6, end });
  }

  let key = '', path = null;
  /* place: { W, H, k, cx, cy } the slot in world units. Returns the three friends in slot units. */
  function seats(p, place) {
    const now = `${place.W | 0},${place.k.toFixed(2)},${place.cx | 0}`;
    if (now !== key) { key = now; path = env(place); }
    return KINDS.map((kind) => {
      const s = follow(kind, path[kind], p);
      if (!s.y) for (const [hit, power] of FLINCH) {                 // the floor shakes
        const q = (p - hit) / 0.026;
        if (q > 0 && q < 1) { s.y += 0.55 * power * 4 * q * (1 - q); s.squash *= 1 + 0.1 * power * Math.sin(q * TAU); s.air = Math.max(s.air, bell(q) * power); }
      }
      s.tilt = TILT;
      return s;
    });
  }

  const hands = (g) => at.set(g.x, g.y + g.s * (1.07 * g.squash), g.z + 0.1);
  const throwTo = (name, p, start, hit, spinX = 0) => {              // from wherever `at` is, up in an arc, then pressed home
    const { g, home } = pieces[name], q = span(p, start, hit), a = span(q, 0, 0.74), b = span(q, 0.74, 1);
    from.copy(at); const e = 1 - Math.pow(1 - a, 1.8);
    g.position.lerpVectors(from, pos.set(home.x, home.y, home.z + 1.5), e); g.position.y += 1.1 * bell(a) * (1 - 0.4 * a);
    g.position.z = lerp(g.position.z, home.z, b * b * b);
    g.rotation.set(spinX * (1 - e), 0, 0);
  };
  const settle = (name, p, hit, power) => {
    const { g, home } = pieces[name], u = (p - hit) / 0.02, w = wobble(u) * power;
    g.position.copy(home); g.rotation.set(0, 0, 0);
    g.scale.set(1 + 0.07 * w, 1 - 0.09 * w, 1 + 0.12 * Math.abs(w) * (u < 1 ? 1 : 0.3));
  };

  function update(p, t, place, cast) {
    const { W, H, k, cx, cy } = place, floor = cy - 4.72 * k;
    const [pack, chair, board] = cast;
    site.visible = p > 0.19 && p < 0.9955;
    if (!site.visible) return;

    /* the slab drops, rocks and settles; every hit pushes it back a little */
    const drop = span(p, 0.2, HIT.slab), fall = (1 - drop * drop) * 13;
    let rock = 0.16 * wobble((p - HIT.slab) / 0.028) * (p > HIT.slab ? 1 : 0) + 0.12 * (1 - drop);
    for (const [hit, power] of FLINCH.slice(1)) rock -= 0.055 * power * wobble((p - hit) / 0.017);
    const yaw = lerp(lerp(lerp(-0.62, -0.34, smooth(span(p, 0.24, 0.42))), -0.2, smooth(span(p, 0.6, 0.76))), -0.3, smooth(span(p, 0.83, SWING)));
    base.compose(V(cx, floor, 0), quat.setFromEuler(E.set(TILT, 0, 0)), V(k, k, k));
    M.compose(V(0, fall, 0), quat.setFromEuler(E.set(rock, yaw, 0.05 * (1 - drop), 'YXZ')), V(1, 1, 1));
    base.multiply(M);

    /* carrying and throwing: hand positions are in slot space, pieces live in the turned site */
    const local = () => at.applyAxisAngle(up, -yaw);
    for (const n in pieces) { pieces[n].g.visible = true; pieces[n].g.scale.setScalar(1); }
    const carry = (name, tipX = -0.12) => { const { g, h } = pieces[name]; local(); g.position.copy(at); g.position.y += h / 2; g.position.z -= 0.2; g.rotation.set(tipX, -yaw, 0); };

    hands(chair);
    if (p < 0.478) carry('bar'); else if (p < HIT.bar) { local(); at.y += 0.39; throwTo('bar', p, 0.482, HIT.bar); } else settle('bar', p, HIT.bar, 0.5);
    pieces.bar.g.visible = p > 0.421;
    hands(pack);
    if (p < 0.53) carry('head'); else if (p < HIT.head) { local(); at.y += 0.8; throwTo('head', p, 0.534, HIT.head); } else settle('head', p, HIT.head, 1);
    pieces.head.g.visible = p > 0.445;
    // Clipboard shoves the picture along the floor, the button riding on top
    at.set(board.x - 2.5, SCREEN.h / 2 + 0.02, 1.7);
    if (p < 0.565) { local(); pieces.picture.g.position.copy(at); pieces.picture.g.rotation.set(0, -yaw, 0.02 * Math.sin(board.x * 5)); }
    else if (p < HIT.picture) { at.x = SCREEN.x - 0.05; local(); throwTo('picture', p, 0.567, HIT.picture); } else settle('picture', p, HIT.picture, 1);
    pieces.picture.g.visible = p > 0.476;
    const b = pieces.button.g;
    if (p < 0.565) { at.set(board.x - 2.5, SCREEN.h + 0.42, 1.7); local(); b.position.copy(at); b.rotation.set(-0.05, -yaw, 0); }
    else if (p < 0.602) {
      const q = span(p, 0.565, 0.602); at.set(SCREEN.x - 0.05, SCREEN.h + 0.42, 1.7); from.copy(at); hands(pack); at.y += 0.39;
      at.lerpVectors(from, turned.copy(at), q); at.y += 1.8 * bell(q); local(); b.position.copy(at); b.rotation.set(0, -yaw, TAU * smooth(q));
    } else if (p < 0.644) { hands(pack); carry('button'); }
    else if (p < HIT.button) { hands(pack); local(); at.y += 0.39; throwTo('button', p, 0.646, HIT.button); } else settle('button', p, HIT.button, 0.8);
    b.visible = pieces.picture.g.visible;
    // Chair brings the cards in a stack and deals them out
    ['card2', 'card1', 'card0'].forEach((name, k) => {
      const hit = HIT[`card${k}`], start = hit - 0.03, g = pieces[name].g;
      hands(chair); at.y += (2 - k) * 1.15;
      const left = [0.66, 0.685, 0.71].filter((s) => p > s).length;   // the stack sinks as cards leave it
      at.y = chair.y + chair.s * 1.07 * chair.squash + Math.max(0, 2 - k - 0) * 1.15 * 1;
      at.y -= 0; void left;
      if (p < start) { carry(name, 0); g.rotation.z = 0.05 * Math.sin(chair.x * 4 + k); } else if (p < hit) { local(); at.y += 0.56; throwTo(name, p, start, hit); } else settle(name, p, hit, 0.7);
      g.visible = p > 0.596;
    });
    lines.scale.x = Math.max(0.001, smooth(span(p, HIT.head + 0.002, HIT.head + 0.03))); lines.visible = p > HIT.head;

    /* lights */
    const flip = smooth(span(p, LEVER - 0.014, LEVER)); handle.rotation.x = lerp(2.5, 0.55, flip);
    const on = span(p, LEVER, LEVER + 0.035);
    spots.forEach((_, n) => {
      const lit = clamp(on * 1.6 * spots.length - (n % 13) * 1.6 - (n > 12 ? 8 : 0)), beat = 0.78 + 0.22 * Math.sin(t * 5 + n * 2.1);
      C.set('#6d6679'); if (lit) { const g = 1.7 * beat * lit; C.r = lerp(C.r, 1.9 * g, lit); C.g = lerp(C.g, 1.12 * g, lit); C.b = lerp(C.b, 0.16 * g, lit); }
      bulbs.setColorAt(n, C);
    });
    bulbs.instanceColor.needsUpdate = true;
    paper.color.set('#e6e1ee').lerp(C.set('#ffffff'), on); paper.emissive.set('#ffffff').multiplyScalar(0.16 * on);

    /* the stamp */
    const come = smooth(span(p, LEVER + 0.012, CLICK - 0.012)), press = bell(span(p, CLICK - 0.008, CLICK + 0.008)), leave = smooth(span(p, CLICK + 0.03, CLICK + 0.062));
    cursor.visible = come > 0 && leave < 1;
    cursor.position.set(lerp(7.5, -2.22, come) + leave * 2.4, lerp(3.4, 2.62, come) + leave * 1.2, BOARD.z + 0.58 + 1.5 * (1 - press) + leave * 1.2);
    cursor.rotation.set(-0.3 * (1 - press), 0.35 * (1 - press), lerp(-0.5, 0, come)); cursor.scale.setScalar(1 - leave);
    const pop = wobble((p - CLICK) / 0.014);
    cap.position.z = -0.32 * press; cap.scale.set(1 + 0.24 * pop, 1 + 0.3 * pop, 1 + 0.15 * Math.abs(pop));
    book.visible = p < CLICK; done.visible = !book.visible;

    const tau = Math.max(0, p - CLICK) / 0.052;
    confetti.visible = tau > 0;
    if (confetti.visible) {
      const home = pieces.button.home, gone = 1 - smooth(span(p, SWING, SWING + 0.05));
      bits.forEach((c, n) => {
        const grow = Math.min(1, tau * 7), rest = 0.14 * c.size, y0 = home.y + c.vy * tau - 6.6 * tau * tau;
        const land = (c.vy + Math.sqrt(c.vy * c.vy + 4 * 6.6 * (home.y - rest))) / 13.2, u = Math.min(tau, land), down = tau >= land;
        const hop = down ? Math.max(0, 0.5 * bell((tau - land) / 0.22)) : 0;
        Q.setFromEuler(E.set(down ? 0 : c.sx * u, down ? c.sy : c.sy * u, 0));
        M.compose(V(home.x + c.vx * u, down ? rest + hop : y0, home.z + 0.8 + c.vz * u * 0.9), Q, V(1, 1, 1).multiplyScalar(Math.max(0.001, c.size * grow * gone)));
        confetti.setMatrixAt(n, M);
      });
      confetti.instanceMatrix.needsUpdate = true;
    }

    /* impact marks */
    let n = 0;
    for (const name of ['bar', 'head', 'picture', 'button', 'card0']) {
      const q = (p - HIT[name]) / 0.024;
      if (q <= 0 || q >= 1) continue;
      const { home, w, h } = pieces[name === 'card0' ? 'card2' : name];
      for (let j = 0; j < 12 && n < 60; j++) {
        const a = (j / 12) * TAU + 0.26, c = Math.cos(a), s = Math.sin(a), out = 0.2 + 0.75 * (1 - (1 - q) * (1 - q));
        const edge = Math.min(w / 2 / Math.max(0.01, Math.abs(c)), h / 2 / Math.max(0.01, Math.abs(s)));
        M.compose(V(home.x + c * (edge + out), home.y + s * (edge + out), home.z + 0.55), Q.setFromEuler(E.set(0, 0, a - Math.PI / 2)), V(1 - q, 1 - q, 1 - q).multiplyScalar(1.2));
        marks.setMatrixAt(n++, M);
      }
    }
    marks.count = n; marks.visible = n > 0; marks.instanceMatrix.needsUpdate = true;
    view.scale.setScalar(Math.max(0.001, 1 - smooth(span(p, SWING - 0.01, SWING + 0.03)))); view.visible = p < SWING + 0.03;
    lever.visible = true;

    /* hand-over: the site swings at the camera until its blue door is all there is */
    const e = span(p, SWING, 0.99);
    if (e <= 0) { site.matrix.copy(base); }
    else {
      base.decompose(pos, quat, size);
      const eased = smooth(e), full = (Math.max(W, H) * 1.06) / (Math.min(SCREEN.w, SCREEN.h) - 0.56);
      const zoom = k * Math.pow(full / k, Math.pow(eased, 1.25));
      at.set(SCREEN.x, SCREEN.y, BOARD.z + SCREEN.d + 0.006);
      from.copy(at).applyMatrix4(base).lerp(pos.set(0, 0, 0), eased); from.z += 120 * bell(e);
      quat.slerp(still, eased).premultiply(swingQ.setFromEuler(E.set(0.1 * bell(e), 0.75 * bell(e), -0.06 * bell(e))));
      pos.copy(from).sub(at.multiplyScalar(zoom).applyQuaternion(quat));
      site.matrix.compose(pos, quat, size.setScalar(zoom));
    }
    site.matrixWorldNeedsUpdate = true;
  }
  return { site, update, seats, door: flat, floorAt: -4.72 };
}

/* ---------- The world ---------- */

function start(canvas) {
  const html = document.documentElement, calm = matchMedia('(prefers-reduced-motion: reduce)');
  const giveUp = () => {
    const seen = scrollY > 0 && document.elementFromPoint(innerWidth / 2, innerHeight / 2)?.closest('main p, main li, main h2, main h3, main section'), was = seen && seen.getBoundingClientRect().top;
    html.classList.add('no-world'); canvas.style.visibility = 'hidden';
    if (seen) setTimeout(() => scrollBy(0, seen.getBoundingClientRect().top - was));   // the page just got shorter: keep the reader's place
  };
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' }); } catch { giveUp(); return; }

  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(FOV, 1, 10, 9000), light = studio(renderer, scene), kit = toyBox();
  renderer.autoClear = false;
  const opening = buildOpening(kit); scene.add(opening.site);
  const cast = KINDS.map((kind) => { const g = createFriend(kind); g.root.traverse((o) => o.layers.enable(1)); scene.add(g.root); return g; });

  // a soft dark patch under each friend and under the board
  const dot = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, 'rgb(255 255 255 / 1)'); r.addColorStop(0.5, 'rgb(255 255 255 / .62)'); r.addColorStop(1, 'rgb(255 255 255 / 0)');
    g.fillStyle = r; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c);
  })();
  const shades = [0, 1, 2, 3].map(() => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: '#0b2350', map: dot, transparent: true, depthWrite: false, toneMapped: false }));
    m.renderOrder = -1; m.layers.enable(1); scene.add(m); return m;
  });
  // the blue that the door leaves behind until the next section has taken over
  const cover = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: NAVY, toneMapped: false, depthTest: false, depthWrite: false }));
  cover.renderOrder = -10; cover.visible = false; scene.add(cover);

  const day = document.getElementById('day'); let doorway = '';
  let W = 0, H = 0, ratio = Math.min(devicePixelRatio || 1, 2), slow = 0;
  function fit() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    W = w; H = h;
    renderer.setPixelRatio(ratio); renderer.setSize(W, H, false);
    camera.aspect = W / H; camera.position.z = H / 2 / Math.tan((FOV * Math.PI) / 360); camera.updateProjectionMatrix();
    const reach = Math.hypot(W, H) / 2 + 60, s = light.sun.shadow;
    Object.assign(s.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 50, far: 3600 }); s.camera.updateProjectionMatrix();
    if (!s.map) s.mapSize.setScalar(W < 860 ? 1024 : 2048);
    s.radius = 2.6; s.bias = -0.0006; s.normalBias = 1.2;
  }

  /* ----- slots ----- */
  let slots = [], props = {}, loaded = false;
  const hero = document.querySelector('.hero'), open = document.querySelector('.hero-open'), stage = document.querySelector('.hero-stage'), steps = [...document.querySelectorAll('.hero-step')];
  const headline = hero?.querySelector('h1'), perches = KINDS.map((k) => hero?.querySelector(`[data-perch="${k}"]`)), head = perches[0];
  let sticky = false;

  function findSlots() {
    const old = new Map(slots.map((s) => [s.el, s]));
    slots = [...document.querySelectorAll('[data-slot]')].filter((el) => !el.closest('.page')).map((el) => {
      const s = old.get(el) || { el, name: el.dataset.slot, p: null, prop: null };
      if (loaded && !s.prop && s.name !== 'build' && typeof props[s.name] === 'function') {
        try { s.prop = props[s.name](kit); s.holder = new THREE.Group(); s.holder.add(s.prop.group); dress(s.prop.group); scene.add(s.holder); } catch (error) { console.warn(`world: ${s.name}`, error); s.prop = null; }
      }
      // a slot inside something that pins while scrolling keeps its story going while pinned
      s.pin = null;
      for (let n = el; n && n !== document.body; n = n.parentElement) if (getComputedStyle(n).position === 'sticky') { s.pin = n; break; }
      return s;
    });
    sticky = !!stage && getComputedStyle(stage).position === 'sticky';
  }

  function measure() {
    for (const s of slots) {
      const r = s.el.getBoundingClientRect();
      s.on = r.width > 1 && r.height > 1;
      if (!s.on) continue;
      s.w = r.width; s.h = r.height; s.k = Math.min(r.width, r.height) / 10; s.cx = r.left + r.width / 2 - W / 2; s.cy = H / 2 - (r.top + r.height / 2);
      if (s.name === 'road' && W >= 900) s.k *= 1 - 0.68 * smooth(span(H - r.bottom, 0, H * 0.5));   // the planet shrinks away as it leaves, clear of the bus below
      let top = r.top, pinned = 0;
      if (s.pin) { const pr = s.pin.getBoundingClientRect(), box = s.pin.parentElement.getBoundingClientRect(); pinned = Math.max(0, box.height - pr.height); top = box.top + (r.top - pr.top); if (pr.top <= box.top + 0.5) top = r.top; }
      s.build = s.name === 'build';
      if (s.build && sticky) {
        const b = hero.getBoundingClientRect();
        s.raw = -b.top / Math.max(1, b.height - stage.offsetHeight); s.hold = [-1e9, scrollY + b.bottom - stage.offsetHeight]; s.leave = b.bottom;
      } else {
        s.raw = (H - top) / (H + r.height + pinned); s.leave = 0;
        const mid = scrollY + top + r.height / 2;
        s.hold = [mid - 0.8 * H, mid + pinned - 0.2 * H];
      }
      if (s.el.dataset.p) s.raw = +s.el.dataset.p;             // the section keeps its own time (see js/site.js)
      s.want = clamp(s.raw);
      if (calm.matches || (s.build && !sticky)) s.want = s.build ? 0.777 : 0.5;
    }
  }

  /* ----- where a friend is ----- */
  const fallback = [{ x: -2.7, y: -3.6, z: 0, s: 2.6, mood: 'happy' }, { x: 2.7, y: -3.6, z: 0, s: 2.7, mood: 'calm' }, { x: 0, y: -3.6, z: 1, s: 2.4, mood: 'look' }];
  function seatIn(slot, i, t) {
    let a;
    if (slot.build) { a = slot.cast[i]; a = { ...a, y: a.y + opening.floorAt }; } else {
      try { a = slot.prop?.seats?.[i]?.(slot.p, t); } catch { a = null; }
      a = { ...fallback[i], ...(a || {}) };
      // small sideways moves become steps
      const m = (slot.walk ||= [{}, {}, {}])[i], dx = m.x == null ? 0 : a.x - m.x; m.x = a.x;
      m.far = (m.far || 0) + dx / a.s; m.go = lerp(m.go || 0, clamp(Math.abs(dx) * 14), 0.25);
      if (a.walk == null) { a.walk = m.far; a.stride = m.go > 0.02 ? m.go : 0; }
    }
    const { k, cx, cy } = slot;
    if (a.tilt) { const c = Math.cos(a.tilt), n = Math.sin(a.tilt), y = a.y - opening.floorAt; a.lift = y; const ny = y * c - (a.z || 0) * n, nz = y * n + (a.z || 0) * c; a.y = ny + opening.floorAt; a.z = nz; } else a.lift = 0;
    return { ...a, x: cx + a.x * k, y: cy + a.y * k, z: (a.z || 0) * k, s: a.s * k, lift: a.lift * k, slot, shade: a.shade ?? 1 };
  }

  // standing on the headline, before the story starts
  function perch(i) {
    const narrow = W < 860, word = (narrow ? head : perches[i]).getBoundingClientRect(), size = parseFloat(headline.dataset.size ||= getComputedStyle(headline).fontSize);
    const capTop = word.top + word.height / 2 - size * 0.36, first = head.getBoundingClientRect(), openTop = open.getBoundingClientRect().top;
    const room = first.top + first.height / 2 - size * 0.36 - openTop - (narrow ? 78 : 88);
    const s = clamp(Math.min(room / 1.16, narrow ? W * 0.335 : W * 0.19), 60, 430) * [1, 1, 0.97][i];
    const x = narrow ? W * [0.19, 0.51, 0.815][i] : Math.max(s * 0.68, word.left + word.width * [0.4, 0.56, 0.5][i]);
    const extra = narrow ? 1 : [1, 1, 1.14][i];
    return { x: x - W / 2, y: H / 2 - capTop - size * 0.05, z: 0, s: s * extra, rotY: [0.22, -0.05, -0.28][i], mood: ['happy', 'calm', 'look'][i], armL: [0.7, 0.35, 2.55][i], armR: [2.3, 0.35, 0.5][i], tilt: 0.02, shade: 0, lift: 0, onHead: true };
  }

  const mix = (a, b, q) => ({
    ...(q < 0.5 ? a : b), x: lerp(a.x, b.x, q), y: lerp(a.y, b.y, q), z: lerp(a.z, b.z, q), s: lerp(a.s, b.s, q), rotY: lerp(a.rotY || 0, b.rotY || 0, q), rotZ: lerp(a.rotZ || 0, b.rotZ || 0, q),
    tilt: lerp(a.tilt || 0, b.tilt || 0, q), lean: lerp(a.lean || 0, b.lean || 0, q), roll: lerp(a.roll || 0, b.roll || 0, q), lift: lerp(a.lift || 0, b.lift || 0, q), shade: lerp(a.shade ?? 1, b.shade ?? 1, q),
  });

  // rolling down the edge of the page between two sections, on the side they are already on, so nobody crosses the text
  function edge(i, a, b) {
    const side = a.cx > W * 0.12 ? 1 : b.cx < -W * 0.12 ? -1 : 0, right = side ? side > 0 : i === 1, gut = clamp(W * 0.045, 16, 72) + Math.max(0, (W - 1640) / 2), size = clamp(gut * 1.28, 46, 150);
    return { x: (right ? 1 : -1) * (W / 2 - Math.max(gut - size * 0.7, -size * 0.2)), size, dir: right ? 1 : -1, y: (side ? [0, -1.3, -2.6] : [0, -0.4, -1.5])[i] * size };
  }

  function whereIs(i, t) {
    const live = slots.filter((s) => s.on);
    if (!live.length) return null;
    if (calm.matches) {                                                // no travelling: they appear in the nearest section
      if (hero && open && open.getBoundingClientRect().bottom > H * 0.3) return perch(i);
      const near = live.reduce((a, b) => (Math.abs(b.cy) < Math.abs(a.cy) ? b : a));
      return seatIn(near, i, t);
    }
    const sc = scrollY + (i - 1) * 0;
    let n = 0;
    while (n < live.length - 1 && sc > live[n].hold[1]) n++;
    // n is the first section they have not left yet
    let a = null, b = live[n];
    if (n > 0 && sc < gap(live[n - 1], b)[1]) a = live[n - 1];
    if (!a && n < live.length - 1 && sc > gap(b, live[n + 1])[0]) { a = b; b = live[n + 1]; }
    if (!a) {
      const here = seatIn(b, i, t);
      if (b.build && sticky) {                                         // hopping off the headline onto the stage
        const p0 = 0.035 + [0.012, 0.04, 0][i], q = span(b.p, p0, p0 + 0.115);
        if (q >= 1) return here;
        const from = perch(i);
        if (q <= 0) return from;
        const fly = span(q, 0.1, 0.92), m = mix(from, here, smooth(fly));
        m.y += 4 * fly * (1 - fly) * H * 0.2; m.roll = (i ? 1 : -1) * TAU * smooth(fly); m.air = bell(fly); m.mood = fly > 0 && fly < 0.9 ? ['happy', 'surprised', 'happy'][i] : m.mood;
        m.squash = 1 - 0.2 * bell(q / 0.1) * (q < 0.1 ? 1 : 0) + 0.12 * m.air - 0.26 * bell((q - 0.92) / 0.08) * (q > 0.92 ? 1 : 0); m.armL = m.armR = 2.2 * m.air + 0.5; m.shade = here.shade * fly * fly;
        return m;
      }
      return here;
    }
    const [g0, g1] = gap(a, b), len = g1 - g0, late = [0, 0.05, 0.1][i], q = span((sc - g0) / len, late, 1 - (0.1 - late));
    const A = seatIn(a, i, t), B = seatIn(b, i, t);
    if (q <= 0) return A; if (q >= 1) return B;
    const hop = Math.min(0.42, (H * 0.42) / len), e1 = span(q, 0, hop), e2 = span(q, 1 - hop, 1), side = edge(i, a, b);
    const base = mix(A, B, q), out = smooth(e1), back = smooth(e2), tuck = Math.min(smooth((e1 - 0.35) / 0.5), 1 - smooth((e2 - 0.15) / 0.5));
    const turns = Math.max(1, Math.round((len * (1 - hop)) / (Math.PI * side.size * 0.86)));
    const ledge = side.y * out * (1 - back), level = lerp(A.y, B.y, smooth(span(q, hop * 0.7, 1 - hop * 0.7)));   // they change height only out at the edge
    return {
      ...base, x: lerp(lerp(A.x, side.x, out), B.x, back), z: lerp(lerp(A.z, 0, out), B.z, back), s: lerp(lerp(A.s, side.size, out), B.s, back),
      y: level + ledge + (W < 860 ? 0.3 : 1) * (bell(e1) * Math.min(150, A.s * 0.8) + bell(e2) * Math.min(150, B.s * 0.8)),
      roll: side.dir * TAU * turns * span(q, hop * 0.3, 1 - hop * 0.12), tuck, air: Math.max(bell(e1), bell(e2)) * 0.8, stride: 0, reach: 0, look: null,
      rotY: lerp(lerp(A.rotY || 0, 0, out), B.rotY || 0, back), lean: 0, tilt: lerp(lerp(A.tilt || 0, 0, out), B.tilt || 0, back), mood: e1 > 0 && e2 < 0.6 ? 'surprised' : 'happy', armL: undefined, armR: undefined,
      shade: Math.max(1 - out, back) * (1 - tuck), squash: 1 + 0.1 * bell(e1) - 0.2 * bell((q - 0.97) / 0.03) * (q > 0.97 ? 1 : 0),
    };
  }
  // the stretch of scrolling between leaving one section and arriving at the next
  function gap(a, b) {
    let s0 = a.hold[1], s1 = b.hold[0];
    if (s1 - s0 < H * 0.55) { const mid = (s0 + s1) / 2; s0 = mid - H * 0.275; s1 = mid + H * 0.275; if (a.build && sticky) { s0 = a.hold[1]; s1 = s0 + H * 0.55; } }
    return [s0, s1];
  }

  /* ----- pointer ----- */
  const mouse = { x: 0, y: 0, seen: -1e9 }, pointer = { x: 0, y: 0 };
  addEventListener('pointermove', (e) => { mouse.x = e.clientX; mouse.y = e.clientY; mouse.seen = performance.now(); wake(); }, { passive: true });

  /* ----- captions ----- */
  let shownSteps = '', swinging = null;
  function captions(p) {
    if (!steps.length) return;
    if (!sticky) { if (shownSteps !== 'plain') { shownSteps = 'plain'; for (const s of steps) s.style.cssText = ''; } return; }
    const top = steps[0].parentElement.offsetTop, room = hero.offsetHeight - stage.offsetHeight, wide = W >= 860;
    // the first one waits until the opening words have scrolled past it
    const clear = (open.offsetHeight - (wide ? H * 0.34 : top) - 30) / room;
    const times = [[Math.max(0.2, clear), 0.385], [0.42, 0.735], [0.765, 0.885]];
    steps.forEach((el, n) => {
      const [a, b] = times[n], come = smooth(span(p, a, a + 0.03)), go = smooth(span(p, b, b + 0.03)), show = come * (1 - go);
      el.style.visibility = show > 0.01 ? 'visible' : 'hidden'; el.style.opacity = show.toFixed(3);
      el.style.transform = `translate3d(0,${((1 - come) * 64 - go * 64).toFixed(1)}px,0)`;
    });
    shownSteps = 'story';
  }

  /* ----- the loop: runs while something moves, then dozes and only wakes to blink ----- */
  let queued = 0, last = 0, time = 0, alive = 0, energy = 1, away = false, dirty = true, nap = 0, born = 0, failed = false;
  const settled = [null, null, null];
  const eyeAt = V();

  function frame(now) {
    queued = 0;
    if (failed || away || document.hidden || !W) { last = 0; return; }
    const gapMs = last ? now - last : 16, dt = Math.min(gapMs / 1000, 0.1); last = now;
    if (dirty) { findSlots(); if (headline) delete headline.dataset.size; dirty = false; }
    const awake = now < alive; energy = clamp(energy + (awake ? dt * 3 : -dt * 1.2)); time += dt * energy;
    measure();

    let moving = false;
    for (const s of slots) {
      if (!s.on) { if (s.holder) s.holder.visible = false; continue; }
      const jump = s.p == null || calm.matches || Math.abs(s.want - s.p) > 0.3 || s.raw > 1.12;
      s.p = jump ? s.want : lerp(s.p, s.want, 1 - Math.exp(-dt * 13));
      if (Math.abs(s.p - s.want) < 0.0004) s.p = s.want; else moving = true;
    }
    pointer.x = lerp(pointer.x, clamp((mouse.x / W) * 2 - 1, -1, 1), 1 - Math.exp(-dt * 8)); pointer.y = lerp(pointer.y, clamp(1 - (mouse.y / H) * 2, -1, 1), 1 - Math.exp(-dt * 8));

    // the door opens into the classroom section, so it is painted with whatever blue that section is now
    const next = day?.dataset.field;
    if (next && next !== doorway) { doorway = next; cover.material.color.set(next); opening.door.color.set(next); }
    const build = slots.find((s) => s.build && s.on);
    let twoPass = false; cover.visible = false; shades[3].visible = false;
    if (build) {
      const place = { W, H, k: build.k, cx: build.cx, cy: build.cy };
      build.cast = opening.seats(build.p, place); opening.update(build.p, time, place, build.cast);
      if (!sticky && Math.abs(build.cy) > H / 2 + build.h) opening.site.visible = false;
      captions(sticky ? build.p : 1);
      const swing = sticky && build.p > SWING - 0.01 && build.leave > H * 1.0;     // the header steps aside while the door swings past it
      if (swing !== swinging) { swinging = swing; html.classList.toggle('door-open', swing); }
      twoPass = opening.site.visible && build.p > SWING;
      if (sticky && build.p >= 0.9955 && build.leave > 0) { cover.visible = true; cover.scale.set(W * 1.02, H * 1.02, 1); }
      if (opening.site.visible) {
        const m = shades[3], fade = span(build.p, 0.21, HIT.slab) * (1 - span(build.p, SWING, SWING + 0.03));
        m.visible = fade > 0; m.material.opacity = 0.34 * fade * fade; m.position.set(build.cx, build.cy + opening.floorAt * build.k, -build.k * 0.3); m.scale.set(9.6 * build.k, 1.5 * build.k, 1);
      }
    } else opening.site.visible = false;

    for (const s of slots) if (s.prop && s.on) {
      const near = s.raw > -0.15 && s.raw < 1.15; s.holder.visible = near;
      if (near) { s.holder.position.set(s.cx, s.cy, 0); s.holder.scale.setScalar(s.k); try { s.prop.update?.(s.p, time, pointer); } catch (error) { console.warn(`world: ${s.name}`, error); s.prop.update = null; } }
    }

    if (!born) born = now;
    const looking = now - mouse.seen < 6000;
    cast.forEach((g, i) => {
      let s = whereIs(i, time);
      g.root.visible = !!s; shades[i].visible = false;
      if (!s) return;
      // first seconds: they drop in from above and land on the words
      if (s.onHead && !calm.matches) {
        const age = (now - born) / 1000 - 0.12 - [0, 0.2, 0.38][i], fall = span(age, 0, 0.46);
        if (fall < 1) { s.y += (1 - fall * fall) * H * 0.95; s.air = 1; s.mood = 'surprised'; s.armL = s.armR = 2.4; s.squash = 1.14; s.roll = (1 - fall) * (i - 1) * 0.7; moving = true; } else if (age < 1.5) { const u = (age - 0.46) / 0.3; s.squash = 1 - 0.3 * Math.exp(-3.4 * u) * Math.cos(8 * u); moving = true; }
        if (age < 1.5) alive = Math.max(alive, now + 1500);
      }
      const r = g.root; r.position.set(s.x, s.y, s.z); r.scale.setScalar(Math.max(1, s.s));
      // gaze: the pointer, or whatever the scene says is interesting, or a slow look around
      eyeAt.set(s.x, s.y + s.s * 0.66, s.z);
      let gx, gy;
      const aim = (x, y, z) => { gx = Math.atan2(x - eyeAt.x, Math.max(140, z - eyeAt.z)) - (s.rotY || 0); gy = Math.atan2(y - eyeAt.y, Math.hypot(x - eyeAt.x, Math.max(140, z - eyeAt.z))); };
      if (s.look && s.slot && !(looking && !s.slot.build)) {
        const [x, y, z] = s.look, k = s.slot.k, floor = s.slot.build ? opening.floorAt : 0, dx = s.slot.cx + x * k - eyeAt.x, dz = z * k - eyeAt.z;
        gx = Math.atan2(dx, dz) - (s.rotY || 0); if (gx > Math.PI) gx -= TAU; if (gx < -Math.PI) gx += TAU; gy = Math.atan2(s.slot.cy + (y + floor) * k - eyeAt.y, Math.hypot(dx, dz));
      } else if (looking) aim(mouse.x - W / 2, H / 2 - mouse.y, 420);
      else { const beat = Math.floor(time / 2.7 + i * 0.37), a = Math.sin(beat * 12.9 + i * 4) , b = Math.sin(beat * 7.3 + i * 9); gx = a * 0.45 - (s.rotY || 0) * 0.7; gy = b * 0.22 - (s.onHead ? 0.08 : 0); }
      if (Math.abs(gx) > 1.9) gx = gy = 0;
      s.gazeX = clamp(gx / 0.85, -1, 1); s.gazeY = clamp(gy / 0.6, -1, 1); s.life = energy;
      g.pose(s, calm.matches || !settled[i] ? 1 : dt, now / 1000); settled[i] = s;

      const m = shades[i], ground = s.shade * (1 - 0.85 * clamp((s.air || 0))) * (1 - (s.tuck || 0));
      if (ground > 0.02 && !(s.slot?.build && s.lift > 3 * s.slot.k)) { m.visible = true; m.material.opacity = 0.36 * ground; m.position.set(s.x, s.y - s.s * 0.005, s.z - s.s * 0.12); m.scale.set(s.s * 1.05, s.s * 0.24, 1); }
    });

    slow = gapMs > 45 && last ? slow + 1 : Math.max(0, slow - 1);         // struggling devices get fewer pixels
    if (slow > 20 && ratio > 1) { ratio = Math.max(1, ratio * 0.75); slow = 0; fit(); }
    renderer.clear(); renderer.shadowMap.needsUpdate = true;
    camera.layers.set(0); renderer.render(scene, camera);
    if (twoPass) { renderer.clearDepth(); camera.layers.set(1); renderer.render(scene, camera); }   // friends stay in front of the swinging site

    if (moving || awake || energy > 0.01) wake(0);
    else { last = 0; clearTimeout(nap); if (!calm.matches && anyInView()) nap = setTimeout(() => { alive = performance.now() + 700; wake(0); }, 1800 + Math.random() * 2200); }
  }
  const anyInView = () => settled.some((s) => s && s.y < H / 2 && s.y + s.s > -H / 2);
  function wake(ms = 4500) {
    if (ms) alive = Math.max(alive, performance.now() + (calm.matches ? 60 : ms));
    if (!queued && !failed) queued = requestAnimationFrame(frame);
  }
  const change = () => { dirty = true; wake(); };

  function checkPage() {                                                   // a full page is open: put the toys away
    const now = html.classList.contains('page-open') || document.body.classList.contains('page-open');
    if (now === away) return;
    away = now; canvas.style.visibility = away ? 'hidden' : ''; last = 0; clearTimeout(nap);
    if (!away) change();
  }
  const watch = new MutationObserver(checkPage);
  for (const el of [html, document.body]) watch.observe(el, { attributes: true, attributeFilter: ['class'] });

  new ResizeObserver(() => { fit(); change(); }).observe(canvas);
  new ResizeObserver(change).observe(document.body);
  addEventListener('scroll', () => wake(), { passive: true });
  document.addEventListener('visibilitychange', () => { last = 0; clearTimeout(nap); wake(); });
  calm.addEventListener('change', change);
  let lost = 0;
  const waitForIt = () => { lost = setTimeout(() => (document.hidden ? waitForIt() : giveUp()), 5000); };
  canvas.addEventListener('webglcontextlost', () => { failed = true; canvas.style.visibility = 'hidden'; clearTimeout(lost); waitForIt(); });
  canvas.addEventListener('webglcontextrestored', () => {
    if (html.classList.contains('no-world')) return;
    clearTimeout(lost); failed = false; light.bake(); canvas.style.visibility = away ? 'hidden' : ''; change();
  });
  document.fonts?.ready.then(change);

  fit(); checkPage(); change();
  import('./props.js').then((m) => { props = m.props || {}; }).catch(() => {}).then(() => { loaded = true; change(); });
}

const canvas = document.getElementById('world');
if (canvas) start(canvas);
