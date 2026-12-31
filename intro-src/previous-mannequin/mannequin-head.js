/* Gladiators FC — a shop-window mannequin head: smooth ivory finish, sculpted brow / closed lids / nose / lips / chin,
   small ears and lacquered molded hair.  No eyes, no painted face.  Units: rig metres in the bind pose. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const ss = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const sym = (cx, cy, sx, sy, A) => [[cx, cy, sx, sy, A], [-cx, cy, sx, sy, A]];

// unit sphere with shared seam/pole vertices (cheaper than SphereGeometry + mergeVertices); +z is the front
function sphereGrid(ws, hs) {
  const rings = hs - 1, n = 2 + rings * ws, pos = new Float32Array(n * 3), idx = [];
  pos[1] = 1; pos[(n - 1) * 3 + 1] = -1;
  for (let r = 1; r <= rings; r++) { const th = Math.PI * r / hs, st = Math.sin(th), ct = Math.cos(th);
    for (let k = 0; k < ws; k++) { const ph = 2 * Math.PI * k / ws, o = (1 + (r - 1) * ws + k) * 3; pos[o] = st * Math.sin(ph); pos[o + 1] = ct; pos[o + 2] = st * Math.cos(ph); } }
  const ring = (r, k) => 1 + (r - 1) * ws + (k % ws);
  for (let k = 0; k < ws; k++) idx.push(0, ring(1, k), ring(1, k + 1));
  for (let r = 1; r < rings; r++) for (let k = 0; k < ws; k++) { const a = ring(r, k), b = ring(r, k + 1), c = ring(r + 1, k), d = ring(r + 1, k + 1); idx.push(a, c, b, b, c, d); }
  for (let k = 0; k < ws; k++) idx.push(n - 1, ring(rings, k + 1), ring(rings, k));
  return { pos, index: new THREE.BufferAttribute(new Uint32Array(idx), 1), count: n };
}

const P = {
  RX: .076, RY: .098, RZ: .090, jaw: .10, chinBack: .05,
  bumps: [                                                                // [cx, cy, sx, sy, amplitude m] in direction space
    [0, -.04, .05, .18, .0035], [0, -.27, .07, .075, .0078], ...sym(.12, -.29, .05, .05, .0030), ...sym(.075, -.335, .03, .028, -.0022), [0, -.36, .06, .02, -.0008],   // nose
    ...sym(.40, .20, .20, .045, .0022), [0, .15, .10, .05, .0012],                                                                                                   // brow ridge
    ...sym(.44, -.02, .15, .085, .0024), ...sym(.44, .085, .17, .022, -.0014), ...sym(.44, -.115, .15, .018, -.0009), ...sym(.19, -.02, .04, .06, -.0014),           // closed lids
    [0, -.50, .16, .045, .0030], [0, -.585, .16, .055, .0036], [0, -.545, .18, .011, -.0030],                                                                        // lips + mouth line
    [0, -.80, .18, .11, .0040], ...sym(.50, -.32, .24, .22, .0045), ...sym(.56, -.10, .15, .10, .0020), [0, .45, .36, .30, .0025],                                   // chin, cheeks, cheekbones, forehead
  ],
};

const BUMPS = P.bumps.map(([cx, cy, sx, sy, A]) => [cx, cy, 1 / (2 * sx * sx), 1 / (2 * sy * sy), 1.5 * A]);

export function buildMannequinHead(headBone, tone) {
  headBone.updateWorldMatrix(true, false);
  const toBone = headBone.matrixWorld.clone().invert();                   // rig metres (bind pose) → head-bone local space
  const HC = new THREE.Vector3(0, 1.652, -.004), tmpN = new THREE.Vector3();
  let lastDisp = 0, lastLip = 0, lastLid = 0;
  function sculpt(d, out) {
    let x = d.x * P.RX, y = d.y * P.RY, z = d.z * P.RZ;
    const jaw = ss(.05, -.95, d.y); x *= 1 - P.jaw * jaw * jaw - .03 * jaw; z *= 1 - P.chinBack * jaw * jaw; y *= 1 - .03 * jaw;
    tmpN.set(d.x / P.RX, d.y / P.RY, d.z / P.RZ).normalize();
    const front = ss(.05, .5, d.z); let disp = 0;
    if (front > 0) for (const b of BUMPS) { const dx = d.x - b[0], dy = d.y - b[1], e = dx * dx * b[2] + dy * dy * b[3]; if (e < 9) disp += b[4] * Math.exp(-e); }   // 1.5 × amplitude; skip bumps too far away to matter
    disp *= front; lastDisp = disp; lastLip = front * Math.exp(-(d.x * d.x / (2 * .17 * .17) + (d.y + .545) ** 2 / (2 * .06 * .06)));
    lastLid = front <= 0 ? 0 : front * Math.max(Math.exp(-((d.x - .44) ** 2 / (2 * .15 * .15) + (d.y + .02) ** 2 / (2 * .07 * .07))), Math.exp(-((d.x + .44) ** 2 / (2 * .15 * .15) + (d.y + .02) ** 2 / (2 * .07 * .07))));
    return out.set(x + tmpN.x * disp, y + tmpN.y * disp, z + tmpN.z * disp);
  }
  const bake = (arr) => { const o = new Float32Array(arr.length), e = toBone.elements; for (let i = 0; i < arr.length; i += 3) { const x = arr[i], y = arr[i + 1], z = arr[i + 2]; o[i] = e[0] * x + e[4] * y + e[8] * z + e[12]; o[i + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; o[i + 2] = e[2] * x + e[6] * y + e[10] * z + e[14]; } return o; };
  const build = (pos, col, index) => {                                       // positions in rig metres → baked, smooth-shaded geometry in bone space
    const g0 = new THREE.BufferGeometry(); g0.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g0.setIndex(index); g0.computeVertexNormals();
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(bake(pos), 3)); g.setAttribute('normal', g0.attributes.normal); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(index); return g;
  };

  // ---- face / skull: creases and lips get a touch darker (baked ambient occlusion), so the sculpting reads without any paint
  const base = sphereGrid(168, 126), n = base.count;
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), d = new THREE.Vector3(), v = new THREE.Vector3(); let minY = 9;
  for (let i = 0; i < n; i++) {
    d.set(base.pos[i * 3], base.pos[i * 3 + 1], base.pos[i * 3 + 2]); sculpt(d, v);
    pos[i * 3] = v.x + HC.x; pos[i * 3 + 1] = v.y + HC.y; pos[i * 3 + 2] = v.z + HC.z; minY = Math.min(minY, pos[i * 3 + 1]);
    const ao = (1 - Math.min(.40, Math.max(0, -lastDisp * 150))) * (1 - .07 * lastLid), lip = 1 - .10 * lastLip;
    col[i * 3] = tone.r * ao * lip; col[i * 3 + 1] = tone.g * ao * lip * (1 - .05 * lastLip); col[i * 3 + 2] = tone.b * ao * lip * (1 - .07 * lastLip);
  }
  const faceGeo = build(pos, col, base.index);

  // ---- ears: small and smooth
  const earParts = [];
  for (const sd of [1, -1]) {
    const e = new THREE.SphereGeometry(1, 26, 18); e.deleteAttribute('uv');
    e.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(sd * P.RX * .97, HC.y - .004, HC.z - .004), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, sd * .30, sd * -.10)), new THREE.Vector3(.0075, .024, .017)));
    const c = new Float32Array(e.attributes.position.count * 3); for (let i = 0; i < c.length; i += 3) { c[i] = tone.r * .96; c[i + 1] = tone.g * .95; c[i + 2] = tone.b * .93; }
    const pe = e.attributes.position.array, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(bake(pe), 3)); g.setAttribute('normal', e.attributes.normal); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setIndex(e.index); earParts.push(g);
  }
  const skinGeo = mergeGeometries([faceGeo, ...earParts]);

  // ---- molded hair: a smooth lacquered cap with a soft fringe, swept side-part and fine molded strand ridges
  const hlTab = [[0, .38], [.5, .32], [.9, .12], [1.3, -.16], [1.9, -.38], [2.5, -.55], [Math.PI, -.62]];
  const hairlineY = (phi) => { const a = Math.abs(phi); for (let i = 0; i < hlTab.length - 1; i++) { const [a0, y0] = hlTab[i], [a1, y1] = hlTab[i + 1]; if (a <= a1) return y0 + (y1 - y0) * ss(a0, a1, a); } return hlTab[hlTab.length - 1][1]; };
  const hb = sphereGrid(124, 92), hn = hb.count, hp = new Float32Array(hn * 3), hc = new Float32Array(hn * 3), nn = new THREE.Vector3(), c0 = new THREE.Color(0x2b2119); let top = -9;
  for (let i = 0; i < hn; i++) {
    d.set(hb.pos[i * 3], hb.pos[i * 3 + 1], hb.pos[i * 3 + 2]); sculpt(d, v); nn.set(d.x / P.RX, d.y / P.RY, d.z / P.RZ).normalize();
    const phi = Math.atan2(d.x, d.z), th = Math.acos(Math.max(-1, Math.min(1, d.y)));
    const part = Math.sin((phi - .35) * 1.6) * .035 * ss(.9, 0, Math.abs(phi - .2)), line = hairlineY(phi) + part, m = ss(line - .02, line + .14, d.y);
    const ridge = (Math.sin(phi * 26 + Math.sin(th * 4) * 2.2) * .5 + .5), flow = .0011 * ridge + .004 * ss(.9, 0, Math.abs(phi)) * ss(.05, .35, d.z);
    const t = -.004 + (.014 + flow + .004 * ss(.55, .95, d.y)) * m;
    hp[i * 3] = HC.x + v.x + nn.x * t; hp[i * 3 + 1] = HC.y + v.y + nn.y * t; hp[i * 3 + 2] = HC.z + v.z + nn.z * t; top = Math.max(top, hp[i * 3 + 1]);
    const sh = .8 + .45 * ridge; hc[i * 3] = c0.r * sh; hc[i * 3 + 1] = c0.g * sh; hc[i * 3 + 2] = c0.b * sh;
  }
  const hairGeo = build(hp, hc, hb.index);

  const finish = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .56, clearcoat: .16, clearcoatRoughness: .5, sheen: .2, sheenColor: new THREE.Color(0xfff0dc), sheenRoughness: .6 });
  const lacquer = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .36, clearcoat: .6, clearcoatRoughness: .25 });
  const meshes = [];
  for (const [g, m] of [[skinGeo, finish], [hairGeo, lacquer]]) { const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.name = 'mannequin'; headBone.add(mesh); meshes.push(mesh); }
  return { meshes, crown: [top + .002, top + .002], chin: [minY, minY], update() {} };
}
