// Namen für Automaten mit Gattungsnamen (scripts/automatennamen.mjs) und ihre Folgen im Build:
// Adressen ändern sich nur mit 301 von der alten, die Regel für leere Automaten zählt wie vorher.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { anfrage, ROOT, PUB } from './hilfen.mjs';
import { automatName, betreiberFuerName, beiHofladen, strasseOhneNummer } from '../scripts/automatennamen.mjs';
import { automatLeer } from '../scripts/indexregeln.mjs';
import { stabileIdAus } from '../scripts/pflege.mjs';

const a = (x) => ({ typ: 'automat', art: 'Regiomat', ortAnzeige: 'Kleindorf', ...x });

test('Reihenfolge: Betreiber vor Hofladen vor Straße, sonst bleibt der Name', () => {
  assert.deepEqual(automatName(a({ betreiber: 'Hof Müller', strasse: 'Dorfstraße 3' }), 'Hofladen Schmidt'), { titel: 'Regiomat Hof Müller', namenstyp: 'betreiber' });
  assert.equal(automatName(a({ art: 'Eierautomat', strasse: 'Dorfstraße 3' }), 'Hofladen Müller').titel, 'Eierautomat am Hofladen Müller');
  assert.equal(automatName(a({ strasse: 'Dorfstraße 3' })).titel, 'Regiomat Dorfstraße, Kleindorf');
  assert.equal(automatName(a({})), null);
  assert.equal(automatName(a({ betreiber: 'Regiomat' })), null, 'Gattungswort als Betreiber ist kein Name');
});

test('Betreiber: Familien, Namen von Automaten, vorhandenes Gattungswort', () => {
  assert.equal(automatName(a({ art: 'Milchtankstelle', betreiber: 'Fam. Maas' })).titel, 'Milchtankstelle der Familie Maas');
  assert.equal(automatName(a({ betreiber: 'Familien Kärcher/Reichle' })).titel, 'Regiomat der Familien Kärcher/Reichle');
  assert.equal(automatName(a({ betreiber: 'LandOmat' })).titel, 'LandOmat', 'der Betreiber ist schon der Name des Automaten');
  assert.equal(automatName(a({ betreiber: 'Regiomat Rabus' })).titel, 'Regiomat Rabus');
  assert.equal(automatName(a({ art: 'Milchtankstelle', name: 'Das Milchhäusle', betreiber: 'Walter Sans' })).titel, 'Milchhäusle Walter Sans');
  assert.equal(automatName(a({ art: 'Eierautomat', name: 'Eier', betreiber: 'Hof Vollmer' })).titel, 'Eierautomat Hof Vollmer');
});

test('Betreiber-Angaben ohne Hofbezug oder mit Anschrift ergeben keinen Namen', () => {
  for (const b of ['Geile Warenautomaten GmbH', 'KA Automaten', 'Regio-Box', 'REGIOMAT', 'https://www.regiomat.de/home/', 'regiomat.de', 'Kioske GmbH', 'Kaufland',
    'Deutsche Post', 'Privat', 'Lokaler Imker', 'Consus?', 'Elb Vending', 'Hotbox Headshop', 'Zahnklinik der Universität Witten/Herdecke',
    'Casa GmbH Hofstraße 18 97070 Würzburg', 'Johannes Schmid landwirtschaftliche Erzeugnisse Graf-Ulrich-Philipp-Platz 2 94554 Moos', 'Dr. med. Axel Munte', 'Naturland', '24/7'])
    assert.equal(betreiberFuerName(b), null, b);
  assert.equal(betreiberFuerName('Christiansen-Hof, Klockries 58'), 'Christiansen-Hof');
  assert.equal(betreiberFuerName('Jörg Link, Riedholz 11, 88167 Maierhöfen'), 'Jörg Link');
  assert.equal(betreiberFuerName('Fa. Bellgarth, Lange Str. 24, 38723 Seesen'), 'Bellgarth');
  assert.equal(betreiberFuerName('Kaindl ( Demeter )'), 'Kaindl');
  assert.equal(betreiberFuerName('DIE WILDEN HENNEN'), 'Die Wilden Hennen');
  assert.equal(betreiberFuerName('van der Ham, Bollewick'), 'van der Ham, Bollewick');
  assert.equal(betreiberFuerName('Zum VerZehren & mehr, Inh. M. Heuer'), 'Zum VerZehren & mehr');
});

