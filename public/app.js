import { KINDS, make, check } from './challenges.js';
import { LOCKS, ICONS } from './locks.js';
import { live } from './api.js';

const $ = s => document.querySelector(s), esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const dlg = $('#race'), secs = ms => (ms / 1000).toFixed(1) + 's';
const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };
let S = null, me = null, skew = 0, game = null, sound = store.get('key-rush-sound') !== 'off', audio;

const beep = (f, len = .08, type = 'triangle') => {
  if (!sound) return; try { audio ??= new (window.AudioContext || window.webkitAudioContext)(); if (audio.state === 'suspended') audio.resume();
    const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime; o.type = type; o.frequency.value = f; g.gain.setValueAtTime(type === 'triangle' ? .16 : .05, t); g.gain.exponentialRampToValueAtTime(.001, t + len); o.connect(g).connect(audio.destination); o.start(t); o.stop(t + len); } catch {}
};
const isOpen = () => S.open || (S.opensAt && Date.now() + skew >= S.opensAt);

// Every key is gone: the giveaway is over, and the wall turns into a set of games.
const allGone = () => S.prizes.some(p => p.taken) && !S.prizes.some(p => p.ready && !p.taken), HELLO = $('#hello').textContent, shop = () => S.site.shopUrl && S.site.shopName;
function dress() { // the host's own words
  const { name, hello, shopName, shopUrl, makeOwn } = S.site; document.title = name; $('#name').textContent = name; $('#hello').textContent = allGone() ? 'Every key has been claimed, but you can still play any lock for fun.' : hello || HELLO;
  const has = t => S.prizes.some(p => p.tag === t); $('#isvr').hidden = !has('vr'); $('#notvr').hidden = !has('nonvr'); $('.which').hidden = !has('vr') && !has('nonvr');
  $('#shop').hidden = !shop(); if (shop()) { for (const e of document.querySelectorAll('.shopname')) e.textContent = shopName; $('#shop a').href = shopUrl; }
  $('#own').hidden = !makeOwn;
}

// ---- the wall ----
const needs = p => p.tag === 'nonvr' ? '<p class="needs"><b>Non-VR game.</b> No headset needed.</p>' : p.tag === 'vr' ? '<p class="needs"><b>VR game.</b> You’ll want a VR headset.</p>' : '';
function door(p, i) {
  const racing = S.racing[p.id] || 0, k = KINDS[p.kind], paint = p.tag === 'nonvr' ? 'myst' : i % 4 === 1 || i % 4 === 2 ? 'pine' : 'berry', tag = p.tag ? `<span class="novr">${p.tag === 'vr' ? 'VR' : 'Non-VR'}</span>` : '';
  if (p.taken) return `<button class="door gone ${paint}" data-id="${p.id}"><span class="plate">${i + 1}</span>${tag}<span class="leaf"></span><span class="tag"><b>Claimed</b> in ${secs(p.ms)}<u>Play for fun</u></span><strong>${esc(p.title)}</strong></button>`;
  return `<button class="door ${paint}" data-id="${p.id}" ${p.ready ? '' : 'disabled'}><span class="plate">${i + 1}</span>${tag}
    <span class="lock">${ICONS[p.kind]}</span><small>${p.ready ? k.name : 'Key not loaded yet'}</small><strong>${esc(p.title)}</strong>${racing ? `<span class="busy">${racing} racing</span>` : ''}</button>`;
}
function draw() {
  const left = S.prizes.filter(p => p.ready && !p.taken).length, gone = S.prizes.filter(p => p.taken).sort((a, b) => b.at - a.at);
  const at = document.activeElement?.dataset?.id;
  $('#wall').innerHTML = S.prizes.map(door).join(''); if (at) $(`#wall [data-id="${+at}"]`)?.focus();
  const over = allGone(); $('#left').textContent = over ? 'Every lock is still free to play' : S.prizes.length ? `${left} of ${S.prizes.length} still locked` : 'No lockers yet. The host is still setting up.';
  dress(); $('#rules').hidden = over; $('#after').hidden = !over;
  $('#limit').textContent = S.maxWins ? `Each person can win ${S.maxWins === 1 ? 'one key' : S.maxWins + ' keys'}.` : 'Win as many as you can.';
  $('#feed').innerHTML = gone.slice(0, 6).map(p => `<li><b>${esc(p.title)}</b> claimed in ${secs(p.ms)}</li>`).join('') || '<li>Nothing claimed yet. The first one is up for grabs.</li>';
  $('#mine').hidden = !me?.wins.length;
  $('#keys').innerHTML = (me?.wins || []).map(w => `<li><b>${esc(w.title)}</b>${w.keys.map(keyRow).join('')}</li>`).join('');
  clock();
}
const keyRow = k => `<span class="key"><code>${esc(k)}</code><button class="copy" data-copy="${esc(k)}">Copy</button><a href="https://store.steampowered.com/account/registerkey?key=${encodeURIComponent(k)}" target="_blank" rel="noopener noreferrer">Redeem on Steam</a></span>`;
function clock() {
  if (!S) return; if (allGone()) { $('#status').textContent = 'All keys claimed'; $('#status').className = 'on'; return; } const w = S.opensAt && !isOpen() ? S.opensAt - Date.now() - skew : null, n = Math.ceil((w || 0) / 1000), two = x => String(x).padStart(2, '0');
  $('#status').textContent = isOpen() ? 'Lockers are open' : w ? `Opens in ${n >= 86400 ? Math.floor(n / 86400) + 'd ' : ''}${two(Math.floor(n / 3600) % 24)}:${two(Math.floor(n / 60) % 60)}:${two(n % 60)}` : 'Not open yet';
  $('#status').className = isOpen() ? 'on' : '';
}
setInterval(clock, 500);

