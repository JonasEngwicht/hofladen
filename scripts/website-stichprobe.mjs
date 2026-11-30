#!/usr/bin/env node
// Stichprobe zum Nachprüfen von Hand: zieht zufällig (fester Startwert) Höfe, bei denen der Build Angaben von der Website
// des Hofs übernimmt, ruft die genannten Quellseiten ab und gibt zu jeder Angabe die passenden Textzeilen der Seite aus.
// Die Zeilen werden mit einfachen Stichwörtern gesucht, nicht mit den Regeln aus hofwebsite.mjs – ein Mensch (oder Agent)
// vergleicht dann Angabe und Seite. Läuft als Action (website-stichprobe.yml), Ergebnis steht im Log.
//
// Feld zeitenosm: Zeiten, die die Regeln von der Website übernehmen würden, die der Build aber nicht zeigt, weil der Eintrag
// schon Zeiten hat (meist aus OpenStreetMap). Prüft die Regeln an Höfen, die nicht live sind (unabhängige Stichprobe),
// und zeigt die vorhandenen Zeiten zum Vergleich.
//
// Aufruf: node scripts/website-stichprobe.mjs [anzahl=40] [startwert=20261130] [felder, z. B. zeiten,zeitentext,zeitenosm]
import { readFileSync } from 'node:fs';
import { ZEITEN_VERSION, htmlZuText, metaAngaben } from './hofwebsite.mjs';
import { KATEGORIEN } from '../static/karte.js';

const UA = 'HofladenlisteBot/1.0 (+https://hofladenliste.de/mitmachen/; hofladenliste@gmail.com; Stichprobe zur Kontrolle übernommener Angaben)';
const anzahl = +(process.argv[2] || 40);
let s = +(process.argv[3] || 20261130);
const zufall = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;

const { eintraege } = await import('./build/daten.mjs');
const erg = JSON.parse(readFileSync('data/ergaenzungen.json', 'utf8'));
const kand = [];
for (const e of eintraege) {
  const z = erg[e.osm || e.id];
  if (!z?.quellen) continue;
  const f = {};
  if (z.oeffnungszeiten && z.zv === ZEITEN_VERSION && e.oeffnungszeiten && !e.ergaenzt?.felder.includes('oeffnungszeiten')) f.zeitenosm = [z.oeffnungszeiten, z.quellen.oeffnungszeiten, e.oeffnungszeiten];
  if (!e.ergaenzt) { if (Object.keys(f).length) kand.push({ id: e.osm || e.id, name: e.titel, ort: e.ortAnzeige, plz: e.plz || e.plzNah, f }); continue; }
  if (z.oeffnungszeiten && e.oeffnungszeiten === z.oeffnungszeiten && e.ergaenzt.felder.includes('oeffnungszeiten')) f.zeiten = [z.oeffnungszeiten, z.quellen.oeffnungszeiten];
  if (z.oeffnungszeiten_text && e.oeffnungszeiten_text === z.oeffnungszeiten_text) f.zeitentext = [z.oeffnungszeiten_text, z.quellen.oeffnungszeiten_text];
  if (e.webKat?.length) f.angebot = [e.webKat, z.quellen.angebot];
  if (z.zahlung && e.ergaenzt.felder.includes('zahlung')) f.zahlung = [z.zahlung.join(', '), z.quellen.zahlung];
  if (z.beschreibung && e.beschreibung === z.beschreibung) f.beschreibung = [z.beschreibung, z.quellen.beschreibung];
  if (Object.keys(f).length) kand.push({ id: e.osm || e.id, name: e.titel, ort: e.ortAnzeige, plz: e.plz || e.plzNah, f });
}
// optional nur Höfe mit einem bestimmten Feld (z. B. zeiten), um dieses gezielt zu prüfen
const nurFeld = process.argv[4] ? process.argv[4].split(',') : null;
const wahl = [], pool = kand.filter((k) => !nurFeld || nurFeld.some((f) => k.f[f]));
while (wahl.length < anzahl && pool.length) wahl.push(pool.splice(Math.floor(zufall() * pool.length), 1)[0]);

