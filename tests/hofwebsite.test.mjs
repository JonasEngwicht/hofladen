// Regeln für die Auswertung der Hof-Websites (scripts/hofwebsite.mjs): lieber nichts als etwas Falsches.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { robotsRegeln, robotsErlaubt } from '../scripts/oeffnungszeiten-websites.mjs';
import { textZuOsmStreng, zeitenPruefen, auswerten, bezug, geparkt, htmlZuText, selbstbeschreibung, sortimentAusText, textZuOsm, unterseiten, zahlungAusText, zeitenAusText, zeitenText, FREMD } from '../scripts/hofwebsite.mjs';

const FUELL = '<p>Unser Familienbetrieb liegt am Rand des Dorfes und bewirtschaftet seit drei Generationen Äcker und Wiesen rund um den Hof.</p>';

test('Öffnungszeiten: sichere Umwandlung ins OSM-Format', () => {
  const faelle = [
    ['Öffnungszeiten: Mo - Fr 9 - 18 Uhr, Sa 8 - 13 Uhr', 'Mo-Fr 09:00-18:00; Sa 08:00-13:00'],
    ['Montag bis Freitag: 09:00 – 12:30 und 14:30 – 18:00 Uhr\nSamstag: 08:00 – 12:00 Uhr\nSonntag geschlossen', 'Mo-Fr 09:00-12:30,14:30-18:00; Sa 08:00-12:00'],
    ['Hofladen geöffnet: Di, Do und Fr 14.00 - 18.00 Uhr; Sa 9.00 - 12.00 Uhr', 'Tu 14:00-18:00; Th-Fr 14:00-18:00; Sa 09:00-12:00'],
    ['Öffnungszeiten: täglich 7 - 21 Uhr', 'Mo-Su 07:00-21:00'],
    ['Öffnungszeiten: Mittwoch 15-18, Samstag 9-12', 'We 15:00-18:00; Sa 09:00-12:00'],
    ['Freitag von 9 Uhr bis 18 Uhr', 'Fr 09:00-18:00'],
    ['Öffnungszeiten: nach Vereinbarung', null],
    ['Fr 18 - 9 Uhr', null],
  ];
  for (const [ein, soll] of faelle) assert.equal(textZuOsm(ein), soll, ein);
});

test('Öffnungszeiten: zwei verschiedene Angaben für denselben Tag gelten als widersprüchlich', () => {
  assert.equal(textZuOsm('Hofladen: Mo-Fr 9-18 Uhr Café: Sa-So 14-17 Uhr, Fr 14-17 Uhr'), null);
  assert.deepEqual(zeitenAusText('Öffnungszeiten\nHofladen: Mo-Fr 9-18 Uhr\nHofcafé: Fr-So 14-17 Uhr'), { widerspruch: true });
  // dieselbe Angabe doppelt (Kopf und Fuß der Seite) ist kein Widerspruch
  assert.equal(textZuOsm('Fr 14-18 Uhr, Sa 9-12 Uhr. Fr 14-18 Uhr'), 'Fr 14:00-18:00; Sa 09:00-12:00');
});

test('Öffnungszeiten: Menüpunkt wird übersprungen, Zeilen aus Tabellen und Blöcken werden gelesen', () => {
  const t = htmlZuText('<nav><a>Öffnungszeiten</a><a>Kontakt</a></nav><h2>Unsere Öffnungszeiten</h2><div>Montag</div><div>9-12 Uhr</div><div>Freitag</div><div>14-18 Uhr</div>');
  assert.deepEqual(zeitenAusText(t), { oeffnungszeiten: 'Mo 09:00-12:00; Fr 14:00-18:00' });
  const tab = htmlZuText('<h3>Öffnungszeiten</h3><table><tr><td>Do</td><td>15:00 &ndash; 18:30 Uhr</td></tr><tr><td>Sa</td><td>08:00 &ndash; 12:00 Uhr</td></tr></table>');
  assert.deepEqual(zeitenAusText(tab), { oeffnungszeiten: 'Th 15:00-18:30; Sa 08:00-12:00' });
});

test('Öffnungszeiten: Saisonales und „nach Vereinbarung“ nur als Freitext, nie geraten', () => {
  assert.deepEqual(zeitenAusText(htmlZuText('<h2>Öffnungszeiten</h2><p>April bis Juni: Mo-Sa 9-18 Uhr</p><p>Wir freuen uns auf Ihren Besuch im schönen Tal</p>')), { oeffnungszeiten_text: 'April bis Juni: Mo-Sa 9-18 Uhr' });
  assert.deepEqual(zeitenAusText('Öffnungszeiten: nach Vereinbarung\nTelefon 123'), { oeffnungszeiten_text: 'nach Vereinbarung' });
  assert.deepEqual(zeitenAusText('Wir haben geöffnet\nFreitags ab 14 Uhr\nSamstags ab 9 Uhr solange Vorrat reicht\nBesuchen Sie uns'), { oeffnungszeiten_text: 'Freitags ab 14 Uhr; Samstags ab 9 Uhr solange Vorrat reicht' });
  assert.equal(zeitenText('Öffnungszeiten\nImmer für Sie da\nKommen Sie vorbei\nund noch mehr\nFr 9 Uhr'), null);
  assert.equal(zeitenText('Öffnungszeiten\nab 9 Uhr'), null, 'Uhrzeit ohne Tag');
  assert.deepEqual(zeitenAusText('Der Laden ist geöffnet. Viele Grüße'), {});
});

test('Öffnungszeiten: Seiten mit mehreren Standorten liefern nichts', () => {
  assert.deepEqual(zeitenAusText('Öffnungszeiten Mo-Fr 9-18 Uhr\n12345 Musterdorf\n54321 Anderswo'), { mehrereStandorte: true });
});

