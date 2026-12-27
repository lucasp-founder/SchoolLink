/* Scenery for the 3D stops down the page. Each scene is built once, then posed by
   update(p, t, pointer), where p is how far the slot has scrolled past (0 to 1).
   Everything is a pure function of p, so it plays the same backwards.

   Parts that move together are merged into one mesh with painted vertices,
   which keeps every scene well under sixty draw calls. */
import * as THREE from "../assets/vendor/three.module.min.js";

/* ---------- timing ---------- */
const { sin, cos, PI, max, min, abs } = Math;
const clamp = (v, a = 0, b = 1) => min(b, max(a, v));
const lerp = (a, b, k) => a + (b - a) * k;
const seg = (p, a, b) => clamp((p - a) / (b - a));
const glide = (p, a, b) => { const x = seg(p, a, b); return x * x * (3 - 2 * x); };
const pop = (p, a, b, c = 1.5) => { const x = seg(p, a, b) - 1; return 1 + (c + 1) * x * x * x + c * x * x; };
const hop = (p, a, b, h = 1) => { const s = sin(PI * seg(p, a, b)); return h * s * s ** 0.2; };
const bump = (p, a, b) => { const s = sin(PI * seg(p, a, b)); return s * s; };
/* smooth path through [p, value] keys */
const keys = (p, list) => {
  if (p <= list[0][0]) return list[0][1];
  for (let i = 1; i < list.length; i++) {
    if (p <= list[i][0]) return lerp(list[i - 1][1], list[i][1], glide(p, list[i - 1][0], list[i][0]));
  }
  return list[list.length - 1][1];
};
/* a seat may also say what the arms do: armL and armR 0 (hanging) to 3 (straight up), reach 0 to 1 (forwards) */
const withArms = (seat, armL, armR, reach = 0) => Object.assign(seat, { armL, armR, reach });
const wave = (t, o = 0) => 2.45 + sin(t * 5 + o) * 0.4;
const show = (o, k) => { o.visible = k > 0.004; if (o.visible) o.scale.setScalar(k); };

/* ---------- building ---------- */
const GREY = 0xa9b6d0, LEAF = 0x3fb37f, RED = 0xe5533d, BUS = 0xffb81f;

