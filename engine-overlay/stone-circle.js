// JONINO: "How you invented the Hawaiian fishpond" (stone circle in the ocean). 720x1280, 30 fps, 64.2 s = 1927 frames.
// The world is built here; every cut is keyed to the word clock (shorts/stone-circle/timing.js, made from script.txt).
import * as THREE from 'three';
import { makeStage, V, ss, clamp01, lerp, lerpV } from './stage.js';
import { makeMoves } from './moves.js';
import { wear } from './wear.js';
import { TIMING } from '../shorts/stone-circle/timing.js';
import LOOK from '../shorts/stone-circle/look.js';

const PI = Math.PI;
const S = await makeStage({ sun: LOOK.sun, grade: LOOK.grade });
const { scene } = S;
if (S.ao) S.ao.enabled = false;           // ambient occlusion off: much cheaper per frame on a CPU
const { L, C, END } = S.clock(TIMING);
let _s = 12345; const rnd = () => (_s = (_s * 16807) % 2147483647) / 2147483647;
const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const wrapA = (a) => { a = (a + PI) % (2 * PI); if (a < 0) a += 2 * PI; return a - PI; };
const canvasTex = (w, h, draw, rep) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; if (rep) t.repeat.set(rep, rep); t.anisotropy = 8; return t; };
const RC = V(0, 0, 7), R = 3.3;                 // ring centre and radius
const GATE_A = PI / 2;                          // the gate faces the sea (+z)
scene.fog = new THREE.Fog('#cfe4ee', 90, 520);

// ------------------------------------------------------------ ground: sand shelf, then a slope into the sea
const sandY = (z) => -Math.min(Math.max(z - 14, 0), 40) * 0.07;
const sandTex = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#c3ae92'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 9000; i++) { const v = 150 + rnd() * 90; g.fillStyle = `rgba(${v | 0},${(v * 0.9) | 0},${(v * 0.72) | 0},0.5)`; g.fillRect(rnd() * w, rnd() * h, 1.5, 1.5); } }, 160);
sandTex.colorSpace = THREE.SRGBColorSpace;
const sandGeo = new THREE.PlaneGeometry(500, 500, 1, 125); sandGeo.rotateX(-PI / 2);
{ const p = sandGeo.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, sandY(p.getZ(i))); sandGeo.computeVertexNormals(); }
const sand = new THREE.Mesh(sandGeo, new THREE.MeshStandardMaterial({ map: sandTex, roughness: 1 })); sand.receiveShadow = true; scene.add(sand);

// ------------------------------------------------------------ hills and palms
for (const [x, z, sx, sy, sz, col] of [[-120, -210, 110, 46, 70, '#3f6e3c'], [40, -230, 140, 58, 80, '#376634'], [170, -200, 100, 40, 60, '#44763f'], [-260, -190, 90, 50, 60, '#2f5a30']]) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12), new THREE.MeshStandardMaterial({ color: col, roughness: 1 })); m.scale.set(sx, sy, sz); m.position.set(x, -6, z); scene.add(m); }
const frondGeo = new THREE.PlaneGeometry(0.7, 3.4, 2, 8);
{ const p = frondGeo.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i) + 1.7, x = p.getX(i), k = y / 3.4;
  p.setZ(i, k * k * 1.3); p.setX(i, x * (1 - 0.55 * k)); p.setY(i, y); } frondGeo.computeVertexNormals(); }
const frondMat = new THREE.MeshStandardMaterial({ color: '#4a8a35', side: THREE.DoubleSide, roughness: 0.7 });
const trunkMat = new THREE.MeshStandardMaterial({ color: '#7a6548', roughness: 0.95 });
for (let i = 0; i < 44; i++) {
  const x = -80 + rnd() * 160, z = -8 - rnd() * 26, h = 6 + rnd() * 5, g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.z = (rnd() - 0.5) * 0.4;
  const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.26, h, 8), trunkMat); tr.position.y = h / 2; tr.castShadow = true; g.add(tr);
  for (let k = 0; k < 10; k++) { const pv = new THREE.Group(); pv.position.y = h; pv.rotation.y = k * (2 * PI / 10) + rnd() * 0.3;
    const f = new THREE.Mesh(frondGeo, frondMat); f.rotation.x = PI / 2 - (0.35 + rnd() * 0.5); f.scale.setScalar(0.9 + rnd() * 0.5); pv.add(f); g.add(pv); }
  scene.add(g); }

