import { live } from './api.js';
import { TAGS } from './tags.js';
import { shopCards } from './shops.js';

const $ = s => document.querySelector(s), esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const dlg = $('#race'), secs = ms => (ms / 1000).toFixed(1) + 's';
const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };
let S = null, me = null, skew = 0, game = null, G = null, sound = store.get('key-rush-sound') !== 'off', audio;

const beep = (f, len = .08, type = 'triangle') => {
  if (!sound) return; try { audio ??= new (window.AudioContext || window.webkitAudioContext)(); if (audio.state === 'suspended') audio.resume();
    const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime; o.type = type; o.frequency.value = f; g.gain.setValueAtTime(type === 'triangle' ? .16 : .05, t); g.gain.exponentialRampToValueAtTime(.001, t + len); o.connect(g).connect(audio.destination); o.start(t); o.stop(t + len); } catch {}
};
const fanfare = () => [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => beep(f, .25), i * 110));
const now = () => Date.now() + skew, isOpen = () => S.open || (S.opensAt && now() >= S.opensAt), canPlay = () => S.test || isOpen();

// The games themselves arrive when the doors open. Until then the server won't hand them out.
let fetching = false, tries = 0;
async function getGames() {
  if (G || fetching || !S?.shown) return; fetching = true;
  try { G = await import(`./games/screens.js${tries ? '?again=' + tries : ''}`); draw(); if (game && !game.on && !game.ended) openRace(game.id); }
  catch { tries++; setTimeout(getGames, 700 * tries); } finally { fetching = false; }
}
const QUESTION = '<svg viewBox="0 0 64 64" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"><path d="M20 22A12 12 0 1 1 38 31C33 34 32 36 32 41"/><path d="M32 54V54.100"/></svg>';
const icon = p => G?.ICONS[p.kind] ?? QUESTION, kindName = p => G?.KINDS[p.kind]?.name ?? 'Surprise game';

// Every key is gone: the giveaway is over, and the wall turns into a set of games.
const allGone = () => S.prizes.some(p => p.taken) && !S.prizes.some(p => p.ready && !p.taken), HELLO = $('#hello').textContent;
function dress() { // the host's own words
  const { name, hello, shops, makeOwn } = S.site; document.title = name; $('#name').textContent = name; $('#hello').textContent = allGone() ? 'Every key has been claimed, but you can still play any box for fun.' : hello || HELLO;
  const used = Object.entries(TAGS).filter(([t, v]) => v.legend && S.prizes.some(p => p.tag === t)); $('#which').hidden = !used.length; $('#which').innerHTML = used.map(([, v]) => `<li><i class="roll ${v.paint}"></i><span>${v.legend}</span></li>`).join('');
  $('#shop').hidden = !shops.length && !makeOwn; $('#shop .lead').hidden = !shops.length; $('#shop .shops').innerHTML = shopCards(shops); $('#shop .own').hidden = !makeOwn;
}

