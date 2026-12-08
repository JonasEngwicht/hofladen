// Dünne Hofseiten: weniger als zwei der drei Angaben Straße, Kontakt, Öffnungszeiten → noindex und nicht in der Sitemap; Liste zum Befüllen
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, PUB, sitemapUrls, DOMAIN } from './hilfen.mjs';
import { duenneZeilen, csv, SPALTEN, fehltNoch } from '../scripts/duenne-liste.mjs';
import { automatLeer, automatOhneAnhalt, hofDuenn } from '../scripts/indexregeln.mjs';

const EINTRAEGE = JSON.parse(readFileSync(join(ROOT, 'src', 'generated', 'eintraege.json'), 'utf8'));
// Zeile aus eintraege.json (Feldliste in src/eintraege.js): e[7] Hofladen (1) oder Automat (0)
const strasse = (e) => !!e[17], kontakt = (e) => !!(e[9] || e[10] || e[20]), zeiten = (e) => !!(e[6] || e[13]);
const angaben = (e) => [strasse(e), kontakt(e), zeiten(e)].filter(Boolean).length;
const noindex = (slug) => /<meta name="robots" content="noindex/.test(readFileSync(join(PUB, 'hof', slug, 'index.html'), 'utf8'));

test('Regel hofDuenn: weniger als zwei von Straße, Kontakt und Öffnungszeiten', () => {
  const hof = { typ: 'hofladen', name: 'Hof Müller', kat: ['eier'] };
  assert.equal(hofDuenn(hof), true, 'keine Angabe');
  for (const [feld, wert] of [['strasse', 'Dorfstraße 1'], ['telefon', '03562 1'], ['website', 'https://x.de'], ['email', 'a@x.de'],
    ['oeffnungszeiten', 'Mo-Fr 09:00-18:00'], ['oeffnungszeiten_text', 'in der Spargelzeit täglich']]) {
    assert.equal(hofDuenn({ ...hof, [feld]: wert }), true, `nur ${feld} reicht nicht`);
  }
  assert.equal(hofDuenn({ ...hof, telefon: '03562 1', website: 'https://x.de', email: 'a@x.de' }), true, 'drei Kontaktwege sind eine Angabe');
  assert.equal(hofDuenn({ ...hof, oeffnungszeiten: 'Mo-Fr 09:00-18:00', oeffnungszeiten_text: 'und nach Absprache' }), true, 'zwei Zeitangaben sind eine Angabe');
  assert.equal(hofDuenn({ ...hof, strasse: 'Dorfstraße 1', telefon: '03562 1' }), false, 'Straße und Kontakt');
  assert.equal(hofDuenn({ ...hof, strasse: 'Dorfstraße 1', oeffnungszeiten_text: 'samstags' }), false, 'Straße und Zeiten');
  assert.equal(hofDuenn({ ...hof, email: 'a@x.de', oeffnungszeiten: 'Sa 09:00-12:00' }), false, 'Kontakt und Zeiten, ohne Straße');
  assert.equal(hofDuenn({ ...hof, name: '', strasse: 'Dorfstraße 1', website: 'https://x.de' }), false, 'der Name spielt keine Rolle');
  assert.equal(hofDuenn({ typ: 'automat', name: 'Eierautomat' }), false, 'Automaten regelt automatLeer');
});

test('Hofladen-Seiten: noindex und nicht in der Sitemap genau dann, wenn weniger als zwei der drei Angaben da sind', () => {
  const karte = new Set(sitemapUrls().map((u) => u.loc));
  const hoefe = EINTRAEGE.filter((e) => e[7]);
  const duenn = hoefe.filter((e) => angaben(e) < 2);
  assert.ok(duenn.length > 1500 && duenn.length < 4500, `${duenn.length} dünne Hofläden`);
  assert.ok(duenn.length < hoefe.length / 3, 'die meisten Hofläden bleiben indexiert');
  for (const e of hoefe) {
    const d = angaben(e) < 2;
    assert.equal(noindex(e[2]), d, `/hof/${e[2]}/ (${angaben(e)} Angaben) sollte ${d ? 'noindex' : 'indexiert'} sein`);
    assert.equal(karte.has(`${DOMAIN}/hof/${e[2]}/`), !d, `/hof/${e[2]}/ ${d ? 'steht in der' : 'fehlt in der'} Sitemap`);
  }
});

test('Jede Kombination aus zwei Angaben ist indexiert, jede einzelne Angabe allein nicht', () => {
  const hoefe = EINTRAEGE.filter((e) => e[7]);
  const muster = (e) => [strasse(e), kontakt(e), zeiten(e)].map((x) => (x ? 1 : 0)).join('');
  for (const m of ['110', '101', '011']) {
    const e = hoefe.find((x) => muster(x) === m);
    assert.ok(e, `kein Hofladen mit Muster ${m} (Straße, Kontakt, Zeiten)`);
    assert.ok(!noindex(e[2]), `/hof/${e[2]}/ (${m}) sollte indexiert sein`);
  }
  for (const m of ['100', '010', '001', '000']) {
    const e = hoefe.find((x) => muster(x) === m);
    assert.ok(e, `kein Hofladen mit Muster ${m}`);
    assert.ok(noindex(e[2]), `/hof/${e[2]}/ (${m}) sollte noindex sein`);
  }
});

