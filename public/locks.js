// One function per lock: draw it in `el`, call io.progress(0..1) as it goes and io.done(proof) once.
// Each returns a clean-up function. io.t() is milliseconds since the race began.
import { needle, ring, turn, level, sweet, sneak, seenAt, popAt, shoot, flow, clashes } from './challenges.js';

const $ = (el, s) => el.querySelector(s), $$ = (el, s) => [...el.querySelectorAll(s)];
const loop = fn => { let id = requestAnimationFrame(function f() { id = requestAnimationFrame(f); fn(); }); return () => cancelAnimationFrame(id); };
const keys = fn => { const f = e => { if (!e.repeat && !e.ctrlKey && !e.metaKey && fn(e.key.length === 1 ? e.key.toLowerCase() : e.key) === true) e.preventDefault(); }; addEventListener('keydown', f); return () => removeEventListener('keydown', f); };
const flash = (el, c) => { el.classList.remove(c); void el.offsetWidth; el.classList.add(c); };
const polar = (r, deg) => { const a = (deg - 90) * Math.PI / 180; return [+(r * Math.cos(a)).toFixed(2), +(r * Math.sin(a)).toFixed(2)]; };
const arc = (r, a, b) => `M${polar(r, a)}A${r} ${r} 0 ${b - a > 180 ? 1 : 0} 1 ${polar(r, b)}`;

const ARROW = 'M0-30 26 0H11V28H-11V0H-26Z';
const SHAPES = [ // colour and shape together, so colour is never the only clue
  ['#f0414c', '<path d="M0-13 13 11H-13Z"/>'], ['#ffcf33', '<circle r="12"/>'], ['#4fd1ff', '<path d="M-11-11H11V11H-11Z"/>'],
  ['#ff8fd0', '<path d="M0-15 13 0 0 15-13 0Z"/>'], ['#ffffff', '<path d="M-4-13H4V-4H13V4H4V13H-4V4H-13V-4H-4Z"/>'],
];
const CARDS = [
  '<circle cx="-9" r="9" fill="none" stroke="currentColor" stroke-width="6"/><path d="M0-3H22V10H16V3H12V8H6V3H0Z"/>',
  '<path d="M0 18-19-2A10 10 0 0 1 0-12 10 10 0 0 1 19-2Z"/>', '<path d="M4-22-14 4H-2L-5 22 14-5H2Z"/>',
  '<path d="M-20 14V-12L-9-1 0-17 9-1 20-12V14Z"/>', '<path d="M-15 19V-4A15 15 0 0 1 15-4V19L8 13 0 19-8 13Z"/><circle cx="-5" cy="-4" r="3.4" fill="#fff"/><circle cx="6" cy="-4" r="3.4" fill="#fff"/>',
  '<path d="M-12-16H12L21-4 0 20-21-4Z"/><path d="M-21-4H21M-7-4 0 20 7-4 0-16Z" fill="none" stroke="#fff" stroke-width="2.4"/>',
];

function bar(el, ch, io, proof) { // the leaky bar shared by masher and dynamo
  const i = $(el, '.tube i'), b = $(el, '.tube b'); let over = false;
  const draw = () => { if (over) return; const v = level(ch, proof, io.t()); i.style.width = v + '%'; b.textContent = Math.floor(v) + '%'; io.progress(v / 100); if (v >= 100) { over = true; io.done(proof); } };
  return { draw, stop: loop(draw) };
}
const TUBE = '<div class="tube"><i></i><b>0%</b></div>';

