// Talks to the server: plain requests for playing, and a live connection for who is racing.
const post = async (path, body) => {
  let r, d; try { r = await fetch('/api/' + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }); d = await r.json(); }
  catch { throw Error('Can’t reach the server. Check your connection and try again.'); }
  if (!r.ok) throw Error(d.error || 'Something went wrong'); return d;
};

export function live(on) {
  let ws, mine = null, race = null, tries = 0, sent = 0;
  const say = m => { if (ws?.readyState === 1) ws.send(JSON.stringify(m)); };
  const refresh = async () => { const r = await fetch('/api/state', { cache: 'no-store' }); if (!r.ok) throw Error('state'); on.state(await r.json()); };
  const connect = () => {
    ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/api/ws`);
    ws.onopen = () => { tries = 0; refresh().catch(() => {}); if (race) say({ t: 'race', prize: race }); };
    ws.onmessage = e => { const m = JSON.parse(e.data); if (m.t === 'hi') mine = m.id; else if (m.t === 'state') on.state(m); else if (m.t === 'racing') on.racing(m.racing); else if (m.t === 'rivals' && m.race === race) on.rivals(m.list.filter(r => r.id !== mine)); };
    ws.onclose = () => setTimeout(connect, Math.min(15000, 600 * 2 ** tries++) * (.7 + Math.random() * .6));
  };
  refresh().catch(on.down); connect();
  return {
    start: prize => post('start', { prize }), finish: (attempt, proof) => post('finish', { attempt, proof }), refresh,
    leave: () => post('leave', {}),
    race(id) { race = id; sent = 0; say({ t: 'race', prize: id }); },
    progress(v) { const t = performance.now(); if (t - sent > 500) { sent = t; say({ t: 'p', v }); } },
  };
}
