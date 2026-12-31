/* Gladiators FC — the right-footed kick.
   The run clip has no kick in it, so the last half second before the ball is struck is posed here: the left foot plants beside the ball,
   the right leg swings back and comes through, the boot meets the ball at k = 0, then the leg follows through and lands.
   Feet are placed in metres and the legs are solved to reach them, so the boot really touches the ball and the standing foot never slides.
   k = seconds from the strike.  Distances are metres from the runner's final spot: x + = the player's left, y = up, z + = forwards (to the camera). */
import * as THREE from 'three';

export const KICK_BALL = { x: -.085, z: .29 };                     // where the ball lies when it is struck
export const KICK_START = -.46;                                    // the run clip starts to give way to the kick

const D = Math.PI / 180, V = (x, y, z) => new THREE.Vector3(x, y, z);
const smooth = (a, b, x) => { const q = Math.min(1, Math.max(0, (x - a) / (b - a))); return q * q * (3 - 2 * q); };
// smooth curve through [time, value, value…] rows that never overshoots a row
function track(rows) {
  const n = rows.length, m = rows[0].length - 1, tan = rows.map((r, i) => Array.from({ length: m }, (_, c) => {
    if (!i || i === n - 1) return 0;
    const a = (r[c + 1] - rows[i - 1][c + 1]) / (r[0] - rows[i - 1][0]), b = (rows[i + 1][c + 1] - r[c + 1]) / (rows[i + 1][0] - r[0]);
    return a * b <= 0 ? 0 : Math.sign(a) * Math.min(Math.abs(a + b) / 2, 3 * Math.min(Math.abs(a), Math.abs(b)));
  }));
  return k => {
    if (k <= rows[0][0]) return rows[0].slice(1); if (k >= rows[n - 1][0]) return rows[n - 1].slice(1);
    let i = 0; while (k > rows[i + 1][0]) i++;
    const h = rows[i + 1][0] - rows[i][0], s = (k - rows[i][0]) / h, s2 = s * s, s3 = s2 * s;
    return tan[i].map((_, c) => rows[i][c + 1] * (2 * s3 - 3 * s2 + 1) + tan[i][c] * h * (s3 - 2 * s2 + s) + rows[i + 1][c + 1] * (3 * s2 - 2 * s3) + tan[i + 1][c] * h * (s3 - s2));
  };
}

const FLAT = 37;                                                   // ankle→toe slope (degrees below level) of a foot standing flat
//                      k      x     y     z
const hipsAt = track([[-.46, 0, .665, -1.18], [-.30, .005, .665, -.68], [-.15, .02, .63, -.20], [-.07, .025, .655, -.105], [0, .03, .684, -.02], [.14, .035, .692, .06], [.28, .035, .694, .10], [.60, .02, .682, .12], [.90, 0, .672, .13]]);
const rightAt = track([[-.46, -.05, .065, -1.10], [-.30, -.08, .17, -1.02], [-.18, -.13, .38, -.80], [-.10, -.135, .33, -.52], [-.04, -.11, .17, -.08], [0, -.085, .125, .077], [.05, -.075, .155, .18], [.10, -.055, .215, .295], [.18, -.015, .34, .46], [.30, .03, .45, .65], [.44, .01, .38, .60], [.66, -.05, .18, .44], [.90, -.075, .063, .32]]);
const leftAt = track([[-.46, .05, .34, -1.35], [-.32, .06, .27, -.72], [-.24, .072, .18, -.27], [-.19, .08, .105, -.03], [-.14, .085, .063, .10], [.90, .085, .063, .10]]);
const rightToe = track([[-.46, 45], [-.30, 80], [-.18, 125], [-.10, 118], [-.04, 78], [0, 50], [.05, 36], [.10, 22], [.18, 2], [.30, -14], [.44, -4], [.66, 20], [.90, FLAT]]);
const leftToe = track([[-.46, 80], [-.30, 50], [-.21, 20], [-.13, FLAT], [.90, FLAT]]);
//                         yaw  lean fwd  side      (degrees)
const pelvis = track([[-.46, 0, 6, 0], [-.18, -24, 2, -3], [0, 2, -3, -7], [.14, 16, -2, -7], [.28, 22, 0, -5], [.90, 0, 3, 0]]);
const chest = track([[-.46, 0, 8, 0], [-.18, 12, 0, -3], [0, 2, 12, -7], [.14, -8, 15, -7], [.28, -14, 14, -4], [.90, 0, 5, 0]]);
const face = track([[-.46, 0, 4], [-.18, -4, 20], [0, -4, 22], [.14, -2, 14], [.30, 0, 2], [.90, 0, 0]]);
//                        upper arm               forearm
const leftArm = track([[-.46, .35, -.85, -.2, .15, -.35, .9], [-.18, .80, -.34, .16, .62, .16, .66], [0, .78, -.54, .10, .62, -.12, .66], [.14, .66, -.66, .22, .34, -.36, .80], [.28, .52, -.76, .34, .05, -.25, .92], [.90, .36, -.92, .02, .16, -.80, .52]]);
const rightArm = track([[-.46, -.35, -.85, .2, -.1, -.3, .9], [-.18, -.46, -.80, .22, -.12, -.36, .88], [0, -.62, -.68, -.24, -.50, -.62, .36], [.14, -.68, -.56, -.46, -.66, -.60, .06], [.28, -.70, -.52, -.48, -.68, -.60, .06], [.90, -.36, -.92, .02, -.16, -.80, .52]]);

