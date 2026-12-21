import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';

const GradeShader = {
  uniforms: { tDiffuse: { value: null } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: `
    uniform sampler2D tDiffuse; varying vec2 vUv;
    void main(){
      vec3 c = texture2D(tDiffuse, vUv).rgb;
      float l = dot(c, vec3(.299,.587,.114));
      c = mix(vec3(l), c, 1.10);                                   // iets meer kleur
      c = mix(c, c * vec3(1.05,.99,.93), smoothstep(.35,1.,l));    // warme hooglichten
      c = mix(c, c * vec3(.96,.97,1.07), 1. - smoothstep(0.,.4,l));// koele schaduwen
      vec2 d = vUv - .5;
      c *= 1. - dot(d,d) * .42;                                    // vignet
      gl_FragColor = vec4(c, 1.);
    }`,
};

/** Renderer met HDR-bloom, kleurcorrectie en automatische resolutieschaling. */
export class View {
  constructor(canvas, quality = 'auto') {
    this.low = quality === 'low';
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: this.low, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(70, 1, 0.05, 400);
    this.scene.add(this.camera);
    this.maxRatio = this.low ? 1 : Math.min(window.devicePixelRatio || 1, 2);
    this.ratio = this.maxRatio;
    this.slow = 0; this.fast = 0;

    if (!this.low) {
      const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
      this.composer = new EffectComposer(this.renderer, target);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.42, 0.55, 1.0);
      this.composer.addPass(this.bloom);
      this.composer.addPass(new OutputPass());
      this.composer.addPass(new ShaderPass(GradeShader));
    }
    addEventListener('resize', () => this.resize());
    this.resize();
  }

  resize() {
    const w = innerWidth, h = innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(this.ratio);
    this.renderer.setSize(w, h);
    if (this.composer) { this.composer.setPixelRatio(this.ratio); this.composer.setSize(w, h); }
  }

  /** Verlaag de resolutie als het apparaat het niet bijhoudt, verhoog hem weer als er ruimte is. */
  adapt(dt) {
    if (this.low || dt > 0.25) return;
    this.slow = dt > 1 / 42 ? this.slow + dt : Math.max(0, this.slow - dt * 0.5);
    this.fast = dt < 1 / 56 ? this.fast + dt : 0;
    if (this.slow > 2 && this.ratio > 0.7) { this.ratio = Math.max(0.7, this.ratio * 0.85); this.slow = 0; this.fast = 0; this.resize(); }
    else if (this.fast > 12 && this.ratio < this.maxRatio) { this.ratio = Math.min(this.maxRatio, this.ratio * 1.1); this.fast = 0; this.resize(); }
  }

  render(dt) {
    this.adapt(dt);
    if (this.composer) this.composer.render(dt); else this.renderer.render(this.scene, this.camera);
  }
}