/* rounded disc or drum, standing on its flat side */
const puckGeo = (r, h, b = 0.1, n = r > 2 ? 110 : 40) => {
  b = min(b, h / 2, r);
  const pts = [new THREE.Vector2(0.0001, -h / 2)];
  for (let i = 0; i <= 5; i++) { const a = (i / 5) * PI / 2; pts.push(new THREE.Vector2(r - b + b * sin(a), -h / 2 + b - b * cos(a))); }
  for (let i = 0; i <= 5; i++) { const a = (i / 5) * PI / 2; pts.push(new THREE.Vector2(r - b + b * cos(a), h / 2 - b + b * sin(a))); }
  pts.push(new THREE.Vector2(0.0001, h / 2));
  return new THREE.LatheGeometry(pts, n);
};
/* open pot: mug, bucket */
const potGeo = (r, h, wall = 0.14, taper = 1, n = 44) => {
  const R = (y) => r * lerp(taper, 1, y / h), w = wall / 2, pts = [[0.0001, 0], [R(0) - 0.1, 0], [R(0), 0.1], [R(h), h - w]];
  for (let i = 1; i <= 6; i++) { const a = (i / 6) * PI; pts.push([R(h) - w + w * cos(a), h - w + w * sin(a)]); }
  pts.push([R(0) - wall, wall], [0.0001, wall]);
  return new THREE.LatheGeometry(pts.map((q) => new THREE.Vector2(q[0], q[1])), n);
};
const flatGeo = (shape, depth) => {
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 3, curveSegments: 14 });
  g.translate(0, 0, -depth / 2);
  return g;
};
const starShape = (r) => {
  const s = new THREE.Shape();
  for (let i = 0; i <= 10; i++) { const a = PI / 2 + i * PI / 5, q = i % 2 ? r * 0.5 : r; s[i ? "lineTo" : "moveTo"](cos(a) * q, sin(a) * q); }
  return s;
};
function workshop(kit) {
  const paint = kit.mat(kit.WHITE).clone();
  paint.vertexColors = true;
  const tint = new THREE.Color(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3();

  const ready = (mesh, parent) => { mesh.castShadow = mesh.receiveShadow = true; if (parent) parent.add(mesh); return mesh; };

  /* collects painted shapes, then mesh() welds them into one */
  const part = () => {
    const bits = [];
    const api = {
      add(geo, hex, pos = [0, 0, 0], rot = [0, 0, 0], size = 1) {
        const g = geo.index ? geo.toNonIndexed() : geo.clone();
        size = typeof size === "number" ? [size, size, size] : size;
        g.applyMatrix4(M.compose(P.set(...pos), Q.setFromEuler(E.set(...rot)), S.set(...size)));
        bits.push([g, tint.set(hex).clone()]);
        return api;
      },
      box: (w, h, d, hex, pos, r = 0.12, rot) => api.add(kit.box(w, h, d, min(r, w * 0.49, h * 0.49, d * 0.49)), hex, pos, rot),
      puck: (r, h, hex, pos, rot, b) => api.add(puckGeo(r, h, b), hex, pos, rot),
      /* disc facing the viewer */
      dot: (r, hex, pos, d = 0.1) => api.add(puckGeo(r, d, 0.04, 26), hex, pos, [PI / 2, 0, 0]),
      ball: (r, hex, pos, size) => api.add(new THREE.SphereGeometry(r, 22, 16), hex, pos, undefined, size),
      ring: (R, r, hex, pos, rot, arc) => api.add(new THREE.TorusGeometry(R, r, 14, 44, arc), hex, pos, rot),
      rod(a, b, r, hex) {
        const v = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), g = new THREE.CapsuleGeometry(r, v.length(), 6, 14);
        g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.clone().normalize()));
        return api.add(g, hex, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]);
      },
      tick: (s, hex, [x, y, z], d = 0.12) => api
        .box(s * 0.5, s * 0.2, d, hex, [x - s * 0.27, y - s * 0.1, z], 0.05, [0, 0, -PI / 4])
        .box(s * 0.95, s * 0.2, d, hex, [x + s * 0.16, y + s * 0.06, z], 0.05, [0, 0, PI / 4]),
      lines: (w, n, hex, [x, y, z], gap = 0.2, h = 0.09) => {
        for (let i = 0; i < n; i++) { const q = w * [1, 0.82, 0.55][i % 3]; api.box(q, h, 0.07, hex, [x - (w - q) / 2, y - i * gap, z], 0.035); }
        return api;
      },
      geo() {
        const n = bits.reduce((s, [g]) => s + g.attributes.position.count, 0);
        const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3);
        let o = 0;
        for (const [g, c] of bits) {
          pos.set(g.attributes.position.array, o * 3);
          nor.set(g.attributes.normal.array, o * 3);
          for (let i = 0; i < g.attributes.position.count; i++) col.set([c.r, c.g, c.b], (o + i) * 3);
          o += g.attributes.position.count;
          g.dispose();
        }
        const out = new THREE.BufferGeometry();
        out.setAttribute("position", new THREE.BufferAttribute(pos, 3));
        out.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
        out.setAttribute("color", new THREE.BufferAttribute(col, 3));
        return out;
      },
      mesh: (parent, x = 0, y = 0, z = 0) => { const m = ready(new THREE.Mesh(api.geo(), paint), parent); m.position.set(x, y, z); return m; },
      /* one shape, many copies, one draw call */
      many(parent, n, mat = paint) {
        const m = ready(new THREE.InstancedMesh(api.geo(), mat, n), parent);
        m.frustumCulled = false;
        m.put = (i, x, y, z, rx = 0, ry = 0, rz = 0, s = 1) => m.setMatrixAt(i, M.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), S.setScalar(max(s, 0.0001))));
        return m;
      },
    };
    return api;
  };

  /* a floor tipped towards the viewer; at() turns floor positions into scene positions */
  const stage = (floor, rx, ry = 0, k = 1) => {
    const group = new THREE.Group(), root = new THREE.Group(), v = new THREE.Vector3();
    root.position.y = floor;
    root.rotation.set(rx, ry, 0);
    root.scale.setScalar(k);
    group.add(root);
    const seat = (x, y, z, s, rotY = 0, rotZ = 0, mood = "calm") => {
      v.set(x, y, z).multiplyScalar(k).applyEuler(root.rotation);
      return { x: v.x, y: v.y + floor, z: v.z, s: s * k, rotY: rotY + ry, rotZ, mood };
    };
    return { group, root, seat };
  };
  const holder = (parent, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };
  const glow = (hex, opacity = 1) => new THREE.MeshBasicMaterial({ color: hex, transparent: opacity < 1, opacity, depthWrite: opacity === 1, side: THREE.DoubleSide });
  const skin = (geo, parent) => ready(new THREE.Mesh(geo, paint), parent);
  return { ...kit, skin, part, stage, holder, glow };
}


/* big flat letters: painted once, and again when the web font arrives */
function lettering(w, h, draw, px = 128) {
  const c = document.createElement("canvas"); c.width = w * px; c.height = h * px;
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const paint = () => { const g = c.getContext("2d"); g.setTransform(px, 0, 0, px, 0, 0); g.clearRect(0, 0, w, h); g.textAlign = "center"; g.textBaseline = "middle"; draw(g); map.needsUpdate = true; };
  paint(); document.fonts?.load('800 40px "Bricolage Grotesque"').then(paint, () => {});
  return map;
}
const face = (size) => `800 ${size}px "Bricolage Grotesque", Arial, sans-serif`;
const decal = (w, h, map) => new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, transparent: true, toneMapped: false, depthWrite: false }));

