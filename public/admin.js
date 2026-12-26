import { TAGS } from './tags.js';
import { readPaste } from './paste.js';
const $ = s => document.querySelector(s), msg = (t, bad) => { $('#msg').textContent = t; $('#msg').className = bad ? 'bad' : ''; }; let pw = '', data = null;
const KEEP = 'key-rush-owner', keep = { get: () => { try { return localStorage.getItem(KEEP); } catch { return null; } }, set: v => { try { v ? localStorage.setItem(KEEP, v) : localStorage.removeItem(KEEP); } catch {} } };
const tagOptions = Object.entries(TAGS).map(([k, v]) => `<option value="${k}">${v.name}</option>`).join(''), local = t => { const d = new Date(t); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); };
const call = async (path, body) => {
  let r, d; try { r = await fetch('/api/' + path, { method: body ? 'POST' : 'GET', headers: { authorization: 'Bearer ' + pw, ...(body && { 'content-type': 'application/json' }) }, body: body && JSON.stringify(body) }); d = await r.json(); } catch { throw Error('Can’t reach the site. Check your connection and try again.'); }
  if (!r.ok) throw Error(d.error || 'Something went wrong'); return d;
};
// `redraw` is which boxes to draw again: 'all', a box's id, or nothing, so keys typed into the others are kept.
const act = async (path, body, ok, redraw) => { try { draw(await call(path, body), redraw); msg(ok); return true; } catch (e) { msg(e.message, true); return false; } };
const sure = (b, text, run) => { const was = b.textContent; let armed; b.onclick = () => { if (armed) { armed = false; b.textContent = was; run(); } else { armed = true; b.textContent = text; setTimeout(() => { armed = false; b.textContent = was; }, 4000); } }; };

function card(p) {
  const f = document.createElement('form'); f.className = 'card' + (p.taken ? ' won' : ''); f.dataset.id = p.id;
  f.innerHTML = `<label>Game<input name="title" maxlength="120" autocomplete="off"></label><label>Type<select name="tag">${tagOptions}</select></label>
    <label>Mini-game<select name="kind">${Object.entries(data.kinds).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></label><label>Key<textarea name="key" class="keys" rows="2" autocomplete="off" spellcheck="false"></textarea></label><p></p><div class="row"><button>Save</button></div>`;
  const e = f.elements; e.title.value = p.title; e.tag.value = p.tag; e.kind.value = p.kind; e.key.value = p.key;
  f.querySelector('p').textContent = p.taken ? `Claimed in ${(p.ms / 1000).toFixed(1)}s on ${new Date(p.at).toLocaleString()}` : p.ready ? 'Ready' : 'No key yet, so nobody can play it';
  f.onsubmit = ev => { ev.preventDefault(); act('admin/locker', { id: p.id, title: e.title.value, tag: e.tag.value, kind: e.kind.value, key: e.key.value }, 'Saved ' + e.title.value, p.id); };
  const more = (text, ask, path) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = text; sure(b, ask, () => act(path, { id: p.id }, 'Done', p.id)); f.lastElementChild.append(b); };
  if (p.taken) more('Seal it again', 'Sure? Tap to reseal', 'admin/relock'); more('Delete', 'Sure? Tap to delete', 'admin/delete'); return f;
}
function draw(d, redraw) {
  const first = !data; data = d; $('#login').hidden = true; $('#set').hidden = false;
  if (first || redraw === 'site') { const s = d.site; $('#sname').value = s.name; $('#shello').value = s.hello; $('#sown').checked = s.makeOwn; $('#shops').innerHTML = [0, 1, 2].map(i => `<fieldset><legend>Shop ${i + 1}</legend><div class="two"><label>Name<input name="name" maxlength="60" autocomplete="off"></label><label>Link<input name="url" type="url" maxlength="500" placeholder="https://" autocomplete="off"></label><label>A line about it<input name="note" maxlength="160" autocomplete="off"></label><label>Ends (your local time)<input name="ends" type="datetime-local"></label></div></fieldset>`).join('');
    document.querySelectorAll('#shops fieldset').forEach((f, i) => { const x = s.shops[i], e = f.elements; if (x) { e.name.value = x.name; e.url.value = x.url; e.note.value = x.note; e.ends.value = x.ends ? local(x.ends) : ''; } }); }
  if (first || redraw === 'max') $('#max').value = d.maxWins;
  const ready = d.prizes.filter(p => p.ready && !p.taken).length, won = d.prizes.filter(p => p.taken).length;
  $('#doors').textContent = d.open ? 'The doors are open.' : d.opensAt ? `The doors open ${new Date(d.opensAt).toLocaleString()}.` : 'The doors are closed.';
  $('#count').textContent = `${ready} ready to win, ${won} claimed, ${d.prizes.length - ready - won} without a key.`; $('#none').hidden = !!d.prizes.length;
  const L = $('#list'); if (first || redraw === 'all') return L.replaceChildren(...d.prizes.map(card));
  if (typeof redraw === 'number') { const old = L.querySelector(`[data-id="${redraw}"]`), p = d.prizes.find(p => p.id === redraw); p ? old.replaceWith(card(p)) : old.remove(); return; }
  if (redraw === 'new') { const have = new Set([...L.children].map(f => +f.dataset.id)); L.prepend(...d.prizes.filter(p => !have.has(p.id)).map(card)); }
}
const signIn = async stay => { if (await act('admin', undefined, 'Signed in', 'all')) { $('#pw').value = ''; if (stay) keep.set(pw); } else if (/^Wrong/.test($('#msg').textContent)) keep.set(null); };
$('#login').onsubmit = e => { e.preventDefault(); pw = $('#pw').value; signIn($('#stay').checked); };
// A sign-in link looks like /admin#the-password. Browsers never send the part after the #, and it is wiped from the address bar straight away.
if (location.hash.length > 1) { pw = decodeURIComponent(location.hash.slice(1)); history.replaceState(null, '', location.pathname); signIn(true); } else if (keep.get()) { pw = keep.get(); signIn(true); }
$('#bye').onclick = () => { keep.set(null); location.reload(); };
$('#site').noValidate = true; $('#site').onsubmit = e => {
  e.preventDefault(); const shops = [...document.querySelectorAll('#shops fieldset')].map(f => { const x = f.elements, t = new Date(x.ends.value).getTime(); return { name: x.name.value.trim(), url: x.url.value.trim(), note: x.note.value, ends: t || null }; });
  if (shops.some(x => !x.name !== !x.url)) return msg('Fill in both the shop’s name and its link, or leave both empty.', true);
  act('admin/site', { name: $('#sname').value, hello: $('#shello').value, shops, makeOwn: $('#sown').checked }, 'Saved your giveaway', 'site');
};