// ---- a race ----
function lost(p) { const n = S.prizes.filter(q => q.ready && !q.taken && q.id !== game?.id).length; return `<div class="end"><h2>Someone got there first</h2><p>The door opened in ${secs(p.ms)}. ${n ? `${n} more ${n === 1 ? 'locker is' : 'lockers are'} still locked.` : 'That was the last one.'}</p><button class="big" data-close>Back to the lockers</button><button class="again" data-fun>Play it for fun</button>${shop() ? `<p class="tip">Want a game either way? <a href="${esc(S.site.shopUrl)}" target="_blank" rel="noopener noreferrer">Visit ${esc(S.site.shopName)}</a></p>` : ''}</div>`; }
function openRace(id) {
  const p = S.prizes.find(p => p.id === id); if (!p) return; const k = KINDS[p.kind], full = S.maxWins && me?.wins.length >= S.maxWins;
  game = { id, p, on: false, fun: !!(p.taken || full) }; dlg.className = '';
  $('#title').textContent = p.title; $('#time').textContent = '0.0s'; $('#rivals').innerHTML = '';
  $('#stage').innerHTML = `<div class="intro"><span class="lock">${ICONS[p.kind]}</span><h2>${k.name}</h2><p>${k.how}</p>${p.taken ? `<p class="needs"><b>Just for fun.</b> This key is claimed. Time to beat: ${secs(p.ms)}</p>` : full ? '<p class="needs"><b>Just for fun.</b> You’ve already won your share, so this one won’t open.</p>' : needs(p)}<button class="big" id="go">Start</button><p class="err" role="alert"></p></div>`;
  $('#go').onclick = start; if (!dlg.open) dlg.showModal(); $('#go').focus({ preventScroll: true });
}
async function start() {
  const g = game, b = $('#go'); beep(440); if (g.fun) return play(g, { kind: g.p.kind, ch: make(g.p.kind) }); if (!isOpen()) { $('.err').textContent = 'The lockers are not open yet.'; return; }
  b.disabled = true; let a; try { a = await api.start(g.id); } catch (e) { if (game === g) { $('.err').textContent = e.message; b.disabled = false; } return; }
  if (game === g) play(g, a);
}
// A game for fun is made and checked right here. It never talks to the server, so there is no key for it to show.
function play(g, a) {
  const el = document.createElement('div'); el.className = 'play'; $('#stage').replaceChildren(el);
  const t0 = performance.now(); Object.assign(g, { on: true, v: 0, rivals: [], attempt: a.attempt }); if (g.fun) rivals(); else api.race(g.id);
  const io = { t: () => performance.now() - t0, beep, progress(v) { g.v = v; if (!g.fun) api.progress(v); }, async done(proof) {
    if (!g.on) return; g.on = false; g.v = 1; el.classList.add('over'); rivals(); let r;
    if (g.fun) { const ms = io.t(), ok = check(a.kind, a.ch, proof, Math.max(ms, KINDS[a.kind].min)); // no key at stake, so no such thing as too fast
      await new Promise(f => setTimeout(f, 250)); if (game === g) funEnd(g, ms, ok); return; }
    for (let i = 0; i < 4; i++) try { r = await api.finish(g.attempt, proof); break; } catch (e) { if (i === 3) r = { won: false, reason: 'net', text: e.message }; else await new Promise(f => setTimeout(f, 400)); }
    if (game === g) finish(g, r);
  } };
  g.stop = LOCKS[a.kind](el, a.ch, io); const tick = setInterval(() => { if (g.on) { $('#time').textContent = secs(io.t()); rivals(); } }, 100); g.clear = () => { g.stop?.(); clearInterval(tick); };
}
function rivals() {
  const g = game; if (!g?.rivals) return; const list = [{ name: 'You', v: g.v, me: 1 }, ...g.rivals.map((r, i) => ({ name: `Racer ${i + 1}`, v: r.v }))].slice(0, 6);
  $('#rivals').innerHTML = list.map(r => `<li class="${r.me ? 'me' : ''}"><span>${r.name}</span><i><b style="width:${Math.round(r.v * 100)}%"></b></i></li>`).join('');
}
function finish(g, r) {
  g.clear?.(); g.ended = true; api.race(null); if (r.ms && r.won) $('#time').textContent = secs(r.ms);
  if (r.won) {
    dlg.className = 'won'; [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => beep(f, .25), i * 110));
    $('#stage').innerHTML = `<div class="snow" aria-hidden="true"><i></i><i></i></div><div class="end"><div class="swing"><span class="lock">${ICONS[g.p.kind]}</span></div><h2>It’s yours</h2><p>${esc(r.title)}, opened in ${secs(r.ms)}.</p>${r.keys.map(keyRow).join('')}
      <p class="tip">Redeem it now while you’re here. It also stays under “Your keys” in this browser.</p><button class="big" data-close>Back to the lockers</button></div>`;
    api.refresh();
  } else if (r.reason === 'taken') $('#stage').innerHTML = lost({ ms: r.ms });
  else { const why = { check: 'The lock didn’t accept that run.', expired: 'That run timed out.', closed: 'The lockers have closed.', limit: 'You already have your share of keys.' }[r.reason] || r.text;
    $('#stage').innerHTML = `<div class="end"><h2>Still locked</h2><p>${esc(why)}</p><button class="big" id="again">Try again</button></div>`; $('#again').onclick = () => S.prizes.find(p => p.id === g.id)?.taken ? dlg.close() : openRace(g.id); }
}
function funEnd(g, ms, ok) {
  g.clear?.(); g.ended = true; $('#time').textContent = secs(ms); const win = g.p.taken && g.p.ms;
  if (ok) { dlg.className = 'won'; [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => beep(f, .25), i * 110)); }
  $('#stage').innerHTML = ok ? `<div class="snow" aria-hidden="true"><i></i><i></i></div><div class="end"><div class="swing"><span class="lock">${ICONS[g.p.kind]}</span></div><h2>You beat it</h2><p>${KINDS[g.p.kind].name} in ${secs(ms)}.${win ? ms < win ? ` That’s faster than the winner’s ${secs(win)}!` : ` The winner did it in ${secs(win)}.` : ''}</p>
      <p class="tip">${win ? 'This one was just for fun. Its key has already been claimed.' : 'This one was just for fun, so the locker is still up for grabs.'}</p><button class="big" data-fun>Play again</button><button class="again" data-close>Back to the lockers</button></div>`
    : '<div class="end"><h2>Not quite</h2><p>The lock didn’t accept that run.</p><button class="big" data-fun>Try again</button></div>';
}
function shut() { const g = game; game = null; if (g) { g.on = false; if (!g.ended) g.clear?.(); if (!g.fun) api.race(null); } $('#stage').replaceChildren(); }

