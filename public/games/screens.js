// What each game looks like. rules.js decides what happens; this file draws it and passes presses along.
// Every screen gets (el, ch, send) and gives back draw(s, now), called on every frame, and sometimes stop().
import { KINDS, GAMES, DX, DY, make, start, tick, check, stepAt, fishAt, crateAt, carsAt, near, gapAt, shown, pieceAt, SPIN } from './rules.js';
export { KINDS, make, check };

const $ = (el, s) => el.querySelector(s), $$ = (el, s) => [...el.querySelectorAll(s)], upTo = n => [...Array(n).keys()];
const flash = (el, c) => { el.classList.remove(c); void el.offsetWidth; el.classList.add(c); };
const DIR = { ArrowUp: 0, w: 0, ArrowRight: 1, d: 1, ArrowDown: 2, s: 2, ArrowLeft: 3, a: 3 }, SPACE = { ' ': 0, Enter: 0, ArrowUp: 0 };
const ARROW = 'M0-30 26 0H11V28H-11V0H-26Z';
const PAD = `<div class="dpad">${['Up', 'Right', 'Down', 'Left'].map((n, d) => `<button class="d${d}" data-v="${d}" aria-label="${n}"><svg viewBox="-34 -34 68 68" aria-hidden="true"><path d="${ARROW}" transform="rotate(${d * 90})"/></svg></button>`).join('')}</div>`;
const KEYART = '<circle cx="-13" r="10" fill="none" stroke-width="6"/><path d="M-3 0H20M12 0V10M20 0V8" fill="none" stroke-width="6"/>';

const press = (el, sel, send) => { for (const b of $$(el, sel)) { b.onpointerdown = e => { e.preventDefault(); b.releasePointerCapture?.(e.pointerId); flash(b, 'hit'); send(+b.dataset.v); }; b.onclick = e => { if (e.detail === 0) send(+b.dataset.v); }; } }; // detail 0 is a click from the keyboard
const anywhere = (el, send) => { el.classList.add('tap'); el.onpointerdown = e => { e.preventDefault(); send(0); }; };
const swipes = (el, send) => { let from = null; el.addEventListener('pointerdown', e => { if (!e.target.closest('.dpad')) { from = [e.clientX, e.clientY]; el.setPointerCapture(e.pointerId); } });
  el.addEventListener('pointermove', e => { if (!from) return; const x = e.clientX - from[0], y = e.clientY - from[1]; if (Math.max(Math.abs(x), Math.abs(y)) < 24) return; send(Math.abs(x) > Math.abs(y) ? x > 0 ? 1 : 3 : y > 0 ? 2 : 0); from = [e.clientX, e.clientY]; });
  el.addEventListener('pointerup', () => { from = null; }); el.addEventListener('pointercancel', () => { from = null; }); };
const onKeys = (map, send) => { const f = e => { if (e.ctrlKey || e.metaKey || e.altKey) return; const v = map[e.key.length === 1 ? e.key.toLowerCase() : e.key]; if (v === undefined || e.key === 'Enter' && e.target.closest?.('button')) return; e.preventDefault(); if (!e.repeat) send(v); }; addEventListener('keydown', f); return () => removeEventListener('keydown', f); };
const holding = (el, btn, send) => { // held is 1, let go is 0, by finger, mouse, space bar or up arrow
  let held = false; const set = v => { if (held !== v) { held = v; btn.classList.toggle('down', v); send(v ? 1 : 0); } }, key = e => e.key === ' ' || e.key === 'ArrowUp';
  el.classList.add('tap'); el.onpointerdown = e => { e.preventDefault(); el.setPointerCapture(e.pointerId); set(true); }; el.onpointerup = el.onpointercancel = () => set(false);
  const kd = e => { if (key(e)) { e.preventDefault(); set(true); } }, ku = e => { if (key(e)) set(false); }, off = () => set(false); addEventListener('keydown', kd); addEventListener('keyup', ku); addEventListener('blur', off);
  return () => { removeEventListener('keydown', kd); removeEventListener('keyup', ku); removeEventListener('blur', off); };
};
const YOU = '<path d="M-22 26V-2A22 22 0 0 1 22-2V26Z" fill="#ffd23f"/><path d="M-22-4H22L30 3H-22Z" fill="#2743e3"/><path d="M-22-4A22 20 0 0 1 22-4Z" fill="#2743e3"/><circle cx="-7" cy="11" r="3.500" fill="#2a1230"/><circle cx="9" cy="11" r="3.500" fill="#2a1230"/>';
const crate = (x, y, w, h, c = '') => `<g class="crate ${c}"><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#dca468"/><rect x="${x}" y="${y + h * .78}" width="${w}" height="${h * .22}" fill="#b97f45"/><rect x="${x + w / 2 - Math.min(w, h) * .13}" y="${y}" width="${Math.min(w, h) * .26}" height="${h * .52}" fill="#2743e3"/></g>`;

