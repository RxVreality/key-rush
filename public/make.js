import { REPO } from './config.js';
if (/^https:\/\/(github|gitlab)\.com\//.test(REPO)) {
  const b = document.querySelector('#deploy'); b.href = 'https://deploy.workers.cloudflare.com/?url=' + encodeURIComponent(REPO); b.hidden = false; document.querySelector('#soon').hidden = true;
}