// ---- pasting keys ----
$('#mtag').innerHTML = tagOptions; let found = [];
const count = (n, one) => `${n} ${n === 1 ? one : one === 'box' ? 'boxes' : one + 's'}`;
function check() { // redraws the list of what was found in the paste
  found = readPaste($('#many').value, $('#mtag').value);
  $('#found').replaceChildren(...found.map(x => {
    const li = document.createElement('li'); li.innerHTML = `<input aria-label="Game" maxlength="120"><select aria-label="Type">${tagOptions}</select><button type="button" aria-label="Leave this one out">✕</button><code></code>`;
    const [name, tag, drop, key] = li.children; name.value = x.title; tag.value = x.tag; key.textContent = x.key.replaceAll('\n', ' and ') || 'No key yet';
    name.oninput = () => { x.title = name.value; tally(); }; tag.onchange = () => { x.tag = tag.value; }; drop.onclick = () => { found = found.filter(y => y !== x); li.remove(); tally(); }; return li;
  })); tally();
}
function tally() {
  const same = t => found.filter(y => y.title.trim().toLowerCase() === t.trim().toLowerCase()).length, odd = found.filter(x => !x.title.trim()).length, twice = found.filter(x => x.title.trim() && same(x.title) > 1).length;
  [...$('#found').children].forEach((li, i) => li.classList.toggle('odd', !found[i].title.trim() || same(found[i].title) > 1));
  $('#tally').textContent = !$('#many').value.trim() ? '' : !found.length ? 'No keys found in that. Check that the keys are revealed on the shop’s page, then copy it again.' : `Found ${count(found.length, 'game')}. Check the names, then add them.${odd ? ` ${odd} still ${odd === 1 ? 'needs' : 'need'} a name.` : ''}${twice ? ' Some have the same name, so check those.' : ''}`;
  $('#addall').hidden = !found.length; $('#addall').disabled = odd > 0; $('#addall').textContent = `Add ${count(found.length, 'box')}`;
}
$('#many').oninput = check; $('#mtag').onchange = check;
$('#bulk').onsubmit = async e => {
  e.preventDefault(); if (!found.length || found.some(x => !x.title.trim())) return; const had = data.prizes.length, all = found.length;
  if (await act('admin/bulk', { items: found }, 'Added', 'new')) { const n = data.prizes.length - had; msg(`Added ${count(n, 'box')}.${n < all ? ` ${all - n} skipped, because their keys were already in a box.` : ''}`); $('#many').value = ''; check(); }
};
$('#test').onclick = async () => { try { await call('admin/test', {}); location.href = 'index.html'; } catch (e) { msg(e.message, true); } };
$('#open').onclick = () => act('admin/settings', { open: true }, 'The doors are open'); $('#close').onclick = () => act('admin/settings', { open: false }, 'The doors are closed');
$('#sched').onclick = () => { const t = new Date($('#when').value).getTime(); t > Date.now() ? act('admin/settings', { opensAt: t }, 'Opening time set') : msg('Pick a date and time that’s still to come.', true); };
$('#savemax').onclick = () => act('admin/settings', { maxWins: +$('#max').value }, 'Limit saved', 'max');
sure($('#erase'), 'Sure? Tap to erase it all', () => act('admin/erase', {}, 'Everything is erased', 'all'));