test('Dünne Hofseiten bleiben erreichbar und stehen weiter in der Kreisliste', () => {
  const e = EINTRAEGE.find((x) => x[7] && angaben(x) === 1 && kontakt(x));
  const seite = readFileSync(join(PUB, 'hof', e[2], 'index.html'), 'utf8');
  assert.match(seite, /<h1/);
  const kreisPfad = seite.match(/<nav class="krumen"[\s\S]*?<\/nav>/)?.[0].match(/href="(\/[a-z-]+\/[a-z0-9-]+\/)"/)?.[1];
  assert.ok(kreisPfad, 'Kreis in den Brotkrumen');
  assert.ok(readFileSync(join(PUB, kreisPfad, 'index.html'), 'utf8').includes(`href="/hof/${e[2]}/"`), `${kreisPfad} verlinkt /hof/${e[2]}/ nicht`);
});

test('Regel automatOhneAnhalt: weder Straße noch Kontakt noch Öffnungszeiten', () => {
  const automat = { typ: 'automat', art: 'Eierautomat', name: 'Eierhäusle Müller', titel: 'Eierhäusle Müller', betreiber: 'Familie Müller', kat: ['eier', 'nudeln'] };
  assert.equal(automatOhneAnhalt(automat), true, 'Name, Betreiber und Angebot reichen nicht');
  for (const [feld, wert] of [['strasse', 'Dorfstraße 1'], ['telefon', '03562 1'], ['website', 'https://x.de'], ['email', 'a@x.de'],
    ['oeffnungszeiten', '24/7'], ['oeffnungszeiten_text', 'rund um die Uhr']]) {
    assert.equal(automatOhneAnhalt({ ...automat, [feld]: wert }), false, `${feld} reicht`);
  }
  assert.equal(automatOhneAnhalt({ ...automat, typ: 'hofladen' }), false, 'Hofläden regelt hofDuenn');
});

test('Automaten ohne Straße, Kontakt und Zeiten sind noindex; mit eigenem Namen und einer der drei Angaben bleiben sie indexiert', () => {
  const karte = new Set(sitemapUrls().map((u) => u.loc));
  const automaten = EINTRAEGE.filter((e) => !e[7]);
  const ohne = automaten.filter((e) => angaben(e) === 0);
  assert.ok(ohne.length > 1200, `zu wenige Automaten ohne Straße, Kontakt und Zeiten: ${ohne.length}`);
  for (const e of ohne) {
    assert.ok(noindex(e[2]), `/hof/${e[2]}/ (Automat ohne Straße, Kontakt und Zeiten) sollte noindex sein`);
    assert.ok(!karte.has(`${DOMAIN}/hof/${e[2]}/`), `/hof/${e[2]}/ steht in der Sitemap`);
  }
  const mit = automaten.filter((e) => angaben(e) > 0 && e[16] && e[3] === e[16]);
  assert.ok(mit.length > 300, `zu wenige Automaten mit eigenem Namen und einer Angabe: ${mit.length}`);
  for (const e of mit) {
    assert.ok(!noindex(e[2]), `/hof/${e[2]}/ (Automat mit Namen und Angabe) sollte indexiert sein`);
    assert.ok(karte.has(`${DOMAIN}/hof/${e[2]}/`), `/hof/${e[2]}/ (Automat mit Namen und Angabe) fehlt in der Sitemap`);
  }
});

test('Regel automatLeer: nur Gattungsname ohne jede Angabe', () => {
  const leer = { typ: 'automat', art: 'Eierautomat', name: 'Eierautomat', titel: 'Eierautomat in Forst', kat: ['eier'] };
  assert.equal(automatLeer(leer, ['eier']), true);
  assert.equal(automatLeer({ ...leer, typ: 'hofladen' }, ['eier']), false, 'Hofläden regelt e.duenn');
  assert.equal(automatLeer({ ...leer, name: 'Eierhäusle Müller', titel: 'Eierhäusle Müller' }, ['eier']), false, 'eigener Name');
  for (const [feld, wert] of [['oeffnungszeiten', '24/7'], ['oeffnungszeiten_text', 'rund um die Uhr'], ['telefon', '03562 1'], ['website', 'https://x.de'],
    ['email', 'a@x.de'], ['betreiber', 'Familie Müller'], ['beschreibung', 'Am Hoftor links']]) {
    assert.equal(automatLeer({ ...leer, [feld]: wert }, ['eier']), false, feld);
  }
  assert.equal(automatLeer({ ...leer, kat: ['eier', 'nudeln'] }, ['eier']), false, 'Angebot über die Art hinaus');
  assert.equal(automatLeer({ ...leer, art: 'Regiomat', name: '', titel: 'Regiomat in Forst', kat: [] }), true);
  assert.equal(automatLeer({ ...leer, art: 'Regiomat', name: '', titel: 'Regiomat in Forst', kat: ['milch'] }), false);
});