test('Sortiment: nur Waren direkt bei einer Aussage über das eigene Angebot', () => {
  assert.deepEqual(sortimentAusText('Willkommen. In unserem Hofladen finden Sie frische Eier, Kartoffeln und Äpfel, aber keine Wurst.\n\nUnsere Kühe geben Milch.').sort(), ['eier', 'kartoffeln', 'obst']);
  assert.deepEqual(sortimentAusText('Wir bieten Urlaub auf dem Bauernhof. Weinstraße, Eierlikör, Milchviehbetrieb'), []);
  assert.deepEqual(sortimentAusText('Rezept der Woche: Kartoffeln mit Quark und Eiern'), []);
  assert.deepEqual(sortimentAusText('Im Hofladen: Rezept für Kartoffelsuppe mit 500 g Kartoffeln'), []);
  assert.deepEqual(sortimentAusText('', 'Hofladen Maier – Fleisch und Wurst aus eigener Schlachtung, Honig'), ['fleisch', 'honig']);
  assert.deepEqual(sortimentAusText('Die Kartoffeln wachsen gut. Der Honig der Nachbarn ist lecker.'), []);
  assert.deepEqual(sortimentAusText('In unserem Hofladen lernst du die Tiere kennen: Gänse, Enten und Puten laufen frei herum.'), [], 'lebende Tiere sind kein Angebot');
  assert.deepEqual(sortimentAusText('Ab Oktober bieten wir Freilandgänse und Flugenten an.'), ['gefluegel']);
});

test('Bezahlarten: nur ausdrückliche Aussagen, nichts aus Online-Shops', () => {
  assert.deepEqual(zahlungAusText('Im Hofladen können Sie bar oder mit EC-Karte bezahlen.'), ['bar', 'girocard']);
  assert.deepEqual(zahlungAusText('Bitte beachten: Bei uns ist nur Barzahlung möglich, keine EC-Karte.'), ['bar']);
  assert.deepEqual(zahlungAusText('Zahlung per PayPal oder Kreditkarte. In den Warenkorb'), []);
  assert.deepEqual(zahlungAusText('Bestellungen bezahlen Sie per Überweisung oder Kreditkarte.'), []);
  assert.deepEqual(zahlungAusText('Wir zahlen faire Löhne.'), []);
});

test('Selbstbeschreibung: Meta-Beschreibung nur, wenn sie deutsch und hofbezogen ist', () => {
  const m = (c) => `<head><meta name="description" content="${c}"></head>`;
  assert.equal(selbstbeschreibung(m('Der Biohof M&uuml;ller in Forst verkauft Eier, Kartoffeln und Honig direkt ab Hof. Familienbetrieb seit 1950.')),
    'Der Biohof Müller in Forst verkauft Eier, Kartoffeln und Honig direkt ab Hof. Familienbetrieb seit 1950.');
  assert.equal(selbstbeschreibung(m('Just another WordPress site')), null);
  assert.equal(selbstbeschreibung(m('Diese Website verwendet Cookies, um den Hofladen und unsere Dienste bereitzustellen und zu verbessern.')), null);
  assert.equal(selbstbeschreibung(m('Fresh farm products and eggs from our own farm near the city, open daily for you.')), null);
  assert.equal(selbstbeschreibung(m('Hofladen im Online-Shop: Jetzt bestellen und Wurst, Käse und Eier bequem nach Hause liefern lassen.')), null);
  assert.equal(selbstbeschreibung(m('Hofladen')), null);
  assert.equal(selbstbeschreibung(m('AKTUELLES Öffnungszeiten Weihnachten: Am 24.12.26 sind wir am Hof von 8-12 Uhr für Sie da und nehmen Bestellungen an.')), null);
  assert.equal(selbstbeschreibung(m('Weingut und Bauernladen in Musterdorf - Firmen aus Ihrer Region - Branchen und Veranstaltungen in den Regioseiten')), null);
  const lang = selbstbeschreibung(m(`Unser Hofladen bietet Eier und Kartoffeln aus eigenem Anbau an. ${'Dazu kommen viele weitere Dinge aus der Region die wir gern verkaufen '.repeat(5)}`));
  assert.ok(lang.length <= 240 && lang.endsWith('…'));
});

test('Bezug: Website muss über PLZ oder kennzeichnenden Namen zum Eintrag passen', () => {
  const s = [{ url: 'https://www.hof-maier.de/', titel: 'Willkommen', text: 'Kontakt\n12345 Musterdorf' }];
  assert.equal(bezug({ name: 'Hofladen Maier', plz: '12345' }, s), 'plz');
  assert.equal(bezug({ name: 'Hofladen Maier', plz: '12999' }, s), 'name'); // „maier“ steht in der Domain, gleiche Leitregion
  assert.equal(bezug({ name: 'Hofladen Maier', plz: '99999' }, s), null, 'gleicher Name, andere Region');
  assert.equal(bezug({ name: 'Hofladen Schulze', plz: '99999' }, s), null);
  assert.equal(bezug({ name: 'Hofladen Musterdorf', plz: '99999', ort: 'Musterdorf' }, [{ url: 'https://www.musterdorf.de/', titel: 'Gemeinde Musterdorf', text: '' }]), null, 'Ortsname allein reicht nicht');
});

test('Gesamtauswertung: Felder mit Quelle je Feld; Automaten und geteilte Domains bekommen keine Zeiten', () => {
  const html = `<title>Hof Maier</title><meta name="description" content="Hofladen Maier in Musterdorf: Fleisch und Wurst aus eigener Schlachtung sowie Honig vom Imker nebenan.">${FUELL}
    <h2>Öffnungszeiten</h2><p>Fr 14-18 Uhr</p><p>Sa 9-12 Uhr</p><p>Hauptstr. 1, 12345 Musterdorf</p><a href="tel:+49 123 4567">anrufen</a>`;
  const seiten = [{ url: 'https://www.hof-maier.de/', html }];
  const r = auswerten({ name: 'Hofladen Maier', plz: '12345', typ: 'hofladen' }, seiten);
  assert.equal(r.felder.oeffnungszeiten, 'Fr 14:00-18:00; Sa 09:00-12:00');
  assert.deepEqual(r.felder.angebot, ['fleisch', 'honig']);
  assert.match(r.felder.beschreibung, /^Hofladen Maier in Musterdorf/);
  assert.equal(r.felder.telefon, '+49 123 4567');
  for (const f of ['oeffnungszeiten', 'angebot', 'beschreibung', 'telefon']) assert.equal(r.quellen[f], 'https://www.hof-maier.de/', f);
  const automat = auswerten({ name: 'Milchautomat Maier', plz: '12345', typ: 'automat' }, seiten);
  assert.deepEqual(Object.keys(automat.felder), ['telefon']);
  const geteilt = auswerten({ name: 'Hofladen Maier', plz: '12345', typ: 'hofladen' }, seiten, { geteilt: 2 });
  assert.equal(geteilt.felder.oeffnungszeiten, undefined);
  assert.ok(geteilt.felder.beschreibung);
  assert.deepEqual(auswerten({ name: 'Hofladen Schulze', plz: '99999', typ: 'hofladen' }, seiten).felder, {});
});