const SCREENS = {
  snake(el, ch, send) {
    const n = ch.n, C = 20, spot = i => [i % n * C, Math.floor(i / n) * C]; let was = -1;
    el.innerHTML = `<p class="call"></p><svg class="board" viewBox="0 0 ${n * C} ${n * C}" role="img" aria-label="Snake board"><rect width="100%" height="100%" fill="#170819"/><g fill="#23102a">${upTo(n * n).filter(i => i % 2).map(i => `<rect x="${spot(i)[0]}" y="${spot(i)[1]}" width="${C}" height="${C}"/>`).join('')}</g><g class="live"></g></svg>${PAD}`;
    const live = $(el, '.live'), call = $(el, '.call'); press(el, '.dpad button', send); swipes(el, send);
    return { keys: DIR, draw(s) {
      const now = Math.floor(s.k / 7) * 100 + s.good; if (now === was) return; was = now; call.textContent = `${s.got} of ${ch.need}`;
      const [fx, fy] = spot(s.food), [hx, hy] = spot(s.body[0]), e = [[6, 5, 14, 5], [15, 6, 15, 14], [6, 15, 14, 15], [5, 6, 5, 14]][s.dir];
      live.innerHTML = `<circle cx="${fx + 10}" cy="${fy + 11}" r="7.500" fill="#ff6b57"/><path d="M${fx + 10} ${fy + 5}q1-4 6-4-1 5-6 4" fill="#3ddc84"/>` + s.body.map((b, i) => { const [x, y] = spot(b); return `<rect x="${x + 1}" y="${y + 1}" width="18" height="18" rx="${i ? 5 : 7}" fill="${i ? i % 2 ? '#ffd23f' : '#f5b81f' : '#ffe27a'}"/>`; }).join('') + `<g fill="#2a1230"><circle cx="${hx + e[0]}" cy="${hy + e[1]}" r="2.400"/><circle cx="${hx + e[2]}" cy="${hy + e[3]}" r="2.400"/></g>`;
    } };
  },

  reel(el, ch, send) {
    const Y = v => 310 - v * .3, H = ch.bar * .3;
    el.innerHTML = `<svg class="board" viewBox="0 0 210 320" role="img" aria-label="Fishing line"><rect x="20" y="6" width="110" height="308" rx="16" fill="#123a5c"/><g fill="none" stroke="#1d5583" stroke-width="4" stroke-linecap="round">${[60, 130, 200, 270].map(y => `<path d="M34 ${y}q11-9 22 0t22 0 22 0 16-4"/>`).join('')}</g><rect class="net" x="26" width="98" height="${H}" rx="12" fill="#17a673"/>
      <g class="fish"><path d="M-24 0C-12-17 14-15 24 0 14 15-12 17-24 0Z" fill="#ff9a3d"/><path d="M-20 0-38-13V13Z" fill="#ee6c1d"/><circle cx="12" cy="-4" r="3.500" fill="#2a1230"/></g><rect x="152" y="6" width="38" height="308" rx="16" fill="#170819"/><clipPath id="tube"><rect x="157" y="11" width="28" height="298" rx="12"/></clipPath><g clip-path="url(#tube)"><rect class="fill" x="157" y="11" width="28" height="298" fill="#ffd23f"/></g></svg><button class="big" tabindex="-1">Hold to pull up</button>`;
    const net = $(el, '.net'), fish = $(el, '.fish'), fill = $(el, '.fill'), stop = holding(el, $(el, '.big'), send);
    return { draw(s) { net.setAttribute('y', Y(s.y) - H / 2); net.setAttribute('fill', s.on ? '#2bd592' : '#17a673'); fish.setAttribute('transform', `translate(75 ${Y(fishAt(ch, s.k))}) rotate(${s.on ? Math.sin(s.k / 3) * 7 : 0})`); fill.setAttribute('transform', `translate(0 ${298 * (1 - s.fill / ch.need)})`); }, stop };
  },

  stack(el, ch, send) {
    const H = Math.floor(860 / (ch.need + 1)), y = i => 1018 - (i + 1) * H; let was = '';
    el.innerHTML = `<p class="call"></p><svg class="board" viewBox="0 0 1000 1030" role="img" aria-label="A stack of crates"><rect width="1000" height="1030" fill="#3b1c42"/><path d="M0 1018H1000V1030H0Z" fill="#170819"/><path d="M0 ${y(ch.need) - 4}H1000" stroke="#ffd23f" stroke-width="6" stroke-dasharray="26 20" opacity=".6"/><g class="done"></g><g class="now"></g></svg>`;
    const done = $(el, '.done'), now = $(el, '.now'), call = $(el, '.call'); anywhere(el, send);
    return { keys: SPACE, draw(s) {
      const id = s.tower.length + ':' + s.n; if (id !== was) { was = id; done.innerHTML = s.tower.map((c, i) => crate(c.x - c.w / 2, y(i), c.w, H - 4)).join(''); const w = s.tower.at(-1).w; now.innerHTML = s.done ? '' : crate(-w / 2, y(s.tower.length) - 14, w, H - 4); call.textContent = s.n && s.neat && s.good ? 'Neat!' : `${s.tower.length - 1} of ${ch.need}`; }
      now.setAttribute('transform', `translate(${crateAt(ch, s)} 0)`); now.setAttribute('opacity', s.k < s.from ? 0 : 1);
    } };
  },

  cross(el, ch, send) {
    const R = 72, Y = y => (10 - y) * R, PAINT = [['#ff6b57', '#c43a28'], ['#4fc3ff', '#1c86c4'], ['#ffffff', '#cbb8cf']];
    el.innerHTML = `<p class="call"></p><svg class="board" viewBox="0 0 700 ${R * 11}" role="img" aria-label="A busy road"><rect width="700" height="${R * 11}" fill="#4a3350"/>${ch.lanes.map((l, y) => l ? y % 5 === 4 ? '' : `<path d="M0 ${Y(y)}H700" stroke="#8d7392" stroke-width="4" stroke-dasharray="40 34"/>` : `<rect y="${Y(y)}" width="700" height="${R}" fill="#17a673"/><rect y="${Y(y) + R - 8}" width="700" height="8" fill="#0f7a53"/>`).join('')}
      <g class="keys" stroke="#ffd23f">${upTo(7).map(x => `<g transform="translate(${x * 100 + 48} ${Y(10) + 32})">${KEYART}</g>`).join('')}</g><g class="cars"></g><g class="you"><ellipse cy="26" rx="26" ry="6" fill="#0004"/>${YOU}<g class="got" stroke="#ffd23f" transform="translate(4 -34) scale(.8)">${KEYART}</g></g></svg>${PAD}`;
    const cars = $(el, '.cars'), you = $(el, '.you'), got = $(el, '.got'), keys = $(el, '.keys'), call = $(el, '.call'); press(el, '.dpad button', send); swipes(el, send);
    return { keys: DIR, draw(s) {
      cars.innerHTML = ch.lanes.map((l, y) => l ? carsAt(l, s.k).map(c => { const [a, b] = PAINT[l.look], w = l.len / 10, front = l.v > 0 ? w - 26 : 10; return `<g transform="translate(${c / 10} ${Y(y) + 9})"><rect width="${w}" height="54" rx="13" fill="${a}"/><rect y="40" width="${w}" height="14" rx="7" fill="${b}"/><rect x="${front}" y="10" width="16" height="26" rx="5" fill="#2a1230"/></g>`; }).join('') : '').join('');
      you.setAttribute('transform', `translate(${s.x * 100 + 50} ${Y(s.y) + 38})`); got.style.display = s.key ? '' : 'none'; keys.style.opacity = s.key ? .25 : 1; call.textContent = s.key ? 'Now bring it home' : 'Get the key';
    } };
  },

  beat(el, ch, send) {
    const LINE = 330, V = 4.6, LANES = [['#4fc3ff', '<path d="M-20-20H20V20H-20Z"/>'], ['#ffd23f', '<circle r="23"/>'], ['#ff7d9c', '<path d="M0-27 27 0 0 27-27 0Z"/>']], X = l => 60 + l * 110; let was = '';
    el.innerHTML = `<p class="call"></p><svg class="board" viewBox="0 0 340 380" role="img" aria-label="Falling notes"><rect width="340" height="380" fill="#170819"/>${[0, 1, 2].map(l => `<rect x="${X(l) - 46}" width="92" height="380" fill="#2f1736"/>`).join('')}<g class="notes"></g><path d="M8 ${LINE}H332" stroke="#fff" stroke-width="4"/>${LANES.map(([c, d], l) => `<g transform="translate(${X(l)} ${LINE})" fill="none" stroke="${c}" stroke-width="5">${d}</g>`).join('')}</svg>
      <div class="lanes">${LANES.map(([c, d], l) => `<button data-v="${l}" style="--c:${c}" aria-label="Pad ${l + 1}"><svg viewBox="-32 -32 64 64" aria-hidden="true">${d}</svg></button>`).join('')}</div>`;
    const notes = $(el, '.notes'), call = $(el, '.call'); press(el, '.lanes button', send);
    return { keys: { ArrowLeft: 0, ArrowDown: 1, ArrowUp: 1, ArrowRight: 2, a: 0, s: 1, d: 2, 1: 0, 2: 1, 3: 2 }, draw(s) {
      notes.innerHTML = near(ch, s.k, 12, 76).filter(([i]) => !s.hit[i]).map(([, at, l]) => `<g transform="translate(${X(l)} ${LINE - (at - s.k) * V})" fill="${LANES[l][0]}" ${at < s.k - ch.slack ? 'opacity=".25"' : ''}>${LANES[l][1]}</g>`).join('');
      const t = `${s.got} of ${ch.need}`; if (t !== was) call.textContent = was = t;
    } };
  },

  run(el, ch, send) {
    const S = .62, G = 200;
    el.innerHTML = `<p class="call">Tap to jump</p><svg class="board" viewBox="0 0 480 250" role="img" aria-label="A runner and crates"><rect width="480" height="250" fill="#3b1c42"/><g class="far" fill="#4d2955">${upTo(14).map(i => `<rect x="${i * 90}" y="${70 + i * 37 % 60}" width="62" height="${130 - i * 37 % 60}"/>`).join('')}</g><rect y="${G}" width="480" height="50" fill="#17a673"/><rect y="${G}" width="480" height="8" fill="#2bd592"/>
      <g class="road">${ch.crates.map(([x, w]) => crate(x * S, G - 42, w * S, 42)).join('')}<path d="M${(ch.goal + 25) * S} ${G}V${G - 120}" stroke="#fff" stroke-width="6"/><path d="M${(ch.goal + 25) * S} ${G - 120}l54 20-54 20z" fill="#ff6b57"/></g>
      <g class="you"><g class="body"><rect x="-15" y="-46" width="30" height="34" rx="12" fill="#ffd23f"/><path d="M-15-36H19V-28H-15Z" fill="#2743e3"/><circle cx="7" cy="-23" r="2.800" fill="#2a1230"/></g><g stroke="#ffd23f" stroke-width="8" stroke-linecap="round"><path class="l1" d="M-6-12V0"/><path class="l2" d="M6-12V0"/></g></g></svg>`;
    const road = $(el, '.road'), far = $(el, '.far'), you = $(el, '.you'), l1 = $(el, '.l1'), l2 = $(el, '.l2'), call = $(el, '.call'); anywhere(el, send);
    return { keys: SPACE, draw(s) {
      const f = s.up / ch.air, h = s.up ? 4 * f * (1 - f) * 92 : 0, w = s.up || s.down ? 5 : Math.sin(s.k * .55) * 9; road.setAttribute('transform', `translate(${110 - s.x * S} 0)`); far.setAttribute('transform', `translate(${-(s.x * .12 % 700)} 0)`);
      you.setAttribute('transform', `translate(110 ${G - h}) rotate(${s.down ? -60 : 0})`); l1.setAttribute('d', `M-6-12L${-6 + w} 0`); l2.setAttribute('d', `M6-12L${6 - w} 0`); call.textContent = s.down ? 'Oof!' : `${Math.min(100, Math.floor(s.x / ch.goal * 100))}% of the way`;
    } };
  },

  rings(el, ch, send) {
    const R = i => 100 - i * 12.5, at = (r, deg) => { const a = (deg - 90) * Math.PI / 180; return `${(r * Math.cos(a)).toFixed(2)} ${(r * Math.sin(a)).toFixed(2)}`; };
    el.innerHTML = `<p class="call"></p><svg class="board" viewBox="-124 -124 248 248" role="img" aria-label="Spinning rings"><circle r="122" fill="#170819"/>${ch.rings.map((g, i) => { const h = g.gap / 2000; return `<path class="ring" d="M${at(R(i), h)}A${R(i)} ${R(i)} 0 1 1 ${at(R(i), 360 - h)}" fill="none" stroke-width="7"/>`; }).join('')}<g stroke="#ffd23f" transform="scale(.36)">${KEYART}</g><circle class="ball" r="5.500" fill="#ffd23f"/></svg><button class="big" tabindex="-1">Hop in</button>`;
    const rings = $$(el, '.ring'), ball = $(el, '.ball'), call = $(el, '.call'); anywhere(el, send); let y = -112;
    return { keys: SPACE, draw(s) { rings.forEach((r, i) => { r.setAttribute('transform', `rotate(${gapAt(ch.rings[i], s.k) / 1000})`); r.setAttribute('stroke', i < s.in ? '#17a673' : i === s.in ? '#fff' : '#7b5a82'); }); const to = s.done ? 0 : -(s.in ? R(s.in - 1) - 7.5 : 112); y += (to - y) * .35; ball.setAttribute('cy', y); call.textContent = `Ring ${Math.min(ch.rings.length, s.in + 1)} of ${ch.rings.length}`; } };
  },

  count(el, ch, send) {
    el.innerHTML = `<p class="call"></p><div class="nums">${ch.nums.map((n, i) => `<button data-v="${i}">${n}</button>`).join('')}</div>`; const b = $$(el, '.nums button'), call = $(el, '.call'), box = $(el, '.nums'); press(el, '.nums button', send);
    return { draw(s) { const ice = s.k < s.ready; box.classList.toggle('ice', ice); call.textContent = ice ? 'Wrong one. Hang on…' : `Find ${Math.min(20, s.next)}`; b.forEach((x, i) => x.classList.toggle('ok', ch.nums[i] < s.next)); } };
  },

  slot(el, ch, send) {
    let x = 0, y = 0, dir = 0, d = 'M0 0', tight = ''; const go = (a, l) => { x += Math.round(Math.cos(a * Math.PI / 2)) * l; y += Math.round(Math.sin(a * Math.PI / 2)) * l; };
    for (const [long, turn] of ch.track) { const from = `M${x} ${y}`, r = long === 94 ? 60 : 40; if (!turn) { go(dir, long); d += `L${x} ${y}`; continue; } go(dir, r); dir += turn; go(dir, r); const arc = `A${r} ${r} 0 0 ${turn > 0 ? 1 : 0} ${x} ${y}`; d += arc; if (r === 40) tight += from + arc; }
    const long = ch.track.reduce((a, p) => a + p[0], 0), side = ch.flip ? -1 : 1;
    el.innerHTML = `<p class="call"></p><svg class="board" role="img" aria-label="A slot car track"><g transform="scale(${side} 1)" fill="none" stroke-linejoin="round"><path d="${d}" stroke="#170819" stroke-width="58"/><path d="${d}" stroke="#7b5a82" stroke-width="50"/><path d="${tight}" stroke="#ee4430" stroke-width="50"/><path d="${d}" stroke="#4a3350" stroke-width="40"/><path class="lane" d="${d}" stroke="#ffc4d3" stroke-width="4"/><path d="M0-20V20" stroke="#fff" stroke-width="9" stroke-dasharray="5 5"/>
      <g class="car" stroke="none"><path d="M-20-11H16L24-5V5L16 11H-20Z" fill="#ffd23f"/><path d="M-22-13H-14V13H-22Z" fill="#2743e3"/><path d="M2-7H10V7H2Z" fill="#2a1230"/><path d="M-12-15H-3V-10H-12ZM8-15H17V-10H8ZM-12 10H-3V15H-12ZM8 10H17V15H8Z" fill="#170819"/></g></g></svg><button class="big" tabindex="-1">Hold for speed</button>`;
    const lane = $(el, '.lane'), car = $(el, '.car'), call = $(el, '.call'), b = lane.getBBox(), all = lane.getTotalLength(), spot = at => lane.getPointAtLength(((at % long) + long) % long / long * all), stop = holding(el, $(el, '.big'), send); let was = 0;
    $(el, 'svg').setAttribute('viewBox', `${side < 0 ? -b.x - b.width - 34 : b.x - 34} ${b.y - 34} ${b.width + 68} ${b.height + 68}`);
    return { stop, draw(s) {
      const flying = s.off > 22, at = flying ? was : s.at, p = spot(at), q = spot(at + 3), a = Math.atan2(q.y - p.y, q.x - p.x) * 180 / Math.PI, slide = flying ? 50 - s.off : 0; if (!flying) was = s.at;
      const [, turn] = pieceAt(ch, at), out = (a - 90 * turn) * Math.PI / 180; car.setAttribute('transform', `translate(${p.x + Math.cos(out) * slide} ${p.y + Math.sin(out) * slide}) rotate(${a + (flying ? slide * 22 : turn * s.heat / SPIN * 38)})`);
      car.setAttribute('opacity', s.off && !flying && s.off % 8 < 4 ? .3 : 1); call.textContent = s.off ? 'Too fast!' : `Lap ${Math.min(ch.laps, s.lap + 1)} of ${ch.laps}`;
    } };
  },

  path(el, ch, send) {
    el.innerHTML = `<p class="call" aria-live="polite"></p><div class="walk">${upTo(25).map(i => `<button data-v="${i}" aria-label="Row ${Math.floor(i / 5) + 1}, tile ${i % 5 + 1}"></button>`).join('')}</div>`; const b = $$(el, '.walk button'), call = $(el, '.call'), box = $(el, '.walk'); press(el, '.walk button', send); let said = '';
    return { draw(s) {
      if (s.done) { call.textContent = 'All three!'; return; } const p = ch.paths[s.n], t = s.k - s.from, showing = t < shown(p); box.classList.toggle('watch', showing);
      b.forEach((x, i) => { const at = p.indexOf(i); x.classList.toggle('lit', at >= 0 && (showing ? t >= at * 9 : at < s.i)); }); const now = t < 0 ? (s.i || !s.bad ? '' : 'Not that one') : showing ? `Path ${s.n + 1} of 3. Watch…` : 'Your turn, from the bottom'; if (now && now !== said) call.textContent = said = now;
    } };
  },

  tiles(el, ch, send) {
    const C = 100, KINDS4 = [['#4fc3ff', 'M-20-20H20V20H-20Z'], ['#ffd23f', 'M0-24A24 24 0 1 1 0 24 24 24 0 1 1 0-24Z'], ['#ff7d9c', 'M0-29 29 0 0 29-29 0Z'], ['#3ddc84', 'M0-26 27 22H-27Z']], face = (c, w) => `<rect x="${-w / 2}" y="${-w / 2}" width="${w}" height="${w}" rx="7" fill="${KINDS4[c][0]}"/><path d="${KINDS4[c][1]}" fill="#2a1230" transform="scale(${w / 90})"/>`;
    el.innerHTML = `<p class="call"></p><svg class="board" viewBox="0 0 300 392" role="img" aria-label="Nine tiles and a sign"><rect width="300" height="82" rx="6" fill="#fff"/><text x="62" y="50" font-size="25" font-weight="700" fill="#2a1230">Stand on</text><g class="want" transform="translate(222 38)"></g><rect y="74" width="300" height="8" fill="#e7d3dc"/><rect class="time" y="74" width="300" height="8" fill="#ee4430"/><rect y="92" width="300" height="300" rx="6" fill="#170819"/><g class="floor" transform="translate(50 142)"></g><g class="you"><g class="me">${YOU}</g></g></svg>${PAD}`;
    const want = $(el, '.want'), time = $(el, '.time'), floor = $(el, '.floor'), you = $(el, '.you'), me = $(el, '.me'), call = $(el, '.call'); press(el, '.dpad button', send); swipes(el, send); let was = -1, x = 150, y = 242;
    return { keys: DIR, draw(s) {
      const g = ch.rounds[s.n % ch.rounds.length]; if (was !== s.n) { was = s.n; want.innerHTML = face(g.want, 58); floor.innerHTML = g.grid.map((c, i) => `<g transform="translate(${i % 3 * C} ${Math.floor(i / 3) * C})"><g class="tile">${face(c, 90)}</g></g>`).join(''); }
      const left = s.drop ? 0 : 1 - (s.k - s.from) / g.time; time.setAttribute('width', Math.max(0, 300 * left)); floor.classList.toggle('shaky', !s.drop && left < .35); [...floor.children].forEach((t, i) => t.classList.toggle('gone', !!s.drop && g.grid[i] !== g.want));
      const X = s.at % 3 * C + 50, Y = Math.floor(s.at / 3) * C + 142; x += (X - x) * .45; y += (Y - y) * .45; you.setAttribute('transform', `translate(${x} ${y - 4})`); me.setAttribute('transform', s.fell ? `scale(${Math.max(0, 1 - (s.k - s.drop) / 16)})` : `translate(0 ${s.k - s.ready < 0 ? -9 : 0})`); call.textContent = s.fell ? 'Down you go!' : `${s.got} of ${ch.need}`;
    } };
  },

  flags(el, ch, send) {
    const PEN = ['<path d="M0-40 50-24 0-8Z" fill="#4fc3ff"/>', '<path d="M0-42H46V-6H0Z" fill="#ffd23f"/>'], flag = (i, k = 1) => `<g transform="scale(${i || k < 0 ? 1 : -1} 1)">${PEN[i]}<path d="M0-44V14" stroke="#fff" stroke-width="6" stroke-linecap="round"/></g>`;
    el.innerHTML = `<p class="call"></p><svg class="board" viewBox="0 0 340 300" role="img" aria-label="A box holding two flags"><rect width="340" height="300" rx="6" fill="#170819"/><path d="M0 262H340V300H0Z" fill="#4a3350"/><g class="arm a0">${flag(0)}</g><g class="arm a1">${flag(1)}</g><path d="M104 150 84 132H256L236 150Z" fill="#edc08a"/><rect x="104" y="150" width="132" height="122" fill="#dca468"/><path d="M104 150H236V156H104Z" fill="#7a4d26"/><path d="M158 156H182V196H158Z" fill="#2743e3"/><g fill="#2a1230"><circle cx="140" cy="212" r="8"/><circle cx="200" cy="212" r="8"/></g><path class="mouth" fill="none" stroke="#2a1230" stroke-width="6" stroke-linecap="round"/><rect x="104" y="280" width="132" height="8" fill="#170819"/><rect class="time" x="104" y="280" width="132" height="8" fill="#ee4430"/></svg>
      <div class="lanes pair">${[0, 1].map(i => `<button data-v="${i}" style="--c:${i ? '#8a6a00' : '#17608a'}" aria-label="${i ? 'Right, yellow' : 'Left, blue'} flag"><svg viewBox="-60 -50 120 70" aria-hidden="true"><g transform="translate(${i ? -22 : 22} 0)">${flag(i)}</g></svg></button>`).join('')}</div>`;
    const arms = $$(el, '.arm'), mouth = $(el, '.mouth'), time = $(el, '.time'), call = $(el, '.call'), y = [180, 180]; press(el, '.lanes button', send);
    return { keys: { ArrowLeft: 0, ArrowRight: 1, a: 0, d: 1, 1: 0, 2: 1 }, draw(s) {
      const cue = ch.cues[s.n % ch.cues.length][1], up = s.k >= s.up && !s.done; arms.forEach((a, i) => { const to = up && (cue === 2 || cue === i) ? 92 : 214; y[i] += (to - y[i]) * .6; a.setAttribute('transform', `translate(${i ? 262 : 78} ${y[i]})`); });
      const sad = !up && s.last === false; mouth.setAttribute('d', sad ? 'M154 244q16-14 32 0' : up ? 'M162 238h16' : 'M154 234q16 14 32 0'); time.setAttribute('width', up ? Math.max(0, 132 * (1 - (s.k - s.up) / (cue === 2 ? 38 : Math.max(44, 64 - s.n)))) : 0); call.textContent = sad ? 'Oops!' : `${s.got} of ${ch.need}`;
    } };
  },
};

