// Bausteine der Hofseiten aus eigenen Daten: Wochenmarkt, gleiches Angebot in der Nähe, Saison im Monat
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { parse } from '../static/oh.js';
import { hauptprodukt, markttage, saisonAmHof, saisonStatus, waehleMarkt, waehleNachbarn } from '../scripts/hofbausteine.mjs';
import { KERN_FELDER } from '../scripts/seitenhash.mjs';
import { seiten } from './hilfen.mjs';

test('Markttage: nur Tage mit Markt, gleiche Zeiten zusammengefasst, nichts bei „rund um die Uhr“ oder Unlesbarem', () => {
  assert.equal(markttage(parse('We,Sa 07:00-13:00')), 'Mi und Sa 07:00–13:00');
  assert.equal(markttage(parse('Th 08:00-14:00; PH off')), 'Do 08:00–14:00');
  assert.equal(markttage(parse('Mo-Fr 08:00-18:30; Sa 08:00-16:00')), 'Mo–Fr 08:00–18:30; Sa 08:00–16:00');
  assert.equal(markttage(parse('Tu,Th 07:00-12:30; Sa 07:00-13:00')), 'Di und Do 07:00–12:30; Sa 07:00–13:00');
  assert.equal(markttage(parse('24/7')), '');
  assert.equal(markttage(parse('Apr-Oct: Sa 07:30-13:00')), '');
  assert.equal(markttage(null), '');
});

test('Wochenmarkt: der nächste; einer mit Markttagen geht vor, wenn er höchstens 5 km weiter liegt; nichts über 15 km', () => {
  const ohne = { tage: '' }, mit = { tage: 'Sa 08:00–12:00' };
  assert.equal(waehleMarkt([[2, ohne], [6, mit]])[1], mit);
  assert.equal(waehleMarkt([[2, ohne], [9, mit]])[1], ohne);
  assert.equal(waehleMarkt([[1, mit], [1.5, ohne]])[1], mit);
  assert.equal(waehleMarkt([[16, mit]]), null);
  assert.equal(waehleMarkt([]), null);
});

test('Hauptprodukt: Art vor Name vor seltenstem Produkt; Nebensortiment nur ohne Alternative', () => {
  const o = { artKat: { Eierautomat: ['eier'] }, regeln: [['eier', /\beier/i], ['wild', /wild/i], ['kartoffeln', /kartoffel/i]], haeufigkeit: new Map([['eier', 900], ['kartoffeln', 400], ['wild', 50], ['tierfutter', 5]]) };
  assert.equal(hauptprodukt({ art: 'Eierautomat', name: 'Kartoffelkiste', kat: ['eier', 'kartoffeln'] }, o), 'eier');
  assert.equal(hauptprodukt({ art: 'Hofladen', name: 'Kartoffelhof Meier', kat: ['eier', 'kartoffeln', 'wild'] }, o), 'kartoffeln');
  assert.equal(hauptprodukt({ art: 'Hofladen', name: 'Hof Meier', kat: ['eier', 'wild', 'tierfutter'] }, o), 'wild');
  assert.equal(hauptprodukt({ art: 'Hofladen', name: 'Hof Meier', kat: ['tierfutter'] }, o), 'tierfutter');
  assert.equal(hauptprodukt({ art: 'Hofladen', name: 'Hof Meier', kat: [] }, o), null);
});

test('Gleiches Angebot: keine Wiederholung der Nachbarkarten, Noindex-Seiten nur ohne indexierbare Alternative', () => {
  const a = { n: 'a' }, b = { n: 'b', duenn: true }, c = { n: 'c' }, d = { n: 'd', leer: true }, e = { n: 'e' }, f = { n: 'f' };
  assert.deepEqual(waehleNachbarn([[1, a], [2, b], [3, c], [4, d], [5, e], [6, f]], { meiden: new Set([a]) }).map(([, x]) => x.n), ['c', 'e', 'f']);
  assert.deepEqual(waehleNachbarn([[2, b], [4, d]]).map(([, x]) => x.n), ['b', 'd']);
  assert.deepEqual(waehleNachbarn([[1, a]], { meiden: new Set([a]) }), []);
});