test('Geparkte Domains, Portale und Unterseiten', () => {
  assert.ok(geparkt('Diese Domain steht zum Verkauf. Kontaktieren Sie uns für ein Angebot und weitere Informationen dazu, gern auch telefonisch.'));
  assert.ok(geparkt('kurz'));
  assert.ok(!geparkt(htmlZuText(FUELL)));
  assert.ok(FREMD.test('www.facebook.com') && FREMD.test('dein-bauernladen.de') && !FREMD.test('hof-maier.de'));
  assert.deepEqual(unterseiten('<a href="/kontakt">Kontakt</a><a href="/hofladen/">Hofladen</a><a href="/blog">Blog</a><a href="/impressum">Impressum</a><a href="https://x.de/laden">fremd</a><a href="/produkte">Produkte</a><a href="/oeffnungszeiten">Zeiten</a><a href="/warenkorb">Hofladen-Warenkorb</a>', 'https://a.de/'),
    ['https://a.de/oeffnungszeiten', 'https://a.de/hofladen/', 'https://a.de/produkte']);
});

test('Öffnungszeiten von Websites: ganz oder gar nicht (Befunde aus dem ersten Lauf)', () => {
  // Tippfehler im Wochentag: früher fiel der Donnerstag stillschweigend weg
  const tipp = zeitenAusText('Öffnungszeiten Hofladen\nMontag: 10.00 - 13.00 Uhr\nDonnestag: 10.00 - 13.00 Uhr\nFreitag: 09.00 - 18.00 Uhr\nWir freuen uns auf Sie');
  assert.equal(tipp.oeffnungszeiten, undefined);
  assert.equal(tipp.oeffnungszeiten_text, undefined, 'auch kein Freitext, wenn der Block nicht ganz erfasst ist');
  // angefangener Bereich mit unbekannter Abkürzung: früher nur „Fr“
  assert.equal(zeitenAusText('Öffnungszeiten:\nMontag: Ruhetag\nDie. - Fr.: 8.00 - 18.00 Uhr\nund Sa.: 8.00 - 14.00 Uhr').oeffnungszeiten, undefined);
  // Schrägstriche zwischen Tagen
  assert.deepEqual(zeitenAusText('Unsere Öffnungszeiten\nMo / Mi / Do / Fr\n9:00 - 12:00 / 14:00 - 18:00 Uhr\nSa 8:00 - 13:00 Uhr\nDi geschlossen'),
    { oeffnungszeiten: 'Mo 09:00-12:00,14:00-18:00; We-Fr 09:00-12:00,14:00-18:00; Sa 08:00-13:00' });
  // zweiter Bereich im selben Abschnitt: nichts, auch kein Freitext
  assert.deepEqual(zeitenAusText('Öffnungszeiten\nSelbstbedienung: Mo bis Sa 8.00 - 20.00 Uhr\nVerkauf mit Beratung: Do und Fr 9.00 - 18.00 Uhr'), { widerspruch: true });
  assert.deepEqual(zeitenAusText('ÖFFNUNGSZEITEN\nMO / MI / FR 9.00 - 18.00 Uhr\n24/7 Verkaufautomat vor der Scheune'), { widerspruch: true });
  // übrig gebliebene Angabe nach den erkannten Regeln → Freitext mit allem
  assert.deepEqual(zeitenAusText('Öffnungszeiten: Mo - Fr 9 - 18 Uhr, Sa 8 - 13 Uhr\nSonn- und Feiertage 10-12 Uhr'), { oeffnungszeiten_text: 'Mo - Fr 9 - 18 Uhr, Sa 8 - 13 Uhr; Sonn- und Feiertage 10-12 Uhr' });
  assert.deepEqual(textZuOsmStreng('Fr 14-18 Uhr, Sa 9-12 Uhr'), { oeffnungszeiten: 'Fr 14:00-18:00; Sa 09:00-12:00' });
});

test('Unsichtbare schema.org-Zeiten werden nicht übernommen', () => {
  const html = `<title>Hof Maier</title>${FUELL}<p>12345 Musterdorf</p><script type="application/ld+json">{"@type":"Store","openingHours":"Mo-Su 10:00-20:00","telephone":"+49 123 4567"}</script>`;
  const r = auswerten({ name: 'Hofladen Maier', plz: '12345', typ: 'hofladen' }, [{ url: 'https://www.hof-maier.de/', html }]);
  assert.equal(r.felder.oeffnungszeiten, undefined);
  assert.equal(r.felder.telefon, '+49 123 4567');
});

test('robots.txt: Platzhalter sperren nicht die ganze Website; längste Regel gilt', () => {
  const r = robotsRegeln('User-agent: *\nDisallow: /*?add-to-cart=\nDisallow: /wp-admin/\nAllow: /wp-admin/admin-ajax.php\n\nUser-agent: BadBot\nDisallow: /');
  assert.ok(robotsErlaubt(r, '/'));
  assert.ok(robotsErlaubt(r, '/hofladen/'));
  assert.ok(!robotsErlaubt(r, '/shop/?add-to-cart=3'));
  assert.ok(!robotsErlaubt(r, '/wp-admin/x'));
  assert.ok(robotsErlaubt(r, '/wp-admin/admin-ajax.php'));
  assert.ok(!robotsErlaubt(robotsRegeln('User-agent: *\nDisallow: /'), '/kontakt'));
  assert.ok(!robotsErlaubt(robotsRegeln('User-agent: HofladenlisteBot\nDisallow: /'), '/'));
  assert.ok(robotsErlaubt(robotsRegeln('User-agent: *\nDisallow:'), '/'));
  assert.ok(!robotsErlaubt(robotsRegeln('User-agent: *\nDisallow: /*.pdf$'), '/a.pdf'));
});