// ------------------------------------------------------------ the sea (shallow turquoise near the beach, deep blue far out)
const ripTex = (() => { const n = 256, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'), im = g.createImageData(n, n);
  const h = (x, y) => { const u = x / n * 2 * PI, v = y / n * 2 * PI; return Math.sin(u * 3 + v * 2) * 0.5 + Math.sin(u * 5 - v * 4 + 1) * 0.3 + Math.sin(u * 9 + v * 7 + 2) * 0.18 + Math.sin(u * 2 - v * 6) * 0.4; };
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const dx = (h(x + 1, y) - h(x - 1, y)) * 3, dy = (h(x, y + 1) - h(x, y - 1)) * 3, l = Math.hypot(dx, dy, 1), k = (y * n + x) * 4;
    im.data[k] = (-dx / l * 0.5 + 0.5) * 255; im.data[k + 1] = (-dy / l * 0.5 + 0.5) * 255; im.data[k + 2] = (1 / l * 0.5 + 0.5) * 255; im.data[k + 3] = 255; }
  g.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; })();
const seaGeo = new THREE.PlaneGeometry(900, 600, 1, 40); seaGeo.rotateX(-PI / 2);
{ const p = seaGeo.attributes.position, a = new THREE.Color('#86d9c7'), b = new THREE.Color('#1a7c9a'), c = new THREE.Color(), col = [];
  for (let i = 0; i < p.count; i++) { c.copy(a).lerp(b, clamp01((p.getZ(i) + 300) / 140)); col.push(c.r, c.g, c.b); } seaGeo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); }
ripTex.repeat.set(120, 80);
const seaMat = new THREE.MeshPhysicalMaterial({ vertexColors: true, transparent: true, opacity: 0.8, roughness: 0.06, metalness: 0, envMapIntensity: 1.5, normalMap: ripTex, normalScale: new THREE.Vector2(0.5, 0.5), depthWrite: false });
const sea = new THREE.Mesh(seaGeo, seaMat); sea.position.set(0, 0.5, 297); scene.add(sea);
const foamMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.5, depthWrite: false });
const foam = new THREE.Mesh(new THREE.PlaneGeometry(900, 1.4).rotateX(-PI / 2), foamMat); foam.position.set(0, 0.5, -3); scene.add(foam);
const pondTex = ripTex.clone(); pondTex.needsUpdate = true; pondTex.repeat.set(9, 9);
const pond = new THREE.Mesh(new THREE.CircleGeometry(R - 0.3, 64).rotateX(-PI / 2), new THREE.MeshPhysicalMaterial({ color: '#3fb7a8', transparent: true, opacity: 0.72, roughness: 0.06, envMapIntensity: 1.4, normalMap: pondTex, normalScale: new THREE.Vector2(0.4, 0.4), depthWrite: false }));
pond.position.copy(RC); scene.add(pond);
const algae = new THREE.Mesh(new THREE.CircleGeometry(R - 0.4, 48).rotateX(-PI / 2), new THREE.MeshStandardMaterial({ color: '#5b8a3a', transparent: true, opacity: 0, roughness: 1 }));
algae.position.set(RC.x, 0.02, RC.z); scene.add(algae);
const waveMesh = new THREE.Mesh(new THREE.BoxGeometry(70, 1.0, 2.4), new THREE.MeshStandardMaterial({ color: '#dff3ef', transparent: true, opacity: 0.85, roughness: 0.3 })); waveMesh.visible = false; scene.add(waveMesh);

// ------------------------------------------------------------ the tide: sea level and pond level follow the story
const seaY = (t) => { let v = 0.5 - 0.82 * ss(L(3), L(3) + 2.8, t) + 0.75 * ss(L(5) + 0.4, L(5) + 1.4, t);
  v += 0.5 * ss(L(5) + 0.4, L(5) + 1.2, t) * (1 - ss(L(5) + 1.3, L(5) + 3, t));
  return v + 0.03 * Math.sin(t * 1.7); };