/* ---------- 1. count: a gym scoreboard that counts the postings up to 43 ---------- */
function count(kit) {
  const { part, stage, holder, NAVY, INK, WHITE, YELLOW, CORAL, BLUE } = workshop(kit);
  const { group, root, seat } = stage(-3.7, 0.1, -0.12);
  part().box(7.4, 4.9, 0.7, NAVY, [0, 3.35, 0], 0.4).box(6.7, 0.14, 0.12, YELLOW, [0, 5.36, 0.36], 0.05)
    .rod([-2.6, 0.1, 0], [-2.6, 1.2, 0], 0.2, INK).rod([2.6, 0.1, 0], [2.6, 1.2, 0], 0.2, INK)
    .box(1.7, 0.3, 1.9, INK, [-2.6, 0.15, 0], 0.14).box(1.7, 0.3, 1.9, INK, [2.6, 0.15, 0], 0.14).mesh(root);
  const title = decal(6.4, 0.7, lettering(6.4, 0.7, (g) => { g.fillStyle = "#fff"; g.font = face(0.5); g.fillText("aide jobs posted", 3.2, 0.36); }));
  title.position.set(0, 1.42, 0.37); root.add(title);
  const digits = lettering(20, 3, (g) => { g.fillStyle = "#14213d"; g.font = face(3.1); for (let i = 0; i < 10; i++) g.fillText(i, i * 2 + 1, 1.64); }, 96);
  const cards = [-1.55, 1.55].map((x) => {
    const g = holder(root, x, 3.55, 0.42); part().box(2.8, 3.2, 0.24, WHITE, [0, 0, 0], 0.2).mesh(g);
    const map = digits.clone(); map.repeat.x = 0.1; map.needsUpdate = true;
    const d = decal(2, 3, map); d.position.z = 0.135; g.add(d); g.map = map;
    return g;
  });
  const seam = part().box(2.8, 0.045, 0.05, GREY, [-1.55, 3.55, 0.57], 0.02).box(2.8, 0.045, 0.05, GREY, [1.55, 3.55, 0.57], 0.02); seam.mesh(root);
  /* a bell on the corner that rings at 43 */
  const bell = holder(root, 2.7, 5.8, 0); part().ball(0.46, CORAL, [0, 0.32, 0], [1, 0.9, 1]).puck(0.6, 0.16, CORAL, [0, 0.1, 0]).ball(0.12, YELLOW, [0, 0.78, 0]).mesh(bell);
  const set = (c, n) => { c.map.offset.x = n / 10; };
  const at = (p) => 43 * glide(p, 0.16, 0.5);
  return {
    group,
    update(p, t) {
      const v = at(p), n = Math.round(v), run = v > 0.2 && v < 42.8;
      set(cards[0], Math.floor(n / 10)); set(cards[1], n % 10);
      cards[1].scale.y = run ? 0.35 + 0.65 * abs(cos(PI * (v - n))) ** 0.5 : 1;
      cards[1].rotation.x = run ? sin(v * PI * 2) * 0.12 : 0;
      const ten = abs(v / 10 - Math.round(v / 10)); cards[0].scale.y = run ? 0.4 + 0.6 * clamp(ten * 14) : 1;
      bell.rotation.z = sin(p * 260) * 0.35 * bump(p, 0.49, 0.62) + sin(t * 1.4) * 0.02;
    },
    seats: [
      (p, t) => withArms(seat(-4.0, 0, 1.5, 2.35, 0.5 + sin(t * 0.7) * 0.06, 0, p < 0.2 ? "calm" : p < 0.5 ? "surprised" : "happy"), 0.4, p > 0.16 && p < 0.56 ? 2.1 : wave(t)),
      (p, t) => withArms(seat(-0.6, 5.8 + hop(p, 0.5, 0.58, 0.9), 0, 2.15, sin(t * 0.6) * 0.12, 0, p < 0.5 ? "look" : "happy"), p > 0.49 ? 2.6 : 0.6, p > 0.49 ? 2.6 : 0.6),
      (p, t) => withArms(seat(4.0, 0, 1.6, 2.4, -0.45, 0, p < 0.5 ? "look" : "happy"), p < 0.5 ? 1.9 : 0.5, 0.4),
    ],
  };
}

