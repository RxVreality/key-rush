// The rules of all twelve locks. The server uses this file to make each challenge and to
// replay the finished attempt; the page uses the same functions to draw it while you play.

export const KINDS = {
  mash:   { name: 'Button masher', how: 'Tap the big button, or the A key, as fast as you can. The bar leaks, so keep going until it is full.', min: 3000, par: 11 },
  sweet:  { name: 'Sweet spot', how: 'Stop the needle in the green. Three hits open the lock. A miss knocks you back one.', min: 1300, par: 10 },
  sudoku: { name: 'Almost-done sudoku', how: 'One number is missing from each row. Fill all nine. Every row, column and box needs 1 to 9 once.', min: 5000, par: 34 },
  sneak:  { name: 'Red light, green light', how: 'Hold to sneak while the guard looks away. Let go before it turns round, or you slide back to the last marker.', min: 7000, par: 17 },
  safe:   { name: 'Safe cracker', how: 'Turn the dial and watch the heat. Rest on the hottest number until the pin drops. Three pins open it.', min: 3500, par: 18 },
  combo:  { name: 'Combo codes', how: 'Enter each row of arrows in order. One wrong arrow restarts that row.', min: 1800, par: 13 },
  simon:  { name: 'Copy the pattern', how: 'Watch the pads light up, then repeat the order. It grows from three to six.', min: 7000, par: 25 },
  wires:  { name: 'Wire it up', how: 'Drag each wire to its match on the other side, or tap one end and then the other. Two panels to fix.', min: 2500, par: 14 },
  shoot:  { name: 'Zombie gallery', how: 'Tap zombies as they pop up. Get to 15. Hitting the cat costs you two.', min: 5000, par: 14 },
  pipes:  { name: 'Route the power', how: 'Tap tiles to turn them until the current runs from the left plug to the right one.', min: 2000, par: 22 },
  memory: { name: 'Matching pairs', how: 'Flip two cards at a time and find all six pairs.', min: 3000, par: 27 },
  crank:  { name: 'Crank the dynamo', how: 'Grab the handle and spin it in circles. Charge leaks away if you slow down.', min: 3000, par: 13 },
};

