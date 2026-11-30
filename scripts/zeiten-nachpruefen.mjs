#!/usr/bin/env node
// Wendet die Endprüfung der Öffnungszeiten (zeitenPruefen in hofwebsite.mjs) ohne neuen Abruf auf die gespeicherten Funde an:
// Grundlage ist der gekürzte Rohtext rund um die Zeiten (data/website-zeiten-roh.json, vom Website-Lauf geschrieben).
// Zeiten, die die Prüfung jetzt nicht mehr bestehen oder zu denen kein Rohtext vorliegt, werden aus data/ergaenzungen.json
// entfernt (alle anderen Felder bleiben). Nur für Regeln, die verwerfen; neue Funde braucht einen Lauf mit --nur-zeiten.
//
// Aufruf: node scripts/zeiten-nachpruefen.mjs [--trocken]
import { readFileSync, writeFileSync } from 'node:fs';
import { PORTAL_HOST, ZEITEN_VERSION, nameInDomain, zeitenPruefen } from './hofwebsite.mjs';

const ERG = 'data/ergaenzungen.json', ROH = 'data/website-zeiten-roh.json';
const trocken = process.argv.includes('--trocken');
const erg = JSON.parse(readFileSync(ERG, 'utf8'));
const roh = JSON.parse(readFileSync(ROH, 'utf8'));
// Einträge für die Prüfung der Quelle (eigene Website des Hofs, keine Portal- oder Tourismusseite)
const { eintraege } = await import('./build/daten.mjs');
const eintrag = new Map(eintraege.map((e) => [e.osm || e.id, e]));
const eigeneSeite = (e, url) => !!e && (nameInDomain(e, url) || new URL(url).pathname.split('/').filter(Boolean).length < 2) && !PORTAL_HOST.test(new URL(url).host);
const stat = { geprueft: 0, bleibt: 0, entfernt: 0, ohneRohtext: 0, gruende: {} };
for (const [key, z] of Object.entries(erg)) {
  if (!z.oeffnungszeiten || z.zv !== ZEITEN_VERSION) continue;
  stat.geprueft++;
  const r = roh[key];
  const quelle = z.quellen?.oeffnungszeiten || z.quelle;
  const gruende = r ? zeitenPruefen(z.oeffnungszeiten, r.seiten) : ['ohne Rohtext'];
  if (!eigeneSeite(eintrag.get(key), quelle)) gruende.push('portal');
  if (!r) stat.ohneRohtext++;
  if (!gruende.length) { stat.bleibt++; continue; }
  stat.entfernt++;
  for (const g of gruende) stat.gruende[g] = (stat.gruende[g] || 0) + 1;
  console.log(`entfernt ${key} (${gruende.join(', ')}): ${z.oeffnungszeiten}`);
  if (trocken) continue;
  delete z.oeffnungszeiten; delete z.methode;
  if (z.quellen) delete z.quellen.oeffnungszeiten;
  if (!z.oeffnungszeiten_text) delete z.zeitenStand;
  if (r) r.verworfen = gruende;
}
console.log(JSON.stringify(stat));
if (!trocken) {
  writeFileSync(ERG, JSON.stringify(erg, null, 1) + '\n');
  writeFileSync(ROH, `{\n${Object.entries(roh).map(([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(',\n')}\n}\n`);
}
