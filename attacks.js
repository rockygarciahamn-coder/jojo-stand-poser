// Plays the attacks: moves a stand's joints and draws the effects out of blocks. The moves themselves are in moves.js.
// Directions are [right, up, forward] as the stand sees them, and every stand counts as 2 units tall with its feet at 0.
window.Attacks = (T, app) => {
const {scene, cam, orb, stage, sky, rays, lens, calm, pen: ink} = app, art = app.art || window.Things(T, ink), D = Math.PI / 180;
// In a world the stand hangs from root, which can be anywhere. on hears about every hit, and hide says which targets stay out of sight there.
const root = app.root || scene, cine = !app.root, on = app.on || (() => {}), hide = app.hide || (() => false); let far = 1;
const V = (r = 0, u = 0, f = 0) => new T.Vector3(-r, u, f > .8 ? .8 + (f - .8) * far : f), vec = a => Array.isArray(a) ? V(...a) : a.clone();
const rnd = (a = 1, b = 0) => b + Math.random() * (a - b), pick = a => a[Math.random() * a.length | 0], clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ease = {l: k => k, i: k => k ** 3, o: k => 1 - (1 - k) ** 3, io: k => k < .5 ? 4 * k ** 3 : 1 - (2 - 2 * k) ** 3 / 2, back: k => 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2};
const C = c => new T.Color(c).convertSRGBToLinear(), I = new T.Quaternion(), DOWN = new T.Vector3(0, -1, 0), UP = new T.Vector3(0, 1, 0);
const light = c => { const n = parseInt(c.slice(1), 16); return (n >> 16) * .299 + (n >> 8 & 255) * .587 + (n & 255) * .114 > 120 };

// ---------- poses ----------
// Limbs are [upper, lower], each [outward, up, forward], so left and right can share a shape.
const ARM = {
  down: [[.18, -1, .04], [.1, -1, .16]], low: [[.3, -.9, .45], [0, -.75, .7]], guard: [[.3, -.85, .3], [-.28, .55, .85]], lead: [[.25, -.45, .8], [-.2, .45, .9]],
  back: [[.4, -.4, -.85], [-.05, -.12, 1]], fwd: [[-.1, 0, 1], [-.04, 0, 1]], fwdUp: [[0, .4, 1], [0, .45, 1]], fwdDn: [[0, -.5, 1], [0, -.5, 1]],
  wide: [[1, .1, -.15], [.75, .8, .25]], out: [[1, -.05, 0], [1, 0, .05]], up: [[.2, 1, .05], [.05, 1, .1]], vee: [[.65, .9, 0], [.4, 1, .1]],
  cross: [[.25, -.5, .75], [-1, .4, .4]], hip: [[.75, -.7, -.2], [-.75, -.45, .45]], chop: [[.35, .95, -.2], [-.1, .75, -.7]], chin: [[.15, -.75, .6], [-.35, 1, .35]],
  hold: [[.2, -.75, .55], [-.25, -.05, 1]], face: [[.45, -.1, .9], [-.8, .8, -.05]], ground: [[.15, -1, .3], [0, -1, .15]], swipe: [[-.55, -.15, .85], [-.95, -.1, .35]], behind: [[.6, -.6, -.6], [.3, -.9, -.4]]};
const LEG = {
  st: [[.1, -1, .03], [.06, -1, 0]], wide: [[.38, -1, .05], [.2, -1, 0]], front: [[.15, -.9, .6], [.05, -1, -.12]], rear: [[.2, -1, -.45], [.12, -.9, -.65]],
  bend: [[.45, -.65, .75], [.1, -1, -.4]], kneel: [[.15, -1, .1], [.05, -.12, -1]], air: [[.15, -1, .15], [.1, -.85, -.5]], tuck: [[.2, -.2, 1], [.1, -1, -.35]], kick: [[0, .05, 1], [0, .1, 1]], deep: [[.55, -.3, .8], [.1, -1, -.25]]};
const P = {
  ready: {b: [6, 0, -10], u: [8, 0, -14], R: 'guard', L: 'lead', r: 'rear', l: 'front'},
  wind: {b: [2, 0, -18], u: [4, 0, -38], R: 'back', L: 'lead', r: 'rear', l: 'front'},
  hit: {b: [13, 0, 16], u: [16, 0, 34], R: 'fwd', L: 'back', r: [[.2, -1, -.6], [.1, -1, -.85]], l: [[.15, -.85, .75], [.05, -1, -.15]]},
  hitL: {b: [13, 0, -16], u: [16, 0, -34], R: 'back', L: 'fwd', r: [[.15, -.85, .75], [.05, -1, -.15]], l: [[.2, -1, -.6], [.1, -1, -.85]]},
  jabR: {b: [10, 0, 6], u: [12, 0, 20], R: 'fwd', L: 'back', r: 'rear', l: 'front'}, jabL: {b: [10, 0, -6], u: [12, 0, -20], R: 'back', L: 'fwd', r: 'rear', l: 'front'},
  reach: {b: [6, 0, 8], u: [8, 0, 22], R: 'fwd', L: 'down', r: 'rear', l: 'front'}, open: {b: [-6], u: [-10], h: [-8], R: 'wide', L: 'wide', r: 'wide', l: 'wide'},
  cross: {b: [10], u: [14], h: [12], R: 'cross', L: 'cross', r: 'wide', l: 'wide'}, calm: {R: 'down', L: 'down', r: 'st', l: 'st'}, raise: {b: [-4], u: [-6], h: [-14], R: 'up', L: 'down', r: 'wide', l: 'wide'},
  praise: {b: [-6], u: [-10], h: [-20], R: 'vee', L: 'vee', r: 'wide', l: 'wide'}, chop: {b: [-4, 0, -10], u: [-8, 0, -24], R: 'chop', L: 'lead', r: 'rear', l: 'front'},
  chopped: {b: [20, 0, 14], u: [26, 0, 26], h: [8], R: 'fwdDn', L: 'back', r: 'rear', l: 'bend'}, slam: {b: [30], u: [34], h: [14], R: 'ground', L: 'ground', r: 'deep', l: 'deep'},
  both: {b: [6], u: [8], R: 'fwd', L: 'fwd', r: 'rear', l: 'front'}, gather: {b: [8], u: [12], h: [6], R: 'hold', L: 'hold', r: 'wide', l: 'wide'}, float: {b: [4], u: [6], R: 'out', L: 'out', r: 'air', l: 'air', air: 1, go: [0, .3, 0]},
  think: {b: [0, 0, -8], u: [2, 0, -10], h: [6, 4, 0], R: 'chin', L: 'hip', r: 'st', l: 'wide'}, kick: {b: [-14, 0, 20], u: [-16, 0, 26], h: [0], R: 'out', L: 'guard', r: 'kick', l: 'st'}};
const mir = p => ({...p, R: p.L, L: p.R, r: p.l, l: p.r, b: p.b && [p.b[0], -(p.b[1] || 0), -(p.b[2] || 0)], u: p.u && [p.u[0], -(p.u[1] || 0), -(p.u[2] || 0)], h: p.h && [p.h[0], -(p.h[1] || 0), -(p.h[2] || 0)]});
const eul = (e = []) => new T.Quaternion().setFromEuler(new T.Euler((e[0] || 0) * D, (e[2] || 0) * D, (e[1] || 0) * D, 'YXZ'));  // [lean forward, tilt right, turn left]
const swing = (a, b) => new T.Quaternion().setFromUnitVectors(a, b), side = (a, s) => new T.Vector3(-a[0] * s, a[1], a[2]).normalize();

// What a stand can move, and how big each part is, measured from its joint.
function prep(m) {
  const s = m.s, P = s.mesh.p; m.rig = s.rig || {}; m.par = s.bones.map(b => b[0]); m.ex = []; m.ix = {}; m.solved = new Map();
  (s.n || '').split(' ').forEach((n, i) => { if (!(n in m.ix)) m.ix[n] = i });
  s.mesh.b.forEach((b, q) => { const v = s.bones[b][1], e = m.ex[b] = m.ex[b] || [9, 9, 9, -9, -9, -9]; for (let k = q * 12; k < q * 12 + 12; k++) { const a = k % 3, x = P[k] - v[a]; e[a] = Math.min(e[a], x); e[a + 3] = Math.max(e[a + 3], x) } });
  const whole = i => { const v = s.bones[i][1]; let e = m.ex[i] ? [...m.ex[i]] : null; s.bones.forEach((b, j) => { if (b[0] !== i) return; const x = whole(j), w = b[1]; if (!x) return; const y = x.map((n, a) => n + w[a % 3] - v[a % 3]); e = e ? e.map((n, a) => a < 3 ? Math.min(n, y[a]) : Math.max(n, y[a])) : y }); return e };
  m.whole = whole; const a = m.fit[0]; m.k = clamp(Math.max(a.s.y / 2, a.s.x / 2.4, a.s.z / 2.6), .2, 3.2);
  for (const k of ['aR', 'aL', 'lR', 'lL']) if (m.rig[k] && !m.ex[m.rig[k][1]]) m.ex[m.rig[k][1]] = whole(m.rig[k][1]) || [-.1, -.4, -.1, .1, 0, .1];
  m.head = m.rig.head != null ? m.ex[m.rig.head] && m.ex[m.rig.head][4] - m.ex[m.rig.head][1] > .12 ? m.ex[m.rig.head] : whole(m.rig.head) : null; m.ready2 = true }
const rest = (m, w) => m.B.map(b => (w ? w === 'jojo' : app.jojo()) ? b.userData.q : I);
function solve(m, p) {
  if (m.solved.has(p)) return m.solved.get(p);
  // Stands with arms start from the plain pose. The odd shapes, and poses marked only, start from the pose that is on.
  const g = m.rig, arms = !!g.aR && !p.only, G = [], out = [], b = eul(p.b), u = b.clone().multiply(eul(p.u)), base = arms && !p.base && !m.mvBase ? null : rest(m, p.base || m.mvBase), loc = {};
  for (const k in p.loc || {}) if (m.ix[k] != null) loc[m.ix[k]] = eul(p.loc[k]);
  if (arms || p.b) { if (g.lo != null) G[g.lo] = b; if (g.hi != null) G[g.hi] = u }
  if (g.head != null && (arms || p.h)) G[g.head] = eul(p.h);
  for (const [k, s, x] of [['aR', 1, p.R || arms && 'down'], ['aL', -1, p.L || arms && 'down'], ['lR', 1, p.r || arms && 'st'], ['lL', -1, p.l || arms && 'st']]) { const j = g[k]; if (!j || !x) continue;
    const a = typeof x === 'string' ? (k[0] === 'a' ? ARM : LEG)[x] : x, o = k[0] === 'a' ? u : I, q = swing(DOWN.clone().applyQuaternion(o), side(a[0], s)).multiply(o);
    G[j[0]] = q; G[j[1]] = swing(DOWN.clone().applyQuaternion(q), side(a[1], s)).multiply(q) }
  const done = []; const get = i => { if (done[i]) return done[i]; const o = m.par[i] < 0 ? I : get(m.par[i]);
    out[i] = loc[i] ? (base ? base[i].clone().multiply(loc[i]) : loc[i]) : G[i] ? o.clone().invert().multiply(G[i]) : base ? base[i] : I; return done[i] = o.clone().multiply(out[i]) };
  m.B.forEach((_, i) => get(i));
  const r = {q: out, root: p.rootq ? eul(p.root).multiply(p.rootq) : eul(p.root), go: V(...p.go || []), s: p.s || 1, g: p.air || !g.lR && !g.lL ? 0 : 1, piv: p.piv || 0}; m.solved.set(p, r); return r }
const copy = s => ({q: s.q.map(q => q.clone()), root: s.root.clone(), go: s.go.clone(), s: s.s, g: s.g, piv: s.piv});
function mix(o, a, b, k) { for (let i = 0; i < o.q.length; i++) o.q[i].copy(a.q[i]).slerp(b.q[i], k); o.root.copy(a.root).slerp(b.root, k); o.go.lerpVectors(a.go, b.go, k); for (const n of ['s', 'g', 'piv']) o[n] = a[n] + (b[n] - a[n]) * k; return o }
function wear(m, s) { const t = m.top; m.B.forEach((b, i) => { b.quaternion.copy(s.q[i]); b.matrixAutoUpdate = true }); t.quaternion.copy(s.root); t.scale.setScalar(s.s);
  const pv = new T.Vector3(0, s.piv * m.k + m.floor, 0); t.position.copy(s.go).multiplyScalar(m.k).add(pv).sub(pv.clone().multiplyScalar(s.s).applyQuaternion(s.root)); if (act && act.yaw) { const c = new T.Vector3(m.fit[0].c.x, 0, m.fit[0].c.z), y = new T.Quaternion().setFromAxisAngle(UP, act.yaw * D); t.quaternion.premultiply(y); t.position.sub(c).applyQuaternion(y).add(c) }
  t.updateMatrixWorld(true);
  if (s.g > .001) { let lo = 1e9; for (const k of ['lR', 'lL']) { const j = m.rig[k]; if (!j) continue; const e = m.ex[j[1]]; for (const z of [e[2], e[5]]) lo = Math.min(lo, root.worldToLocal(m.B[j[1]].localToWorld(new T.Vector3((e[0] + e[3]) / 2, e[1], z))).y) }
    if (lo < 1e8) { t.position.y += (m.floor + s.go.y * m.k - lo) * s.g; t.updateMatrixWorld(true) } } }

// ---------- effects ----------
const G = new T.Group(); root.add(G); const flip = q => root === scene ? q : q.premultiply(root.getWorldQuaternion(new T.Quaternion()).invert()); const list = {moves: {}, base: {}}; let live = [], act = null, frozen = false, jolt = 0, view = null, bg = null, lines = null, eye = null, ended = null;
const UNIT = ink.geo(new T.BoxGeometry(1, 1, 1), {round: .5}), BALL = new T.SphereGeometry(1, 12, 9), FLAT = new T.PlaneGeometry(2.04, 2.04); for (const g of [UNIT, BALL, FLAT]) g.keep = 1;
const paint = (c, o = {}) => (o.lit ? m => ink.mat(m) : o.plain ? m => m : m => ink.shine(m, o.kind))(new T[o.lit ? 'MeshLambertMaterial' : 'MeshBasicMaterial']({color: C(c), transparent: o.op != null && o.op < 1 || !!o.fade, opacity: o.op ?? 1, side: o.two ? T.DoubleSide : T.FrontSide, depthWrite: !(o.op < 1), depthTest: !o.over}));
function add(o, life = 1, tick, x = {}) { const e = {o, t: 0, life, tick, keep: frozen, op: new Map(), ...x}; G.add(o); live.push(e); if (tick) tick(0, o, 0, e); return e }
function bin(e) { G.remove(e.o); e.o.traverse(x => { if (x.geometry && !x.geometry.keep) x.geometry.dispose(); if (x.material && !x.material.keep) x.material.dispose() }); for (const k in e.looks) e.looks[k].dispose() }
// Painted things. Every wall has a material of its own, so it can fade or change color without the others.
const skin = (q, c) => ink.mat(new T.MeshLambertMaterial({map: c ? q.gray : q.map, color: c ? C(c) : new T.Color(1, 1, 1)}), q.size), solidly = (o, big = 1) => { o.castShadow = !!big; o.receiveShadow = true; return ink.edge(o) };
const own = o => { const q = o.material, m = q.clone(); m.map = q.map; ink.mat(m, q.jSize, 1); return o.material = m }, haze = (o, a) => { o.material.opacity = a; for (const x of o.children) if (x.ink) x.visible = a > .9 };
const soul = (o, c = '#ffe9a0', a = .5) => { const m = own(o); m.transparent = true; m.color.copy(C(c)); m.emissive.copy(C(c)).multiplyScalar(.45); haze(o, a); return o };
const fade = (o, a) => o.traverse(x => { const m = x.material; if (x.ink) { x.visible = a > .9; return } if (!m || m.keep) return; if (m.full == null) { m.full = m.opacity; m.transparent = true } m.opacity = m.full * clamp(a) });
// Flat round things, 1 from the middle to the edge. in: how far in a ring starts.
const flat = (c, o = {}) => new T.Mesh(FLAT, paint(c, {two: 1, ...o, kind: o.in || 'disc'})), sphere = (c, op = .5) => new T.Mesh(BALL, paint(c, {op, kind: 'ball'}));
// One of each kind of surface. They are made ready while nothing is going on, so that the first attack does not have to wait for them.
const kinds = () => { const q = art.wall('crate', [1, 1, 1]); q.warm = skin(q); return [box(1, 1, 1, '#ffffff', {lit: 1}), box(1, 1, 1, '#ffffff'), sphere('#ffffff'), flat('#ffffff'), box(1, 1, 1, '#ffffff', {plain: 1, two: 1}), new T.Mesh(UNIT, q.warm), pic('star', 1), pic('star', 1, {glow: 1}), new T.Sprite(new T.SpriteMaterial({map: starTx, transparent: true})), new T.Sprite(new T.SpriteMaterial({map: letters('!', '#ffffff', '#15101c').tx, transparent: true}))] };
const gone = (k, from = .72) => k < from ? 1 : (1 - k) / (1 - from);
function box(w, h, d, c, o = {}) { const b = new T.Mesh(UNIT, paint(c, o)); b.scale.set(w, h, d); if (o.lit && !(o.op < 1)) { b.castShadow = b.receiveShadow = true; if ([w, h, d].sort((a, b) => a - b)[1] > .045) ink.edge(b) } return b }

// Loose cubes: sparks, sand, smoke, debris. Glowing ones and lit ones are drawn in one go each.
const pool = lit => { const g = new T.InstancedMesh(UNIT, lit ? ink.mat(new T.MeshLambertMaterial()) : ink.shine(new T.MeshBasicMaterial()), 900); g.setColorAt(0, new T.Color(1, 1, 1)); g.count = 0; g.frustumCulled = false; G.add(g); return {g, a: []} }, glow = pool(false), solid = pool(true);
const mx = new T.Matrix4(), qt = new T.Quaternion(), sc = new T.Vector3(), eu = new T.Euler(), colors = {}, tint = c => colors[c] || (colors[c] = C(c));
function bits(p, o = {}) { const {n = 18, c = '#ffffff', v = 2.4, s = .06, life = .55, g = 0, dir, spread = .35, lit, drag = 1.6, area = [0, 0, 0], to, spin = 7, grow = 0, thin = 0} = o, a = (lit ? solid : glow).a, d = dir && vec(dir).normalize(); p = vec(p);
  for (let i = 0; i < n && a.length < 900; i++) { const w = new T.Vector3(rnd(1, -1), rnd(1, -1), rnd(1, -1)); if (w.lengthSq() > 1) w.normalize();
    const vel = d ? d.clone().addScaledVector(w, spread).multiplyScalar(v * rnd(1.1, .55)) : w.normalize().multiplyScalar(v * rnd(1.1, .35)), from = p.clone().add(V(rnd(1, -1) * area[0], rnd(1, -1) * area[1], rnd(1, -1) * area[2]));
    a.push({p: from, a: from.clone(), v: vel, s: s * rnd(1.35, .6), l: life * rnd(1.15, .6), t: 0, g, drag, to: to && vec(to), c: tint(Array.isArray(c) ? pick(c) : c), r: spin * rnd(1, -1), ax: rnd(6), grow, thin, keep: frozen}) } }
function flowBits(q, dt) { let n = 0; q.a = q.a.filter(b => (b.t += frozen && !b.keep ? 0 : dt) < b.l);
  for (const b of q.a) { const d = frozen && !b.keep ? 0 : dt, k = b.t / b.l; if (b.to) b.p.lerpVectors(b.a, b.to, ease.i(k)); else { b.v.y += b.g * d; b.v.multiplyScalar(Math.max(0, 1 - b.drag * d)); b.p.addScaledVector(b.v, d); if (b.g < 0 && b.p.y < b.s / 2) { b.p.y = b.s / 2; b.v.y *= -.3; b.v.x *= .6; b.v.z *= .6; b.r *= .5 } }
    const s = b.s * (1 + b.grow * k) * Math.min(1, (1 - k) * 3.2); if (b.thin) { qt.setFromUnitVectors(UP, sc.copy(b.v).normalize()); sc.set(s * .35, s * b.thin, s * .35) } else { eu.set(b.ax + b.r * b.t, b.ax * 2 + b.r * b.t * .7, 0); qt.setFromEuler(eu); sc.setScalar(s) }
    q.g.setMatrixAt(n, mx.compose(b.p, qt, sc)); q.g.setColorAt(n++, b.c) }
  q.g.count = n; q.g.visible = n > 0; q.g.instanceMatrix.needsUpdate = true; q.g.instanceColor.needsUpdate = true }

// Small items, like the ones in the game. + is up when they fly. Glowing ones show their own colors.
const voxMat = ink.mat(new T.MeshLambertMaterial({vertexColors: true}), null, 1), voxGlow = new T.MeshBasicMaterial({vertexColors: true}); voxMat.keep = voxGlow.keep = 1;
function pic(name, px = .05, o = {}) { const m = new T.Mesh(art.item(name, o.swap), o.glow ? voxGlow : voxMat); m.scale.setScalar(px); return solidly(m, !o.glow && px > .04) }
// Bigger props stand on 0 and face forward. Another stand can come along too, by its own model.
function make(name, s = 1) { const x = name === 'sha' && app.guest && app.guest(name); if (x) { const g = new T.Group(); x.scale.setScalar(.2); g.add(x); g.scale.setScalar(s); if (hide('prop', name)) g.traverse(o => o.layers.set(31)); return g } const q = art.prop(name === 'sha' ? 'bomb' : name); if (!q.mat) { q.mat = skin(q); q.mat.keep = 1 } const m = new T.Mesh(q.geo, q.mat); m.scale.setScalar(s); solidly(m); if (hide('prop', name.split(' ')[0])) m.traverse(o => o.layers.set(31)); return m }

// Sound effects written in the air.
const scripts = {}; const FONT = '"Dela Gothic One",Impact,sans-serif';
function letters(s, c, edge, down) { const k = s + c + edge + down; if (scripts[k]) return scripts[k]; const cv = document.createElement('canvas'), x = cv.getContext('2d'), tx = new T.CanvasTexture(cv), r = scripts[k] = {tx, w: 1, h: 1}; tx.encoding = T.sRGBEncoding; tx.minFilter = T.LinearFilter; tx.generateMipmaps = false;
  const draw = () => { const z = 96, ch = down ? [...s] : s.split('\n'); x.font = `${z}px ${FONT}`; const w = Math.max(...ch.map(t => x.measureText(t).width)) + 34, h = z * 1.12 * ch.length + 30; cv.width = Math.ceil(w); cv.height = Math.ceil(h); x.font = `${z}px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; x.lineWidth = 20; x.strokeStyle = edge; x.fillStyle = c;
    for (const pass of ['strokeText', 'fillText']) ch.forEach((t, i) => x[pass](t, w / 2, 15 + z * 1.12 * (i + .5))); r.w = w / z; r.h = h / z; tx.dispose(); tx.needsUpdate = true };
  draw(); if (document.fonts && document.fonts.load) document.fonts.load(`96px "Dela Gothic One"`, s).then(draw, () => {}); return r }
function word(s, o = {}) { const {p = [0, 1.5, .5], size = .5, c = '#ffffff', edge = '#15101c', rot = rnd(10, -10), life = .75, v = [0, .1, 0], down = false, over = true} = o, L = letters(s, c, edge, down), m = new T.SpriteMaterial({map: L.tx, transparent: true, depthWrite: false, depthTest: !over, rotation: -rot * D}), z = new T.Sprite(m), a = vec(p), w = vec(v); z.renderOrder = 5;
  const e = add(z, life, (k, z, dt) => { const t = k * life, g = size * (t < .1 ? 1.9 - 9 * t : 1); z.scale.set(L.w * g, L.h * g, 1); z.position.copy(a).addScaledVector(w, t); inside(z, rot * D); m.opacity = Math.min(1, t * 18, (1 - k) * 5) }, {keep: 1}); return e }
// Slides a word in from the edge of the picture, and shrinks it if it is wider than the picture.
function inside(z, rot) { const k = act.m.k, P = cam.projectionMatrix.elements, W = cam.matrixWorld.elements, q = G.localToWorld(z.position.clone()).applyMatrix4(cam.matrixWorldInverse), d = -q.z; if (d <= 0) return; if (!cine && Math.max(Math.abs(q.x * P[0] / d), Math.abs(q.y * P[5] / d)) > 1.05) return; const [l, t, r, b] = app.edges(), w = stage.clientWidth || 1, h = stage.clientHeight || 1, c = Math.abs(Math.cos(rot)), s = Math.abs(Math.sin(rot));
  const x0 = (2 * l / w - 1 + P[8]) * d / P[0], x1 = (1 - 2 * r / w + P[8]) * d / P[0], y0 = (2 * b / h - 1 + P[9]) * d / P[5], y1 = (1 - 2 * t / h + P[9]) * d / P[5]; let a = (z.scale.x * c + z.scale.y * s) / 2 * k, e = (z.scale.y * c + z.scale.x * s) / 2 * k; const f = Math.min(1, (x1 - x0) / 2 / a, (y1 - y0) / 2 / e); z.scale.x *= f; z.scale.y *= f; a *= f; e *= f;
  const x = (clamp(q.x, x0 + a, x1 - a) - q.x) / k, y = (clamp(q.y, y0 + e, y1 - e) - q.y) / k; z.position.add(new T.Vector3(W[0] * x + W[4] * y, W[1] * x + W[5] * y, W[2] * x + W[6] * y).applyQuaternion(flip(new T.Quaternion()))) }
// The letters come in small font files, so the ones a stand is going to shout are fetched as soon as it is picked.
function warm(id) { const s = (list.moves[id] || []).map(m => [m.j, m.w, ...(m.at || []).map(x => x[1]), ...(m.on || []).map(x => x[2])].join(' ')).join(' ') + 'ドグォンオラァ！'; if (/'sha'/.test(s) && app.guest) app.guest('sha'); if (!document.fonts || !document.fonts.load) return; document.fonts.load(`96px "Dela Gothic One"`, [...new Set(s.match(/[\u2026-\uffef]/g))].join('')).catch(() => {}) }

const glyph = (s, o = {}) => { const {size = .4, c = '#ffffff', edge = '#15101c', down = false, over = false, rot = 0} = o, L = letters(s, c, edge, down), m = new T.SpriteMaterial({map: L.tx, transparent: true, depthWrite: false, depthTest: !over, rotation: -rot * D}), z = new T.Sprite(m), g = new T.Group(); z.renderOrder = 5; z.onBeforeRender = () => z.scale.set(L.w * size, L.h * size, 1); z.scale.set(L.w * size, L.h * size, 1); g.add(z); return g };

// A scribble, as if somebody went over the picture with a pen. Like in a flip book it is another one every few moments.
const scrawls = {}; function scrawl(c, tall, n) { const k = c + tall + n; if (scrawls[k]) return scrawls[k]; const W = tall ? 30 : 42, H = tall ? 58 : 40, cv = document.createElement('canvas'), x = cv.getContext('2d'), dot = (a, b, c) => { x.fillStyle = c; x.fillRect(Math.round(a), Math.round(b), 2, 2) }; cv.width = W; cv.height = H; let s = n * 977 + 13; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, pts = [], N = tall ? 11 : 13;
  for (let i = 0; i < N; i++) pts.push(tall ? [3 + (i % 2 ? .72 : 0) * (W - 8) + r() * W * .2, 3 + (H - 8) * (i + r() * 1.6) / (N + .6)] : [W / 2 - 1 + Math.cos(i * 2.4 + n) * (W / 2 - 4) * (.55 + r() * .45), H / 2 - 1 + Math.sin(i * 2.4 + n) * (H / 2 - 4) * (.55 + r() * .45)]);
  for (const [o, q] of [[2, '#3f8f9b'], [0, c]]) for (let i = 1; i < N; i++) { const [a, b] = pts[i - 1], [d, e] = pts[i], l = Math.ceil(Math.hypot(d - a, e - b)), w = (r() - .5) * 7; for (let j = 0; j <= l; j++) { const t = j / l, m = Math.sin(t * Math.PI) * w; dot(a + (d - a) * t + m * (e - b) / l + o, b + (e - b) * t - m * (d - a) / l + o, q) } }
  const t = new T.CanvasTexture(cv); t.magFilter = t.minFilter = T.NearestFilter; t.generateMipmaps = false; t.encoding = T.sRGBEncoding; return scrawls[k] = t }
function scribble(p, o = {}) { const {r = .5, h = r, c = '#15101c', life = .3, hz = 14, over} = o, tall = h > r * 1.3 ? 1 : 0, m = new T.SpriteMaterial({map: scrawl(c, tall, 0), transparent: true, depthWrite: false, depthTest: !over}), z = new T.Sprite(m), at = typeof p === 'function' ? p : null; z.scale.set(r * 2, h * 2, 1); z.position.copy(vec(at ? at() : p)); let n = -1; return add(z, life, k => { const i = k * life * hz | 0; if (i !== n) { n = i; m.map = scrawl(c, tall, (i * 5 + (r * 31 | 0)) % 6); z.scale.x = r * 2 * (i % 2 ? -1 : 1) } if (at) z.position.copy(vec(at())) }) }

// Manga impact star.
const starTx = (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 128; const x = cv.getContext('2d'), n = 13; x.translate(64, 64); x.fillStyle = '#fff'; x.beginPath(); for (let i = 0; i < n * 2; i++) { const r = i % 2 ? 24 : 44 + (i * 37 % 19), a = i * Math.PI / n; x.lineTo(Math.cos(a) * r, Math.sin(a) * r) } x.fill(); const t = new T.CanvasTexture(cv); return t })();
let hush = 0;
function burst(p, s = .5, c = '#ffffff', life = .16) { if (!hush && on('burst', p, s, 0, c) === 0) return; const m = new T.SpriteMaterial({map: starTx, color: C(c), transparent: true, depthWrite: false, rotation: rnd(6)}), z = new T.Sprite(m); z.position.copy(vec(p)); add(z, life, k => { z.scale.setScalar(s * (.5 + ease.o(k) * 1.1)); m.opacity = gone(k, .5) }) }
function hit(p, o = {}) { const {s = .8, c = ['#ffffff', '#ffe14d'], n = 26, v = 3.4, g = -4, jolt = .05, ring: r} = o; const real = on('hit', p, s, jolt, c[c.length > 1 ? 1 : 0]); if (real === 0) return; if (real === false) return whiff(p, s); hush++; burst(p, s * 1.5, c[c.length > 1 ? 1 : 0], .2); burst(p, s, '#ffffff', .24); bits(p, {n, c, v, g, s: .07 * s / .8, life: .6}); if (r) ring(p, {c: typeof r === 'string' ? r : c[0], r: s * 2, axis: 'f'}); shake(jolt); hush--; if (jolt >= .1) ink.strike(c[c.length > 1 ? 1 : 0], G.localToWorld(vec(p))) }
// Nobody was there, so there is only a puff of air.
function whiff(p, s) { bits(p, {n: 5, c: ['#ffffff', '#dfe9ff'], v: 2.2, s: .05, life: .22, dir: [0, 0, 1], spread: .55, thin: 5}); if (s > .6) ring(p, {c: '#ffffff', r: s * .9, r0: s * .3, life: .22, axis: 'f', op: .55}) }
function ring(p, o = {}) { const {c = '#ffffff', r = 1.2, r0 = .1, life = .5, axis = 'u', op = .9, fat} = o, m = flat(c, {op, in: fat ? .8 : .93}); m.position.copy(vec(p)); if (axis === 'u') m.rotation.x = -Math.PI / 2; else if (axis === 'r') m.rotation.y = Math.PI / 2; return add(m, life, (k, m) => { m.scale.setScalar(r0 + (r - r0) * ease.o(k)); fade(m, gone(k, .45)); if (axis === 'eye') flip(m.quaternion.copy(cam.quaternion)) }) }
function ball(p, o = {}) { const {r = .3, c = '#ffffff', op = .5, life = .6, lit, r0 = .05, hold} = o, m = new T.Mesh(BALL, paint(c, {op, lit, kind: 'ball'})); m.position.copy(vec(p)); return add(m, life, (k, m) => { m.scale.setScalar(hold ? r * Math.min(1, k * life / .15) * gone(k, .85) : r0 + (r - r0) * ease.o(k)); if (!hold) fade(m, gone(k, .5)) }) }
function bubble(p, r = .25, c = '#bfefff', life = 1, path) { const g = new T.Group(), a = new T.Mesh(BALL, paint(c, {op: .34, kind: 'ball'})), h = box(.28, .16, .05, '#ffffff', {op: .9}); a.scale.setScalar(1); h.position.set(-.42, .5, .72); const rim = flat('#ffffff', {op: .7, in: .93}); g.add(a, h, rim); g.position.copy(vec(p));
  return add(g, life, (k, g, dt, e) => { if (path) path(k, g, dt, e); flip(g.quaternion.copy(cam.quaternion)); const w = Math.sin(k * life * 11) * .05; g.scale.set(r * (1 + w), r * (1 - w), r).multiplyScalar(Math.min(1, k * life / .15)) }) }

// Lines of blocks: strings, ropes, lightning, beams.
function line(pts, o = {}) { const {c = '#ffffff', w = .03, op, lit} = o, g = new T.Group(), m = paint(c, {op, lit}); g.set = q => { while (g.children.length < q.length - 1) { const b = new T.Mesh(UNIT, m); if (lit && w > .035) solidly(b); g.add(b) } g.children.forEach((b, i) => { b.visible = i < q.length - 1; if (!b.visible) return; const d = q[i + 1].clone().sub(q[i]), l = d.length(); b.position.copy(q[i]).addScaledVector(d, .5); b.scale.set(w, l + w * .6, w); if (l > 1e-5) b.quaternion.setFromUnitVectors(UP, d.multiplyScalar(1 / l)) }) }; if (pts) g.set(pts.map(vec)); return g }
const trail = (f, n = 14) => Array.from({length: n + 1}, (_, i) => vec(f(i / n)));
function string(f, o = {}) { const {life = 1, grow = .25, n = 14, shut = .85} = o, g = line(null, o); return add(g, life, (k, g, dt, e) => { const a = clamp(k * life / grow, .02), z = clamp((k - shut) / (1 - shut)); g.set(trail(s => f(z + (a - z) * s, k * life), n)) }) }
function bolt(a, b, o = {}) { const {c = '#fff7a8', w = .035, life = .18, n = 7, amp = .16} = o, g = line(null, {c, w}); a = vec(a); b = vec(b); let u = 1; return add(g, life, (k, g, dt) => { if ((u += dt) < .045) return; u = 0; g.set(Array.from({length: n + 1}, (_, i) => a.clone().lerp(b, i / n).add(i && i < n ? V(rnd(amp, -amp), rnd(amp, -amp), rnd(amp, -amp)) : V())) ) }) }
function beam(a, b, o = {}) { const {c = '#ffe14d', w = .12, life = .3, grow = .08, core = '#ffffff'} = o, g = new T.Group(), x = line(null, {c, w, op: .55}), y = line(null, {c: core, w: w * .45}); g.add(x, y); return add(g, life, (k, g, dt, e) => { const p = typeof a === 'function' ? vec(a()) : vec(a), q = typeof b === 'function' ? vec(b()) : vec(b), t = clamp(k * life / grow, .02); q.sub(p).multiplyScalar(t).add(p); x.set([p, q]); y.set([p, q]); const s = gone(k, .7); for (const l of [x, y]) for (const m of l.children) { m.scale.x *= s; m.scale.z *= s } }) }
// A crescent cut through the air. turn is [lean, tilt, turn] of a flat arc that starts out facing forward.
function slash(p, o = {}) { const {r = .85, a0 = 150, a1 = 10, w = .24, c = '#ffffff', life = .26, turn = [0, 0, 0], edge} = o, n = 18, mk = (c, w, r) => { const g = new T.BufferGeometry(), q = [], ix = []; for (let i = 0; i <= n; i++) { const s = i / n, a = (a0 + (a1 - a0) * s) * D, z = w * Math.sin(Math.PI * Math.min(1, s * 1.05)) ** .8; q.push(Math.cos(a) * r, Math.sin(a) * r, 0, Math.cos(a) * (r - z), Math.sin(a) * (r - z), 0); if (i) ix.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2) } g.setAttribute('position', new T.Float32BufferAttribute(q, 3)); g.setIndex(ix); return new T.Mesh(g, paint(c, {two: 1, op: .95, plain: 1})) };
  const g = new T.Group(), a = mk(edge || c, w, r); g.add(a); if (edge) { const b = mk(c, w * .5, r); b.position.z = .004; g.add(b); const d = mk(c, w * .5, r); d.position.z = -.004; g.add(d) } g.position.copy(vec(p)); g.quaternion.copy(eul(turn)); return add(g, life, (k, g) => { g.children.forEach(m => m.geometry.setDrawRange(0, Math.ceil(clamp(k * 2.6) * n) * 6)); fade(g, gone(k, .45)) }) }
// Something thrown from a to b. The picture's top points the way it flies. In a world nothing comes flying in from nowhere.
function shot(o, a, b, dur, x = {}) { if (!cine && !app.whole && (x.fake || Array.isArray(a) && a[2] > 2.4 && a[1] < 2.5 && Array.isArray(b) && a[2] - b[2] > .8)) return; a = vec(a); const end = typeof b === 'function' ? b : () => vec(b), {arc = 0, spin = 0, trail: tr, done, aim = true, wait = 0, roll = 0, e: ez = 'l', size} = x, s0 = o.scale.x; let was = a.clone(); o.position.copy(a);
  return add(o, dur + wait, (k, o, dt, e) => { const t = clamp((k * (dur + wait) - wait) / dur), z = end(), p = a.clone().lerp(z, ease[ez](t)); p.y += Math.sin(Math.PI * t) * arc; if (size) o.scale.setScalar(s0 * (size[0] + (size[1] - size[0]) * t)); const d = p.clone().sub(was); if (d.lengthSq() < 1e-8) d.copy(z).sub(a); o.position.copy(p); if (aim && d.lengthSq() > 1e-9) { o.quaternion.setFromUnitVectors(UP, d.normalize()); if (roll) o.rotateY(roll * k) } if (spin) { if (!aim) o.rotation.set(0, 0, 0); o.rotateZ(spin * D * t) } if (tr && dt && t > 0 && t < 1) bits(p, {n: 1 + (Math.random() < dt * 40), c: tr, v: .25, s: x.ts || .05, life: x.tl || .3}); was.copy(p) }, {done: () => done && done(end())}) }
const eyeAt = new T.Vector3(), lensAt = () => G.worldToLocal(eyeAt.copy(cam.position));
// Something to hit, made of n blocks and painted with the look k. It is one thing until it breaks, and it can come back together.
function blocks(p, o = {}) { const {n = [3, 4, 1], s = .26, k = 'crate', life = 9} = o, g = new T.Group(), a = [], o0 = vec(p), looks = {}, ids = {}; let name = k;
  const wear = k => looks[k] || (looks[k] = k[0] === '#' ? skin(art.wall(name, n), k) : skin(art.wall(k, n)));
  for (let x = 0; x < n[0]; x++) for (let y = 0; y < n[1]; y++) for (let z = 0; z < n[2]; z++) { const geo = art.block(n, x, y, z), b = new T.Mesh(geo, wear(k)), e = new T.Mesh(geo.whole, ink.plain); e.ink = 1; b.add(e); b.castShadow = b.receiveShadow = true; b.scale.setScalar(s); const h = o0.clone().add(new T.Vector3((x - (n[0] - 1) / 2) * s, (y + .5) * s, (z - (n[2] - 1) / 2) * s)); b.position.copy(h); a.push(ids[[x, y, z]] = {b, h, e, geo, at: [x, y, z], v: new T.Vector3(), w: new T.Vector3()}); g.add(b) }
  // Blocks that come loose get an outline of their own, and so do the ones around the hole.
  const loose = q => { if (q.free) return; q.free = 1; q.e.geometry = q.geo; const [x, y, z] = q.at; for (const c of [[x + 1, y, z], [x - 1, y, z], [x, y + 1, z], [x, y - 1, z], [x, y, z + 1], [x, y, z - 1]]) if (ids[c]) ids[c].e.geometry = ids[c].geo };
  const e = add(g, life, (k, g, dt, e) => { const c = lensAt(), r = (s * 6) ** 2; for (const q of a) { if (q.back != null) { q.back += dt / q.time; const t = ease.io(clamp(q.back)); q.b.position.lerpVectors(q.p, q.h, t); q.b.quaternion.copy(q.q).slerp(I, t); if (q.back >= 1) { q.back = null; q.free = 0; q.e.geometry = q.geo.whole } } else if (q.fly) { q.v.y -= 7 * dt; q.b.position.addScaledVector(q.v, dt); if (q.b.position.y < s / 2) { q.b.position.y = s / 2; q.v.multiplyScalar(.5); q.v.y *= -.5; q.w.multiplyScalar(.5) } q.b.rotateX(q.w.x * dt); q.b.rotateY(q.w.y * dt) }
      // A block right in front of the camera would cover everything.
      if (q.free && (q.b.visible || q.near)) { q.near = q.b.position.distanceToSquared(c) < r; q.b.visible = !q.near } } g.scale.setScalar(1); if (k > .93) fade(g, (1 - k) / .07) });
  g.visible = !hide('blocks', k); on('target', p, s * Math.max(n[0], n[2]) / 2, n[1] * s, k);
  e.all = a; e.looks = looks; e.break = (from, v = 3, far = 9) => { on('break', from, v); from = vec(from); for (const q of a) { const d = q.b.position.clone().sub(from), l = d.length(); if (l > far) continue; loose(q); q.back = null; q.fly = 1; q.v.copy(d.normalize().multiplyScalar(v * rnd(1.2, .6) / (.6 + l * .5))); q.v.y += rnd(1.8, .4); if (cine) { const c = lensAt().clone().sub(q.b.position).normalize(), t = q.v.dot(c); if (t > 0) q.v.addScaledVector(c, -.8 * t) } q.w.set(rnd(9, -9), rnd(9, -9), 0) } };
  e.mend = (time = .6) => { on('mend', p); for (const q of a) { q.fly = 0; q.p = q.b.position.clone(); q.q = q.b.quaternion.clone(); q.time = time * rnd(1.1, .7); q.back = 0 } }; e.cut = f => { for (const q of a) if (q.b.visible && f(q.h, q)) { q.b.visible = false; loose(q) } }; e.over = () => { e.t = Math.max(e.t, life * .93) }; e.loose = loose;
  // Changes what it looks like, all of it or only some blocks: another look, or colors over its own picture.
  e.look = (k, test) => (on('look', p, k), a).forEach((q, i) => { if (!test || test(q.h, q, i)) q.b.material = wear(Array.isArray(k) ? k[i % k.length] : k) }); return e }

// Copies of the stand: fists for a rush, afterimages, twins.
const see = (m, op, c) => { const k = `${op}${c || ''}`; m.ghosts = m.ghosts || {}; if (!m.ghosts[k]) { const x = m.mats[0].clone(); x.map = m.mats[0].map; if (m.mats[0].jSize) ink.mat(x, m.mats[0].jSize); x.transparent = true; x.opacity = op; x.depthWrite = op > .7; x.keep = 1; if (c) { if (x.emissive) x.emissive.copy(C(c)); else x.color.copy(C(c)) } m.ghosts[k] = x } return m.ghosts[k] };
// A copy that is not see-through gets an outline too, or it would look like a fake.
const rim = m => { if (!m.ghosts.rim) { m.ghosts.rim = ink.line(m.mats[0].map); m.ghosts.rim.keep = 1 } return m.ghosts.rim };
function fist(sd, a, b, life = .15, o = {}) { const m = act.m, j = m.rig[sd === 'L' ? 'aL' : 'aR']; if (!j) return; const g = new T.Group(), x = see(m, o.op || .72, o.c), root = m.B[j[1]], inv = new T.Matrix4().copy(root.matrixWorld).invert(); a = vec(a); b = vec(b);
  root.traverse(c => { if (!c.isMesh || c.ink) return; const q = new T.Mesh(c.geometry, x); q.matrixAutoUpdate = false; q.matrix.multiplyMatrices(inv, c.matrixWorld); g.add(q) }); g.traverse(q => { if (q.geometry) q.geometry.keep = 1 }); g.scale.setScalar((o.s || 1) / m.k); g.quaternion.copy(swing(DOWN, b.clone().sub(a).normalize())); const len = o.len ?? .4;
  add(g, life, k => { g.position.copy(a).lerp(b, ease.o(clamp(k * 1.5))).addScaledVector(b.clone().sub(a).normalize(), -len * (o.s || 1)) }, {done: o.done && (() => o.done(b))}) }
function snap(o = {}) { const m = act.m, g = new T.Group(), x = see(m, o.op || .4, o.c), w = new T.Matrix4().copy(G.matrixWorld).invert(); m.top.traverse(c => { if (!c.isMesh || c.ink || !c.visible || m.extra.includes(c)) return; const q = new T.Mesh(c.geometry, x); c.geometry.keep = c.geometry.keep || 1; q.matrixAutoUpdate = false; q.matrix.multiplyMatrices(w, c.matrixWorld); q.src = c; if (o.op === 1) { q.castShadow = q.receiveShadow = true; q.customDepthMaterial = c.customDepthMaterial; ink.edge(q, rim(m)) } g.add(q) }); return g }
function ghost(life = .3, o = {}) { const g = snap(o), at = o.go ? vec(o.go) : null; let on = true; return add(g, life, k => { if (at) g.position.copy(at).multiplyScalar(ease.o(k)); if (o.blink) g.visible = (k * life * 24 | 0) % 2 === 0; if (k > .6 && !o.stay) g.visible = on = !on }) }
// A second stand that copies every move, somewhere else.
function twin(life, place, o = {}) { const g = snap({op: 1, ...o}), w = new T.Matrix4(); return add(g, life, (k, g, dt, e) => { w.copy(G.matrixWorld).invert(); for (const q of g.children) q.matrix.multiplyMatrices(w, q.src.matrixWorld); place(k, g, dt, e) }) }

// Places on the stand.
function at(n, off) { const m = act.m, g = m.rig, p = new T.Vector3(); let i = null; const lim = {hR: 'aR', hL: 'aL', fR: 'lR', fL: 'lL'}[n];
  if (lim && g[lim]) { i = g[lim][1]; const e = m.ex[i]; p.set((e[0] + e[3]) / 2, e[1] + .04, (e[2] + e[5]) / 2) }
  else if (lim === 'aR' || lim === 'aL') { const e = m.fit[app.jojo() ? 1 : 0]; p.copy(e.c); p.z += e.s.z * .3; p.x += (lim === 'aR' ? -1 : 1) * e.s.x * .3 }
  else if (/^(head|face|eyes|mouth|top)$/.test(n) && m.head) { i = g.head; const e = m.head, h = e[4] - e[1]; p.set((e[0] + e[3]) / 2, n === 'top' ? e[4] : e[1] + h * {head: .5, face: .5, eyes: .58, mouth: .2}[n], n === 'head' || n === 'top' ? (e[2] + e[5]) / 2 : e[5]) }
  else if ((n === 'chest' || n === 'belly') && (g.hi ?? g.lo) != null && m.ex[n === 'belly' ? g.lo ?? g.hi : g.hi ?? g.lo]) { i = n === 'belly' ? g.lo ?? g.hi : g.hi ?? g.lo; const e = m.ex[i]; p.set((e[0] + e[3]) / 2, (e[1] + e[4]) / 2, (e[2] + e[5]) / 2) }
  else if (m.ix[n] != null) i = m.ix[n]; else { const e = m.fit[app.jojo() ? 1 : 0]; p.copy(e.c); if (n === 'top') p.y += e.s.y / 2; if (n === 'face' || n === 'mouth' || n === 'eyes') p.z += e.s.z / 2 }
  const w = G.worldToLocal((i == null ? m.top : m.B[i]).localToWorld(p)); if (off) w.add(V(...off)); return w }
const limb = n => act.m.ix[n] != null ? act.m.B[act.m.ix[n]] : new T.Group();
// Something held in a hand: its top points away from the arm, then turns by [lean, tilt, turn].
function held(o, sd, life, turn = [0, 0, 0], tick) { const j = act.m.rig[sd === 'L' ? 'aL' : 'aR'], q = eul(turn), over = new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), Math.PI); return follow(o, sd === 'L' ? 'hL' : 'hR', life, null, (k, o, dt, e) => { if (j) flip(act.m.B[j[1]].getWorldQuaternion(o.quaternion)).multiply(over).multiply(q); if (tick) tick(k, o, dt, e); else o.scale.setScalar(e.s0 = e.s0 || o.scale.x) }) }
// Parts of the stand that come off. They are back when the move ends.
function shed(rx, v = 2.5, life = 1.1, o = {}) { const m = act.m, w = new T.Matrix4().copy(G.matrixWorld).invert(), c = at('chest'); for (const n in m.ix) { if (!rx.test(n)) continue; const b = m.B[m.ix[n]]; b.children.filter(x => x.isMesh && x.visible).forEach(x => { x.geometry.keep = 1; const q = new T.Mesh(x.geometry, x.material), g = new T.Group(); q.matrixAutoUpdate = false; q.matrix.multiplyMatrices(w, x.matrixWorld); const p = new T.Vector3().setFromMatrixPosition(q.matrix); g.position.copy(p); q.matrix.setPosition(0, 0, 0); g.add(q); const d = p.clone().sub(c); d.y += .1; d.normalize().multiplyScalar(v * rnd(1.2, .7)); const r = [rnd(6, -6), rnd(6, -6)]; x.visible = false; act.off.push(x); add(g, life, (k, g, dt) => { d.y -= (o.g ?? 5) * dt; g.position.addScaledVector(d, dt); g.rotation.x += r[0] * dt; g.rotation.z += r[1] * dt; if (k > .7) g.visible = (k * 60 | 0) % 2 === 0 }) }) } }
function follow(o, n, life, off, tick) { return add(o, life, (k, o, dt, e) => { o.position.copy(at(n, off)); if (tick) tick(k, o, dt, e); else fade(o, 1) }) }

// ---------- the stage around it ----------
const shake = a => { if (!calm) jolt = Math.max(jolt, a) };
function setSky(c, life = 1, o = {}) { bg = {c, t: 0, life, up: o.up ?? .12, out: o.out ?? .25, o: 0, top: o.op ?? 1}; ink.tint(c, life); sky.style.background = c.startsWith('#') ? c : c; app.ink(o.ink || (c.startsWith('#') ? light(c) ? '#15101c' : '#fffdf6' : '#fffdf6')) }
function setRays(kind, c = '#ffffff', life = 1, o = {}) { lines = {kind, t: 0, life, u: 1, op: o.op ?? .8}; rays.className = kind; rays.style.setProperty('--c', c); rays.style.setProperty('--d', o.c2 || c) }
function setLens(filter, life = .6, o = {}) { if (calm) return; eye = {t: 0, life, hold: o.hold ?? .35, n: o.at || 'chest'}; lens.style.webkitBackdropFilter = lens.style.backdropFilter = filter }
const freeze = v => { frozen = v; on('freeze', null, +v) };
// While dip is on, whatever is under the floor is hidden, so a stand can sink into it and come out again.
const level = [new T.Plane(UP.clone(), 0)];
function dip(on) { level[0].constant = -act.m.floor - (cine ? 0 : root.matrixWorld.elements[13]); for (const m of [...act.m.mats, ...act.m.lines]) m.clippingPlanes = on ? level : null }
function dye(c, a = .6) { for (const m of act.m.mats) { if (!m.emissive) continue; m.emissive.copy(C(c || '#000000')).multiplyScalar(c ? a : 0) } }
function sheer(op) { act.sheer = op; for (const m of act.m.mats) { m.opacity = op; m.depthWrite = op > .5 } for (const m of act.m.lines) m.visible = ink.on && op > .9; act.m.top.visible = op > .01 }
const kit = {T, V, vec, rnd, pick, clamp, ease, I, eul, swing, P, ARM, LEG, mir, D, C, cine};
Object.assign(list, window.MOVES(kit)); const extra = window.FELLAS || {};
const f = {...kit, G, glyph, scribble, world: !cine, inside, held, shed, yaw: a => { act.yaw = a }, get a() { return act.mem }, add, box, flat, sphere, bits, pic, make, word, burst, hit, ring, ball, bubble, line, string, trail, bolt, beam, slash, shot, blocks, fist, ghost, twin, at, limb, follow, fade, gone, own, haze, soul, shake, freeze, dip, dye, sheer, sky: setSky, rays: setRays, lens: setLens, cam, look: (v, dur = .5) => { act.seen = v; if (!act.free) aim(v, dur) }, become: n => { if (app.become) app.become(n) }, get still() { return frozen }, get m() { return act.m }, get t() { return act.t }, get top() { return act.m.top },
  per: (rate, dt) => Math.floor(rate * dt + Math.random()), sized: () => act.m.k, hand: s => act.m.rig['c' + s] || '#fffdf6', clear: () => { live.forEach(bin); live = [] }};

// ---------- playing ----------
// view is [turn around the stand, height of the camera, how far forward to show, how high to show].
function aim(v, dur) { const m = act.m, asp = cam.aspect, [a, e = 6, far = 1.2, tall = 2.4, back = .55] = v, turn = Math.abs(a), az = Math.sign(a) * (asp < 1 ? turn > 90 ? 180 - (180 - turn) * .66 : turn * .66 : turn) * D, el = e * D, s = m.k, wide = clamp(m.fit[0].s.x / m.k, .9, 2.2), w = (far + back) * Math.abs(Math.sin(az)) + wide * Math.abs(Math.cos(az)), t = Math.tan(cam.fov * D / 2), [rv, rh] = app.room ? app.room() : [1, 1], d = (Math.max(tall / 2 / t / rv, w / 2 / t / asp / rh) * 1.08 + Math.max(0, far) * Math.cos(az) * .75 + .3) * s, c = new T.Vector3(0, m.floor + tall / 2 * s, (far - back) / 2 * s);
  tween(new T.Vector3(c.x - Math.sin(az) * Math.cos(el) * d, c.y + Math.sin(el) * d, c.z + Math.cos(az) * Math.cos(el) * d), c, dur) }
function tween(p, c, dur) { if (!cine) return; view = {p0: cam.position.clone(), c0: orb.target.clone(), p, c, t: 0, dur: calm ? .001 : dur} }
orb.addEventListener('start', () => { if (view) view = null; if (act) act.free = true });
function moveCam(dt) { if (!view) return; view.t += dt; const k = ease.io(clamp(view.t / view.dur)), a = view.p0.clone().sub(view.c0), b = view.p.clone().sub(view.c), la = a.length(), lb = b.length(); a.normalize(); b.normalize(); const q = swing(a, b), d = a.clone().applyQuaternion(I.clone().slerp(q, k)); d.y = a.y + (b.y - a.y) * k; const h = Math.hypot(d.x, d.z) || 1, r = Math.sqrt(Math.max(0, 1 - d.y * d.y)); d.x *= r / h; d.z *= r / h; orb.target.lerpVectors(view.c0, view.c, k); cam.position.copy(orb.target).addScaledVector(d, la + (lb - la) * k); if (k >= 1) view = null }
function state(m, q) { return {q: q.map(x => x.clone()), root: new T.Quaternion(), go: new T.Vector3(), s: 1, g: 0, piv: 0} }
// Which height counts as the floor while it moves, and the pose that it stands in when it does nothing.
const floorOf = m => { const b = list.base[m.s.id]; return m.fit[b ? +(b === 'jojo') : m.rig.aR ? 0 : +app.jojo()].floor };
const home = m => { const s = state(m, m.B.map(b => b.userData.q)); s.go.y = (m.floor - m.fit[1].floor) / m.k; return s };
function play(m, mv, reach = 1) { far = reach; const same = act && act.m === m, from = same ? copy(act.now) : state(m, m.B.map(b => b.quaternion)); if (app.home && !same) from.go.y = m.top.position.y / m.k; tidy(); if (!m.ready2) prep(m); m.solved.clear(); m.mvBase = list.base[m.s.id]; m.floor = floorOf(m);
  G.scale.setScalar(m.k); G.position.set(0, m.floor, 0); G.updateMatrixWorld(true); m.extra.forEach(e => { e.visible = false });
  act = {m, mv, t: 0, i: 0, j: 0, now: from, a: copy(from), b: from, t0: 0, d: .001, z: 'o', out: 0, home0: m.B.map(b => b.position.clone()), mem: {}, off: [], yaw: 0}; if (mv.from) { act.now = copy(solve(m, mv.from)); act.b = act.now; act.a = copy(act.now) } aim(mv.v || [48, 6, 1.4], .4); wear(m, act.now) }
function tidy() { live.forEach(bin); live = []; glow.a = []; solid.a = []; glow.g.count = solid.g.count = 0; frozen = false; jolt = 0; bg = lines = eye = null; sky.style.opacity = rays.style.opacity = 0; lens.style.clipPath = 'circle(0px at 50% 50%)'; lens.style.visibility = 'hidden'; app.ink(null);
  if (act) { const m = act.m; dye(null); sheer(1); dip(false); m.B.forEach((b, i) => { b.scale.set(1, 1, 1); b.position.copy(act.home0[i]); b.visible = true }); act.off.forEach(x => { x.visible = true }); m.top.position.set(0, 0, 0); m.top.quaternion.identity(); m.top.scale.set(1, 1, 1); for (const k in m.ghosts || {}) m.ghosts[k].dispose(); m.ghosts = null } act = null }
function stop(quiet) { if (!act) return; const m = act.m; tidy(); view = null; if (!quiet) app.settle(m) }
// End early, but still walk back to the pose that is on.
function finish() { if (!act) return; if (!act.out) act.cut = 1; else { turnTo(last(act), .42, 'io'); act.out = act.t; if (!act.free) { const h = app.homeView(); tween(h[0], h[1], .5) } } }
const last = A => A.mv.stay || {raw: app.home ? home(A.m) : state(A.m, rest(A.m))};
const refit = () => { if (act && !act.free && !act.out) aim(act.seen || act.mv.v || [48, 6, 1.4], .25) };
// How a stand ends up when it hits nothing: it goes too far, catches itself and feels a bit silly.
const MISS = {
  punch: [1.05, [[0, {b: [30, 0, 22], u: [34, 0, 36], h: [10], R: 'fwdDn', L: 'back', r: 'rear', l: 'bend', go: [0, 0, .3]}, .1], [.24, {b: [24, 0, -10], u: [20, 0, -18], h: [14], R: 'wide', L: 'out', r: 'front', l: 'deep', go: [.12, 0, .42]}, .16], [.52, {...P.gather, h: [20], go: [.06, 0, .2]}, .18], [.84, 'ready', .2]]],
  rush: [1.3, [[0, {cyc: ['jabR', 'jabL'], hz: 5}, .08], [.36, {...P.both, b: [16], h: [10]}, .12], [.62, {...P.gather, h: [24]}, .2], [1.08, 'ready', .2]]],
  grab: [1.1, [[0, {...P.cross, b: [24], u: [22], go: [0, 0, .28]}, .07], [.36, {...P.gather, h: [22, 10]}, .16], [.62, {...P.gather, h: [18, -10]}, .14], [.88, 'ready', .2]]],
  shot: [1.15, [[.12, {b: [6], u: [10], h: [-4, 6], R: 'face', L: 'hip', r: 'st', l: 'front'}, .2], [.66, {...P.calm, h: [18]}, .2], [.92, 'ready', .2]]],
  slam: [1.2, [[0, 'slam', .05], [.3, {...P.slam, b: [20], u: [18], R: 'ground', L: 'hip'}, .14], [.5, {b: [-10], u: [-14], R: 'up', L: 'wide', r: 'wide', l: 'wide'}, .1], [.9, 'ready', .22]], [.5, f => bits([.2, .1, .5], {n: 16, c: ['#a8987a', '#d9cfb8'], v: 2.4, g: -6, s: .1, life: .5, lit: 1})]],
  guard: [.95, [[0, {...P.cross, h: [4]}, .05], [.25, {...P.calm, h: [-6, 12]}, .2], [.7, 'ready', .2]]],
  odd: [1, [[0, {root: [22, 0, 0], go: [0, -.04, .4]}, .12], [.24, {root: [-12, 12, 0], go: [0, .06, .2]}, .16], [.48, {root: [6, -9, 0]}, .14], [.7, {}, .2]]]};
function miss(kind = 'punch') { const A = act; if (!A || A.out || A.missed) return; A.missed = 1; if (lines) lines.life = Math.min(lines.life, lines.t + .12); if (bg) bg.life = Math.min(bg.life, bg.t + .3); const [d, k, x] = MISS[A.m.rig.aR ? kind : 'odd'] || MISS.punch, t = A.t; A.mv = {...A.mv, t: t + d, k: k.map(([a, ...r]) => [t + a, ...r]), at: x ? [[t + x[0], x[1]]] : [], on: []}; A.i = A.j = 0 }
function turnTo(p, d, z) { act.a = copy(act.now); act.b = p; act.t0 = act.t; act.d = d; act.z = z || 'o' }
function update(dt) { moveCam(dt); if (!act) return false; const A = act, {mv, m} = A; A.t += dt; const t = A.t;
  if (!A.out) { while (A.i < mv.k.length && mv.k[A.i][0] <= t) { const [, p, d = .18, z] = mv.k[A.i++]; turnTo(typeof p === 'string' ? P[p] : p, d, z) } }
  if (!A.out && (A.cut || t >= mv.t)) { A.out = t; turnTo(last(A), .42, 'io'); if (!A.free) { const h = app.homeView(); tween(h[0], h[1], .5) } if (bg) bg.life = Math.min(bg.life, bg.t + .1); if (lines) lines.life = Math.min(lines.life, lines.t + .1); app.over(m) }
  const k = ease[A.z](clamp((t - A.t0) / A.d)); let b = A.b;
  if (b.cyc) { const [x, y] = b.cyc.map(q => solve(m, typeof q === 'string' ? P[q] : q)); b = mix(copy(x), x, y, .5 - .5 * Math.cos(t * (b.hz || 7) * Math.PI)) } else b = b.raw || (b.q ? b : solve(m, b));
  mix(A.now, A.a, b, k); wear(m, A.now);
  if (!A.out) { while (A.j < (mv.at || []).length && mv.at[A.j][0] <= t) mv.at[A.j++][1](f); if (!act) return false; for (const [x, y, fn] of mv.on || []) if (t >= x && t < y) fn(f, (t - x) / (y - x), dt, t - x) }
  m.top.updateMatrixWorld(true);
  for (const e of live) { const d = frozen && !e.keep ? 0 : dt; e.t += d; const k = Math.min(1, e.t / e.life); if (e.tick && (d || e.live)) e.tick(k, e.o, d, e); if (A.out) { e.z0 = e.z0 || e.o.scale.clone(); e.o.scale.copy(e.z0).multiplyScalar(Math.max(.001, 1 - (t - A.out) / .38)) } if (k >= 1) e.dead = 1 }
  const dead = live.filter(e => e.dead); live = live.filter(e => !e.dead); dead.forEach(e => { bin(e); if (e.done && !A.out) e.done(e) }); flowBits(glow, dt); flowBits(solid, dt); backdrop(dt); jolt = Math.max(0, jolt - dt * .28);
  if (A.out) A.yaw += (Math.round(A.yaw / 360) * 360 - A.yaw) * Math.min(1, dt * 14);
  if (A.out && t - A.out > .45) { const done = m; tidy(); app.settle(done); return false } return true }
function backdrop(dt) {
  if (bg) { bg.t += dt; const o = Math.min(1, bg.t / bg.up, Math.max(0, (bg.life - bg.t) / bg.out)); sky.style.opacity = o * bg.top; if (bg.t >= bg.life) { bg = null; sky.style.opacity = 0; app.ink(null) } }
  if (lines) { lines.t += dt; lines.u += dt; rays.style.opacity = lines.op * Math.min(1, lines.t / .08, Math.max(0, (lines.life - lines.t) / .15)); if (lines.u > .07 && !calm) { lines.u = 0; rays.style.setProperty('--a', rnd(40) + 'deg'); rays.style.setProperty('--y', rnd(60) + 'px') } if (lines.t >= lines.life) { lines = null; rays.style.opacity = 0 } }
  if (eye) { eye.t += dt; const k = eye.t / eye.life, p = G.localToWorld(at(eye.n)).project(cam), w = stage.clientWidth, h = stage.clientHeight, R = Math.hypot(w, h), g = k < eye.hold ? ease.o(k / eye.hold) : 1 - ease.i(clamp((k - eye.hold) / (1 - eye.hold))); lens.style.visibility = 'visible'; lens.style.clipPath = `circle(${(R * g).toFixed(0)}px at ${((p.x + 1) / 2 * w).toFixed(0)}px ${((1 - p.y) / 2 * h).toFixed(0)}px)`; if (k >= 1) { eye = null; lens.style.visibility = 'hidden' } } }
const wobble = () => jolt > .002 ? new T.Vector3(rnd(jolt, -jolt), rnd(jolt, -jolt), rnd(jolt, -jolt)) : null;
return {list: list.moves, extra, base: list.base, summon: (m, user) => list.summon(m, (floorOf(m) - m.fit[1].floor) / m.k, user), floorOf, prep, art, G, f, vec, kinds, play, stop, finish, miss, refit, update, wobble, warm, get on() { return act }, get floor() { return act && !act.out ? act.m.floor : null }, get steering() { return !!view }}
};