const int = (r, n) => Math.floor(r() * n);
const mix = (r, a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = int(r, i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const upTo = n => [...Array(n).keys()];

// ---- making a challenge ----
const makers = {
  mash: () => ({ gain: 2.2, drain: 5 }),
  crank: () => ({ gain: 1.8, drain: 5 }),
  sweet: r => ({ rounds: [[2500, .2], [2100, .16], [1800, .13]].map(([period, w]) => { const a = .12 + r() * (.76 - w); return { period, a, b: a + w }; }) }),
  sudoku(r) {
    const line = () => mix(r, [0, 1, 2]).flatMap(b => mix(r, [0, 1, 2]).map(i => b * 3 + i));
    const rows = line(), cols = line(), d = mix(r, [1, 2, 3, 4, 5, 6, 7, 8, 9]);
    const grid = rows.flatMap(y => cols.map(x => d[(y * 3 + Math.floor(y / 3) + x) % 9]));
    for (let y = 0; y < 9; y++) grid[y * 9 + int(r, 9)] = 0;
    return { grid };
  },
  sneak(r) {
    const looks = []; let t = 0;
    for (let i = 0; i < 24; i++) { t += 1500 + r() * 1900; const s = Math.round(t); t += 1000 + r() * 900; looks.push([s, Math.round(t)]); }
    return { looks, cycle: Math.round(t + 900), need: 7200, warn: 550, grace: 160 };
  },
  safe(r) {
    const combo = []; let at = 0;
    while (combo.length < 3) { const n = int(r, 40); if (ring(n, at) > 6) { combo.push(n); at = n; } }
    return { combo };
  },
  combo: r => ({ rows: [4, 5, 6, 7].map(n => upTo(n).map(() => int(r, 4))) }),
  simon(r) { const seq = []; while (seq.length < 6) { const n = int(r, 4); if (n !== seq.at(-1) || r() < .25) seq.push(n); } return { seq, from: 3 }; },
  wires: r => ({ boards: [0, 1].map(() => ({ left: mix(r, upTo(5)), right: mix(r, upTo(5)) })) }),
  shoot(r) {
    const pops = []; let t = 500, recent = [];
    for (let i = 0; i < 90; i++) {
      let slot; do slot = int(r, 9); while (recent.includes(slot));
      recent = [...recent, slot].slice(-4);
      pops.push([Math.round(t), slot, 1250, i > 2 && r() < .24 ? 1 : 0]); t += 430 + r() * 160;
    }
    return { pops, cycle: Math.round(t + 1300), need: 15 };
  },
  pipes(r) {
    const N = 5, tiles = upTo(25).map(() => 0); let y = int(r, N); const a = y; let len = 0;
    const put = (x, y, m) => { tiles[y * N + x] = m; len++; };
    for (let x = 0; x < N; x++) {
      const to = int(r, N); let come = 8;
      while (y !== to) { const go = to > y ? 4 : 1; put(x, y, come | go); come = go === 4 ? 1 : 4; y += to > y ? 1 : -1; }
      put(x, y, come | 2);
    }
    const ch = { n: N, a, b: y, len, tiles: [] };
    do ch.tiles = tiles.map(m => turn(m || (r() < .5 ? 5 : 3), int(r, 4))); while (flow(ch, upTo(25).map(() => 0)).lit.size > 2);
    return ch;
  },
  memory: r => ({ deck: mix(r, [...upTo(6), ...upTo(6)]) }),
};
export const make = (kind, r = Math.random) => makers[kind](r);

// ---- playing it forward ----
export const ring = (a, b) => { const d = Math.abs(a - b) % 40; return Math.min(d, 40 - d); };
export const turn = (m, k) => ((m << k) | (m >> (4 - k))) & 15;
export const needle = (t, period) => .5 - .5 * Math.cos(2 * Math.PI * Math.max(0, t) / period);

export function level(ch, ticks, now) {
  let v = 0, last = 0;
  for (const t of ticks) { v = Math.max(0, v - ch.drain * (t - last) / 1000) + ch.gain; last = t; if (v >= 100) return 100; }
  return Math.max(0, v - ch.drain * Math.max(0, now - last) / 1000);
}
export function sweet(ch, taps) {
  let r = 0, from = 0, last = null;
  for (const t of taps) {
    if (t < from) continue;
    const z = ch.rounds[r], p = needle(t - from, z.period), hit = p >= z.a && p <= z.b;
    last = { p, hit, zone: z }; r = hit ? r + 1 : Math.max(0, r - 1); from = t + 650;
    if (r === ch.rounds.length) break;
  }
  return { r, from, last, done: r === ch.rounds.length };
}
export function seenAt(ch, a, b) { // first moment in [a,b] the guard sees you, or null
  for (let k = Math.floor(a / ch.cycle); k <= Math.floor(b / ch.cycle); k++)
    for (const [s, e] of ch.looks) { const S = s + k * ch.cycle + ch.grace, E = e + k * ch.cycle; if (E > a && S < b) return Math.max(S, a); }
  return null;
}
export function sneak(ch, holds) {
  let p = 0, caught = false;
  for (const [a, b] of holds) {
    const c = seenAt(ch, a, b); caught = c !== null;
    p += ((caught ? c : b) - a) / ch.need;
    if (p >= 1) return { p: 1, caught: false, done: true };
    if (caught) p = Math.floor(p * 4 + 1e-9) / 4;
  }
  return { p, caught, done: false };
}
export function popAt(ch, t, slot, gone) {
  const k = Math.floor(t / ch.cycle), m = t - k * ch.cycle;
  const i = ch.pops.findIndex((p, i) => p[1] === slot && m >= p[0] && m < p[0] + p[2] && !gone.has(k * ch.pops.length + i));
  return i < 0 ? null : k * ch.pops.length + i;
}
export function shoot(ch, shots) {
  let s = 0; const gone = new Set();
  for (const [t, slot] of shots) {
    const i = popAt(ch, t, slot, gone); if (i === null) continue;
    gone.add(i); s = ch.pops[i % ch.pops.length][3] ? Math.max(0, s - 2) : s + 1;
    if (s >= ch.need) break;
  }
  return { s, gone, done: s >= ch.need };
}
export function flow(ch, rots) {
  const n = ch.n, at = i => turn(ch.tiles[i], rots[i] & 3), lit = new Set(), todo = [];
  if (at(ch.a * n) & 8) { todo.push(ch.a * n); lit.add(ch.a * n); }
  while (todo.length) {
    const i = todo.pop(), x = i % n, y = (i - x) / n;
    for (const [bit, dx, dy, back] of [[1, 0, -1, 4], [2, 1, 0, 8], [4, 0, 1, 1], [8, -1, 0, 2]]) {
      const X = x + dx, Y = y + dy, j = Y * n + X;
      if (at(i) & bit && X >= 0 && X < n && Y >= 0 && Y < n && at(j) & back && !lit.has(j)) { lit.add(j); todo.push(j); }
    }
  }
  const end = ch.b * n + n - 1;
  return { lit, done: lit.has(end) && !!(at(end) & 2) };
}
export function clashes(grid, i) { // does cell i repeat in its row, column or box?
  const v = grid[i], y = Math.floor(i / 9), x = i % 9;
  return !!v && grid.some((w, j) => j !== i && w === v && (Math.floor(j / 9) === y || j % 9 === x || (Math.floor(j / 27) === Math.floor(i / 27) && Math.floor(x / 3) === Math.floor((j % 9) / 3))));
}

// ---- checking a finished attempt (server) ----
const num = n => typeof n === 'number' && Number.isFinite(n) && n >= 0;
const rising = a => a.every((t, i) => num(t) && (!i || t >= a[i - 1]));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const paced = (a, perSec) => a.every((t, i) => i < perSec || t - a[i - perSec] >= 1000); // nobody taps this fast by hand
const checks = {
  mash: (ch, p, ms) => rising(p) && p.at(-1) <= ms && paced(p, 26) && level(ch, p, 0) >= 100,
  crank: (ch, p, ms) => rising(p) && p.at(-1) <= ms && paced(p, 26) && level(ch, p, 0) >= 100,
  sweet: (ch, p, ms) => rising(p) && p.at(-1) <= ms && sweet(ch, p).done,
  sudoku: (ch, p) => p.length === 81 && p.every((v, i) => Number.isInteger(v) && v >= 1 && v <= 9 && (!ch.grid[i] || ch.grid[i] === v)) && !p.some((_, i) => clashes(p, i)),
  sneak: (ch, p, ms) => p.every(h => Array.isArray(h) && h.length === 2) && rising(p.flat()) && p.at(-1)[1] <= ms && sneak(ch, p).done,
  safe: (ch, p) => same(p, ch.combo),
  combo: (ch, p) => same(p, ch.rows.flat()),
  simon: (ch, p) => same(p, ch.seq),
  wires: (ch, p) => p.length === 2 && ch.boards.every((b, i) => Array.isArray(p[i]) && p[i].length === 5 && b.left.every((c, y) => b.right[p[i][y]] === c)),
  shoot: (ch, p, ms) => p.every(s => Array.isArray(s) && s.length === 2 && num(s[1])) && rising(p.map(s => s[0])) && p.at(-1)[0] <= ms && paced(p.map(s => s[0]), 14) && shoot(ch, p).done,
  pipes: (ch, p) => p.length === ch.tiles.length && p.every(Number.isInteger) && flow(ch, p).done,
  memory(ch, p, ms) {
    const got = new Set();
    for (const m of p) { if (!Array.isArray(m)) return false; const [i, j] = m; if (i !== j && ch.deck[i] !== undefined && ch.deck[i] === ch.deck[j]) got.add(i).add(j); }
    return got.size === ch.deck.length && p.length * 300 <= ms;
  },
};
export function check(kind, ch, proof, ms) {
  try { return ms >= KINDS[kind].min && Array.isArray(proof) && proof.length > 0 && proof.length < 4000 && checks[kind](ch, proof, ms + 250) === true; }
  catch { return false; }
}