/* ---------- 2. week: a wall clock runs through the school day, 8 to 3 ---------- */
function week(kit) {
  const { part, stage, holder, NAVY, INK, WHITE, YELLOW, CORAL, BLUE, SKY, mat } = workshop(kit);
  const { group, root, seat } = stage(-4.2, 0.08, 0.14);
  const R = 3.05, CY = 4.1, Z = 0.5, hourAt = (h) => PI / 2 - (h / 12) * PI * 2;
  const body = part().puck(R, 0.9, NAVY, [0, CY, 0], [PI / 2, 0, 0], 0.26).puck(R - 0.34, 0.14, WHITE, [0, CY, Z - 0.09], [PI / 2, 0, 0], 0.04);
  for (let i = 0; i < 12; i++) if (i % 3) { const a = hourAt(i); body.box(0.1, 0.34, 0.06, INK, [cos(a) * 2.42, CY + sin(a) * 2.42, Z], 0.03, [0, 0, a - PI / 2]); }
  for (const s of [-1, 1]) body.rod([s * 1.5, 1.6, 0], [s * 2.05, 0.2, 0.2], 0.22, NAVY).ball(0.3, INK, [s * 2.07, 0.24, 0.2]);
  body.mesh(root);
  const nums = decal(5.4, 5.4, lettering(5.4, 5.4, (g) => { g.fillStyle = "#14213d"; g.font = face(0.72); [12, 3, 6, 9].forEach((n, i) => { const a = hourAt(i * 3); g.fillText(n, 2.7 + cos(a) * 2.22, 2.75 - sin(a) * 2.22); }); }));
  nums.position.set(0, CY, Z + 0.02); root.add(nums);
  /* the shift, drawn as a slice that opens behind the hour hand */
  const slice = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: YELLOW, toneMapped: false })); slice.position.set(0, CY, Z - 0.012); root.add(slice);
  const N = 60, ring = new Float32Array((N + 2) * 3), idx = []; for (let i = 0; i < N; i++) idx.push(0, i + 2, i + 1);
  slice.geometry.setAttribute("position", new THREE.BufferAttribute(ring, 3)); slice.geometry.setIndex(idx); slice.frustumCulled = false;
  const hand = (len, w, hex, z) => { const g = holder(root, 0, CY, z); part().box(w, len, 0.12, hex, [0, len / 2 - 0.2, 0], w * 0.45).mesh(g); return g; };
  const hour = hand(1.75, 0.3, INK, Z + 0.12), minute = hand(2.35, 0.2, CORAL, Z + 0.26);
  part().puck(0.27, 0.2, INK, [0, CY, Z + 0.34], [PI / 2, 0, 0], 0.08).mesh(root);
  /* things that belong to the day: an apple, a stack of books */
  const books = holder(root, 3.35, 0, 0.6);
  part().box(1.9, 0.36, 1.3, CORAL, [0, 0.18, 0], 0.08).box(1.7, 0.36, 1.2, WHITE, [-0.06, 0.54, 0], 0.08).box(1.76, 0.12, 1.26, BLUE, [-0.06, 0.68, 0], 0.05).box(1.76, 0.12, 1.26, BLUE, [-0.06, 0.4, 0], 0.05).box(1.6, 0.32, 1.2, YELLOW, [0.05, 0.9, 0], 0.08).mesh(books);
  const time = (p) => 8 + 7 * glide(p, 0.18, 0.62);
  return {
    group,
    update(p, t) {
      const h = time(p);
      hour.rotation.z = hourAt(h) - PI / 2; minute.rotation.z = -(h % 1) * PI * 2;
      for (let i = 0; i <= N; i++) { const a = hourAt(lerp(8, h, i / N)); ring[(i + 1) * 3] = cos(a) * 2.02; ring[(i + 1) * 3 + 1] = sin(a) * 2.02; }
      slice.geometry.attributes.position.needsUpdate = true; slice.visible = h > 8.02;
    },
    seats: [
      (p, t) => withArms(seat(-3.35, hop(p, 0.6, 0.68, 0.5), 1.3, 2.6, 0.42, 0, p < 0.6 ? "look" : "happy"), 0.4, p < 0.6 ? 1.9 : wave(t)),
      (p, t) => withArms(seat(0, CY + R - 0.08 + hop(p, 0.62, 0.7, 0.6), 0, 2.1, sin(t * 0.5) * 0.14, sin(p * 50) * 0.05 * bump(p, 0.2, 0.6), p < 0.62 ? "calm" : "happy"), p > 0.61 ? 2.5 : 0.9, p > 0.61 ? 2.5 : 0.9),
      (p, t) => withArms(seat(3.35, 1.06, 0.62, 2.35, -0.4, 0, p < 0.3 ? "look" : "calm"), p < 0.62 ? 1.7 : 0.5, 0.4),
    ],
  };
}

