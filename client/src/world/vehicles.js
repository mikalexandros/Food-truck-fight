import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

/** Zet geparkeerde voertuigen (CC0-modellen van Kenney) neer: { model, x, z, yaw, scale }. */
export function parkVehicles(list) {
  const root = new THREE.Group(), loader = new GLTFLoader();
  for (const { model, x, z, yaw, scale = 1.5 } of list) {
    loader.loadAsync(`${import.meta.env.BASE_URL}models/kenney/${model}.glb`).then(({ scene }) => {
      scene.traverse((m) => { if (m.isMesh) { m.castShadow = m.receiveShadow = true; m.material.metalness = 0; m.material.roughness = 0.6; } });
      scene.position.set(x, 0, z); scene.rotation.y = yaw; scene.scale.setScalar(scale); root.add(scene);
    }).catch((e) => console.error(`Model ${model} kon niet laden`, e));
  }
  return root;
}