test('Hofladen am selben Hof: am / an der / bei nach dem ersten Wort', () => {
  assert.equal(beiHofladen('Hofladen Müller'), 'am Hofladen Müller');
  assert.equal(beiHofladen('Bio-Hof Meyer'), 'am Bio-Hof Meyer');
  assert.equal(beiHofladen('Der Lindenhof'), 'am Lindenhof');
  assert.equal(beiHofladen('Gärtnerei Schmidt'), 'an der Gärtnerei Schmidt');
  assert.equal(beiHofladen('Schönegger Käse-Alm'), 'bei Schönegger Käse-Alm');
  assert.equal(beiHofladen('Müllers Hofladen'), 'bei Müllers Hofladen');
  assert.equal(beiHofladen('Die Hofbauern'), null);
  assert.equal(beiHofladen('Spargel- und Gemüsehof Becker'), 'am Spargel- und Gemüsehof Becker');
  assert.equal(beiHofladen('Eier und Kartoffeln - frisch täglich'), null, 'Werbezeile');
});

test('Straße ohne Hausnummer, Sammelangaben nicht', () => {
  assert.equal(strasseOhneNummer('Hauptstraße 28b'), 'Hauptstraße');
  assert.equal(strasseOhneNummer('Hauptstr. 24-26'), 'Hauptstr.');
  assert.equal(strasseOhneNummer('Pilmersreuth a. d. Str. 7, Pilmersreuth a. d. Str. 19'), null);
  assert.equal(strasseOhneNummer(''), null);
});

test('automatLeer: ein Automat, der nur wegen Straße oder Hofladen neu heißt, bleibt „ohne Angaben“', () => {
  const e = { typ: 'automat', art: 'Regiomat', name: '', strasse: 'Dorfstraße 3', ortAnzeige: 'Kleindorf', kat: [] };
  assert.equal(automatLeer({ ...e, titel: 'Regiomat in Kleindorf' }), true);
  assert.equal(automatLeer({ ...e, titel: automatName(e).titel }), true);
  assert.equal(automatLeer({ ...e, titel: automatName(e, 'Hofladen Müller').titel }), true);
});

// ---------- Build ----------
const eintraege = JSON.parse(readFileSync(join(ROOT, 'src', 'generated', 'eintraege.json'), 'utf8'));
const routen = JSON.parse(readFileSync(join(ROOT, 'src', 'generated', 'routen.json'), 'utf8'));
const stand = JSON.parse(readFileSync(join(ROOT, 'data', 'seiten-stand.json'), 'utf8'));
const slugNachSid = new Map(eintraege.map((e) => [e[15], e[2]]));
// alle archivierten Adressen von Einträgen, die es noch gibt und die heute anders heißen
const alte = Object.entries(stand.hoefe).map(([slug, id]) => [slug, slugNachSid.get(stabileIdAus(id))]).filter(([slug, neu]) => neu && neu !== slug);

test('Jede frühere Adresse eines vorhandenen Eintrags leitet auf seine heutige weiter – keine zeigt einen anderen Eintrag', () => {
  const fehler = [];
  for (const [slug, neu] of alte) {
    if (!stand.seiten[`/hof/${slug}/`]) continue; // nie veröffentlicht
    if (existsSync(join(PUB, 'hof', slug, 'index.html'))) fehler.push(`${slug}: Adresse neu vergeben, gehört laut Archiv zu ${neu}`);
    else if (routen.umleitungen[`/hof/${slug}/`] !== `/hof/${neu}/`) fehler.push(`${slug}: ${routen.umleitungen[`/hof/${slug}/`] || 'keine Weiterleitung'} statt ${neu}`);
  }
  assert.deepEqual(fehler.slice(0, 10), []);
});

test('Worker: alte Automaten-Adressen antworten mit 301 auf die neue Seite, die neue mit 200', async () => {
  const automaten = new Set(eintraege.filter((e) => !e[7]).map((e) => e[2]));
  const proben = alte.filter(([slug, neu]) => automaten.has(neu) && stand.seiten[`/hof/${slug}/`]);
  if (!proben.length) return; // Archiv kennt (noch) keine umbenannten Automaten
  const schritt = Math.max(1, Math.floor(proben.length / 30));
  let n = 0;
  for (let i = 0; i < proben.length && n < 30; i += schritt, n++) {
    const [slug, neu] = proben[i];
    const r = await anfrage(`/hof/${slug}/`);
    assert.equal(r.status, 301, slug);
    assert.equal(r.headers.get('location'), `/hof/${neu}/`, slug);
    assert.equal((await anfrage(`/hof/${neu}/`)).status, 200, neu);
  }
  assert.ok(n >= Math.min(20, proben.length), `${n} Stichproben`);
});