/* ---------- 3. road: a small planet with six stops, one for each step ---------- */
const STOPS = 6;
export const stopAt = (q) => { const f = clamp(q, 0, 0.9999) * STOPS, i = Math.floor(f); return min(STOPS - 1, i + glide(f - i, 0.72, 1)); };
function road(kit) {
  const { part, holder, NAVY, INK, WHITE, YELLOW, CORAL, BLUE, SKY, MINT, GREEN, WOOD } = workshop(kit);
  const group = new THREE.Group(), tip = holder(group, 0, -4.1, 0); tip.rotation.x = 0.16;
  const ball = holder(tip), R = 3.7, STEP = (PI * 2) / STOPS;
  const land = part().puck(R - 0.1, 3.4, LEAF, [0, 0, 0], [PI / 2, 0, 0], 0.5).puck(R, 1.35, YELLOW, [0, 0, 0.95], [PI / 2, 0, 0], 0.1);
  for (let i = 0; i < 30; i++) { const a = (i / 30) * PI * 2; land.box(0.36, 0.07, 0.11, WHITE, [sin(a) * R, cos(a) * R, 0.95], 0.03, [0, 0, -a]); }
  for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.5 + i * 0.27; land.dot(0.12 + (i % 3) * 0.05, [WHITE, YELLOW, CORAL][i % 3], [cos(a) * r, sin(a) * r, 1.72], 0.08); }
  for (const [x, y, r] of [[-1.5, 1.3, 0.8], [1.6, -0.9, 1.0], [-0.7, -1.9, 0.7], [1.5, 1.7, 0.5]]) land.dot(r, 0x5cc796, [x, y, 1.69], 0.05);
  land.mesh(ball);
  /* each stop is built upright on the ground, then turned to its place on the rim */
  const stops = [
    (b) => {                                                                       // the form
      b.box(2.3, 2.9, 0.3, WHITE, [0, 1.65, 0], 0.14).box(1.7, 0.34, 0.08, NAVY, [0, 2.62, 0.17], 0.05).lines(1.7, 3, GREY, [0, 2.12, 0.17], 0.3, 0.11).box(1.0, 0.4, 0.12, YELLOW, [0, 0.72, 0.18], 0.16);
      b.rod([1.35, 0.9, 0.35], [1.75, 2.5, 0.2], 0.13, CORAL).add(new THREE.ConeGeometry(0.13, 0.34, 14), WOOD, [1.27, 0.62, 0.38], [0, 0, PI - 0.24]);
    },
    (b) => {                                                                       // talking, and calling references
      b.box(2.2, 1.5, 0.4, WHITE, [-0.5, 2.15, 0], 0.42).add(new THREE.ConeGeometry(0.3, 0.6, 4), WHITE, [-0.95, 1.25, 0], [PI, 0, 0.3]);
      for (let i = 0; i < 3; i++) b.dot(0.16, NAVY, [-1.05 + i * 0.55, 2.15, 0.22]);
      b.box(1.0, 1.9, 0.26, INK, [1.25, 1.1, 0.1], 0.2, [0, 0, -0.12]).box(0.82, 1.5, 0.06, BLUE, [1.25, 1.12, 0.24], 0.08, [0, 0, -0.12]).rod([1.1, 1.3, 0.3], [1.38, 0.95, 0.3], 0.09, WHITE);
    },
    (b) => {                                                                       // practice test and paperwork
      b.box(2.3, 0.42, 1.2, CORAL, [0, 0.36, 0], 0.09).box(2.1, 0.42, 1.1, BLUE, [0.08, 0.78, 0], 0.09).box(2.2, 0.36, 1.1, NAVY, [-0.05, 1.17, 0], 0.09);
      b.box(1.5, 1.8, 0.14, WHITE, [-0.45, 2.2, 0], 0.08, [0, 0, 0.09]).tick(0.75, GREEN, [-0.45, 2.42, 0.1]).lines(1.05, 2, GREY, [-0.4, 1.82, 0.1], 0.24, 0.1);
      b.box(1.0, 0.38, 0.12, 0xffb79a, [0.85, 1.85, 0.1], 0.18, [0, 0, 0.6]).box(0.32, 0.32, 0.08, WHITE, [0.85, 1.85, 0.16], 0.05, [0, 0, 0.6]);
    },
    (b) => {                                                                       // the referral, in the post
      b.rod([0, 0, 0], [0, 1.1, 0], 0.17, INK).box(1.9, 1.25, 1.2, BLUE, [0, 1.6, 0], 0.4).box(1.2, 0.12, 0.08, INK, [0, 1.85, 0.6], 0.04).rod([1.0, 1.5, 0], [1.0, 2.35, 0], 0.07, CORAL).box(0.5, 0.32, 0.1, CORAL, [1.22, 2.3, 0], 0.05);
      b.box(1.5, 1.0, 0.12, WHITE, [0, 2.65, 0.25], 0.08, [-0.1, 0, -0.1]).rod([-0.66, 3.1, 0.3], [0, 2.68, 0.36], 0.035, GREY).rod([0.6, 2.98, 0.3], [0, 2.68, 0.36], 0.035, GREY).dot(0.16, CORAL, [0, 2.66, 0.36]);
    },
    (b) => {                                                                       // the school
      b.box(3.2, 1.6, 1.2, WHITE, [0, 0.95, 0], 0.08).box(1.2, 2.3, 1.35, SKY, [0, 1.3, 0.05], 0.08).add(new THREE.ConeGeometry(1.08, 0.8, 4), CORAL, [0, 2.84, 0.05], [0, PI / 4, 0]);
      for (const x of [-1.15, 1.15]) b.box(1.15, 0.2, 1.4, CORAL, [x, 1.8, 0], 0.08).box(0.34, 0.5, 0.06, BLUE, [x - 0.24, 1.05, 0.61], 0.04).box(0.34, 0.5, 0.06, BLUE, [x + 0.24, 1.05, 0.61], 0.04);
      b.box(0.62, 1.05, 0.1, NAVY, [0, 0.7, 0.75], 0.06).dot(0.3, WHITE, [0, 1.85, 0.74]).rod([0, 1.85, 0.8], [0, 2.02, 0.8], 0.03, INK).rod([0, 1.85, 0.8], [0.11, 1.8, 0.8], 0.03, INK).rod([0, 3.1, 0], [0, 3.75, 0], 0.05, INK).box(0.62, 0.36, 0.06, YELLOW, [0.34, 3.55, 0], 0.03);
    },
    (b) => {                                                                       // the check-in, on a calendar
      b.box(2.5, 2.4, 0.4, WHITE, [0, 1.55, 0], 0.16).box(2.5, 0.62, 0.46, CORAL, [0, 2.5, 0], 0.16).rod([-0.7, 2.6, 0.1], [-0.7, 3.0, 0.1], 0.09, INK).rod([0.7, 2.6, 0.1], [0.7, 3.0, 0.1], 0.09, INK);
      for (let i = 0; i < 12; i++) b.box(0.4, 0.4, 0.08, i === 5 || i === 11 ? YELLOW : SKY, [-0.87 + (i % 4) * 0.58, 1.86 - Math.floor(i / 4) * 0.55, 0.2], 0.07);
      b.tick(0.4, NAVY, [-0.29, 1.32, 0.28], 0.08).tick(0.4, NAVY, [0.87, 0.77, 0.28], 0.08);
    },
  ].map((build, i) => { const turn = holder(ball), g = holder(turn, 0, R - 0.14, -0.55); turn.rotation.z = -i * STEP; const b = part(); build(b); b.mesh(g); return g; });
  /* trees between the stops */
  for (let i = 0; i < STOPS; i++) { const turn = holder(ball), g = holder(turn, 0, R - 0.14, -0.7); turn.rotation.z = -(i + 0.5) * STEP; part().rod([0, 0, 0], [0, 0.6, 0], 0.1, WOOD).ball(0.5, i % 2 ? GREEN : MINT, [0, 1.0, 0], [1, 1.25, 1]).mesh(g); }
  const LEAD = [[0], [1], [0, 1], [1], [2], [1]];                                  // whose turn it is at each stop
  const seat = (i, x) => (p, t) => {
    const at = stopAt(p), n = Math.round(at), moving = clamp(1 - abs(abs(at - Math.floor(at)) - 0.5) * 2) , mine = LEAD[n].includes(i) ? clamp(1 - moving * 2.4) : 0;
    const f = clamp(p, 0, 0.9999) * STOPS, jump = mine ? hop(f - Math.floor(f), 0.06, 0.24, 0.8) : 0, y = Math.sqrt(R * R - x * x) + 0.05, z = 1.35;
    return { x, y: -4.1 + y * cos(0.16) - z * sin(0.16) + jump, z: z * cos(0.16) + y * sin(0.16) + mine * 0.25, s: 1.6, rotY: lerp(-x * 0.16, 0, mine) + moving * 0.9, rotZ: -x * 0.1, walk: at * 3.2, stride: min(1, moving * 1.6), mood: mine > 0.4 ? "happy" : moving > 0.3 ? "calm" : "look", armL: mine > 0.4 ? 1.1 : undefined, armR: mine > 0.4 ? wave(t) : undefined };
  };
  return {
    group,
    update(p, t) { const at = stopAt(p); ball.rotation.z = at * STEP; stops.forEach((g, i) => { const near = clamp(1 - abs(at - i)); g.scale.setScalar(lerp(0.74, 1.24, near)); g.rotation.z = sin(t * 1.2 + i) * 0.015; }); },
    seats: [seat(0, -2.05), seat(1, 0.55), seat(2, 2.2)],
  };
}

