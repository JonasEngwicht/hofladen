#!/usr/bin/env node
// Fotos zu den Höfen aus OpenStreetMap: wertet die Angaben image und wikimedia_commons aus. Übernommen werden nur einzelne
// Dateien aus Wikimedia Commons mit den Lizenzen CC0, CC BY oder CC BY-SA (jeweils mit Urheber, Lizenz und Link zur Dateiseite).
// Andere Bildadressen (Lizenz unbekannt), Kategorien und andere Lizenzen (gemeinfrei, GFDL, …) bleiben draußen.
// Die Bilder werden auf 1200 px Breite verkleinert von Commons geholt, über die Verwaltung des Workers in den R2-Bucket
// gelegt (src/bilder.js) und unter /bilder/<name> vom eigenen Server ausgeliefert. Ergebnis: data/fotos-osm.json.
//
// Aufruf: ADMIN_TOKEN=… node scripts/fotos-osm.mjs          (holt, lädt hoch, schreibt die Datei)
//         node scripts/fotos-osm.mjs --probe                 (nur zählen: nichts hochladen, nichts schreiben)
// Daten: © OpenStreetMap-Mitwirkende (ODbL); Bilder: Wikimedia Commons, Lizenz je Bild.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';

const UA = 'hofladenliste.de-datenimport (https://github.com/JonasEngwicht/hofladen; hofladenliste@gmail.com)';
const ZIEL = 'data/fotos-osm.json';
const OVERPASS = ['https://overpass-api.de/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://overpass.private.coffee/api/interpreter'];

