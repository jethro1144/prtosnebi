// How the computers reach each other. Both kinds have the same face:
//   on: ready(), join(id), leave(id), text(id, object), data(id, ArrayBuffer), fail(reason)
//   text(id, object) is sure to arrive and in order; data(id, bytes) is fast and may get lost. For a guest the host is always id 0.
import { Peer } from 'peerjs';
const NET = { debug: 0, config: { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }] } }, PRE = 'prtosnebi-1-';
const LET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const newCode = () => [...crypto.getRandomValues(new Uint8Array(6))].map((b) => LET[b & 31]).join('');
export const cleanCode = (s) => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);

// through the internet: the browsers talk straight to each other, the public PeerJS service only introduces them
export class PeerLink {
  constructor(code, on = {}) { this.code = code; this.on = on; this.C = new Map(); this.n = 0; this.gen = 0; this.peers = []; this.moves = true; }
  id(gen) { return PRE + this.code + (gen ? '-' + gen : ''); }
  // the host waits under the code of the room
  host(gen = 0) {
    this.isHost = true; const p = new Peer(this.id(gen), NET); this.peers.push(p); this.keep(p); p.on('open', () => { if (this.off) return; if (!this.up) { this.up = true; this.on.ready?.(); } }); p.on('connection', (c) => this.take(c, ++this.n));
    p.on('error', (e) => { if (this.off) return; if (e.type === 'unavailable-id') { p.destroy(); this.peers = this.peers.filter((x) => x !== p); if (gen === 0 && this.up) setTimeout(() => this.off || this.host(0), 5000); else if (!this.up) this.on.fail?.('taken'); } else if (!this.up && ['network', 'server-error', 'socket-error', 'socket-closed'].includes(e.type)) this.on.fail?.('service'); else if (e.type === 'browser-incompatible') this.on.fail?.('browser'); });
  }
  // a guest becomes the host
  over(gen) { this.C.clear(); for (const p of this.peers) p.destroy(); this.peers = []; this.up = false; this.host(gen); }
  // the introduction service may drop an idle host: come back, so that friends can still find the room
  keep(p) { p.on('disconnected', () => { if (!this.off && !p.destroyed) setTimeout(() => { if (!this.off && !p.destroyed && p.disconnected) p.reconnect(); }, 1500); }); }
  join(gen = 0, wait = 14000) {
    this.isHost = false; for (const p of this.peers) p.destroy(); this.C.clear(); const p = new Peer(NET); this.peers = [p]; let done = false; const fail = (w) => { if (done || this.off) return; done = true; p.destroy(); this.on.fail?.(w); }, T = setTimeout(() => fail(this.found ? 'network' : 'service'), wait); this.keep(p); this.found = false;
    p.on('open', () => { this.found = true; const c = p.connect(this.id(gen), { reliable: true, serialization: 'raw' }); this.take(c, 0, () => { done = true; clearTimeout(T); this.on.ready?.(); }); }); p.on('error', (e) => { if (e.type === 'peer-unavailable') fail('room'); else if (e.type === 'browser-incompatible') fail('browser'); else if (!this.found) fail('service'); });
  }
  take(c, id, open) {
    c.on('open', () => {
      if (this.off) return c.close(); const f = c.peerConnection.createDataChannel('fast', { negotiated: true, id: 100, ordered: false, maxRetransmits: 0 }); f.binaryType = 'arraybuffer'; f.onmessage = (e) => this.on.data?.(id, e.data); this.C.set(id, { c, f }); open?.(); if (id) this.on.join?.(id);
      c.on('data', (d) => { let o; try { o = JSON.parse(d); } catch { return; } this.on.text?.(id, o); });
    }); const gone = () => { if (this.C.get(id)?.c === c) { this.C.delete(id); if (!this.off) this.on.leave?.(id); } }; c.on('close', gone); c.on('error', () => {}); c.on('iceStateChanged', (s) => { if (s === 'failed' || s === 'closed') gone(); });
  }
  text(id, o) { const x = this.C.get(id); if (x && x.c.open) x.c.send(JSON.stringify(o)); }
  data(id, b) { const f = this.C.get(id)?.f; if (f && f.readyState === 'open' && f.bufferedAmount < 60000) f.send(b); }
  drop(id) { const x = this.C.get(id); this.C.delete(id); x?.c.close(); }
  close() { this.off = true; for (const [, x] of this.C) x.c.close(); for (const p of this.peers) p.destroy(); this.C.clear(); }
}

// in a local network: a small program on the host's computer (lan/server.cs) passes the messages on. Frames: [who][0 text | 1 bytes][...]
const enc = new TextEncoder(), dec = new TextDecoder();
export class LanLink {
  constructor(on = {}) { this.on = on; this.moves = false; this.C = new Set(); }
  host() { this.isHost = true; this.go('host'); } join() { this.isHost = false; this.go('join'); }
  go(how) {
    const w = this.w = new WebSocket(`ws://${location.host}/ws?${how}`); w.binaryType = 'arraybuffer'; w.onopen = () => { this.up = true; if (how === 'join') this.C.add(0); this.on.ready?.(); }; w.onclose = (e) => { if (this.off) return; if (!this.up || e.code >= 4000) this.on.fail?.(e.code === 4004 ? 'room' : e.code === 4001 ? 'taken' : 'service'); else for (const id of [...this.C]) { this.C.delete(id); this.on.leave?.(id); } if (this.up && this.isHost) this.on.fail?.('service'); };
    w.onmessage = (e) => { const u = new Uint8Array(e.data); let id = 0, k = 0; if (this.isHost) { id = u[0]; k = 1; if (!id) { if (u[1] === 1) { this.C.add(u[2]); this.on.join?.(u[2]); } else if (this.C.delete(u[2])) this.on.leave?.(u[2]); return; } } if (u[k] === 1) this.on.data?.(id, e.data.slice(k + 1)); else { let o; try { o = JSON.parse(dec.decode(u.subarray(k + 1))); } catch { return; } this.on.text?.(id, o); } };
  }
  put(id, kind, b) { if (this.w?.readyState !== 1 || kind && this.w.bufferedAmount > 60000) return; const h = this.isHost ? 1 : 0, u = new Uint8Array(b.length + 1 + h); if (h) u[0] = id; u[h] = kind; u.set(b, 1 + h); this.w.send(u); }
  text(id, o) { this.put(id, 0, enc.encode(JSON.stringify(o))); } data(id, b) { this.put(id, 1, new Uint8Array(b)); }
  drop(id) { this.C.delete(id); if (this.w?.readyState === 1) this.w.send(new Uint8Array([0, 3, id])); }
  close() { this.off = true; this.w?.close(); }
}
