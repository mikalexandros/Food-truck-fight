import * as THREE from 'three';

/** Gedeelde PBR-materialen. Kleur komt altijd uit vertexkleuren, zodat meshes samengevoegd kunnen worden. */
const std = (opts) => new THREE.MeshStandardMaterial({ vertexColors: true, ...opts });
const phys = (opts) => new THREE.MeshPhysicalMaterial({ vertexColors: true, ...opts });

/** Fijne korrel als ruwheidskaart: breekt de egale plastic glans van grote vlakken. */
function grain(size, lo, hi, streak = 1) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d'), img = g.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      // bij `streak` > 1 loopt de korrel in strepen (geborsteld staal, houtnerf)
      const sx = Math.floor(x / streak), n = Math.sin(sx * 127.1 + y * 311.7 + Math.sin(y * 0.37 + sx) * 3.1) * 43758.5453, v = lo + (hi - lo) * (n - Math.floor(n));
      const i = (y * size + x) * 4; img.data[i] = 255; img.data[i + 1] = v * 255; img.data[i + 2] = 0; img.data[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
  return t;
}

export const MATERIALS = {
  // --- bestaande sleutels ---
  matte: std({ roughness: 0.9, metalness: 0, envMapIntensity: 0.75 }),
  gloss: std({ roughness: 0.3, metalness: 0, envMapIntensity: 0.9 }),
  metal: std({ roughness: 0.36, metalness: 1, envMapIntensity: 1.15 }),
  counter: std({ roughness: 0.48, metalness: 0.9, envMapIntensity: 0.95 }),
  // Kleuren > 1 komen boven de bloom-drempel uit en gloeien.
  glow: new THREE.MeshBasicMaterial({ vertexColors: true }),
  glass: phys({ roughness: 0.04, metalness: 0, transparent: true, opacity: 0.2, depthWrite: false, envMapIntensity: 1.5, specularIntensity: 1, ior: 1.5 }),
  // --- nieuw ---
  /** geborsteld rvs (werkbladen, kookplaat, apparatuur) */
  steel: std({ roughness: 0.42, metalness: 1, envMapIntensity: 1.1 }),
  /** gelakt plaatstaal met blanke lak (carrosserie) */
  paint: phys({ roughness: 0.5, metalness: 0, clearcoat: 0.8, clearcoatRoughness: 0.14, envMapIntensity: 0.9 }),
  /** gelakt of geolied hout */
  wood: std({ roughness: 0.72, metalness: 0, envMapIntensity: 0.6 }),
  rubber: std({ roughness: 0.96, metalness: 0, envMapIntensity: 0.35 }),
  /** hard kunststof en geglazuurd aardewerk */
  plastic: std({ roughness: 0.46, metalness: 0, envMapIntensity: 0.7 }),
  /** doek en textiel: volledig dof */
  fabric: std({ roughness: 1, metalness: 0, envMapIntensity: 0.45 }),
  /** steen, beton, klinkers */
  stone: std({ roughness: 0.94, metalness: 0, envMapIntensity: 0.5 }),
  /** blad en gras: dof, tweezijdig */
  leaf: std({ roughness: 0.88, metalness: 0, envMapIntensity: 0.4, side: THREE.DoubleSide }),
};

// Samengevoegde meshes hebben geen uv's; de korrel wordt daarom triplanair in modelruimte geprojecteerd.
function addGrain(mat, tex, scale) {
  mat.onBeforeCompile = (s) => {
    s.uniforms.uGrain = { value: tex };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGp; varying vec3 vGn;')
      .replace('#include <fog_vertex>', '#include <fog_vertex>\n vGp = position; vGn = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uGrain; varying vec3 vGp; varying vec3 vGn;')
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        { vec3 w = abs(vGn); w /= (w.x + w.y + w.z); vec3 p = vGp * ${scale.toFixed(1)};
          roughnessFactor = clamp(roughnessFactor * (texture2D(uGrain, p.zy).g * w.x + texture2D(uGrain, p.xz).g * w.y + texture2D(uGrain, p.xy).g * w.z) * 2., .03, 1.); }`);
  };
  mat.customProgramCacheKey = () => `grain${scale}`;
}
// Bij `?q=low` blijft de korrel weg: dat scheelt drie textuuropzoekingen per pixel.
if (typeof document !== 'undefined' && new URLSearchParams(globalThis.location?.search ?? '').get('q') !== 'low') {
  // Alleen op de grote vlakken van de trucks, die je van dichtbij ziet.
  const fine = grain(128, 0.4, 0.6), brushed = grain(128, 0.36, 0.64, 16);
  addGrain(MATERIALS.steel, brushed, 9); addGrain(MATERIALS.counter, brushed, 9); addGrain(MATERIALS.paint, fine, 7);
}
