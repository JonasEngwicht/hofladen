// Prüft die ausgerollte Seite: Statuscodes und Weiterleitungen, dazu PageSpeed Insights (mobil).
// Aufruf: node scripts/live-check.mjs [https://hofladenliste.de] [--ohne-pagespeed]
const BASIS = process.argv.find((a) => a.startsWith('http')) || 'https://hofladenliste.de';
const routen = JSON.parse((await import('node:fs')).readFileSync(new URL('../src/generated/routen.json', import.meta.url), 'utf8'));
const ersteUmleitung = Object.entries(routen.umleitungen)[0];

const FAELLE = [
  ['/', 200], ['/bayern/', 200], ['/bayern/landkreis-rosenheim/', 200], ['/hof/kittlers-hofladen-riesa/', 200],
  ['/sitemap.xml', 200], ['/sitemaps/hoefe.xml', 200], ['/robots.txt', 200], ['/style.css', 200],
  ['/bayern', 301, '/bayern/'], ['/bayern/index.html', 301, '/bayern/'], ['/Bayern/', 301, '/bayern/'],
  ['/baden-w%C3%BCrttemberg/', 301, '/baden-wuerttemberg/'],
  ...(ersteUmleitung ? [[ersteUmleitung[0], 301, ersteUmleitung[1]]] : []),
  // umbenannte Automaten (30.11.2026): alte Gattungs-Adresse → Adresse mit Betreiber bzw. Hofladen
  ...['/hof/regiomat-idstein/', '/hof/eierautomat-limbach-oberfrohna-2/'].filter((p) => routen.umleitungen[p]).map((p) => [p, 301, routen.umleitungen[p]]),
  ...(routen.entfernt[0] ? [[routen.entfernt[0], 410]] : []),
  ['/gibt-es-nicht/', 404], ['/suche?q=Tettnang', 302], ['/api/orte?q=Cottbus', 200],
  // Bearbeiten-Link für Gut Clarenhof (stabile ID w136216919)
  ['/hof/w136216919/bearbeiten/?utm_source=outreach&utm_medium=email', 302, '/mitmachen/?eintrag=w136216919&aktion=ergaenzen&utm_source=outreach&utm_medium=email'],
  ['/hof/hofladen-gut-clarenhof-frechen/uebernehmen/', 302, '/mitmachen/?eintrag=w136216919&aktion=uebernehmen'],
  ['/mitmachen/?eintrag=w136216919&aktion=ergaenzen', 200], ['/api/eintrag?id=w136216919', 200], ['/api/eintrag?id=gibt-es-nicht', 404],
];
let fehler = 0;
for (const [pfad, status, ziel] of FAELLE) {
  const r = await fetch(BASIS + pfad, { redirect: 'manual', headers: { 'User-Agent': 'HofladenlisteLiveCheck/1.0', 'Sec-Fetch-Mode': 'navigate' } });
  const loc = r.headers.get('location');
  const ok = r.status === status && (!ziel || loc === ziel || loc === BASIS + ziel);
  if (!ok) fehler++;
  console.log(`${ok ? 'OK  ' : 'FEHL'} ${r.status} ${pfad}${loc ? ` → ${loc}` : ''}${ok ? '' : `  (erwartet ${status}${ziel ? ` → ${ziel}` : ''})`}`);
}

{
  const r = await fetch(`${BASIS}/mitmachen/?eintrag=w136216919&aktion=ergaenzen`);
  const ok = r.headers.get('x-robots-tag') === 'noindex';
  if (!ok) fehler++;
  console.log(`${ok ? 'OK  ' : 'FEHL'} noindex für /mitmachen/?eintrag=…`);
  const d = await (await fetch(`${BASIS}/api/eintrag?id=w136216919`)).json().catch(() => ({}));
  const ok2 = d.eintrag?.slug === 'hofladen-gut-clarenhof-frechen';
  if (!ok2) fehler++;
  console.log(`${ok2 ? 'OK  ' : 'FEHL'} /api/eintrag liefert Gut Clarenhof (${d.eintrag?.titel || '–'}, ${d.eintrag?.vollstaendigkeit?.prozent ?? '–'} %)`);
}

