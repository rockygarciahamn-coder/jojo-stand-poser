// The JoJo look: a layer over every model with hard, colored shadows, pen strokes along their edges and an ink outline.
// It only changes how things are lit, so switching it off gives back the plain models.
window.Ink = (T, scene, sun, gl, calm) => {
const V3 = T.Vector3, D = Math.PI / 180, one = v => ({value: v}), C = c => new T.Color(c), clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
// Shared by every material: whether the layer is on, where its light is, its colors, the time (for the strokes) and the flash of a hit.
const U = {jOn: one(1), jSun: one(new V3(-.5, .6, .6)), jDark: one(C('#5a3f8c')), jDeep: one(C('#1a1030')), jHot: one(C('#fff6d8')), jBoil: one(0), jHit: one(0), jUnit: one(1)};
const LINE = one(.0125), INK = '#140d1c';

const HEAD = 'attribute vec3 aN; varying vec3 vJN, vJP, vJF;';
const BODY = `
#ifdef USE_INSTANCING
mat4 jm = modelMatrix * instanceMatrix;
#else
mat4 jm = modelMatrix;
#endif
vec3 jsc = vec3(length(jm[0].xyz), length(jm[1].xyz), length(jm[2].xyz));
vJP = position * jsc; vJF = normal;
vJN = mat3(jm[0].xyz / jsc.x, jm[1].xyz / jsc.y, jm[2].xyz / jsc.z) * (dot(aN, aN) > .01 ? aN : normal);`;
const FHEAD = 'varying vec3 vJN, vJP, vJF; uniform float jOn, jBoil, jHit, jUnit; uniform vec3 jSun, jDark, jDeep, jHot; uniform vec2 jSize;';
const FRAG = `if (jOn > .5) {
  // Shadows are worked out at the middle of each pixel of the texture, so they have the same pixels as the model.
  vec3 ja = abs(vJF); vec2 jq = (ja.x > ja.y && ja.x > ja.z ? vJP.zy : ja.y > ja.z ? vJP.xz : vJP.xy) / jUnit, jk = vec2(0.);
  #if defined(USE_MAP) || defined(JGRAIN)
  #ifdef USE_MAP
  vec2 jt = vUv * jSize;
  #else
  vec2 jt = jq * 26.;
  #endif
  vec2 jd = floor(jt) + .5 - jt, jx = dFdx(jt), jy = dFdy(jt); float jdet = jx.x * jy.y - jx.y * jy.x;
  if (abs(jdet) > 1e-10) jk = clamp(vec2(jd.x * jy.y - jd.y * jy.x, jx.x * jd.y - jx.y * jd.x) / jdet, -90., 90.);
  #endif
  float js = gl_FrontFacing ? 1. : -1., jl = dot(normalize(vJN + dFdx(vJN) * jk.x + dFdy(vJN) * jk.y), jSun) * js, jc = 1.;
  #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
  vec4 jv = vDirectionalShadowCoord[0]; jv += dFdx(jv) * jk.x + dFdy(jv) * jk.y;
  if (receiveShadow) jc = getShadow(directionalShadowMap[0], directionalLightShadows[0].shadowMapSize, directionalLightShadows[0].shadowBias, 1., jv);
  #endif
  float jz = .1 - dot(normalize(vJN), jSun) * js, jpx = max(fwidth(jz), .003);  // over 0 is in the dark
  // Pen strokes, laid across the flat of each face. Each one has its own length.
  float jw = jq.x * .75 + jq.y, ju = jw * 16. + jBoil, jr = 1. - abs(fract(ju) - .5) * 2., jrv = fract(sin(floor(ju) * 12.99) * 43758.5);
  float jA = max(max(step(.1, .2 - jl), 1. - jc), clamp((jz + jr * .16 * (.25 + .75 * jrv)) / jpx, 0., 1.));
  float jB = clamp((jz - .5 + jr * .3 * (.3 + .7 * jrv)) / jpx, 0., 1.);
  float jh = jw * 24. + 3.3 - jBoil * 1.7, jhv = fract(sin(floor(jh) * 7.77) * 9631.3), jhl = clamp((jz + .04) / (.12 + .3 * jhv), 0., 1.), jaa = max(fwidth(jh) * 2., .001);
  float jhr = abs(fract(jh) - .5) * 2., jH = clamp((jhl * .3 - jhr) / jaa + .5, 0., 1.) * step(.001, jhl) * step(.35, jhv);
  vec3 ji = linearToOutputTexel(vec4(diffuseColor.rgb, 1.)).rgb; float jg = dot(ji, vec3(.3, .59, .11)), jdk = 1. - smoothstep(.08, .3, jg);
  vec3 jlit = ji * 1.07 + .015, jsh = mix(ji * mix(vec3(1.), jDark * 1.7, .82), jDark * jg, .28), jdp = mix(jsh * .42, jDeep, .72);
  jlit = mix(jlit, min(jlit * 1.22 + .07, 1.), step(.9, jl));  // shine
  jlit += jDark * .62 * jdk * clamp((clamp((jl - .3) * 1.5, 0., .85) - jhr) / jaa + .5, 0., 1.);  // black things get lines of light
  vec3 jo = mix(mix(jlit, jsh, jA), jdp, max(jB, jH));
  float jf = max(jA, step(jg, .3)); jo = mix(jo, mix(jHot, mix(jDark, jDeep, max(jB, jH)), jf), jHit);
  gl_FragColor.rgb = jo + linearToOutputTexel(vec4(emissive, 1.)).rgb * .6;
}`;
// Things without a picture are dithered instead: clear steps from light to dark, and a checkerboard where two steps meet.
// JD gives the step for a brightness t, on the pixel grid of the models.
const JD = `float jDith(float t, vec3 p) { vec3 c = floor(p); float a = floor(t), r = t - a, e = mod(c.x + c.y + c.z, 2.), q = mod(c.x, 2.) * mod(c.y, 2.) + mod(c.y, 2.) * mod(c.z, 2.) + mod(c.x, 2.) * mod(c.z, 2.);
  return a + (r > .74 || (r > .3 && e < .5) || (r > .16 && e < .5 && q < .5) ? 1. : 0.); }`;
const GRAIN = `#include <color_fragment>
#ifdef JGRAIN
{ vec3 jp = (vJP - vJF * .004) / jUnit * 26.; float jt = jDith(dot(normalize(vJN), vec3(-.37, .79, .49)) * 2.6 - .8, jp);
  diffuseColor.rgb *= jt > .5 ? vec3(1.3, 1.26, 1.16) : jt > -.5 ? vec3(1.) : jt > -1.5 ? vec3(.7, .66, .78) : vec3(.46, .42, .56); }
#endif`;
// Adds the layer to a material that takes light. size is the width and height of its texture.
function mat(m, size, plain) { m.jSize = size || m.jSize || one(new T.Vector2(64, 64)); m.extensions = {derivatives: true}; if (!m.map && !plain) m.defines = {JGRAIN: 1};
  m.onBeforeCompile = s => { Object.assign(s.uniforms, U, {jSize: m.jSize});
    s.vertexShader = s.vertexShader.replace('void main() {', HEAD + '\nvoid main() {').replace('#include <begin_vertex>', '#include <begin_vertex>' + BODY);
    s.fragmentShader = s.fragmentShader.replace('void main() {', FHEAD + '\n' + JD + '\nvoid main() {').replace('#include <color_fragment>', GRAIN).replace('#include <encodings_fragment>', '#include <encodings_fragment>\n' + FRAG) };
  return m }

// Things made of light are dithered from their middle to their edges. kind: nothing for boxes, 'ball', 'disc', or how far in a ring starts.
// Discs and rings are drawn on a square, in the same pixels as everything else.
function shine(m, kind) { m.defines = !kind ? {} : kind === 'ball' ? {JBALL: 1} : {JFLAT: 1}; m.extensions = {derivatives: true};
  m.onBeforeCompile = s => { s.uniforms.jUnit = U.jUnit; s.uniforms.jIn = one(+kind || 0);
    s.vertexShader = s.vertexShader.replace('void main() {', 'varying vec3 vJP, vJF, vJS, vJE, vJG;\nvoid main() {').replace('#include <begin_vertex>', `#include <begin_vertex>
#ifdef USE_INSTANCING
mat4 jm = modelMatrix * instanceMatrix;
#else
mat4 jm = modelMatrix;
#endif
vec3 jsc = vec3(length(jm[0].xyz), length(jm[1].xyz), length(jm[2].xyz)); vJP = position * jsc; vJF = normal; vJS = jsc * .5; vJE = (modelViewMatrix * vec4(position, 1.)).xyz; vJG = normalMatrix * normal;`);
    s.fragmentShader = s.fragmentShader.replace('void main() {', 'varying vec3 vJP, vJF, vJS, vJE, vJG; uniform float jUnit, jIn;\n' + JD + '\nvoid main() {').replace('#include <color_fragment>', `#include <color_fragment>
{ vec3 jp = (vJP - vJF * .004) / jUnit * 26., jc = floor(jp) + .5, jh = vJS / jUnit * 26.; float jt;
  #ifdef JBALL
  jt = abs(dot(normalize(vJG), normalize(vJE))) * 3.1 - 1.5;
  #elif defined(JFLAT)
  vec2 jq = jc.xy / (jh.xy * 2.); float jr = length(jq), ja = jIn; if (jr > 1.) discard;
  if (ja > 0.) { ja = min(ja, 1. - 1.3 / (jh.x * 2.)); if (jr < ja) discard; jt = 1. - abs((jr - ja) / (1. - ja) * 2. - 1.) * 1.9; if ((1. - ja) * jh.x < 1.6) jt = 0.; }
  else jt = 1.2 - jr * jr * 2.1 + dot(jq, vec2(-.5, .5));
  #else
  vec3 jd = jh - abs(jc), ja = abs(vJF); float jm = ja.x > .5 ? min(jd.y, jd.z) : ja.y > .5 ? min(jd.x, jd.z) : ja.z > .5 ? min(jd.x, jd.y) : 9., jw = ja.x > .5 ? min(jh.y, jh.z) : ja.y > .5 ? min(jh.x, jh.z) : min(jh.x, jh.y);
  jt = jw < 1.6 ? 0. : jm / jw * 1.9 - .85;
  #endif
  jt = jDith(jt, jp); diffuseColor.rgb = jt > .5 ? min(diffuseColor.rgb * 1.12 + .1, 1.) : jt > -.5 ? diffuseColor.rgb : diffuseColor.rgb * vec3(.6, .5, .66);
  #ifdef JBALL
  if (diffuseColor.a < 1.) diffuseColor.a = min(1., diffuseColor.a * (jt > .5 ? .6 : jt > -.5 ? 1. : 1.5));
  #endif
}`) };
  return m }

// Something that glows gets flames drawn in from the edges of each side instead of shadows. half is half its size.
function blaze(m, half) { m.onBeforeCompile = s => { Object.assign(s.uniforms, U, {jHalf: one(half)});
    s.vertexShader = s.vertexShader.replace('void main() {', 'varying vec3 vJP, vJF;\nvoid main() {').replace('#include <begin_vertex>', '#include <begin_vertex>\nvJP = position; vJF = normal;');
    s.fragmentShader = s.fragmentShader.replace('void main() {', 'varying vec3 vJP, vJF; uniform float jOn, jBoil, jHalf;\nvoid main() {').replace('#include <encodings_fragment>', `#include <encodings_fragment>
if (jOn > .5) { vec3 ja = abs(vJF); vec2 q = (ja.x > .5 ? vJP.zy : ja.y > .5 ? vJP.xz : vJP.xy) / jHalf, w = abs(q); float e = 1. - max(w.x, w.y), t = (w.x > w.y ? q.y : q.x) * 9. + (w.x > w.y ? sign(q.x) : 3. * sign(q.y)), aa = max(fwidth(e), .002);
  for (int i = 0; i < 3; i++) { float k = float(i), u = t * (1. + k * .45) + k * 1.7 + jBoil * (1. + k), r = 1. - abs(fract(u) - .5) * 2., v = fract(sin(floor(u) * 12.99 + k) * 43758.5);
    gl_FragColor.rgb = mix(gl_FragColor.rgb, i == 0 ? vec3(1., .85, .3) : i == 1 ? vec3(1., .56, .12) : vec3(.8, .16, .1), clamp((.17 - k * .055 + r * (.2 - k * .055) * (.3 + .7 * v) - e) / aa, 0., 1.)); } }`) }; m.extensions = {derivatives: true}; return m }
// The shadow on the ground is drawn with the same pen.
function ground(m) { m.onBeforeCompile = s => { Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('void main() {', 'varying vec2 vJ;\nvoid main() {').replace('#include <begin_vertex>', '#include <begin_vertex>\nvJ = position.xy;');
    s.fragmentShader = s.fragmentShader.replace('void main() {', 'varying vec2 vJ; uniform float jOn, jBoil;\nvoid main() {').replace('#include <encodings_fragment>', `#include <encodings_fragment>
if (jOn > .5) { float u = (vJ.x + vJ.y * .35) * 13. + jBoil, r = 1. - abs(fract(u) - .5) * 2., v = fract(sin(floor(u) * 12.99) * 43758.5), e = sqrt(max(0., 1. - vJ.x * vJ.x)) - abs(vJ.y), aa = max(fwidth(e), .004); gl_FragColor.a *= .55 + 1.5 * clamp((e - .02 - .5 * (1. - r) * (.4 + .6 * v)) / aa, 0., 1.); }`) }; m.extensions = {derivatives: true}; return m }

// Whatever stands on the ground throws a shadow on it, in pixels and pen strokes. The floor itself is invisible.
const floor = new T.Mesh(new T.PlaneGeometry(1, 1), new T.ShadowMaterial({opacity: .3, depthWrite: false})); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; floor.renderOrder = -1; floor.material.extensions = {derivatives: true};
floor.material.onBeforeCompile = s => { Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('void main() {', 'varying vec3 vJW; varying vec2 vJ;\nvoid main() {').replace('#include <begin_vertex>', '#include <begin_vertex>\nvJW = (modelMatrix * vec4(position, 1.)).xyz; vJ = position.xy * 2.;');
  s.fragmentShader = s.fragmentShader.replace('void main() {', 'varying vec3 vJW; varying vec2 vJ; uniform float jOn, jBoil, jUnit;\nvoid main() {').replace('gl_FragColor = vec4( color, opacity * ( 1.0 - getShadowMask() ) );', `float js = 0.;
#if NUM_DIR_LIGHT_SHADOWS > 0
vec2 jp = vJW.xz / jUnit * 26., jd = floor(jp) + .5 - jp, jx = dFdx(jp), jy = dFdy(jp), jk = vec2(0.); float jdet = jx.x * jy.y - jx.y * jy.x;
if (abs(jdet) > 1e-10) jk = clamp(vec2(jd.x * jy.y - jd.y * jy.x, jx.x * jd.y - jx.y * jd.x) / jdet, -90., 90.);
vec4 jv = vDirectionalShadowCoord[0]; jv += dFdx(jv) * jk.x + dFdy(jv) * jk.y; js = 1. - getShadow(directionalShadowMap[0], directionalLightShadows[0].shadowMapSize, directionalLightShadows[0].shadowBias, 1., jv);
vec2 jc = floor(jp); js *= (mod(jc.x + jc.y, 2.) < .5 ? 1. : .72) * (1. - smoothstep(.7, 1., length(vJ)));
#endif
if (jOn < .5 || js < .01) discard;
gl_FragColor = vec4(color, opacity * js);`) };
scene.add(floor);

// The outline is the back of the same shape in ink, a little bigger.
const lines = new Set(); let on = true;
function line(map) { const m = new T.MeshBasicMaterial({color: C(INK).convertSRGBToLinear(), side: T.BackSide, map: map || null, alphaTest: map ? .5 : 0}); m.visible = on;
  m.onBeforeCompile = s => { s.uniforms.jLine = LINE; s.vertexShader = s.vertexShader.replace('void main() {', 'attribute vec3 aO; uniform float jLine;\nvoid main() {')
    .replace('#include <begin_vertex>', 'vec3 transformed = position + aO * jLine / vec3(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz), length(modelMatrix[2].xyz));');
    s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#ifdef USE_MAP\n diffuseColor.a = texture2D(map, vUv).a;\n#endif') };
  lines.add(m); m.addEventListener('dispose', () => lines.delete(m)); return m }
const plain = line(); plain.keep = 1;
function edge(o, m = plain) { const e = new T.Mesh(o.geometry, m); e.ink = 1; o.add(e); return o }

// Rounds the light around a shape, so flat sides still go from light to dark, and finds the way out of each corner for the outline.
// round 0 to 1; unit is half the height of the whole thing; flat gives every four corners one light, for things made of tiny cubes.
function geo(g, {round = .55, unit = 1, flat = 0, center, half} = {}) { const p = g.attributes.position.array, n = g.attributes.normal.array, N = p.length / 3, a = new Float32Array(N * 3), o = new Float32Array(N * 3);
  g.computeBoundingBox(); const c = center || g.boundingBox.getCenter(new V3), h = (half || g.boundingBox.getSize(new V3).multiplyScalar(.5)).clone().max(new V3(.01, .01, .01)), s = Math.min(h.x, h.y, h.z), q = new V3, f = new V3, at = new Map();
  for (let i = 0; i < N; i++) { const x = i * 3; if (flat && i % 4) { a[x] = a[x - 3]; a[x + 1] = a[x - 2]; a[x + 2] = a[x - 1] } else { let X = p[x], Y = p[x + 1], Z = p[x + 2]; if (flat) { X = (X + p[x + 6]) / 2; Y = (Y + p[x + 7]) / 2; Z = (Z + p[x + 8]) / 2 }
      q.set((X - c.x) / h.x * s / h.x, (Y - c.y) / h.y * s / h.y, (Z - c.z) / h.z * s / h.z); if (q.lengthSq() > 1e-6) q.normalize(); f.set(n[x], n[x + 1], n[x + 2]).multiplyScalar(1 - round).addScaledVector(q, round).normalize(); a[x] = f.x; a[x + 1] = f.y; a[x + 2] = f.z }
    const key = Math.round(p[x] * 512) + ',' + Math.round(p[x + 1] * 512) + ',' + Math.round(p[x + 2] * 512); let e = at.get(key); if (!e) at.set(key, e = {l: [], d: [], w: 9}); e.l.push(i); const r = i - i % 4;
    for (const j of [r + (i + 1) % 4, r + (i + 3) % 4]) { const w = Math.hypot(p[j * 3] - p[x], p[j * 3 + 1] - p[x + 1], p[j * 3 + 2] - p[x + 2]); if (w > .001) e.w = Math.min(e.w, w) }
    if (!e.d.some(z => z[0] * n[x] + z[1] * n[x + 1] + z[2] * n[x + 2] > .99)) e.d.push([n[x], n[x + 1], n[x + 2]]) }
  for (const e of at.values()) { const k = flat ? 1 : clamp(e.w * 14 / unit, .35, 1); for (let j = 0; j < 3; j++) { let v = 0; for (const z of e.d) v += z[j]; v = clamp(v, -1, 1) * k; for (const i of e.l) o[i * 3 + j] = v } }
  g.setAttribute('aN', new T.BufferAttribute(a, 3)); g.setAttribute('aO', new T.BufferAttribute(o, 3)); return g }

// ---------- light and color ----------
// The light stays up and to the left of whoever is looking, so there is always a dark side to see.
const look = {az: 50, el: 38}, cast = sun.shadow.camera, home = sun.position.clone(); gl.shadowMap.enabled = true; gl.shadowMap.type = T.BasicShadowMap; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -.002; sun.shadow.normalBias = .03; scene.add(sun.target);
// A shadow color that leans from purple toward another color, so each stand and each attack has its own.
const hsl = {}, own = C('#5a3f8c'), want = C('#5a3f8c'), tone = (c, pull) => { C(c).getHSL(hsl); let d = ((hsl.h - .73 + 1.5) % 1) - .5; return new T.Color().setHSL((.73 + d * pull + 1) % 1, .38 + hsl.s * .08, .4) };
let mood = 0, flash = 0, beat = 0, rest = 0, swing = 0; const from = new V3, from2 = new V3, aim = new V3;
const api = {U, LINE, floor, mat, shine, line, edge, geo, plain, blaze, ground, get on() { return on },
  set(v) { on = v; U.jOn.value = +v; for (const m of lines) m.visible = v; sun.castShadow = v; if (!v) { sun.position.copy(home); sun.target.position.set(0, 0, 0); sun.target.updateMatrixWorld() } },
  // Every stand has shadows that go with its background.
  dress(bg) { C(bg).getHSL(hsl); own.copy(tone(new T.Color().setHSL((hsl.h + .5) % 1, hsl.s, .5), .3)); want.copy(own); U.jDark.value.copy(own); U.jHit.value = U.jBoil.value = flash = mood = swing = 0 },
  // An attack can color the shadows for a while, and a big hit turns everything into two colors for a moment.
  tint(c, life) { const h = /#[0-9a-f]{6}/i.exec(c); if (h) { want.copy(tone(h[0], .6)); mood = life } },
  strike(c, p) { if (calm || rest > 0) return; flash = .26; rest = .7; U.jHot.value.set(c || '#fff6d8'); if (p) { swing = .55; from.copy(p) } },
  // A whole world has one sun. Its shadows are drawn around the place at, r wide, in steps of one shadow pixel so that they do not swim.
  field(dt, at, r, dir, busy) { if (on) { const d = U.jSun.value.copy(dir), c = sun.target.position.copy(at), w = 2 * r / sun.shadow.mapSize.x, x = aim.set(d.z, 0, -d.x).normalize(), y = from2.crossVectors(d, x); for (const v of [x, y]) { const k = c.dot(v); c.addScaledVector(v, Math.round(k / w) * w - k) } sun.target.updateMatrixWorld(); sun.position.copy(c).addScaledVector(d, 48); cast.left = cast.bottom = -r; cast.right = cast.top = r; cast.near = 1; cast.far = 110; cast.updateProjectionMatrix() }
    if (mood > 0 && (mood -= dt) <= 0 || !busy) want.copy(own); U.jDark.value.lerp(want, calm ? 1 : Math.min(1, dt * 9)); rest -= dt; flash = Math.max(0, flash - dt); U.jHit.value = on ? Math.min(1, flash / .15) : 0; if (busy && !calm && (beat += dt) > .13) { beat = 0; U.jBoil.value = (U.jBoil.value + .37) % 64 } },
  tick(dt, cam, at, m, busy) { if (!on) return; const d = U.jSun.value, a = Math.atan2(cam.position.x - at.x, cam.position.z - at.z) - look.az * D, e = look.el * D, k = m.k || m.unit || 1; d.set(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e));
    const c = sun.target.position.set(0, m.fit[0].floor + k, (busy ? .8 : 0) * k), r = (busy ? 2.6 : 1.7) * k; sun.target.updateMatrixWorld(); if (swing > 0) { swing -= dt; aim.copy(from).sub(c); aim.y = 0; aim.normalize().multiplyScalar(.9); aim.y = .42; d.lerp(aim.normalize(), Math.min(1, swing / .3)).normalize() } sun.position.copy(c).addScaledVector(d, 6 * k); cast.left = cast.bottom = -r; cast.right = cast.top = r; cast.near = .1; cast.far = 12 * k; cast.updateProjectionMatrix(); U.jUnit.value = k; LINE.value = .0125 * k; floor.scale.setScalar(r * 2); floor.position.set(c.x, (m.ground ?? m.fit[0].floor) - .02, c.z);
    if (mood > 0 && (mood -= dt) <= 0 || !busy) want.copy(own); U.jDark.value.lerp(want, calm ? 1 : Math.min(1, dt * 9)); rest -= dt; flash = Math.max(0, flash - dt); U.jHit.value = Math.min(1, flash / .15);
    if (busy && !calm) { if ((beat += dt) > .13) { beat = 0; U.jBoil.value = (U.jBoil.value + .37) % 64 } } }};
api.set(true); return api;
};