export const LOCKS = {
  mash(el, ch, io) {
    el.innerHTML = `${TUBE}<button class="arcade" id="mash"><span>A</span></button>`;
    const taps = [], btn = $(el, '.arcade'), g = bar(el, ch, io, taps);
    const hit = () => { taps.push(Math.round(io.t())); io.beep(180 + taps.length * 5, .04); flash(btn, 'hit'); g.draw(); };
    btn.onpointerdown = e => { e.preventDefault(); hit(); };
    const off = keys(k => { if (k === 'a' || k === ' ' || k === 'Enter') { hit(); return true; } });
    return () => { g.stop(); off(); };
  },

  crank(el, ch, io) {
    el.innerHTML = `${TUBE}<svg class="dyno" id="crank" viewBox="-110 -110 220 220" role="img" aria-label="Crank handle">
      <circle r="104" fill="#0b1238"/><circle r="92" fill="none" stroke="#33418f" stroke-width="20"/><g fill="#0b1238">${[...Array(12)].map((_, i) => `<circle cx="${polar(92, i * 30)[0]}" cy="${polar(92, i * 30)[1]}" r="4"/>`).join('')}</g>
      <circle class="glow" r="34" fill="#ffcf33"/><path d="M4-20-12 4H-2L-5 20 12-4H2Z" fill="#141a3f"/>
      <g class="arm"><path d="M-9-34H9V-92H-9Z" fill="#cfd6f7"/><circle cy="-88" r="21" fill="#f0414c"/><circle cx="-6" cy="-94" r="6" fill="#fff" opacity=".55"/></g></svg>
      <p class="tip">On a keyboard, press ↑ → ↓ ← round and round.</p>`;
    const ticks = [], svg = $(el, 'svg'), arm = $(el, '.arm'), glow = $(el, '.glow'), g = bar(el, ch, io, ticks);
    let ang = 0, last = null, sum = 0, want = -1;
    const tick = () => { ticks.push(Math.round(io.t())); io.beep(120 + (ticks.length % 4) * 30, .05); glow.style.opacity = .5 + Math.min(.5, level(ch, ticks, io.t()) / 160); g.draw(); };
    const at = e => { const r = svg.getBoundingClientRect(); return Math.atan2(e.clientX - r.x - r.width / 2, -(e.clientY - r.y - r.height / 2)) * 180 / Math.PI; };
    svg.onpointerdown = e => { e.preventDefault(); svg.setPointerCapture(e.pointerId); last = at(e); };
    svg.onpointermove = e => {
      if (last === null) return; const a = at(e); let d = a - last; if (d > 180) d -= 360; if (d < -180) d += 360;
      last = a; if (Math.abs(d) > 120) return; ang = a; arm.style.transform = `rotate(${ang}deg)`; if (sum * d < 0) sum = 0; sum += d;
      while (Math.abs(sum) >= 90) { sum -= Math.sign(sum) * 90; tick(); }
    };
    svg.onpointerup = svg.onpointercancel = () => { last = null; };
    const off = keys(k => { const i = ['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft'].indexOf(k); if (i < 0) return; if (want < 0 || i === want) { want = (i + 1) % 4; ang = i * 90; arm.style.transform = `rotate(${ang}deg)`; tick(); } return true; });
    return () => { g.stop(); off(); };
  },

  sweet(el, ch, io) {
    const deg = p => -110 + p * 220;
    el.innerHTML = `<div class="pips">${ch.rounds.map(() => '<i></i>').join('')}</div>
      <svg class="gauge" id="gauge" viewBox="-122 -122 244 200" role="img" aria-label="Speedometer">
      <path d="${arc(100, -122, 122)}" stroke="#0b1238" stroke-width="38" fill="none" stroke-linecap="round"/><path d="${arc(100, -110, 110)}" stroke="#33418f" stroke-width="24" fill="none"/>
      <path class="zone" stroke="#3ddc68" stroke-width="24" fill="none"/>
      <g stroke="#cfd6f7" stroke-width="3">${[...Array(12)].map((_, i) => `<path d="M${polar(82, -110 + i * 20)}L${polar(74, -110 + i * 20)}"/>`).join('')}</g>
      <g class="pin"><path d="M-6 12 -2-104H2L6 12Z" fill="#f0414c"/></g><circle r="15" fill="#fff"/><circle r="6" fill="#141a3f"/><text class="say" y="50" text-anchor="middle"></text></svg>
      <button class="big" id="stop">Stop it!</button>`;
    const taps = [], pin = $(el, '.pin'), zone = $(el, '.zone'), say = $(el, '.say'), pips = $$(el, '.pips i'); let over = false, shown = -1;
    const draw = () => {
      if (over) return; const t = io.t(), s = sweet(ch, taps), wait = t < s.from, z = wait ? s.last.zone : ch.rounds[s.r];
      if (z !== shown) { zone.setAttribute('d', arc(100, deg(z.a), deg(z.b))); shown = z; }
      pin.style.transform = `rotate(${deg(wait ? s.last.p : needle(t - s.from, z.period))}deg)`;
      say.textContent = wait ? (s.last.hit ? 'Hit!' : 'Missed') : '';
      pips.forEach((p, i) => p.classList.toggle('on', i < s.r));
    };
    const tap = () => {
      if (over) return; const t = Math.round(io.t()); if (t < sweet(ch, taps).from) return; taps.push(t);
      const s = sweet(ch, taps); io.beep(s.last.hit ? 660 + s.r * 110 : 130, .14); io.progress(s.r / ch.rounds.length); draw();
      if (s.done) { over = true; pips.forEach(p => p.classList.add('on')); io.done(taps); }
    };
    $(el, '.big').onpointerdown = e => { e.preventDefault(); tap(); };
    $(el, 'svg').onpointerdown = e => { e.preventDefault(); tap(); };
    const off = keys(k => { if (k === ' ' || k === 'Enter') { tap(); return true; } }), stop = loop(draw);
    return () => { stop(); off(); };
  },

  sudoku(el, ch, io) {
    el.innerHTML = `<div class="sudoku">${ch.grid.map((v, i) => `<button id="c${i}" ${v ? 'disabled' : `class="gap" aria-label="Row ${Math.floor(i / 9) + 1}, column ${i % 9 + 1}"`}>${v || ''}</button>`).join('')}</div>
      <div class="pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button id="n${n}">${n}</button>`).join('')}</div>`;
    const g = [...ch.grid], cells = $$(el, '.sudoku button'), gaps = g.flatMap((v, i) => v ? [] : [i]); let at = gaps[0], over = false;
    const draw = () => { const y = Math.floor(at / 9), x = at % 9; cells.forEach((c, i) => {
      if (!ch.grid[i]) { c.textContent = g[i] || ''; c.classList.toggle('bad', clashes(g, i)); }
      c.classList.toggle('at', i === at); c.classList.toggle('near', i !== at && (Math.floor(i / 9) === y || i % 9 === x)); }); };
    const put = n => {
      if (over) return; g[at] = g[at] === n ? 0 : n; const bad = clashes(g, at); io.beep(bad ? 130 : 440 + n * 30, .09);
      const good = gaps.filter(i => g[i] && !clashes(g, i)).length; io.progress(good / gaps.length);
      if (good === gaps.length) { over = true; draw(); return io.done(g); }
      if (g[at] && !bad) { const k = gaps.indexOf(at); at = [...gaps.slice(k + 1), ...gaps.slice(0, k)].find(i => !g[i]) ?? at; } draw();
    };
    gaps.forEach(i => { cells[i].onclick = () => { at = i; draw(); }; });
    $$(el, '.pad button').forEach((b, i) => { b.onclick = () => put(i + 1); });
    const off = keys(k => { if (k >= '1' && k <= '9') { put(+k); return true; } if (k === 'Backspace' && g[at]) { put(g[at]); return true; }
      const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[k]; if (d) { at = gaps[(gaps.indexOf(at) + d + gaps.length) % gaps.length]; draw(); return true; } });
    draw(); return off;
  },

  sneak(el, ch, io) {
    el.innerHTML = `<svg class="hall" id="hall" viewBox="0 0 400 230" role="img" aria-label="A guard at the end of a hallway">
      <path d="M0 0H400V230H0Z" fill="#26347f"/><path d="M0 0H400V26H0Z" fill="#0b1238"/><path d="M0 178H400V230H0Z" fill="#141f5c"/>
      <g fill="#1b2768">${[24, 112, 200].map(x => `<path d="M${x} 62h58v116h-58z"/>`).join('')}</g><g fill="#ffcf33" opacity=".85">${[72, 160, 248].map(x => `<circle cx="${x}" cy="124" r="4"/>`).join('')}</g>
      <path class="beam" d="M326 92 0 130V214L326 104Z" fill="#f0414c" opacity="0"/>
      <g stroke="#cfd6f7" stroke-width="2" stroke-dasharray="4 5" opacity=".6">${[1, 2, 3].map(i => `<path d="M${34 + i * 68} 180V228"/>`).join('')}</g>
      <path d="M296 180h12v46h-12z" fill="#3ddc68"/>
      <g class="guard"><path d="M322 126h52v66h-52z" fill="#cfd6f7"/><path d="M322 126h16v66h-16z" fill="#97a3dc"/><rect x="318" y="70" width="60" height="50" rx="12" fill="#fff"/><path d="M344 56h8v16h-8z" fill="#97a3dc"/><circle cx="348" cy="54" r="7" class="lamp"/><g class="face"><rect x="323" y="84" width="36" height="17" rx="8" fill="#141a3f"/><circle cx="332" cy="92.500" r="5" fill="#f0414c"/></g><path d="M326 192h16v14h-16zM354 192h16v14h-16z" fill="#97a3dc"/></g>
      <g class="you"><ellipse cx="0" cy="216" rx="20" ry="5" fill="#0b1238" opacity=".5"/><g class="bod"><path d="M-14 214C-16 186-10 172 0 172S16 186 14 214Z" fill="#ffcf33"/><circle cy="164" r="13" fill="#ffcf33"/><path d="M-13 160H13V168H-13Z" fill="#141a3f"/><circle cx="5" cy="164" r="2.600" fill="#fff"/><circle cx="-3" cy="164" r="2.600" fill="#fff"/></g></g></svg>
      <p class="call" aria-live="polite"></p><button class="big" id="sneak">Hold to sneak</button>`;
    const holds = [], you = $(el, '.you'), hall = $(el, 'svg'), call = $(el, '.call'), btn = $(el, '.big'); let from = null, over = false;
    const draw = () => {
      if (over) return; const t = io.t(), run = sneak(ch, from === null ? holds : [...holds, [from, t]]);
      if (from !== null && (run.caught || run.done)) { holds.push([from, Math.round(t)]); from = null; btn.classList.remove('down');
        if (run.caught) { io.beep(110, .3, 'sawtooth'); flash(hall, 'shake'); } }
      const watch = seenAt({ ...ch, grace: 0 }, t, t) !== null, soon = !watch && seenAt({ ...ch, grace: 0 }, t, t + ch.warn) !== null;
      hall.dataset.eye = watch ? 'watch' : soon ? 'soon' : ''; call.textContent = watch ? 'Freeze!' : soon ? 'It’s turning…' : 'Go, go, go';
      you.style.transform = `translateX(${34 + run.p * 268}px)`; you.classList.toggle('walk', from !== null); io.progress(run.p);
      if (sneak(ch, holds).done) { over = true; io.done(holds); }
    };
    const down = () => { if (from === null && !over) { from = Math.round(io.t()); btn.classList.add('down'); io.beep(300, .04); } };
    const up = () => { if (from !== null) { const t = Math.round(io.t()); draw(); if (from !== null) holds.push([from, t]); from = null; btn.classList.remove('down'); } };
    btn.onpointerdown = e => { e.preventDefault(); btn.setPointerCapture(e.pointerId); down(); }; btn.onpointerup = btn.onpointercancel = up;
    const off = keys(k => { if (k === ' ' || k === 'ArrowRight') { down(); return true; } });
    const ku = e => { if (e.key === ' ' || e.key === 'ArrowRight') up(); }; addEventListener('keyup', ku); addEventListener('blur', up);
    const stop = loop(draw); return () => { stop(); off(); removeEventListener('keyup', ku); removeEventListener('blur', up); };
  },

  safe(el, ch, io) {
    el.innerHTML = `<div class="pips">${ch.combo.map(() => '<i></i>').join('')}</div><div class="heat"><i></i><b></b></div>
      <svg class="dial" id="dial" viewBox="-120 -132 240 256" role="slider" tabindex="0" aria-label="Safe dial" aria-valuemin="0" aria-valuemax="39">
      <path d="M-10-132H10L0-112Z" fill="#f0414c"/><circle r="110" fill="#0b1238"/><g class="face"><circle r="104" fill="#e9edff"/><circle r="70" fill="#cfd6f7"/>
      ${[...Array(40)].map((_, i) => `<path d="M0-102V-${i % 5 ? 95 : 88}" stroke="#141a3f" stroke-width="${i % 5 ? 2 : 4}" transform="rotate(${i * 9})"/>${i % 5 ? '' : `<text y="-72" text-anchor="middle" transform="rotate(${i * 9})">${i}</text>`}`).join('')}
      <circle r="52" fill="#141a3f"/><g fill="#33418f">${[...Array(10)].map((_, i) => `<path d="M-5-52H5V-38H-5Z" transform="rotate(${i * 36})"/>`).join('')}</g></g><text class="num" y="13" text-anchor="middle">0</text></svg>
      <p class="tip">Drag the dial, or use the ← and → keys.</p>`;
    const svg = $(el, 'svg'), face = $(el, '.face'), num = $(el, '.num'), hi = $(el, '.heat i'), hb = $(el, '.heat b'), pips = $$(el, '.pips i');
    let pos = 0, last = null, n = 0, since = null, shown = 0, over = false;
    const at = e => { const r = svg.getBoundingClientRect(); return Math.atan2(e.clientX - r.x - r.width / 2, -(e.clientY - r.y - r.height * .516)) * 180 / Math.PI; };
    const read = () => ((Math.round(pos) % 40) + 40) % 40;
    const draw = () => {
      if (over) return; const v = read(), d = ring(v, ch.combo[n]), t = io.t();
      if (v !== shown) { shown = v; since = null; io.beep(d ? 200 + (20 - d) * 14 : 880, .03, 'square'); }
      face.style.transform = `rotate(${-pos * 9}deg)`; num.textContent = v; svg.setAttribute('aria-valuenow', v);
      const hold = d === 0 && since !== null ? Math.min(1, (t - since) / 550) : 0;
      hi.style.width = (d ? 92 * (1 - d / 20) : 94 + hold * 6) + '%'; hb.textContent = d > 12 ? 'Cold' : d > 6 ? 'Warmer' : d > 2 ? 'Hot' : d ? 'Very hot' : 'Right there. Hold it';
      if (d === 0) { since ??= t; if (t - since >= 550) { n++; since = null; pips.forEach((p, i) => p.classList.toggle('on', i < n)); io.beep(660 + n * 110, .2); io.progress(n / 3); if (n === 3) { over = true; io.done(ch.combo); } } }
    };
    svg.onpointerdown = e => { e.preventDefault(); svg.setPointerCapture(e.pointerId); last = at(e); };
    svg.onpointermove = e => { if (last === null) return; const a = at(e); let d = a - last; if (d > 180) d -= 360; if (d < -180) d += 360; last = a; pos -= d / 9; };
    svg.onpointerup = svg.onpointercancel = () => { last = null; pos = Math.round(pos); };
    const f = e => { const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (d) { pos = Math.round(pos) + d; e.preventDefault(); } };
    addEventListener('keydown', f); const stop = loop(draw); return () => { stop(); removeEventListener('keydown', f); };
  },

  combo(el, ch, io) {
    const all = ch.rows.flat().length, A = (d, c = '') => `<svg class="${c}" viewBox="-34 -34 68 68" aria-hidden="true"><path d="${ARROW}" transform="rotate(${d * 90})"/></svg>`;
    el.innerHTML = `<div class="rows">${ch.rows.map(r => `<div>${r.map(d => A(d)).join('')}</div>`).join('')}</div>
      <div class="dpad">${['Up', 'Right', 'Down', 'Left'].map((n, d) => `<button id="d${d}" class="d${d}" aria-label="${n}">${A(d)}</button>`).join('')}</div>`;
    const rows = $$(el, '.rows div'); let r = 0, i = 0, over = false;
    const draw = () => rows.forEach((row, y) => { row.classList.toggle('now', y === r); [...row.children].forEach((a, x) => a.classList.toggle('ok', y < r || (y === r && x < i))); });
    const press = d => {
      if (over) return; if (ch.rows[r][i] === d) { io.beep(400 + i * 60, .06); i++; } else { io.beep(120, .16, 'sawtooth'); flash(rows[r], 'shake'); i = ch.rows[r][0] === d ? 1 : 0; }
      if (i === ch.rows[r].length) { r++; i = 0; io.beep(900, .12); }
      io.progress((ch.rows.slice(0, r).flat().length + i) / all); draw(); if (r === ch.rows.length) { over = true; io.done(ch.rows.flat()); }
    };
    $$(el, '.dpad button').forEach((b, d) => { b.onpointerdown = e => { e.preventDefault(); flash(b, 'hit'); press(d); }; b.onclick = e => { if (e.detail === 0) press(d); }; });
    const off = keys(k => { const d = { ArrowUp: 0, w: 0, ArrowRight: 1, d: 1, ArrowDown: 2, s: 2, ArrowLeft: 3, a: 3 }[k]; if (d !== undefined) { press(d); return true; } });
    draw(); return off;
  },

  simon(el, ch, io) {
    el.innerHTML = `<p class="call" aria-live="polite">Watch…</p><div class="simon">${[0, 1, 2, 3].map(i => `<button id="s${i}" style="--c:${SHAPES[i][0]}" aria-label="Pad ${i + 1}"><svg viewBox="-20 -20 40 40" aria-hidden="true">${SHAPES[i][1]}</svg></button>`).join('')}</div><p class="tip">Keys 1 to 4 work too.</p>`;
    const pads = $$(el, '.simon button'), call = $(el, '.call'); let n = ch.from, i = 0, turnOf = false, over = false, timers = [];
    const later = (f, ms) => timers.push(setTimeout(f, ms));
    const light = (p, ms) => { pads[p].classList.add('lit'); io.beep(260 + p * 110, .2); later(() => pads[p].classList.remove('lit'), ms); };
    const show = wait => { turnOf = false; i = 0; el.classList.add('watch'); later(() => { call.textContent = 'Watch…'; }, wait - 200); ch.seq.slice(0, n).forEach((p, k) => later(() => light(p, 300), wait + k * 460)); later(() => { turnOf = true; el.classList.remove('watch'); call.textContent = `Your turn: ${n} pads`; }, wait + n * 460); };
    const press = p => {
      if (!turnOf || over) return; light(p, 160);
      if (p !== ch.seq[i]) { call.textContent = 'Not quite. Watch again'; io.beep(110, .3, 'sawtooth'); return show(900); }
      i++; io.progress((n - ch.from + i / n) / (ch.seq.length - ch.from + 1));
      if (i === n) { if (n === ch.seq.length) { over = true; return io.done(ch.seq); } n++; call.textContent = 'Good. One more'; show(800); }
    };
    pads.forEach((b, p) => { b.onpointerdown = e => { e.preventDefault(); press(p); }; b.onclick = e => { if (e.detail === 0) press(p); }; });
    const off = keys(k => { if (k >= '1' && k <= '4') { press(k - 1); return true; } }); show(600);
    return () => { off(); timers.forEach(clearTimeout); };
  },

  wires(el, ch, io) {
    el.innerHTML = `<svg class="wires" id="wires" viewBox="0 0 360 330" role="group" aria-label="Wiring panel"></svg><p class="tip"></p>`;
    const svg = $(el, 'svg'), tip = $(el, '.tip'), proof = [], Y = i => 38 + i * 63; let b = 0, map, sel = null, over = false;
    const wire = (x1, y1, x2, y2, c) => `<path d="M${x1} ${y1}C${x1 + 90} ${y1} ${x2 - 90} ${y2} ${x2} ${y2}" fill="none" stroke="#0b1238" stroke-width="20" stroke-linecap="round"/><path d="M${x1} ${y1}C${x1 + 90} ${y1} ${x2 - 90} ${y2} ${x2} ${y2}" fill="none" stroke="${c}" stroke-width="12" stroke-linecap="round"/>`;
    const node = (side, i, c) => `<g class="node" data-s="${side}" data-i="${i}" tabindex="0" role="button" aria-label="${side ? 'Right' : 'Left'} wire ${i + 1}" transform="translate(${side ? 330 : 30} ${Y(i)})"><circle r="29" fill="transparent"/><circle class="ring" r="25" fill="#0b1238" stroke="${SHAPES[c][0]}" stroke-width="5"/><g fill="${SHAPES[c][0]}">${SHAPES[c][1]}</g></g>`;
    svg.innerHTML = '<g class="w"></g><g class="live"></g><g class="n"></g>'; const W = $(svg, '.w'), L = $(svg, '.live'), N = $(svg, '.n');
    const draw = () => { const p = ch.boards[b]; W.innerHTML = map.map((r, l) => r === null ? '' : wire(30, Y(l), 330, Y(r), SHAPES[p.left[l]][0])).join(''); N.innerHTML = p.left.map((c, i) => node(0, i, c)).join('') + p.right.map((c, i) => node(1, i, c)).join(''); mark(); };
    const mark = () => $$(N, '.node').forEach(n => n.classList.toggle('sel', !!sel && +n.dataset.s === sel.s && +n.dataset.i === sel.i));
    const open = () => { map = Array(5).fill(null); sel = null; tip.textContent = `Panel ${b + 1} of 2`; draw(); };
    const used = n => n.s ? map.includes(n.i) : map[n.i] !== null;
    const join = n => {
      const [l, r] = n.s ? [sel.i, n.i] : [n.i, sel.i], p = ch.boards[b]; sel = null; L.innerHTML = '';
      if (p.left[l] !== p.right[r]) { io.beep(110, .25, 'sawtooth'); flash(svg, 'shake'); const last = map.findLastIndex(v => v !== null); if (last >= 0) map[last] = null; } else { map[l] = r; io.beep(420 + map.filter(v => v !== null).length * 80, .1); }
      const k = map.filter(v => v !== null).length; io.progress((b * 5 + k) / 10); draw();
      if (k === 5) { proof.push(map); if (++b === 2) { over = true; io.done(proof); } else setTimeout(open, 250); }
    };
    const find = e => { const t = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('.node'); return t && svg.contains(t) ? { s: +t.dataset.s, i: +t.dataset.i } : null; };
    const pick = n => { if (over || !n || used(n)) return; if (sel && sel.s !== n.s) join(n); else { sel = n; io.beep(300, .05); mark(); } };
    let drag = false;
    svg.onpointerdown = e => { e.preventDefault(); drag = true; svg.setPointerCapture(e.pointerId); pick(find(e)); };
    svg.onpointermove = e => { if (!drag || !sel) return; const r = svg.getBoundingClientRect(), x = (e.clientX - r.x) * 360 / r.width, y = (e.clientY - r.y) * 330 / r.height, c = SHAPES[ch.boards[b][sel.s ? 'right' : 'left'][sel.i]][0]; L.innerHTML = sel.s ? wire(x, y, 330, Y(sel.i), c) : wire(30, Y(sel.i), x, y, c); };
    svg.onpointerup = svg.onpointercancel = e => { drag = false; L.innerHTML = ''; const n = find(e); if (sel && n && n.s !== sel.s && !used(n)) join(n); };
    svg.onkeydown = e => { const t = e.target.closest?.('.node'); if (t && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); const { s, i } = t.dataset; pick({ s: +s, i: +i }); $(N, `[data-s="${s}"][data-i="${i}"]`)?.focus(); } };
    open(); return () => {};
  },

  shoot(el, ch, io) {
    const Z = '<g class="zom"><path d="M-24 40V-2A24 26 0 0 1 24-2V40Z" fill="#8fbf5a"/><path d="M-24 40V-2A24 26 0 0 1-6-26C-14-12-14 20-12 40Z" fill="#6d9c40"/><path d="M-25-10C-24-38 24-38 25-10Z" fill="#d92b3a"/><path d="M-28-16H28V-7H-28Z" fill="#fff"/><circle cy="-33" r="7" fill="#fff"/><circle cx="-9" cy="-1" r="7" fill="#fff"/><circle cx="10" cy="0" r="5" fill="#fff"/><circle cx="-8" r="2.600" fill="#141a3f"/><circle cx="10" r="2.200" fill="#141a3f"/><path d="M-11 15H12V22H-11Z" fill="#2b2140"/><path d="M-6 15h4v4h-4zM4 18h4v4h-4z" fill="#fff"/></g>';
    const C = '<g class="cat"><path d="M-24 40V-2L-22-28-8-18H8L22-28 24-2V40Z" fill="#ffb14a"/><path d="M-24 40V-2L-22-28-12-20C-16 0-15 22-13 40Z" fill="#e8923a"/><circle cx="-9" cy="0" r="4" fill="#141a3f"/><circle cx="9" cy="0" r="4" fill="#141a3f"/><path d="M-4 9H4L0 13Z" fill="#f0414c"/><path d="M-24 22H24V31H-24ZM8 28H18V40H8Z" fill="#1d6b4c"/><path d="M-12 12-26 9M-12 15-26 17M12 12 26 9M12 15 26 17" stroke="#141a3f" stroke-width="2"/></g>';
    el.innerHTML = `<p class="call"><b>0</b> of ${ch.need} zombies</p><div class="range">${[...Array(9)].map((_, i) => `<button id="h${i}" aria-label="Spot ${i + 1}"><svg viewBox="-40 -40 80 80" aria-hidden="true"><ellipse cy="32" rx="37" ry="8" fill="#0b1238"/><g class="up"></g></svg></button>`).join('')}</div><p class="tip">Keyboard: the 1 to 9 number pad matches the grid.</p>`;
    const shots = [], holes = $$(el, '.range button'), out = $(el, '.call b'), was = Array(9).fill(null); let over = false;
    const draw = () => { if (over) return; const t = io.t(), { gone } = shoot(ch, shots); holes.forEach((h, s) => { const i = popAt(ch, t, s, gone); if (i !== was[s]) { was[s] = i; h.classList.toggle('on', i !== null); if (i !== null) $(h, '.up').innerHTML = ch.pops[i % ch.pops.length][3] ? C : Z; } }); };
    const fire = s => {
      if (over) return; const t = Math.round(io.t()), before = shoot(ch, shots); if (popAt(ch, t, s, before.gone) === null) return;
      shots.push([t, s]); const now = shoot(ch, shots); flash(holes[s], now.s > before.s ? 'bang' : 'oops'); io.beep(now.s > before.s ? 500 : 110, .09, now.s > before.s ? 'square' : 'sawtooth');
      out.textContent = now.s; io.progress(now.s / ch.need); if (now.done) { over = true; io.done(shots); }
    };
    holes.forEach((h, s) => { h.onpointerdown = e => { e.preventDefault(); fire(s); }; });
    const off = keys(k => { if (k >= '1' && k <= '9') { fire([6, 7, 8, 3, 4, 5, 0, 1, 2][k - 1]); return true; } }), stop = loop(draw);
    return () => { stop(); off(); };
  },

  pipes(el, ch, io) {
    const n = ch.n, legs = m => 'M' + [[1, '0-50'], [2, '50 0'], [4, '0 50'], [8, '-50 0']].filter(([b]) => m & b).map(p => p[1]).join('L0 0L');
    const plug = y => `<i style="grid-row:${y + 1}"><svg viewBox="-20 -20 40 40" aria-hidden="true"><path d="M4-15-10 4H-1L-4 16 10-4H1Z"/></svg></i>`;
    el.innerHTML = `<div class="board"><div class="plugs">${plug(ch.a)}</div><div class="tiles">${ch.tiles.map((m, i) => `<button id="t${i}" aria-label="Tile row ${Math.floor(i / n) + 1}, column ${i % n + 1}"><svg viewBox="-50 -50 100 100" aria-hidden="true"><path d="${legs(m)}"/></svg></button>`).join('')}</div><div class="plugs end">${plug(ch.b)}</div></div>`;
    const rot = ch.tiles.map(() => 0), tiles = $$(el, '.tiles button'); let over = false;
    const draw = () => { const f = flow(ch, rot.map(r => r % 4)); tiles.forEach((b, i) => { b.firstChild.style.transform = `rotate(${rot[i] * 90}deg)`; b.classList.toggle('lit', f.lit.has(i)); }); return f; };
    tiles.forEach((b, i) => { b.onclick = () => { if (over) return; rot[i]++; io.beep(240 + (rot[i] % 4) * 40, .04); const f = draw(); io.progress(f.done ? 1 : Math.min(.95, f.lit.size / ch.len)); if (f.done) { over = true; $(el, '.end').classList.add('lit'); io.done(rot.map(r => r % 4)); } }; });
    draw(); return keys(k => { const at = tiles.indexOf(document.activeElement), d = { ArrowUp: -n, ArrowDown: n, ArrowLeft: -1, ArrowRight: 1 }[k]; if (d) { tiles[Math.max(0, Math.min(24, (at < 0 ? 0 : at + d)))].focus(); return true; } });
  },

  memory(el, ch, io) {
    el.innerHTML = `<div class="cards">${ch.deck.map((c, i) => `<button id="m${i}" aria-label="Card ${i + 1}"><svg viewBox="-34 -34 68 68" aria-hidden="true">${CARDS[c]}</svg></button>`).join('')}</div>`;
    const cards = $$(el, '.cards button'), moves = [], got = new Set(); let up = [], timer;
    const turnBack = () => { clearTimeout(timer); up.forEach(i => { if (!got.has(i)) cards[i].classList.remove('up'); }); up = []; };
    cards.forEach((b, i) => { b.onclick = () => {
      if (got.has(i) || (up.length === 1 && up[0] === i)) return; if (up.length === 2) turnBack();
      up.push(i); b.classList.add('up'); io.beep(360, .04); if (up.length < 2) return;
      moves.push([...up]); if (ch.deck[up[0]] === ch.deck[up[1]]) { up.forEach(j => { got.add(j); cards[j].classList.add('got'); }); up = []; io.beep(760, .12); io.progress(got.size / 12); if (got.size === 12) io.done(moves); }
      else timer = setTimeout(turnBack, 750);
    }; });
    return () => clearTimeout(timer);
  },
};

// The lock drawn on each locker door.
const I = s => `<svg viewBox="0 0 64 64" aria-hidden="true">${s}</svg>`;
export const ICONS = {
  mash: I('<path d="M6 40h52v16H6z" fill="#141a3f"/><path d="M14 30h36v12a18 7 0 0 1-36 0z" fill="#a81526"/><ellipse cx="32" cy="29" rx="18" ry="9" fill="#f0414c"/><ellipse cx="26" cy="26" rx="6" ry="2.500" fill="#fff" opacity=".6"/>'),
  crank: I('<circle cx="28" cy="36" r="22" fill="#141a3f"/><path d="M30 22 19 38h7l-2 12 11-16h-7z" fill="#ffcf33"/><path d="M27 33 47 11l5 4-20 23z" fill="#cfd6f7"/><circle cx="51" cy="12" r="8" fill="#f0414c"/>'),
  sweet: I('<path d="M4 44a28 28 0 0 1 56 0z" fill="#141a3f"/><path d="M11 44a21 21 0 0 1 42 0" fill="none" stroke="#6b7bd6" stroke-width="7"/><path d="M39 24.200A21 21 0 0 1 50 34" fill="none" stroke="#3ddc68" stroke-width="7"/><path d="M29 43 43 22l-8 23z" fill="#f0414c"/><circle cx="32" cy="44" r="5" fill="#fff"/>'),
  sudoku: I('<rect x="8" y="8" width="48" height="48" rx="4" fill="#141a3f"/><path d="M12 12h12v12H12zM26 12h12v12H26zM40 12h12v12H40zM12 26h12v12H12zM40 26h12v12H40zM12 40h12v12H12zM26 40h12v12H26zM40 40h12v12H40z" fill="#fff"/><path d="M26 26h12v12H26z" fill="#f0414c"/>'),
  sneak: I('<rect x="8" y="18" width="48" height="36" rx="10" fill="#141a3f"/><path d="M29 6h6v14h-6z" fill="#141a3f"/><circle cx="32" cy="8" r="5" fill="#f0414c"/><path d="M14 36c8-12 28-12 36 0-8 12-28 12-36 0z" fill="#fff"/><circle cx="32" cy="36" r="7" fill="#f0414c"/><circle cx="32" cy="36" r="3" fill="#141a3f"/>'),
  safe: I('<circle cx="32" cy="32" r="26" fill="#141a3f"/><circle cx="32" cy="32" r="21" fill="#e9edff"/><path d="M32 12v7M32 45v7M12 32h7M45 32h7M18 18l5 5M41 41l5 5M46 18l-5 5M18 46l5-5" stroke="#141a3f" stroke-width="3"/><circle cx="32" cy="32" r="9" fill="#f0414c"/>'),
  combo: I('<path d="M24 6h16v18h18v16H40v18H24V40H6V24h18z" fill="#141a3f"/><path d="m32 11 6 9H26zM32 53l-6-9h12zM11 32l9-6v12zM53 32l-9 6V26z" fill="#fff"/><circle cx="32" cy="32" r="5" fill="#f0414c"/>'),
  simon: I('<circle cx="32" cy="32" r="27" fill="#141a3f"/><path d="M29 10v19H10a22 22 0 0 1 19-19z" fill="#f0414c"/><path d="M35 10v19h19a22 22 0 0 0-19-19z" fill="#fff"/><path d="M29 54V35H10a22 22 0 0 0 19 19z" fill="#4fd1ff"/><path d="M35 54V35h19a22 22 0 0 1-19 19z" fill="#ff8fd0"/>'),
  wires: I('<rect x="4" y="8" width="56" height="48" rx="5" fill="#141a3f"/><g fill="none" stroke-width="5" stroke-linecap="round"><path d="M12 19c20 0 20 26 40 26" stroke="#f0414c"/><path d="M12 32c20 0 20-13 40-13" stroke="#4fd1ff"/><path d="M12 45c20 0 20-13 40-13" stroke="#ffcf33"/></g>'),
  shoot: I('<circle cx="32" cy="32" r="26" fill="#141a3f"/><circle cx="32" cy="32" r="20" fill="#fff"/><circle cx="32" cy="32" r="13" fill="#f0414c"/><circle cx="32" cy="32" r="5" fill="#fff"/><path d="M29 2h6v12h-6zM29 50h6v12h-6zM2 29h12v6H2zM50 29h12v6H50z" fill="#141a3f"/>'),
  pipes: I('<rect x="6" y="6" width="52" height="52" rx="5" fill="#141a3f"/><path d="M6 20h16v24h20V32h16" fill="none" stroke="#fff" stroke-width="8"/><path d="M6 20h16v12" fill="none" stroke="#f0414c" stroke-width="8"/>'),
  memory: I('<rect x="8" y="12" width="28" height="40" rx="4" fill="#141a3f" transform="rotate(-8 22 32)"/><rect x="27" y="12" width="28" height="40" rx="4" fill="#fff" stroke="#141a3f" stroke-width="3" transform="rotate(8 41 32)"/><path d="M41 42 31 32a5.500 5.500 0 0 1 10-5 5.500 5.500 0 0 1 10 5z" fill="#f0414c" transform="rotate(8 41 32)"/>'),
};
