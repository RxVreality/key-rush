import { KINDS } from './challenges.js';
const $ = s => document.querySelector(s), msg = (t, bad) => { $('#msg').textContent = t; $('#msg').className = bad ? 'bad' : ''; }; let pw = '', data = null;
const call = async (path, body) => {
  let r, d; try { r = await fetch('/api/' + path, { method: body ? 'POST' : 'GET', headers: { authorization: 'Bearer ' + pw, ...(body && { 'content-type': 'application/json' }) }, body: body && JSON.stringify(body) }); d = await r.json(); } catch { throw Error('Can’t reach the site. Check your connection and try again.'); }
  if (!r.ok) throw Error(d.error || 'Something went wrong'); return d;
};
// `redraw` is which lockers to draw again: 'all', a locker's id, or nothing, so keys typed into the others are kept.
const act = async (path, body, ok, redraw) => { try { draw(await call(path, body), redraw); msg(ok); return true; } catch (e) { msg(e.message, true); return false; } };
const sure = (b, text, run) => { const was = b.textContent; let armed; b.onclick = () => { if (armed) { armed = false; b.textContent = was; run(); } else { armed = true; b.textContent = text; setTimeout(() => { armed = false; b.textContent = was; }, 4000); } }; };

function card(p) {
  const f = document.createElement('form'); f.className = 'card' + (p.taken ? ' won' : ''); f.dataset.id = p.id;
  f.innerHTML = `<label>Game<input name="title" maxlength="120" autocomplete="off"></label><label>Type<select name="tag"><option value="vr">VR</option><option value="nonvr">Non-VR</option><option value="">Don’t say</option></select></label>
    <label>Mini-game<select name="kind">${Object.entries(KINDS).map(([k, v]) => `<option value="${k}">${v.name}</option>`).join('')}</select></label><label>Key<textarea name="key" class="keys" rows="2" autocomplete="off" spellcheck="false"></textarea></label><p></p><div class="row"><button>Save</button></div>`;
  const e = f.elements; e.title.value = p.title; e.tag.value = p.tag; e.kind.value = p.kind; e.key.value = p.key;
  f.querySelector('p').textContent = p.taken ? `Claimed in ${(p.ms / 1000).toFixed(1)}s on ${new Date(p.at).toLocaleString()}` : p.ready ? 'Ready' : 'No key yet, so nobody can play it';
  f.onsubmit = ev => { ev.preventDefault(); act('admin/locker', { id: p.id, title: e.title.value, tag: e.tag.value, kind: e.kind.value, key: e.key.value }, 'Saved ' + e.title.value, p.id); };
  const more = (text, ask, path) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = text; sure(b, ask, () => act(path, { id: p.id }, 'Done', p.id)); f.lastElementChild.append(b); };
  if (p.taken) more('Lock it again', 'Sure? Tap to relock', 'admin/relock'); more('Delete', 'Sure? Tap to delete', 'admin/delete'); return f;
}
function draw(d, redraw) {
  const first = !data; data = d; $('#login').hidden = true; $('#set').hidden = false;
  if (first || redraw === 'site') { const s = d.site; $('#sname').value = s.name; $('#shello').value = s.hello; $('#sshop').value = s.shopName; $('#surl').value = s.shopUrl; $('#sown').checked = s.makeOwn; }
  if (first || redraw === 'max') $('#max').value = d.maxWins;
  const ready = d.prizes.filter(p => p.ready && !p.taken).length, won = d.prizes.filter(p => p.taken).length;
  $('#doors').textContent = d.open ? 'The doors are open.' : d.opensAt ? `The doors open ${new Date(d.opensAt).toLocaleString()}.` : 'The doors are closed.';
  $('#count').textContent = `${ready} ready to win, ${won} claimed, ${d.prizes.length - ready - won} without a key.`; $('#none').hidden = !!d.prizes.length;
  const L = $('#list'); if (first || redraw === 'all') return L.replaceChildren(...d.prizes.map(card));
  if (typeof redraw === 'number') { const old = L.querySelector(`[data-id="${redraw}"]`), p = d.prizes.find(p => p.id === redraw); p ? old.replaceWith(card(p)) : old.remove(); return; }
  if (redraw === 'new') { const have = new Set([...L.children].map(f => +f.dataset.id)); L.prepend(...d.prizes.filter(p => !have.has(p.id)).map(card)); }
}
$('#login').onsubmit = e => { e.preventDefault(); pw = $('#pw').value; act('admin', undefined, 'Signed in', 'all').then(ok => { if (ok) $('#pw').value = ''; }); };
$('#site').onsubmit = e => { e.preventDefault(); if ($('#sshop').value.trim() && !$('#surl').value.trim() || !$('#sshop').value.trim() && $('#surl').value.trim()) return msg('Fill in both the shop’s name and its link, or leave both empty.', true); act('admin/site', { name: $('#sname').value, hello: $('#shello').value, shopName: $('#sshop').value, shopUrl: $('#surl').value, makeOwn: $('#sown').checked }, 'Saved your giveaway', 'site'); };
$('#site').noValidate = true;
$('#bulk').onsubmit = async e => {
  e.preventDefault(); const items = $('#many').value.split('\n').map(l => { const i = l.search(/[|\t]/); return i < 0 ? { title: l, key: '' } : { title: l.slice(0, i), key: l.slice(i + 1) }; }).filter(x => x.title.trim());
  if (await act('admin/bulk', { items, tag: $('#mtag').value }, `Added ${items.length} ${items.length === 1 ? 'locker' : 'lockers'}`, 'new')) $('#many').value = '';
};
$('#open').onclick = () => act('admin/settings', { open: true }, 'The doors are open'); $('#close').onclick = () => act('admin/settings', { open: false }, 'The doors are closed');
$('#sched').onclick = () => { const t = new Date($('#when').value).getTime(); t > Date.now() ? act('admin/settings', { opensAt: t }, 'Opening time set') : msg('Pick a date and time that’s still to come.', true); };
$('#savemax').onclick = () => act('admin/settings', { maxWins: +$('#max').value }, 'Limit saved', 'max');
sure($('#erase'), 'Sure? Tap to erase it all', () => act('admin/erase', {}, 'Everything is erased', 'all'));
