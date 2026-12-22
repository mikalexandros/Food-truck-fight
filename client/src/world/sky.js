import * as THREE from 'three';

/** Namiddagzon, schuin van achter de ingang: lange maar niet overdreven schaduwen over het plein. */
export const SUN_DIR = new THREE.Vector3(0.42, 0.62, 0.66).normalize();

const mix = (a, b, k) => a + (b - a) * k;
const _a = new THREE.Color(), _b = new THREE.Color();
/** Kleur per weertype: helder → bewolkt (grey .6) → regen (grey 1), plus een warme zweem bij hitte. */
function tone(out, clear, cloudy, rain, hot, grey, heat) {
  out.set(clear).lerp(_a.set(hot), heat);
  return grey < 0.6 ? out.lerp(_b.set(cloudy), grey / 0.6) : out.set(cloudy).lerp(_b.set(rain), (grey - 0.6) / 0.4);
}

/** Daglucht met zon, wolken en weer; levert ook het zonlicht, het hemellicht en de reflectiekaart. */
export class Sky {
  constructor(view) {
    this.view = view; this.scene = view.scene;
    this.uniforms = {
      uSun: { value: SUN_DIR }, uTime: { value: 0 }, uGrey: { value: 0 }, uHeat: { value: 0 },
    };
    this.dome = new THREE.Mesh(
      new THREE.SphereGeometry(300, 48, 24),
      new THREE.ShaderMaterial({
        side: THREE.BackSide, depthWrite: false, fog: false, uniforms: this.uniforms,
        vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
        fragmentShader: `
          varying vec3 vP; uniform vec3 uSun; uniform float uTime, uGrey, uHeat;
          float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
          float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
            return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
          float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*n(p); p=p*2.03+7.1; a*=.5; } return s; }
          float fbm3(vec2 p){ float a=.5,s=0.; for(int i=0;i<3;i++){ s+=a*n(p); p=p*2.03+7.1; a*=.5; } return s; }
          void main(){
            vec3 d = normalize(vP); float y = max(d.y, 0.);
            float s = max(dot(d, uSun), 0.);
            // helder: diepblauw bovenin, licht en iets warmer naar de horizon
            vec3 top = mix(vec3(.13,.31,.68), vec3(.26,.42,.70), uHeat);
            vec3 hor = mix(vec3(.62,.78,.95), vec3(.92,.90,.84), uHeat);
            vec3 c = mix(hor, top, pow(y, mix(.52, .38, uHeat)));
            c += vec3(1.,.9,.72) * (pow(s,6.)*(.10 + .16*uHeat) + pow(s,48.)*.45) * (1.-uGrey);
            c += vec3(1.,.95,.85) * smoothstep(.9990,.9996,s) * 14. * (1.-smoothstep(.2,.7,uGrey));
            // stapelwolken: lichte bovenkant, grijsblauwe onderkant
            vec2 uv = d.xz/(d.y+.12)*.9 + vec2(uTime*.0035, uTime*.0012);
            float cl = fbm(uv), fine = fbm3(uv*3.1 + 4.) * 1.14;
            float dens = cl + (fine-.5)*.22;
            float cover = smoothstep(.56 - uGrey*.42, .74 - uGrey*.30, dens) * smoothstep(.0,.16,d.y);
            float lit = smoothstep(.0,.3, dens - fbm3(uv + uSun.xz*.09) * 1.14);
            vec3 cloud = mix(vec3(.50,.55,.64), vec3(1.08,1.05,1.0), lit*.75+.25);
            cloud = mix(cloud, hor*1.05, (1.-smoothstep(.0,.32,d.y))*.6);
            c = mix(c, cloud, cover*(.92 - .25*uHeat));
            // bewolkt en regen: egaal wolkendek, donkerder bij regen
            float deck = fbm3(uv*.7 + 11.) *.32 + fine*.08;
            vec3 g = mix(vec3(.70,.73,.77), vec3(.34,.37,.42), smoothstep(.6,1.,uGrey)) * (.84 + deck);
            g = mix(g*1.12, g, smoothstep(0.,.5,y));
            c = mix(c, g, smoothstep(.15,.75,uGrey));
            gl_FragColor = vec4(c,1.);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`,
      }),
    );
    this.dome.frustumCulled = false; this.dome.renderOrder = -10;
    this.scene.add(this.dome);

    this.sun = new THREE.DirectionalLight(0xfff0dc, 3.4);
    this.sun.position.copy(SUN_DIR).multiplyScalar(70);
    this.sun.castShadow = true;
    const size = view.low ? 1536 : 4096;
    this.sun.shadow.mapSize.set(size, size);
    // Net het plein: zo blijft de schaduw rond de trucks scherp genoeg.
    Object.assign(this.sun.shadow.camera, { left: -25, right: 25, top: 25, bottom: -25, near: 20, far: 130 });
    this.sun.shadow.bias = -0.0003;
    this.sun.shadow.normalBias = 0.03;
    this.sun.shadow.radius = view.low ? 1.5 : 2.4;
    this.hemi = new THREE.HemisphereLight(0xcbdaf0, 0x8c8172, 0.8);
    this.scene.add(this.sun, this.sun.target, this.hemi);
    this.scene.fog = new THREE.Fog(0xc5d6e8, 55, 260);

    // Reflectiekaart: de lucht zelf plus een grondvlak, opnieuw gebakken als het weer omslaat.
    this.pmrem = new THREE.PMREMGenerator(view.renderer);
    this.envScene = new THREE.Scene();
    const sky = new THREE.Mesh(this.dome.geometry, this.dome.material); sky.frustumCulled = false;
    this.envGround = new THREE.Mesh(new THREE.CircleGeometry(280, 24), new THREE.MeshBasicMaterial({ color: 0x6e675e }));
    this.envGround.rotation.x = -Math.PI / 2; this.envGround.position.y = -4;
    this.envScene.add(sky, this.envGround);

    this.grey = 0; this.heat = 0;
    this.target = { grey: 0, heat: 0 };
    this.#apply(); this.#bake();
  }

