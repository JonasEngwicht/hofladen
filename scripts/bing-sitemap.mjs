#!/usr/bin/env node
// Reicht die Sitemap bei den Bing Webmaster Tools ein (SubmitFeed) und zeigt danach die hinterlegten Sitemaps (GetFeeds).
// Anlass (9.12.2026): Bei Bing lag nur http://hofladenliste.de/sitemap.xml vom 20.11. mit dem alten Stand.
// Neue und geänderte Seiten meldet weiterhin IndexNow; die Sitemap ist die vollständige Liste dazu.
// Aufruf: BING_WEBMASTER_API_KEY=… node scripts/bing-sitemap.mjs   ·   Probelauf ohne Netz: BING_TROCKEN=1
const SITE = 'https://hofladenliste.de/';
const SITEMAP = `${SITE}sitemap.xml`;
const API = 'https://ssl.bing.com/webmaster/api.svc/json';
const trocken = !!process.env.BING_TROCKEN;
const key = (process.env.BING_WEBMASTER_API_KEY || '').trim().replace(/^["']+|["']+$/g, '').trim();
if (!key && !trocken) { console.error('BING_WEBMASTER_API_KEY fehlt.'); process.exit(1); }

const datum = (v) => (typeof v === 'string' ? v.replace(/\/Date\((-?\d+)[^)]*\)\//g, (_, ms) => new Date(+ms).toISOString().slice(0, 10)) : v);

console.log(`Sitemap einreichen: ${SITEMAP}`);
if (trocken) { console.log('Probelauf: nichts gesendet.'); process.exit(0); }

const r = await fetch(`${API}/SubmitFeed?apikey=${encodeURIComponent(key)}`, {
  method: 'POST', headers: { 'content-type': 'application/json; charset=utf-8' },
  body: JSON.stringify({ siteUrl: SITE, feedUrl: SITEMAP }),
});
const text = await r.text();
console.log(`Antwort: HTTP ${r.status} ${text.slice(0, 300)}`);
if (!r.ok) process.exit(1);

const f = await fetch(`${API}/GetFeeds?apikey=${encodeURIComponent(key)}&siteUrl=${encodeURIComponent(SITE)}`);
const feeds = JSON.parse(await f.text()).d || [];
console.log('\nBei Bing hinterlegte Sitemaps:');
for (const x of feeds) console.log(`- ${x.Url} · Status ${x.Status} · eingereicht ${datum(x.Submitted)} · zuletzt gelesen ${datum(x.LastCrawled)} · ${x.UrlCount} Adressen`);
if (!feeds.some((x) => x.Url === SITEMAP)) { console.error('Die https-Sitemap steht nicht in der Liste.'); process.exit(1); }