/* ---------- 4. bus: the school bus drives in with everyone aboard ---------- */
function bus(kit) {
  const { part, stage, holder, INK, WHITE, SKY, BLUE, CORAL, NAVY } = workshop(kit);
  const { group, root, seat } = stage(-4.0, 0.12, -0.2);
  const lane = part().box(24, 0.24, 4.4, 0x2b58a8, [0, -0.14, 0.4], 0.1); for (let i = 0; i < 11; i++) lane.box(1.2, 0.04, 0.16, WHITE, [-11 + i * 2.2, 0, 2.0], 0.02); lane.mesh(root);
  const car = holder(root), b = part();
  b.box(9.6, 3.3, 2.5, BUS, [-0.6, 2.75, 0], 0.4).box(2.4, 1.9, 2.3, BUS, [4.9, 1.95, 0], 0.4).box(9.2, 0.2, 2.3, WHITE, [-0.6, 4.42, 0], 0.1);
  for (const y of [1.55, 1.95]) b.box(9.4, 0.13, 2.56, INK, [-0.6, y, 0], 0.05);
  for (let i = 0; i < 4; i++) b.box(1.45, 1.25, 0.1, INK, [-4.2 + i * 1.72, 3.2, 1.24], 0.16).box(1.27, 1.07, 0.1, SKY, [-4.2 + i * 1.72, 3.2, 1.27], 0.12);
  b.box(1.3, 2.7, 0.1, INK, [3.0, 2.5, 1.24], 0.14).box(1.1, 2.5, 0.1, SKY, [3.0, 2.5, 1.27], 0.1).box(0.09, 2.5, 0.12, INK, [3.0, 2.5, 1.28], 0.03);
  b.box(0.14, 1.3, 2.0, SKY, [4.2, 3.35, 0], 0.05).box(0.5, 0.4, 2.7, INK, [6.05, 1.15, 0], 0.14).box(0.5, 0.4, 2.6, INK, [-5.4, 1.15, 0], 0.14);
  for (const z of [-0.75, 0.75]) b.puck(0.27, 0.16, WHITE, [6.1, 2.05, z], [0, 0, PI / 2], 0.05);
  for (const x of [-4.6, 3.4]) b.puck(0.2, 0.2, CORAL, [x, 4.6, 0.9], undefined, 0.08);
  b.mesh(car);
  const name = decal(6.4, 0.5, lettering(6.4, 0.5, (g) => { g.fillStyle = "#14213d"; g.font = face(0.42); g.fillText("SchoolLink", 3.2, 0.27); })); name.position.set(-1.7, 4.08, 1.262); car.add(name);
  const wheels = [-3.3, 4.6].map((x) => { const g = holder(car, x, 0.86, 1.1), w = part().puck(0.86, 0.5, INK, [0, 0, 0], [PI / 2, 0, 0], 0.16).puck(0.44, 0.56, WHITE, [0, 0, 0.02], [PI / 2, 0, 0], 0.08); for (let i = 0; i < 5; i++) { const a = (i / 5) * PI * 2; w.dot(0.07, NAVY, [cos(a) * 0.26, sin(a) * 0.26, 0.3]); } w.mesh(g); return g; });
  const stop = holder(car, 1.95, 2.6, 1.3); part().rod([0, 0, 0], [0, 0, 0.5], 0.07, INK).add(new THREE.CylinderGeometry(0.62, 0.62, 0.12, 8), CORAL, [0, 0, 0.6], [PI / 2, PI / 8, 0]).mesh(stop);
  const word = decal(1.1, 0.5, lettering(1.1, 0.5, (g) => { g.fillStyle = "#14213d"; g.font = face(0.36); g.fillText("Stop", 0.55, 0.26); })); word.position.z = 0.67; stop.add(word);
  const dust = part().ball(0.4, SKY, [0, 0, 0]).many(root, 6);
  const X = (p) => lerp(-22, 0.4, 1 - (1 - seg(p, 0.08, 0.46)) ** 2.4), drive = (p) => 1 - seg(p, 0.36, 0.46);
  const bob = (p, t) => abs(sin(X(p) * 2.1)) * 0.09 * drive(p) + sin(t * 9) * 0.008;
  const nose = (p) => -0.045 * bump(p, 0.36, 0.5);
  const ride = (x, y, z, s, mood, arms) => (p, t) => { const m = nose(p); return withArms(seat(X(p) + x - y * m, y + bob(p, t) + x * m + hop(p, 0.45, 0.52, 0.5), z, s, 0.2, m - 0.08 * drive(p), p < 0.42 ? "surprised" : mood), ...(p < 0.42 ? [2.6, 2.6] : arms(t))); };
  return {
    group,
    update(p, t) {
      const x = X(p); car.position.set(x, bob(p, t), 0); car.rotation.z = nose(p);
      wheels.forEach((w) => { w.rotation.z = -x / 0.86; });
      stop.scale.setScalar(max(0.001, pop(p, 0.46, 0.54, 2)));
      for (let i = 0; i < 6; i++) { const a = (p * 9 + i / 6) % 1, k = drive(p) * (x > -21 ? 1 : 0); dust.put(i, x - 6 - a * 3, 0.3 + a * 1.1, 0.6 + sin(i * 2.4) * 0.7, 0, 0, 0, k * sin(PI * a) * 0.9); }
      dust.instanceMatrix.needsUpdate = true;
    },
    seats: [ride(-3.6, 4.45, 0, 2.5, "happy", (t) => [0.6, wave(t)]), ride(-0.8, 4.45, 0, 2.45, "calm", () => [0.8, 0.8]), ride(2.2, 4.45, 0, 2.5, "look", () => [0.5, 1.8])],
  };
}

