// Einmal-Diagnose: Was sieht ein Crawler auf der Live-Seite? Nur GET/HEAD.
// 1 Kennungen (Googlebot & Co.) × wichtige Adressen · 2 robots.txt roh · 3 Sitemaps · 4 Stichprobe aus der Sitemap
// 5 Live-HTML gegen den Build (fügt Cloudflare etwas ein?) · 6 bedingte Abrufe · 7 PageSpeed Insights (Abruf von Google aus)
import { readFileSync, existsSync } from 'node:fs';
const BASIS = 'https://hofladenliste.de';
const PUB = new URL('../../public/', import.meta.url);
const EIGEN = 'HofladenlisteLiveCheck/1.0 (Diagnose)';
const UAS = {
  'Chrome': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36',
  'Googlebot Handy': 'Mozilla/5.0 (Linux; Android 6.0.1; Nexus 5X Build/MMB29P) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Mobile Safari/537.36 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
  'Googlebot Rechner': 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; Googlebot/2.1; +http://www.google.com/bot.html) Chrome/141.0.0.0 Safari/537.36',
  'Google-InspectionTool': 'Mozilla/5.0 (compatible; Google-InspectionTool/1.0;)',
  'GoogleOther': 'GoogleOther',
  'AdsBot': 'AdsBot-Google (+http://www.google.com/adsbot.html)',
  'Bingbot': 'Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)',
  'ohne Kennung': '',
};
const WICHTIG = ['content-type', 'x-robots-tag', 'cf-mitigated', 'cf-cache-status', 'cache-control', 'link', 'location', 'content-encoding', 'vary', 'etag', 'last-modified', 'retry-after', 'server'];
const kopf = (r) => WICHTIG.filter((n) => r.headers.get(n)).map((n) => `${n}: ${r.headers.get(n)}`).join(' · ');
const hole = (pfad, ua = EIGEN, init = {}) => fetch(pfad.startsWith('http') ? pfad : BASIS + pfad, { redirect: 'manual', ...init, headers: { ...(ua ? { 'User-Agent': ua } : {}), Accept: 'text/html,application/xhtml+xml,*/*;q=0.8', ...(init.headers || {}) } });
let auffaellig = 0;
const melde = (ok, text) => { if (!ok) auffaellig++; console.log(`${ok ? 'OK  ' : 'AUFF'} ${text}`); };

console.log('\n===== 1 Kennungen × Adressen =====');
// robots.txt und Sitemaps sind statische Dateien (laufen nicht durch den Worker-Zähler); HTML nur zwei Seiten je Kennung
for (const [name, ua] of Object.entries(UAS)) {
  for (const pfad of ['/robots.txt', '/sitemap.xml', '/sitemaps/hoefe.xml', '/', '/hof/kittlers-hofladen-riesa/']) {
    const r = await hole(pfad, ua); const t = await r.text();
    const meta = /<meta name="robots" content="([^"]*)"/.exec(t)?.[1];
    const abfrage = /cf-chl|challenge-platform|Just a moment|Attention Required|cf-error-details/i.test(t);
    melde(r.status === 200 && !r.headers.get('x-robots-tag') && !r.headers.get('cf-mitigated') && !meta && !abfrage, `${name.padEnd(22)} ${String(r.status)} ${pfad.padEnd(30)} ${t.length} Zeichen${meta ? ` · meta robots ${meta}` : ''}${abfrage ? ' · Cloudflare-Abfrage im HTML' : ''} · ${kopf(r)}`);
  }
}

console.log('\n===== 2 robots.txt roh =====');
{
  const r = await hole('/robots.txt', UAS['Googlebot Handy']); const b = Buffer.from(await r.arrayBuffer());
  console.log(JSON.stringify(b.toString('utf8')));
  const lokal = readFileSync(new URL('robots.txt', PUB));
  melde(b.equals(lokal), `robots.txt live = Build (${b.length} Bytes live, ${lokal.length} Build)${b[0] === 0xef ? ' · BOM am Anfang' : ''}`);
  for (const v of ['http://hofladenliste.de/robots.txt', 'https://www.hofladenliste.de/robots.txt', 'http://www.hofladenliste.de/robots.txt']) { const x = await hole(v, UAS['Googlebot Handy']); console.log(`INFO ${v} → ${x.status} ${x.headers.get('location') || ''}`); }
}