// SEO-Check (20.11.2026): http → https, Zeichensatz und HSTS im Header, Titel ≤ 580 px
{
  const { titelBreite } = await import('./pixel.mjs');
  const http = await fetch(BASIS.replace(/^https:/, 'http:') + '/bayern/?x=1', { redirect: 'manual' });
  const ok = http.status === 301 && http.headers.get('location') === `${BASIS}/bayern/?x=1`;
  if (!ok) fehler++;
  console.log(`${ok ? 'OK  ' : 'FEHL'} http → https (${http.status} → ${http.headers.get('location')})`);
  const r = await fetch(`${BASIS}/`);
  const typ = r.headers.get('content-type') || '', hsts = r.headers.get('strict-transport-security') || '';
  const html = await r.text();
  const titel = (html.match(/<title>([^<]*)<\/title>/)?.[1] || '').replace(/&amp;/g, '&');
  const ok2 = /charset=utf-8/i.test(typ) && /max-age=\d+/.test(hsts) && titelBreite(titel) <= 580 && !/\?produkt=/.test(html);
  if (!ok2) fehler++;
  console.log(`${ok2 ? 'OK  ' : 'FEHL'} Startseite: ${typ} · HSTS ${hsts || '–'} · Titel ${titelBreite(titel)} px „${titel}“`);
  // Ausgelieferte Startseite = aktueller Build? (Besuchsmeldung da; Tag Manager nur, wenn data/analytics.json ihn einschaltet)
  const { readFileSync } = await import('node:fs');
  const google = JSON.parse(readFileSync(new URL('../data/analytics.json', import.meta.url))).aktiv !== false;
  const gtm = html.includes('googletagmanager.com/gtm.js'), beacon = html.includes("sendBeacon('/api/besuch'");
  const ok3 = beacon && gtm === google;
  if (!ok3) fehler++;
  console.log(`${ok3 ? 'OK  ' : 'FEHL'} Startseite aktuell: Besuchsmeldung ${beacon ? 'ja' : 'nein'} · Tag Manager ${gtm ? 'ja' : 'nein'} (soll ${google ? 'ja' : 'nein'}) · Cache ${r.headers.get('cf-cache-status') || '–'} · Alter ${r.headers.get('age') || '–'} s · ${r.headers.get('cache-control') || '–'}`);
}

// Indexierbarkeit lokaler Seiten (20.11.2026): je Seitentyp 200, kein noindex (Header oder Meta), Canonical auf sich selbst,
// in der Sitemap; robots.txt sperrt nichts davon und nennt die Sitemap. Dazu ein Abruf mit Googlebot-Kennung (nur Hinweis:
// Cloudflare darf eine gefälschte Googlebot-Kennung aus GitHub Actions ablehnen, echte Googlebots sind davon nicht betroffen).
{
  const robots = await (await fetch(`${BASIS}/robots.txt`)).text();
  const okR = /^Sitemap: https:\/\/hofladenliste\.de\/sitemap\.xml$/m.test(robots) && !/^Disallow: \/\s*$/m.test(robots);
  if (!okR) fehler++;
  console.log(`${okR ? 'OK  ' : 'FEHL'} robots.txt: Sitemap genannt, keine Komplettsperre`);
  const index = await (await fetch(`${BASIS}/sitemap.xml`)).text();
  const teile = [...index.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  const inSitemap = new Set();
  for (const t of teile.filter((u) => /\/(kreise|orte|kategorien)\.xml$/.test(u))) for (const m of (await (await fetch(t)).text()).matchAll(/<loc>([^<]+)<\/loc>/g)) inSitemap.add(m[1]);
  const lokal = [...inSitemap].filter((u) => /^\/[^/]+\/[^/]+\/$/.test(u.slice(BASIS.length)));
  const probe = ['/', '/bayern/oberallgaeu/', '/berlin/berlin/', '/bayern/oberallgaeu/milchtankstellen/', '/brandenburg/spree-neisse/burg-spreewald/', '/hof/kittlers-hofladen-riesa/'];
  for (const pfad of probe) {
    const r = await fetch(BASIS + pfad, { redirect: 'manual', headers: { 'User-Agent': 'HofladenlisteLiveCheck/1.0' } });
    const html = r.status === 200 ? await r.text() : '';
    const xr = r.headers.get('x-robots-tag') || '', challenge = r.headers.get('cf-mitigated') || '';
    const can = html.match(/<link rel="canonical" href="([^"]+)">/)?.[1];
    const sitemapOk = pfad === '/' || pfad.startsWith('/hof/') || inSitemap.has(BASIS + pfad);
    const ok = r.status === 200 && !/noindex/i.test(xr) && !challenge && !/<meta name="robots" content="noindex/.test(html) && can === BASIS + pfad && sitemapOk;
    if (!ok) fehler++;
    console.log(`${ok ? 'OK  ' : 'FEHL'} indexierbar ${pfad} (${r.status}${xr ? `, X-Robots-Tag ${xr}` : ''}${challenge ? `, Cloudflare-Abfrage ${challenge}` : ''}${can === BASIS + pfad ? '' : `, Canonical ${can || '–'}`}${sitemapOk ? '' : ', fehlt in der Sitemap'})`);
  }
  console.log(`INFO ${inSitemap.size} Kreis-, Orts- und Kategorieseiten in der Sitemap (${lokal.length} davon auf Kreisebene)`);
  // Inhalte aus #88: Kurztext und Saison auf Burg (Spreewald), Doppelseite noindex mit Hinweis
  const burg = await (await fetch(`${BASIS}/brandenburg/spree-neisse/burg-spreewald/`)).text();
  const okB = /<div class="ortstext"><p>Burg liegt mitten im UNESCO-Biosphärenreservat/.test(burg) && /class="abschnitt saison-lokal"/.test(burg) && /Quellen: <a /.test(burg);
  if (!okB) fehler++;
  console.log(`${okB ? 'OK  ' : 'FEHL'} Burg (Spreewald): Kurztext oben, Saison-Block, Quellen`);
  const dop = await fetch(`${BASIS}/bayern/schwabach/stadt-schwabach/`);
  const dopHtml = dop.status === 200 ? await dop.text() : '';
  const okD = /<meta name="robots" content="noindex/.test(dopHtml) && /Fast dieselben Höfe zeigt auch die Seite <a href="\/bayern\/schwabach\/"/.test(dopHtml) && !inSitemap.has(`${BASIS}/bayern/schwabach/stadt-schwabach/`);
  if (!okD) fehler++;
  console.log(`${okD ? 'OK  ' : 'FEHL'} Doppelseite /bayern/schwabach/stadt-schwabach/ noindex, verweist auf /bayern/schwabach/ (${dop.status})`);
  const g = await fetch(`${BASIS}/bayern/oberallgaeu/`, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)' } });
  console.log(`INFO Abruf mit Googlebot-Kennung: ${g.status}${g.headers.get('cf-mitigated') ? ` (Cloudflare-Abfrage: ${g.headers.get('cf-mitigated')})` : ''}`);
}