test('data/ergaenzungen.json: jede Angabe hat Quelle und Abrufdatum; nur bekannte Kategorien und Bezahlarten', async () => {
  const { readFileSync } = await import('node:fs');
  const { join } = await import('node:path');
  const { ROOT } = await import('./hilfen.mjs');
  const { KATEGORIEN } = await import('../static/karte.js');
  const erg = JSON.parse(readFileSync(join(ROOT, 'data', 'ergaenzungen.json'), 'utf8'));
  for (const [id, z] of Object.entries(erg)) {
    const felder = ['oeffnungszeiten', 'oeffnungszeiten_text', 'angebot', 'zahlung', 'beschreibung', 'telefon', 'email'].filter((f) => z[f] != null);
    if (!felder.length) continue;
    assert.match(z.stand || '', /^\d{4}-\d{2}-\d{2}$/, `${id}: Abrufdatum`);
    assert.match(z.quelle || '', /^https?:\/\//, `${id}: Quelle`);
    if (z.v >= 6) for (const f of felder) assert.match(z.quellen?.[f] || '', /^https?:\/\//, `${id}: Quelle für ${f}`);
    for (const k of z.angebot || []) assert.ok(KATEGORIEN[k], `${id}: Kategorie ${k}`);
    for (const k of z.zahlung || []) assert.ok(['bar', 'girocard', 'kreditkarte', 'kontaktlos'].includes(k), `${id}: Bezahlart ${k}`);
    if (z.oeffnungszeiten) assert.equal(z.methode === 'schema.org' && z.v >= 6, false, `${id}: keine schema.org-Zeiten`);
    if (z.oeffnungszeiten_text) assert.ok(z.oeffnungszeiten_text.length <= 200, id);
    if (z.beschreibung) assert.ok(z.beschreibung.length <= 240, id);
  }
});

test('Hofseiten nennen bei Angaben von der Website des Hofs die Herkunft mit Abrufdatum', async () => {
  const { seiten } = await import('./hilfen.mjs');
  let zeiten = 0, zitat = 0, angebot = 0;
  for (const [pfad, html] of seiten()) {
    if (!pfad.startsWith('/hof/')) continue;
    for (const m of html.matchAll(/<p class="leise angabe-quelle">([\s\S]*?)<\/p>/g)) {
      assert.match(m[1], /Website des Hofs<\/a>, Stand \d{2}\.\d{2}\.\d{4}/, pfad);
      if (m[1].startsWith('Laut')) { zeiten++; assert.match(m[1], /Diese Zeiten können sich ändern/, pfad); } else angebot++;
    }
    const z = html.match(/<blockquote class="selbst">[\s\S]*?<\/blockquote>/);
    if (z) { zitat++; assert.match(z[0], /So beschreibt sich der Hof selbst – laut <a href="https?:\/\/[^"]+" rel="nofollow noopener" target="_blank">Website des Hofs<\/a>, Stand \d{2}\.\d{2}\.\d{4}/, pfad); }
    // jede ergänzte Angabe steht außerdem im Hinweis mit Link zur Quelle
    if (z || /angabe-quelle/.test(html)) assert.match(html.match(/<p class="hinweis">[\s\S]*?<\/p>/)?.[0] || '', /(Öffnungszeiten|Angebot|Beschreibung|Bezahlen)[^<;]* laut Website des Hofs, <a href="https?:/, pfad);
  }
  assert.ok(zitat > 50 && angebot > 50 && zeiten > 30, `Zeiten ${zeiten}, Zitate ${zitat}, Angebot ${angebot}`);
});

test('Befunde der ersten 40er-Stichprobe: Bewirtung, Zutaten, Vorbehalte, Danksagungen', () => {
  assert.deepEqual(sortimentAusText('Weihnachtsbäume ab Hof: In unserer Halle können Sie sich bei warmen Getränken, Bratwurst und Pommes aufwärmen.'), []);
  assert.deepEqual(sortimentAusText('Bei uns gibt es zum Baumblütenfest im Kirschgarten Wurst vom Grill, Brot und Kuchen.'), []);
  assert.deepEqual(sortimentAusText('Aus unserer Pastamanufaktur bieten wir Ihnen frische Eiernudeln an. Für die Nudeln verwenden wir frische Eier von unseren Hühnern.'), []);
  assert.deepEqual(sortimentAusText('In unserem Hofladen erhalten Sie Eier aus Freilandhaltung und Kartoffeln.').sort(), ['eier', 'kartoffeln']);
  const haby = zeitenAusText('Öffnungszeiten ...\nSolange jemand im Haus ist, ist unser Hofladen täglich von 10.00 - 18.00 Uhr geöffnet! Sicherheitshalber vorher kurz anrufen...\nTermine');
  assert.equal(haby.oeffnungszeiten, undefined);
  assert.equal(haby.oeffnungszeiten_text, undefined, 'kein Freitext aus Fließtext');
  const m = (c) => `<meta name="description" content="${c}">`;
  assert.equal(selbstbeschreibung(m('Viel Kunden begleitete uns am Eröffnungstag. Dafür bedanken wir uns, das Team und ich vom Gutzerla Dorfladen.')), null);
  assert.equal(selbstbeschreibung(m('Kaufen Sie Honig ?, Kerzen ? und andere Produkte des Bienenvolks ? direkt vom Imker oder informieren Sie sich')), null);
});

test('Befunde der zweiten Stichprobe: Freitext nur als geschlossener Block unter der Überschrift', () => {
  assert.equal(zeitenText('Öffnungszeiten:\nMo - Sa von 9.00 -13.00 Uhr\nund\nDi - Fr auch 15.00 - 18.00 Uhr\nDruckversion |'), 'Mo - Sa von 9.00 -13.00 Uhr; und Di - Fr auch 15.00 - 18.00 Uhr');
  assert.equal(zeitenText('Öffnungszeiten:\nMontag - Samstag von 13 - 18 Uhr\nSo finden Sie zu uns:\nExternen Inhalt laden'), 'Montag - Samstag von 13 - 18 Uhr');
  assert.equal(zeitenText('Öffnungszeiten Mo.-Fr.: 8 Uhr - 18 Uhr, Sa.: 8 Uhr - 14 Uhr\nZenker Gemüsehof\ntäglich frisch, aus Ihrer Region'), 'Mo.-Fr.: 8 Uhr - 18 Uhr, Sa.: 8 Uhr - 14 Uhr');
  assert.equal(zeitenText('Unsere Öffnungszeiten:\nDi. - So. 10 - 17 Uhr\nJuni und August täglich 9 - 18 Uhr\nHier finden Sie uns:'), 'Di. - So. 10 - 17 Uhr; Juni und August täglich 9 - 18 Uhr');
  // Saison-Überschrift bleibt dran; folgt danach noch eine Zeitangabe (Feiertage mit Datum), gilt der Block als unvollständig
  assert.equal(zeitenText('Öffnungszeiten\nNUR in der Spargelsaison\nMo.: 09:30 - 13:30 Uhr\nDi. - So.: 09:30 - 17:30 Uhr\nKontakt'), 'NUR in der Spargelsaison: Mo.: 09:30 - 13:30 Uhr; Di. - So.: 09:30 - 17:30 Uhr');
  assert.equal(zeitenText('Öffnungszeiten\nNUR in der Spargelsaison\nMo.: 09:30 - 13:30 Uhr\nKarfreitag & 1. Mai\n09:30 - 13:30 Uhr'), null);
  // Sätze aus dem Fließtext, Aktionen mit Datum, Verkaufsstellen fremder Geschäfte
  assert.equal(zeitenText('Ja, der 24/7 Hofladen Eggers in Risum-Lindholm ist rund um die Uhr geöffnet, an jedem Tag im Jahr.'), null);
  assert.deepEqual(zeitenAusText('Vom 2. bis 31. Oktober 2026 öffnet unsere Kürbiswelt!\nGeöffnet haben wir immer freitags bis sonntags von 10 bis 16 Uhr. Wir freuen uns'), {});
  assert.deepEqual(zeitenAusText('Ab 04. Dezember 2026 täglich von 9:00-18:00 Uhr geöffnet: Weihnachtsbaumverkauf in Henstedt-Ulzburg'), {});
  assert.deepEqual(zeitenAusText('Redder Straße 190, Datteln\nUnser Honig kann während der regulären Öffnungszeiten im Geschäft erworben werden.\nDonnerstag 13:30 - 17:30 Uhr\nZur Verkaufsstelle Zur Website'), { mehrereStandorte: true });
});

test('Befunde der zweiten Stichprobe: Portalseiten, Bistro-Karten, Automaten-Zahlung, Milch als Rohstoff', () => {
  const m = (c, p = 'name="description"') => `<meta ${p} content="${c}">`;
  assert.equal(selbstbeschreibung(m('[rev_slider alias=“Wine“][/rev_slider] Föhrer Inselkäse Aus eigener Herstellung Käse Marmelade Wurst Likör Auf den folgenden Seiten', 'property="og:description"')), null);
  assert.equal(selbstbeschreibung(m('Regionale Produkte, Ferien auf dem Bauernhof und Lernort Bauernhof Betriebe – bei uns finden Sie das passende Angebot! &amp;#x1F49A;')), null);
  assert.equal(selbstbeschreibung(m('Willkommen auf den digitalen Seiten der Ziegenkäserei Capriolenhof. Wenn Sie hier die Seite der Ziegenkäserei erwartet haben, sind sie', 'property="og:description"')), null, 'abgeschnittener Seitenanfang');
  assert.deepEqual(sortimentAusText('', 'Ziegenkäse aus eigener Rohmilch auf dem Capriolenhof handwerklich erzeugt'), ['kaese']);
  assert.deepEqual(sortimentAusText('Im Hofladen treffen täglich Fischer auf Koch und Köchin; es gibt Fischbrötchen und brühheißen Kaffee. Matjesfilet mit Zwiebeln und Brot'), []);
  assert.deepEqual(zahlungAusText('Unser SB-Automat am Hof versorgt Sie rund um die Uhr. Die bequeme Zahlung per EC-Karte macht den Einkauf schnell.'), []);
  assert.deepEqual(zahlungAusText('Bei uns im Hofladen kann auch mit EC-Karte bezahlt werden.'), ['girocard']);
  // Unterseite eines Portals: Beschreibung und Sortiment des Portals gehören nicht dem Hof; fremde Firma ohne Hofbezug liefert nichts
  const portal = `<title>Hofladen Geier in der GenussRegion</title><meta name="description" content="Regionale Produkte, Ferien auf dem Bauernhof und Lernort Bauernhof Betriebe – bei uns finden Sie das passende Angebot im Odenwald.">${FUELL}<p>Wir bieten Kartoffeln und Eier.</p><p>69427 Mudau</p>`;
  const r = auswerten({ name: 'Kartoffelhof Geier', plz: '69427', typ: 'hofladen' }, [{ url: 'https://www.genussregion-nok.de/betriebe/details/Kartoffelhof-Geier', html: portal }]);
  assert.equal(r.felder.beschreibung, undefined);
  assert.equal(r.felder.angebot, undefined);
  const firma = '<title>Seemann Landmaschinen</title><p>Motorsensen, Traktoren, Ersatzteile und Werkstattservice für Technik in Ihrer Region. Wir beraten Sie gern persönlich.</p><p>Öffnungszeiten</p><p>Mo - Fr 8.00-16.00 Uhr</p><p>17166 Teterow</p>';
  assert.deepEqual(auswerten({ name: 'Seemann Bauernmarkt', plz: '17166', typ: 'hofladen' }, [{ url: 'https://www.seemann-landmaschinen.de/', html: firma }]).felder, {});
});

test('Befunde der dritten Stichprobe: gleicher Name an anderem Ort, Milch als Rohstoff, fremde Überschriften, Saison', () => {
  const seite = [{ url: 'https://moeller-hof.de/', titel: 'Möller Hof', text: 'Der Möller Hof im Ringgau\n37296 Ringgau' }];
  assert.equal(bezug({ name: 'Café Möller-Hof', plz: '25377' }, seite), null);
  assert.equal(bezug({ name: 'Möller-Hof', plz: '37299' }, seite), 'name', 'Nachbarort mit gleicher Leitregion');
  assert.equal(bezug({ name: 'Möller-Hof', plz: '25377' }, [{ url: 'https://moeller-hof.de/', titel: 'Möller Hof', text: 'ohne Anschrift' }]), 'name');
  assert.deepEqual(sortimentAusText('In unserer Hofkäserei bieten wir Käse an. Die Milch unserer Tiere verarbeiten wir traditionell.'), ['kaese']);
  assert.deepEqual(sortimentAusText('In unserem Hofladen finden Sie Fleisch- und Wurstwaren, frische Milch, Quark und Kartoffeln.').sort(), ['fleisch', 'kartoffeln', 'milch']);
  assert.deepEqual(sortimentAusText('Bei uns gibt es regionale Produkte wie Käse und Milch.').sort(), ['kaese', 'milch']);
  assert.deepEqual(zeitenAusText('Tante-M Öffnungszeiten\nTäglich 5 - 23 Uhr\nStandort'), {});
  assert.deepEqual(zeitenAusText('Öffnungszeiten Wochenmärkte\nSa 8 - 13 Uhr\nKontakt'), {});
  assert.deepEqual(zeitenAusText('Unsere Öffnungszeiten Hofladen:\nSa 8 - 13 Uhr\nKontakt'), { oeffnungszeiten: 'Sa 08:00-13:00' });
  // Gasthof-Website: allgemeine Zeiten gelten für die Wirtschaft, nicht für den Laden
  assert.deepEqual(zeitenAusText('Öffnungszeiten\nDienstag 16:30 - 23:00 Uhr\nKontakt', { nurLaden: true }), {});
  assert.deepEqual(zeitenAusText('Öffnungszeiten Hofladen\nMontag bis Samstag 8 - 12 Uhr\nKontakt', { nurLaden: true }), { oeffnungszeiten: 'Mo-Sa 08:00-12:00' });
  // „Apfelsaison“ über den Zeiten: nicht als ganzjährige Zeiten umwandeln
  assert.equal(zeitenAusText('Öffnungszeiten Hofladen:\nApfelsaison\nsamstags 10-14 Uhr\nKontakt').oeffnungszeiten, undefined);
  const m = (c) => `<meta name="description" content="${c}">`;
  assert.equal(selbstbeschreibung(m('Wurth Obst und Spargelhof Obst aus Oberkirch Spargel aus Oberkirch Spargelzeit Obst aus Deutschland Hofladen Zusenhofen')), null);
  assert.equal(selbstbeschreibung(m('Schumachers Biohof, Katrepeler Landstraße 58, Bremen-Borgfeld, Telefon: 0421-20 07 911, Aufzucht von Kühen mit Kälbern')), null);
});

test('Befund der vierten Stichprobe: „Di. u. Fr.“ sind zwei Tage', () => {
  assert.deepEqual(zeitenAusText('Öffnungszeiten:\nDi. u. Fr. 15:00 bis 18:00 Uhr\nSa. 08:00 bis 12:00 Uhr\nKontakt'), { oeffnungszeiten: 'Tu 15:00-18:00; Fr 15:00-18:00; Sa 08:00-12:00' });
});

// Endprüfung der umgewandelten Zeiten (zeitenPruefen): echte Fehlfälle der Stichproben vom 30.11.2026 (Texte aus den Logs
// der Action „Stichprobe Hof-Websites“, gekürzt). Jeder davon muss verworfen werden.
const seite = (text, url = 'https://hof.example/') => ({ url, text });
test('Endprüfung: Vorbehalte im Umfeld verwerfen die Zeiten', () => {
  // Carstens Bauernladen: täglich 8–18, sonntags nach Vereinbarung → war als „Mo-Su 08:00-18:00“ übernommen
  assert.notDeepEqual(zeitenPruefen('Mo-Su 08:00-18:00', [seite('carstensbauernladen\nÖffnungszeiten:\nWir haben täglich von\n8 bis 18 Uhr für sie\ngeöffnet!\nSonntags nach Vereinbarung oder\nauf gut Glück!')]), []);
  // Preuschens Edelbrennerei: keine festen Zeiten, „grundsätzlich täglich“, telefonische Absprache
  assert.ok(zeitenPruefen('Mo-Su 08:00-18:00', [seite('Öffnungszeiten:\nLeider haben wir in unserer Probierstube aufgrund\nvon Erntezeiten, Märkten und Veranstaltungen\nkeine festen Öffnungszeiten.\nGrundsätzlich sind wir gerne täglich von 08.00-18.00 Uhr für Sie da.\nÜber eine kurze telefonische Absprache')]).includes('vorbehalt'));
  // Hofladen Koppe: Montag und Samstag nach telefonischer Vereinbarung
  assert.ok(zeitenPruefen('Tu 13:00-17:00; We-Fr 10:00-18:00', [seite('Öffnungszeiten Hofladen\nMontags nach telefonischer Vereinbarung\nDienstags von 13 - 17 Uhr\nMittwochs bis Freitags von 10 - 18 Uhr\nSamstags nach telefonischer Vereinbarung,\nda wir auch ausserhalb auf Märkten verkaufen.\nSonntag ist RUHETAG')]).length);
  // Obsthof Erlwein, Hofladen Pachow: „sowie/und nach Vereinbarung“
  assert.deepEqual(zeitenPruefen('Fr 14:00-18:00; Sa 09:00-14:00', [seite('Unser Hofladen ist geöffnet Freitag von 14:00 bis 18:00 und Samstag 9:00 bis 14:00 Uhr sowie nach Vereinbarung.\nWir freuen uns auf Ihren Besuch!')]), ['vorbehalt']);
  // Hofladen Sinning: Winteröffnungszeiten ab einem Datum
  const sinning = zeitenPruefen('Fr 13:00-18:00; Sa 08:00-12:00', [seite('Unsere Winteröffnungszeiten\nAb 30. Oktober 2026\nFreitag: 13 - 18 Uhr (jetzt eine Stunde früher geschlossen)\nSamstag: 8 - 12 Uhr (wie gewohnt für Sie geöffnet)')]);
  assert.ok(sinning.includes('vorbehalt') && sinning.includes('datum'), sinning.join());
  // Feiertage mit besonderen Zeiten; Betriebsferien mit Datum
  assert.ok(zeitenPruefen('Mo 08:00-12:00', [seite('Öffnungszeiten\nMontag: 8:00 - 12:00 Uhr\nAn Feiertagen gelten besondere Öffnungszeiten')]).includes('vorbehalt'));
  assert.ok(zeitenPruefen('Mo 08:00-12:00', [seite('Öffnungszeiten\nMontag: 8:00 - 12:00 Uhr\nBetriebsferien: 01.01 bis einschließlich 31.01')]).length);
});

test('Endprüfung: mehrere Zeitenblöcke, andere Betriebsteile', () => {
  // Martinshof: Hofladen und Stadtladen mit verschiedenen Zeiten auf einer Seite
  assert.ok(zeitenPruefen('Mo-Sa 08:00-20:00', [seite('Öffnungszeiten\nMontag - Samstag:\n08:00 - 20:00 Uhr\nUnser Naturkost-Sortiment aus dem Saarland erstreckt sich auf ca. 300qm. Wein, alkoholfreie Getränke, Honig, Marmelade, glutenfreie Produkte, vegane und vegetarische Produkte und vieles mehr.\nÖffnungszeiten\nMontag - Freitag: 09:00 - 19:00 Uhr\nSamstag: 09:00 - 17:00 Uhr')]).includes('mehrere'));
  // zweite Seite desselben Hofs mit anderen Zeiten
  assert.deepEqual(zeitenPruefen('Fr 09:00-18:00', [seite('Öffnungszeiten\nFreitag 9 - 18 Uhr\nKontakt'), seite('Öffnungszeiten Hofladen\nFreitag 9 - 17 Uhr\nKontakt', 'https://hof.example/laden')]), ['mehrere']);
  // Markttage mit Uhrzeit irgendwo auf der Seite
  assert.ok(zeitenPruefen('Mo-Fr 08:00-17:00', [seite('Öffnungszeiten\nMo - Fr: 08:00 - 17:00 Uhr\nKontakt\n' + 'Text über den Hof. '.repeat(30) + '\nJeden Dienstag und Samstag finden Sie uns zwischen 7:00 und 13:00 Uhr auf dem Marktplatz.')]).includes('mehrere'));
  // Geflügelhof Ostermann: Eier-Automat am zweiten Standort direkt vor den Zeiten
  assert.ok(zeitenPruefen('Mo-Th 08:00-15:00', [seite('Eier-Automat (24 Stunden täglich)\nPalzstrasse 24 | 58730 Fröndenberg-Frohnhausen\nÖffnungszeiten:\nMontag bis Donnerstag 08.00 - 15.00 Uhr')]).includes('bereich'));
  assert.ok(zeitenPruefen('Tu-Su 11:00-18:00', [seite('Unser Hofcafé hat geöffnet\nDienstag bis Sonntag 11 - 18 Uhr')]).includes('bereich'));
  // Stichprobe 1.12.2026 (Startwert 20261201): Rest im Block, Saisonvorbehalt in Klammern, Vorlage des Baukastens
  assert.ok(zeitenPruefen('Mo-Fr 09:00-12:00,13:30-18:00; Sa 09:00-13:00', [seite('Öffnungszeiten Hofladen\nMo - Fr:\n09:00 - 12:00\n13:30 - 18:00\nMittwoch Nachmittag geschlossen\nSa:\n09:00 - 13:00\nDatenschutz')]).includes('mehrere'));
  assert.ok(zeitenPruefen('Mo-Sa 08:00-18:00; Su 09:00-12:00', [seite('Der Hofladen\nUnsere Öffnungszeiten:\nMo-Sa 08.00-18.00\nSo. 09.00-12.00 (nur während der Erdbeerzeit)\nIn unserem Hofladen führen wir Produkte')]).includes('vorbehalt'));
  assert.ok(zeitenPruefen('Mo-Sa 09:00-19:00; Su 09:00-12:00', [seite('Therapeutisches Reiten für die heilpädagogische Förderung mit dem Pferd. Kontakt Roxeler Str. 466 48161 Münster Öffnungszeiten MO 09:00 - 19:00 Uhr DI 09:00 - 19:00 Uhr MI 09:00 - 19:00 Uhr DO 09:00 - 19:00 Uhr FR 09:00 - 19:00 Uhr SA 09:00 - 19:00 Uhr SO 09:00 - 12:00 Uhr')]).includes('bereich'));
  assert.ok(zeitenPruefen('Mo-Fr 08:00-17:00', [seite('Öffnungszeiten\n[Bitte Öffnungszeiten ergänzen, z. B. Mo-Fr 8:00-17:00 Uhr.]\nAnfahrt')]).includes('vorlage'));
  assert.ok(zeitenPruefen('Tu-Fr 10:00-13:00,15:00-17:00; Sa 10:00-13:00', [seite('Öffnungszeiten\nDi - Fr: 10 - 13 Uhr / 15 - 17 Uhr\nSa: 10 - 13 Uhr, So + Mo: Ruhetag\nBitte beachtet, dass sich unsere Öffnungszeiten je nach Nachfrage und Jahreszeit ändern können.')]).includes('vorbehalt'));
  assert.ok(zeitenPruefen('We 14:00-18:00; Fr 14:00-18:00; Sa 10:00-16:00', [seite('Öffnungszeiten Hofladen\nAktuelle Öffnungszeiten finden Sie in unserem Google Business-Eintrag.\nÖffnungszeiten\nMittwoch\n14 - 18 Uhr\nFreitag\n14 - 18 Uhr\nSamstag\n10 - 16 Uhr')]).includes('vorbehalt'));
  // Lauf vom 30.11.2026 (nachgeprüft am Rohtext): Tage und Uhrzeiten in getrennten Tabellenspalten, Marktschwärmer-Abholung
  assert.ok(zeitenPruefen('Sa 08:00-12:30,14:00-18:00,08:00-12:00', [seite('Unsere Öffnungszeiten: Montag bis Freitag Samstag 08:00 - 12:30 und 14:00 - 18:00 Uhr 08:00 - 12:00 Uhr Sie wünschen Informationen?')]).includes('mehrere'));
  assert.ok(zeitenPruefen('Su 08:00-19:00', [seite('Öffnungszeiten: Montag: Dienstag: Mittwoch: Donnerstag: Freitag: Samstag: Sonntag: 8:00 - 19:00 Uhr 8:00 - 19:00 Uhr 8:00 - 19:00 Uhr Adresse:')]).includes('mehrere'));
  assert.ok(zeitenPruefen('Th 09:00-18:00; Fr 09:00-17:00,17:00-18:30; Sa 09:00-13:00', [seite('Unsere Ladenöffnungszeiten: Donnerstags: 9:00 bis 18:00 Uhr Freitags: 9:00 bis 17:00 Uhr 17:00 bis 18:30 Uhr Marktschwärmer Samstags: 9:00-13:00 Uhr Sonntags bis Mittwochs: geschlossen')]).includes('mehrere'));
});

test('Endprüfung: eindeutige Blöcke bleiben, auch doppelt auf der Seite', () => {
  // Mattenhof (Stichprobe richtig)
  assert.deepEqual(zeitenPruefen('Fr 11:00-17:00; Sa 09:00-12:00', [seite('Liebe Gäste,\nDer Hofladen hat wie folgt geöffnet:\nFreitag: 11:00 Uhr - 17:00 Uhr\nSamstag: 09:00 Uhr - 12:00 Uhr\nWir freuen uns auf Ihren Besuch!\nSusanne und Berthold Schätzle')]), []);
  // Bioladen Badbergen: derselbe Block in Inhalt und Fuß
  assert.deepEqual(zeitenPruefen('Mo-Tu 09:00-14:00; We 09:00-18:00; Th-Fr 09:00-14:00', [seite('Unsere Öffnungszeiten:\nMo, Di ,Do ,Fr : 9:00 bis 14:00 Uhr\nMi : 9:00 bis 18:00 Uhr\nGesunde, regionale, bio und Demeter Produkte. Wir freuen uns auf Sie in unserem kleinen Laden mitten im Ort.\nE-Mail: info@example.de\nÖffnungszeiten :\nMo, Di ,Do ,Fr : 9:00 bis 14:00 Uhr\nMi : 9:00 bis 18:00 Uhr')]), []);
  // Sonn- und Feiertage geschlossen ist kein Vorbehalt; „außerhalb der Öffnungszeiten … telefonisch“ auch nicht
  assert.deepEqual(zeitenPruefen('Mo-Fr 08:00-18:00', [seite('Öffnungszeiten\nMo - Fr 8 - 18 Uhr\nSonn- und Feiertage geschlossen\nAußerhalb der Öffnungszeiten nehmen wir gerne telefonisch Bestellungen entgegen.')]), []);
  // „Landwirtschaft“ ist kein Gastbetrieb
  assert.deepEqual(zeitenPruefen('Sa 09:00-12:00', [seite('Unsere Landwirtschaft\nÖffnungszeiten Hofladen: Sa 9 - 12 Uhr')]), []);
});

test('Gesamtauswertung: verworfene Zeiten mit Grund, Rohtext für spätere Prüfung', () => {
  const html = `<title>Hof Maier</title>${FUELL}<h2>Öffnungszeiten</h2><p>Fr 14-18 Uhr</p><p>Sa 9-12 Uhr</p><p>und nach Vereinbarung</p><p>Hauptstr. 1, 12345 Musterdorf</p>`;
  const r = auswerten({ name: 'Hofladen Maier', plz: '12345', typ: 'hofladen' }, [{ url: 'https://www.hof-maier.de/', html }]);
  assert.equal(r.felder.oeffnungszeiten, undefined);
  assert.deepEqual(r.zeitenVerworfen, ['vorbehalt']);
  assert.equal(r.zeitenRoh.length, 1);
  assert.match(r.zeitenRoh[0].text, /Fr 14-18 Uhr Sa 9-12 Uhr und nach Vereinbarung/);
  assert.ok(r.zeitenRoh[0].text.length <= 1500);
});

test('Stichprobe 1.12.2026: Website einer Reittherapie liefert nur ausdrückliche Ladenzeiten', () => {
  const html = `<title>Hof Krützkemper | Therapeutisches Reiten</title>${FUELL}<p>Hofladen mit Eiern und Kartoffeln vom Hof.</p><h2>Öffnungszeiten</h2><p>MO 09:00 - 19:00 Uhr</p><p>SA 09:00 - 19:00 Uhr</p><p>48161 Münster</p>`;
  const r = auswerten({ name: 'Hofladen Hof Krützkemper', plz: '48161', typ: 'hofladen' }, [{ url: 'https://www.pferde-die-staerken.de/', html }]);
  assert.equal(r.felder.oeffnungszeiten, undefined);
});

test('Stichprobe 1.12.2026 (zweite Runde, Startwert 20261202): Schild-Vorbehalt, fehlender Bindestrich, Tourismusportal', () => {
  const seite = (text) => [{ url: 'https://hof.example/', text }];
  assert.ok(zeitenPruefen('Mo 11:00-18:00; Tu-Fr 10:00-18:00; Sa 10:00-14:00', seite('Öffnungszeiten\nSchaut rein, wir freuen uns auf euch.\nOffen ist, wenn das Schild an der Straße hängt….\nMontag\n11:00 - 18:00\nDienstag\n10:00 - 18:00\nMittwoch\n10:00 - 18:00\nDonnerstag\n10:00 - 18:00\nFreitag\n10:00 - 18:00\nSamstag\n10:00 - 14:00\nSonntag\nGeschlossen')).includes('vorbehalt'));
  // „15:00 18:00“ ohne Bindestrich fiel stillschweigend weg (Mittwochnachmittag fehlte)
  assert.ok(zeitenPruefen('Mo-Tu 09:00-13:00,15:00-18:00; We 09:00-13:00', seite('Montag: 9:00 - 13:00 / 15:00-18:00\nDienstag: 9:00- 13:00 / 15:00- 18:00\nMittwoch: 9:00- 13:00 / 15:00 18:00\nDonnerstag: 9:00- 13:00 / 15:00- 18:00')).includes('mehrere'));
  // Seite der Tourist-Information über den Hof: die Zeiten im Fuß gehören der Tourist-Information
  const html = `<title>Hofladen Seiler</title>${FUELL}<p>Hofladen Seiler mit Eiern und Kartoffeln, 37581 Bad Gandersheim</p><p>E-Mail: tourist@example.de</p><h2>Öffnungszeiten</h2><p>Montag bis Donnerstag: 10:00 - 17:00 Uhr</p><p>Freitag und Samstag: 10:00 - 14:00 Uhr</p>`;
  const r = auswerten({ name: 'Hofladen Seiler', plz: '37581', typ: 'hofladen' }, [{ url: 'https://www.badgandersheim-tourismus.de/poi/hofladen-seiler', html }]);
  assert.equal(r.felder.oeffnungszeiten, undefined);
});
