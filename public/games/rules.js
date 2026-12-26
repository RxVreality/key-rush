// The rules of all twelve games. Every game is a small simulation that moves 60 steps a second.
// The page runs it while you play and records what you pressed on which step. The server runs the same
// steps again with those presses, so the only way to finish a game is to really play it through.
//
// Only whole steps and plain sums are used here (no sin or cos), so every browser and the server agree exactly.

export const RATE = 60, stepAt = ms => Math.floor(ms * RATE / 1000);

// `floor` is the soonest a box will open, in seconds. Finishing sooner is fine, it just waits. `par` is a good time to chase when you're racing alone.
export const KINDS = {
  snake: { name: 'Snake', how: 'Eat ten berries. The edges wrap around. Biting your own tail costs you two.', keys: 'Swipe, use the pad, or press the arrow keys.', floor: 9, par: 13 },
  reel:  { name: 'Reel it in', how: 'Keep the fish inside your green bar until the line is full.', keys: 'Hold to go up and let go to drop. The space bar works too.', floor: 8, par: 11 },
  stack: { name: 'Stack them up', how: 'Drop each crate on the one below. Whatever hangs over gets cut off. Stack ten.', keys: 'Tap anywhere, or press the space bar.', floor: 9, par: 13 },
  cross: { name: 'Over and back', how: 'Cross the road, grab the key and bring it home. If a car hits you, you go back to the last kerb.', keys: 'Use the pad, or the arrow keys.', floor: 9, par: 15 },
  beat:  { name: 'On the beat', how: 'Hit each note as it reaches the line. You need 22. A wrong tap takes one away.', keys: 'Tap the three pads, or press the left, down and right arrow keys.', floor: 9, par: 12 },
  run:   { name: 'Run for it', how: 'Jump the crates and reach the flag. Tripping sends you back a few steps.', keys: 'Tap anywhere, or press the space bar.', floor: 11, par: 15 },
  rings: { name: 'Mind the gap', how: 'Hop inward when the gap comes round to the top. A bump knocks you back out one ring.', keys: 'Tap anywhere, or press the space bar.', floor: 8, par: 10 },
  count: { name: 'Count to twenty', how: 'Tap the numbers in order from 1 to 20. A wrong one freezes the board for a moment.', keys: 'Tap or click.', floor: 10, par: 17 },
  slot:  { name: 'Slot cars', how: 'Three laps. Ease off before the corners, or you’ll spin off the track.', keys: 'Hold to speed up and let go to slow down. The space bar works too.', floor: 9, par: 15 },
  path:  { name: 'Remember the path', how: 'Watch the tiles light up, then walk the same path from bottom to top. Three paths.', keys: 'Tap the tiles.', floor: 11, par: 18 },
  tiles: { name: 'Watch your step', how: 'Get onto a tile that matches the sign before all the others drop. Falling costs you one. Get twelve right.', keys: 'Swipe, use the pad, or press the arrow keys.', floor: 9, par: 12 },
  flags: { name: 'Copy the flags', how: 'When a flag goes up, press the same one, quickly. If both go up, don’t press anything. Get 14 right.', keys: 'Tap the two flags, or press the left and right arrow keys.', floor: 9, par: 15 },
};

const int = (r, n) => Math.floor(r() * n), upTo = n => [...Array(n).keys()];
const mix = (r, a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = int(r, i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), sum = a => a.reduce((x, y) => x + y, 0);
export const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0]; // up, right, down, left