// ---- the wall ----
const two = x => String(x).padStart(2, '0');
function box(p, i) {
  const racing = S.racing[p.id] || 0, t = TAGS[p.tag] ?? TAGS[''], tag = t.badge ? `<span class="stick">${t.badge}</span>` : '', label = `<b class="num">${two(i + 1)}</b><span class="label">${esc(p.title)}</span>`;
  if (p.taken) return `<button class="box open ${t.paint}" data-id="${p.id}"><span class="hole"></span>${tag}<span class="won"><b>Claimed</b> in ${secs(p.ms)}</span><u>Play for fun</u>${label}</button>`;
  return `<button class="box ${t.paint}" data-id="${p.id}" ${p.ready ? '' : 'disabled'}><span class="tape"></span>${tag}<span class="stamp">${icon(p)}</span><small>${p.ready ? kindName(p) : 'No key in it yet'}</small>${label}${racing ? `<span class="busy">${racing} racing</span>` : ''}</button>`;
}
function draw() {
  const left = S.prizes.filter(p => p.ready && !p.taken).length, gone = S.prizes.filter(p => p.taken).sort((a, b) => b.at - a.at);
  const at = document.activeElement?.dataset?.id;
  $('#wall').innerHTML = S.prizes.map(box).join(''); if (at) $(`#wall [data-id="${+at}"]`)?.focus({ preventScroll: true });
  const over = allGone(); $('#left').textContent = over ? 'Every game is still free to play' : S.prizes.length ? `${left} of ${S.prizes.length} still sealed` : 'No boxes yet. The host is still packing.';
  dress(); $('#testing').hidden = !S.test; $('#rules').hidden = over; $('#after').hidden = !over;
  $('#limit').textContent = S.maxWins ? `Each person can win ${S.maxWins === 1 ? 'one key' : S.maxWins + ' keys'}.` : 'Win as many as you can.';
  $('#feed').innerHTML = gone.slice(0, 6).map(p => `<li><b>${esc(p.title)}</b> claimed in ${secs(p.ms)}</li>`).join('') || '<li>Nothing opened yet. The first one is up for grabs.</li>';
  $('#mine').hidden = !me?.wins.length;
  $('#keys').innerHTML = (me?.wins || []).map(w => `<li><b>${esc(w.title)}</b>${w.keys.map(keyRow).join('')}</li>`).join('');
  clock();
}
const keyRow = k => `<span class="key"><code>${esc(k)}</code><button class="copy" data-copy="${esc(k)}">Copy</button><a href="https://store.steampowered.com/account/registerkey?key=${encodeURIComponent(k)}" target="_blank" rel="noopener noreferrer">Redeem on Steam</a></span>`;
const until = () => { const n = Math.max(0, Math.ceil((S.opensAt - now()) / 1000)); return `${n >= 86400 ? Math.floor(n / 86400) + 'd ' : ''}${two(Math.floor(n / 3600) % 24)}:${two(Math.floor(n / 60) % 60)}:${two(n % 60)}`; };
let asked = 0;
function clock() {
  if (!S) return; const open = isOpen(), over = allGone(); $('#status').className = open || over ? 'on' : '';
  $('#status').textContent = over ? 'All keys claimed' : open ? 'The doors are open' : S.opensAt ? `Opens in ${until()}` : 'Not open yet';
  const w = $('#wait'); if (w) w.textContent = open ? 'Here we go…' : S.opensAt ? `The doors open in ${until()}.` : 'The doors aren’t open yet.';
  if (open && !S.shown && Date.now() - asked > 1500 + Math.random() * 1000) { asked = Date.now(); api.refresh().catch(() => {}); }
}
setInterval(clock, 250);