// Antwortzeiten (Zeit bis zur ersten Antwort, Startseite und Hofseite, je 5×)
{
  const ms = async (url, init = {}) => { const t = performance.now(); const r = await fetch(url, { redirect: 'manual', ...init }); await r.arrayBuffer(); return [Math.round(performance.now() - t), r.headers.get('cf-cache-status') || '–']; };
  for (const url of [`${BASIS}/`, `${BASIS}/hof/kittlers-hofladen-riesa/`, `${BASIS}/bayern/`, BASIS.replace(/^https:/, 'http:') + '/']) {
    const werte = []; for (let i = 0; i < 5; i++) werte.push(await ms(url));
    console.log(`ZEIT ${url}: ${werte.map(([z, c]) => `${z} ms (${c})`).join(', ')}`);
  }
}

// Overture-Einträge sind ausgerollt: erster Eintrag mit stabiler ID o-… und die Quellenseite
{
  const roh = JSON.parse((await import('node:fs')).readFileSync(new URL('../src/generated/eintraege.json', import.meta.url), 'utf8'));
  const liste = Array.isArray(roh) ? roh : roh.eintraege;
  // je Quelle ein Eintrag: o- Overture, f- Foursquare, k- Karte von morgen, g- Verwaltungsdaten
  for (const [praefix, quelle, muster] of [['o-', 'Overture', /Overture Maps Foundation/], ['f-', 'Foursquare', /Foursquare Open Source Places/],
    ['k-', 'Karte von morgen', /Karte von morgen/], ['g-', 'Verwaltungsdaten', /offene Verwaltungsdaten/]]) {
    const o = liste.find((e) => String(e[15]).startsWith(praefix));
    if (!o) continue;
    const d = await (await fetch(`${BASIS}/api/eintrag?id=${o[15]}`)).json().catch(() => ({}));
    const seite = await fetch(`${BASIS}/hof/${o[2]}/`);
    const text = seite.status === 200 ? await seite.text() : '';
    const ok = d.eintrag?.slug === o[2] && muster.test(text);
    if (!ok) fehler++;
    console.log(`${ok ? 'OK  ' : 'FEHL'} ${quelle}-Eintrag ${o[3]} (/hof/${o[2]}/, ${seite.status})`);
  }
  const q = await (await fetch(`${BASIS}/quellen/`)).text();
  const ok = /Overture Maps/.test(q);
  if (!ok) fehler++;
  console.log(`${ok ? 'OK  ' : 'FEHL'} /quellen/ nennt Overture Maps`);
}