  #bake() {
    const old = this.envTarget;
    this.envTarget = this.pmrem.fromScene(this.envScene, 0.02, 0.1, 400);
    this.scene.environment = this.envTarget.texture;
    old?.dispose();
    this.baked = [this.grey, this.heat];
  }

  #apply() {
    const g = this.grey, h = this.heat, wet = Math.max(0, (g - 0.6) / 0.4), over = Math.min(1, g / 0.6);
    // Zon: fel en warm bij hitte, diffuus achter het wolkendek, bijna weg bij regen.
    tone(this.sun.color, 0xfff0dc, 0xe9eef5, 0xd5dde8, 0xffe9c4, g, h);
    this.sun.intensity = mix(mix(3.4, 0.9, over), 0.3, wet) + h * 0.7;
    tone(this.hemi.color, 0xcbdaf0, 0xdfe5ee, 0xb4bfcc, 0xd9dff0, g, h);
    tone(this.hemi.groundColor, 0x8c8172, 0x86837f, 0x5d6066, 0x9a8a72, g, h);
    this.hemi.intensity = mix(mix(0.8, 1.55, over), 1.0, wet);
    this.scene.environmentIntensity = mix(mix(0.62, 0.8, over), 0.55, wet);
    tone(this.scene.fog.color, 0xc5d6e8, 0xc3c8cf, 0x7d848d, 0xe6dfd0, g, h);
    this.scene.fog.near = mix(mix(55, 40, over), 16, wet) - h * 15;
    this.scene.fog.far = mix(mix(260, 210, over), 115, wet) - h * 60;
    tone(this.envGround.material.color, 0x6e675e, 0x66635f, 0x3c3e42, 0x7a6f5e, g, h);
  }

  /** @param {{grey:number, heat:number}} mood weersinvloed, 0..1 (grey .6 = bewolkt, 1 = regen) */
  setMood(mood) { this.target = mood; }

  update(dt, t) {
    const k = 1 - Math.exp(-dt * 0.8);
    this.grey += (this.target.grey - this.grey) * k;
    this.heat += (this.target.heat - this.heat) * k;
    this.uniforms.uTime.value = t;
    this.uniforms.uGrey.value = this.grey;
    this.uniforms.uHeat.value = this.heat;
    this.#apply();
    const settled = Math.abs(this.target.grey - this.grey) + Math.abs(this.target.heat - this.heat) < 0.01;
    const drift = Math.abs(this.baked[0] - this.grey) + Math.abs(this.baked[1] - this.heat);
    if (drift > 0.2 || (settled && drift > 0.005)) this.#bake();
  }
}
