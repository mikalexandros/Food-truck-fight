import { Session } from './session.js';
import { Game } from '@shared/game/game.js';
import { diff } from '@shared/game/sync.js';
import { eventFor } from '@shared/game/privacy.js';

/** Alleen voor ontwikkeling: draait dezelfde spelregels in de browser, zonder server of tegenstander. */
export class LocalSession extends Session {
  constructor(side = 'red') {
    super(side); this.sent = new Map(); this.speed = 1; const queue = (this.queue = []);
    this.game = new Game({ seed: 11, onEvent: (e) => queue.push(eventFor(side, e)) });
    for (const s of ['red', 'blue']) this.game.join(s, s === side ? 'Speler' : 'Oefenrivaal');
    this.game.startFestival(); this.flush(); this.bot = side === 'red' ? 'blue' : 'red';
  }
  send(a) { const err = this.game.act(this.side, a); if (err) this.fire('refuse', err); this.flush(); }
  pose() {}
  flush() { const d = diff(this.sent, this.game.sections(this.side)); if (d) this.patch(JSON.parse(JSON.stringify(d))); this.setClock(this.game.now); while (this.queue.length) this.fire('event', this.queue.shift()); }
  update(dt) {
    this.game.tick(dt * this.speed);
    const p = this.game.players, m = this.game.meta.phase;
    // De oefenrivaal zet één geldig gerecht op het menu en is klaar zodra jij klaar bent.
    if (m === 'prep' && !p[this.bot].recipes.length) this.game.act(this.bot, { a: 'recipe', ings: ['tortilla', 'bonen', 'kaas'], price: 700 });
    if (m !== 'sell' && p[this.side].ready && !p[this.bot].ready) this.game.act(this.bot, { a: 'ready' });
    this.flush();
  }
}