// ---- wiring ----
const api = live({
  state(s) { skew = s.now - Date.now(); if (s.me !== undefined) me = s.me; S = s; draw(); const p = game && !game.ended && S.prizes.find(p => p.id === game.id);
    if (p?.taken && !game.fun && game.v !== 1) { game.on = false; game.ended = true; game.clear?.(); api.race(null); beep(160, .4, 'sawtooth'); $('#stage').innerHTML = lost(p); } },
  racing(n) { if (S) { S.racing = n; draw(); } }, rivals(list) { if (game) { game.rivals = list; rivals(); } },
  down() { $('#left').textContent = 'Can’t reach the lockers. Trying again…'; },
});
$('#wall').onclick = e => { const b = e.target.closest('button.door'); if (!b) return; openRace(+b.dataset.id); };
dlg.addEventListener('close', shut); addEventListener('click', async e => {
  if (e.target.closest('[data-close]')) dlg.close(); else if (e.target.closest('[data-fun]') && game) openRace(game.id);
  const c = e.target.closest('[data-copy]'); if (c) { try { await navigator.clipboard.writeText(c.dataset.copy); c.textContent = 'Copied'; } catch { getSelection().selectAllChildren(c.previousElementSibling); c.textContent = 'Selected'; } setTimeout(() => { c.textContent = 'Copy'; }, 1500); }
});
const mute = $('#sound'), label = () => { mute.textContent = sound ? 'Sound on' : 'Sound off'; mute.setAttribute('aria-pressed', sound); }; label();
mute.onclick = () => { sound = !sound; store.set('key-rush-sound', sound ? 'on' : 'off'); label(); beep(600); };