const pondY = (t) => {
  if (t < L(3)) return seaY(t);
  if (t < L(5) + 1.0) return 0.5 * (1 - ss(L(3) + 0.5, L(3) + 3.5, t));
  if (t < L(10)) return 0.3 * ss(L(5) + 1.0, L(5) + 2.2, t);
  return 0.3 + 0.25 * ss(L(10), L(11) + 0.5, t); };

// ------------------------------------------------------------ the stones: a low ring first, a wave breaks it, a thick wall replaces it
const stones = [];
for (const [ring, r, N] of [[0, R, 72], [1, R - 0.3, 66]]) for (let k = 0; k < 4; k++) for (let j = 0; j < N; j++) {
  const a = (j + (k % 2) * 0.5 + (rnd() - 0.5) * 0.25) * 2 * PI / N;
  const s = { ring, k, a, r: r + (rnd() - 0.5) * 0.08, sx: 0.17 + rnd() * 0.07, sy: 0.12 + rnd() * 0.05, sz: 0.17 + rnd() * 0.07, rot: [rnd() * 6, rnd() * 6, rnd() * 6], ord: rnd(), vel: [rnd(), rnd(), rnd()] };
  s.low = ring === 0 && k === 0; s.angOrd = ((a % (2 * PI)) + 2 * PI) % (2 * PI) / (2 * PI); s.fling = s.low && Math.abs(wrapA(a - GATE_A)) < 1.1; stones.push(s); }
const stoneGeo = new THREE.IcosahedronGeometry(1, 1);
{ const p = stoneGeo.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + (hash(p.getX(i) * 13.1 + p.getY(i) * 7.7 + p.getZ(i) * 3.3) - 0.5) * 0.28; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); } stoneGeo.computeVertexNormals(); }
const stoneMesh = new THREE.InstancedMesh(stoneGeo, new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.95 }), stones.length);
stoneMesh.castShadow = stoneMesh.receiveShadow = true; stoneMesh.frustumCulled = false;
{ const c = new THREE.Color(); stones.forEach((s, i) => { if (rnd() < 0.12) c.set('#cfcabc'); else c.setHSL(0.09 + rnd() * 0.05, 0.05, 0.11 + rnd() * 0.16); stoneMesh.setColorAt(i, c); }); }
scene.add(stoneMesh);
const D = new THREE.Object3D(), ease = (u) => u * u * (3 - 2 * clamp01(u));
function updateStones(t) {
  const tf = L(5) + 1.3, tr0 = L(6), tr1 = L(7) + 0.5, gapOpen = t > L(8) + 0.5;
  for (let i = 0; i < stones.length; i++) {
    const s = stones[i], thickT = tr0 + s.ord * (tr1 - tr0), lowT = L(1) + s.angOrd * (L(2) - L(1)) * 0.9, appear = s.low ? lowT : thickT;
    let show = t >= appear;
    if (show && gapOpen && Math.abs(wrapA(s.a - GATE_A)) < 0.17) show = false;
    if (!show) { D.scale.set(0, 0, 0); D.position.set(0, -5, 0); D.updateMatrix(); stoneMesh.setMatrixAt(i, D.matrix); continue; }
    const bx = RC.x + s.r * Math.cos(s.a), bz = RC.z + s.r * Math.sin(s.a), by = 0.14 + s.k * 0.28 + s.sy * 0.3;
    let x = bx, y = by, z = bz, tt = appear, tum = 0;
    if (s.low && s.fling && t >= tf) {
      if (t < thickT) { const u = Math.min(t - tf, 1.0); x = bx + (s.vel[0] - 0.5) * 3 * u; z = bz - (1.5 + s.vel[1] * 3) * u; y = Math.max(0.12, by + 3 * s.vel[2] * u - 4.9 * u * u); tum = u * 4; tt = -9; }
      else tt = thickT;
    }
    const drop = tt < -1 ? 0 : (1 - ease((t - tt) / 0.35)) * 1.6;
    D.position.set(x, y + drop, z); D.rotation.set(s.rot[0] + tum, s.rot[1], s.rot[2] + tum * 0.5); D.scale.set(s.sx, s.sy, s.sz); D.updateMatrix(); stoneMesh.setMatrixAt(i, D.matrix);
  }
  stoneMesh.instanceMatrix.needsUpdate = true;
}

