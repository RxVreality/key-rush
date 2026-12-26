// Turns whatever was pasted on the owner page into a list of games and keys. It understands "Game | KEY | mystery" lines,
// and also a whole order page copied from a shop, where the game's name sits somewhere above its key.
const KEY = /\b[A-Z0-9]{4,6}(?:-[A-Z0-9]{4,6}){2,5}\b/g;
// The cover picture's hidden text gives the exact name. Labels are never a name. Chaff probably isn't, but "Open Brush" is a real game.
const COVER = /^product cover (?:for|of) /i;
const LABEL = /^(?:steam|windows|pc|mac(?:os)?|linux|keys?|games?|dlc|copied|new|or|and|vr|.{0,30}\blogo|(?:(?:steam|your|product|game) )*key:?|(?:reveal|redeem|copy|gift)(?: (?:&|and|to|on|as|a|my|your|steam|key|friend|redeem|gift|instructions))*|(?:.{0,30}\blogo ?)?(?:open|close|view|show|hide|see) product details|how do i .*|your key has been copied|this key (?:has )?expire.*|(?:bundle|purchased|redeemed|expires|released):.*|(?!\d{3,}$)[\d\s.,:;/$€£%#x+*-]*|.{0,1})$/i;
const CHAFF = /^(?:reveal|redeem|copy|gift|activate|open|close|view|show|hide|how|instructions?|download|drm|platforms?|released?|expires?|purchased|order|status|quantity|click|get|install|need|please|you|your|this|read|learn|claim|unlock|see|total|price|add|leave|write|support|help|\d+$)\b/i;
const TAG = { vr: 'vr', 'vr optional': 'both', 'optional vr': 'both', both: 'both', 'non-vr': 'nonvr', nonvr: 'nonvr', 'non vr': 'nonvr', flat: 'nonvr', mystery: 'mystery' };
const tidy = s => s.replace(/[|\t]+/g, ' ').replace(/^[\s:–—•*-]+|[\s:–—•*-]+$/g, '').replace(/^bonus:\s*/i, '').replace(/\s+/g, ' ');

export function readPaste(text, usual = 'vr') {
  const lines = String(text).split(/\r?\n/), out = [], seen = new Set(), times = {}; let above = [], last = '';
  for (const l of lines) { const t = tidy(l).toLowerCase(); times[t] = (times[t] || 0) + 1; }
  const rare = l => times[l.toLowerCase()] < 3 || /\bmystery\b/i.test(l); // a line that's on every row isn't one game's name
  const name = () => {
    const cover = above.findLast(l => COVER.test(l)), own = above.filter(l => !LABEL.test(l));
    return cover ? cover.replace(COVER, '') : own.findLast(l => rare(l) && !CHAFF.test(l)) ?? own.findLast(rare) ?? own.at(-1) ?? last;
  };
  for (const raw of lines) {
    const keys = raw.match(KEY) || [], parts = raw.split(/[|\t]/).map(s => s.trim()), said = TAG[parts.at(-1)?.toLowerCase()] ?? null;
    const own = tidy((said !== null ? parts.slice(0, -1).join(' ') : raw).replace(KEY, ' ')), typed = /[|\t]/.test(raw) && own && !LABEL.test(own);
    if (!keys.length) {
      if (typed && said !== null) out.push({ title: own, key: '', tag: said }); // a game with no key yet
      else if (own) above.push(own);
      continue;
    }
    const title = (typed || !(LABEL.test(own) || CHAFF.test(own)) ? own : name()).slice(0, 120); above = []; last = title;
    const fresh = keys.filter(k => !seen.has(k)); keys.forEach(k => seen.add(k)); if (!fresh.length) continue;
    out.push({ title, key: fresh.join('\n'), tag: said ?? (/\bmystery\b/i.test(title) ? 'mystery' : usual) });
  }
  const same = {}; for (const g of out) if (g.tag === 'mystery') (same[g.title] ??= []).push(g);
  for (const [title, all] of Object.entries(same)) if (all.length > 1) all.forEach((g, i) => { g.title = `${title} ${i + 1}`; }); // so they can be told apart
  return out;
}
