import * as THREE from 'three';

/** Zachte rook en stoom als billboards; één draw call voor het hele plein. */
export class Smoke {
  constructor(scene, max = 420) {
    this.max = max; this.i = 0; this.time = 0;
    const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1);
    g.index = q.index; g.setAttribute('position', q.attributes.position);
    this.a = new THREE.InstancedBufferAttribute(new Float32Array(max * 4).fill(-99), 4); // xyz, geboortetijd
    this.b = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4);            // donkerte, maat, seed, levensduur
    g.setAttribute('aA', this.a); g.setAttribute('aB', this.b); g.instanceCount = max;
    this.u = { uTime: { value: 0 } };
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: this.u,
      vertexShader: `attribute vec4 aA, aB; uniform float uTime; varying vec2 vP; varying float vL, vD, vS;
        void main(){ float t = (uTime - aA.w)/aB.w; vL = t; vD = aB.x; vS = aB.z; vP = position.xy*2.;
          if (t < 0. || t > 1.) { gl_Position = vec4(2.,2.,2.,1.); return; }
          vec3 c = aA.xyz; float s = aB.z*6.28;
          c.y += t*aB.w*(.55 - .15*t) ; c.x += sin(s + t*4.)*.1*t + t*t*.45; c.z += cos(s*1.7 + t*3.)*.1*t;
          float size = aB.y*(1. + t*4.2); float r = s + t*1.4; vec2 p = mat2(cos(r),sin(r),-sin(r),cos(r))*position.xy;
          vec4 mv = viewMatrix*vec4(c,1.); mv.xy += p*size; gl_Position = projectionMatrix*mv; }`,
      fragmentShader: `varying vec2 vP; varying float vL, vD, vS;
        float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5); }
        float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
        void main(){ float r = length(vP); float a = smoothstep(1.,.1,r + (n(vP*2.2+vS*40.)-.5)*.75);
          a *= smoothstep(0.,.12,vL)*pow(1.-vL,1.5)*mix(.30,.62,vD);
          vec3 c = mix(vec3(1.,.90,.80), vec3(.20,.17,.18), smoothstep(.4,.9,vD)); c *= .85 + .25*vP.y*.5;
          gl_FragColor = vec4(c, a); 
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 5; scene.add(mesh);
  }
  emit(x, y, z, dark, size) {
    const i = this.i++ % this.max;
    this.a.setXYZW(i, x, y, z, this.time); this.b.setXYZW(i, dark, size * (0.8 + Math.random() * 0.5), Math.random(), 1.8 + Math.random() * 1.6);
    this.a.needsUpdate = this.b.needsUpdate = true;
  }
  update(t) { this.time = this.u.uTime.value = t; }
}
