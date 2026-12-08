#!/usr/bin/env node
// Liest Angaben von den eigenen Websites der Höfe: Öffnungszeiten (OSM-Format oder Freitext), Sortiment, Bezahlarten,
// kurze Selbstbeschreibung, Telefon und E-Mail. Für alle Einträge mit Website (OpenStreetMap, offene Quellen, eigene Pflege).
// Ergebnisse landen mit Quelle je Feld und Abrufdatum in data/ergaenzungen.json; der Build füllt damit nur leere Felder
// (Sortiment: ergänzt die aus dem Eintrag abgeleiteten Kategorien). Die Regeln stehen in scripts/hofwebsite.mjs.
// Rücksicht: robots.txt, höchstens 4 Seiten je Website und 8 je Domain, eine Domain nie gleichzeitig, kurze Timeouts.
// Schon geprüfte Websites kommen erst nach 90 Tagen wieder dran.
//
// Mit --nur-zeiten werden nur die Öffnungszeiten neu bestimmt (für Einträge, deren Zeiten nach einer älteren ZEITEN_VERSION
// geprüft sind): alle anderen Felder und ihr Abrufdatum bleiben, damit sich die übrigen Hofseiten nicht ändern. Die Zeiten
// bekommen ein eigenes Abrufdatum (zeitenStand). Der Rohtext rund um die Zeiten (gekürzt) landet in data/website-zeiten-roh.json,
// damit sich geänderte Regeln ohne neuen Abruf nachprüfen lassen (nicht im Build, nicht in public/).
//
// Aufruf: node scripts/oeffnungszeiten-websites.mjs [maxAnzahl] [--minuten=N] [--bericht=datei.md] [--nur-zeiten]
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { parse as ohParse } from '../static/oh.js';
import { FREMD, ZEITEN_VERSION, auswerten, htmlZuText, metaAngaben, unterseiten } from './hofwebsite.mjs';

export { textZuOsm, plausibel } from './hofwebsite.mjs';

const UA = 'HofladenlisteBot/1.0 (+https://hofladenliste.de/mitmachen/; hofladenliste@gmail.com; Öffnungszeiten für das Hofladen-Verzeichnis)';
const ERG = 'data/ergaenzungen.json';
const ROH = 'data/website-zeiten-roh.json';
const ZEITFELDER = ['oeffnungszeiten', 'oeffnungszeiten_text'];
const NEU_PRUEFEN_TAGE = 90;
const VERSION = 6; // Stand der Regeln; ältere Ergebnisse werden beim nächsten Lauf neu geprüft
const JE_DOMAIN = 8;

