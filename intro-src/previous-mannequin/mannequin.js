/* Gladiators FC — a child-sized shop-window mannequin, skinned onto the run-cycle skeleton.
   Everything is generated in code: smooth ivory limbs with subtle seams, a football kit, boots and a sculpted
   mannequin head (see mannequin-head.js).  Units: metres, in the rig's bind (T) pose. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { buildMannequinHead } from './mannequin-head.js';

const BONES = ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head',
  'LeftArm', 'LeftForeArm', 'LeftHand', 'LeftHandThumb1', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'LeftToeBase',
  'RightArm', 'RightForeArm', 'RightHand', 'RightHandThumb1', 'RightUpLeg', 'RightLeg', 'RightFoot', 'RightToeBase'];

// ---- kit & skin palette (sRGB) ----
const PAL = {
  skin: 0xd6c9b6, hair: 0x20130d,
  purple: 0x372c7c, shorts: 0x2d2565, indigo: 0x211c52, yellow: 0xffcb1f, white: 0xf4f3fa,        // jersey, shorts, sock stripe, flame panel, trim
  boot: 0x16161d, bootSole: 0x2b2b35,
};
const col = (h) => new THREE.Color(h);
const WHITE_UV = [.5, .992];                       // a pure-white strip at the top of the jersey texture: parts that are not painted sample it and take their vertex colour
const CR = (a, b, c, d, t) => { const t2 = t * t, t3 = t2 * t; return .5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3); };
const ss = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const hash = (a, b, c) => { const n = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return n - Math.floor(n); };
function vnoise(x, y, z) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z), fx = x - ix, fy = y - iy, fz = z - iz;
  const s = (t) => t * t * (3 - 2 * t), l = (a, b, t) => a + (b - a) * t;
  const sx = s(fx), sy = s(fy), sz = s(fz);
  return l(l(l(hash(ix, iy, iz), hash(ix + 1, iy, iz), sx), l(hash(ix, iy + 1, iz), hash(ix + 1, iy + 1, iz), sx), sy),
    l(l(hash(ix, iy, iz + 1), hash(ix + 1, iy, iz + 1), sx), l(hash(ix, iy + 1, iz + 1), hash(ix + 1, iy + 1, iz + 1), sx), sy), sz);
}

const TORSO_RX = [[1.40, .168], [1.44, .168], [1.468, .140], [1.492, .088], [1.506, .058]];                     // half-width of the jersey at each height (matches the rings below)
const rxAt = (y) => { const t = TORSO_RX; if (y <= t[0][0]) return t[0][1]; for (let i = 0; i < t.length - 1; i++) if (y <= t[i + 1][0]) { const f = (y - t[i][0]) / (t[i + 1][0] - t[i][0]); return t[i][1] + (t[i + 1][1] - t[i][1]) * f; } return t[t.length - 1][1]; };
// The real Gladiators FC training jersey (from the club's Play A Sport photos): indigo-purple, white V-neck trim, a yellow
// lower panel with white flames rising into the purple, a small Indian flag on the chest, white lettering and number on the back.
function paintJersey() {
  const W = 1024, H = 640, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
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
  const yTop = 1.506, yTip = 1.400, vHalf = (y) => .047 * (y - yTip) / (yTop - yTip);                // V-neck: physical half-width (m) of the opening at height y
  const edge = (y, sd) => .5 + sd * Math.asin(Math.min(1, vHalf(y) / rxAt(y))) / (2 * Math.PI);        // → texture u of the V edge at that height
  const vPoly = () => { g.beginPath(); g.moveTo(X(.5), Y(yTip)); for (let k = 1; k <= 24; k++) { const y = yTip + (yTop + .03 - yTip) * k / 24; g.lineTo(X(edge(Math.min(y, yTop), 1)), Y(y)); } for (let k = 24; k >= 1; k--) { const y = yTip + (yTop + .03 - yTip) * k / 24; g.lineTo(X(edge(Math.min(y, yTop), -1)), Y(y)); } g.closePath(); };
  g.fillStyle = hex(PAL.white); g.fillRect(0, Y(yTop), W, Y(yTop - .013) - Y(yTop));                    // white rib trim round the whole neckline
  g.strokeStyle = hex(PAL.white); g.lineWidth = 30; g.lineJoin = 'round'; vPoly(); g.stroke();         // white trim along the V (half of it is cut away with the opening)
  const fw = X(.078), fh = Y(1.334) - Y(1.376), fx = X(.5 + .115) - fw / 2, fy = Y(1.376);        // Indian flag patch on the wearer's right chest
  g.fillStyle = '#ff9933'; g.fillRect(fx, fy, fw, fh / 3); g.fillStyle = '#ffffff'; g.fillRect(fx, fy + fh / 3, fw, fh / 3); g.fillStyle = '#138808'; g.fillRect(fx, fy + 2 * fh / 3, fw, fh / 3);
  g.strokeStyle = '#1b2a8a'; g.lineWidth = 1.6; g.beginPath(); g.arc(fx + fw / 2, fy + fh / 2, fh * .13, 0, Math.PI * 2); g.stroke();
  g.fillStyle = hex(PAL.white); g.textAlign = 'center'; g.textBaseline = 'middle';                // back: club name and number (centred on the seam, so drawn at both edges)
  for (const ux of [0, 1]) { g.font = '700 46px "Barlow Condensed", Impact, sans-serif'; g.fillText('GLADIATORS FC', X(ux), Y(1.43)); g.font = '800 250px "Barlow Condensed", Impact, sans-serif'; g.fillText('10', X(ux), Y(1.265)); }
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, 10);                                                // the white strip unpainted parts sample
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function paintJerseyAlpha() {                                                                      // white = jersey, black = the V-neck opening (colour map untouched, so no dark fringe)
  const W = 1024, H = 640, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  const X = (u) => u * W, Y = (y) => (1 - ((y - JY0) / (JY1 - JY0)) * JV) * H;
  g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.fillStyle = '#000';
  const yTop = 1.506, yTip = 1.400, vHalf = (y) => .047 * (y - yTip) / (yTop - yTip), edge = (y, sd) => .5 + sd * Math.asin(Math.min(1, vHalf(y) / rxAt(y))) / (2 * Math.PI);
  g.beginPath(); g.moveTo(X(.5), Y(yTip)); for (let k = 1; k <= 24; k++) { const y = yTip + (yTop + .03 - yTip) * k / 24; g.lineTo(X(edge(Math.min(y, yTop), 1)), Y(y)); } for (let k = 24; k >= 1; k--) { const y = yTip + (yTop + .03 - yTip) * k / 24; g.lineTo(X(edge(Math.min(y, yTop), -1)), Y(y)); } g.closePath(); g.fill();
  g.fillStyle = '#fff'; g.fillRect(0, 0, W, 10);                                                   // keep the strip unpainted parts sample fully opaque
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t;
}
const JY0 = .95, JY1 = 1.53, JV = .984;                                                            // jersey texture spans y .95 … 1.53 (v 0 … .984)

export function buildMannequin(root) {
  root.updateMatrixWorld(true);
  const bones = BONES.map(n => root.getObjectByName('mixamorig' + n));
  const IDX = {}; BONES.forEach((n, i) => { IDX[n] = i; });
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
  function loft({ rings, seg = 24, sub = 3, ex, ez, n = 2, color, uv, phase = 0 }) {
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
        const cc = color ? color(info) : col(PAL.skin); colr[o] = cc.r; colr[o + 1] = cc.g; colr[o + 2] = cc.b;
        const uu = uv ? uv(info) : WHITE_UV; uvs[(j * sv + k) * 2] = uu[0]; uvs[(j * sv + k) * 2 + 1] = uu[1];
        ws.push(r.w);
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
  const mir = (s, [x, y, z]) => [x * s, y, z];
  const SIDE = (s, n) => (s > 0 ? 'Left' : 'Right') + n;
  const R = (p, rx, rz, w) => ({ p, rx, rz, w });
  const skinCol = () => col(PAL.skin);

  const skinParts = [], clothParts = [], bootParts = [];
  const seamCol = () => col(PAL.skin).multiplyScalar(.66);

  // ================================================================ torso (jersey)
  const TORSO = [
      R([0, .950, .020], .160, .118, W('Hips', 1)),
      R([0, .985, .020], .156, .116, W('Hips', 1)),
      R([0, 1.040, .020], .148, .108, W('Hips', .55, 'Spine', .45)),
      R([0, 1.140, .022], .140, .104, W('Spine', 1)),
      R([0, 1.240, .014], .148, .106, W('Spine1', 1)),
      R([0, 1.330, .000], .160, .104, W('Spine2', 1)),
      R([0, 1.400, -.012], .168, .094, W('Spine2', 1)),
      R([0, 1.440, -.030], .168, .084, W('Spine2', 1)),
      R([0, 1.468, -.034], .140, .074, W('Spine2', .8, 'Neck', .2)),
      R([0, 1.492, -.032], .088, .062, W('Spine2', .4, 'Neck', .6)),
      R([0, 1.506, -.029], .058, .054, W('Neck', 1)),
  ];
  clothParts.push(loft({
    ex: [1, 0, 0], ez: [0, 0, 1], seg: 40, sub: 4, n: 2.3, phase: Math.PI * 1.5, color: () => col(0xffffff), uv: (v) => [v.t, Math.max(0, (v.y - JY0) / (JY1 - JY0)) * JV],   // seam at the back centre, front at u = .5
    rings: TORSO,
  }));
  // bare chest just inside the jersey: it shows through the V-neck opening
  skinParts.push(loft({ ex: [1, 0, 0], ez: [0, 0, 1], seg: 24, sub: 3, n: 2.3, color: skinCol, rings: TORSO.filter(r => r.p[1] >= 1.33).map(r => R(r.p, r.rx - .008, r.rz - .008, r.w)) }));

  // ================================================================ neck (skin)
  skinParts.push(loft({
    ex: [1, 0, 0], ez: [0, 0, 1], seg: 20, sub: 3, color: skinCol,
    rings: [
      R([0, 1.470, -.027], .052, .050, W('Spine2', .5, 'Neck', .5)),
      R([0, 1.520, -.027], .047, .046, W('Neck', 1)),
      R([0, 1.570, -.018], .046, .046, W('Neck', .5, 'Head', .5)),
      R([0, 1.620, -.010], .050, .050, W('Head', 1)),
    ],
  }));

  for (const s of [1, -1]) {
    const S = (n) => SIDE(s, n), P = (p) => mir(s, p);
    // ---------------------------------------------------------------- arm (skin) along x
    const AY = 1.438, AZ = -.050;
    skinParts.push(loft({
      ex: [0, 1, 0], ez: [0, 0, 1], seg: 18, sub: 3, color: skinCol,
      rings: [
        R(P([.090, AY, AZ]), .046, .046, W('Spine2', .5, [S('Arm')], .5)),
        R(P([.160, AY, AZ]), .046, .045, W([S('Arm')], 1)),
        R(P([.300, AY, AZ]), .043, .042, W([S('Arm')], 1)),
        R(P([.400, AY, AZ]), .041, .040, W([S('Arm')], .75, [S('ForeArm')], .25)),
        R(P([.430, AY, AZ]), .040, .040, W([S('Arm')], .5, [S('ForeArm')], .5)),
        R(P([.470, AY, AZ]), .039, .040, W([S('ForeArm')], .85, [S('Arm')], .15)),
        R(P([.580, AY, AZ]), .036, .036, W([S('ForeArm')], 1)),
        R(P([.670, AY, AZ]), .029, .031, W([S('ForeArm')], 1)),
        R(P([.712, AY, AZ]), .026, .028, W([S('ForeArm')], .5, [S('Hand')], .5)),
        R(P([.735, AY, AZ]), .030, .026, W([S('Hand')], 1)),
      ],
    }));
    // seams: thin raised joins at the elbow and wrist
    for (const [x, rx, rz, w] of [[.430, .040, .040, W([S('Arm')], .5, [S('ForeArm')], .5)], [.712, .026, .028, W([S('ForeArm')], .5, [S('Hand')], .5)]]) {
      skinParts.push(loft({ ex: [0, 1, 0], ez: [0, 0, 1], seg: 18, sub: 1, color: seamCol, rings: [R(P([x - .003, AY, AZ]), rx, rz, w), R(P([x - .0012, AY, AZ]), rx + .0014, rz + .0014, w), R(P([x + .0012, AY, AZ]), rx + .0014, rz + .0014, w), R(P([x + .003, AY, AZ]), rx, rz, w)] }));
    }
    // sleeve (short, loose) along x
    clothParts.push(loft({
      ex: [0, 1, 0], ez: [0, 0, 1], seg: 24, sub: 3, color: () => col(PAL.purple),
      rings: [
        R(P([.070, AY - .010, AZ]), .052, .058, W('Spine2', .7, [S('Arm')], .3)),
        R(P([.115, AY - .006, AZ]), .060, .062, W('Spine2', .3, [S('Arm')], .7)),
        R(P([.160, AY, AZ]), .066, .064, W([S('Arm')], 1)),
        R(P([.230, AY - .004, AZ]), .064, .062, W([S('Arm')], 1)),
        R(P([.272, AY - .006, AZ]), .066, .064, W([S('Arm')], 1)),
        R(P([.296, AY - .006, AZ]), .067, .065, W([S('Arm')], 1)),
      ],
    }));
    // fist (mitten) + thumb
    skinParts.push(loft({
      ex: [0, 1, 0], ez: [0, 0, 1], seg: 16, sub: 3, color: skinCol,
      rings: [
        R(P([.706, AY - .002, AZ]), .027, .026, W([S('ForeArm')], .4, [S('Hand')], .6)),
        R(P([.736, AY - .002, AZ - .002]), .034, .033, W([S('Hand')], 1)),
        R(P([.776, AY - .005, AZ - .004]), .038, .036, W([S('Hand')], 1)),
        R(P([.816, AY - .009, AZ - .004]), .036, .034, W([S('Hand')], 1)),
        R(P([.850, AY - .013, AZ - .004]), .027, .026, W([S('Hand')], 1)),
        R(P([.872, AY - .016, AZ - .004]), .014, .014, W([S('Hand')], 1)),
        R(P([.880, AY - .017, AZ - .004]), .002, .002, W([S('Hand')], 1)),
      ],
    }));
    skinParts.push(loft({
      ex: [0, 1, 0], ez: [0, 0, 1], seg: 12, sub: 2, color: skinCol,
      rings: [
        R(P([.736, AY - .020, AZ + .026]), .016, .016, W([S('Hand')], 1)),
        R(P([.766, AY - .033, AZ + .036]), .014, .014, W([S('HandThumb1')], 1)),
        R(P([.800, AY - .048, AZ + .044]), .012, .012, W([S('HandThumb1')], 1)),
        R(P([.818, AY - .056, AZ + .048]), .002, .002, W([S('HandThumb1')], 1)),
      ],
    }));

    // ---------------------------------------------------------------- leg (skin) along y
    const LX = .082;
    const legW = (y) => {                                    // weights vs height: thigh | knee blend | shin | ankle blend | foot
      if (y > .62) return W([S('UpLeg')], 1);
      if (y > .529) return mixW(W([S('UpLeg')], 1), W([S('UpLeg')], .5, [S('Leg')], .5), (.62 - y) / .091);
      if (y > .45) return mixW(W([S('UpLeg')], .5, [S('Leg')], .5), W([S('Leg')], 1), (.529 - y) / .079);
      if (y > .13) return W([S('Leg')], 1);
      if (y > .084) return mixW(W([S('Leg')], 1), W([S('Leg')], .5, [S('Foot')], .5), (.13 - y) / .046);
      return mixW(W([S('Leg')], .5, [S('Foot')], .5), W([S('Foot')], 1), Math.min(1, (.084 - y) / .04));
    };
    const legRing = (y, r, dz = 0) => R([s * LX, y, .008 + (y - .529) * (-.07) / 1 + dz], r, r * .97, legW(y));
    // z drift: thigh .005 → knee .008 → ankle -.022
    const legZ = (y) => y > .529 ? .005 + (y - .972) / (.529 - .972) * .003 : .008 + (y - .529) / (.084 - .529) * (-.03);
    const LR = (y, r, grow = 0) => R([s * LX, y, legZ(y)], r + grow, (r + grow) * .97, legW(y));
    skinParts.push(loft({
      ex: [1, 0, 0], ez: [0, 0, 1], seg: 20, sub: 3, color: skinCol,
      rings: [LR(.97, .086), LR(.86, .083), LR(.72, .075), LR(.62, .066), LR(.529, .057), LR(.45, .056), LR(.36, .053), LR(.25, .043), LR(.15, .035), LR(.085, .032), LR(.05, .032)],
    }));
    skinParts.push(loft({ ex: [1, 0, 0], ez: [0, 0, 1], seg: 20, sub: 1, color: seamCol, rings: [LR(.5265, .057), LR(.5282, .057, .0014), LR(.5300, .057, .0014), LR(.5317, .057)] }));   // knee seam
    // knee-high sock
    const sockC = (v) => (Math.floor((v.y - .05) / .0255) & 1) ? col(PAL.indigo) : col(PAL.white);
    clothParts.push(loft({
      ex: [1, 0, 0], ez: [0, 0, 1], seg: 24, sub: 12, color: sockC,
      rings: [LR(.505, .060, .004), LR(.48, .058, .003), LR(.45, .058, .003), LR(.36, .055, .003), LR(.25, .045, .003), LR(.15, .038, .003), LR(.085, .036, .003), LR(.05, .036, .003)],
    }));
    // shorts leg
    const shortsC = () => col(PAL.shorts);
    clothParts.push(loft({
      ex: [1, 0, 0], ez: [0, 0, 1], seg: 24, sub: 3, n: 2, color: shortsC,
      rings: [R([s * LX, .99, .008], .100, .104, W([S('UpLeg')], 1)), R([s * LX, .90, .007], .103, .106, W([S('UpLeg')], 1)), R([s * LX, .78, .006], .106, .108, W([S('UpLeg')], 1)), R([s * LX, .70, .006], .110, .112, W([S('UpLeg')], 1)), R([s * LX, .684, .006], .112, .114, W([S('UpLeg')], 1))],
    }));

    // ---------------------------------------------------------------- boot (along z)
    const bootC = (v) => (v.s < -.45 || v.y < .012) ? col(PAL.bootSole) : col(PAL.boot);
    const BR = (z, cy, rx, ry, w) => R([s * LX, cy, z], rx, ry, w);
    bootParts.push(loft({
      ex: [1, 0, 0], ez: [0, 1, 0], seg: 22, sub: 3, n: 2.3, color: bootC,
      rings: [
        BR(-.092, .046, .003, .020, W([S('Foot')], 1)),
        BR(-.080, .050, .034, .050, W([S('Foot')], 1)),
        BR(-.055, .054, .042, .054, W([S('Foot')], 1)),
        BR(-.020, .058, .045, .056, W([S('Foot')], 1)),
        BR(.025, .046, .046, .046, W([S('Foot')], 1)),
        BR(.065, .036, .049, .036, W([S('Foot')], .6, [S('ToeBase')], .4)),
        BR(.105, .030, .047, .031, W([S('ToeBase')], 1)),
        BR(.150, .026, .042, .027, W([S('ToeBase')], 1)),
        BR(.190, .020, .032, .020, W([S('ToeBase')], 1)),
        BR(.208, .016, .014, .011, W([S('ToeBase')], 1)),
        BR(.214, .016, .002, .002, W([S('ToeBase')], 1)),
      ],
    }));
  }

  // ================================================================ shorts (pelvis) — joins the two shorts legs
  clothParts.push(loft({
    ex: [1, 0, 0], ez: [0, 0, 1], seg: 32, sub: 3, n: 2.2,
    color: () => col(PAL.shorts),
    rings: [
      R([0, 1.050, .020], .127, .091, W('Hips', 1)),
      R([0, 1.020, .020], .134, .097, W('Hips', 1)),
      R([0, .960, .016], .143, .104, W('Hips', 1)),
      R([0, .900, .012], .146, .108, W('Hips', 1)),
      R([0, .850, .010], .120, .098, W('Hips', 1)),
      R([0, .815, .008], .060, .060, W('Hips', 1)),
      R([0, .800, .008], .004, .004, W('Hips', 1)),
    ],
  }));

  // ================================================================ merge into a few draw calls
  const skinGeo = mergeGeometries(skinParts), clothGeo = mergeGeometries(clothParts), bootGeo = mergeGeometries(bootParts);

  const skinMat = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .56, clearcoat: .16, clearcoatRoughness: .5, sheen: .2, sheenColor: col(0xfff0dc), sheenRoughness: .6 });
  const clothMat = new THREE.MeshPhysicalMaterial({ map: paintJersey(), alphaMap: paintJerseyAlpha(), alphaTest: .5, vertexColors: true, roughness: .88, sheen: .28, sheenColor: col(0xb3a6e6), sheenRoughness: .7, side: THREE.DoubleSide });
  const bootMat = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .42, clearcoat: .5, clearcoatRoughness: .3 });

  // ---- chest crest: a small curved patch hugging the jersey (wearer's left chest)
  const crestGeo = (() => {
    const N = 10, cx0 = .075, cy0 = 1.335, w = .052, h = .058, pos = [], uvs = [], ind = [], ws = [];
    const surf = (x, y) => { const rx = .160, rz = .104, n = 2.3; const q = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(x) / rx, n)), 1 / n); return rz * q - .002 * 0 + .0025; };
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
      const x = cx0 + (i / N - .5) * w, y = cy0 + (j / N - .5) * h; pos.push(x, y, surf(x, y)); uvs.push(i / N, j / N); ws.push({ Spine2: 1 });
    }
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
  const crestMat = new THREE.MeshStandardMaterial({ map: crestTex, transparent: true, alphaTest: .4, roughness: .6, side: THREE.DoubleSide });

  const meshes = [];
  const add = (geo, mat) => { const m = new THREE.SkinnedMesh(geo, mat); m.frustumCulled = false; m.name = 'kid'; root.add(m); m.bind(skeleton, m.matrixWorld); meshes.push(m); return m; };
  add(skinGeo, skinMat); add(clothGeo, clothMat); add(bootGeo, bootMat); add(crestGeo, crestMat);
  const th0 = performance.now(), HEAD = buildMannequinHead(bones[IDX.Head], col(PAL.skin));
  if (window.__introPerf) window.__introPerf.head = Math.round(performance.now() - th0);
  for (const m of HEAD.meshes) meshes.push(m);

  // ---- child proportions: the rig is an adult's, so each frame (after the clip is evaluated) solve stature, limb lengths, head and boot size for the chosen age (0 ≈ 4 years … 1 ≈ 16)
  const GROW = { H: [1.00, 1.58], leg: [.78, .93], arm: [.80, .93], headAbs: [.178, .226], foot: [.165, .262] };
  const armature = root.getObjectByName('Armature'), B = (n) => bones[IDX[n]], L = (r, a) => r[0] + (r[1] - r[0]) * a;
  const state = { s: 1, leg: .6, height: 1 };
  function update(a) {
    const H = L(GROW.H, a), kl = L(GROW.leg, a), ka = L(GROW.arm, a), top = L(HEAD.crown, a), chin = L(HEAD.chin, a), headRig = top - chin;
    let kh = 1, s = 1;
    for (let i = 0; i < 4; i++) { const rigH = 1.596 + (top - 1.596) * kh - .972 * (1 - kl); s = H / rigH; kh = L(GROW.headAbs, a) / (headRig * s); }
    const fNet = L(GROW.foot, a) / (.306 * s);                                     // boot length is .306 rig-metres
    for (const sd of ['Left', 'Right']) { B(sd + 'UpLeg').scale.setScalar(kl); B(sd + 'Foot').scale.setScalar(fNet / kl); B(sd + 'Arm').scale.setScalar(ka); }
    B('Head').scale.setScalar(kh);
    if (armature) armature.position.y = -.972 * (1 - kl) + .084 * (fNet - kl);     // keep the soles on the ground
    HEAD.update(a); state.s = s; state.leg = .972 * kl * s; state.height = H;
    return s;
  }
  return { meshes, skeleton, update, state };
}