// ------------------------------------------------------------ the sluice gate (wooden sticks), deck and crane
const wood = new THREE.MeshStandardMaterial({ color: '#8d6b45', roughness: 0.9 });
const gateG = new THREE.Group(); scene.add(gateG);
const GZ = RC.z + R, sticks = [];
for (let i = 0; i < 12; i++) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 1.15, 6), wood); m.position.set((i - 5.5) * 0.095, 0.575, GZ); m.castShadow = true; gateG.add(m); sticks.push(m); }
const rails = [0.35, 0.8].map((y) => { const m = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.05, 0.05), wood); m.position.set(0, y, GZ + 0.04); gateG.add(m); return m; });
for (const sx of [-0.62, 0.62]) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.3, 8), wood); m.position.set(sx, 0.65, GZ); m.castShadow = true; gateG.add(m); }
const craneG = new THREE.Group(); scene.add(craneG);
{ const deck = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.55, 1.7), wood); deck.position.set(0, 0.275, 11.45); deck.castShadow = deck.receiveShadow = true; craneG.add(deck);
  for (const sx of [-1.05, 1.05]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 2.6, 8), wood); p.position.set(sx, 1.3, 11.45); p.castShadow = true; craneG.add(p); }
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.3, 8).rotateZ(PI / 2), wood); beam.position.set(0, 2.6, 11.45); craneG.add(beam);
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.6, 8).rotateX(PI / 2), wood); arm.position.set(0, 2.6, 10.2); craneG.add(arm); }
const basketG = new THREE.Group(); craneG.add(basketG);
const basketMat = new THREE.MeshStandardMaterial({ color: '#c9a35a', roughness: 0.9, side: THREE.DoubleSide });
basketG.add(new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.3, 0.34, 18, 1, true), basketMat));
{ const rim = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.025, 6, 18).rotateX(PI / 2), basketMat); rim.position.y = 0.17; basketG.add(rim);
  const bot = new THREE.Mesh(new THREE.CircleGeometry(0.3, 18).rotateX(-PI / 2), basketMat); bot.position.y = -0.16; basketG.add(bot); }
const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1, 5), new THREE.MeshStandardMaterial({ color: '#d9c9a0' })); craneG.add(rope);

// ------------------------------------------------------------ fish
const fishBodyGeo = new THREE.SphereGeometry(1, 10, 8), fishTailGeo = new THREE.ConeGeometry(1, 1, 4);
const fishMatA = new THREE.MeshStandardMaterial({ color: '#aeb9bd', roughness: 0.35, metalness: 0.3 }), fishMatB = new THREE.MeshStandardMaterial({ color: '#6f8790', roughness: 0.4, metalness: 0.2 });
function makeFish(i) { const g = new THREE.Group(), body = new THREE.Mesh(fishBodyGeo, i % 3 ? fishMatA : fishMatB); body.scale.set(0.2, 0.06, 0.055); body.castShadow = true;
  const tail = new THREE.Mesh(fishTailGeo, fishMatB); tail.scale.set(0.05, 0.1, 0.012); tail.rotation.z = -PI / 2; tail.position.x = -0.06;
  const pv = new THREE.Group(); pv.position.x = -0.18; pv.add(tail); g.add(body, pv); g.userData.tail = pv; return g; }
const FISH = Array.from({ length: 26 }, (_, i) => { const g = makeFish(i); scene.add(g); const sa = rnd() * 2 * PI, sr = Math.sqrt(rnd()) * 2.5;
  return { g, big: i % 2 === 1, a0: rnd() * 2 * PI, ri: 0.6 + (i * 0.37) % 2.0, w: (0.35 + (i % 5) * 0.06) * (i % 3 === 0 ? -1 : 1), off: rnd() * 10, sx: RC.x + sr * Math.cos(sa), sz: RC.z + sr * Math.sin(sa), i }; });