console.log('\n===== 3 Sitemaps =====');
const alle = [];
{
  const idx = await (await hole('/sitemap.xml')).text();
  for (const loc of [...idx.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1])) {
    const r = await hole(loc); const x = await r.text();
    const urls = [...x.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    const lokal = readFileSync(new URL(loc.slice(BASIS.length + 1), PUB), 'utf8');
    melde(r.status === 200 && /xml/.test(r.headers.get('content-type') || '') && x === lokal, `${loc.slice(BASIS.length)}: ${r.status} · ${r.headers.get('content-type')} · ${urls.length} Adressen · ${x === lokal ? 'gleich dem Build' : 'weicht vom Build ab'}`);
    alle.push(...urls);
  }
  console.log(`INFO ${alle.length} Adressen in allen Sitemaps`);
}

console.log('\n===== 4 Stichprobe aus der Sitemap (Status, Header, noindex, Canonical, Antwortzeit) =====');
const norm = (h) => h.replace(/\r/g, '');
const abweichungen = new Map(); let verglichen = 0, abweichend = 0;
{
  // feste Zufallsfolge, damit der Lauf wiederholbar ist
  let s = 20261216; const zufall = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
  const probe = [...alle].map((u) => [zufall(), u]).sort((a, b) => a[0] - b[0]).slice(0, 2000).map((x) => x[1]);
  const status = {}, cache = {}, zeiten = [], probleme = [];
  let i = 0;
  await Promise.all(Array.from({ length: 8 }, async () => {
    while (i < probe.length) {
      const u = probe[i++], t0 = performance.now();
      let r, t;
      try { r = await hole(u); t = await r.text(); } catch (e) { status.Netzfehler = (status.Netzfehler || 0) + 1; probleme.push(`${u} Netzfehler ${e.message}`); continue; }
      zeiten.push(performance.now() - t0);
      status[r.status] = (status[r.status] || 0) + 1; const c = r.headers.get('cf-cache-status') || '–'; cache[c] = (cache[c] || 0) + 1;
      const can = /<link rel="canonical" href="([^"]+)"/.exec(t)?.[1], meta = /<meta name="(?:robots|googlebot)" content="([^"]*)"/i.exec(t)?.[1];
      const p = [];
      if (r.status !== 200) p.push(`Status ${r.status}`);
      if (r.headers.get('x-robots-tag')) p.push(`X-Robots-Tag ${r.headers.get('x-robots-tag')}`);
      if (r.headers.get('cf-mitigated')) p.push(`cf-mitigated ${r.headers.get('cf-mitigated')}`);
      if (meta) p.push(`meta robots ${meta}`);
      if (can !== u) p.push(`Canonical ${can}`);
      if (!/^text\/html; charset=utf-8/i.test(r.headers.get('content-type') || '')) p.push(`Typ ${r.headers.get('content-type')}`);
      if (p.length) probleme.push(`${u.slice(BASIS.length)} ${p.join(', ')}`);
      // Vergleich mit dem Build: Zeilen, die nur live vorkommen (z. B. von Cloudflare eingefügt)
      const datei = new URL(u.slice(BASIS.length + 1) + 'index.html', PUB);
      if (r.status === 200 && existsSync(datei)) {
        verglichen++; const lokal = norm(readFileSync(datei, 'utf8')), live = norm(t);
        if (lokal !== live) { abweichend++; const set = new Set(lokal.split('\n')); for (const z of live.split('\n')) if (!set.has(z)) { const k = z.replace(/[0-9a-f]{8,}/g, '#').slice(0, 300); abweichungen.set(k, (abweichungen.get(k) || 0) + 1); } }
      }
    }
  }));
  zeiten.sort((a, b) => a - b);
  melde(Object.keys(status).length === 1 && status[200] === probe.length, `${probe.length} Adressen: Status ${JSON.stringify(status)} · Cache ${JSON.stringify(cache)}`);
  console.log(`INFO Antwortzeit gesamt je Seite: Median ${Math.round(zeiten[zeiten.length >> 1])} ms · 95 % unter ${Math.round(zeiten[Math.floor(zeiten.length * 0.95)])} ms · längste ${Math.round(zeiten.at(-1))} ms`);
  melde(probleme.length === 0, `Seiten mit Auffälligkeit: ${probleme.length}`); for (const p of probleme.slice(0, 25)) console.log('     ' + p);
}