// Dateititel in Commons aus den OSM-Angaben; null, wenn es keine einzelne Commons-Datei ist
export function commonsTitel(tags) {
  const kand = [tags.wikimedia_commons, tags.image].filter(Boolean);
  for (let v of kand) {
    v = String(v).trim();
    try { v = decodeURIComponent(v); } catch { /* bleibt */ }
    let m = v.match(/^(?:File|Datei):(.+)$/i);
    if (!m) m = v.match(/^https?:\/\/(?:commons|de|en)\.(?:m\.)?wiki[mp]edia\.org\/wiki\/(?:File|Datei):([^?#]+)/i);
    if (!m) m = v.match(/^https?:\/\/upload\.wikimedia\.org\/wikipedia\/commons\/(?:thumb\/)?[0-9a-f]\/[0-9a-f]{2}\/([^/?#]+)/i);
    if (m) return `File:${m[1].replace(/_/g, ' ').trim()}`;
  }
  return null;
}

const ohneHtml = (s) => String(s || '').replace(/<(style|script)[\s\S]*?<\/\1>/gi, '').replace(/<[^>]+>/g, ' ')
  .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&nbsp;|&#160;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/\s+/g, ' ').trim();

// Lizenz aus den Metadaten von Commons: nur CC0, CC BY und CC BY-SA. Ergebnis { lizenz, lizenzUrl, urheber } oder null.
export function lizenzAus(meta) {
  const kurz = String(meta?.License?.value || '').toLowerCase();
  const name = ohneHtml(meta?.LicenseShortName?.value);
  let lizenz = null, url = String(meta?.LicenseUrl?.value || '').replace(/^\/\//, 'https://').replace(/^http:/, 'https:');
  const m = kurz.match(/^cc-by(-sa)?-(\d\.\d)(?:-([a-z]{2,3}))?$/);
  if (kurz === 'cc0') { lizenz = 'CC0 1.0'; url ||= 'https://creativecommons.org/publicdomain/zero/1.0/'; }
  else if (m) {
    lizenz = `CC BY${m[1] ? '-SA' : ''} ${m[2]}${m[3] ? ` ${m[3].toUpperCase()}` : ''}`;
    url ||= `https://creativecommons.org/licenses/by${m[1] ? '-sa' : ''}/${m[2]}/${m[3] ? `${m[3]}/` : ''}`;
  }
  if (!lizenz || !/^https:\/\/creativecommons\.org\//.test(url)) return null;
  if (/(^|[^a-z])(nc|nd)([^a-z]|$)/i.test(name)) return null; // Kurzbezeichnung muss dazu passen
  let urheber = ohneHtml(meta?.Artist?.value).replace(/^(Autor|Author|Urheber|Photo(grapher)?|Foto(graf)?)\s*:\s*/i, '');
  if (urheber.length > 80) urheber = `${urheber.slice(0, 77).replace(/\s+\S*$/, '')} …`;
  if (!urheber || /^(unknown|unbekannt|anonymous)/i.test(urheber)) { if (lizenz !== 'CC0 1.0') return null; urheber = ''; }
  return { lizenz, lizenzUrl: url, urheber };
}

async function json(url, init = {}, versuche = 3) {
  for (let i = 1; ; i++) {
    try {
      const r = await fetch(url, { ...init, headers: { 'User-Agent': UA, ...init.headers }, signal: AbortSignal.timeout(180_000) });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return await r.json();
    } catch (e) { if (i >= versuche) throw e; await new Promise((ok) => setTimeout(ok, 15_000 * i)); }
  }
}

// OSM-Objekte unserer Einträge, die image oder wikimedia_commons tragen
async function osmTags(ids) {
  const proTyp = { node: [], way: [], relation: [] };
  for (const id of ids) { const [t, n] = id.split('/'); if (proTyp[t] && /^\d+$/.test(n)) proTyp[t].push(n); }
  const teile = [];
  for (const [t, liste] of Object.entries(proTyp)) for (let i = 0; i < liste.length; i += 3000) teile.push(`${t}(id:${liste.slice(i, i + 3000).join(',')})[~"^(image|wikimedia_commons)$"~"."];`);
  const q = `[out:json][timeout:300];(${teile.join('')});out tags;`;
  let fehler;
  for (const u of OVERPASS) {
    try {
      const j = await json(u, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: `data=${encodeURIComponent(q)}` }, 2);
      if (Array.isArray(j.elements)) { console.log(`Overpass ${new URL(u).host}: ${j.elements.length} Objekte mit Bildangabe`); return j.elements; }
    } catch (e) { fehler = e; console.error(`Overpass ${new URL(u).host}: ${e.message}`); }
  }
  throw fehler || new Error('Overpass nicht erreichbar');
}

async function commonsInfo(titel) {
  const info = new Map();
  for (let i = 0; i < titel.length; i += 40) {
    const teil = titel.slice(i, i + 40);
    const u = new URL('https://commons.wikimedia.org/w/api.php');
    u.search = new URLSearchParams({ action: 'query', format: 'json', formatversion: '2', redirects: '1', prop: 'imageinfo', iiprop: 'url|size|mime|extmetadata', iiurlwidth: '1200', titles: teil.join('|') });
    const j = await json(u);
    const weiter = new Map();
    for (const n of [...(j.query?.normalized || []), ...(j.query?.redirects || [])]) weiter.set(n.from, n.to);
    const nachTitel = new Map((j.query?.pages || []).map((p) => [p.title, p]));
    for (const t of teil) {
      let z = t;
      for (let k = 0; k < 3 && weiter.has(z); k++) z = weiter.get(z);
      const p = nachTitel.get(z);
      if (p?.imageinfo?.[0]) info.set(t, p.imageinfo[0]);
    }
  }
  return info;
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const PROBE = process.argv.includes('--probe');
  const BASIS = process.env.SEITE || 'https://hofladenliste.de';
  const TOKEN = process.env.ADMIN_TOKEN;
  if (!PROBE && !TOKEN) { console.error('ADMIN_TOKEN fehlt (oder --probe)'); process.exit(1); }
  const api = async (aktion, params = {}, init = {}) => {
    const u = new URL('/api/verwaltung/bilder', BASIS);
    u.search = new URLSearchParams({ aktion, ...params });
    return json(u, { ...init, headers: { Authorization: `Bearer ${TOKEN}`, ...init.headers } });
  };
  const osm = JSON.parse(readFileSync('data/osm-eintraege.json', 'utf8'));
  const bisher = existsSync(ZIEL) ? JSON.parse(readFileSync(ZIEL, 'utf8')) : {};
  const heute = new Date().toISOString().slice(0, 10);
  const elemente = await osmTags(osm.map((e) => e.osm));
  const stat = { mitAngabe: elemente.length, commonsDatei: 0, keineDatei: 0, lizenzOk: 0, andereLizenz: 0, zuKlein: 0, fehler: 0, neu: 0, behalten: 0 };
  const lizenzen = {};
  const wunsch = new Map(); // osm-ID → Titel
  for (const el of elemente) {
    const t = commonsTitel(el.tags || {});
    if (t) { wunsch.set(`${el.type}/${el.id}`, t); stat.commonsDatei++; } else stat.keineDatei++;
  }
  const info = await commonsInfo([...new Set(wunsch.values())]);
  const vorhanden = PROBE ? new Set() : new Set((await api('liste')).dateien.map((d) => d.datei));
  const ergebnis = {};
  for (const [id, titel] of [...wunsch].sort()) {
    const ii = info.get(titel);
    const l = ii && lizenzAus(ii.extmetadata);
    const roh = String(ii?.extmetadata?.LicenseShortName?.value || 'unbekannt').replace(/<[^>]+>/g, '').slice(0, 30);
    lizenzen[roh] = (lizenzen[roh] || 0) + 1;
    if (!ii || !l) { stat.andereLizenz++; continue; }
    if (!(ii.width >= 600) || !ii.thumburl) { stat.zuKlein++; continue; }
    stat.lizenzOk++;
    if (PROBE) continue;
    const alt = bisher[id];
    // unverändert (gleiche Datei, gleiche Lizenzangaben) und noch im Bucket: behalten
    if (alt && alt.titel === titel && alt.lizenz === l.lizenz && alt.urheber === l.urheber && vorhanden.has(alt.datei.slice(8))) { ergebnis[id] = alt; stat.behalten++; continue; }
    try {
      const r = await fetch(ii.thumburl, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(60_000) });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const buf = new Uint8Array(await r.arrayBuffer());
      if (!(buf[0] === 0xff && buf[1] === 0xd8) || buf.length > 1_500_000 || buf.length < 1000) throw new Error('kein passendes JPEG');
      const [typ, nr] = id.split('/');
      const name = `${typ[0]}${nr}-${createHash('sha1').update(buf).digest('hex').slice(0, 8)}.jpg`;
      if (!vorhanden.has(name)) await api('hochladen', { datei: name }, { method: 'PUT', body: buf, headers: { 'Content-Type': 'image/jpeg' } });
      vorhanden.add(name);
      ergebnis[id] = { datei: `/bilder/${name}`, breite: ii.thumbwidth, hoehe: ii.thumbheight, urheber: l.urheber, lizenz: l.lizenz, lizenzUrl: l.lizenzUrl, quelle: ii.descriptionurl, titel, stand: heute };
      stat.neu++;
      await new Promise((ok) => setTimeout(ok, 500));
    } catch (e) { stat.fehler++; console.error(`${id} ${titel}: ${e.message}`); if (alt && vorhanden.has(alt.datei.slice(8))) ergebnis[id] = alt; }
  }
  console.log('Lizenzen laut Commons:', JSON.stringify(lizenzen));
  console.log('Ergebnis:', JSON.stringify(stat));
  if (PROBE) process.exit(0);
  // Bilder, die keiner mehr braucht, aus dem Bucket entfernen (nur wenn der Lauf vollständig war)
  const gebraucht = new Set(Object.values(ergebnis).map((f) => f.datei.slice(8)));
  if (!stat.fehler) for (const d of vorhanden) if (!gebraucht.has(d)) { await api('loeschen', { datei: d }, { method: 'POST' }); console.log(`gelöscht: ${d}`); }
  writeFileSync(ZIEL, JSON.stringify(Object.fromEntries(Object.entries(ergebnis).sort(([a], [b]) => a.localeCompare(b))), null, 1) + '\n');
  console.log(`${Object.keys(ergebnis).length} Fotos in ${ZIEL}`);
}
