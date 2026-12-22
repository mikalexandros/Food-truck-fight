// Draait zowel in Node (server) als in de browser van de speler die de kamer maakt.
import { Game } from '../game/game.js';
import { diff } from '../game/sync.js';
import { eventFor } from '../game/privacy.js';
import { SIDES, other } from '../config.js';

const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // zonder I en O, die lijken op cijfers
export const HOLD_MS = Number(globalThis.process?.env?.HOLD_MS ?? 120000); // zo lang mag een speler wegvallen

const randomToken = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
export const randomCode = () => Array.from(crypto.getRandomValues(new Uint32Array(4)), (n) => LETTERS[n % LETTERS.length]).join('');

export const cleanName = (n) => (typeof n === 'string' ? n.replace(/[^\p{L}\p{N} '._-]/gu, '').trim().slice(0, 14) : '');

/** Eén kamer met twee spelers en een eigen, gezaghebbende spelstand. */
export class Room {
  constructor(code) {
    this.code = code; this.seats = { red: null, blue: null }; this.sent = { red: new Map(), blue: new Map() }; this.closed = false; this.emptySince = Date.now(); this.clockAt = 0;
    this.game = new Game({ onEvent: (e) => { for (const s of SIDES) send(this.seats[s]?.ws, { t: 'ev', e: eventFor(s, e) }); } });
  }

  get playing() { return this.game.meta.phase !== 'lobby'; }
  get running() { return !this.playing || SIDES.every((s) => this.seats[s]?.ws); }

  /** Neem plaats: terugkeren met token, of een vrije plek. Geeft een foutmelding of null. */
  join(ws, name, token) {
    let side = SIDES.find((s) => this.seats[s] && token && this.seats[s].token === token);
    if (!side) {
      side = SIDES.find((s) => !this.seats[s]) ?? (this.playing ? null : SIDES.find((s) => !this.seats[s].ws));
      if (!side) return 'Deze kamer is vol';
      this.seats[side] = { token: randomToken(), ws: null, left: 0 };
      this.game.join(side, cleanName(name) || (side === 'red' ? 'Speler rood' : 'Speler blauw')); this.game.players[side].ready = false;
    }
    const seat = this.seats[side], old = seat.ws; seat.ws = ws; seat.left = 0; ws.seat = { room: this, side };
    if (old && old !== ws) { old.seat = null; old.close(4001, 'elders geopend'); }
    this.flush(); this.sent[side] = new Map(); // deze speler krijgt de volledige stand opnieuw
    send(ws, { t: 'welcome', side, code: this.code, token: seat.token });
    send(ws, { t: 'state', d: diff(this.sent[side], this.game.sections(side)), now: this.game.now, run: this.running, full: true });
    this.roomInfo(); return null;
  }

  /** Verbinding weg. De plek blijft HOLD_MS bewaard, zodat iemand kan terugkomen. */
  leave(side, ws) {
    const seat = this.seats[side]; if (seat?.ws !== ws) return;
    seat.ws = null; seat.left = Date.now(); if (!this.playing) this.game.players[side].ready = false;
    this.flush(); this.roomInfo();
  }

  roomInfo() { this.broadcast({ t: 'room', online: Object.fromEntries(SIDES.map((s) => [s, !!this.seats[s]?.ws])), run: this.running, now: this.game.now, hold: HOLD_MS / 1000 }); }
  broadcast(m) { const s = JSON.stringify(m); for (const x of SIDES) { const ws = this.seats[x]?.ws; if (ws?.readyState === 1) ws.send(s); } }

  act(side, a) {
    if (!this.running) return send(this.seats[side].ws, { t: 'refuse', m: 'Het spel staat even stil' });
    const err = this.game.act(side, a); if (err) send(this.seats[side].ws, { t: 'refuse', m: err }); this.flush();
  }
  pose(side, p) { if (Array.isArray(p) && p.length === 4 && p.every((v) => Number.isFinite(v) && Math.abs(v) < 1000)) send(this.seats[other(side)]?.ws, { t: 'pose', p }); }

  flush() {
    // Iedere speler krijgt zijn eigen versie: het geld van de ander wordt nooit verstuurd.
    const now = Date.now(), clock = now - this.clockAt > 1500; if (clock) this.clockAt = now;
    for (const s of SIDES) {
      const ws = this.seats[s]?.ws; if (!ws) continue;
      const d = diff(this.sent[s], this.game.sections(s)); if (d || clock) send(ws, { t: 'state', d: d ?? {}, now: this.game.now, run: this.running });
    }
  }

  tick(dt) {
    const now = Date.now();
    if (this.running && this.playing) this.game.tick(dt);
    this.flush();
    for (const s of SIDES) {
      const seat = this.seats[s]; if (!seat || seat.ws || now - seat.left < HOLD_MS) continue;
      if (this.playing) return this.close('Je tegenstander is vertrokken. Het spel is voorbij.');
      this.seats[s] = null; Object.assign(this.game.players[s], { joined: false, name: '', ready: false });
    }
    if (SIDES.some((s) => this.seats[s]?.ws)) this.emptySince = now; else if (now - this.emptySince > HOLD_MS) this.close('');
  }
  close(m) { this.closed = true; this.broadcast({ t: 'closed', m }); for (const s of SIDES) if (this.seats[s]?.ws) this.seats[s].ws.seat = null; }
}

export const send = (ws, m) => { if (ws?.readyState === 1) ws.send(JSON.stringify(m)); };

export class Rooms {
  constructor(max = 300) { this.map = new Map(); this.max = max; }
  create(fixed) {
    if (this.map.size >= this.max) return null;
    let code = fixed; if (!code) do code = randomCode(); while (this.map.has(code));
    const r = new Room(code); this.map.set(code, r); return r;
  }
  get(code) { return typeof code === 'string' ? this.map.get(code.toUpperCase()) : undefined; }
  tick(dt) { for (const [c, r] of this.map) { try { r.tick(dt); } catch (e) { console.error(`Kamer ${c} gestopt:`, e); r.close('Er ging iets mis in deze kamer.'); } if (r.closed) this.map.delete(c); } }
}

/** Verwerk één bericht van een speler; `ws` is een WebSocket of iets met dezelfde vorm. */
export function handle(rooms, ws, raw) {
  let m; try { m = JSON.parse(raw); } catch { return; }
  if (!m || typeof m !== 'object') return;
  if (m.t === 'ping') return send(ws, { t: 'pong' });
  if (m.t === 'create' || m.t === 'join') {
    if (ws.seat) return;
    const room = m.t === 'create' ? rooms.create() : rooms.get(m.code);
    if (!room) return send(ws, { t: 'error', m: m.t === 'create' ? 'De server is vol. Probeer het later nog eens.' : 'Deze kamer bestaat niet (meer).' });
    const err = room.join(ws, m.name, typeof m.token === 'string' ? m.token : null); if (err) send(ws, { t: 'error', m: err });
  } else if (ws.seat && m.t === 'act') ws.seat.room.act(ws.seat.side, m.a);
  else if (ws.seat && m.t === 'pose') ws.seat.room.pose(ws.seat.side, m.p);
  else if (ws.seat && m.t === 'leave') { const { room } = ws.seat; if (room.playing) room.close('De andere speler heeft het spel verlaten.'); else { room.leave(ws.seat.side, ws); ws.seat = null; } }
}