// Each game: make(r) deals a round, start(ch) sets it up, input(ch, s, v) is one press, step(ch, s) is one tick, far(ch, s) is how far along you are (0 to 1).
// In every state: k is the step number, good and bad count what went right and wrong (for sounds), done means finished.
export const GAMES = {
  snake: {
    make: r => ({ n: 13, need: 10, food: upTo(300).map(() => int(r, 169)) }),
    start(ch) { const s = { body: [84, 83, 82], dir: 1, q: [], at: 0, got: 0 }; feed(ch, s); return s; },
    input(ch, s, v) { if (v >= 0 && v < 4 && s.q.length < 3) s.q.push(v); },
    step(ch, s) {
      if (!s.k || s.k % 7) return; const n = ch.n;
      while (s.q.length) { const d = s.q.shift(); if (d % 2 !== s.dir % 2) { s.dir = d; break; } }
      const h = s.body[0], to = (Math.floor(h / n) + DY[s.dir] + n) % n * n + (h % n + DX[s.dir] + n) % n, ate = to === s.food;
      if (!ate) s.body.pop();
      if (s.body.includes(to)) { s.bad++; s.got = Math.max(0, s.got - 2); s.body = [84, 83, 82]; s.dir = 1; s.q = []; if (s.body.includes(s.food)) feed(ch, s); return; }
      s.body.unshift(to); if (ate) { s.good++; s.got++; feed(ch, s); if (s.got >= ch.need) s.done = true; }
    },
    far: (ch, s) => s.got / ch.need,
  },

  reel: {
    make(r) { // where the fish goes: [step, height] points, with an eased glide between them
      const pts = [[0, 420]]; let t = 0, y = 420;
      while (t < 5400) { const d = 30 + int(r, 44), far = 100 + int(r, d * 7 - 100), up = y < 200 ? 1 : y > 800 ? -1 : r() < .5 ? 1 : -1; t += d; y = clamp(y + up * far, 60, 940); pts.push([t, y]); }
      pts.push([t + 80, 420]); return { pts, bar: 230, up: .56, down: .5, win: 16, lose: 12, need: 10000 };
    },
    start: () => ({ y: 200, v: 0, hold: 0, fill: 2500, i: 0 }),
    input(ch, s, v) { s.hold = v ? 1 : 0; },
    step(ch, s) {
      const half = ch.bar / 2; s.v = clamp(s.v + (s.hold ? ch.up : -ch.down), -13, 13); s.y += s.v;
      if (s.y < half) { s.y = half; s.v = s.v < -3 ? -s.v * .4 : 0; } if (s.y > 1000 - half) { s.y = 1000 - half; s.v = 0; }
      const was = s.on; s.on = Math.abs(fishAt(ch, s.k) - s.y) <= half; if (was && !s.on) s.bad++;
      s.fill = Math.max(0, s.fill + (s.on ? ch.win : -ch.lose)); if (s.fill >= ch.need) s.done = true;
    },
    far: (ch, s) => s.fill / ch.need,
  },

  stack: {
    make: r => ({ need: 10, first: int(r, 2), laps: upTo(40).map(i => { const lap = 104 + int(r, 66) - Math.min(i, 8) * 2; return [lap, int(r, Math.floor(lap * .15))]; }) }),
    start: () => ({ tower: [{ x: 500, w: 340 }], from: 0, n: 0 }),
    input(ch, s) {
      if (s.k < s.from) return; const top = s.tower.at(-1); let x = crateAt(ch, s), w = top.w;
      if (Math.abs(x - top.x) <= 14) { x = top.x; w = Math.min(340, w + 14); s.neat = true; }
      else { const a = Math.max(x, top.x) - w / 2, b = Math.min(x, top.x) + w / 2; x = (a + b) / 2; w = b - a; s.neat = false; }
      if (w > 4) { s.tower.push({ x, w }); s.good++; } else { s.bad++; if (s.tower.length > 1) s.tower.pop(); }
      s.n++; s.from = s.k + 16; if (s.tower.length > ch.need) s.done = true;
    },
    far: (ch, s) => (s.tower.length - 1) / ch.need,
  },

  cross: {
    make: r => ({ lanes: upTo(11).map(y => y % 5 ? { v: (y % 2 ? 1 : -1) * (18 + int(r, 18)), gap: 4300 + int(r, 15) * 100, len: 900 + int(r, 7) * 100, off: int(r, 5800), look: int(r, 3) } : null) }),
    start: () => ({ x: 3, y: 0, safe: 0, key: false, ready: 0 }),
    input(ch, s, v) {
      if (s.k < s.ready || !(v >= 0 && v < 4)) return; const x = s.x + DX[v], y = s.y - DY[v]; if (x < 0 || x > 6 || y < 0 || y > 10) return;
      s.x = x; s.y = y; s.dir = v; s.ready = s.k + 8; if (ch.lanes[y]) return; s.safe = y;
      if (y === 10 && !s.key) { s.key = true; s.good++; } if (y === 0 && s.key) s.done = true;
    },
    step(ch, s) { const l = ch.lanes[s.y]; if (l && carsAt(l, s.k).some(c => c < s.x * 1000 + 760 && c + l.len > s.x * 1000 + 240)) { s.bad++; s.y = s.safe; s.ready = s.k + 24; } },
    far: (ch, s) => s.done ? 1 : (s.key ? 20 - s.y : s.y) / 20,
  },

  beat: {
    make(r) { const notes = []; let t = 96, was = -1; for (let i = 0; i < 240; i++) { let l = int(r, 3); if (l === was && r() < .6) l = (l + 1) % 3; notes.push([t, l]); was = l; t += i > 4 && r() < .2 ? 14 : 25; } return { notes, loop: t, need: 22, slack: 8 }; },
    start: () => ({ hit: {}, got: 0 }),
    input(ch, s, v) {
      let best = -1, off = ch.slack + 1;
      for (const [i, at, lane] of near(ch, s.k, ch.slack, ch.slack)) if (lane === v && !s.hit[i] && Math.abs(at - s.k) < off) { best = i; off = Math.abs(at - s.k); }
      if (best < 0) { s.bad++; s.got = Math.max(0, s.got - 1); return; }
      s.hit[best] = 1; s.good++; s.got++; if (s.got >= ch.need) s.done = true;
    },
    far: (ch, s) => s.got / ch.need,
  },

  run: {
    make(r) { const crates = []; let x = 900; for (let i = 0; i < 11; i++) { crates.push([x, r() < .3 && i > 1 ? 120 : 70]); x += 500 + int(r, 330); } return { crates, goal: x - 100, air: 38 }; },
    start: () => ({ x: 0, up: 0, soon: 0, down: 0 }),
    input(ch, s) { if (s.down) return; if (!s.up) s.up = 1; else if (s.up > ch.air - 8) s.soon = 1; },
    step(ch, s) {
      if (s.down) { s.down--; return; } s.x += 10; if (s.up && ++s.up > ch.air) { s.up = s.soon; s.soon = 0; if (s.up) s.good++; }
      const high = s.up > 5 && s.up < ch.air - 4;
      if (!high && ch.crates.some(([x, w]) => s.x + 25 > x && s.x - 25 < x + w)) { s.bad++; s.x -= 300; s.up = s.soon = 0; s.down = 18; }
      if (s.x >= ch.goal) s.done = true;
    },
    far: (ch, s) => s.x / ch.goal,
  },

  rings: {
    make: r => ({ rings: upTo(7).map(i => ({ a: int(r, 360) * 1000, v: (i % 2 ? -1 : 1) * (2300 + i * 260 + int(r, 300)), gap: (56 - i * 4) * 1000 })) }),
    start: () => ({ in: 0, ready: 0 }),
    input(ch, s) { if (s.k < s.ready) return; const g = ch.rings[s.in]; s.ready = s.k + 12; if (Math.abs(gapAt(g, s.k)) <= g.gap / 2) { s.good++; if (++s.in === ch.rings.length) s.done = true; } else { s.bad++; s.in = Math.max(0, s.in - 1); } },
    far: (ch, s) => s.in / ch.rings.length,
  },

  count: {
    make: r => ({ nums: mix(r, upTo(20)).map(n => n + 1) }),
    start: () => ({ next: 1, ready: 0 }),
    input(ch, s, v) { if (s.k < s.ready || !(ch.nums[v] >= s.next)) return; if (ch.nums[v] === s.next) { s.good++; s.ready = s.k + 3; if (++s.next > ch.nums.length) s.done = true; } else { s.bad++; s.ready = s.k + 45; } },
    far: (ch, s) => (s.next - 1) / ch.nums.length,
  },

  slot: { // the track is a list of [length, turn, fastest safe speed] pieces that always joins back up with itself
    make(r) {
      const s = 40 + int(r, 9) * 10, a = 30 + int(r, 7) * 10, b = int(r, 5) * 10, all = [[240, 0], [94, 1, 4.6], [a, 0], [94, 1, 4.6], [s, 0], [63, -1, 3.6], [b, 0], [63, 1, 3.6], [160 - s, 0], [94, 1, 4.6], [80 + a + b, 0], [94, 1, 4.6]];
      const starts = upTo(12).filter(i => !all[i][1] && all[i][0] >= 80), from = starts[int(r, starts.length)]; return { flip: int(r, 2), laps: 3, pull: (85 + int(r, 46)) / 1000, track: [...all.slice(from), ...all.slice(0, from)] };
    },
    start: () => ({ at: 0, v: 0, hold: 0, heat: 0, off: 0, lap: 0 }),
    input(ch, s, v) { s.hold = v ? 1 : 0; },
    step(ch, s) {
      if (s.off) { s.off--; return; } s.v = clamp(s.v + (s.hold ? ch.pull : -.16), 0, 7.5);
      const [, turn, safe] = pieceAt(ch, s.at); s.heat = turn && s.v > safe ? s.heat + s.v - safe : Math.max(0, s.heat - .5);
      if (s.heat > SPIN) { s.bad++; s.heat = s.v = 0; s.off = 50; s.at = straightBefore(ch, s.at); return; }
      s.at += s.v; const loop = sum(ch.track.map(p => p[0])); if (s.at >= loop) { s.at -= loop; s.good++; if (++s.lap === ch.laps) s.done = true; }
    },
    far: (ch, s) => s.done ? 1 : (s.lap + s.at / sum(ch.track.map(p => p[0]))) / ch.laps,
  },

  path: {
    make: r => ({ w: 5, paths: [6, 8, 10].map(long => { for (;;) { let x = int(r, 5); const p = [20 + x]; for (let y = 4; y >= 0; y--) { const to = y ? int(r, 5) : x; while (x !== to) { x += to > x ? 1 : -1; p.push(y * 5 + x); } if (y) p.push(y * 5 - 5 + x); } if (p.length === long) return p; } }) }),
    start: () => ({ n: 0, i: 0, from: 0, ready: 0 }),
    input(ch, s, v) {
      const p = ch.paths[s.n]; if (s.k < s.from + shown(p) || s.k < s.ready) return; s.ready = s.k + 5;
      if (p[s.i] !== v) { s.bad++; s.i = 0; s.from = s.k + 40; return; }
      s.good++; if (++s.i < p.length) return; s.i = 0; s.from = s.k + 30; if (++s.n === ch.paths.length) s.done = true;
    },
    far: (ch, s) => s.done ? 1 : (s.n + s.i / ch.paths[s.n].length) / ch.paths.length,
  },

  tiles: {
    make: r => ({ need: 12, rounds: upTo(60).map(i => { const want = int(r, 4), spots = mix(r, upTo(9)), grid = upTo(9).map(() => (want + 1 + int(r, 3)) % 4); grid[spots[0]] = grid[spots[1]] = want; return { want, grid, time: Math.max(66, 114 - i * 5) }; }) }),
    start: () => ({ at: 4, n: 0, from: 0, got: 0, stood: 0, drop: 0, fell: false, ready: 0 }),
    input(ch, s, v) { if (s.drop || s.k < s.ready || !(v >= 0 && v < 4)) return; const x = s.at % 3 + DX[v], y = Math.floor(s.at / 3) + DY[v]; if (x < 0 || x > 2 || y < 0 || y > 2) return; s.at = y * 3 + x; s.stood = 0; s.ready = s.k + 6; },
    step(ch, s) {
      if (s.drop) { if (s.k < s.drop + 22) return; if (s.fell) s.at = 4; s.n++; s.from = s.k; s.drop = s.stood = 0; s.fell = false; return; }
      const g = ch.rounds[s.n % ch.rounds.length], right = g.grid[s.at] === g.want; s.stood = right ? s.stood + 1 : 0;
      if (s.stood < 16 && s.k - s.from < g.time) return; s.drop = s.k; // the others drop as soon as you've planted your feet, so being quick pays off
      if (right) { s.good++; if (++s.got >= ch.need) s.done = true; } else { s.bad++; s.fell = true; s.got = Math.max(0, s.got - 1); }
    },
    far: (ch, s) => s.got / ch.need,
  },

  flags: { // 0 is the left flag, 1 the right one, 2 is both, which means don't press
    make(r) { let was = 2; return { need: 14, cues: upTo(240).map(() => { was = was !== 2 && r() < .27 ? 2 : int(r, 2); return [14 + int(r, 22), was]; }) }; },
    start: ch => ({ n: 0, up: ch.cues[0][0] + 30, got: 0 }),
    input(ch, s, v) { if (s.k < s.up) { s.up = Math.max(s.up, s.k + 12); return; } const right = ch.cues[s.n % ch.cues.length][1] === v; judge(ch, s, right, right ? 1 : -2); }, // pressing before a flag is up only makes it wait
    step(ch, s) { const both = ch.cues[s.n % ch.cues.length][1] === 2; if (s.k - s.up >= (both ? 38 : Math.max(44, 64 - s.n))) judge(ch, s, both, both ? 1 : -1); },
    far: (ch, s) => s.got / ch.need,
  },
};