// ---- a race ----
const shopLine = () => S.site.shops.length ? `<p class="tip">Want a game either way? See ${S.site.shops.map(s => `<a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.name)}</a>`).join(' or ')}.</p>` : '';
function lost(p) { const n = S.prizes.filter(q => q.ready && !q.taken && q.id !== game?.id).length; return `<div class="end"><h2>Someone got there first</h2><p>That box was opened in ${secs(p.ms)}. ${n ? `${n} more ${n === 1 ? 'is' : 'are'} still sealed.` : 'That was the last one.'}</p><button class="big" data-close>Back to the boxes</button><button class="again" data-fun>Play it for fun</button>${shopLine()}</div>`; }
function openRace(id) {
  const p = S.prizes.find(p => p.id === id); if (!p) return; const k = G?.KINDS[p.kind], full = S.maxWins && me?.wins.length >= S.maxWins, tag = TAGS[p.tag]?.note;
  game = { id, p, on: false, fun: !!(p.taken || full) }; dlg.className = '';
  $('#title').textContent = p.title; $('#time').textContent = '0.0s'; $('#rivals').innerHTML = ''; $('#duel').textContent = '';
  $('#stage').innerHTML = !k ? `<div class="intro"><span class="mark">${QUESTION}</span><h2>It’s a surprise</h2><p>Every box has its own mini-game. You’ll see which one when the doors open.</p>${tag ? `<p class="needs">${tag}</p>` : ''}<p class="call" id="wait"></p></div>`
    : `<div class="intro"><span class="mark">${icon(p)}</span><h2>${k.name}</h2><p>${k.how}</p><p class="tip">${k.keys}</p>${p.taken ? `<p class="needs"><b>Just for fun.</b> This key is claimed. Time to beat: ${secs(p.ms)}</p>` : full ? '<p class="needs"><b>Just for fun.</b> You’ve already won your share, so this one won’t open.</p>' : tag ? `<p class="needs">${tag}</p>` : ''}<button class="big" id="go">Start</button><p class="err" role="alert"></p></div>`;
  if (!dlg.open) dlg.showModal(); if (!k) { getGames(); return clock(); } $('#go').onclick = begin; $('#go').focus({ preventScroll: true });
}
async function begin() {
  const g = game, b = $('#go'); beep(440); if (g.fun) return race(g, { kind: g.p.kind, ch: G.make(g.p.kind) }); if (!canPlay()) { $('.err').textContent = 'The doors aren’t open yet.'; return; }
  b.disabled = true; let a; try { a = await api.start(g.id); } catch (e) { if (game === g) { $('.err').textContent = e.message; b.disabled = false; } return; }
  if (game === g) race(g, a);
}
// A game for fun is made and checked right here. It never talks to the server, so there is no key for it to show.
function race(g, a) {
  const el = document.createElement('div'); el.className = 'play ' + a.kind; $('#stage').replaceChildren(el); $('#stage').scrollTop = 0; document.activeElement?.blur();
  const t0 = performance.now(); Object.assign(g, { on: true, v: 0, rivals: [], attempt: a.attempt, t: () => g.on ? performance.now() - t0 : g.ran ?? 0 }); if (g.fun) rivals(); else api.race(g.id);
  const io = { t: () => performance.now() - t0, beep, progress(v) { if (v === g.v) return; g.v = Math.min(v, .99); if (!g.fun) api.progress(g.v); }, async done(proof) {
    if (!g.on) return; g.ran = io.t(); g.on = false; g.v = 1; el.classList.add('over'); rivals(); const ms = io.t(); let r;
    if (g.fun) { const ok = G.check(a.kind, a.ch, proof, ms); await new Promise(f => setTimeout(f, 350)); if (game === g) funEnd(g, ms, ok); return; }
    const slow = setTimeout(() => { if (game === g) el.insertAdjacentHTML('beforeend', '<p class="call hold" role="status">Cutting the tape…</p>'); }, 300);
    for (let i = 0; i < 5; i++) try { r = await api.finish(g.attempt, proof); break; } catch (e) { if (i === 4) r = { won: false, reason: 'net', text: e.message }; else await new Promise(f => setTimeout(f, 500)); }
    clearTimeout(slow); if (game === g) finish(g, r); else if (r.won) api.refresh();
  } };
  g.stop = G.play(a.kind, el, a.ch, io); const beat = setInterval(() => { if (g.on) { $('#time').textContent = secs(io.t()); rivals(); } }, 100); g.clear = () => { g.stop?.(); clearInterval(beat); };
}
// Most races are you against the clock, so there's always a time to chase: the winner's if the box is open, or par for that game.
const goal = g => g.p.taken ? { name: 'Winner', ms: g.p.ms } : { name: `Par ${G.KINDS[g.p.kind].par}s`, ms: G.KINDS[g.p.kind].par * 1000 };
function rivals() {
  const g = game; if (!g?.rivals) return; const others = g.rivals.map((r, i) => ({ name: `Racer ${i + 1}`, v: r.v })), top = others.reduce((a, r) => r.v > (a?.v ?? -1) ? r : a, null), pace = goal(g);
  if (others.length !== (g.met ?? 0)) { const more = others.length > (g.met ?? 0); g.met = others.length; g.news = [more ? 'Someone else is after this box!' : others.length ? 'One of them left' : 'They left. It’s all yours', performance.now() + 2200]; if (more) { beep(660, .1); setTimeout(() => beep(880, .14), 110); } }
  const list = [{ name: 'You', v: g.v, me: 1 }, ...(top ? others : [{ ...{ name: pace.name }, v: Math.min(1, g.t() / pace.ms), pace: 1 }])].slice(0, 6);
  const say = g.news && performance.now() < g.news[1] ? g.news[0] : top ? g.v === top.v ? 'Neck and neck' : g.v > top.v ? 'You’re in front' : `${top.name} is in front` : g.fun && g.p.taken ? 'Can you beat the winner’s time?' : 'It’s just you and the clock'; if ($('#duel').textContent !== say) $('#duel').textContent = say;
  $('#rivals').innerHTML = list.map(r => `<li class="${r.me ? 'me' : r.pace ? 'pace' : ''}"><span>${r.name}</span><i><b style="width:${Math.round(r.v * 100)}%"></b></i></li>`).join('');
}
const underPar = (g, ms) => { const d = G.KINDS[g.p.kind].par - ms / 1000; return d >= .1 ? ` That’s ${d.toFixed(1)}s under par.` : ''; };
const unbox = p => `<div class="unbox" aria-hidden="true"><i class="bits"></i><span class="card">${icon(p)}</span><b class="fl"></b><b class="fr"></b><b class="front"></b></div>`;
function finish(g, r) {
  g.clear?.(); g.ended = true; api.race(null); if (r.ms && r.won) $('#time').textContent = secs(r.ms);
  if (r.won) {
    fanfare(); $('#stage').innerHTML = `<div class="end">${unbox(g.p)}<h2>It’s yours</h2><p>${esc(r.title)}, opened in ${secs(r.ms)}.${underPar(g, r.ms)}</p>${r.test ? '<p class="needs"><b>Test run.</b> The winner sees the real key here, with a copy button and a Steam link.</p>' : r.keys.map(keyRow).join('') + '<p class="tip">Redeem it now while you’re here. It also stays under “Your keys” in this browser.</p>'}<button class="big" data-close>Back to the boxes</button></div>`; api.refresh();
  } else if (r.reason === 'taken') $('#stage').innerHTML = lost({ ms: r.ms });
  else { const why = { check: 'The box didn’t accept that run.', expired: 'That run timed out.', closed: 'The doors have closed.', limit: 'You already have your share of keys.' }[r.reason] || r.text;
    $('#stage').innerHTML = `<div class="end"><h2>Still sealed</h2><p>${esc(why)}</p><button class="big" id="again">Try again</button></div>`; $('#again').onclick = () => S.prizes.find(p => p.id === g.id)?.taken ? dlg.close() : openRace(g.id); }
}
function funEnd(g, ms, ok) {
  g.clear?.(); g.ended = true; $('#time').textContent = secs(ms); const win = g.p.taken && g.p.ms; if (ok) fanfare();
  $('#stage').innerHTML = ok ? `<div class="end">${unbox(g.p)}<h2>You beat it</h2><p>${kindName(g.p)} in ${secs(ms)}.${win ? ms < win ? ` That’s faster than the winner’s ${secs(win)}!` : ` The winner did it in ${secs(win)}.` : ''}</p>
      <p class="tip">${win ? 'This one was just for fun. Its key has already been claimed.' : 'This one was just for fun, so the box is still up for grabs.'}</p><button class="big" data-fun>Play again</button><button class="again" data-close>Back to the boxes</button></div>`
    : '<div class="end"><h2>Not quite</h2><p>The box didn’t accept that run.</p><button class="big" data-fun>Try again</button></div>';
}
function shut() { const g = game; game = null; if (g) { g.on = false; if (!g.ended) g.clear?.(); if (!g.fun) api.race(null); } $('#stage').replaceChildren(); }

