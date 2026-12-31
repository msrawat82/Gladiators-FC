/* Gladiators FC — the player in the intro: the original mannequin (three.js sample model "Xbot") in light brown, wearing the
   club's jersey, shorts, striped socks and black boots.  The body comes from assets/runner.glb (made by intro-src/model/build-body.py); the kit is
   generated here and skinned onto the same skeleton.  Units: metres, in the rig's bind (T) pose. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const HEIGHT = 1.25, RIG_HEIGHT = 1.806, HEAD = 1.3;           // child-sized player with a slightly larger head (about 1.3 m to the crown), as in the first version of the intro
const BODY = { color: 0xd0985e, roughness: .42, metalness: 0, clearcoat: .4, clearcoatRoughness: .35 };   // light brown, softly glossy (the original dark finish was 0x070b18, .32, .55, .5, .3)
const PAL = { purple: 0x372c7c, shorts: 0x2d2565, yellow: 0xffcb1f, white: 0xf4f3fa, navy: 0x211c52, boot: 0x16161d, sole: 0x2b2b35 };                      // the club's real kit colours
const col = (h) => new THREE.Color(h);
const WHITE_UV = [.5, .992];                       // a pure-white strip at the top of the jersey texture: parts that are not painted sample it and take their vertex colour
const CR = (a, b, c, d, t) => { const t2 = t * t, t3 = t2 * t; return .5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3); };
const ss = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

const JY0 = .92, JY1 = 1.58, JV = .984;            // the jersey texture spans these heights (v 0 … .984)
// jersey cross-sections from hem to neckline: height, half-width, centre z, half-depth
const TORSO = [[.950, .206, .002, .166], [.985, .201, .001, .159], [1.040, .192, .000, .148], [1.120, .184, .002, .141], [1.200, .179, .006, .136], [1.290, .181, .010, .135], [1.350, .185, .004, .132], [1.410, .188, -.010, .126], [1.460, .186, -.028, .110], [1.500, .168, -.038, .091], [1.525, .130, -.034, .078], [1.540, .092, -.023, .069], [1.548, .071, -.016, .063]];
const ringAt = (y) => { const t = TORSO; if (y <= t[0][0]) return t[0]; for (let i = 0; i < t.length - 1; i++) if (y <= t[i + 1][0]) { const f = (y - t[i][0]) / (t[i + 1][0] - t[i][0]); return t[i].map((v, k) => v + (t[i + 1][k] - v) * f); } return t[t.length - 1]; };
const rxAt = (y) => ringAt(y)[1];

// The real Gladiators FC training jersey (from the club's Play A Sport photos): indigo-purple, white V-neck trim, a yellow
// lower panel with white flames rising into the purple, a small Indian flag on the chest, white lettering and number on the back.
function paintJersey() {
  const W = 1024, H = 740, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  const hex = (n) => '#' + n.toString(16).padStart(6, '0');
  const X = (u) => u * W, Y = (y) => (1 - ((y - JY0) / (JY1 - JY0)) * JV) * H;           // u: 0…1 round the body (front at .5, back at 0/1); y in metres
  g.fillStyle = hex(PAL.purple); g.fillRect(0, 0, W, H);
  g.fillStyle = 'rgba(255,255,255,.04)'; for (let y = 0; y < H; y += 4) g.fillRect(0, y, W, 1);       // faint knit rows
  const yB = 1.125; g.fillStyle = hex(PAL.yellow); g.fillRect(0, Y(yB), W, H - Y(yB));
  const flame = (uc, w, h, lean) => {                                                              // a curled flame tongue standing on the yellow panel
    g.beginPath(); g.moveTo(X(uc - w * .5), Y(yB - .006));
    g.bezierCurveTo(X(uc - w * .50), Y(yB + h * .50), X(uc - w * .30), Y(yB + h * .78), X(uc + w * lean), Y(yB + h));
    g.bezierCurveTo(X(uc + w * (lean + .20)), Y(yB + h * .72), X(uc + w * .20), Y(yB + h * .52), X(uc + w * .5), Y(yB + h * .30));
    g.bezierCurveTo(X(uc + w * .62), Y(yB + h * .18), X(uc + w * .55), Y(yB + h * .05), X(uc + w * .5), Y(yB - .006)); g.closePath(); g.fill();
  };
  g.fillStyle = hex(PAL.white); const N = 8;
  for (let i = 0; i < N; i++) for (const o of [-1, 0, 1]) { flame((i + .5) / N + o, .075, .115, .08); flame((i + 1) / N + o, .026, .042, -.05); }   // o: repeat across the seam
  const yTop = 1.548, yTip = 1.432, vHalf = (y) => .054 * (y - yTip) / (yTop - yTip);                // V-neck: physical half-width (m) of the opening at height y
  const edge = (y, sd) => .5 + sd * Math.asin(Math.min(1, Math.pow(vHalf(y) / rxAt(y), 1.15))) / (2 * Math.PI);        // → texture u of the V edge at that height
  const vPoly = () => { g.beginPath(); g.moveTo(X(.5), Y(yTip)); for (let k = 1; k <= 24; k++) { const y = yTip + (yTop + .03 - yTip) * k / 24; g.lineTo(X(edge(Math.min(y, yTop), 1)), Y(y)); } for (let k = 24; k >= 1; k--) { const y = yTip + (yTop + .03 - yTip) * k / 24; g.lineTo(X(edge(Math.min(y, yTop), -1)), Y(y)); } g.closePath(); };
  g.fillStyle = hex(PAL.white); g.fillRect(0, Y(yTop), W, Y(yTop - .013) - Y(yTop));                    // white rib trim round the whole neckline
  g.strokeStyle = hex(PAL.white); g.lineWidth = 30; g.lineJoin = 'round'; vPoly(); g.stroke();         // white trim along the V (half of it is cut away with the opening)
  const fw = X(.078), fh = Y(1.338) - Y(1.380), fx = X(.5 + .115) - fw / 2, fy = Y(1.380);        // Indian flag patch on the wearer's right chest
  g.fillStyle = '#ff9933'; g.fillRect(fx, fy, fw, fh / 3); g.fillStyle = '#ffffff'; g.fillRect(fx, fy + fh / 3, fw, fh / 3); g.fillStyle = '#138808'; g.fillRect(fx, fy + 2 * fh / 3, fw, fh / 3);
  g.strokeStyle = '#1b2a8a'; g.lineWidth = 1.6; g.beginPath(); g.arc(fx + fw / 2, fy + fh / 2, fh * .13, 0, Math.PI * 2); g.stroke();
  g.fillStyle = hex(PAL.white); g.textAlign = 'center'; g.textBaseline = 'middle';                // back: club name and number (centred on the seam, so drawn at both edges)
  for (const ux of [0, 1]) { g.save(); g.translate(X(ux), 0); g.scale(-1, 1); g.font = '700 38px "Barlow Condensed", Impact, sans-serif'; g.fillText('GLADIATORS FC', 0, Y(1.445)); g.font = '800 188px "Barlow Condensed", Impact, sans-serif'; g.fillText('10', 0, Y(1.330)); g.restore(); }   // flipped: u runs right-to-left seen from outside
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, 10);                                                // the white strip unpainted parts sample
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function paintJerseyAlpha() {                                                                      // white = jersey, black = the V-neck opening (colour map untouched, so no dark fringe)
  const W = 1024, H = 740, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  const X = (u) => u * W, Y = (y) => (1 - ((y - JY0) / (JY1 - JY0)) * JV) * H;
  g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.fillStyle = '#000';
  const yTop = 1.548, yTip = 1.432, vHalf = (y) => .054 * (y - yTip) / (yTop - yTip), edge = (y, sd) => .5 + sd * Math.asin(Math.min(1, Math.pow(vHalf(y) / rxAt(y), 1.15))) / (2 * Math.PI);
  g.beginPath(); g.moveTo(X(.5), Y(yTip)); for (let k = 1; k <= 24; k++) { const y = yTip + (yTop + .03 - yTip) * k / 24; g.lineTo(X(edge(Math.min(y, yTop), 1)), Y(y)); } for (let k = 24; k >= 1; k--) { const y = yTip + (yTop + .03 - yTip) * k / 24; g.lineTo(X(edge(Math.min(y, yTop), -1)), Y(y)); } g.closePath(); g.fill();
  g.fillStyle = '#fff'; g.fillRect(0, 0, W, 10);                                                   // keep the strip unpainted parts sample fully opaque
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t;
}

export function buildPlayer(root) {
  root.updateMatrixWorld(true);
  const body = []; root.traverse(o => { if (o.isMesh && o.name.startsWith('body-')) body.push(o); });
  const names = body[0].userData.joints || body[0].geometry.userData.joints, scale = body[0].userData.scale || body[0].geometry.userData.scale;
  const bones = names.map(n => root.getObjectByName('mixamorig' + n)), IDX = {}; names.forEach((n, i) => { IDX[n] = i; });
  const skeleton = new THREE.Skeleton(bones);                       // inverses taken from the current (bind) pose

  // ---------------------------------------------------------------- skinning helpers
  function packSkin(geo, perVertexW) {                              // perVertexW: array of {name:weight}
    const n = perVertexW.length, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
    perVertexW.forEach((w, v) => {
      const e = Object.entries(w).filter(([, x]) => x > 1e-4).sort((a, b) => b[1] - a[1]).slice(0, 4);
      const sum = e.reduce((s, [, x]) => s + x, 0) || 1;
      e.forEach(([k, x], j) => { si[v * 4 + j] = IDX[k]; sw[v * 4 + j] = x / sum; });
    });
    geo.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); geo.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  }
  const mixW = (a, b, t) => { const o = {}; for (const k in a) o[k] = (a[k] || 0) * (1 - t); for (const k in b) o[k] = (o[k] || 0) + b[k] * t; return o; };
  const W = (...pairs) => { const o = {}; for (let i = 0; i < pairs.length; i += 2) o[pairs[i]] = pairs[i + 1]; return o; };

  // ---------------------------------------------------------------- loft: a smooth skinned tube through key rings
  function loft({ rings, seg = 24, sub = 3, ex, ez, n = 2, color, uv, phase = 0, wv }) {
    const EX = new THREE.Vector3(...ex), EZ = new THREE.Vector3(...ez), R = rings.length, dense = [];
    for (let i = 0; i < R - 1; i++) {
      const a = rings[Math.max(0, i - 1)], b = rings[i], c = rings[i + 1], d = rings[Math.min(R - 1, i + 2)];
      for (let s = 0; s < sub; s++) {
        const t = s / sub;
        dense.push({
          p: [0, 1, 2].map(k => CR(a.p[k], b.p[k], c.p[k], d.p[k], t)),
          rx: Math.max(.0006, CR(a.rx, b.rx, c.rx, d.rx, t)), rz: Math.max(.0006, CR(a.rz, b.rz, c.rz, d.rz, t)), w: mixW(b.w, c.w, t),
        });
      }
    }
    const last = rings[R - 1]; dense.push({ p: last.p, rx: Math.max(.0006, last.rx), rz: Math.max(.0006, last.rz), w: last.w });
    for (const e of [dense[0], dense[dense.length - 1]]) if (e.rx < .004) { e.rx = e.rz = .0002; }        // collapse closed ends to a point (no pin-hole)
    const sv = seg + 1, nr = dense.length, pos = new Float32Array(nr * sv * 3), colr = new Float32Array(nr * sv * 3), uvs = new Float32Array(nr * sv * 2), ws = [], pw = 2 / n;   // sv: the seam vertex is duplicated so texture coordinates can wrap
    const v = new THREE.Vector3();
    dense.forEach((r, j) => {
      for (let k = 0; k <= seg; k++) {
        const a = k / seg * Math.PI * 2 + phase, c = Math.cos(a), s = Math.sin(a);
        const cx = Math.sign(c) * Math.pow(Math.abs(c), pw), cz = Math.sign(s) * Math.pow(Math.abs(s), pw);
        v.set(r.p[0], r.p[1], r.p[2]).addScaledVector(EX, r.rx * cx).addScaledVector(EZ, r.rz * cz);
        const o = (j * sv + k) * 3, info = { x: v.x, y: v.y, z: v.z, a, c, s, u: j / (nr - 1), t: k / seg };
        pos[o] = v.x; pos[o + 1] = v.y; pos[o + 2] = v.z;
        const cc = color ? color(info) : col(0xffffff); colr[o] = cc.r; colr[o + 1] = cc.g; colr[o + 2] = cc.b;
        const uu = uv ? uv(info) : WHITE_UV; uvs[(j * sv + k) * 2] = uu[0]; uvs[(j * sv + k) * 2 + 1] = uu[1];
        ws.push(wv ? wv(info, r.w) : r.w);
      }
    });
    const idx = [], flip = new THREE.Vector3().crossVectors(EX, EZ).dot(new THREE.Vector3(...dense[nr - 1].p).sub(new THREE.Vector3(...dense[0].p))) < 0;
    for (let j = 0; j < nr - 1; j++) for (let k = 0; k < seg; k++) {
      const a = j * sv + k, b = a + 1, c = (j + 1) * sv + k, d = c + 1;
      if (flip) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(colr, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    g.setIndex(idx); g.computeVertexNormals(); packSkin(g, ws);
    const nrm = g.attributes.normal, tv = new THREE.Vector3();
    for (let j = 0; j < nr; j++) { tv.set(nrm.getX(j * sv), nrm.getY(j * sv), nrm.getZ(j * sv)).add(new THREE.Vector3(nrm.getX(j * sv + seg), nrm.getY(j * sv + seg), nrm.getZ(j * sv + seg))).normalize(); nrm.setXYZ(j * sv, tv.x, tv.y, tv.z); nrm.setXYZ(j * sv + seg, tv.x, tv.y, tv.z); }   // smooth across the seam
    const capFix = (j, a, b, sign) => { tv.set(...dense[b].p).sub(new THREE.Vector3(...dense[a].p)).normalize().multiplyScalar(sign); for (let k = 0; k <= seg; k++) nrm.setXYZ(j * sv + k, tv.x, tv.y, tv.z); };   // rounded caps: point a collapsed end ring's normals along the axis
    if (dense[0].rx < .004) capFix(0, 0, 1, -1);
    if (dense[nr - 1].rx < .004) capFix(nr - 1, nr - 2, nr - 1, 1);
    return g;
  }
  const R = (p, rx, rz, w) => ({ p, rx, rz, w });
  const parts = [], shorts = [], boots = [];

  // ---- jersey body
  parts.push(loft({
    ex: [1, 0, 0], ez: [0, 0, 1], seg: 48, sub: 4, n: 2.3, phase: Math.PI * 1.5, color: () => col(0xffffff), uv: (v) => [v.t, Math.max(0, (v.y - JY0) / (JY1 - JY0)) * JV],   // seam at the back centre, front at u = .5
    rings: TORSO.map(([y, rx, z, rz]) => R([0, y, z], rx, rz, y < 1.0 ? W('Hips', 1) : y < 1.08 ? W('Hips', .5, 'Spine', .5) : y < 1.16 ? W('Spine', 1) : y < 1.25 ? W('Spine1', 1) : y < 1.51 ? W('Spine2', 1) : y < 1.535 ? W('Spine2', .8, 'Neck', .2) : W('Spine2', .55, 'Neck', .45))),
    wv: (v, w) => {
      const h = ss(1.06, .95, v.y) * (.30 + .16 * ss(-.05, .1, v.z)), side = ss(-.07, .07, v.x);
      if (v.y < 1.06) return mixW(w, W('LeftUpLeg', side, 'RightUpLeg', 1 - side), h);              // the hem drapes over the lifting thighs instead of letting them through
      const k = ss(.10, .19, Math.abs(v.x)) * ss(1.36, 1.46, v.y) * .65; return k > 0 ? mixW(w, W((v.x > 0 ? 'Left' : 'Right') + 'Shoulder', 1), k) : w;
    },     // the shoulders follow the arms' swing
  }));

  for (const s of [1, -1]) {
    const S = (n) => (s > 0 ? 'Left' : 'Right') + n, P = (x, y, z) => [x * s, y, z];
    // ---- short, loose sleeve along x
    parts.push(loft({
      ex: [0, 1, 0], ez: [0, 0, 1], seg: 28, sub: 3, color: () => col(PAL.purple),
      rings: [
        R(P(.085, 1.440, -.045), .078, .078, W('Spine2', .6, S('Shoulder'), .4)),
        R(P(.130, 1.440, -.050), .087, .082, W('Spine2', .25, S('Shoulder'), .6, S('Arm'), .15)),
        R(P(.175, 1.437, -.054), .083, .079, W(S('Shoulder'), .4, S('Arm'), .6)),
        R(P(.225, 1.433, -.055), .077, .076, W(S('Arm'), 1)),
        R(P(.280, 1.431, -.055), .076, .076, W(S('Arm'), 1)),
        R(P(.324, 1.431, -.055), .078, .078, W(S('Arm'), 1)),
      ],
    }));
    // ---- shorts leg
    shorts.push(loft({
      ex: [1, 0, 0], ez: [0, 0, 1], seg: 28, sub: 3, n: 2.1, color: () => col(PAL.shorts),
      rings: [
        R(P(.090, 1.010, .000), .084, .118, W('Hips', 1)),
        R(P(.094, .955, .002), .090, .128, W('Hips', .85, S('UpLeg'), .15)),
        R(P(.098, .905, .005), .095, .131, W('Hips', .4, S('UpLeg'), .6)),
        R(P(.101, .860, .008), .098, .130, W(S('UpLeg'), 1)),
        R(P(.103, .760, .014), .099, .121, W(S('UpLeg'), 1)),
        R(P(.101, .680, .018), .099, .114, W(S('UpLeg'), 1)),
        R(P(.099, .632, .020), .100, .113, W(S('UpLeg'), 1)),
      ],
    }));
  }
  // ---- knee-high socks (navy and white stripes) and black boots
  for (const s of [1, -1]) {
    const S = (n) => (s > 0 ? 'Left' : 'Right') + n, leg = W(S('Leg'), 1), foot = W(S('Foot'), 1), toe = W(S('ToeBase'), 1);
    const sock = [[.482, .086, .0745, -.005, .087], [.455, .085, .074, -.008, .088], [.410, .083, .067, -.010, .078], [.360, .082, .057, -.014, .067], [.300, .080, .047, -.018, .056], [.230, .079, .040, -.022, .047], [.160, .079, .037, -.024, .044], [.110, .080, .037, -.024, .042], [.070, .080, .036, -.022, .040]];
    parts.push(loft({
      ex: [1, 0, 0], ez: [0, 0, 1], seg: 28, sub: 12, color: (v) => col(v.y > .462 || Math.floor((.462 - v.y) / .0255) & 1 ? PAL.navy : PAL.white),      // a navy band at the top, then even stripes
      rings: sock.map(([y, x, rx, z, rz]) => R([s * x, y, z], rx, rz, y > .14 ? leg : mixW(leg, foot, y > .1 ? .35 : .8))),
    }));
    const bootCol = (v) => col(v.s < -.5 || v.y < .010 ? PAL.sole : PAL.boot);
    boots.push(loft({
      ex: [1, 0, 0], ez: [0, 1, 0], seg: 26, sub: 4, n: 2.3, color: bootCol,
      rings: [[-.090, .079, .050, .003, .020, 0], [-.079, .079, .053, .035, .050, 0], [-.055, .079, .061, .044, .062, 0], [-.020, .080, .064, .049, .065, 0], [.025, .085, .055, .053, .056, 0], [.065, .089, .043, .056, .045, .35], [.105, .090, .035, .056, .037, 1], [.145, .088, .029, .050, .031, 1], [.176, .084, .023, .037, .024, 1], [.194, .081, .018, .016, .012, 1], [.200, .081, .018, .002, .002, 1]].map(([z, x, y, rx, ry, k]) => R([s * x, y, z], rx, ry, mixW(foot, toe, k))),
    }));
    boots.push(loft({ ex: [1, 0, 0], ez: [0, 0, 1], seg: 26, sub: 3, color: () => col(PAL.boot), rings: [[.092, .046, .054], [.118, .0445, .051], [.140, .0435, .050], [.146, .0405, .047], [.140, .038, .044]].map(([y, rx, rz], i) => R([s * .0795, y, -.022], rx, rz, mixW(foot, leg, i > 1 ? .3 : .1))) }));   // ankle collar with a rolled edge
    for (const [x, z] of [[.060, -.058], [.098, -.058], [.050, .070], [.124, .070], [.058, .132], [.112, .132]]) boots.push(loft({ ex: [1, 0, 0], ez: [0, 0, 1], seg: 8, sub: 1, color: () => col(PAL.sole), rings: [R([s * x, .012, z], .0095, .0095, z > .09 ? toe : foot), R([s * x, -.012, z], .0065, .0065, z > .09 ? toe : foot), R([s * x, -.0125, z], .0002, .0002, z > .09 ? toe : foot)] }));   // studs
  }
  // ---- shorts seat: joins the two legs
  shorts.push(loft({
    ex: [1, 0, 0], ez: [0, 0, 1], seg: 36, sub: 3, n: 2.2, color: () => col(PAL.shorts),
    rings: [[1.075, .172, 0, .134], [1.020, .184, 0, .142], [.960, .189, .001, .145], [.900, .186, .004, .140], [.845, .150, .006, .118], [.800, .080, .008, .072], [.780, .004, .008, .004]].map(([y, rx, z, rz]) => R([0, y, z], rx, rz, W('Hips', 1))),
  }));

  const meshes = [];
  const add = (geo, mat, name) => { const m = new THREE.SkinnedMesh(geo, mat); m.frustumCulled = false; m.name = name; root.add(m); m.bind(skeleton, m.matrixWorld); meshes.push(m); return m; };

  // ---- the mannequin itself: unpack the compact file data into plain metres
  // the red and blue spotlights behind the player are for the grass: on glossy skin and boots they left glowing streaks (jaw, heel), so those two ignore them
  const noSpots = (sh) => {
    const chunk = THREE.ShaderChunk.lights_fragment_begin, off = chunk.replace('#if ( NUM_SPOT_LIGHTS > 0 ) && defined( RE_Direct )', '#if 0');
    if (off === chunk) console.warn('[intro] spotlight block not found: skin and boots still take the coloured lights');
    sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_begin>', off);
  };
  const bodyMat = new THREE.MeshPhysicalMaterial(BODY);
  bodyMat.onBeforeCompile = noSpots;
  for (const o of body) {
    const g = o.geometry, p = g.attributes.position, pos = new Float32Array(p.count * 3), nr = g.attributes.normal, nor = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { pos[i * 3] = p.getX(i) * scale; pos[i * 3 + 1] = p.getY(i) * scale; pos[i * 3 + 2] = p.getZ(i) * scale; nor[i * 3] = nr.getX(i); nor[i * 3 + 1] = nr.getY(i); nor[i * 3 + 2] = nr.getZ(i); }
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(pos, 3)); q.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    q.setAttribute('skinIndex', g.attributes.skinIndex); q.setAttribute('skinWeight', g.attributes.skinWeight); q.setIndex(g.index);
    o.removeFromParent(); add(q, bodyMat, o.name);
  }
  const clothMat = new THREE.MeshPhysicalMaterial({ map: paintJersey(), alphaMap: paintJerseyAlpha(), alphaTest: .5, vertexColors: true, roughness: .88, sheen: .28, sheenColor: col(0xb3a6e6), sheenRoughness: .7, side: THREE.DoubleSide });
  add(mergeGeometries(parts), clothMat, 'jersey');
  const shortsMat = new THREE.MeshPhysicalMaterial({ color: PAL.shorts, roughness: .88, sheen: .28, sheenColor: col(0xb3a6e6), sheenRoughness: .7, side: THREE.DoubleSide });
  shortsMat.onBeforeCompile = (sh) => {                             // the jersey always hangs over the shorts: away from the hem, count the shorts as slightly further back when deciding what is in front
    sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      vec4 back = projectionMatrix * vec4(mvPosition.xy, mvPosition.z - .075 * smoothstep(.70, .84, position.y), 1.);
      gl_Position.z = back.z / back.w * gl_Position.w;`);
  };
  add(mergeGeometries(shorts), shortsMat, 'shorts');
  const bootMat = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .42, clearcoat: .5, clearcoatRoughness: .3, side: THREE.DoubleSide }); bootMat.onBeforeCompile = noSpots;
  add(mergeGeometries(boots), bootMat, 'boots');

  // ---- chest crest: a small curved patch hugging the jersey (wearer's left chest)
  const crestGeo = (() => {
    const N = 10, cx0 = .080, cy0 = 1.350, w = .056, h = .062, pos = [], uvs = [], ind = [], ws = [];
    const surf = (x, y) => { const [, rx, z, rz] = ringAt(y); return z + rz * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(x) / rx, 2.3)), 1 / 2.3) + .003; };
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { const x = cx0 + (i / N - .5) * w, y = cy0 + (j / N - .5) * h; pos.push(x, y, surf(x, y)); uvs.push(i / N, j / N); ws.push({ Spine2: 1 }); }
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, b = a + 1, c = a + N + 1, d = c + 1; ind.push(a, b, c, b, d, c); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    g.setIndex(ind); g.computeVertexNormals(); packSkin(g, ws); return g;
  })();
  const crestTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
    const shield = (i) => { g.beginPath(); g.moveTo(64, 6 + i); g.lineTo(118 - i, 20 + i); g.lineTo(118 - i, 62); g.quadraticCurveTo(118 - i, 104 - i, 64, 124 - i); g.quadraticCurveTo(10 + i, 104 - i, 10 + i, 62); g.lineTo(10 + i, 20 + i); g.closePath(); };
    shield(0); g.fillStyle = '#f2f4f8'; g.fill(); shield(7); g.fillStyle = '#0d1c4a'; g.fill(); shield(15); g.fillStyle = '#35b8e8'; g.fill();
    g.save(); shield(15); g.clip(); g.fillStyle = '#d62839'; g.fillRect(0, 0, 128, 66); g.restore();
    g.fillStyle = '#f2f4f8'; g.beginPath(); for (let k = 0; k < 10; k++) { const r = k % 2 ? 11 : 26, a = -Math.PI / 2 + k * Math.PI / 5; g.lineTo(64 + Math.cos(a) * r, 44 + Math.sin(a) * r); } g.closePath(); g.fill();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
  })();
  add(crestGeo, new THREE.MeshStandardMaterial({ map: crestTex, transparent: true, alphaTest: .4, roughness: .6, side: THREE.DoubleSide }), 'crest');

  const s = HEIGHT / RIG_HEIGHT, head = bones[IDX.Head], state = { s, leg: .972 * s, height: HEIGHT };
  const update = () => { head.scale.setScalar(HEAD); return s; };   // re-applied each frame because the run clip also drives the head
  return { meshes, skeleton, update, state };
}