test('Saison am Hof: nur Gruppen aus dem Sortiment, Gruppen mit selbst genannten Sorten bleiben draußen', () => {
  const sorten = [{ name: 'Spargel', gruppe: 'gemuese', frisch: [4, 5, 6], lager: [] }, { name: 'Grünkohl', gruppe: 'gemuese', frisch: [11, 12, 1], lager: [] },
    { name: 'Äpfel', gruppe: 'obst', frisch: [8, 9, 10, 11], lager: [12, 1, 2] }, { name: 'Kartoffeln', gruppe: 'kartoffeln', frisch: [6, 7, 8, 9, 10], lager: [11, 12, 1] }];
  assert.equal(saisonStatus([4, 5], [6], 5), 'frisch'); assert.equal(saisonStatus([4, 5], [6], 6), 'lager'); assert.equal(saisonStatus([4, 5], [6], 7), null);
  const s = saisonAmHof(['gemuese', 'obst', 'eier'], sorten, 12);
  assert.deepEqual([s.frisch.map((x) => x.name), s.lager.map((x) => x.name), s.gruppen], [['Grünkohl'], ['Äpfel'], ['gemuese', 'obst']]);
  assert.equal(saisonAmHof(['eier', 'milch'], sorten, 12), null, 'ohne passendes Sortiment kein Baustein');
  assert.equal(saisonAmHof(['gemuese'], sorten, 7), null, 'nichts in Saison → kein Baustein');
  // Spargelhof: Gemüse nicht als Vermutung auflisten, Obst (ohne genannte Sorte) schon
  assert.deepEqual(saisonAmHof(['gemuese', 'obst'], sorten, 12, { eigene: new Set([sorten[0]]) }).gruppen, ['obst']);
  assert.equal(saisonAmHof(['gemuese'], sorten, 12, { eigene: new Set([sorten[0]]) }), null);
});

test('Seitenhash: die Bausteine hängen von Nachbarn und Monat ab und stehen nicht im Kern', () => {
  for (const f of ['markt', 'gleiche', 'saison', 'naehe']) assert.ok(!KERN_FELDER.includes(f));
  const quelltext = readFileSync(new URL('../scripts/build/hoefe.mjs', import.meta.url), 'utf8');
  const kern = quelltext.match(/hashKern: hofKern\(e, \{([^}]*)\}\)/)[1];
  assert.doesNotMatch(kern, /markt|gleiche|saison/i);
});

test('gebaute Hofseiten: Bausteine ohne Platzhalter, Links führen auf vorhandene Seiten und Anker', { skip: !existsSync(new URL('../public/index.html', import.meta.url)) }, () => {
  const alle = new Map(seiten());
  const noindex = (html) => /<meta name="robots" content="noindex/.test(html);
  const zahl = { markt: 0, angebot: 0, saison: 0 }, fehler = [];
  for (const [p, html] of alle) {
    if (!p.startsWith('/hof/')) continue;
    const blick = html.match(/<dl class="merkmale">([\s\S]*?)<\/dl>/)?.[1] || '';
    const markt = blick.match(/<dt>Wochenmarkt in der Nähe<\/dt><dd><a href="([^"#]+)#([^"]+)">([^<]+)<\/a>[^<]*?(etwa [\d,]+ (?:m|km) entfernt|am selben Standort)/);
    if (blick.includes('Wochenmarkt in der Nähe')) {
      zahl.markt++;
      if (!markt) fehler.push(`${p}: Markt ohne Name, Link oder Entfernung`);
      else if (!alle.get(markt[1])?.includes(`id="${markt[2]}"`)) fehler.push(`${p}: Marktlink ${markt[1]}#${markt[2]} fehlt`);
    }
    if (/Markttage: \./.test(blick) || /keine Angabe|nicht hinterlegt/i.test(blick)) fehler.push(`${p}: Platzhalter in „Auf einen Blick“`);
    const saison = blick.match(/<div class="ganz" data-saison-monat="(\d+)"><dt>Saison im [A-ZÄa-zä]+<\/dt><dd>(.*?)<\/dd>/);
    if (saison) { zahl.saison++;
      if (!/(Frisch geerntet|Aus dem Lager): \S/.test(saison[2])) fehler.push(`${p}: Saison ohne Sorten`);
      if (!/chips gross[\s\S]*?(Obst|Gemüse|Kartoffeln)<\/li>/.test(html)) fehler.push(`${p}: Saison ohne passendes Sortiment`); }
    const gleich = html.match(/<section class="block gleiches-angebot">([\s\S]*?)<\/section>/)?.[1];
    if (gleich != null) { zahl.angebot++;
      const links = [...gleich.matchAll(/<li><a href="(\/hof\/[^"]+)"/g)].map((m) => m[1]);
      if (!links.length || links.length > 3) fehler.push(`${p}: ${links.length} Höfe mit gleichem Angebot`);
      const naehe = new Set([...(html.split('Weitere Hofläden in der Nähe</h2>')[1] || '').split('</section>')[0].matchAll(/href="(\/hof\/[^"]+)"/g)].map((m) => m[1]));
      for (const l of links) { if (l === p || !alle.has(l)) fehler.push(`${p}: Link ${l}`); if (naehe.has(l)) fehler.push(`${p}: ${l} steht schon unter „in der Nähe“`); }
      if (links.some((l) => alle.has(l) && noindex(alle.get(l))) && !links.every((l) => alle.has(l) && noindex(alle.get(l)))) fehler.push(`${p}: mischt noindex und indexierbare Empfehlungen`);
      const mehr = gleich.match(/<p class="leise"><a href="([^"]+)"/)?.[1];
      if (mehr && !alle.has(mehr)) fehler.push(`${p}: Angebotsseite ${mehr} fehlt`);
    }
  }
  assert.deepEqual(fehler.slice(0, 10), []);
  assert.ok(zahl.markt > 8000 && zahl.angebot > 5000, JSON.stringify(zahl));
});