// ---- wiring ----
const api = live({
  state(s) { skew = s.now - Date.now(); if (s.me !== undefined) me = s.me; S = s; draw(); getGames(); const p = game && !game.ended && S.prizes.find(p => p.id === game.id);
    if (p?.taken && !game.fun && game.v !== 1) { game.on = false; game.ended = true; game.clear?.(); api.race(null); beep(160, .4, 'sawtooth'); $('#stage').innerHTML = lost(p); } },
  racing(n) { if (S) { S.racing = n; draw(); } }, rivals(list) { if (game) { game.rivals = list; rivals(); } },
  down() { $('#left').textContent = 'Can’t reach the boxes. Trying again…'; },
});
$('#wall').onclick = e => { const b = e.target.closest('button.box'); if (b) openRace(+b.dataset.id); };
dlg.addEventListener('close', shut); addEventListener('click', async e => {
  if (e.target.closest('[data-close]')) dlg.close(); else if (e.target.closest('[data-fun]') && game) openRace(game.id);
  const c = e.target.closest('[data-copy]'); if (c) { try { await navigator.clipboard.writeText(c.dataset.copy); c.textContent = 'Copied'; } catch { getSelection().selectAllChildren(c.previousElementSibling); c.textContent = 'Selected'; } setTimeout(() => { c.textContent = 'Copy'; }, 1500); }
});
const mute = $('#sound'), label = () => { mute.textContent = sound ? 'Sound on' : 'Sound off'; mute.setAttribute('aria-pressed', sound); }; label();
mute.onclick = () => { sound = !sound; store.set('key-rush-sound', sound ? 'on' : 'off'); label(); beep(600); };
