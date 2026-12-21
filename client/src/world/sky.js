import * as THREE from 'three';

export const SUN_DIR = new THREE.Vector3(0.3, 0.36, 0.88).normalize();

/** Gouden avondlucht met zon, wolken, zonlicht en omgevingsreflecties. */
export class Sky {
  constructor(view) {
    this.scene = view.scene;
    this.uniforms = {
      uSun: { value: SUN_DIR }, uTime: { value: 0 }, uGrey: { value: 0 }, uHeat: { value: 0 },
    };
    this.dome = new THREE.Mesh(
      new THREE.SphereGeometry(300, 32, 20),
      new THREE.ShaderMaterial({
        side: THREE.BackSide, depthWrite: false, fog: false, uniforms: this.uniforms,
        vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
        fragmentShader: `
          varying vec3 vP; uniform vec3 uSun; uniform float uTime, uGrey, uHeat;
          float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
          float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
            return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
          float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*n(p); p=p*2.03+7.1; a*=.5; } return s; }
          void main(){
            vec3 d = normalize(vP); float y = max(d.y, 0.);
            float s = max(dot(d, uSun), 0.);
            float side = .5 + .5*dot(normalize(vec3(d.x,0.,d.z)), normalize(vec3(uSun.x,0.,uSun.z)));
            vec3 horizon = mix(vec3(1.12,.60,.36), vec3(1.45,.84,.34), side);
            vec3 mid = mix(vec3(.92,.50,.46), vec3(1.15,.72,.46), side);
            vec3 top = vec3(.17,.27,.52);
            vec3 c = mix(horizon, mid, smoothstep(0.,.20,y));
            c = mix(c, top, smoothstep(.12,.78,y));
            c += vec3(1.,.62,.28) * (pow(s,8.)*.32 + pow(s,60.)*.6);
            c += vec3(1.,.85,.6) * smoothstep(.9988,.9994,s) * 7. * (1.-uGrey);
            vec2 uv = d.xz/(d.y+.16)*1.25 + uTime*.004;
            float cl = fbm(uv);
            float cover = smoothstep(.50 - uGrey*.32, .80 - uGrey*.15, cl) * smoothstep(.02,.22,d.y);
            float lit = fbm(uv + uSun.xz*.22);
            vec3 cloud = mix(vec3(1.5,.98,.62), vec3(.86,.50,.50), smoothstep(.35,.75,lit));
            c = mix(c, cloud, cover*.85);
            vec3 g = mix(vec3(.62,.56,.56), vec3(.36,.37,.44), smoothstep(0.,.6,y)) + (cl-.5)*.16;
            c = mix(c, g, uGrey*.78);
            c = mix(c, c*vec3(1.12,1.,.86), uHeat);
            gl_FragColor = vec4(c,1.);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`,
      }),
    );
    this.dome.frustumCulled = false;
    this.scene.add(this.dome);

    this.sun = new THREE.DirectionalLight(0xffb35c, 5.2);
    this.sun.position.copy(SUN_DIR).multiplyScalar(60);
    this.sun.castShadow = true;
    const size = view.low ? 1024 : 4096;
    this.sun.shadow.mapSize.set(size, size);
    Object.assign(this.sun.shadow.camera, { left: -27, right: 27, top: 27, bottom: -27, near: 10, far: 120 });
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.035;
    this.sun.shadow.radius = 2.2;
    this.hemi = new THREE.HemisphereLight(0xb9b4e6, 0xd08a50, 0.95);
    this.scene.add(this.sun, this.sun.target, this.hemi);
    this.scene.fog = new THREE.Fog(0xe9a67c, 38, 190);

    const pmrem = new THREE.PMREMGenerator(view.renderer);
    const envScene = new THREE.Scene();
    envScene.add(this.dome.clone());
    const ground = new THREE.Mesh(new THREE.CircleGeometry(250, 24), new THREE.MeshBasicMaterial({ color: 0x8a5a40 }));
    ground.rotation.x = -Math.PI / 2; ground.position.y = -6;
    envScene.add(ground);
    this.scene.environment = pmrem.fromScene(envScene, 0.03, 0.1, 400).texture;
    this.scene.environmentIntensity = 0.42;
    pmrem.dispose();

    this.grey = 0; this.heat = 0;
    this.target = { grey: 0, heat: 0 };
  }

  /** @param {{grey:number, heat:number}} mood weersinvloed, 0..1 */
  setMood(mood) { this.target = mood; }

  update(dt, t) {
    const k = 1 - Math.exp(-dt * 0.8);
    this.grey += (this.target.grey - this.grey) * k;
    this.heat += (this.target.heat - this.heat) * k;
    this.uniforms.uTime.value = t;
    this.uniforms.uGrey.value = this.grey;
    this.uniforms.uHeat.value = this.heat;
    this.sun.intensity = 5.2 * (1 - this.grey * 0.72) + this.heat * 0.5;
    this.hemi.intensity = 0.95 + this.grey * 0.35;
    this.scene.fog.color.setRGB(0.95, 0.46, 0.2).lerp(new THREE.Color(0.33, 0.3, 0.33), this.grey * 0.85);
  }
}