/* ---------- 5. ruler: two founders' worth of balance on an eraser ---------- */
function ruler(kit) {
  const { part, stage, holder, INK, WHITE, CORAL, BLUE, NAVY, WOOD, YELLOW } = workshop(kit);
  const { group, root, seat } = stage(-3.4, 0.14, 0.12);
  part().box(2.3, 1.5, 2.2, WHITE, [-0.0, 0.75, 0], 0.3).box(1.5, 1.54, 2.24, BLUE, [0, 0.75, 0], 0.08).mesh(root);
  const bar = holder(root, 0, 1.68, 0), b = part().box(9.4, 0.34, 1.7, WOOD, [0, 0, 0], 0.1).box(9.4, 0.36, 0.1, INK, [0, 0, 0.86], 0.03);
  for (let i = 0; i < 25; i++) b.box(0.05, 0.03, i % 4 ? 0.34 : 0.62, INK, [-4.4 + i * 0.367, 0.175, 0.66 - (i % 4 ? 0 : 0.14)], 0.01);
  b.mesh(bar);
  const tilt = (p) => keys(p, [[0.1, 0.2], [0.32, -0.2], [0.52, 0.16], [0.7, 0]]);
  const on = (x, s, turn, mood) => (p, t) => { const a = tilt(p) + sin(t * 1.1) * 0.012; return { ...seat(x * cos(a) - 0.17 * sin(a), 1.68 + x * sin(a) + 0.17, 0, s, turn, a * 0.6, mood(p)) }; };
  /* a paper plane goes round */
  const plane = holder(root), wing = new THREE.Shape(); [[0, 0.9], [0.62, -0.6], [0, -0.35], [-0.62, -0.6]].forEach(([x, y], i) => wing[i ? "lineTo" : "moveTo"](x, y)); wing.closePath();
  part().add(flatGeo(wing, 0.04), WHITE, [0, 0, 0], [-PI / 2, 0, 0]).box(0.07, 0.34, 1.0, NAVY, [0, -0.18, 0.05], 0.03).mesh(plane);
  return {
    group,
    update(p, t) {
      bar.rotation.z = tilt(p) + sin(t * 1.1) * 0.012;
      const a = p * PI * 2.6 + t * 0.12, x = cos(a) * 4.2, z = sin(a) * 2.6;
      plane.position.set(x, 6.2 + sin(a * 2) * 0.5, z); plane.rotation.set(0.1, -a, 0.35, "YXZ");
    },
    seats: [
      (p, t) => withArms(on(-3.7, 2.7, 0.35, (q) => (q < 0.6 ? "surprised" : "happy"))(p, t), 1.8, p > 0.6 ? wave(t) : 1.8),
      (p, t) => withArms(on(3.7, 2.7, -0.35, (q) => (q < 0.6 ? "happy" : "calm"))(p, t), 1.7, 1.7),
      (p, t) => withArms(on(0, 2.55, 0, (q) => (q < 0.6 ? "effort" : "happy"))(p, t), 1.7, 1.7),
    ],
  };
}