// ---- small sums the page needs too ----
function feed(ch, s) { do s.food = ch.food[s.at++ % ch.food.length]; while (s.body.includes(s.food)); }
export function fishAt(ch, k) { const p = ch.pts; k %= p.at(-1)[0]; let i = 1; while (p[i][0] <= k) i++; const [a, y] = p[i - 1], [b, z] = p[i], f = (k - a) / (b - a); return y + (z - y) * f * f * (3 - 2 * f); }
export function crateAt(ch, s) { const [lap, ahead] = ch.laps[s.n % ch.laps.length], f = (Math.max(0, s.k - s.from) + ahead) % lap / lap, x = 100 + 800 * (f < .5 ? f * 2 : 2 - f * 2); return (s.n + ch.first) % 2 ? 1000 - x : x; }
export const carsAt = (l, k) => { const at = (((l.off + l.v * k) % l.gap) + l.gap) % l.gap, out = []; for (let x = at - l.gap; x < 7000; x += l.gap) out.push(x); return out; };
export function near(ch, k, back, ahead) { // notes between k-back and k+ahead, as [number, step, lane]
  const out = []; for (let c = Math.max(0, Math.floor((k - back) / ch.loop)); c <= Math.floor((k + ahead) / ch.loop); c++) ch.notes.forEach(([t, l], i) => { const at = c * ch.loop + t; if (at >= k - back && at <= k + ahead) out.push([c * ch.notes.length + i, at, l]); }); return out;
}
export const gapAt = (g, k) => { const a = (((g.a + g.v * k) % 360000) + 360000) % 360000; return a > 180000 ? a - 360000 : a; }; // 0 is the top
export const shown = p => p.length * 9 + 40;
export function pieceAt(ch, at) { for (const p of ch.track) if (at < p[0]) return p; else at -= p[0]; return ch.track[0]; }
const straightBefore = (ch, at) => { let from = 0, back = 0; for (const [long, turn] of ch.track) { if (!turn && long >= 60) back = from; if (at < from + long) return back; from += long; } return back; }; // where a car goes back on after spinning off
export const SPIN = 13;
function judge(ch, s, right, points) { s.last = right; s.got = Math.max(0, s.got + points); if (right) s.good++; else s.bad++; if (s.got >= ch.need) { s.done = true; return; } s.n++; s.up = s.k + ch.cues[s.n % ch.cues.length][0] + (right ? 0 : 24); }

// ---- dealing, starting and checking ----
export const make = (kind, r = Math.random) => GAMES[kind].make(r);
export const start = (kind, ch) => ({ k: 0, good: 0, bad: 0, done: false, ...GAMES[kind].start(ch) });
export const tick = (kind, ch, s) => { GAMES[kind].step?.(ch, s); s.k++; };

// Plays a finished game again from what was pressed. True only if it really ends in a win, in the time that has really gone by.
export function check(kind, ch, proof, ms) {
  try {
    if (!Array.isArray(proof) || !proof.length || proof.length > 6000) return false;
    const end = stepAt(ms) + 15; let last = 0;
    for (const p of proof) { if (!Array.isArray(p) || p.length !== 2 || !p.every(Number.isInteger) || p[0] < last || p[0] > end) return false; last = p[0]; }
    const s = start(kind, ch); let i = 0;
    while (!s.done && s.k <= end) { while (i < proof.length && proof[i][0] === s.k && !s.done) GAMES[kind].input(ch, s, proof[i++][1]); if (!s.done) tick(kind, ch, s); }
    return s.done === true;
  } catch { return false; }
}