export function buildKick(runner) {
  const get = n => runner.getObjectByName('mixamorig' + n);
  const names = ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', 'LeftShoulder', 'LeftArm', 'LeftForeArm', 'RightShoulder', 'RightArm', 'RightForeArm', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'LeftToeBase', 'RightUpLeg', 'RightLeg', 'RightFoot', 'RightToeBase'];
  const b = Object.fromEntries(names.map(n => [n, get(n)])), list = names.map(n => b[n]);
  runner.updateMatrixWorld(true);
  const rest = list.map(o => o.quaternion.clone()), worldRest = new Map(list.map(o => [o, o.getWorldQuaternion(new THREE.Quaternion())]));   // the T-pose the figure is built in
  const clip = list.map(o => o.quaternion.clone()), clipHips = b.Hips.position.clone(); let saved = false;
  const q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), pq = new THREE.Quaternion(), eul = new THREE.Euler(), p1 = V(), p2 = V(), dir = V(), pole = V(), knee = V(), goal = V(), hipsGoal = V(), side = V();

  const at = (o, out) => { o.updateWorldMatrix(true, false); return out.setFromMatrixPosition(o.matrixWorld); };
  const setWorld = (o, w) => { o.parent.updateWorldMatrix(true, false); o.parent.getWorldQuaternion(pq); o.quaternion.copy(pq.invert()).multiply(w); };
  const turn = (o, yaw, fwd, sideways) => setWorld(o, q.setFromEuler(eul.set(fwd * D, yaw * D, sideways * D, 'YXZ')).multiply(worldRest.get(o)));     // turn the T-pose bone to face a given way
  const aim = (o, child, d) => { at(o, p1); at(child, p2); dir.copy(p2).sub(p1).normalize(); q2.setFromUnitVectors(dir, d); o.getWorldQuaternion(q); setWorld(o, q2.multiply(q)); };   // point a bone along d
  const leg = (s, ankle, toe, yaw) => {
    const up = b[s + 'UpLeg'], lo = b[s + 'Leg'], ft = b[s + 'Foot'], hip = at(up, V()), kn = at(lo, V()), an = at(ft, V()), l1 = hip.distanceTo(kn), l2 = kn.distanceTo(an);
    goal.copy(ankle).sub(hip); const far = Math.min(goal.length(), (l1 + l2) * .985); goal.normalize();
    pole.set(Math.sin(yaw * D * .45) + (s === 'Right' ? -.04 : .05), 0, Math.cos(yaw * D * .45)); pole.addScaledVector(goal, -pole.dot(goal)).normalize();    // knees bend forwards
    const a = (l1 * l1 - l2 * l2 + far * far) / (2 * far), h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
    knee.copy(hip).addScaledVector(goal, a).addScaledVector(pole, h); const end = hip.clone().addScaledVector(goal, far);
    aim(up, lo, side.copy(knee).sub(hip).normalize()); aim(lo, ft, side.copy(end).sub(at(lo, V())).normalize());
    aim(ft, b[s + 'ToeBase'], side.set(Math.sin(yaw * D * .4) * Math.cos(toe * D), -Math.sin(toe * D), Math.cos(toe * D)).normalize());
  };

  return {
    before() { if (saved) { list.forEach((o, i) => o.quaternion.copy(clip[i])); b.Hips.position.copy(clipHips); saved = false; } },       // give the bones back to the run clip exactly as it left them
    apply(k, z0) {
      if (k <= KICK_START) return;
      list.forEach((o, i) => clip[i].copy(o.quaternion)); clipHips.copy(b.Hips.position); saved = true;
      const w = smooth(KICK_START, -.20, k), H = hipsAt(k), R = rightAt(k), L = leftAt(k), P = pelvis(k), C = chest(k), F = face(k), A = leftArm(k), B = rightArm(k);
      list.forEach((o, i) => o.quaternion.copy(rest[i]));
      runner.updateMatrixWorld(true);
      b.Hips.position.copy(b.Hips.parent.worldToLocal(hipsGoal.set(H[0], H[1], z0 + H[2])));
      turn(b.Hips, ...P); ['Spine', 'Spine1', 'Spine2'].forEach((n, i) => { const f = (i + 1) / 3; turn(b[n], P[0] + (C[0] - P[0]) * f, P[1] + (C[1] - P[1]) * f, P[2] + (C[2] - P[2]) * f); });
      turn(b.Neck, (C[0] + F[0]) / 2, (C[1] + F[1]) / 2, C[2] * .4); turn(b.Head, F[0], F[1], C[2] * .15);
      aim(b.LeftArm, b.LeftForeArm, side.set(A[0], A[1], A[2]).normalize()); aim(b.LeftForeArm, get('LeftHand'), side.set(A[3], A[4], A[5]).normalize());
      aim(b.RightArm, b.RightForeArm, side.set(B[0], B[1], B[2]).normalize()); aim(b.RightForeArm, get('RightHand'), side.set(B[3], B[4], B[5]).normalize());
      leg('Left', V(L[0], L[1], z0 + L[2]), leftToe(k)[0], P[0] * .3); leg('Right', V(R[0], R[1], z0 + R[2]), rightToe(k)[0], P[0]);
      if (w < 1) { list.forEach((o, i) => { q.copy(o.quaternion); o.quaternion.copy(clip[i]).slerp(q, w); }); b.Hips.position.lerpVectors(clipHips, b.Hips.position, w); }
    },
  };
}