/* ---------- 6. ask: a question mark that turns out to be friendly ---------- */
function ask(kit) {
  const { part, stage, holder, CORAL, YELLOW, BLUE, NAVY, WHITE } = workshop(kit);
  const { group, root, seat } = stage(-3.9, 0.1, 0.16);
  part().box(4.6, 0.7, 2.4, NAVY, [0, 0.35, 0], 0.16).box(4.3, 0.44, 2.5, WHITE, [0.12, 0.35, 0.0], 0.06).box(4.0, 0.6, 2.2, YELLOW, [0.1, 1.0, 0], 0.16).mesh(root);
  const mark = holder(root, 0, 1.3, 0), dot = holder(root, 0, 1.3, 0);
  part().ring(1.25, 0.46, CORAL, [0, 3.7, 0], [0, 0, -PI / 2 + 0.1], PI * 1.42).rod([0, 2.42, 0], [0, 1.72, 0], 0.46, CORAL).ball(0.46, CORAL, [0, 2.45, 0]).ball(0.46, CORAL, [-1.17, 4.12, 0]).mesh(mark);
  part().ball(0.56, CORAL, [0, 0.56, 0]).mesh(dot);
  return {
    group,
    update(p, t) { dot.position.y = 1.3 + hop(p, 0.3, 0.4, 0.4) + hop(p, 0.42, 0.5, 0.25); mark.position.y = 1.3 + hop(p, 0.33, 0.44, 0.7); mark.rotation.y = sin(t * 0.8) * 0.22; mark.rotation.z = sin(t * 0.6) * 0.03; },
    seats: [
      (p, t) => withArms(seat(-3.4, 0, 0.9, 2.6, 0.45, 0, p < 0.4 ? "look" : "happy"), 0.4, p < 0.45 ? 2.9 : 0.6),
      (p, t) => withArms(seat(3.35, 0, 0.9, 2.45, -0.4, 0, "calm"), 1.5, 0.4),
      (p, t) => withArms(seat(0.15, 1.3 + 4.95 + hop(p, 0.33, 0.44, 0.9), 0, 1.9, 0.1, 0, p > 0.32 && p < 0.44 ? "surprised" : "look"), 0.7, 0.7),
    ],
  };
}

export const props = { count, week, road, bus, ruler, ask };