const basketFish = Array.from({ length: 4 }, (_, i) => { const g = makeFish(i + 30); g.scale.setScalar(1.3); g.position.set((i - 1.5) * 0.15, 0.08 + (i % 2) * 0.05, (i % 2 ? 0.1 : -0.1)); g.rotation.set(0, i * 1.1, 0.3); basketG.add(g); return g; });
const swimAt = (f, t) => { const a = f.a0 + f.w * t, sg = Math.sign(f.w); return { x: RC.x + f.ri * Math.cos(a), z: RC.z + f.ri * Math.sin(a), hd: -Math.atan2(Math.cos(a) * sg, -Math.sin(a) * sg) }; };
function updateFish(t, sy, py) {
  for (const f of FISH) { const g = f.g; let mode = 'hide', x = 0, y = 0, z = 0, hd = 0, sc = f.big ? 1.45 : 0.95;
    if (t < L(2)) { if (sy > 0.3) { mode = 'go'; x = -7 + ((f.off * 3 + t * (1.2 + (f.i % 4) * 0.3)) % 14); z = 11 + (f.i % 7) * 0.9; y = Math.max(0.06, sy - 0.2); hd = 0; sc = 0.95; } }
    else if (t < L(3) + 1.2) { if (py > 0.2) { mode = 'go'; const p = swimAt(f, t); x = p.x; z = p.z; hd = p.hd; y = Math.max(0.1, py - 0.2); } }
    else if (t < L(5) + 1.3) { mode = 'lie'; }
    else if (t >= L(7) + 0.3 && py > 0.2) {
      mode = 'go'; const p = swimAt(f, t); x = p.x; z = p.z; hd = p.hd; y = Math.max(0.1, py - 0.2);
      if (!f.big && t >= L(11) && t < L(12) + 0.4) { const u = clamp01((t - L(11) - f.i * 0.04) / (L(12) - L(11))), p0 = swimAt(f, L(11)), ex = (f.i % 4 - 1.5) * 0.8;
        const a1 = ss(0, 0.5, u), a2 = ss(0.5, 1, u); x = lerp(lerp(p0.x, RC.x, a1), ex, a2); z = lerp(lerp(p0.z, GZ - 0.1, a1), GZ + 3.4, a2); hd = -PI / 2; y = Math.max(0.1, py - 0.2); }
      else if (!f.big && t >= L(12) + 0.4) mode = 'hide';
      if (f.big && t >= L(12) && t < L(13)) { const k = 0.5 + 0.5 * Math.sin((t - L(12)) * 5 + f.i); x = lerp(x, (f.i % 5 - 2) * 0.35, 0.8); z = lerp(z, GZ - 0.55 + k * 0.25, 0.85); hd = -PI / 2; }
      sc = f.big ? 1.45 * (1 + 0.45 * ss(L(16), L(17), t)) : 0.95; }
    if (mode === 'hide') { g.visible = false; continue; }
    g.visible = true; g.userData.tail.rotation.y = Math.sin(t * 11 + f.off) * 0.5; g.scale.setScalar(sc);
    if (mode === 'go') { g.position.set(x, y, z); g.rotation.set(0, hd, 0); }
    else { const dec = Math.exp(-(t - L(3) - 1.2) * 0.35); g.position.set(f.sx, 0.05, f.sz); g.rotation.set(Math.sin(t * 9 + f.off) * 0.4 * dec, f.off, 1.3); g.userData.tail.rotation.y = Math.sin(t * 16 + f.off) * 0.7 * dec; g.visible = py < 0.12; }
  }
}

// ------------------------------------------------------------ the worker (orange shirt, yellow cap) and a shovel
let _deck = false;
const M = makeMoves({ place: S.place, groundAt: (x, z) => (_deck && Math.abs(x) < 1.2 && z > 10.6 && z < 12.3) ? 0.55 : 0 });
const { you } = await S.castFrom(LOOK);
try { wear(you, 'cap', { color: '#f2b705' }); } catch (e) { console.log('LOG wear failed', e.message); }
const shovel = new THREE.Group(); { const h = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.25, 6), wood), b = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.26, 0.02), new THREE.MeshStandardMaterial({ color: '#8f979c', metalness: 0.6, roughness: 0.4 }));
  h.position.y = 0.62; b.position.y = -0.02; shovel.add(h, b); shovel.rotation.set(0.35, 0.4, 0.15); shovel.position.set(-1.7, 0.12, 3.9); shovel.visible = false; scene.add(shovel); }
const mound = new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 8), new THREE.MeshStandardMaterial({ color: '#b9a283', roughness: 1 })); mound.scale.set(1.2, 0.35, 1); mound.position.set(-2.9, 0.05, 3.0); mound.visible = false; scene.add(mound);

