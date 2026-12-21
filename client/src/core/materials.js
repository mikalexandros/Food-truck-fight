import * as THREE from 'three';

/** Gedeelde materialen. Kleur komt altijd uit vertexkleuren, zodat meshes samengevoegd kunnen worden. */
const std = (opts) => new THREE.MeshStandardMaterial({ vertexColors: true, ...opts });

export const MATERIALS = {
  matte: std({ roughness: 0.88, metalness: 0 }),
  gloss: std({ roughness: 0.32, metalness: 0.05, envMapIntensity: 0.9 }),
  metal: std({ roughness: 0.34, metalness: 0.85, envMapIntensity: 1.1 }),
  counter: std({ roughness: 0.62, metalness: 0.2, envMapIntensity: 0.7 }),
  // Kleuren > 1 komen boven de bloom-drempel uit en gloeien.
  glow: new THREE.MeshBasicMaterial({ vertexColors: true }),
  glass: std({ roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.32, depthWrite: false }),
};
