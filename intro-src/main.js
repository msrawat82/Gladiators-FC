/* Gladiators FC — cinematic landing intro (three.js)
   Low camera, floodlit night pitch. A child runs at the lens, dribbling a football,
   strikes it straight at the viewer; the ball rushes up and fills the screen.
   Built with `npm run build` equivalent (see intro-src/README.md). */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { buildKick, KICK_BALL } from './kick.js';
import { buildPlayer } from './player.js';
import { Post } from './post.js';

const root = document.documentElement;
const overlay = document.getElementById('intro');
if (overlay) boot();

function boot() {
  const stage = overlay.querySelector('.intro-stage');
  const skipBtn = overlay.querySelector('.intro-skip');
  const TAU = Math.PI * 2;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const sm = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

  // ---- safeguards: skip the intro rather than show a broken or choppy one ----
  const FORCE = /[?&]intro=force(-all)?\b/.test(location.search);       // ?intro=force skips the GPU-name check only (testing)
  const FORCE_ALL = /[?&]intro=force-all\b/.test(location.search);       // ?intro=force-all turns every guard off
  function gpuProblem() {
    try {
      const c = document.createElement('canvas'), gl = c.getContext('webgl2');
      if (!gl) return 'WebGL2 not available';
      const e = gl.getExtension('WEBGL_debug_renderer_info'), name = e ? String(gl.getParameter(e.UNMASKED_RENDERER_WEBGL)) : '';
      const lose = gl.getExtension('WEBGL_lose_context'); if (lose) lose.loseContext();
      if (/swiftshader|llvmpipe|softpipe|software|basic render|android emulator/i.test(name)) return 'software or emulated GPU (' + name + ')';
    } catch (err) { return 'WebGL check failed'; }
    return '';
  }
  function looksBlank() {                                       // sample the real framebuffer right after drawing
    const gl = renderer.getContext(), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, px = new Uint8Array(4); let peak = 0;
    renderer.setRenderTarget(null);
    [[.5, .5], [.25, .3], [.75, .3], [.5, .2], [.5, .65], [.2, .6], [.8, .6]].forEach(([fx, fy]) => {
      gl.readPixels(Math.floor(w * fx), Math.floor(h * fy), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); peak = Math.max(peak, px[0], px[1], px[2]);
    });
    return peak < 6;
  }
  function bail(why) {                                          // fade out and show the site
    console.warn('[intro] skipped:', why); window.__introSkipReason = why;
    root.classList.add('intro-unsupported'); playing = false; cancelAnimationFrame(raf);
    if (!root.classList.contains('intro-on')) return;
    overlay.style.transition = 'opacity .35s ease'; overlay.style.opacity = '0';
    setTimeout(() => { finish(); overlay.style.transition = ''; }, 380);
  }
  let frames = 0, wall0 = 0, blankChecked = false, speedChecked = false, perfN = 0, perfSum = 0;

  // ---- timeline (seconds) ----
  const T_KICK = 3.15, T_FLIGHT = 1.4, T_END = T_KICK + T_FLIGHT, T_FADE0 = T_END + .06, FADE = .85;
  const Z0 = -15, Z1 = -3.1;         // runner start / kick position (metres from camera)
  const BALL_R = .11;

  let player, post, onLost, qual = 1, poseN = 0, kidKey, kidFill, kidBounce, renderer, scene, camera, composer, bloom, fx, runner, mixer, action, ball, ballKey, ballShadow, runShadow, head, kick;
  let dust, crowd, ready = false, playing = false, t = 0, last = 0, raf = 0, W = 0, H = 0;
  const beams = [], perf = window.__introPerf = {}, mark = (k, t0) => { perf[k] = Math.round(performance.now() - t0); };

  // ================= scene building =================
  function makeGlowTexture({ streak = true, star = true } = {}) {
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
    let r = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.12, 'rgba(235,245,255,.85)'); r.addColorStop(.35, 'rgba(150,190,255,.25)'); r.addColorStop(1, 'rgba(60,110,255,0)');
    g.fillStyle = r; g.fillRect(0, 0, 256, 256);
    if (streak) { r = g.createLinearGradient(0, 0, 256, 0); r.addColorStop(0, 'rgba(160,200,255,0)'); r.addColorStop(.5, 'rgba(255,255,255,.9)'); r.addColorStop(1, 'rgba(160,200,255,0)'); g.fillStyle = r; g.fillRect(0, 124, 256, 8); }
    if (star) { g.globalAlpha = .28; r = g.createLinearGradient(128, 0, 128, 256); r.addColorStop(0, 'rgba(255,255,255,0)'); r.addColorStop(.5, 'rgba(255,255,255,.8)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(126, 0, 4, 256); }
    const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; return tx;
  }
  function makeShadowTexture() {
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
    const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(0,0,0,.85)'); r.addColorStop(.5, 'rgba(0,0,0,.4)'); r.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = r; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c);
  }
  function makeGrassTexture() {
    const S = 512, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d');
    g.fillStyle = '#1b6a2b'; g.fillRect(0, 0, S, S / 2); g.fillStyle = '#25803a'; g.fillRect(0, S / 2, S, S / 2); // mow stripes along z
    const img = g.getImageData(0, 0, S, S), d = img.data;
    for (let i = 0; i < d.length; i += 4) { const n = (Math.random() - .5) * 9; d[i] += n * .5; d[i + 1] += n; d[i + 2] += n * .5; }
    g.putImageData(img, 0, 0);
    for (let i = 0; i < 1400; i++) { g.strokeStyle = `rgba(${30 + Math.random() * 30},${100 + Math.random() * 60},${30 + Math.random() * 25},.14)`; g.lineWidth = 1; const x = Math.random() * S, y = Math.random() * S; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (Math.random() - .5) * 4, y - 4 - Math.random() * 7); g.stroke(); }
    const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.anisotropy = 8; return tx;
  }

  function buildSky() {
    const m = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec3 vD; void main(){
        float y = vD.y;
        vec3 hor = vec3(.09,.18,.42), mid = vec3(.02,.05,.15), top = vec3(.004,.01,.035);
        vec3 c = mix(hor, mid, smoothstep(-.02,.22,y)); c = mix(c, top, smoothstep(.2,.8,y));
        c *= 1. - .85*smoothstep(0.,-.15,y);          // below horizon fades (ground covers it)
        gl_FragColor = vec4(c,1.); }`
    });
    scene.add(new THREE.Mesh(new THREE.SphereGeometry(300, 32, 16), m));
  }

  function buildPitch() {
    const tx = makeGrassTexture(); tx.repeat.set(12, 24);
    const pitch = new THREE.Mesh(new THREE.PlaneGeometry(96, 192), new THREE.MeshStandardMaterial({ map: tx, roughness: .82, metalness: 0 }));
    pitch.rotation.x = -Math.PI / 2; pitch.position.set(0, 0, -90); scene.add(pitch);
    const lineMat = new THREE.MeshBasicMaterial({ color: 0xdbe6ff, transparent: true, opacity: .5 });
    const mk = (w, d, x, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), lineMat); m.rotation.x = -Math.PI / 2; m.position.set(x, .004, z); scene.add(m); };
    mk(.2, 160, -20, -78); mk(.2, 160, 20, -78); mk(40, .2, 0, -26);
    const ring = new THREE.Mesh(new THREE.RingGeometry(8.98, 9.22, 128), lineMat); ring.rotation.x = -Math.PI / 2; ring.position.set(0, .004, -26); scene.add(ring);
    const spot = new THREE.Mesh(new THREE.CircleGeometry(.22, 24), lineMat); spot.rotation.x = -Math.PI / 2; spot.position.set(0, .004, -26); scene.add(spot);
  }

  function buildLights() {
    scene.add(new THREE.HemisphereLight(0x6f98e6, 0x3fa04f, .7));
    const back = new THREE.DirectionalLight(0xbfd8ff, .7); back.position.set(0, 9, -40); scene.add(back); scene.add(back.target); back.target.position.set(0, 1, -6);
    const mkSpot = (col, x, i) => { const s = new THREE.SpotLight(col, i, 50, .3, .9, 1.6); s.position.set(x, 1.5, -21); s.target.position.set(0, 1.0, -6); scene.add(s, s.target); return s; };
    mkSpot(0xff2e48, -4.2, 130); mkSpot(0x3a9bff, 4.2, 130);
    const fill = new THREE.PointLight(0x2a4a99, 5, 14, 1.6); fill.position.set(0, 1.4, 1.2); scene.add(fill);
  }

  function buildAtmosphere() {
    // floodlights with anamorphic flare
    const glow = makeGlowTexture();
    const spots = [[-34, 17, -78, 18], [-20, 21, -80, 20], [-6, 23, -82, 22], [8, 23, -82, 22], [22, 21, -80, 20], [36, 17, -78, 18]];
    spots.forEach(([x, y, z, s]) => {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: new THREE.Color(1.7, 2.0, 2.7), blending: THREE.AdditiveBlending, depthWrite: false, fog: false, transparent: true }));
      sp.position.set(x, y, z); sp.scale.set(s * 1.5, s * .7, 1); scene.add(sp);
    });
    // soft horizon haze glow behind the action (backlights the runner)
    const hz = document.createElement('canvas'); hz.width = 512; hz.height = 128; const hg = hz.getContext('2d');
    const hr = hg.createRadialGradient(256, 64, 0, 256, 64, 256); hr.addColorStop(0, 'rgba(190,215,255,1)'); hr.addColorStop(.25, 'rgba(110,160,255,.5)'); hr.addColorStop(.6, 'rgba(60,100,230,.14)'); hr.addColorStop(1, 'rgba(30,60,180,0)');
    hg.save(); hg.scale(1, .25); hg.translate(0, 192); hg.fillStyle = hr; hg.fillRect(0, -192, 512, 512); hg.restore();
    const hzT = new THREE.CanvasTexture(hz); hzT.colorSpace = THREE.SRGBColorSpace;
    const hzS = new THREE.Sprite(new THREE.SpriteMaterial({ map: hzT, color: new THREE.Color(.9, 1, 1.3), blending: THREE.AdditiveBlending, depthWrite: false, fog: false, transparent: true }));
    hzS.position.set(0, 7, -110); hzS.scale.set(220, 60, 1); scene.add(hzS);
    // volumetric shafts
    const beamMat = i => new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
      uniforms: { uT: { value: 0 }, uK: { value: i } },
      vertexShader: 'varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main(){ vUv=uv; vN=normalize(normalMatrix*normal); vec4 mv=modelViewMatrix*vec4(position,1.); vV=normalize(-mv.xyz); gl_Position=projectionMatrix*mv; }',
      fragmentShader: `uniform float uT,uK; varying vec2 vUv; varying vec3 vN; varying vec3 vV;
        void main(){ float f = pow(abs(dot(normalize(vN),normalize(vV))),1.4);
          float a = pow(vUv.y,1.3) * f * (.16 + .03*sin(uT*.8+uK*2.)); gl_FragColor = vec4(vec3(.55,.72,1.)*a, a); }`
    });
    [[-18, 20, -72, -4, 0, -13, 4.2], [6, 22, -72, 0, 0, -9, 4.8], [20, 20, -72, 6, 0, -15, 4.2]].forEach((b, i) => {
      const from = new THREE.Vector3(b[0], b[1], b[2]), to = new THREE.Vector3(b[3], b[4], b[5]);
      const len = from.distanceTo(to), geo = new THREE.CylinderGeometry(.5, b[6], len, 40, 1, true);
      const m = new THREE.Mesh(geo, beamMat(i)); m.position.copy(from).add(to).multiplyScalar(.5);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), from.clone().sub(to).normalize()); scene.add(m); beams.push(m);
    });
    // dust motes in the light
    const N = 900, pos = new Float32Array(N * 3), seed = new Float32Array(N);
    for (let i = 0; i < N; i++) { pos[i * 3] = (Math.random() - .5) * 16; pos[i * 3 + 1] = Math.random() * 5; pos[i * 3 + 2] = -26 + Math.random() * 27; seed[i] = Math.random(); }
    const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); dg.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
    dust = new THREE.Points(dg, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, uniforms: { uT: { value: 0 }, uPx: { value: 1 } },
      vertexShader: `uniform float uT,uPx; attribute float aSeed; varying float vA;
        void main(){ vec3 p = position; p.x += sin(uT*.35+aSeed*40.)*.35; p.y += sin(uT*.25+aSeed*70.)*.25 + uT*.03; p.z += uT*.12;
          vec4 mv = modelViewMatrix*vec4(p,1.); gl_Position = projectionMatrix*mv;
          gl_PointSize = (1.2 + aSeed*2.6) * uPx * clamp(9./(-mv.z),.35,3.5);
          vA = (.25 + .75*fract(aSeed*13.7)) * (.6+.4*sin(uT*2.+aSeed*50.)) * smoothstep(-28.,-4.,mv.z) ; }`,
      fragmentShader: 'varying float vA; void main(){ float d = length(gl_PointCoord-.5)*2.; float a = smoothstep(1.,0.,d); gl_FragColor = vec4(vec3(.7,.82,1.)*a*vA*1.4, a*vA); }'
    }));
    dust.frustumCulled = false; scene.add(dust);
    // crowd sparkles far end
    const M = 700, cp = new Float32Array(M * 3), cs = new Float32Array(M);
    for (let i = 0; i < M; i++) { cp[i * 3] = (Math.random() - .5) * 120; cp[i * 3 + 1] = 1.5 + Math.random() * 13; cp[i * 3 + 2] = -96 - Math.random() * 6; cs[i] = Math.random(); }
    const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.BufferAttribute(cp, 3)); cg.setAttribute('aSeed', new THREE.BufferAttribute(cs, 1));
    crowd = new THREE.Points(cg, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, uniforms: { uT: { value: 0 }, uPx: { value: 1 } },
      vertexShader: `uniform float uT,uPx; attribute float aSeed; varying float vA; varying float vS;
        void main(){ vec4 mv = modelViewMatrix*vec4(position,1.); gl_Position = projectionMatrix*mv; gl_PointSize = (2.+aSeed*4.)*uPx; vS = aSeed;
          vA = step(.55, fract(sin(aSeed*91.7+floor(uT*(.6+aSeed)))*437.5)) * .9 + .1; }`,
      fragmentShader: 'varying float vA; varying float vS; void main(){ float d=length(gl_PointCoord-.5)*2.; float a=smoothstep(1.,0.,d); vec3 c = mix(vec3(1.,.82,.55), vec3(.6,.8,1.), step(.5,vS)); gl_FragColor = vec4(c*a*vA*1.2, a*vA); }'
    }));
    crowd.frustumCulled = false; scene.add(crowd);
  }

  // ---- football: procedural truncated-icosahedron pattern in the shader (crisp at any zoom) ----
  function buildBall() {
    const phi = (1 + Math.sqrt(5)) / 2, dirs = [];
    [[0, 1, phi], [0, 1, -phi], [0, -1, phi], [0, -1, -phi], [1, phi, 0], [1, -phi, 0], [-1, phi, 0], [-1, -phi, 0], [phi, 0, 1], [phi, 0, -1], [-phi, 0, 1], [-phi, 0, -1]]
      .forEach(v => dirs.push(new THREE.Vector3(...v).normalize()));                   // 12 pentagons
    const faces = [];                                                                  // 20 hexagons = icosahedron face centres
    const ico = new THREE.IcosahedronGeometry(1, 0), p = ico.attributes.position;
    for (let i = 0; i < p.count; i += 3) { const c = new THREE.Vector3(); for (let k = 0; k < 3; k++) c.add(new THREE.Vector3().fromBufferAttribute(p, i + k)); faces.push(c.normalize()); }
    faces.forEach(f => dirs.push(f));
    const mat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: .38, metalness: 0, clearcoat: .35, clearcoatRoughness: .35 });
    mat.onBeforeCompile = sh => {
      sh.uniforms.uDirs = { value: dirs };
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vObjPos;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvObjPos = position;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vObjPos;\nuniform vec3 uDirs[32];\nfloat h31(vec3 p){ p=fract(p*.1031); p+=dot(p,p.yzx+33.33); return fract((p.x+p.y)*p.z); }')
        .replace('#include <map_fragment>', `
          vec3 bp = normalize(vObjPos);
          float b1=-2., b2=-2.; int bi=0;
          for(int i=0;i<32;i++){ float d=dot(bp,uDirs[i]); if(d>b1){ b2=b1; b1=d; bi=i; } else if(d>b2){ b2=d; } }
          float edge = b1-b2; float aa = fwidth(edge)*1.4;
          float seam = 1. - smoothstep(.003, .013 + aa, edge);
          vec3 panel = bi<12 ? vec3(.025,.045,.11) : vec3(.95,.96,.985);
          panel *= .96 + .08*h31(floor(bp*260.));                                   // leather grain
          panel = mix(panel, panel*.35 + vec3(.04,.05,.08), seam*.9);
          diffuseColor.rgb *= panel;`);
    };
    ball = new THREE.Mesh(new THREE.SphereGeometry(BALL_R, 96, 64), mat); ball.frustumCulled = false; scene.add(ball);
    ballKey = new THREE.PointLight(0xffffff, 0, 6, 1.4); scene.add(ballKey);
    const st = makeShadowTexture();
    ballShadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: st, transparent: true, depthWrite: false }));
    ballShadow.rotation.x = -Math.PI / 2; ballShadow.position.y = .006; scene.add(ballShadow);
    runShadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: st, transparent: true, depthWrite: false, opacity: .9 }));
    runShadow.rotation.x = -Math.PI / 2; runShadow.position.y = .006; runShadow.scale.set(1.3, .8, 1); scene.add(runShadow);
  }

  // ================= init =================
  function init(gltf) {
    renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });   // no MSAA: the canvas only ever receives one full-screen quad
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
    stage.appendChild(renderer.domElement);
    renderer.domElement.addEventListener('webglcontextlost', onLost = e => { e.preventDefault(); bail('WebGL context lost'); });
    scene = new THREE.Scene(); scene.fog = new THREE.FogExp2(0x172e6b, .014);
    camera = new THREE.PerspectiveCamera(38, 1, .03, 400);
    let t0 = performance.now(); buildSky(); buildPitch(); buildLights(); buildAtmosphere(); buildBall(); mark('scene', t0);

    runner = gltf.scene;
    t0 = performance.now(); player = buildPlayer(runner); mark('player', t0);                                     // the original mannequin in the club kit (built in bind pose, before scaling)
    runner.scale.setScalar(player.update());
    runner.position.set(0, 0, Z0); scene.add(runner);
    kidKey = new THREE.DirectionalLight(0xfff0e0, 2.4); kidFill = new THREE.DirectionalLight(0xa8c0ff, 1.1); kidBounce = new THREE.DirectionalLight(0xe6dcc0, 1.0); scene.add(kidKey, kidKey.target, kidFill, kidFill.target, kidBounce, kidBounce.target);   // warm stadium key + soft cool low fill on the player
    head = runner.getObjectByName('mixamorigHead');
    kick = buildKick(runner);
    mixer = new THREE.AnimationMixer(runner);
    action = mixer.clipAction(gltf.animations.find(a => a.name === 'run') || gltf.animations[0]); action.play();
    runDur = action.getClip().duration;

    post = composer = new Post(renderer, scene, camera); bloom = post.bloom; fx = post.mat;
    resize();
  }
  let runDur = .7;

  function pixelRatio() {                                       // cap the pixels drawn: the scene is soft (haze, bloom, grain), so retina-sized buffers are wasted work
    const dpr = window.devicePixelRatio || 1, small = W < 800, budget = small ? 1.1e6 : 1.9e6;
    return Math.max(.6, Math.min(dpr, small ? 1.5 : 1.75, Math.sqrt(budget / (W * H))) * qual);
  }
  function resize() {
    if (!renderer) return;
    W = overlay.clientWidth; H = overlay.clientHeight;
    const pr = pixelRatio();
    renderer.setPixelRatio(pr); renderer.setSize(W, H); post.setSize(W, H, pr);
    camera.aspect = W / H; camera.updateProjectionMatrix();
    dust.material.uniforms.uPx.value = pr; crowd.material.uniforms.uPx.value = pr;
  }

  // ================= frame =================
  const runZ = t => lerp(Z0, Z1, 1 - Math.pow(1 - clamp(t / T_KICK), 1.2));
  const dribble = (t, lg) => runZ(t) + 1.33 * lg + .45 * lg * (.5 + .5 * Math.sin(t / runDur * TAU * 2 - 1.2));       // ball just ahead of the runner, nudged on with every stride
  function pose(t) {
    // ---- runner ----
    const p = clamp(t / T_KICK);
    const z = runZ(t);
    runner.position.z = z;
    const tA = T_KICK - .55, slow = t > tA ? 1 - .55 * sm(0, .65, t - tA) : 1;
    const ct = t > tA ? tA + (t - tA) * slow : t;
    action.time = ((Math.min(ct, T_KICK + .1)) % runDur + runDur) % runDur + (poseN++ & 1) * 2e-5; kick.before(); mixer.update(0);   // tiny alternating offset: the mixer only rewrites bones whose value changed
    runner.scale.setScalar(player.update());                // child size, slightly larger head
    const lg = player.state.leg;
    kick.apply(t - T_KICK, Z1);                             // from half a second before the strike the run gives way to a real right-footed kick
    runner.updateMatrixWorld(true);
    runShadow.position.set(0, .006, z - .02);
    kidKey.position.set(2.4, 3.6, z + 4.2); kidKey.target.position.set(0, .8, z); kidFill.position.set(-2.2, .5, z + 3.6); kidFill.target.position.set(0, .9, z); kidBounce.position.set(.3, .1, z + 3.2); kidBounce.target.position.set(0, 1.0, z);
    // ---- ball ----
    let bx, by, bz, tau = 0, spin = 0;
    const step = ct / runDur * TAU * 2;
    if (t < T_KICK) {
const T0 = T_KICK - .6, k = clamp((t - T0) / .6), zs = Z1 + KICK_BALL.z;
      if (t <= T0) bz = dribble(t, lg); else { const a = dribble(T0, lg), v = Math.min((a - dribble(T0 - .01, lg)) * 60, (zs - a) * 1.7), k2 = k * k, k3 = k2 * k; bz = a * (2 * k3 - 3 * k2 + 1) + v * (k3 - 2 * k2 + k) + zs * (3 * k2 - 2 * k3) + .45 * (k3 - k2); }   // the last touch: the ball slows down and the player catches up with it
      by = BALL_R + .045 * Math.abs(Math.sin(step * .5 - .6)) * (1 - sm(T_KICK - .5, T_KICK - .2, t)); bx = lerp(.02 * Math.sin(step * .5), KICK_BALL.x, sm(T0, T_KICK - .15, t));
      ball.rotation.set(bz / BALL_R, 0, 0);
    } else {
      tau = clamp((t - T_KICK) / T_FLIGHT);
      const e = tau + .12 * Math.sin(Math.PI * tau) * (1 - tau), zs = Z1 + KICK_BALL.z;     // leaves the boot at once
      const cz = camPos(t).z, zEnd = cz - .112;
      bz = lerp(zs, zEnd, e); by = lerp(BALL_R, .5, Math.pow(tau, 1.2)) + .32 * Math.sin(Math.PI * tau) * (1 - tau); bx = lerp(KICK_BALL.x, .02, sm(0, .8, tau)) + .08 * Math.sin(Math.PI * tau) * (1 - tau);
      ball.rotation.set((zs) / BALL_R + tau * 11, tau * 6, tau * 3.5);
    }
    ball.position.set(bx, by, bz);
    ballKey.position.set(bx + .5, by + .9, bz + 1.5); ballKey.intensity = 2.2 + 2.2 * sm(T_KICK - .3, T_KICK + .3, t);
    const hs = clamp(by * 1.2, 0, 1);
    ballShadow.position.set(bx, .006, bz); ballShadow.scale.setScalar(.32 * (1 + hs)); ballShadow.material.opacity = (1 - hs * .8) * (1 - sm(.5, .9, tau));
    // ---- camera ----
    const cp = camPos(t); camera.position.copy(cp);
    const shake = t > T_KICK ? .035 * Math.exp(-(t - T_KICK) * 5.5) : 0, end = sm(T_END - .25, T_END, t) * .03;
    const sx = (Math.sin(t * 13.1) * .0022 + Math.sin(t * 7.3) * .0018 + Math.sin(t * 31.7) * shake) , sy = (Math.sin(t * 11.3 + 1.) * .0018 + Math.sin(t * 5.9) * .0014 + Math.sin(t * 27.1 + 2.) * shake);
    camera.position.x += sx; camera.position.y += sy;
    camera.lookAt(0 + sx * 3, lerp(.95, 1.0, p) - end * 8 + sy * 3, -10);
    camera.rotation.z += Math.sin(t * .9) * .004 + (t > T_KICK ? .045 * Math.sin((t - T_KICK) * 3.2) * (1 - tau) : 0);
    const pz = 1 - Math.pow(1 - tau, 1.6);
    camera.fov = t < T_KICK ? lerp(40, 36, p) : lerp(36, 58, Math.pow(tau, 2.2)); camera.updateProjectionMatrix();
    // ---- atmosphere + fx ----
    beams.forEach(b => b.material.uniforms.uT.value = t); dust.material.uniforms.uT.value = t; crowd.material.uniforms.uT.value = t;
    const radial = sm(T_KICK + .25, T_END, t);
    fx.uniforms.uT.value = t;
    fx.uniforms.uRadial.value = radial * .9;
    fx.uniforms.uChroma.value = .0016 + radial * .006 + (t > T_KICK ? .004 * Math.exp(-(t - T_KICK) * 7) : 0);
    fx.uniforms.uFade.value = 1 - sm(0, .7, t);
    fx.uniforms.uFlash.value = clamp((t > T_KICK ? .04 * Math.exp(-(t - T_KICK) * 14) : 0) + sm(T_END - .09, T_END + .02, t) * .9, 0, 1);
    bloom.strength = .5 + .5 * radial + (t > T_KICK ? .2 * Math.exp(-(t - T_KICK) * 8) : 0);
  }
  function camPos(t) { const p = clamp(t / T_KICK); const e = p * p * (3 - 2 * p); return new THREE.Vector3(0, .5, lerp(1.1, .25, e)); }

  function render(tt) { pose(tt); post.render(); }

  // ================= run loop =================
  function frame(now) {
    if (!playing) return;
    const raw = now - last, dt = Math.min(.05, raw / 1000); last = now; t += dt;
    render(t); frames++;
    if (frames > 10 && ++perfN > 0) { perfSum += raw; if (perfN === 18) { if (perfSum / 18 > 26 && qual > .6) { qual = Math.max(.6, qual * .8); resize(); } perfN = perfSum = 0; } }   // below ~38 fps → draw fewer pixels
    if (!blankChecked && t > 1.2) { blankChecked = true; if (!FORCE_ALL && looksBlank()) return bail('blank render'); }
    if (!speedChecked && now - wall0 > 1600) { speedChecked = true; if (!FORCE_ALL && frames < 12) return bail('too slow (' + frames + ' frames in 1.6s)'); }
    const p = clamp((t - T_FADE0) / FADE);
    overlay.style.opacity = String(1 - p * p);
    stage.style.transform = p > 0 ? `scale(${1 + .12 * p})` : '';
    if (p >= 1) return finish();
    raf = requestAnimationFrame(frame);
  }
  function startPlayback() {
    overlay.classList.remove('go'); void overlay.offsetWidth; overlay.classList.add('go'); overlay.classList.remove('loading');
    t = 0; frames = 0; perfN = perfSum = 0; blankChecked = speedChecked = false; playing = true; last = wall0 = performance.now(); raf = requestAnimationFrame(frame);
  }
  function finish() {
    playing = false; cancelAnimationFrame(raf);
    root.classList.remove('intro-on'); root.classList.add('intro-done');
    overlay.style.opacity = ''; stage.style.transform = ''; overlay.classList.remove('go');
    if (document.activeElement === skipBtn) skipBtn.blur();
    setTimeout(teardown, 80);
  }
  function teardown() {                                           // release the WebGL context and every GPU buffer: the intro is a one-off, the page keeps running
    if (!renderer || playing) return;
    renderer.domElement.removeEventListener('webglcontextlost', onLost);
    scene.traverse(o => {
      if (o.geometry) o.geometry.dispose(); if (o.skeleton) o.skeleton.dispose();
      for (const m of (o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [])) { for (const k in m) { const v = m[k]; if (v && v.isTexture) v.dispose(); } m.dispose(); }
    });
    post.dispose(); renderer.dispose(); renderer.forceContextLoss(); renderer.domElement.remove();
    renderer = post = composer = bloom = fx = scene = camera = runner = mixer = action = ball = player = null; beams.length = 0; ready = false; loading = null;
  }
  function freeze(tt) { if (!ready) return; playing = false; cancelAnimationFrame(raf); root.classList.add('intro-on'); overlay.style.opacity = '1'; overlay.classList.remove('loading'); overlay.classList.add('go'); resize(); render(tt); }

  skipBtn.addEventListener('click', finish);
  window.addEventListener('keydown', e => { if (e.key === 'Escape' && playing) finish(); });
  window.addEventListener('keydown', e => { if (e.key === 'Tab' && root.classList.contains('intro-on')) { e.preventDefault(); skipBtn.focus({ preventScroll: true }); } });   // the page behind the intro cannot be seen, so do not let Tab wander into it
  window.addEventListener('resize', () => { if (ready) { resize(); if (!playing) post.render(); } });
  document.addEventListener('click', e => { if (e.target.closest('[data-replay]')) { e.preventDefault(); play(); } });
  window.GladiatorsIntro = { play, skip: finish, freeze, get ready() { return ready; }, dbg: () => ({ scene, renderer, bloom, fx, camera, beams, dust, crowd, ball, runner, composer, render }) };

  // ================= load assets, then go =================
  function loadModel() {                       // binary .glb over http(s); base64 script fallback (e.g. opened from file://)
    const fromScript = () => new Promise((res, rej) => {
      const s = document.createElement('script'); s.src = 'assets/runner-data.js';
      s.onload = () => { try { const bin = atob(window.__GFC_RUNNER_B64), buf = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i); delete window.__GFC_RUNNER_B64; res(buf.buffer); } catch (e) { rej(e); } };
      s.onerror = () => rej(new Error('model data failed to load')); document.head.appendChild(s);
    });
    if (location.protocol === 'file:') return fromScript();
    return fetch('assets/runner.glb').then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.arrayBuffer(); }).catch(fromScript);
  }
  let loading = null, gpuChecked = false, deadline = 0;
  function ensureLoaded() {
    if (ready) return Promise.resolve();
    if (!loading) loading = loadModel().then(buf => new Promise((res, rej) => new GLTFLoader().parse(buf, '', res, rej))).then(gltf => { init(gltf); renderer.setRenderTarget(post.rt); const c = renderer.compileAsync(scene, camera); renderer.setRenderTarget(null); return c; }).then(() => { ready = true; });
    return loading;
  }
  const focusSkip = () => { if (!matchMedia('(pointer:coarse)').matches) skipBtn.focus({ preventScroll: true }); };
  const startWhenReady = () => { if (root.classList.contains('intro-on') && !playing) { render(0); startPlayback(); focusSkip(); } else teardown(); };
  function play() {
    cancelAnimationFrame(raf);
    if (!gpuChecked) { gpuChecked = true; const problem = FORCE ? '' : gpuProblem(); if (problem) { root.classList.add('intro-on'); return bail(problem); } }
    root.classList.remove('intro-done'); root.classList.add('intro-on');
    window.scrollTo(0, 0); overlay.style.opacity = '1'; stage.style.transform = '';
    if (ready) { resize(); startPlayback(); focusSkip(); return; }
    overlay.classList.add('loading');
    clearTimeout(deadline); deadline = setTimeout(() => { if (!ready && root.classList.contains('intro-on')) bail('assets took too long to load'); }, 5000);
    ensureLoaded().then(startWhenReady).catch(e => { console.error(e); bail('could not load the intro'); });
  }
  if (root.classList.contains('intro-on')) play();
}
