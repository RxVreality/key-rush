import { REPO } from './config.js';
import { shopCards } from './shops.js';
const $ = s => document.querySelector(s);
if (/^https:\/\/(github|gitlab)\.com\//.test(REPO)) { const b = $('#deploy'); b.href = 'https://deploy.workers.cloudflare.com/?url=' + encodeURIComponent(REPO); b.hidden = false; $('#soon').hidden = true; }
fetch('/api/state').then(r => r.json()).then(s => { if (s.site.shops.length) { $('#shops').innerHTML = shopCards(s.site.shops); $('#shops').hidden = false; } }).catch(() => {});
