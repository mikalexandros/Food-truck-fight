import { newStore, apply } from '@shared/game/sync.js';

/** Basis voor een speelsessie: lokale kopie van de spelstand plus gesynchroniseerde klok. */
export class Session {
  constructor(side) { this.side = side; this.store = newStore(); this.offset = 0; this.running = true; this.frozen = 0; this.poses = {}; this.listeners = { change: [], event: [], refuse: [], room: [] }; }
  on(name, fn) { this.listeners[name].push(fn); return this; }
  fire(name, data) { for (const fn of this.listeners[name]) fn(data); }
  /** Speltijd in seconden, gelijk aan die van de server. */
  now() { return this.running ? performance.now() / 1000 + this.offset : this.frozen; }
  setClock(serverNow, running = true) {
    const target = serverNow - performance.now() / 1000;
    // Kleine afwijkingen langzaam wegwerken voorkomt schokken in de animatie.
    this.offset = this.running && Math.abs(target - this.offset) < 0.4 ? this.offset + (target - this.offset) * 0.1 : target;
    this.running = running; this.frozen = serverNow;
  }
  patch(p) { apply(this.store, p); this.fire('change', p); }
}
