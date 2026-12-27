/* The closing artwork: 43 yellow chairs hang in a swirl, then land as a classroom.
   Everything is a function of scroll progress p (0 to 1), so it plays the same both ways.
   Sections: layout (pure) > motion (pure) > scene (three.js) > page. */

const COUNT = 43;                       // aide job postings counted; the last chair is the one in front
const LONE = COUNT - 1;
const GROUND = '#0f2c61';

const rad = (deg) => (deg * Math.PI) / 180;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, k) => a + (b - a) * k;
const smooth = (k) => { k = clamp(k); return k * k * (3 - 2 * k); };
const smoother = (k) => { k = clamp(k); return k * k * k * (k * (6 * k - 15) + 10); };
const span = (p, from, to) => clamp((p - from) / (to - from));

/* ---------- Layout ---------- */

// Rows are arcs around a point in front of the class; every chair faces that point.
// The class sits a little to the back right, which leaves the upper left free for the words.
const SHAPES = {
  wide: { rows: [13, 11, 10, 8], first: 6.1, gap: 1.42, pitch: 1.24, turn: 17, reach: 3.2 },
  tall: { rows: [8, 8, 7, 7, 6, 6], first: 5.6, gap: 1.3, pitch: 1.12, turn: 14, reach: 3.2 },
};

const FRONT = { x: 0.55, z: 0.3 };       // the lone chair, off the axis so it stands clear of the front row

function seats(shape) {
  const { rows, first, gap, pitch, turn, reach } = shape;
  const t = rad(turn), centre = { x: -Math.sin(t) * reach, z: Math.cos(t) * reach };
  const out = [];
  rows.forEach((n, row) => {            // back row first: it lands first
    const r = first + (rows.length - 1 - row) * gap;
    for (let k = 0; k < n; k++) {
      const a = t + ((k - (n - 1) / 2) * pitch) / r;
      out.push({ x: centre.x + Math.sin(a) * r, z: centre.z - Math.cos(a) * r, face: -a });
    }
  });
  out.push({ ...FRONT, face: rad(-16) });
  return out;
}

// The swirl is drawn in front of the camera: `angle` and `radius` place a chair on the picture,
// `depth` is how far away it hangs. Chairs are spaced evenly along the curve in real units.
const SWIRLS = {
  wide: { x: 0.5, y: -0.25, turns: 1.75, end: 235, radius: 1.42, power: 1.7, near: 3.6, far: 40, spin: 70, squeeze: 0.9 },
  tall: { x: 0.1, y: -0.5, turns: 1.75, end: 262, radius: 0.62, power: 1.3, near: 5.4, far: 50, spin: 70, squeeze: 0.8 },
};

function swirlCurve(swirl, tan) {
  const at = (s) => {
    const angle = rad(swirl.end + (1 - s) * 360 * swirl.turns);
    const radius = 0.08 + swirl.radius * s ** swirl.power, depth = swirl.far * (swirl.near / swirl.far) ** s;
    return { angle, radius, depth };
  };
  const N = 600, length = [0];
  let last = null;
  for (let k = 0; k <= N; k++) {
    const { angle, radius, depth } = at(k / N), w = radius * depth * tan;
    const v = [Math.cos(angle) * w, Math.sin(angle) * w, depth];
    if (last) length.push(length[k - 1] + Math.hypot(v[0] - last[0], v[1] - last[1], v[2] - last[2]));
    last = v;
  }
  const spots = [];
  for (let i = 0, k = 0; i < COUNT; i++) {
    const want = i === LONE ? length[N] : length[N] * 0.955 * (i / (COUNT - 2));   // the lone chair hangs a little apart
    while (k < N - 1 && length[k + 1] < want) k++;
    spots.push(at((k + clamp((want - length[k]) / (length[k + 1] - length[k] || 1))) / N));
  }
  return { spots, step: length[N] / (COUNT - 1) };
}

/* ---------- Motion ---------- */

// When each chair lets go and when it touches down. The lone chair goes last, into the light.
function flight(i) {
  if (i === LONE) return { from: 0.6, to: 0.88 };
  const from = 0.07 + 0.47 * (i / (COUNT - 2));
  return { from, to: from + 0.27 };
}