// Runs one game in `el`. io.t() is milliseconds since it began. Calls io.done(proof) once, with every press and the step it landed on.
export function play(kind, el, ch, io) {
  const s = start(kind, ch), proof = []; let over = false, good = 0, bad = 0, id;
  const catchUp = () => { const to = stepAt(io.t()); while (s.k < to && !s.done) tick(kind, ch, s); };
  const settle = () => {
    if (s.good > good) io.beep(420 + Math.min(12, s.good) * 40, .09); if (s.bad > bad) { io.beep(120, .22, 'sawtooth'); flash(el, 'shake'); } good = s.good; bad = s.bad; io.progress(GAMES[kind].far(ch, s));
    if (s.done && !over) { over = true; proof.length || proof.push([0, 0]); requestAnimationFrame(() => screen.draw(s)); io.done(proof); }
  };
  const send = v => { if (over) return; catchUp(); if (!s.done && proof.length < 6000) { proof.push([s.k, v]); GAMES[kind].input(ch, s, v); } settle(); };
  const screen = SCREENS[kind](el, ch, send), off = screen.keys ? onKeys(screen.keys, send) : null;
  const box = el.querySelector(':scope > svg')?.viewBox.baseVal; if (box) el.style.setProperty('--shape', box.width / box.height); // so nothing shows past the board's edge
  id = requestAnimationFrame(function frame() { if (over) return; id = requestAnimationFrame(frame); catchUp(); settle(); if (!over) screen.draw(s); });
  return () => { over = true; cancelAnimationFrame(id); off?.(); screen.stop?.(); };
}

