/**
 * Afmetingen en plaatsing van de trucks, gedeeld door server (klanten lopen) en client (tekenen).
 * Lokaal assenstelsel van een truck: +z is de verkoopkant, +x de cabine.
 */
export const TRUCKS = {
  red: { x: -8.2, z: 0, yaw: Math.PI / 2 },
  blue: { x: 8.2, z: 0, yaw: -Math.PI / 2 },
};
export const FLOOR = 0.4;
export const COUNTER = 1.32;
/** Loketplekken (lokale x) waar klanten bediend worden. */
export const SLOT_X = [0.6, -0.5, -1.6];
export const SLOT_Z = 2.3;
export const QUEUE_SPOTS = [[0.6, 3.35], [-0.5, 3.35], [-1.6, 3.35], [0.05, 4.3]];

/** Recensiezuil midden op het plein; klanten geven hier een cijfer. */
export const BOARD = { x: 0, z: -3.6, r: 0.95 };
/** Plek (truck-coördinaten) waar bezoekers het menubord lezen. */
export const MENU_SPOT = [2.75, 3.5];

export function toWorld(side, lx, lz) {
  const t = TRUCKS[side], c = Math.cos(t.yaw), s = Math.sin(t.yaw);
  return [t.x + lx * c + lz * s, t.z - lx * s + lz * c];
}
export function toLocal(side, wx, wz) {
  const t = TRUCKS[side], c = Math.cos(t.yaw), s = Math.sin(t.yaw), x = wx - t.x, z = wz - t.z;
  return [x * c - z * s, x * s + z * c];
}

/** Positie op een route [[x,z],...] op tijd `now`; server en client rekenen exact hetzelfde uit. */
export function onPath(path, t0, speed, now) {
  let left = Math.max(0, now - t0) * speed;
  for (let i = 0; i < path.length - 1; i++) {
    const [ax, az] = path[i], [bx, bz] = path[i + 1], d = Math.hypot(bx - ax, bz - az);
    if (left < d) return { x: ax + ((bx - ax) * left) / d, z: az + ((bz - az) * left) / d, yaw: Math.atan2(bx - ax, bz - az), done: false };
    left -= d;
  }
  const [x, z] = path[path.length - 1];
  return { x, z, yaw: null, done: true };
}
export const pathTime = (path, speed) => path.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - path[i][0], p[1] - path[i][1]), 0) / speed;
