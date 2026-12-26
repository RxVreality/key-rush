// Turns whatever was pasted on the owner page into a list of games and keys. It understands "Game | KEY | mystery" lines,
// and also a whole order page copied from a shop, where the game's name sits somewhere above its key.
const KEY = /\b[A-Z0-9]{4,6}(?:-[A-Z0-9]{4,6}){2,5}\b/g;
const CHAFF = /^(?:steam|windows|pc|mac(?:os)?|linux|key|keys|game|games|dlc|copied|new|or|and|vr|(?:(?:steam|your|product|game) )*key:?|(?:reveal|redeem|copy|gift|activate|view|show|hide|how|instructions?|download|drm|platforms?|released?|expires?|purchased|order|status|quantity|click|get|install|need|please|you|your|this|read|learn|claim|unlock|see|total|price|add|leave|write|support|help)\b.*|[\d\s.,:;/$€£%#x+*-]*|.{0,1})$/i;
const TAG = { vr: 'vr', 'vr optional': 'both', 'optional vr': 'both', both: 'both', 'non-vr': 'nonvr', nonvr: 'nonvr', 'non vr': 'nonvr', flat: 'nonvr', mystery: 'mystery' };
const tidy = s => s.replace(/[|\t]+/g, ' ').replace(/^[\s:–—•*-]+|[\s:–—•*-]+$/g, '').replace(/\s+/g, ' ');

export function readPaste(text, usual = 'vr') {
  const out = [], seen = new Set(); let above = '';
  for (const raw of String(text).split(/\r?\n/)) {
    const keys = raw.match(KEY) || [], parts = raw.split(/[|\t]/).map(s => s.trim()), said = TAG[parts.at(-1)?.toLowerCase()] ?? null;
    const own = tidy((said !== null ? parts.slice(0, -1).join(' ') : raw).replace(KEY, ' ')), typed = /[|\t]/.test(raw) && own;
    if (!keys.length) {
      if (typed && said !== null) out.push({ title: own, key: '', tag: said }); // a game with no key yet
      else if (!CHAFF.test(own)) above = own;
      continue;
    }
    const fresh = keys.filter(k => !seen.has(k)); keys.forEach(k => seen.add(k)); if (!fresh.length) continue;
    const title = (typed || !CHAFF.test(own) ? own : above).slice(0, 120);
    out.push({ title, key: fresh.join('\n'), tag: said ?? (/\bmystery\b/i.test(title) ? 'mystery' : usual) });
  }
  return out;
}