// The mark stamped on each box, in one ink.
const I = s => `<svg viewBox="0 0 64 64" aria-hidden="true" fill="currentColor">${s}</svg>`, L = 'fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"';
export const ICONS = {
  snake: I(`<path d="M12 50H40A8 8 0 0 0 40 34H24A8 8 0 0 1 24 18H42" ${L} stroke-width="9"/><circle cx="47" cy="18" r="9"/><circle cx="50" cy="15" r="2.500" fill="#dca468"/>`),
  reel: I(`<path d="M40 6V34A13 13 0 0 1 14 34V28" ${L} stroke-width="6"/><path d="M14 20 22 32H6Z"/><circle cx="40" cy="8" r="6"/><path d="M44 48C50 40 58 42 62 48 58 54 50 56 44 48L36 42V54Z"/>`),
  stack: I('<path d="M8 44H56V58H8ZM14 27H52V41H14ZM20 10H46V24H20Z"/>'),
  cross: I(`<path d="M6 8H12V56H6ZM52 8H58V56H52ZM29 8H35V18H29ZM29 27H35V37H29ZM29 46H35V56H29Z"/><path d="M17 32H26M21 27 27 32 21 37M38 32H47M43 27 49 32 43 37" ${L} stroke-width="4"/>`),
  beat: I('<path d="M24 10 54 4V42A9 8 0 1 1 48 35V17L30 21V50A9 8 0 1 1 24 43Z"/>'),
  run: I(`<circle cx="40" cy="10" r="7"/><path d="M36 21 26 36 38 43 34 58M26 36 20 48H8M20 24 34 21 44 31H54" ${L} stroke-width="7"/>`),
  rings: I(`<path d="M42 9A25 25 0 1 1 22 9" ${L} stroke-width="6"/><path d="M46 25A15 15 0 1 1 25 19" ${L} stroke-width="6"/><circle cx="32" cy="32" r="6"/><path d="M32 2V14" ${L} stroke-width="6"/>`),
  count: I(`<path d="M8 6H56V58H8Z" ${L} stroke-width="5"/><path d="M19 18 25 15V31M36 18C38 13 46 14 45 20 45 24 38 27 36 31H46M18 40H27L22 45C28 45 28 53 18 52M43 53V39L35 49H47" ${L} stroke-width="4"/>`),
  slot: I('<path d="M4 42V31L18 28 28 17H43L49 28 60 32V42H53A9 9 0 0 0 35 42H27A9 9 0 0 0 9 42Z"/><circle cx="18" cy="45" r="6.500"/><circle cx="44" cy="45" r="6.500"/><path d="M4 55H60V59H4Z"/>'),
  path: I('<path d="M6 44H20V58H6ZM6 27H20V41H6ZM25 27H39V41H25ZM44 27H58V41H44ZM44 10H58V24H44Z"/><path d="M6 10H20V24H6ZM25 10H39V24H25ZM25 44H39V58H25ZM44 44H58V58H44Z" opacity=".28"/>'),
  tiles: I('<path d="M5 5H29V29H5ZM35 5H59V29H35ZM5 35H29V59H5Z"/><path d="M40 40H54V54H40Z" opacity=".35"/><circle cx="47" cy="17" r="6" fill="#dca468"/>'),
  flags: I(`<path d="M8 6V58M56 6V58" ${L} stroke-width="6"/><path d="M11 6 30 16 11 27ZM53 30H35V46H53Z"/>`),
};
