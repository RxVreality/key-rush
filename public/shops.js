// The shops the host linked to, with a note when a bundle is about to end.
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), HOUR = 3_600_000;
const when = t => new Date(t).toLocaleString([], { weekday: 'long', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' });
export function ending(ends, now = Date.now()) {
  if (!ends) return ''; const h = (ends - now) / HOUR; if (h <= 0) return '<p class="ends over">This one has ended</p>';
  const left = h < 1 ? 'less than an hour' : h < 48 ? `${Math.floor(h)} ${Math.floor(h) === 1 ? 'hour' : 'hours'}` : `${Math.floor(h / 24)} days`;
  return `<p class="ends${h < 96 ? ' soon' : ''}">${h < 96 ? `Ending soon: ${left} left` : `${left} left`}<small>Ends ${when(ends)}, your time</small></p>`;
}
export const shopCards = shops => shops.map(s => `<li><h3>${esc(s.name)}</h3>${ending(s.ends)}${s.note ? `<p>${esc(s.note)}</p>` : ''}<a class="go" href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">See the bundle</a></li>`).join('');
