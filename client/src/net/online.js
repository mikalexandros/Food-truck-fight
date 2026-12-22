import { Session } from './session.js';
import { PEER, peerSocket } from './peer.js';

const connect = (hello) => (PEER ? peerSocket(hello) : new WebSocket(serverUrl()));

/** Adres van de spelserver: instelbaar bij het bouwen (GitHub Pages), anders dezelfde host. */
export function serverUrl() {
  const set = import.meta.env.VITE_SERVER_URL?.trim();
  if (set) return `${set.replace(/^http/, 'ws').replace(/\/+$/, '').replace(/\/ws$/, '')}/ws`;
  return `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`;
}

/**
 * Verbinding met een kamer op de server. Verbindt vanzelf opnieuw als het netwerk wegvalt.
 * `open()` lukt zodra de server je een plek en de spelstand heeft gegeven.
 */
export class OnlineSession extends Session {
  static open(hello, onStatus = () => {}) {
    return new Promise((resolve, reject) => {
      const began = Date.now(); let slow = setTimeout(() => onStatus(PEER ? 'Nog even geduld, we zoeken verbinding…' : 'De server wordt wakker. Dit duurt soms een minuut…'), 2500);
      const attempt = () => {
        const ws = connect(hello); let settled = false, session = null;
        ws.onopen = () => ws.send(JSON.stringify(hello));
        ws.onmessage = (e) => {
          const m = JSON.parse(e.data);
          if (m.t === 'error') { settled = true; clearTimeout(slow); ws.onclose = null; ws.close(); reject(new Error(m.m)); }
          else if (m.t === 'welcome') { session = new OnlineSession(m); session.bind(ws); }
          if (session && m.t !== 'welcome') { session.receive(m); if (m.t === 'state' && !settled) { settled = true; clearTimeout(slow); resolve(session); } }
        };
        ws.onclose = () => { if (settled) return; if (Date.now() - began > 90000) { clearTimeout(slow); reject(new Error(PEER ? 'Geen verbinding. Probeer het zo nog eens, of gebruik een ander netwerk.' : 'De server is niet bereikbaar. Probeer het zo nog eens.')); } else setTimeout(attempt, 1500); };
      };
      attempt();
    });
  }

  constructor({ side, code, token }) {
    super(side); this.code = code; this.token = token; this.room = { online: { red: true, blue: true }, run: true }; this.connected = true; this.lastPose = 0; this.poseKey = '';
    sessionStorage.setItem('ttt.seat', JSON.stringify({ code, token }));
    this.beat = setInterval(() => this.raw({ t: 'ping' }), 20000); // houdt een gratis server wakker
  }

  bind(ws) {
    this.ws = ws; this.connected = true;
    ws.addEventListener('close', (e) => { if (this.ws !== ws || this.over) return; if (e.code === 4001) return this.end('Het spel is in een ander venster geopend.'); this.connected = false; this.fire('room', this.room); this.retry(Date.now()); });
  }
  retry(since) {
    if (this.over) return;
    if (Date.now() - since > 120000) return this.end('De verbinding met de server is weg.');
    const hello = { t: 'join', code: this.code, token: this.token }, ws = connect(hello); let ok = false;
    ws.onopen = () => ws.send(JSON.stringify(hello));
    ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.t === 'error') { ok = true; ws.onclose = null; ws.close(); this.end(m.m); } else if (m.t === 'welcome') { ok = true; if (m.side !== this.side) return this.end('Je plek is ingenomen.'); this.token = m.token; this.bind(ws); } else if (ok && !this.over) this.receive(m); };
    ws.onclose = () => { if (!ok) setTimeout(() => this.retry(since), 1200); };
  }

  receive(m) {
    if (m.t === 'state') { if (m.full) this.store.c.clear(); this.setClock(m.now, m.run); if (Object.keys(m.d).length) this.patch(m.d); }
    else if (m.t === 'ev') this.fire('event', m.e);
    else if (m.t === 'refuse') this.fire('refuse', m.m);
    else if (m.t === 'pose') this.poses[this.side === 'red' ? 'blue' : 'red'] = { x: m.p[0], y: m.p[1], z: m.p[2], yaw: m.p[3] };
    else if (m.t === 'room') { this.room = m; this.setClock(m.now, m.run); this.fire('room', m); }
    else if (m.t === 'closed') this.end(m.m);
  }
  end(message) { if (this.over) return; this.over = message || 'Het spel is afgelopen.'; clearInterval(this.beat); sessionStorage.removeItem('ttt.seat'); this.ws?.close(); this.fire('room', this.room); }

  raw(m) { if (this.ws.readyState === 1) this.ws.send(JSON.stringify(m)); }
  send(a) { this.raw({ t: 'act', a }); }
  leave() { this.raw({ t: 'leave' }); this.over = 'x'; clearInterval(this.beat); sessionStorage.removeItem('ttt.seat'); }
  pose(p, yaw) {
    const t = performance.now(); if (t - this.lastPose < 80) return;
    const v = [p.x, p.y, p.z, yaw].map((n) => Math.round(n * 100) / 100), k = v.join(); if (k === this.poseKey) return;
    this.lastPose = t; this.poseKey = k; this.raw({ t: 'pose', p: v });
  }
}
