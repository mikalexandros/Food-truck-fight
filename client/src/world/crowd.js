import { makeRng } from '../core/rng.js';
import { randomLook, HAT } from './people.js';

/** Looproutes: knooppunten met vrije rechte lijnen ertussen, om trucks en kramen heen. */
const NODES = {
  kE: [2.9, -3], kW: [-2.9, -3], gate: [0, 18], south: [0, 11.5], sw: [-7, 8.4], se: [7, 8.4], mid: [0, 0], midS: [0, 5], midN: [0, -6],
  north: [0, -11], nw: [-7, -8.6], ne: [7, -8.6], w1: [-13, 8], w2: [-13.2, 0], w3: [-13, -8], e1: [13, 8], e2: [13.2, 0], e3: [13, -8],
  stL: [-9, -13.5], stR: [9, -13.5],
};
const LINKS = [
  ['gate', 'south'], ['south', 'midS'], ['midS', 'mid'], ['mid', 'kE'], ['kE', 'midN'], ['mid', 'kW'], ['kW', 'midN'], ['midN', 'north'],
  ['north', 'nw'], ['north', 'ne'], ['sw', 'w1'], ['se', 'e1'], ['w1', 'w2'], ['w2', 'w3'], ['e1', 'e2'], ['e2', 'e3'],
  ['w3', 'nw'], ['e3', 'ne'], ['w3', 'stL'], ['e3', 'stR'], ['stL', 'north'], ['stR', 'north'], ['sw', 'midS'], ['se', 'midS'], ['nw', 'midN'], ['ne', 'midN'],
];
const GRAPH = {};
for (const [a, b] of LINKS) { (GRAPH[a] ??= []).push(b); (GRAPH[b] ??= []).push(a); }

/** Sfeerpubliek: wandelaars, dansers voor het podium en groepjes die staan te kletsen. */
export class Crowd {
  constructor(people, { strollers = 34, dancers = 26, groups = 7 } = {}) {
    this.people = people;
    this.rng = makeRng(20260);
    const rng = this.rng, names = Object.keys(NODES);
    this.strollers = []; this.standing = [];
    for (let i = 0; i < strollers; i++) {
      const at = rng.pick(names), p = people.add(randomLook(rng));
      const s = { p, at, prev: null, speed: rng.range(0.85, 1.35), off: [rng.range(-1, 1), rng.range(-1, 1)], wait: 0 };
      p.x = NODES[at][0] + s.off[0]; p.z = NODES[at][1] + s.off[1];
      this.#next(s); this.strollers.push(s);
    }
    for (let i = 0; i < dancers; i++) {
      const p = people.add(randomLook(rng));
      p.x = rng.range(-6.4, 6.4); p.z = -15.3 + (i % 4) * 0.95 + rng.range(-0.25, 0.25); p.yaw = Math.PI + rng.range(-0.5, 0.5);
      p.dance = rng.range(0.45, 1); p.up = rng() < 0.35 ? 0.6 : 0;
      if (p.hat === HAT.sombrero && i % 4 === 0) p.hat = HAT.none;
      this.standing.push({ p, yaw: p.yaw, dance: p.dance });
    }
    const spots = [[-11, 11.6], [11.2, 12], [-15.5, 4], [15.5, -4.2], [-15.4, -4.6], [15.6, 4.4], [4.6, 13.6], [-4.8, 14]];
    for (let g = 0; g < groups; g++) {
      const n = rng.int(2, 4), [cx, cz] = spots[g], base = rng() * 6;
      for (let i = 0; i < n; i++) {
        const a = base + (i / n) * Math.PI * 2, p = people.add(randomLook(rng));
        p.x = cx + Math.sin(a) * 0.62; p.z = cz + Math.cos(a) * 0.62; p.yaw = a + Math.PI;
        this.standing.push({ p, yaw: p.yaw, talk: rng.range(0, 6) });
      }
    }
  }

  #next(s) {
    const rng = this.rng, options = GRAPH[s.at].filter((n) => n !== s.prev);
    s.prev = s.at; s.at = rng.pick(options.length ? options : GRAPH[s.at]);
    s.off = [rng.range(-0.9, 0.9), rng.range(-0.9, 0.9)];
    if (rng() < 0.12) s.wait = rng.range(1.5, 5);
  }

  update(dt, t, player) {
    for (const s of this.strollers) {
      const p = s.p;
      let speed = 0;
      if (s.wait > 0) { s.wait -= dt; p.turn = Math.sin(t * 0.8 + p.phase) * 0.6; }
      else {
        p.turn *= 0.9;
        const [nx, nz] = NODES[s.at], dx = nx + s.off[0] - p.x, dz = nz + s.off[1] - p.z, d = Math.hypot(dx, dz);
        if (d < 0.15) this.#next(s);
        else {
          // wijk uit voor de speler
          let vx = dx / d, vz = dz / d;
          const px = p.x - player.x, pz = p.z - player.z, pd = Math.hypot(px, pz);
          if (pd < 1.3 && pd > 0.01 && player.y < 0.3) { const k = (1.3 - pd) * 1.6; vx += px / pd * k - vz * k * 0.6; vz += pz / pd * k + vx * k * 0.6; }
          const l = Math.hypot(vx, vz) || 1;
          speed = s.speed;
          p.x += vx / l * speed * dt; p.z += vz / l * speed * dt;
          turnTo(p, Math.atan2(vx, vz), dt * 6);
        }
      }
      p.walk += ((speed > 0 ? 1 : 0) - p.walk) * Math.min(1, dt * 7);
      p.phase += speed * dt * 4.6 / p.scale;
    }
    for (const s of this.standing) {
      if (s.dance) s.p.yaw = s.yaw + Math.sin(t * 1.3 + s.p.phase) * 0.35 * s.dance;
      else { s.p.turn = Math.sin(t * 0.7 + s.talk) * 0.4; s.p.up = Math.max(0, Math.sin(t * 0.9 + s.talk * 3) - 0.72) * 1.1; }
    }
  }
}

export function turnTo(p, yaw, k) {
  let d = (yaw - p.yaw) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  p.yaw += d * Math.min(1, k);
}
