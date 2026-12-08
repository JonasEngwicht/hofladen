// Regeln der lokalen Hofsuche (scripts/hofsuche.mjs): Was das Sprachmodell vorschlägt, muss am Seitentext nachweisbar sein.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  eigeneWebsite, hostGesperrt, inRecherche, kiStrassePruefen, kiZeitenPruefen, kennworte, spannenAusText,
  strasseAusText, suchanfrage, websiteKandidaten,
} from '../scripts/hofsuche.mjs';

const seite = (text, url = 'https://hof-volks.de/', titel = '') => ({ url, text, titel });

test('Suchanfrage: Name und Ort, Zähler weg, Gattungsnamen ohne Suche', () => {
  assert.equal(suchanfrage({ name: 'Hofladen Volks', ortNah: 'Hilden' }), 'Hofladen Volks Hilden');
  assert.equal(suchanfrage({ name: 'Lehrbienenstand – Nr. 4', ort: 'Ehingen', art: 'Imkerei' }), 'Lehrbienenstand Ehingen Imkerei');
  assert.equal(suchanfrage({ name: 'Familie Volks', ort: 'Hilden', art: 'Hofladen' }), 'Familie Volks Hilden Hofladen');
  assert.equal(suchanfrage({ name: 'Hofladen', ort: 'Hilden' }), null);
  assert.equal(suchanfrage({ name: 'Hofladen Hilden', ort: 'Hilden' }), null, 'Ortsname ist kein kennzeichnendes Wort');
  assert.deepEqual(kennworte({ name: 'Biohof Sonnenschein', ort: 'Forst' }), ['sonnenschein']);
});

test('Treffer: Branchenbücher, Wettbewerber und Portale fallen weg, je Domain einmal, Name in der Domain zuerst', () => {
  for (const u of ['https://www.hofladenfinder.org/x', 'https://www.gelbeseiten.de/x', 'https://www.facebook.com/hof', 'https://de.wikipedia.org/wiki/X',
    'https://www.tourismus-lausitz.de/hof', 'https://www.heimischehoflaeden.de/hof', 'https://www.dasoertliche.de/x', 'kein url']) assert.ok(hostGesperrt(u), u);
  assert.ok(!hostGesperrt('https://www.hof-volks.de/kontakt'));
  const e = { name: 'Hofladen Volks', ort: 'Hilden' };
  const k = websiteKandidaten([
    { url: 'https://www.gelbeseiten.de/volks' }, { url: 'https://landmaschinen-schmidt.de/' }, { url: 'https://www.hof-volks.de/kontakt' },
    { url: 'https://hof-volks.de/impressum' }, { url: 'https://a.de/' }, { url: 'https://b.de/' },
  ], e);
  assert.deepEqual(k.map((x) => x.start), ['https://www.hof-volks.de/', 'https://landmaschinen-schmidt.de/', 'https://a.de/']);
});

test('Eigene Website: Name in Domain oder Titel; Text auf der Seite nur mit Bestätigung des Modells', () => {
  const e = { name: 'Hofladen Volks', ort: 'Hilden' };
  assert.ok(eigeneWebsite(e, [seite('…')]));
  assert.ok(eigeneWebsite(e, [seite('…', 'https://meinhof.de/', 'Hof Volks – frische Eier')]));
  const nurText = [seite('Willkommen bei Familie Volks', 'https://meinhof.de/', 'Startseite')];
  assert.ok(!eigeneWebsite(e, nurText));
  assert.ok(eigeneWebsite(e, nurText, true));
  assert.ok(!eigeneWebsite(e, [seite('Willkommen', 'https://meinhof.de/', 'Startseite')], true));
});

test('Straße: nur direkt vor der Postleitzahl des Eintrags', () => {
  assert.equal(strasseAusText('Familie Volks\nDorfstraße 3, 40721 Hilden\nTel. 02103 1234', ['40721']).wert, 'Dorfstraße 3');
  assert.equal(strasseAusText('Inhaber: Max Muster · Am Anger 5 · 03149 Forst (Lausitz)', ['03149']).wert, 'Am Anger 5');
  assert.equal(strasseAusText('Straße der Jugend 4\n03149 Forst', ['03149']).wert, 'Straße der Jugend 4');
  assert.equal(strasseAusText('Hof Müller Hauptstr. 12a 03149 Forst', ['03149']).wert, 'Hauptstr. 12a');
  assert.equal(strasseAusText('Steuerbüro, Dorfweg 2, 10115 Berlin', ['03149']), null, 'andere PLZ');
  assert.equal(strasseAusText('Hof Schulze Groß Kölzig 12, 03159 Döbern', ['03159']), null, 'ohne Straßenwort zu unsicher');
  assert.equal(strasseAusText('Telefon 0355 12345 03149 Forst', ['03149']), null);
  assert.equal(strasseAusText('Postfach 12 03149 Forst', ['03149']), null);
});

test('Straße vom Modell: wörtlich auf der Seite, im Beleg, mit Postleitzahl', () => {
  const s = [seite('Unser Hof\nFamilie Volks, Im Grund 7\n40721 Hilden\nTel 1234')];
  assert.equal(kiStrassePruefen({ wert: 'Im Grund 7', beleg: 'Familie Volks, Im Grund 7 40721 Hilden' }, s, ['40721']).wert, 'Im Grund 7');
  assert.deepEqual(kiStrassePruefen({ wert: 'Im Grund 7', beleg: 'Im Grund 7, 40721 Hilden' }, s, ['40721']).gruende, ['beleg fehlt'], 'Komma steht so nicht auf der Seite');
  assert.ok(kiStrassePruefen({ wert: 'Im Grund 9', beleg: 'Im Grund 7 40721 Hilden' }, s, ['40721']).gruende.includes('nicht im beleg'));
  assert.ok(kiStrassePruefen({ wert: 'Im Grund 7', beleg: 'Im Grund 7 40721 Hilden' }, s, ['03149']).gruende.includes('plz fehlt'));
});

