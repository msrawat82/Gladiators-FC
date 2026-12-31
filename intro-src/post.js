/* Gladiators FC — lean post-processing for the intro.
   scene → (half-float target) → bloom (three's UnrealBloomPass look, minus its full-screen blend) → ONE final pass that adds the bloom,
   applies radial blur / chromatic aberration / vignette / grain / fade / flash, tone-maps and writes straight to the canvas.
   Compared with EffectComposer + bloom + effects + output this drops two full-resolution passes and skips the 10-tap radial-blur
   loop whenever it is not needed.  The bloom is sized from CSS pixels, so its look does not change with the device pixel ratio. */
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

class LeanBloom extends UnrealBloomPass {
  // same extract → blur mips → composite as UnrealBloomPass.render(), but leaves the result in a texture instead of blending it over the frame
  render(renderer, writeBuffer, readBuffer) {
    renderer.getClearColor(this._oldClearColor); const oldAlpha = renderer.getClearAlpha(), oldAuto = renderer.autoClear;
    renderer.autoClear = false; renderer.setClearColor(this.clearColor, 0);
    this.highPassUniforms.tDiffuse.value = readBuffer.texture; this.highPassUniforms.luminosityThreshold.value = this.threshold;
    this._fsQuad.material = this.materialHighPassFilter; renderer.setRenderTarget(this.renderTargetBright); renderer.clear(); this._fsQuad.render(renderer);
    let input = this.renderTargetBright;
    for (let i = 0; i < this.nMips; i++) {
      if (this.skip.has(i)) continue;                             // a skipped level costs nothing and the chain simply carries on from the previous one
      const m = this.separableBlurMaterials[i]; this._fsQuad.material = m;
      m.uniforms.colorTexture.value = input.texture; m.uniforms.direction.value = UnrealBloomPass.BlurDirectionX; renderer.setRenderTarget(this.renderTargetsHorizontal[i]); renderer.clear(); this._fsQuad.render(renderer);
      m.uniforms.colorTexture.value = this.renderTargetsHorizontal[i].texture; m.uniforms.direction.value = UnrealBloomPass.BlurDirectionY; renderer.setRenderTarget(this.renderTargetsVertical[i]); renderer.clear(); this._fsQuad.render(renderer);
      input = this.renderTargetsVertical[i];
    }
    this._fsQuad.material = this.compositeMaterial;
    this.compositeMaterial.uniforms.bloomStrength.value = this.strength; this.compositeMaterial.uniforms.bloomRadius.value = this.radius; this.compositeMaterial.uniforms.bloomTintColors.value = this.bloomTintColors;
    renderer.setRenderTarget(this.renderTargetsHorizontal[0]); renderer.clear(); this._fsQuad.render(renderer);
    renderer.setClearColor(this._oldClearColor, oldAlpha); renderer.autoClear = oldAuto;
  }
  get texture() { return this.renderTargetsHorizontal[0].texture; }
}

const VERT = `precision highp float; uniform mat4 modelViewMatrix; uniform mat4 projectionMatrix; attribute vec3 position; attribute vec2 uv; varying vec2 vUv;
  void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
const FRAG = `precision highp float;
  uniform sampler2D tScene, tBloom; uniform float uT, uRadial, uChroma, uFade, uFlash, uAspect;
  #include <tonemapping_pars_fragment>
  #include <colorspace_pars_fragment>
  varying vec2 vUv;
  float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  void main(){
    vec2 c = vec2(.5, .47), d = vUv - c; float r = length(d * vec2(uAspect, 1.));
    vec2 ca = d * uChroma * (1. + r * 3.);
    vec3 col;
    if (uRadial < .003) {                                   // common case: just the chromatic split (3 taps instead of 30)
      col = vec3(texture2D(tScene, vUv + ca).r, texture2D(tScene, vUv).g, texture2D(tScene, vUv - ca).b);
    } else {
      col = vec3(0.); float wsum = 0.;
      for (int i = 0; i < 10; i++) { float k = float(i) / 9.; float w = 1. - k * .5; vec2 uv = c + d * (1. - uRadial * .16 * k);
        col += w * vec3(texture2D(tScene, uv + ca).r, texture2D(tScene, uv).g, texture2D(tScene, uv - ca).b); wsum += w; }
      col /= wsum;
    }
    col += texture2D(tBloom, vUv).rgb;                      // bloom is already scaled by its strength
    col *= 1. - smoothstep(.45, 1.15, r) * .62;             // vignette
    col += (hash(vUv * vec2(1920., 1080.) + fract(uT) * 91.) - .5) * .045;   // film grain
    col = mix(col, vec3(1.), uFlash); col *= 1. - uFade;
    gl_FragColor = vec4(col, 1.);
    gl_FragColor.rgb = ACESFilmicToneMapping(gl_FragColor.rgb);
    gl_FragColor = sRGBTransferOETF(gl_FragColor);
  }`;

export class Post {
  constructor(renderer, scene, camera) {
    this.renderer = renderer; this.scene = scene; this.camera = camera;
    this.rt = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType });
    this.bloom = new LeanBloom(new THREE.Vector2(256, 256), .5, .6, .85);
    // Measured on Apple GPUs: five blur levels fall off a cliff (~3 ms more than four, whichever level is dropped), so use four.
    // The dropped level's tint is zeroed; the others are scaled (0.88, fitted against frames from the old pipeline) to match the previous glow.
    this.bloom.skip = new Set([1]); this.bloom.bloomTintColors.forEach((c, i) => c.setScalar(this.bloom.skip.has(i) ? 0 : .88));
    this.mat = new THREE.RawShaderMaterial({
      uniforms: { tScene: { value: null }, tBloom: { value: null }, toneMappingExposure: { value: renderer.toneMappingExposure }, uT: { value: 0 }, uRadial: { value: 0 }, uChroma: { value: .002 }, uFade: { value: 1 }, uFlash: { value: 0 }, uAspect: { value: 1 } },
      vertexShader: VERT, fragmentShader: FRAG, defines: { SRGB_TRANSFER: '', ACES_FILMIC_TONE_MAPPING: '' }, depthTest: false, depthWrite: false,
    });
    this.quad = new FullScreenQuad(this.mat);
  }
  setSize(w, h, pr) { this.rt.setSize(Math.round(w * pr), Math.round(h * pr)); this.bloom.setSize(w, h); this.mat.uniforms.uAspect.value = w / h; }
  render() {
    const r = this.renderer;
    r.setRenderTarget(this.rt); r.render(this.scene, this.camera);
    this.bloom.render(r, null, this.rt);
    const u = this.mat.uniforms; u.tScene.value = this.rt.texture; u.tBloom.value = this.bloom.texture; u.toneMappingExposure.value = r.toneMappingExposure;
    r.setRenderTarget(null); this.quad.render(r);
  }
  dispose() { this.rt.dispose(); this.bloom.dispose(); this.mat.dispose(); this.quad.dispose(); }
}