// Fotos aus Wikimedia Commons: Bild kommt vom eigenen Server, die Hofseite nennt Urheber und Lizenz
// Angaben von der Website des Hofs: Selbstbeschreibung als Zitat mit Quelle und Abrufdatum
{
  const { readFileSync, existsSync } = await import('node:fs');
  const roh = JSON.parse(readFileSync(new URL('../src/generated/eintraege.json', import.meta.url), 'utf8'));
  const liste = Array.isArray(roh) ? roh : roh.eintraege;
  const datei = new URL('../data/fotos-osm.json', import.meta.url);
  const fotos = existsSync(datei) ? Object.entries(JSON.parse(readFileSync(datei, 'utf8'))) : [];
  for (const [id, f] of fotos.slice(0, 2)) {
    const b = await fetch(BASIS + f.datei);
    const sid = id.replace(/^(.)[a-z]+\//, '$1');
    const e = liste.find((z) => z[15] === sid);
    const text = e ? await (await fetch(`${BASIS}/hof/${e[2]}/`)).text() : '';
    const fig = text.match(/<figure class="hof-foto">[\s\S]*?<\/figure>/)?.[0] || '';
    const ok = b.status === 200 && /image\/jpeg/.test(b.headers.get('content-type') || '') && fig.includes(f.datei) && fig.includes(f.lizenz) && fig.includes('Wikimedia Commons');
    if (!ok) fehler++;
    console.log(`${ok ? 'OK  ' : 'FEHL'} Foto ${f.datei} (${b.status}, ${b.headers.get('content-type')}) auf /hof/${e?.[2]}/ mit ${f.lizenz}`);
  }
  if (!fotos.length) console.log('     (noch keine Fotos aus OpenStreetMap)');
  const erg = JSON.parse(readFileSync(new URL('../data/ergaenzungen.json', import.meta.url), 'utf8'));
  let geprueft = 0;
  for (const [id, z] of Object.entries(erg)) {
    if (!z.beschreibung || !z.angebot?.length || geprueft >= 2) continue;
    const sid = id.replace(/^(node|way|relation)\//, (m) => m[0]).replace(/^overture\//, 'o-').replace(/^foursquare\//, 'f-').replace(/^kvm\//, 'k-').replace(/^kommunal\//, 'g-');
    const e = liste.find((x) => x[15] === sid);
    if (!e) continue;
    const text = await (await fetch(`${BASIS}/hof/${e[2]}/`)).text();
    if (!/class="selbst"/.test(text)) continue; // der Hof hat eine eigene Beschreibung aus stärkerer Quelle
    const ok = /So beschreibt sich der Hof selbst – laut <a href="https?:\/\/[^"]+"[^>]*>Website des Hofs<\/a>, Stand \d\d\.\d\d\.\d{4}/.test(text) && /laut Website des Hofs, <a href=/.test(text);
    if (!ok) fehler++;
    geprueft++;
    console.log(`${ok ? 'OK  ' : 'FEHL'} Angaben von der Website des Hofs mit Quelle und Stand auf /hof/${e[2]}/`);
  }
  if (!geprueft) { fehler++; console.log('FEHL keine Hofseite mit Selbstbeschreibung von der Website gefunden'); }
  // Bausteine aus eigenen Daten: Wochenmarkt in der Nähe (Link führt auf die Marktseite) und Höfe mit gleichem Angebot
  let baustein = null;
  for (const z of liste.slice(0, 400)) {
    const lokal = new URL(`../public/hof/${z[2]}/index.html`, import.meta.url);
    if (!existsSync(lokal)) continue;
    const h = readFileSync(lokal, 'utf8');
    if (h.includes('<dt>Wochenmarkt in der Nähe</dt>') && h.includes('class="block gleiches-angebot"')) { baustein = z[2]; break; }
  }
  if (baustein) {
    const text = await (await fetch(`${BASIS}/hof/${baustein}/`)).text();
    const markt = text.match(/<dt>Wochenmarkt in der Nähe<\/dt><dd><a href="([^"#]+)#([^"]+)">/);
    const marktSeite = markt ? await (await fetch(BASIS + markt[1])).text() : '';
    const gleiche = (text.match(/<section class="block gleiches-angebot">[\s\S]*?<\/section>/)?.[0].match(/<li><a href="\/hof\//g) || []).length;
    const ok = !!markt && marktSeite.includes(`id="${markt[2]}"`) && gleiche >= 1 && gleiche <= 3;
    if (!ok) fehler++;
    console.log(`${ok ? 'OK  ' : 'FEHL'} Hofseiten-Bausteine auf /hof/${baustein}/: Wochenmarkt ${markt ? markt[1] + '#' + markt[2] : 'fehlt'}, ${gleiche} Höfe mit gleichem Angebot`);
  } else { fehler++; console.log('FEHL keine Hofseite mit Wochenmarkt und gleichem Angebot gefunden'); }
  // Tipps: kein leerer Kasten mehr; ohne Tipps eine Zeile mit Formular hinter dem Anker #tipp, der volle Bereich nur mit Tipps
  {
    const text = await (await fetch(`${BASIS}/hof/kittlers-hofladen-riesa/`)).text();
    const mitTipps = text.includes('class="tipp-texte"') || text.includes('class="tipp-chips"');
    const ok = !text.includes('Noch keine Tipps') && (text.match(/ id="tipp"/g) || []).length === 1 && /<form class="betrieb-form tipp-form" data-tipp-form hidden>/.test(text)
      && text.includes('<h2>Was Besucher sagen</h2>') === mitTipps && !/aggregateRating/.test(text);
    if (!ok) fehler++;
    console.log(`${ok ? 'OK  ' : 'FEHL'} Tipps auf /hof/kittlers-hofladen-riesa/: ${mitTipps ? 'Bereich mit Tipps' : 'Zeile „Schreib einen Tipp“'} mit Formular hinter #tipp, kein leerer Kasten`);
  }
}

if (!process.argv.includes('--ohne-pagespeed')) {
  console.log('\nPageSpeed Insights, mobil (Labordaten):');
  if (!process.env.PAGESPEED_API_KEY) console.log('  (ohne API-Schlüssel – Secret PAGESPEED_API_KEY fehlt, Kontingent ist oft erschöpft)');
  for (const pfad of ['/', '/berlin/berlin/', '/brandenburg/spree-neisse/forst-lausitz/', '/baden-wuerttemberg/bodenseekreis/', '/hof/kittlers-hofladen-riesa/']) {
    try {
      const key = process.env.PAGESPEED_API_KEY ? `&key=${process.env.PAGESPEED_API_KEY}` : '';
      const kat = ['performance', 'accessibility', 'best-practices', 'seo'].map((c) => `&category=${c}`).join('');
      const r = await fetch(`https://www.googleapis.com/pagespeedonline/v5/runPagespeed?strategy=mobile${kat}&locale=de&url=${encodeURIComponent(BASIS + pfad)}${key}`);
      const d = await r.json();
      if (!d.lighthouseResult) { console.log(`  ${pfad}: keine Daten (${d.error?.message || r.status})`); continue; }
      const a = d.lighthouseResult.audits;
      const wert = (k) => a[k]?.displayValue || '–';
      const punkte = Math.round(d.lighthouseResult.categories.performance.score * 100);
      const kats = d.lighthouseResult.categories;
      const p = (k) => Math.round((kats[k]?.score ?? 0) * 100);
      console.log(`  ${pfad}: Performance ${punkte}, Barrierefreiheit ${p('accessibility')}, Best Practices ${p('best-practices')}, SEO ${p('seo')} | LCP ${wert('largest-contentful-paint')}, CLS ${wert('cumulative-layout-shift')}, TBT ${wert('total-blocking-time')}, FCP ${wert('first-contentful-paint')}`);
      // Nicht bestandene Prüfungen mit Details (für die Nachbesserung)
      for (const [kid, kat] of Object.entries(kats)) for (const ref of kat.auditRefs) {
        const au = a[ref.id];
        if (!au || au.score === null || au.score >= 0.9 || ['notApplicable', 'informative', 'manual'].includes(au.scoreDisplayMode)) continue;
        const items = (au.details?.items || []).slice(0, 4).map((it) => it.node?.selector || it.node?.snippet || it.url || it.source?.url || it.label || '').filter(Boolean);
        console.log(`    – [${kid}] ${au.id}: ${au.title}${au.displayValue ? ` (${au.displayValue})` : ''}${items.length ? ` → ${items.join(' | ').slice(0, 300)}` : ''}`);
      }
    } catch (e) { console.log(`  ${pfad}: ${e.message}`); }
  }
}
// Dünne Hofläden (seit 7.12.2026): Hofladen mit weniger als zwei der drei Angaben Straße, Kontakt, Öffnungszeiten ist noindex
// und fehlt in der Sitemap; mit zwei Angaben ist die Seite indexierbar und steht drin. Je Muster eine Hofseite aus dem Build.
{
  const eintraege = JSON.parse((await import('node:fs')).readFileSync(new URL('../src/generated/eintraege.json', import.meta.url), 'utf8'));
  // Feldliste in src/eintraege.js: 7 Hofladen, 17 Straße, 9/10/20 Telefon/Website/E-Mail, 6/13 Öffnungszeiten
  const muster = (e) => [e[17], e[9] || e[10] || e[20], e[6] || e[13]].map((x) => (x ? 1 : 0)).join('');
  const hoefe = eintraege.filter((e) => e[7]);
  const hofSitemap = await (await fetch(`${BASIS}/sitemaps/hoefe.xml`)).text();
  const inKarte = new Set([...hofSitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]));
  const duenn = hoefe.filter((e) => muster(e).replaceAll('0', '').length < 2).length;
  console.log(`INFO Hofladen-Seiten: ${hoefe.length - duenn} indexierbar, ${duenn} dünn (noindex); ${inKarte.size} Hofseiten in der Sitemap`);
  for (const [m, soll] of [['000', true], ['100', true], ['010', true], ['001', true], ['110', false], ['101', false], ['011', false]]) {
    const e = hoefe.find((x) => muster(x) === m);
    if (!e) { fehler++; console.log(`FEHL kein Hofladen mit Muster ${m} (Straße, Kontakt, Zeiten) im Build`); continue; }
    const pfad = `/hof/${e[2]}/`;
    const r = await fetch(BASIS + pfad, { redirect: 'manual', headers: { 'User-Agent': 'HofladenlisteLiveCheck/1.0' } });
    const html = r.status === 200 ? await r.text() : '';
    const noindex = /<meta name="robots" content="noindex/.test(html);
    const ok = r.status === 200 && noindex === soll && inKarte.has(BASIS + pfad) === !soll;
    if (!ok) fehler++;
    console.log(`${ok ? 'OK  ' : 'FEHL'} Hofladen ${m} (Straße, Kontakt, Zeiten) ${pfad}: ${noindex ? 'noindex' : 'indexierbar'}, ${inKarte.has(BASIS + pfad) ? 'in' : 'nicht in'} der Sitemap (${r.status})`);
  }
  // Automaten (seit 8.12.2026): ohne Straße, Kontakt und Zeiten noindex; mit eigenem Namen und einer der drei Angaben indexierbar
  const automaten = eintraege.filter((e) => !e[7]);
  const ohne = automaten.filter((e) => muster(e) === '000').length;
  console.log(`INFO Automaten: ${automaten.length}, davon ${ohne} ohne Straße, Kontakt und Zeiten (noindex)`);
  for (const [name, e, soll] of [['ohne Straße, Kontakt und Zeiten, mit eigenem Namen', automaten.find((x) => muster(x) === '000' && x[16] && x[3] === x[16]), true],
    ['mit eigenem Namen und einer Angabe', automaten.find((x) => muster(x) !== '000' && x[16] && x[3] === x[16]), false]]) {
    if (!e) { fehler++; console.log(`FEHL kein Automat ${name} im Build`); continue; }
    const pfad = `/hof/${e[2]}/`;
    const r = await fetch(BASIS + pfad, { redirect: 'manual', headers: { 'User-Agent': 'HofladenlisteLiveCheck/1.0' } });
    const html = r.status === 200 ? await r.text() : '';
    const noindex = /<meta name="robots" content="noindex/.test(html);
    const ok = r.status === 200 && noindex === soll && inKarte.has(BASIS + pfad) === !soll;
    if (!ok) fehler++;
    console.log(`${ok ? 'OK  ' : 'FEHL'} Automat ${name} ${pfad}: ${noindex ? 'noindex' : 'indexierbar'}, ${inKarte.has(BASIS + pfad) ? 'in' : 'nicht in'} der Sitemap (${r.status})`);
  }
}
if (fehler) { console.error(`\n${fehler} Prüfung(en) fehlgeschlagen`); process.exit(1); }