console.log('\n===== 5 Live-HTML gegen den Build =====');
melde(abweichend === 0, `${verglichen} Seiten verglichen, ${abweichend} weichen ab`);
for (const [z, n] of [...abweichungen].sort((a, b) => b[1] - a[1]).slice(0, 25)) console.log(`     ×${n} nur live: ${z}`);
{
  // Spuren von Cloudflare-Funktionen, die HTML verändern
  const t = await (await hole('/hof/kittlers-hofladen-riesa/', UAS.Chrome)).text();
  const spuren = Object.entries({ 'E-Mail-Verschleierung': /email-protection|__cf_email__/, 'Rocket Loader': /rocket-loader/, 'Bot-Erkennung (JS)': /challenge-platform/, 'Tag Gateway / gtag': /googletagmanager|\/wfma\//, 'Web Analytics': /cloudflareinsights/, 'AI Labyrinth': /nofollow[^>]*>[^<]*<\/a>\s*<\/body>/ }).filter(([, re]) => re.test(t)).map(([n]) => n);
  console.log(`INFO Eingriffe von Cloudflare im HTML (Chrome-Kennung): ${spuren.join(', ') || 'keine gefunden'}`);
  const lokal = norm(readFileSync(new URL('hof/kittlers-hofladen-riesa/index.html', PUB), 'utf8'));
  console.log(`INFO Hofseite mit Chrome-Kennung: ${norm(t) === lokal ? 'gleich dem Build' : `weicht ab (${t.length} live, ${lokal.length} Build)`}`);
  if (norm(t) !== lokal) { const set = new Set(lokal.split('\n')); for (const z of norm(t).split('\n').filter((x) => !set.has(x)).slice(0, 8)) console.log('     nur live: ' + z.slice(0, 400)); }
}

console.log('\n===== 6 Bedingte Abrufe und HEAD =====');
for (const pfad of ['/bayern/', '/sitemaps/hoefe.xml']) {
  const r = await hole(pfad); await r.arrayBuffer();
  const etag = r.headers.get('etag'), lm = r.headers.get('last-modified');
  const a = etag ? await hole(pfad, EIGEN, { headers: { 'If-None-Match': etag } }) : null;
  const b = await hole(pfad, EIGEN, { headers: { 'If-Modified-Since': new Date().toUTCString() } });
  const h = await hole(pfad, EIGEN, { method: 'HEAD' });
  console.log(`INFO ${pfad}: ETag ${etag || '–'} · Last-Modified ${lm || '–'} · If-None-Match → ${a?.status ?? '–'} · If-Modified-Since → ${b.status} · HEAD → ${h.status}`);
}

console.log('\n===== 7 PageSpeed Insights (Lighthouse läuft bei Google und ruft die Seite von dort ab) =====');
for (const pfad of ['/', '/hof/kittlers-hofladen-riesa/', '/brandenburg/spree-neisse/']) {
  if (!process.env.PAGESPEED_API_KEY) { console.log('INFO kein Schlüssel'); break; }
  try {
    const r = await fetch(`https://www.googleapis.com/pagespeedonline/v5/runPagespeed?url=${encodeURIComponent(BASIS + pfad)}&category=SEO&category=PERFORMANCE&strategy=MOBILE&locale=de&key=${process.env.PAGESPEED_API_KEY}`);
    const d = await r.json(); const l = d.lighthouseResult;
    if (!l) { melde(false, `${pfad}: keine Auswertung (${r.status} ${JSON.stringify(d.error?.message || '').slice(0, 200)})`); continue; }
    const a = l.audits, schlecht = Object.values(a).filter((x) => l.categories.seo.auditRefs.some((ref) => ref.id === x.id) && x.score !== null && x.score < 1).map((x) => `${x.id}: ${x.title}`);
    melde(l.categories.seo.score === 1 && a['is-crawlable']?.score === 1 && a['http-status-code']?.score === 1,
      `${pfad}: SEO ${Math.round(l.categories.seo.score * 100)} · Leistung ${Math.round(l.categories.performance.score * 100)} · indexierbar ${a['is-crawlable']?.score} · Status ${a['http-status-code']?.score} · robots.txt ${a['robots-txt']?.score} · Endadresse ${l.finalDisplayedUrl || l.finalUrl}${l.runWarnings?.length ? ` · Warnungen ${JSON.stringify(l.runWarnings).slice(0, 300)}` : ''}${schlecht.length ? ` · nicht bestanden: ${schlecht.join('; ')}` : ''}`);
    const feld = d.loadingExperience?.metrics ? Object.keys(d.loadingExperience.metrics).length : 0;
    console.log(`     Felddaten echter Chrome-Nutzer: ${feld ? `${feld} Messwerte (${d.loadingExperience.overall_category})` : 'keine (zu wenig Besuche)'}`);
  } catch (e) { melde(false, `${pfad}: ${e.message}`); }
}

console.log('\n===== 8 Google Safe Browsing (Statusseite) =====');
try {
  const r = await fetch('https://transparencyreport.google.com/transparencyreport/api/v3/safebrowsing/status?site=hofladenliste.de');
  console.log(`INFO ${r.status} ${(await r.text()).replace(/\s+/g, ' ').slice(0, 300)}`);
} catch (e) { console.log(`INFO nicht abrufbar: ${e.message}`); }

console.log(`\n===== Ergebnis: ${auffaellig} Auffälligkeiten =====`);