const FINAL = {
  wide: { azimuth: -7, elevation: 21, fov: 27, x: 0.17, y: -0.75, min: 13.8, max: 24 },
  tall: { azimuth: -5, elevation: 25, fov: 27, x: -0.1, y: -0.84, min: 15, max: 34 },
  short: { azimuth: -7, elevation: 21, fov: 27, x: 0.5, y: -0.72, min: 15, max: 26 },   // phones on their side
};

/* ---------- Scene ---------- */

function buildScene(THREE, RoundedBoxGeometry, canvas, small) {
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setClearColor(GROUND, 1);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  // The same neutral tone mapping as the hero classroom, so the yellow is the same yellow.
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
  scene.fog = new THREE.Fog(GROUND, 14, 46);
  const camera = new THREE.PerspectiveCamera(27, 1, 0.3, 90);

  /* ----- Light: a low afternoon sun from the left, cool sky, soft fill ----- */
  const studio = new THREE.Scene();
  studio.background = new THREE.Color('#7f8fb0');
  const panel = (color, power, pos, size) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(...size), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power) }));
    m.position.set(...pos); studio.add(m);
  };
  panel('#ffffff', 5, [0, 9, 0], [9, 0.2, 9]);
  panel('#ffe6c4', 5, [-9, 4, 3], [0.2, 6, 7]);
  panel('#cfe0ff', 3, [8, 3, 5], [0.2, 5, 7]);
  panel('#c79d70', 1, [0, -6, 0], [16, 0.2, 16]);
  const bake = () => { renderer.setClearColor(GROUND, 1); const pmrem = new THREE.PMREMGenerator(renderer); scene.environment = pmrem.fromScene(studio, 0.03).texture; pmrem.dispose(); };
  bake();

  const toSun = V(-0.78, 0.45, 0.36).normalize();
  const sun = new THREE.DirectionalLight('#ffedcf', 2.7);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(small ? 1536 : 2560);
  sun.shadow.radius = small ? 2 : 3; sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.02;
  const fill = new THREE.DirectionalLight('#fff8ee', 1.0);
  fill.position.set(3, 5, 11);
  const hemi = new THREE.HemisphereLight('#eaf0ff', '#cda98c', 1.1);
  scene.add(sun, sun.target, fill, hemi);

  // Afternoon light through one tall classroom window, lying on the floor around the lone chair.
  // Chairs outside it get only part of the sun once uDusk rises.
  const shared = { uGlow: { value: 0 }, uDusk: { value: 0 }, uSun: { value: toSun } };
  const WINDOW = /* glsl */`
    uniform float uGlow; uniform float uDusk; uniform vec3 uSun; varying vec3 vSpot;
    float band( float v, float a, float b, float s ) { return smoothstep( a - s, a + s, v ) * ( 1.0 - smoothstep( b - s, b + s, v ) ); }
    float windowLight( vec3 at ) {
      vec2 floorAt = at.xz - vec2( ${FRONT.x}, ${FRONT.z} ) - uSun.xz * ( at.y / uSun.y );
      vec2 along = normalize( -uSun.xz ), across = vec2( -along.y, along.x );
      float u = dot( floorAt, along ) + 0.8, v = dot( floorAt, across ) + 0.68;
      v += ( u - 2.4 ) * 0.16;
      float soft = 0.025 + 0.022 * max( u, 0.0 );
      float panes = band( u, 0.0, 1.62, soft ) + band( u, 1.78, 3.4, soft ) + band( u, 3.56, 5.18, soft );
      return panes * ( band( v, -1.4, -0.07, soft ) + band( v, 0.07, 1.4, soft ) );
    }`;
  const withWindow = (material, edit) => {
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, shared);
      shader.vertexShader = shader.vertexShader.replace('void main() {', 'varying vec3 vSpot;\nvoid main() {')
        .replace('#include <fog_vertex>', '#include <fog_vertex>\nvSpot = worldPosition.xyz;');
      shader.fragmentShader = edit(shader.fragmentShader);
    };
    return material;
  };

  /* ----- The chair, the same one as in the classroom ----- */
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();
  const parts = [];
  const add = (geo, color, pos, rot = [0, 0, 0], scale = [1, 1, 1]) => {
    const g = geo.index ? geo.toNonIndexed() : geo;
    parts.push({ g: g.applyMatrix4(M.compose(V(...pos), Q.setFromEuler(E.set(...rot)), V(...scale))), color: new THREE.Color(color) });
  };
  const box = (w, h, d, r) => new RoundedBoxGeometry(w, h, d, 5, r);
  const rod = (r1, r2, h) => new THREE.CylinderGeometry(r1, r2, h, 18);
  const SEAT = 0.36, YELLOW = '#ffc420', WHITE = '#fbfaf6', PALE = '#a9bfe8';
  // seat, gently dished
  const seat = box(0.56, 0.075, 0.52, 0.036);
  add(seat, YELLOW, [0, SEAT - 0.035, 0]);
  // back, curved around the sitter
  const back = new RoundedBoxGeometry(0.54, 0.27, 0.065, 5, 0.032);
  add(back, YELLOW, [0, SEAT + 0.43, -0.285], [-0.14, 0, 0]);
  for (const s of [-1, 1]) {
    add(rod(0.028, 0.028, 0.42), WHITE, [s * 0.2, SEAT + 0.2, -0.25], [-0.14, 0, 0]);
    for (const [z, lean] of [[0.2, -0.1], [-0.2, 0.1]]) {
      add(rod(0.036, 0.028, SEAT - 0.02), WHITE, [s * 0.225, SEAT / 2, z], [lean, 0, s * 0.1]);
      add(rod(0.034, 0.036, 0.045), PALE, [s * 0.2425, 0.022, z + Math.sign(z) * 0.0175], [lean, 0, s * 0.1]);
    }
    add(new THREE.SphereGeometry(0.021, 14, 8), WHITE, [s * 0.2, SEAT + 0.42, -0.25], [0, 0, 0], [1, 1, 0.5]);   // rivets
  }
  const total = parts.reduce((n, { g }) => n + g.attributes.position.count, 0);
  const chair = new THREE.BufferGeometry();
  const position = new Float32Array(total * 3), normal = new Float32Array(total * 3), color = new Float32Array(total * 3);
  let filled = 0;
  for (const { g, color: c } of parts) {
    position.set(g.attributes.position.array, filled * 3);
    normal.set(g.attributes.normal.array, filled * 3);
    for (let k = 0; k < g.attributes.position.count; k++) c.toArray(color, (filled + k) * 3);
    filled += g.attributes.position.count;
    g.dispose();
  }
  chair.setAttribute('position', new THREE.BufferAttribute(position, 3));
  chair.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  chair.setAttribute('color', new THREE.BufferAttribute(color, 3));

  const paint = withWindow(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.46, envMapIntensity: 0.5 }), (f) => f
    .replace('void main() {', `${WINDOW}\nvoid main() {`)
    .replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace(
      'getShadow( directionalShadowMap[ i ]', 'mix( 1.0, max( 0.55, 1.2 * windowLight( vSpot ) ), uDusk ) * getShadow( directionalShadowMap[ i ]')));
  const chairs = new THREE.InstancedMesh(chair, paint, COUNT);
  chairs.castShadow = chairs.receiveShadow = true;
  chairs.frustumCulled = false;
  scene.add(chairs);

  /* ----- Floor: exactly the page colour until light or shadow falls on it ----- */
  const floorPaint = withWindow(new THREE.ShadowMaterial({ transparent: false }), (f) => f
    .replace('void main() {', `${WINDOW}\nvoid main() {`)
    .replace('gl_FragColor = vec4( color, opacity * ( 1.0 - getShadowMask() ) );', `
      float lit = getShadowMask(), glow = windowLight( vSpot ) * uGlow;
      vec3 tone = mix( vec3( 0.0588, 0.1725, 0.3804 ), vec3( 0.031, 0.105, 0.262 ), ( 1.0 - lit ) * mix( 0.9, 1.0, glow ) );
      gl_FragColor = vec4( mix( tone, vec3( 0.953, 0.678, 0.443 ), glow * lit ), 1.0 );`)
    .replace('#include <tonemapping_fragment>', '').replace('#include <colorspace_fragment>', ''));
  floorPaint.fog = true;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(160, 160), floorPaint);
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true;
  scene.add(floor);

  // a soft dark touch under each chair, growing as it comes down
  const dot = document.createElement('canvas'); dot.width = dot.height = 128;
  const pen = dot.getContext('2d'), blot = pen.createRadialGradient(64, 64, 0, 64, 64, 64);
  blot.addColorStop(0, 'rgb(255 255 255/.75)'); blot.addColorStop(0.5, 'rgb(255 255 255/.4)'); blot.addColorStop(1, 'rgb(255 255 255/0)');
  pen.fillStyle = blot; pen.fillRect(0, 0, 128, 128);
  const touch = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.15, 1.1).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(dot), color: '#071a40', transparent: true, depthWrite: false, toneMapped: false }), COUNT);
  touch.frustumCulled = false;
  scene.add(touch);

  /* ----- State that depends on the size of the stage ----- */
  let W = 1, H = 1, kind = 'wide', homes = seats(SHAPES.wide), curve = null, blocks = [], rest = null;

  const orbit = (azimuth, elevation, distance) => V(
    Math.sin(rad(azimuth)) * Math.cos(rad(elevation)) * distance,
    Math.sin(rad(elevation)) * distance,
    Math.cos(rad(azimuth)) * Math.cos(rad(elevation)) * distance);

  // Look at `target`, but show it at (x, y) on the picture: a shift lens, so uprights stay upright.
  function aim(view) {
    camera.fov = view.fov; camera.aspect = W / H;
    camera.updateProjectionMatrix();
    camera.projectionMatrix.elements[8] = -view.x;
    camera.projectionMatrix.elements[9] = -view.y;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    camera.position.copy(view.target).add(orbit(view.azimuth, view.elevation, view.distance));
    camera.lookAt(view.target);
    camera.updateMatrixWorld();
  }
  const onPicture = (v) => { v.project(camera); return { x: (v.x + 1) * W / 2, y: (1 - v.y) * H / 2 }; };

  // Step back until no seated chair touches the words; on shallow stages, look from lower down.
  // The whole class also has to fit the width, so all 43 can be counted: centred on upright screens, else against the right edge.
  function findRest() {
    const f = FINAL[kind === 'wide' && H < 520 ? 'short' : kind];
    let view = null;
    for (const lower of [0, 4, 8, 12]) {
      for (let distance = f.min; distance <= f.max; distance += 0.4) {
        view = { ...f, distance, elevation: f.elevation - lower, target: V(0, 0, 0) };
        aim(view);
        const xs = homes.flatMap((h) => [-0.4, 0.4].map((dx) => onPicture(V(h.x + dx, 0.5, h.z)).x));
        const left = Math.min(...xs), right = Math.max(...xs);
        if (right - left > W - 24) continue;
        view.x += (kind === 'tall' ? W - left - right : 2 * Math.min(0, W - 12 - right)) / W;
        aim(view);
        const clear = homes.every((h) => [[-0.35, 0.95], [0.35, 0.95], [-0.35, 0], [0.35, 0]].every(([dx, y]) => {
          const s = onPicture(V(h.x + dx, y, h.z));
          return blocks.every((b) => s.x > b.right + 14 || s.y > b.bottom + 14);
        }));
        if (clear) return view;
      }
    }
    return view;
  }

  function resize(w, h, ratio, words) {
    W = w; H = h; blocks = words;
    kind = w / h < 0.95 ? 'tall' : 'wide';
    homes = seats(SHAPES[kind]);
    renderer.setPixelRatio(ratio); renderer.setSize(w, h, false);
    rest = findRest();
    scene.fog.near = rest.distance * 1.05; scene.fog.far = rest.distance * 3.2;
    curve = swirlCurve(SWIRLS[kind], Math.tan(rad(rest.fov / 2)));
    const mid = kind === 'wide' ? V(1.4, 0, -3.4) : V(0.6, 0, -4.4);
    sun.target.position.copy(mid);
    sun.position.copy(mid).addScaledVector(toSun, 22);
    Object.assign(sun.shadow.camera, { left: -9.5, right: 9.5, top: 9, bottom: -5.5, near: 1, far: 44 });
    sun.shadow.camera.updateProjectionMatrix();
  }

  /* ----- One frame ----- */
  const air = V(), ground = V(), pos = V(), size = V(), seen = V(), right = V(), up = V(), ahead = V();
  const qAir = new THREE.Quaternion(), qHome = new THREE.Quaternion(), qa = new THREE.Quaternion();
  const X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1);

  function setProgress(p) {
    // The camera starts low and close, then rises and backs off to see the whole class.
    const c = smoother(span(p, 0.02, 0.9));
    aim({
      fov: rest.fov, azimuth: lerp(rest.azimuth - 26, rest.azimuth, c), elevation: lerp(4, rest.elevation, c),
      distance: lerp(rest.distance * 0.72, rest.distance, c), target: V(0, lerp(1.6, 0, c), 0),
      x: rest.x, y: lerp(kind === 'tall' ? -0.74 : -0.55, rest.y, c),
    });
    camera.matrixWorld.extractBasis(right, up, ahead); ahead.negate();

    const swirl = SWIRLS[kind], aspect = W / H, tan = Math.tan(rad(rest.fov / 2));
    const shiftX = -camera.projectionMatrix.elements[8], shiftY = -camera.projectionMatrix.elements[9];
    const spin = rad(swirl.spin) * smooth(p / 0.95);

    for (let i = 0; i < COUNT; i++) {
      const s = curve.spots[i], h = homes[i], { from, to } = flight(i);
      const q = span(p, from, to);

      // hanging in the swirl
      const angle = s.angle + spin;
      const nx = swirl.x + (Math.cos(angle) * s.radius) / aspect, ny = swirl.y + Math.sin(angle) * s.radius * swirl.squeeze;
      air.copy(camera.position).addScaledVector(ahead, s.depth)
        .addScaledVector(right, (nx - shiftX) * s.depth * tan * aspect)
        .addScaledVector(up, (ny - shiftY) * s.depth * tan);
      qAir.copy(camera.quaternion)
        .multiply(qa.setFromAxisAngle(Z, (s.angle - rad(swirl.end)) * 0.5 + spin * 0.4 - 0.45))
        .multiply(qa.setFromAxisAngle(Y, -0.75 + 0.5 * Math.sin(i * 0.3 + spin * 1.4)))
        .multiply(qa.setFromAxisAngle(X, 0.55 + 0.25 * Math.cos(i * 0.23)));

      // coming down: glide over the seat first, then straight down
      const over = smoother(q / 0.8), fall = smoother(q) ** 1.35;
      ground.set(h.x, 0, h.z);
      pos.lerpVectors(air, ground, over);
      const hover = (i % 2 ? 1.6 : 3.2) * Math.sin(Math.PI * clamp(q)) * (1 - q);
      pos.y = Math.max(lerp(air.y, 0, fall), 0) + hover;
      if (q <= 0) pos.y = air.y;
      qHome.setFromAxisAngle(Y, h.face);
      qAir.slerp(qHome, smoother(q / 0.86));

      // keep off the words: slide down and to the right on the picture until clear
      const free = 1 - smooth(span(q, 0.8, 1));
      if (free) {
        seen.set(0, 0.47, 0).applyQuaternion(qAir).add(pos).applyMatrix4(camera.matrixWorldInverse);
        const d = Math.max(-seen.z, 0.5), half = 0.6 / ((d - 0.3) * tan);     // chair radius, in half picture heights
        let x = seen.x / (d * tan) + shiftX * aspect, y = seen.y / (d * tan) + shiftY, slide = 0;
        for (const b of blocks) {
          const dx = ((b.right / W) * 2 - 1) * aspect + half - x, dy = y - (1 - (b.bottom / H) * 2) + half;
          if (dx > 0 && dy > 0) { const push = Math.min(dx, dy); x += push; y -= push; slide += push; }
        }
        slide *= d * tan * free;
        pos.addScaledVector(right, slide).addScaledVector(up, -slide);
        if (q > 0) pos.y = Math.max(pos.y, 0);
      }

      // touch down: one small rock and squash, gone within a few percent of scroll
      const after = (p - to) / 0.05;
      let squash = 1;
      if (after > 0 && after < 1) {
        const wave = Math.sin(after * Math.PI * 2) * (1 - after) ** 2;
        squash = 1 - 0.07 * wave;
        qAir.multiply(qa.setFromAxisAngle(X, 0.05 * wave));
      }
      size.set(2 - squash, squash, 2 - squash);
      chairs.setMatrixAt(i, M.compose(pos, qAir, size));

      const near = q > 0.5 ? 1 - smooth(pos.y / 1.1) : 0;
      touch.setMatrixAt(i, M.compose(V(pos.x, 0.004 + i * 0.00005, pos.z), qHome, size.setScalar(Math.max(near, 0.0001))));
    }
    chairs.instanceMatrix.needsUpdate = touch.instanceMatrix.needsUpdate = true;
    shared.uGlow.value = 0.95 * smooth(span(p, 0.56, 0.86));
    shared.uDusk.value = smooth(span(p, 0.5, 0.86));
  }

  return {
    resize, setProgress, bake,
    render() { renderer.render(scene, camera); },
    inspect: () => ({ step: curve.step, chairs, camera, rest, blocks }),
    dispose() { renderer.dispose(); },
  };
}