test('Uhrzeit-Spannen aus Text', () => {
  assert.deepEqual([...spannenAusText('Fr 14-18 Uhr, Sa 9.30 bis 12:00')], ['14:00-18:00', '09:30-12:00']);
  assert.deepEqual([...spannenAusText('Freitags von 14 bis 18 Uhr')], ['14:00-18:00']);
  assert.deepEqual([...spannenAusText('Tel. 0355-1234')], [], 'Telefonnummer ist keine Uhrzeit');
});

const ZEITEN = 'Unser Hofladen hat geöffnet: Freitags von 14 bis 18 Uhr und samstags von 9 bis 12 Uhr. Wir freuen uns auf Ihren Besuch!';
const OK = { osm: 'Fr 14:00-18:00; Sa 09:00-12:00', beleg: 'Freitags von 14 bis 18 Uhr und samstags von 9 bis 12 Uhr', vorbehalt: false };

test('Zeiten vom Modell: werden übernommen, wenn alles nachweisbar ist', () => {
  const p = kiZeitenPruefen(OK, [seite(`Willkommen auf dem Hof Volks.\n${ZEITEN}`)]);
  assert.deepEqual(p.gruende, []);
  assert.equal(p.wert, 'Fr 14:00-18:00; Sa 09:00-12:00');
});

test('Zeiten vom Modell: jede Unstimmigkeit verwirft', () => {
  const s = [seite(`Willkommen auf dem Hof Volks.\n${ZEITEN}`)];
  const gruende = (v, seiten = s) => kiZeitenPruefen({ ...OK, ...v }, seiten).gruende;
  assert.deepEqual(gruende({ beleg: 'Freitags 14 bis 18 Uhr' }), ['beleg fehlt'], 'nicht wörtlich');
  assert.deepEqual(gruende({ osm: 'Fr 14:00-18:00; Sa 09:00-13:00' }), ['uhrzeiten'], 'falsche Uhrzeit');
  assert.deepEqual(gruende({ osm: 'Fr 14:00-18:00' }), ['uhrzeiten', 'tage'], 'Samstag vergessen');
  assert.deepEqual(gruende({ osm: 'Fr,Su 14:00-18:00; Sa 09:00-12:00' }), [], 'zusätzlicher Tag ist durch die Uhrzeiten nicht erkennbar – nur Tage im Beleg werden geprüft');
  assert.deepEqual(gruende({ osm: 'Mo-Fr kaputt' }), ['unlesbar']);
  assert.deepEqual(gruende({ vorbehalt: true }), ['vorbehalt (modell)']);
  assert.ok(gruende({}, [seite(`${ZEITEN} In der Erdbeerzeit auch sonntags.`)]).includes('vorbehalt'));
  assert.ok(gruende({}, [seite(`${ZEITEN} Unser Hofcafé öffnet sonntags.`)]).includes('bereich'));
  assert.ok(gruende({}, [seite(`Ab 15.3. gelten neue Zeiten. ${ZEITEN}`)]).includes('datum'));
  assert.ok(gruende({}, [seite(ZEITEN), seite('Hofladen in der Stadt: Mo-Fr 8-12 Uhr', 'https://hof-volks.de/filiale')]).includes('mehrere'), 'zweiter Block auf anderer Seite');
});

test('Zeiten vom Modell: derselbe Block im Fuß einer anderen Seite stört nicht', () => {
  const s = [seite(ZEITEN), seite(`Impressum\n${ZEITEN}`, 'https://hof-volks.de/impressum')];
  assert.deepEqual(kiZeitenPruefen(OK, s).gruende, []);
});

test('Übernahme nach recherche.json überschreibt nichts', () => {
  const daten = { 'node/1': { felder: { telefon: { wert: 'alt', quelle: 'q', stand: '2026-01-01' } } } };
  const n = inRecherche(daten, 'node/1', { telefon: { wert: 'neu', quelle: 'x' }, strasse: { wert: 'Dorfstraße 3', quelle: 'https://h.de/', text: 'Dorfstraße 3, 40721 Hilden', methode: 'regel' } }, '2026-12-08');
  assert.equal(n, 1);
  assert.equal(daten['node/1'].felder.telefon.wert, 'alt');
  assert.deepEqual(daten['node/1'].felder.strasse, { wert: 'Dorfstraße 3', text: 'Dorfstraße 3, 40721 Hilden', quelle: 'https://h.de/', stand: '2026-12-08' });
  assert.equal(inRecherche(daten, 'node/2', { email: { wert: 'a@b.de' } }, '2026-12-08'), 0, 'ohne Quelle nichts');
  assert.ok(!daten['node/2']);
});

test('Zeiten vom Modell: Schreibweise, die die festen Regeln nicht umwandeln, geht mit Nachweis durch', () => {
  const text = 'Hofladen Volks, Eier und Kartoffeln aus eigener Erzeugung.\nUnser Hofladen hat für Sie geöffnet am Freitag von 14 bis 18 Uhr, am Samstag von 9 bis 12 Uhr.';
  const v = { osm: 'Fr 14:00-18:00; Sa 09:00-12:00', beleg: 'am Freitag von 14 bis 18 Uhr, am Samstag von 9 bis 12 Uhr', vorbehalt: false };
  assert.deepEqual(kiZeitenPruefen(v, [seite(text)]).gruende, []);
  assert.deepEqual(kiZeitenPruefen({ ...v, osm: 'Fr 14:00-18:00; Su 09:00-12:00' }, [seite(text)]).gruende, ['tage'], 'Samstag zu Sonntag vertauscht');
});