export const domainVon = (website) => String(website).trim().replace(/^https?:\/\//i, '').replace(/^www\./i, '').replace(/[/?#].*$/, '').toLowerCase();

// ---------- Netz ----------
function dekodieren(buf, typ) {
  const kopf = new TextDecoder('latin1').decode(buf.slice(0, 2048));
  const cs = (typ.match(/charset=["']?([\w-]+)/i) || kopf.match(/<meta[^>]+charset=["']?\s*([\w-]+)/i) || [])[1] || 'utf-8';
  try { return new TextDecoder(cs).decode(buf); } catch { return new TextDecoder('utf-8').decode(buf); }
}
const abrufe = new Map(); // Domain → Anzahl
async function hole(url, ms = 15000) {
  const host = domainVon(url);
  if ((abrufe.get(host) || 0) >= JE_DOMAIN) throw new Error('Domainlimit');
  abrufe.set(host, (abrufe.get(host) || 0) + 1);
  const r = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'text/html,application/xhtml+xml', 'Accept-Language': 'de' }, redirect: 'follow', signal: AbortSignal.timeout(ms) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const typ = r.headers.get('content-type') || '';
  if (!/html/i.test(typ)) throw new Error(`kein HTML (${typ.slice(0, 30)})`);
  const buf = new Uint8Array(await r.arrayBuffer()).slice(0, 1_500_000);
  return { url: r.url, html: dekodieren(buf, typ) };
}
// robots.txt: Regeln für „*“ oder unseren Namen; die längste passende Regel gilt, bei Gleichstand Allow (wie bei Google).
export function robotsRegeln(text) {
  const regeln = [];
  let aktiv = false, gruppe = false;
  for (const zeile of String(text).split('\n')) {
    const [k, ...v] = zeile.replace(/#.*$/, '').split(':'); const wert = v.join(':').trim(); const key = k.trim().toLowerCase();
    if (key === 'user-agent') { if (!gruppe) aktiv = false; gruppe = true; if (wert === '*' || /hofladenliste/i.test(wert)) aktiv = true; }
    else { gruppe = false; if (aktiv && (key === 'disallow' || key === 'allow') && wert) regeln.push({ erlaubt: key === 'allow', muster: wert }); }
  }
  return regeln;
}
export function robotsErlaubt(regeln, pfad) {
  let beste = null;
  for (const r of regeln) {
    const re = new RegExp(`^${r.muster.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\\\$$/, '$')}`);
    if (!re.test(pfad)) continue;
    if (!beste || r.muster.length > beste.muster.length || (r.muster.length === beste.muster.length && r.erlaubt)) beste = r;
  }
  return !beste || beste.erlaubt;
}
const robotsCache = new Map();
async function erlaubt(url) {
  const u = new URL(url);
  if (!robotsCache.has(u.origin)) {
    robotsCache.set(u.origin, (async () => {
      try {
        const r = await fetch(`${u.origin}/robots.txt`, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(8000) });
        if (r.ok && /text\/plain/i.test(r.headers.get('content-type') || 'text/plain')) return robotsRegeln(await r.text());
      } catch { /* keine robots.txt → erlaubt */ }
      return [];
    })());
  }
  return robotsErlaubt(await robotsCache.get(u.origin), u.pathname + u.search);
}

// Startseite und bis zu drei passende Unterseiten derselben Domain
export async function seitenVon(website) {
  let start = website.trim();
  if (!/^https?:\/\//i.test(start)) start = `https://${start}`;
  if (!(await erlaubt(start))) throw new Error('robots.txt');
  let erste;
  try { erste = await hole(start); } catch (e) {
    // Verbindung gescheitert (Zertifikat, nur http oder nur https): einmal mit dem anderen Protokoll versuchen
    if (/^HTTP |kein HTML|Domainlimit/.test(e.message)) throw e;
    const anders = start.startsWith('https:') ? start.replace(/^https:/, 'http:') : start.replace(/^http:/, 'https:');
    if (!(await erlaubt(anders))) throw new Error('robots.txt');
    erste = await hole(anders);
  }
  // Weiterleitung auf ein Portal oder Netzwerk: nichts übernehmen. Andere Ziele (neue Domain des Hofs, verkaufte Domain)
  // klärt die Prüfung in auswerten(): geparkte Seiten und Seiten ohne Bezug zum Eintrag liefern nichts.
  if (FREMD.test(domainVon(erste.url))) throw new Error('Portal');
  if (!(await erlaubt(erste.url))) throw new Error('robots.txt');
  const seiten = [erste];
  for (const link of unterseiten(erste.html, erste.url, 3)) {
    try { if (await erlaubt(link)) seiten.push(await hole(link)); } catch { /* egal */ }
  }
  return seiten.map((s) => ({ ...s, text: htmlZuText(s.html), titel: metaAngaben(s.html).titel }));
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const args = process.argv.slice(2);
  const max = parseInt(args.find((a) => /^\d+$/.test(a)) || '20000', 10);
  const minuten = +(args.find((a) => a.startsWith('--minuten=')) || '').split('=')[1] || 240;
  const bericht = (args.find((a) => a.startsWith('--bericht=')) || '').split('=')[1];
  const nurZeiten = args.includes('--nur-zeiten');
  const ende = Date.now() + minuten * 60_000;
  // Alle Einträge, wie der Build sie zusammenführt (ohne die bisherigen Website-Ergänzungen zu brauchen)
  const { eintraege } = await import('./build/daten.mjs');
  const erg = existsSync(ERG) ? JSON.parse(readFileSync(ERG, 'utf8')) : {};
  const roh = existsSync(ROH) ? JSON.parse(readFileSync(ROH, 'utf8')) : {};
  const heute = new Date().toISOString().slice(0, 10);
  const faellig = (z) => !z || z.v !== VERSION || (Date.now() - Date.parse(z.geprueft || z.stand)) / 864e5 > NEU_PRUEFEN_TAGE;

  const mitWebsite = eintraege.filter((e) => e.website && /\./.test(e.website) && !FREMD.test(domainVon(e.website)));
  const proDomain = new Map();
  for (const e of mitWebsite) { const d = domainVon(e.website); proDomain.set(d, (proDomain.get(d) || 0) + 1); }
  // nur Zeiten: Einträge mit Bezug zur Website, deren Zeiten nicht nach der aktuellen Version geprüft sind
  const zeitenFaellig = (z) => z && z.zv !== ZEITEN_VERSION && !['kein Bezug', 'geparkt', 'kein Hofbezug'].includes(z.hinweis);
  const kandidaten = mitWebsite.filter((e) => (nurZeiten ? zeitenFaellig(erg[e.osm || e.id]) : faellig(erg[e.osm || e.id]))).slice(0, max);
  console.log(`${mitWebsite.length} Einträge mit eigener Website, ${kandidaten.length} werden geprüft (höchstens ${minuten} Minuten).`);

  const stat = { geprueft: 0, zeiten: 0, schema: 0, text: 0, freitext: 0, angebot: 0, zahlung: 0, beschreibung: 0, kontakt: 0, ohneBezug: 0, geparkt: 0, fehler: 0, leer: 0 };
  const vergleich = { gleich: 0, anders: 0, beispiele: [] };
  const verworfen = { gesamt: 0 }; // je Grund (ein Kandidat kann mehrere Gründe haben)
  const seitenCache = new Map(); // Website → Promise<Seiten>
  const kette = new Map(); // Domain → letzte Anfrage (nie zwei gleichzeitig je Domain)
  let index = 0, abgebrochen = false;
  async function arbeiter() {
    while (index < kandidaten.length) {
      if (Date.now() > ende) { abgebrochen = true; return; }
      const e = kandidaten[index++];
      const key = e.osm || e.id, alt = erg[key], domain = domainVon(e.website);
      try {
        const w = e.website.trim();
        if (!seitenCache.has(w)) {
          const vorher = kette.get(domain) || Promise.resolve();
          const p = vorher.catch(() => {}).then(() => seitenVon(w));
          kette.set(domain, p); seitenCache.set(w, p);
        }
        const seiten = await seitenCache.get(w);
        const r = auswerten(e, seiten, { geteilt: proDomain.get(domain) || 1 });
        const { methode, ...felder } = r.felder;
        stat.geprueft++;
        if (r.zeitenVerworfen) { verworfen.gesamt++; for (const g of r.zeitenVerworfen) verworfen[g] = (verworfen[g] || 0) + 1; }
        // Rohtext nur, wo es Zeiten gab (übernommen oder verworfen) – damit die Datei klein bleibt
        if (r.zeitenRoh?.length && (r.zeitenVerworfen || felder.oeffnungszeiten || felder.oeffnungszeiten_text)) roh[key] = { stand: heute, seiten: r.zeitenRoh, ...(r.zeitenVerworfen ? { verworfen: r.zeitenVerworfen } : {}) };
        else delete roh[key];
        // Kontrolle der Regeln: Wo OpenStreetMap schon Zeiten hat, müssten die von der Website dazu passen
        const eigen = e.oeffnungszeiten && !(alt?.oeffnungszeiten && alt.oeffnungszeiten === e.oeffnungszeiten) ? e.oeffnungszeiten : null;
        if (eigen && felder.oeffnungszeiten) {
          const norm = (x) => { const w = ohParse(x); return w ? JSON.stringify(w) : x; };
          if (norm(eigen) === norm(felder.oeffnungszeiten)) vergleich.gleich++;
          else { vergleich.anders++; if (vergleich.beispiele.length < 15) vergleich.beispiele.push([key, eigen, felder.oeffnungszeiten, r.quellen.oeffnungszeiten]); }
        }
        if (nurZeiten) {
          // nur die Zeitfelder ersetzen; alles andere (auch das Abrufdatum der übrigen Felder) bleibt
          const neu = { ...alt, quellen: { ...(alt.quellen || {}) }, zv: ZEITEN_VERSION };
          for (const f of [...ZEITFELDER, 'methode', 'zeitenStand', 'fehler']) delete neu[f];
          for (const f of ZEITFELDER) delete neu.quellen[f];
          for (const f of ZEITFELDER) if (felder[f]) { neu[f] = felder[f]; neu.quellen[f] = r.quellen[f]; }
          if (neu.oeffnungszeiten || neu.oeffnungszeiten_text) {
            neu.zeitenStand = heute;
            if (neu.oeffnungszeiten) { stat.zeiten++; neu.methode = methode; }
            if (neu.oeffnungszeiten_text) stat.freitext++;
            if (!neu.quelle) { neu.quelle = neu.quellen.oeffnungszeiten || neu.quellen.oeffnungszeiten_text; neu.stand = heute; }
          }
          if (!Object.keys(neu.quellen).length) delete neu.quellen;
          erg[key] = neu;
          if (index % 100 === 0) console.log(`${index}/${kandidaten.length}`, JSON.stringify(stat), JSON.stringify(verworfen));
          continue;
        }
        if (r.hinweis === 'kein Bezug') stat.ohneBezug++;
        if (r.hinweis === 'geparkt') stat.geparkt++;
        if (Object.keys(felder).length) {
          if (felder.oeffnungszeiten) { stat.zeiten++; stat[methode === 'schema.org' ? 'schema' : 'text']++; }
          if (felder.oeffnungszeiten_text) stat.freitext++;
          for (const f of ['angebot', 'zahlung', 'beschreibung']) if (felder[f]) stat[f]++;
          if (felder.telefon || felder.email) stat.kontakt++;
          erg[key] = { ...felder, ...(methode && felder.oeffnungszeiten ? { methode } : {}), quellen: r.quellen, quelle: Object.values(r.quellen)[0], stand: heute, v: VERSION, zv: ZEITEN_VERSION };
        } else {
          erg[key] = { geprueft: heute, v: VERSION, zv: ZEITEN_VERSION, ...(r.hinweis ? { hinweis: r.hinweis } : {}) };
          stat.leer++;
        }
      } catch (err) {
        const fehler = String(err.message || err).slice(0, 60);
        if (nurZeiten) {
          // Abruf gescheitert: ungeprüfte Zeiten entfernen (bleiben bis zum nächsten Lauf aus), übrige Felder behalten
          const neu = { ...alt, quellen: { ...(alt.quellen || {}) } };
          for (const f of [...ZEITFELDER, 'methode', 'zeitenStand']) delete neu[f];
          for (const f of ZEITFELDER) delete neu.quellen[f];
          if (!Object.keys(neu.quellen).length) delete neu.quellen;
          erg[key] = { ...neu, zeitenFehler: fehler };
          stat.fehler++;
          continue;
        }
        // Abruf gescheitert: frühere Funde behalten (nur solche nach den heutigen Regeln), den Prüftag merken
        erg[key] = alt?.quelle && alt.v === VERSION ? { ...alt, geprueft: heute, fehler } : { geprueft: heute, v: VERSION, fehler };
        stat.fehler++;
      }
      if (index % 100 === 0) console.log(`${index}/${kandidaten.length}`, JSON.stringify(stat));
    }
  }
  await Promise.all(Array.from({ length: 12 }, arbeiter));
  writeFileSync(ERG, JSON.stringify(Object.fromEntries(Object.entries(erg).sort(([a], [b]) => a.localeCompare(b))), null, 1) + '\n');
  // eine Zeile je Eintrag: kompakt, aber als Diff lesbar
  writeFileSync(ROH, `{\n${Object.entries(roh).sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(',\n')}\n}\n`);
  const rest = kandidaten.length - index;
  console.log('Fertig:', JSON.stringify(stat), abgebrochen ? `– Zeit abgelaufen, ${rest} Einträge folgen im nächsten Lauf` : '');
  console.log(`Verworfene Zeiten (Endprüfung, je Grund): ${JSON.stringify(verworfen)}`);
  console.log(`Vergleich mit vorhandenen Zeiten aus OpenStreetMap: ${vergleich.gleich} gleich, ${vergleich.anders} abweichend`);
  for (const b of vergleich.beispiele) console.log('  abweichend:', b.join(' | '));
  if (bericht) writeFileSync(bericht, `# Website-Lauf ${heute}\n\n${mitWebsite.length} Einträge mit eigener Website, ${index} geprüft${rest ? `, ${rest} offen` : ''}.\n\n\`\`\`json\n${JSON.stringify({ stat, vergleich: { gleich: vergleich.gleich, anders: vergleich.anders } }, null, 1)}\n\`\`\`\n`);
  process.exit(0); // offene Verbindungen nicht abwarten
}