test('Automaten ohne Angaben: noindex und nicht in der Sitemap, aber weiter in den Listen', () => {
  const karte = new Set(sitemapUrls().map((u) => u.loc));
  const automaten = EINTRAEGE.filter((e) => !e[7]);
  const leer = automaten.filter((e) => noindex(e[2]));
  assert.ok(leer.length > 1800 && leer.length < 3200, `${leer.length} Automaten ohne Angaben`);
  assert.ok(automaten.length - leer.length > automaten.length / 3, 'mindestens ein Drittel der Automaten bleibt indexiert');
  for (const e of leer) {
    assert.ok(!karte.has(`${DOMAIN}/hof/${e[2]}/`), `/hof/${e[2]}/ steht in der Sitemap`);
    // noindex nur aus einem der beiden Gründe: ohne Straße, Kontakt und Zeiten – oder Gattungsname ohne Zeiten, Kontakt und Betreiber
    const gattung = e[3] !== e[16] && !e[6] && !e[13] && !e[9] && !e[10] && !e[20] && !e[22];
    assert.ok(angaben(e) === 0 || gattung, `/hof/${e[2]}/ hat Angaben und sollte indexiert sein`);
  }
  // Stichprobe: Die Seite gibt es weiter, und eine Liste verlinkt sie
  const e = leer[0];
  const seite = readFileSync(join(PUB, 'hof', e[2], 'index.html'), 'utf8');
  assert.match(seite, /<h1/);
  const kreisPfad = seite.match(/<nav class="krumen"[\s\S]*?<\/nav>/)?.[0].match(/href="(\/[a-z-]+\/[a-z0-9-]+\/)"/)?.[1];
  assert.ok(kreisPfad, 'Kreis in den Brotkrumen');
  assert.ok(readFileSync(join(PUB, kreisPfad, 'index.html'), 'utf8').includes(`href="/hof/${e[2]}/"`), `${kreisPfad} verlinkt /hof/${e[2]}/ nicht`);
});

test('Liste der dünnen Hofseiten: nur nicht indexierte, sortiert, vorhandene Angaben und „Fehlt noch“, Semikolon-CSV', () => {
  const liste = [
    { sid: 'n2', name: 'Hof B', art: 'Hofladen', plz: '03149', ort: 'Forst', kreis: 'Spree-Neiße', bundesland: 'Brandenburg', angebot: '', seite: 'https://x/hof/b/', quelle: 'q', indexiert: 'nein', telefon: '03562 1' },
    { sid: 'n1', name: 'Hof A; "Alt"', art: 'Regiomat', plz: '80331', ort: 'München', kreis: 'München', bundesland: 'Bayern', angebot: 'Eier', seite: 'https://x/hof/a/', quelle: 'q', indexiert: 'nein' },
    { sid: 'n3', name: 'Hof C', art: 'Hofladen', plz: '03149', ort: 'Forst', kreis: 'Spree-Neiße', bundesland: 'Brandenburg', angebot: '', seite: 'https://x/hof/c/', quelle: 'q', indexiert: 'ja' },
  ];
  const z = duenneZeilen(liste);
  assert.deepEqual(z.map((r) => r[0]), ['n1', 'n2'], 'nur nicht indexierte, Bayern vor Brandenburg');
  assert.deepEqual(duenneZeilen([...liste, { ...liste[0], sid: 'n9', typ: 'automat' }]).map((r) => r[0]), ['n1', 'n2'], 'Automaten ohne Angaben stehen nicht in der Liste');
  assert.equal(z[0].length, SPALTEN.length);
  const sp = (n) => SPALTEN.indexOf(n);
  assert.equal(z[1][sp('Telefon')], '03562 1', 'vorhandene Angaben stehen in der Liste');
  assert.equal(z[1][sp('Fehlt noch')], 'Straße oder Öffnungszeiten');
  assert.equal(z[0][sp('Fehlt noch')], 'zwei von: Straße, Kontakt, Öffnungszeiten');
  assert.ok(z.every((r) => r[sp('Geschlossen')] === '' && r[sp('Notiz')] === ''), 'Spalten zum Ausfüllen sind leer');
  const text = csv(z);
  assert.ok(text.startsWith('﻿ID;Name;Art;'));
  assert.match(text, /;"Hof A; ""Alt""";/, 'Semikolon und Anführungszeichen werden maskiert');
});

test('fehltNoch: nennt, was zur zweiten Angabe fehlt', () => {
  assert.equal(fehltNoch({}), 'zwei von: Straße, Kontakt, Öffnungszeiten');
  assert.equal(fehltNoch({ strasse: 'Dorfstraße 1' }), 'Kontakt oder Öffnungszeiten');
  assert.equal(fehltNoch({ website: 'https://x.de' }), 'Straße oder Öffnungszeiten');
  assert.equal(fehltNoch({ oeffnungszeiten: 'Sa 9–12' }), 'Straße oder Kontakt');
  assert.equal(fehltNoch({ strasse: 'Dorfstraße 1', email: 'a@x.de' }), '');
});