// ------------------------------------------------------------ one shot per script line
const face = (x, z) => Math.atan2(RC.x - x, RC.z - z);
const WK = Array(20).fill(null);
WK[0] = [-0.5, 2.4, 0]; WK[1] = [-1.8, 3.3, face(-1.8, 3.3)]; WK[6] = [2.8, 5.0, face(2.8, 5.0)]; WK[14] = [-2.3, 3.4, face(-2.3, 3.4)];
WK[17] = [0, 11.5, PI]; WK[18] = [0, 11.5, PI]; WK[19] = [0.9, 11.6, PI + 0.5];
const SH = [
  { p: [[-0.6, 1.5, 0.6], [0.2, 1.45, 1.6]], l: [[0, 0.9, 12], [0, 0.9, 12]], f: 44 },
  { p: [[-3.4, 0.75, 2.0], [-2.2, 0.8, 3.2]], l: [[0.2, 0.3, 7], [0.4, 0.3, 7]], f: 44 },
  { p: [[0.2, 9.5, 9.0], [0.1, 8.0, 8.6]], l: [[0, 0, 7], [0, 0, 7]], f: 50 },
  { p: [[0.3, 1.3, 14.0], [0.2, 1.1, 12.4]], l: [[0, 0.3, 6], [0, 0.25, 6]], f: 46 },
  { p: [[1.3, 0.55, 5.0], [0.9, 0.45, 5.5]], l: [[0, 0.1, 7], [0, 0.1, 7]], f: 40 },
  { p: [[-5.5, 1.7, 3.0], [-4.5, 1.5, 3.6]], l: [[0, 0.8, 9.5], [0, 0.7, 8.5]], f: 46 },
  { p: [[-3.2, 1.3, 2.6], [-1.8, 1.3, 3.6]], l: [[0.6, 0.7, 7], [0.6, 0.7, 7]], f: 44 },
  { p: [[7.0, 1.5, 12.0], [5.5, 1.5, 11.0]], l: [[0, 0.7, 8.5], [0, 0.7, 8.5]], f: 46 },
  { p: [[0.2, 8.5, 10.0], [0.1, 7.0, 9.4]], l: [[0, 0.4, 7.6], [0, 0.4, 7.6]], f: 50 },
  { p: [[0.8, 1.0, 13.6], [0.3, 0.95, 12.8]], l: [[0, 0.5, 10.3], [0, 0.5, 10.3]], f: 42 },
  { p: [[3.8, 3.6, 14.0], [2.6, 3.0, 12.6]], l: [[0, 0.2, 9.4], [0, 0.2, 9.4]], f: 44 },
  { p: [[0.5, 0.4, 11.5], [0.2, 0.38, 11.0]], l: [[0, 0.35, 10.0], [0, 0.35, 10.0]], f: 46 },
  { p: [[-0.9, 0.45, 8.9], [-0.6, 0.42, 9.2]], l: [[0, 0.3, 10.2], [0, 0.3, 10.2]], f: 46 },
  { p: [[-5.2, 2.6, 10.5], [-4.0, 2.3, 9.5]], l: [[0, 0.3, 7], [0, 0.3, 7]], f: 46 },
  { p: [[-0.5, 1.3, 1.0], [0.5, 1.25, 1.4]], l: [[-2.2, 0.9, 3.3], [-2.2, 0.9, 3.3]], f: 44 },
  { p: [[0.2, 6.0, 11.5], [0.1, 5.0, 11.0]], l: [[0, 0, 7.4], [0, 0, 7.4]], f: 50 },
  { p: [[3.6, 1.2, 4.8], [2.2, 1.1, 5.8]], l: [[0, 0.2, 7], [0, 0.2, 7]], f: 46 },
  { p: [[-3.2, 1.7, 14.2], [-2.4, 1.7, 13.2]], l: [[0, 1.2, 10.3], [0, 1.2, 10.3]], f: 44 },
  { p: [[-4.2, 1.7, 14.0], [-3.2, 2.3, 13.0]], l: [[0, 1.5, 10.3], [0, 1.8, 10.3]], f: 44 },
  { p: [[0, 3.0, 22.0], [0, 3.8, 26.0]], l: [[0, 0.8, 7], [0, 0.8, 7]], f: 42 },
];
const shotAt = (t) => { let i = 0; for (let k = 0; k < TIMING.lines.length; k++) if (t >= C(k)) i = k; return i; };
function world(t, i) {
  const sy = seaY(t), py = pondY(t);
  sea.position.y = sy; foam.position.y = sy + 0.01; ripTex.offset.set(t * 0.012, t * 0.02); pondTex.offset.set(-t * 0.02, t * 0.015);
  pond.visible = t > L(1) + 1 && py > 0.03; pond.position.y = py + 0.006;
  algae.material.opacity = 0.75 * ss(L(15), L(15) + 2.5, t); algae.visible = algae.material.opacity > 0.01 && py > 0.1;
  const wu = (t - L(5)) / 1.4; waveMesh.visible = t > L(5) && t < L(5) + 2.6;
  if (waveMesh.visible) { waveMesh.position.set(0, sy + 0.4, lerp(36, 8.5, clamp01(wu))); waveMesh.scale.y = 0.6 + 0.7 * ss(0, 0.9, wu); waveMesh.material.opacity = 0.85 * (1 - ss(L(5) + 1.5, L(5) + 2.6, t)); }
  updateStones(t); updateFish(t, sy, py);
  const g = ss(L(9), L(9) + 1.3, t); gateG.visible = g > 0.001; sticks.forEach((m) => { m.scale.y = Math.max(0.001, g); m.position.y = 0.575 * g; }); rails.forEach((m) => { m.visible = g > 0.8; });
  craneG.visible = t >= L(17) - 0.3; _deck = craneG.visible;
  const u1 = clamp01((t - L(17)) / (L(18) - L(17))), u2 = clamp01((t - L(18)) / (L(19) - L(18)));
  const by = t < L(18) ? lerp(1.5, 0.28, ss(0.05, 0.8, u1)) : lerp(0.28, 1.9, ss(0, 0.6, u2)), bz = lerp(9.6, 11.45, ss(0.5, 1, u2));
  basketG.position.set(0, by, bz); basketFish.forEach((f) => { f.visible = t >= L(18) - 0.2; });
  const top = by + 0.34; rope.scale.y = Math.max(0.05, 2.6 - top); rope.position.set(0, (2.6 + top) / 2, bz);
  shovel.visible = mound.visible = i === 14;
}
const shot = (t) => {
  const i = shotAt(t); world(t, i);
  const sh = SH[i], t0 = L(i), t1 = i + 1 < SH.length ? L(i + 1) : END, u = ease((t - t0) / (t1 - t0));
  const w = WK[i]; if (w) M.stand(you, w[0], w[1], w[2], t, { k: 0 });
  S.camAt(t, lerpV(V(...sh.p[0]), V(...sh.p[1]), u), lerpV(V(...sh.l[0]), V(...sh.l[1]), u), sh.f, { hand: 0.7 });
};
window.__SHOTS = TIMING.lines.map((l, i) => C(i));
const VIEWS = { wide() { world(40, 13); S.setCam(V(0, 3.0, 22), V(0, 0.8, 7), 42); } };
S.film({ timing: TIMING, views: VIEWS, reset: () => {}, shot, punch: /^$/, sfx: [], check: {} });

// ------------------------------------------------------------ captions: ONE word at a time, white on a black pill (the reference's style)
const capEl = document.getElementById('cap'), flat = TIMING.lines.flatMap((l) => l.words), baseRender = window.renderAt;
window.renderAt = async (t) => { const r = await baseRender(t); let w = null;
  for (let i = 0; i < flat.length; i++) { const nx = flat[i + 1]; if (t >= flat[i].t0 && t < (nx ? nx.t0 : flat[i].t1 + 0.3)) { w = flat[i]; break; } }
  if (w && t > w.t1 + 0.35) w = null;
  if (!w) { capEl.textContent = ''; } else { capEl.textContent = w.w.replace(/[.,?!]+$/, '').toUpperCase(); capEl.style.opacity = '1'; capEl.style.transform = `scale(${0.9 + 0.1 * clamp01((t - w.t0) / 0.09)})`; }
  return r; };
