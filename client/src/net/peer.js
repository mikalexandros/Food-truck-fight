import { Peer } from 'peerjs';
import { Rooms, handle, randomCode } from '@shared/net/room.js';

/**
 * Spelen zonder eigen server (GitHub Pages): de browser van wie de kamer maakt draait de spelregels,
 * de ander verbindt er rechtstreeks mee via WebRTC. De gratis PeerJS-dienst brengt ze alleen met elkaar in contact.
 */
export const PEER = import.meta.env.MODE === 'github';
const ID = (code) => `truck-tegen-truck-${code}`, QUIET = 15000;
const OPTIONS = import.meta.env.VITE_PEER_PORT ? { host: 'localhost', port: Number(import.meta.env.VITE_PEER_PORT), path: '/' } : {};
let host = null; // { code, rooms } als deze browser de kamer draait

/** Net genoeg WebSocket voor OnlineSession. */
class Socket extends EventTarget {
  constructor() { super(); this.readyState = 0; }
  opened() { this.readyState = 1; this.onopen?.(); }
  message(data) { if (this.readyState < 2) this.onmessage?.({ data }); }
  send(s) { if (this.readyState === 1) this.push(s); }
  close(code = 1000) { if (this.readyState === 3) return; this.readyState = 3; this.drop?.(code); const e = Object.assign(new Event('close'), { code }); this.onclose?.(e); this.dispatchEvent(e); }
}

export function peerSocket(hello) {
  const s = new Socket();
  if (hello.t === 'create') startHost(hello, s);
  else if (host && host.code === hello.code) queueMicrotask(() => attachLocal(s));
  else joinHost(hello.code.toUpperCase(), s);
  return s;
}

/* ---------- de kamer draaien ---------- */
function startHost(hello, s, tries = 0) {
  const code = randomCode(), peer = new Peer(ID(code), OPTIONS); let ready = false;
  peer.on('open', () => {
    if (ready) return; ready = true;
    const rooms = new Rooms(); rooms.create(code); host = { code, rooms };
    let last = performance.now();
    ticker(() => { const now = performance.now(); let dt = Math.min(3, (now - last) / 1000); last = now; for (; dt > 0; dt -= 0.05) rooms.tick(Math.min(dt, 0.05)); });
    addEventListener('beforeunload', (e) => { if (rooms.get(code)?.playing) e.preventDefault(); });
    Object.assign(hello, { t: 'join', code }); attachLocal(s);
  });
  peer.on('connection', (c) => c.on('open', () => attachRemote(c)));
  peer.on('disconnected', () => { if (!peer.destroyed) setTimeout(() => { if (!peer.destroyed && peer.disconnected) peer.reconnect(); }, 2000); });
  peer.on('error', (e) => { if (ready) return; peer.destroy(); if (e.type === 'unavailable-id' && tries < 5) startHost(hello, s, tries + 1); else s.close(1006); });
}

/** De maker van de kamer speelt mee zonder netwerk ertussen. */
function attachLocal(s) {
  const ws = { readyState: 1, seat: null, send: (d) => queueMicrotask(() => s.message(d)), close: (code) => s.close(code) };
  s.push = (d) => queueMicrotask(() => handle(host.rooms, ws, d));
  s.drop = () => { ws.readyState = 3; ws.seat?.room.leave(ws.seat.side, ws); };
  s.opened();
}
function attachRemote(c) {
  let heard = Date.now();
  const ws = { readyState: 1, seat: null, send: (d) => { if (c.open) c.send(d); }, close: (code) => { ws.send(JSON.stringify({ t: 'bye', code })); setTimeout(() => c.close(), 300); } };
  const gone = () => { if (ws.readyState === 3) return; ws.readyState = 3; clearInterval(watch); ws.seat?.room.leave(ws.seat.side, ws); };
  const watch = setInterval(() => { if (Date.now() - heard > QUIET) { gone(); c.close(); } }, 2000);
  c.on('data', (d) => { heard = Date.now(); if (typeof d === 'string' && d.length <= 4096 && ws.readyState === 1) handle(host.rooms, ws, d); });
  c.on('close', gone); c.on('error', gone);
}

/* ---------- meedoen ---------- */
function joinHost(code, s) {
  const peer = new Peer(OPTIONS); let heard = Date.now(), beat;
  s.drop = () => { clearInterval(beat); setTimeout(() => peer.destroy(), 200); };
  const limit = setTimeout(() => { if (s.readyState === 0) s.close(1006); }, 20000);
  peer.on('open', () => {
    const c = peer.connect(ID(code), { reliable: true }); s.push = (d) => { if (c.open) c.send(d); };
    c.on('open', () => { clearTimeout(limit); heard = Date.now(); s.opened(); beat = setInterval(() => { s.send('{"t":"ping"}'); if (Date.now() - heard > QUIET) s.close(1006); }, 3000); });
    c.on('data', (d) => { heard = Date.now(); if (d.startsWith('{"t":"bye"')) s.close(JSON.parse(d).code); else s.message(d); });
    c.on('close', () => s.close(1006));
  });
  peer.on('error', (e) => { if (e.type === 'peer-unavailable') s.message(JSON.stringify({ t: 'error', m: 'Deze kamer bestaat niet (meer). Staat het spel van de ander nog open?' })); if (s.readyState !== 1) s.close(1006); });
}

/** Klok in een worker: die loopt door als het tabblad van de kamer op de achtergrond staat. */
function ticker(fn) { const w = new Worker(URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 50)'], { type: 'text/javascript' }))); w.onmessage = fn; }