// breite Wortstämme je Kategorie (absichtlich großzügiger als die Regeln)
const STAMM = { eier: /eier|\bei\b/i, milch: /milch|joghurt|quark/i, kaese: /käse/i, fleisch: /fleisch|wurst|schinken|rind|schwein|lamm/i, gemuese: /gemüse|spargel|salat|tomate|gurke|kürbis|zwiebel|möhre|karotte/i,
  obst: /obst|äpfel|apfel|birne|beere|kirsche|zwetschge|pflaume/i, kartoffeln: /kartoffel/i, honig: /honig/i, brot: /brot|backwaren|brötchen/i, getraenke: /saft|säfte|wein|most|schorle/i,
  blumen: /blume|tulpe/i, weihnachtsbaeume: /weihnachtsb|christb|tannen/i, gefluegel: /geflügel|hähnchen|gans|gänse|ente|pute|huhn|hühner/i, wild: /wild/i, fisch: /fisch|forelle|karpfen|saibling/i,
  nudeln: /nudel|teigwaren|spätzle/i, marmelade: /marmelade|konfitüre|aufstrich|gelee/i };
const kurz = (z) => (z.length > 260 ? `${z.slice(0, 260)} …` : z);
const zeilenMit = (text, re, max = 6, umfeld = 0) => {
  const z = text.split('\n'); const aus = []; const drin = new Set();
  z.forEach((x, i) => { if (re.test(x)) for (let j = i - umfeld; j <= i + umfeld; j++) if (z[j]?.trim() && !drin.has(j)) { drin.add(j); aus.push(j); } });
  return aus.sort((a, b) => a - b).slice(0, max).map((i) => kurz(z[i].trim()));
};
const cache = new Map();
async function seite(url) {
  if (!cache.has(url)) cache.set(url, (async () => {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'text/html', 'Accept-Language': 'de' }, signal: AbortSignal.timeout(20000) });
      if (!r.ok) return { fehler: `HTTP ${r.status}` };
      const buf = new Uint8Array(await r.arrayBuffer());
      const kopf = new TextDecoder('latin1').decode(buf.slice(0, 2048));
      const cs = ((r.headers.get('content-type') || '').match(/charset=["']?([\w-]+)/i) || kopf.match(/<meta[^>]+charset=["']?\s*([\w-]+)/i) || [])[1] || 'utf-8';
      let html; try { html = new TextDecoder(cs).decode(buf); } catch { html = new TextDecoder().decode(buf); }
      return { html, text: htmlZuText(html), meta: metaAngaben(html) };
    } catch (e) { return { fehler: String(e.message).slice(0, 60) }; }
  })());
  return cache.get(url);
}

console.log(`Stichprobe: ${wahl.length} von ${kand.length} Höfen mit übernommenen Angaben (Startwert ${process.argv[3] || 20261130})`);
let nr = 0;
for (const w of wahl) {
  console.log(`\n=== #${++nr} ${w.name} | ${w.plz} ${w.ort} | ${w.id}`);
  for (const [feld, [wert, url, vorhanden]] of Object.entries(w.f)) {
    if (nurFeld && !nurFeld.includes(feld)) continue;
    const p = await seite(url);
    console.log(`--- ${feld}: ${Array.isArray(wert) ? wert.map((k) => KATEGORIEN[k]).join(', ') : wert}\n    Quelle: ${url}${vorhanden ? `\n    Vorhandene Zeiten (OSM o. a.): ${vorhanden}` : ''}`);
    if (p.fehler) { console.log(`    ABRUF: ${p.fehler}`); continue; }
    console.log(`    Titel: ${kurz(p.meta.titel || '')} | Anschrift: ${zeilenMit(p.text, /(?<!\d)\d{5}\s+[A-ZÄÖÜ]/, 2).join(' / ')}`);
    if (feld === 'beschreibung') console.log(`    Meta: ${kurz(p.meta.beschreibung || '(keine)')}\n    OG: ${kurz(p.meta.og || '(keine)')}`);
    if (feld === 'zeiten' || feld === 'zeitentext' || feld === 'zeitenosm') for (const z of zeilenMit(p.text, /montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonnabend|sonntag|feiertag|täglich|\buhr\b|geöffnet|öffnungszeit|geschlossen|ruhetag|vereinbarung|(?<![A-Za-zäöü])(Mo|Di|Mi|Do|Fr|Sa|So)\.?(?![A-Za-zäöü])/i, 40, 1)) console.log(`    | ${z}`);
    if (feld === 'angebot') for (const k of wert) { console.log(`    [${KATEGORIEN[k]}]`); for (const z of zeilenMit(p.text, STAMM[k], 4)) console.log(`    | ${z}`); }
    if (feld === 'zahlung') for (const z of zeilenMit(p.text, /zahl|karte|bargeld|\bbar\b|\bec\b|girocard/i, 8)) console.log(`    | ${z}`);
  }
}
process.exit(0);