/* ---------- Page ---------- */

function canDraw() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return Boolean(gl);
  } catch { return false; }
}

function start(root) {
  if (!canDraw()) return;                                        // the still stays
  const stage = root.querySelector('.finale-stage'), canvas = root.querySelector('.finale-canvas');
  const words = [root.querySelector('.finale-title'), root.querySelector('.finale-more')];
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const small = Math.min(innerWidth, innerHeight) < 700;
  let world = null, dead = false, visible = false, queued = 0, last = 0, slow = 0;
  let shown = -1, dirty = true, still = false;
  let ratio = Math.min(devicePixelRatio || 1, small ? 1.5 : 2);

  // Tall scroll only when motion is welcome and the words fit on one screen.
  function setMode() {
    root.classList.remove('is-tall');
    const fits = innerHeight >= 520 && stage.offsetHeight <= innerHeight + 2;
    still = calm.matches || !fits;
    root.classList.toggle('is-tall', !still);
  }
  function giveUp() {
    dead = true;
    root.classList.remove('has-scene', 'is-tall');
  }
  const progress = () => {
    if (still) return 1;
    const box = root.getBoundingClientRect();
    return clamp(-box.top / (box.height - stage.offsetHeight));
  };

  function frame(now) {
    queued = 0;
    if (dead || !world || !visible || document.hidden) { last = 0; return; }
    const gap = last ? (now - last) / 1000 : 0.016;
    last = now;
    const want = progress();
    let p = still || shown < 0 ? want : lerp(shown, want, 1 - Math.exp(-Math.min(gap, 0.1) * 12));   // evens out wheel steps
    if (Math.abs(want - p) < 0.0006) p = want;
    if (p !== shown || dirty) {
      slow = gap > 0.045 ? slow + 1 : Math.max(0, slow - 1);     // a device that cannot keep up gets fewer pixels
      if (slow > 14 && ratio > 1) { ratio = Math.max(1, ratio * 0.75); slow = 0; fit(); }
      world.setProgress(p); world.render();
      shown = p; dirty = false;
    }
    if (p !== want) wake(); else last = 0;
  }
  function wake() { if (!queued && !dead && world) queued = requestAnimationFrame(frame); }

  function fit() {
    if (!world || dead) return;
    const box = stage.getBoundingClientRect();
    if (!box.width || !box.height) return;
    world.resize(box.width, box.height, ratio, words.map((el) => {
      const r = el.getBoundingClientRect();
      return { right: r.right - box.left, bottom: r.bottom - box.top };
    }));
    dirty = true; wake();
  }

  root.classList.add('has-scene');
  setMode();
  let width = innerWidth;
  const relayout = () => { if (!dead) { setMode(); fit(); } };
  addEventListener('resize', () => { if (innerWidth !== width || innerHeight < 520 || !small) { width = innerWidth; relayout(); } });
  calm.addEventListener('change', relayout);
  new ResizeObserver(fit).observe(stage);
  addEventListener('scroll', wake, { passive: true });
  document.addEventListener('visibilitychange', wake);
  canvas.addEventListener('webglcontextlost', () => { dead = true; root.classList.remove('has-scene'); });
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; last = 0; if (visible) wake(); }, { rootMargin: '10% 0px' }).observe(stage);

  const soon = new IntersectionObserver(async ([entry]) => {
    if (!entry.isIntersecting) return;
    soon.disconnect();
    try {
      const [THREE, { RoundedBoxGeometry }] = await Promise.all([
        import('../assets/vendor/three.module.min.js'), import('../assets/vendor/RoundedBoxGeometry.js'), document.fonts?.ready,
      ]);
      world = buildScene(THREE, RoundedBoxGeometry, canvas, small);
      // after three.js has added its own listener, which must run first
      canvas.addEventListener('webglcontextrestored', () => { dead = false; root.classList.add('has-scene'); world.bake(); fit(); });
      setMode(); fit();
      world.setProgress(progress()); world.render();             // compile before it scrolls into view
      root.dispatchEvent(new CustomEvent('finale-ready', { detail: world }));
    } catch (error) {
      console.warn('The closing scene could not start, showing the still.', error);
      giveUp();
    }
  }, { rootMargin: '150% 0px' });
  soon.observe(root);
}

const root = document.querySelector('.finale');
if (root) start(root);
