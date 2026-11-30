// Ratgeber-Artikel (/ratgeber/): eigene Texte. Jeder Artikel verlinkt passende Kategorie- und Ortsseiten.
// Felder: slug, titel, beschreibung, datum (veröffentlicht), geaendert, links (für „Passend dazu“), html (Inhalt ab der Einleitung).
// Optional: icon (Name aus ARTIKEL_ICON in build/themen.mjs), monate (Monate 1–12, in denen der Artikel als „Jetzt aktuell“
// vorn steht – auf /ratgeber/ und auf der Startseite), kurzgesagt (2–4 Sätze für den Kasten „Das Wichtigste in Kürze“).
import { esc } from '../static/helfer.js';
import { ICON } from '../static/karte.js';

// Symbole für die Artikel (Linien-Icons wie in static/karte.js; nur im Build, nicht im Browser-Skript)
const S = (inner) => `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
export const ARTIKEL_ICON = {
  milch: ICON.milch, eier: ICON.eier, markt: ICON.markt, blatt: ICON.blatt, herz: ICON.herz, tanne: ICON.tanne,
  kuerbis: S('<path d="M12 7c-5 0-8 3-8 6.5S7 20 12 20s8-3 8-6.5S17 7 12 7z"/><path d="M12 7c-2.2 2-2.2 11 0 13M12 7c2.2 2 2.2 11 0 13M12 7V4.5"/>'),
  braten: S('<path d="M5 11h14v6a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3z"/><path d="M3 11h18M9.500 8c0-1.200 1-1.200 1-2.500M13.500 8c0-1.200 1-1.200 1-2.500"/>'),
  schnee: S('<path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9"/><path d="M12 6.5 9.8 4.3M12 6.5l2.2-2.2M12 17.5l-2.2 2.2M12 17.5l2.2 2.2"/>'),
  geschenk: S('<rect x="4" y="11" width="16" height="9" rx="1"/><path d="M3 7.5h18V11H3zM12 7.5V20"/><path d="M12 7.5C10.5 4.5 7 4 7 6s2.5 1.500 5 1.500c2.500 0 5 .5 5-1.500s-3.500-1.500-5 1.500z"/>'),
  // seit 30.11.2026
  automat: ICON.automat,
  spargel: S('<path d="M8 21v-9M8 12c-1.300-1.200-1.300-3.200 0-5 1.300 1.800 1.300 3.800 0 5zM12 21V9.500M12 9.500c-1.300-1.200-1.300-3.500 0-5.500 1.300 2 1.300 4.300 0 5.500zM16 21v-9M16 12c-1.300-1.200-1.300-3.200 0-5 1.300 1.800 1.300 3.800 0 5z"/><path d="M5.500 17h13"/>'),
  erdbeere: S('<path d="M12 8c-4 0-6.500 2-6.500 5.500 0 4 4 7.500 6.500 7.500s6.500-3.500 6.500-7.500C18.500 10 16 8 12 8z"/><path d="M12 8V4.500M12 8 8.800 5.800M12 8l3.200-2.200M9.800 13v.01M14.200 13v.01M12 16.500v.01"/>'),
  osterei: S('<path d="M12 3c3.500 0 6 5.200 6 9.500S15.300 21 12 21s-6-4.200-6-8.500S8.500 3 12 3z"/><path d="m6.600 10.500 2.700 2 2.700-2 2.700 2 2.700-2M6.400 16h11.200"/>'),
  kirsche: S('<circle cx="7.500" cy="16.500" r="3.500"/><circle cx="16.500" cy="17" r="3.500"/><path d="M7.500 13c.5-4.500 3.500-7.500 8.500-9M16.500 13.500c.3-4-.1-7.200-.5-9.500M16 4c1.800-.6 3.300-.2 4.500 1-1.500 1-3.200.8-4.500-1z"/>'),
  apfel: S('<path d="M12 8c-2-1.500-6.500-1-6.500 4.500 0 4.500 3 8 5 8 .8 0 1-.4 1.500-.4s.7.400 1.500.400c2 0 5-3.500 5-8C18.500 7 14 6.500 12 8z"/><path d="M12 8c0-2 .8-3.500 2.500-4.500"/>'),
  fleisch: S('<path d="M5 9c0-3 3-5 7-5s8 2.500 8 7c0 5-4 9-9 9-2.500 0-3.500-1.500-3.500-3.500S9 14 7.500 13 5 11.500 5 9z"/><circle cx="13.500" cy="10.500" r="2.200"/>'),
  honig: S('<path d="M7.500 3.500h9v3h-9zM6.500 6.500h11A1.500 1.500 0 0 1 19 8v11a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V8a1.500 1.500 0 0 1 1.500-1.500z"/><path d="m12 10.500 2.800 1.600v3.200L12 16.900l-2.800-1.600v-3.200z"/>'),
  blume: S('<path d="M8 4c1.300 1.200 2.700 1.200 4 0 1.300 1.200 2.700 1.200 4 0v4a4 4 0 0 1-8 0z"/><path d="M12 12v9M12 17.500c-2.800 0-4.500-1.500-5-4M12 19.500c2.800 0 4.500-1.500 5-4"/>'),
  kartoffel: S('<path d="M8 5.500c3.500-2 8-1 10 2.500s1 8.500-3 10.500-8.500 1-10-3 .5-8.500 3-10z"/><path d="M9.500 10v.01M14.500 9v.01M13 14.500v.01M8.500 15v.01"/>'),
};
export const artikelIcon = (a) => ARTIKEL_ICON[a.icon] || ICON.blatt;
// „Jetzt aktuell“: Artikel, deren Monate (Feld monate) den laufenden Monat enthalten
export const istAktuell = (a, monat) => Array.isArray(a.monate) && a.monate.includes(monat);
// Reihenfolge für Übersicht und Startseite: aktuelle zuerst (neueste vorn), dann der Rest in der Reihenfolge der Datei
export const ratgeberSortiert = (monat) => [...RATGEBER.filter((a) => istAktuell(a, monat)).sort((a, b) => b.datum.localeCompare(a.datum)), ...RATGEBER.filter((a) => !istAktuell(a, monat))];
// Lesezeit in Minuten (200 Wörter pro Minute, mindestens 2)
export const lesezeit = (a) => Math.max(2, Math.round(a.html.replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length / 200));
export const ratgeberKarte = (a, monat) => `<li><a href="/ratgeber/${a.slug}/"><span class="rk-icon">${artikelIcon(a)}</span><span class="rk-text">${istAktuell(a, monat) ? '<em>Jetzt aktuell</em>' : ''}<b>${esc(a.titel)}</b><span>${esc(a.beschreibung)}</span></span></a></li>`;

export const RATGEBER = [
  {
    slug: 'rohmilch-milchtankstelle',
    icon: 'milch',
    titel: 'Rohmilch aus der Milchtankstelle: abkochen, abfüllen, aufbewahren',
    seitentitel: 'Rohmilch aus der Milchtankstelle: abkochen & aufbewahren',
    kurz: 'Rohmilch aus der Milchtankstelle',
    beschreibung: 'Was du über Rohmilch aus der Milchtankstelle wissen musst: warum sie abgekocht werden muss, welche Flaschen sich eignen und wie lange sie hält.',
    datum: '2026-11-19',
    links: [['/milchtankstelle/', 'Milchtankstellen in der Nähe'], ['/angebot/milch/', 'Milch vom Hof'], ['/hofladen-automaten/', 'Hofladen-Automaten']],
    html: `<p>An einer Milchtankstelle zapfst du Milch direkt vom Hof – meist frisch vom Morgen- oder Abendmelken. Diese Milch ist <b>Rohmilch</b>: Sie wurde weder erhitzt noch homogenisiert. Das macht sie besonders, verlangt aber ein paar Handgriffe.</p>
<h2>Warum Rohmilch abgekocht werden muss</h2>
<p>Rohmilch kann Keime enthalten, die beim Erhitzen in der Molkerei abgetötet würden. Deshalb steht an jeder Milchtankstelle der Hinweis <b>„Rohmilch, vor dem Verzehr abkochen“</b>. Das gilt besonders für Kinder, Schwangere, ältere und immungeschwächte Menschen. Zum Abkochen erhitzt du die Milch im Topf, bis sie kurz aufwallt, und lässt sie dann abkühlen. Für Kaffee, Kakao oder zum Backen, wo die Milch ohnehin erhitzt wird, reicht das mit.</p>
<h2>Die richtige Flasche</h2>
<p>Am besten eignen sich Glasflaschen mit weiter Öffnung und Schraub- oder Bügelverschluss. Viele Milchtankstellen haben einen kleinen Automaten mit Flaschen daneben. Spül die Flasche nach dem Gebrauch heiß aus und lass sie offen trocknen. Plastikflaschen von Getränken sind weniger geeignet, weil sie sich schlecht reinigen lassen.</p>
<h2>Kühl transportieren, schnell verbrauchen</h2>
<ul><li>Bring eine Kühltasche mit, wenn du länger unterwegs bist.</li><li>Zu Hause gleich in den Kühlschrank, am besten nach hinten, wo es am kältesten ist.</li><li>Abgekochte Milch hält gekühlt etwa zwei bis drei Tage. Riecht oder schmeckt sie säuerlich, nicht mehr trinken.</li></ul>
<h2>Was die Milch anders macht</h2>
<p>Weil Rohmilch nicht homogenisiert ist, setzt sich oben Rahm ab. Einfach vor dem Eingießen schütteln – oder den Rahm abschöpfen und für Kaffee nutzen. Der Fettgehalt schwankt je nach Jahreszeit und Futter, im Sommer schmeckt die Milch oft etwas anders als im Winter.</p>
<h2>Bezahlen und Öffnungszeiten</h2>
<p>Die meisten Milchtankstellen sind rund um die Uhr oder bis zum Abend geöffnet und nehmen Münzen, manche auch Scheine oder Karte. Ob eine Milchtankstelle gerade offen ist, siehst du in unserer Liste mit „jetzt geöffnet“.</p>`,
  },
  {
    slug: 'eier-vom-automaten',
    icon: 'eier',
    titel: 'Eier vom Automaten und ab Hof: Kennzeichnung, Frische, Lagerung',
    seitentitel: 'Eier vom Automaten: Kennzeichnung, Frische, Lagerung',
    kurz: 'Eier vom Automaten',
    beschreibung: 'Was der Stempel auf dem Ei bedeutet, woran du frische Eier erkennst und wie du Eier vom Automaten oder Hofladen richtig lagerst.',
    datum: '2026-11-19',
    links: [['/eierautomat/', 'Eierautomaten in der Nähe'], ['/angebot/eier/', 'Eier vom Hof'], ['/sonntags-geoeffnet/', 'Sonntags geöffnet']],
    html: `<p>Eierautomaten stehen oft direkt am Hof oder an der Straße davor. Die Eier sind meist nur wenige Tage alt – frischer bekommst du sie kaum.</p>
<h2>Was der Stempel bedeutet</h2>
<p>Auf vielen Eiern steht ein Erzeugercode wie <b>1-DE-0312345</b>. Die erste Ziffer verrät die Haltung: <b>0</b> steht für ökologische Haltung (Bio), <b>1</b> für Freilandhaltung, <b>2</b> für Bodenhaltung und <b>3</b> für Käfighaltung (in Deutschland als Kleingruppenhaltung). Danach folgen das Land (DE) und die Nummer des Betriebs mit Bundesland und Stall.</p>
<p>Verkauft ein Hof seine Eier direkt an dich, kann der Stempel fehlen – etwa bei kleinen Betrieben, die nur ab Hof verkaufen. Dann sollten Hof und Haltungsform am Automaten angegeben sein. Frag ruhig nach, wie die Hühner leben; die meisten Betriebe erzählen gern davon.</p>
<h2>So erkennst du frische Eier</h2>
<ul><li><b>Wasserprobe:</b> Ein frisches Ei bleibt in einem Glas Wasser am Boden liegen. Stellt es sich auf, ist es älter; schwimmt es, lieber nicht mehr essen.</li><li><b>Aufschlagen:</b> Beim frischen Ei ist das Eigelb hoch gewölbt und das Eiklar fest.</li><li><b>Datum:</b> Steht ein Mindesthaltbarkeitsdatum auf der Packung, liegt es 28 Tage nach dem Legen.</li></ul>
<h2>Richtig lagern</h2>
<p>Im Kühlschrank halten Eier am längsten, am besten in der Packung, damit sie keine Gerüche annehmen. Ungewaschene Eier haben eine natürliche Schutzschicht – deshalb Eier erst kurz vor dem Gebrauch abwischen, nicht waschen. Für Rezepte mit rohen Eiern, etwa Tiramisu oder Mayonnaise, nur ganz frische Eier nehmen.</p>
<h2>Tipps für den Automaten</h2>
<p>Viele Eierautomaten sind auch sonntags und abends erreichbar. Nimm einen eigenen Eierkarton mit – manche Höfe freuen sich darüber und verwenden ihn wieder. Wenn der Automat leer ist, hilft oft ein Blick auf den Zettel am Gerät: Dort steht, wann wieder aufgefüllt wird.</p>`,
  },
  {
    slug: 'hofladen-wochenmarkt-solawi',
    icon: 'markt',
    titel: 'Hofladen, Wochenmarkt oder Solawi: Was passt zu dir?',
    kurz: 'Hofladen, Wochenmarkt oder Solawi?',
    beschreibung: 'Drei Wege zu Lebensmitteln aus der Region im Vergleich: Hofladen, Wochenmarkt und Solidarische Landwirtschaft – mit Vor- und Nachteilen.',
    datum: '2026-11-19',
    links: [['/wochenmaerkte/', 'Wochenmärkte'], ['/solawi/', 'Solawis'], ['/karte/', 'Hofläden auf der Karte']],
    html: `<p>Wer regional einkaufen möchte, hat mehrere Möglichkeiten. Sie unterscheiden sich darin, wie flexibel du bist, wie nah du am Hof bist und wie viel Planung nötig ist.</p>
<h2>Hofladen und Hofautomat</h2>
<p>Im Hofladen kaufst du direkt beim Betrieb, oft mit Blick auf Felder und Ställe. Das Angebot ist saisonal und hängt davon ab, was der Hof selbst erzeugt – viele ergänzen es mit Produkten von Nachbarhöfen. Hofautomaten wie Regiomaten, Eierautomaten und Milchtankstellen haben oft länger geöffnet, manche rund um die Uhr.</p>
<p><b>Gut für dich, wenn</b> du gern einen festen Hof in der Nähe hast, spontan einkaufen möchtest und wissen willst, wo dein Essen herkommt.</p>
<h2>Wochenmarkt</h2>
<p>Auf dem Wochenmarkt findest du viele Anbieter an einem Ort: Gemüse, Obst, Käse, Fleisch, Brot und Blumen. Nicht jeder Stand ist ein Erzeuger – manche sind Händler. Ein Schild „aus eigenem Anbau“ oder ein Gespräch am Stand schafft Klarheit.</p>
<p><b>Gut für dich, wenn</b> du alles in einem Weg erledigen möchtest und gern vergleichst. Die Markttage stehen bei jedem Markt in unserer Liste.</p>
<h2>Solidarische Landwirtschaft (Solawi)</h2>
<p>Bei einer Solawi zahlen Mitglieder einen festen Monatsbeitrag und teilen sich dafür die Ernte eines Hofs. Du bekommst jede Woche einen Anteil, meist Gemüse, manchmal auch Brot, Eier oder Milch. Dafür trägst du das Risiko mit: In einem schlechten Jahr ist der Anteil kleiner.</p>
<p><b>Gut für dich, wenn</b> du regelmäßig kochst, dich auf saisonale Überraschungen freust und einen Hof dauerhaft unterstützen möchtest. Viele Solawis haben Wartelisten – frag früh im Jahr nach.</p>
<h2>Kurz verglichen</h2>
<table><thead><tr><th scope="col"></th><th scope="col">Hofladen</th><th scope="col">Wochenmarkt</th><th scope="col">Solawi</th></tr></thead><tbody>
<tr><th scope="row">Flexibilität</th><td>hoch</td><td>an Markttagen</td><td>feste Abholtage</td></tr>
<tr><th scope="row">Auswahl</th><td>je nach Hof</td><td>groß</td><td>was gerade wächst</td></tr>
<tr><th scope="row">Bindung</th><td>keine</td><td>keine</td><td>Mitgliedschaft, oft ein Jahr</td></tr></tbody></table>`,
  },
  {
    slug: 'bio-siegel-erklaert',
    icon: 'blatt',
    titel: 'Bio-Siegel erklärt: EU-Bio, Bioland, Demeter, Naturland & Co.',
    kurz: 'Bio-Siegel erklärt',
    beschreibung: 'Was das EU-Bio-Logo garantiert, was die Anbauverbände wie Bioland, Demeter und Naturland zusätzlich verlangen und worauf du im Hofladen achten kannst.',
    datum: '2026-11-19',
    links: [['/bio-hofladen/', 'Bio-Hofläden'], ['/angebot/', 'Angebot vom Hof'], ['/solawi/', 'Solawis']],
    html: `<p>„Bio“ und „Öko“ sind in der EU geschützte Begriffe. Wer Lebensmittel so bezeichnet, muss nach der EU-Öko-Verordnung arbeiten und wird regelmäßig kontrolliert. Darüber hinaus gibt es Anbauverbände mit eigenen, strengeren Regeln.</p>
<h2>EU-Bio-Logo</h2>
<p>Das grüne Blatt aus Sternen ist auf verpackten Bio-Lebensmitteln aus der EU Pflicht. Daneben steht die Nummer der Kontrollstelle, in Deutschland etwa <b>DE-ÖKO-006</b>. Das Logo steht unter anderem für: keine chemisch-synthetischen Pflanzenschutzmittel, keine Gentechnik, mehr Platz und Auslauf für Tiere und überwiegend Bio-Futter.</p>
<p>Das sechseckige deutsche Bio-Siegel steht für dieselben Regeln und wird freiwillig zusätzlich verwendet.</p>
<h2>Anbauverbände</h2>
<p>Verbände wie <b>Bioland</b>, <b>Demeter</b>, <b>Naturland</b>, <b>Biopark</b>, <b>Gäa</b>, <b>Biokreis</b> oder <b>Ecoland</b> gehen in vielen Punkten weiter als die EU-Regeln. Typisch sind:</p>
<ul><li>der ganze Betrieb muss ökologisch wirtschaften, nicht nur ein Teil,</li><li>weniger Tiere pro Fläche und strengere Regeln für Futter und Dünger,</li><li>weniger erlaubte Zusatzstoffe bei verarbeiteten Lebensmitteln.</li></ul>
<p>Demeter arbeitet zusätzlich biodynamisch, etwa mit eigenen Präparaten für Boden und Kompost. Ecovin ist der Verband für ökologischen Weinbau.</p>
<h2>Bio im Hofladen</h2>
<p>Lose Ware im Hofladen trägt oft kein Logo. Ein Bio-Betrieb hat trotzdem ein Zertifikat seiner Kontrollstelle und zeigt es auf Nachfrage. Bei uns steht ein Verband nur dann an einem Hof, wenn er im Eintrag genannt ist – maßgeblich ist das Siegel auf der Ware oder das Zertifikat.</p>
<h2>Nicht bio, aber regional</h2>
<p>Viele kleine Höfe wirtschaften naturnah, ohne zertifiziert zu sein – die Kontrolle kostet Geld und Zeit. Frag nach, wie die Tiere gehalten und die Felder bewirtschaftet werden. Ehrliche Antworten sind oft aussagekräftiger als ein Etikett.</p>`,
  },
  {
    slug: 'einkaufen-mit-kindern',
    icon: 'herz',
    titel: 'Hofladen mit Kindern: Ausflugstipps für Familien',
    kurz: 'Hofladen mit Kindern',
    beschreibung: 'Tiere anschauen, selbst pflücken, Eier aus dem Automaten ziehen: Wie der Einkauf auf dem Hof zum Ausflug für die ganze Familie wird.',
    datum: '2026-11-19',
    links: [['/selbstpfluecken/', 'Selbstpflücken'], ['/hofcafe/', 'Hofcafés'], ['/veranstaltungen/', 'Hoffeste und Termine']],
    html: `<p>Für Kinder ist ein Hof ein Abenteuer: Hühner, Kühe, Traktoren und Felder, auf denen man sieht, wo das Essen wächst. Mit ein bisschen Planung wird aus dem Einkauf ein Ausflug.</p>
<h2>Gute Ziele für Familien</h2>
<ul><li><b>Selbstpflücken:</b> Erdbeeren im Juni, Himbeeren und Blumen im Sommer, Äpfel und Kürbisse im Herbst. Kinder lieben es, ihre eigene Schale zu füllen.</li><li><b>Hofcafés:</b> Kuchen nach dem Spaziergang, oft mit Spielecke oder Tieren in Sichtweite.</li><li><b>Hoffeste:</b> Viele Höfe laden zum Tag des offenen Hofes, zu Erntefesten oder Weihnachtsmärkten ein.</li><li><b>Automaten:</b> Eier oder Milch selbst aus dem Automaten zu ziehen, ist für Kleine ein Erlebnis.</li></ul>
<p>Bei vielen Einträgen steht unter „Vor Ort“, ob es Spielplatz, Tiere zum Anschauen, Sitzplätze oder ein Hofcafé gibt. In Listen hilft der Filter „Ausflug mit Kindern“.</p>
<h2>Ein paar Regeln auf dem Hof</h2>
<ul><li>Tiere nur streicheln oder füttern, wenn es ausdrücklich erlaubt ist.</li><li>Abstand zu Maschinen und Fahrzeugen halten, auch wenn sie stillstehen.</li><li>Auf Feldern auf den Wegen bleiben, beim Selbstpflücken nur in den freigegebenen Reihen.</li><li>Nach dem Besuch im Stall Hände waschen.</li></ul>
<h2>Was du mitnehmen solltest</h2>
<p>Feste Schuhe, Kühltasche, Körbe oder Schalen zum Pflücken und etwas Kleingeld für Automaten und Kasse des Vertrauens. Manche Höfe nehmen inzwischen Karte – bei uns steht es, wenn bekannt, unter „Bezahlen“.</p>`,
  },
  {
    slug: 'spargelzeit',
    icon: 'spargel', monate: [3, 4, 5, 6],
    titel: 'Spargelzeit: Wann es losgeht und woran du frischen Spargel erkennst',
    seitentitel: 'Spargelzeit: Beginn, Ende und frischen Spargel erkennen',
    kurz: 'Spargelzeit',
    beschreibung: 'Spargel vom Hof: wann die Saison je nach Region beginnt, warum sie am 24. Juni endet, woran du frische Stangen erkennst und wie du Spargel lagerst.',
    datum: '2026-11-19', geaendert: '2026-11-30',
    kurzgesagt: ['Heimischer Spargel kommt ab Ende März oder April, zuerst aus warmen Lagen und von Feldern unter Folie.', 'Die Saison endet traditionell am 24. Juni, dem Johannistag – danach erholen sich die Pflanzen.', 'Frische Stangen quietschen beim Aneinanderreiben und haben helle, saftige Schnittenden. In zwei bis drei Tagen essen.'],
    links: [['/saisonkalender/spargel/', 'Spargel im Saisonkalender'], ['/angebot/gemuese/', 'Gemüse vom Hof'], ['/saisonkalender/rhabarber/', 'Rhabarber im Saisonkalender'], ['/saisonkalender/', 'Saisonkalender']],
    html: `<p>Kaum ein Gemüse wird so sehnsüchtig erwartet wie Spargel. Direkt vom Hof oder vom Stand am Feld ist er am frischesten – oft am selben Morgen gestochen.</p>
<h2>Wann beginnt die Saison?</h2>
<p>Spargel treibt aus, sobald der Boden warm genug ist. Deshalb gibt es keinen festen Starttag, sondern ein Gefälle von Süd nach Nord und von leichten zu schweren Böden:</p>
<ul><li><b>Unter Folie:</b> Schwarze Folie und Folientunnel wärmen den Damm. Von solchen Feldern kommt der erste heimische Spargel ab Ende März.</li><li><b>Warme Lagen:</b> Am Oberrhein, in der Pfalz und in Südhessen beginnt die Ernte in der Regel zuerst.</li><li><b>Norden und Osten:</b> In Niedersachsen, Brandenburg oder Schleswig-Holstein geht es meist etwas später los, im Freiland ohne Folie im Lauf des Aprils.</li><li><b>Beheizte Felder:</b> Vereinzelt wird schon ab Ende Februar gestochen. Das Heizen kostet allerdings viel Energie.</li></ul>
<p>Ein kalter März verschiebt alles nach hinten, ein warmes Frühjahr nach vorn. Am zuverlässigsten erfährst du den Start beim Hof selbst.</p>
<h2>Warum am 24. Juni Schluss ist</h2>
<p>Traditionell endet die Saison am <b>Johannistag, dem 24. Juni</b>. Danach lassen die Betriebe die Triebe durchwachsen. Das grüne Kraut sammelt bis zum Herbst Kraft für das nächste Jahr – eine Anlage soll schließlich viele Jahre tragen. Für Rhabarber gilt derselbe Stichtag.</p>
<h2>Frischen Spargel erkennen</h2>
<ul><li>Die Schnittenden sind hell und saftig, nicht bräunlich, eingetrocknet oder hohl.</li><li>Reibt man zwei Stangen aneinander, quietschen sie.</li><li>Die Köpfe sind fest geschlossen, die Stangen glänzen leicht und brechen, statt sich zu biegen.</li><li>Beim Drücken auf das Ende tritt etwas Saft aus.</li></ul>
<p>Feste Handelsklassen sind nicht mehr vorgeschrieben. Viele Höfe sortieren trotzdem nach Dicke und Wuchs. Krumme, dünne oder gebrochene Stangen kosten deutlich weniger und schmecken genauso – für Suppe und Salat sind sie ideal.</p>
<h2>Weiß, grün oder violett?</h2>
<table><thead><tr><th>Spargel</th><th>Anbau und Geschmack</th><th>Schälen</th><th>Garzeit</th></tr></thead><tbody>
<tr><td>Weiß</td><td>wächst im Erddamm ohne Licht, mild</td><td>ganz, vom Kopf abwärts</td><td>etwa 15 bis 25 Minuten</td></tr>
<tr><td>Violett</td><td>die Köpfe haben kurz Licht bekommen, etwas kräftiger</td><td>wie weißer</td><td>wie weißer</td></tr>
<tr><td>Grün</td><td>wächst über der Erde, würzig</td><td>nur das untere Drittel</td><td>etwa 10 bis 15 Minuten</td></tr>
</tbody></table>
<h2>Lagern und einfrieren</h2>
<ul><li>Am besten am selben oder nächsten Tag essen. Weißer Spargel hält ungeschält, in ein feuchtes Tuch gewickelt, zwei bis drei Tage im Gemüsefach.</li><li>Grünen Spargel stellst du aufrecht in ein Glas mit etwas Wasser in den Kühlschrank.</li><li>Zum Einfrieren waschen, schälen, die Enden abschneiden und roh einfrieren, ohne zu blanchieren. Später kommen die gefrorenen Stangen direkt ins kochende Wasser.</li><li>Viele Höfe schälen den Spargel auf Wunsch gleich mit. Geschälte Stangen solltest du noch am selben Tag kochen.</li></ul>
<p>Ob ein Hof in deiner Nähe schon Spargel hat, siehst du an den Neuigkeiten der Betriebe („Spargel ist da!“) und im Saisonkalender.</p>`,
  },
  {
    slug: 'kuerbis-vom-hof',
    icon: 'kuerbis', monate: [9, 10],
    titel: 'Kürbis vom Hof: Sorten, Lagerung und Selbstbedienung',
    kurz: 'Kürbis vom Hof',
    beschreibung: 'Hokkaido, Butternut oder Zierkürbis: welche Kürbisse es ab Hof gibt, wie du gute Kürbisse erkennst und wie lange sie halten.',
    datum: '2026-11-19',
    links: [['/saisonkalender/kuerbis/', 'Kürbis im Saisonkalender'], ['/angebot/gemuese/', 'Gemüse vom Hof'], ['/selbstpfluecken/', 'Selbstpflücken']],
    html: `<p>Im Herbst stehen an vielen Höfen Kürbisse zur Selbstbedienung am Straßenrand – mit Kasse des Vertrauens. Die Saison läuft von etwa September bis in den November.</p>
<h2>Beliebte Sorten</h2>
<ul><li><b>Hokkaido:</b> orange, klein, die Schale kann mitgegessen werden. Ideal für Suppe und Ofengemüse.</li><li><b>Butternut:</b> birnenförmig, nussiges Aroma, wenig Kerne. Schale vorher entfernen.</li><li><b>Muskatkürbis:</b> groß und gerippt, sehr aromatisch, wird oft in Stücken verkauft.</li><li><b>Spaghettikürbis:</b> das Fruchtfleisch zerfällt nach dem Garen in Fäden.</li><li><b>Zierkürbisse:</b> nur zur Deko – nicht essen, sie können Bitterstoffe enthalten.</li></ul>
<h2>Einen guten Kürbis erkennen</h2>
<p>Ein reifer Kürbis klingt beim Klopfen hohl, hat einen festen, verholzten Stiel und eine Schale ohne weiche Stellen. Kauf Kürbisse am besten mit Stiel – ohne ihn halten sie kürzer.</p>
<h2>Lagerung</h2>
<p>Ganze Kürbisse halten kühl, trocken und luftig gelagert mehrere Wochen bis Monate, etwa im Keller oder Flur. Angeschnittene Stücke in Folie im Kühlschrank aufbewahren und in wenigen Tagen verbrauchen.</p>
<h2>Bitter? Nicht essen</h2>
<p>Schmeckt ein Speisekürbis bitter, kann er Cucurbitacine enthalten – dann nicht essen. Das kommt bei gekauften Speisekürbissen selten vor, eher bei selbst gezogenen Pflanzen, die sich mit Zierkürbissen gekreuzt haben.</p>`,
  },
  {
    slug: 'weihnachtsbaum-vom-hof',
    icon: 'tanne', monate: [11, 12],
    titel: 'Weihnachtsbaum vom Hof: frisch geschlagen, länger schön',
    kurz: 'Weihnachtsbaum vom Hof',
    beschreibung: 'Warum ein Weihnachtsbaum vom Hof länger hält, welche Sorten es gibt und wie du deinen Baum bis Neujahr frisch hältst.',
    datum: '2026-11-19',
    links: [['/weihnachtsbaum-vom-hof/', 'Weihnachtsbäume vom Hof'], ['/veranstaltungen/', 'Weihnachtsmärkte am Hof'], ['/saisonkalender/', 'Saisonkalender']],
    html: `<p>Viele Höfe verkaufen im Dezember Weihnachtsbäume aus eigenen Kulturen – manche lassen dich den Baum sogar selbst aussuchen und schlagen. Weil er nicht wochenlang transportiert und gelagert wurde, nadelt er deutlich später.</p>
<h2>Welche Sorte?</h2>
<ul><li><b>Nordmanntanne:</b> der Klassiker, weiche Nadeln, hält sehr lange.</li><li><b>Blaufichte:</b> bläuliche, stechende Nadeln, kräftiger Duft, stabile Äste für schweren Schmuck.</li><li><b>Rotfichte:</b> günstig und duftend, nadelt aber früher.</li><li><b>Nobilistanne:</b> silbrig-blau, sehr haltbar, eher selten.</li></ul>
<h2>Frische prüfen</h2>
<p>Ein frischer Baum hat eine helle, feuchte Schnittfläche. Streich gegen die Wuchsrichtung über einen Zweig: Fallen kaum Nadeln ab, ist er frisch. Beim Selberschlagen weißt du es ohnehin.</p>
<h2>So bleibt er bis Neujahr schön</h2>
<ul><li>Bis zum Aufstellen draußen oder im kühlen Treppenhaus lagern, das Netz erst kurz vorher entfernen.</li><li>Vor dem Aufstellen ein paar Zentimeter vom Stamm absägen.</li><li>Einen Ständer mit Wasserbehälter verwenden und täglich nachfüllen.</li><li>Nicht direkt neben die Heizung stellen.</li></ul>
<p>Viele Höfe verbinden den Baumverkauf mit Glühwein, Feuerschalen oder einem kleinen Weihnachtsmarkt – schau bei den Veranstaltungen nach.</p>`,
  },
  {
    slug: 'weihnachtsgans-vom-hof',
    icon: 'braten', monate: [11, 12],
    titel: 'Weihnachtsgans und Ente vom Hof: rechtzeitig bestellen, richtig lagern',
    seitentitel: 'Weihnachtsgans & Ente vom Hof: bestellen und lagern',
    kurz: 'Weihnachtsgans und Ente vom Hof',
    beschreibung: 'Gans, Ente oder Pute direkt vom Hof: wann du bestellen solltest, wie viel du pro Person brauchst und wie du frisches Geflügel bis zum Fest lagerst.',
    datum: '2026-11-28',
    kurzgesagt: ['Früh bestellen: Viele Höfe nehmen Vorbestellungen schon ab Herbst an, kurz vor Weihnachten ist oft alles vergeben.', 'Faustregel für die Menge: bei Gans und Ente rund 600 bis 700 Gramm Rohgewicht pro Person.', 'Frisches Geflügel gehört an die kälteste Stelle im Kühlschrank und sollte innerhalb weniger Tage in den Ofen.'],
    links: [['/angebot/gefluegel/', 'Geflügel vom Hof'], ['/angebot/wild/', 'Wild vom Hof und vom Jäger'], ['/angebot/fleisch/', 'Fleisch und Wurst vom Hof'], ['/weihnachtsbaum-vom-hof/', 'Weihnachtsbäume vom Hof']],
    html: `<p>Zu Sankt Martin und zu Weihnachten haben Gänse und Enten Hochsaison. Viele Höfe ziehen ihre Tiere über den Sommer auf der Weide groß und schlachten erst kurz vor dem Fest. Die Zahl der Tiere steht schon im Frühjahr fest – wer zu spät fragt, geht leer aus.</p>
<h2>Wann bestellen?</h2>
<p>Am besten, sobald du weißt, wie viele Gäste kommen. Viele Betriebe führen ab Oktober oder November eine Bestellliste, manche schon früher. Ruf an oder frag im Hofladen nach und kläre gleich drei Dinge: das gewünschte Gewicht, den Abholtag und ob das Tier frisch oder gefroren übergeben wird. Die Abholung liegt meist in den letzten Tagen vor Heiligabend – oft nur zu festen Zeiten.</p>
<h2>Wie viel pro Person?</h2>
<table><thead><tr><th>Geflügel</th><th>übliches Gewicht</th><th>reicht für</th></tr></thead><tbody>
<tr><td>Gans</td><td>4 bis 5,5 kg</td><td>6 bis 8 Personen</td></tr>
<tr><td>Ente</td><td>2 bis 3 kg</td><td>3 bis 4 Personen</td></tr>
<tr><td>Pute (ganze)</td><td>5 bis 8 kg</td><td>10 und mehr Personen</td></tr>
</tbody></table>
<p>Gans und Ente haben viel Fett und Knochen, deshalb rechnest du mit rund 600 bis 700 Gramm Rohgewicht pro Person. Mit Klößen, Rotkohl und Soße wird davon jeder satt. Für kleine Runden sind Keulen oder eine halbe Gans eine gute Lösung – frag danach, viele Höfe teilen auf Wunsch.</p>
<h2>Fragen, die sich lohnen</h2>
<ul><li><b>Haltung:</b> Laufen die Tiere auf der Weide? Gänse sind Weidetiere und fressen vor allem Gras.</li><li><b>Futter:</b> Kommt das Getreide vom eigenen Hof?</li><li><b>Alter:</b> Langsam gewachsene Tiere haben festeres, aromatischeres Fleisch.</li><li><b>Innereien:</b> Herz, Magen und Leber sind die Grundlage für eine gute Soße – sag dazu, ob du sie mitnehmen möchtest.</li></ul>
<h2>Frisch lagern und sicher zubereiten</h2>
<ul><li>Frisches Geflügel nach dem Abholen sofort kühlen: unterstes Fach über dem Gemüsefach, bei höchstens 4 Grad. Innerhalb von zwei bis drei Tagen zubereiten.</li><li>Gefrorenes Geflügel langsam im Kühlschrank auftauen. Eine Gans braucht dafür gut einen Tag, oft länger. Das Auftauwasser weggießen, es soll nicht mit anderen Lebensmitteln in Berührung kommen.</li><li>Rohes Geflügel nicht abwaschen – Spritzer verteilen Keime in der Küche. Brett, Messer und Hände danach gründlich mit heißem Wasser und Spülmittel reinigen.</li><li>Immer durchgaren: Das Fleisch ist fertig, wenn an der dicksten Stelle klarer Saft austritt. Mit Bratenthermometer sind mindestens 70 Grad im Kern das Ziel.</li></ul>
<h2>Wild als Alternative</h2>
<p>Im Spätherbst und Winter gibt es bei Jägern, Forstbetrieben und manchen Hofläden Reh, Hirsch und Wildschwein aus der Region – als Keule, Rücken oder Gulasch, oft auch als Wurst und Schinken. Auch hier gilt: früh fragen, denn die Mengen sind begrenzt.</p>`,
  },
  {
    slug: 'wintergemuese-vom-hof',
    icon: 'schnee', monate: [11, 12, 1, 2],
    titel: 'Wintergemüse vom Hof: was es jetzt gibt und wie du es lagerst',
    seitentitel: 'Wintergemüse vom Hof: was es gibt, wie du es lagerst',
    kurz: 'Wintergemüse vom Hof',
    beschreibung: 'Grünkohl, Rosenkohl, Feldsalat, Pastinaken und Lagergemüse: was Hofläden im Winter anbieten und wie Kohl, Wurzeln und Kartoffeln lange frisch bleiben.',
    datum: '2026-11-28',
    kurzgesagt: ['Frisch vom Feld kommen im Winter vor allem Grünkohl, Rosenkohl, Porree, Feldsalat und Wurzelgemüse.', 'Aus dem Lager gibt es Kartoffeln, Möhren, Rote Bete, Kohlköpfe, Zwiebeln und Äpfel – oft bis ins Frühjahr.', 'Kühl, dunkel und nicht zu trocken lagern; Kartoffeln und Äpfel getrennt.'],
    links: [['/saisonkalender/', 'Saisonkalender für Obst und Gemüse'], ['/angebot/gemuese/', 'Gemüse vom Hof'], ['/angebot/kartoffeln/', 'Kartoffeln vom Hof'], ['/angebot/obst/', 'Obst vom Hof']],
    html: `<p>Auch zwischen November und Februar ist der Hofladen nicht leer. Ein Teil des Gemüses steht noch auf dem Feld und verträgt Frost, der andere Teil kommt aus dem Lager. Beides ist regional – und hat oft kürzere Wege hinter sich als jede Tomate im Winter.</p>
<h2>Frisch vom Feld</h2>
<ul><li><b>Grünkohl:</b> Ernte vom Spätherbst bis in den Februar. Kälte macht ihn milder, weil die Pflanze dann mehr Zucker einlagert.</li><li><b>Rosenkohl:</b> von Oktober bis in den Winter. Kleine, feste Röschen sind am zartesten.</li><li><b>Porree und Wirsing:</b> stehen den Winter über auf dem Feld und werden nach Bedarf geerntet.</li><li><b>Feldsalat:</b> der klassische Wintersalat, im Freiland und im ungeheizten Folientunnel.</li><li><b>Pastinaken, Schwarzwurzeln, Topinambur:</b> bleiben im Boden, solange er nicht durchgefroren ist.</li></ul>
<h2>Aus dem Lager</h2>
<p>Kartoffeln, Möhren, Rote Bete, Sellerie, Weiß- und Rotkohl, Zwiebeln und Kürbisse werden im Herbst geerntet und kühl eingelagert. Gute Lagerware erkennst du daran, dass sie fest ist und nicht schrumpelt. Äpfel und Birnen aus dem Kühllager gibt es bei vielen Obsthöfen bis weit ins Frühjahr; Chicorée wird im Winter im Dunkeln getrieben.</p>
<h2>So lagerst du zu Hause</h2>
<table><thead><tr><th>Gemüse</th><th>Lagerort</th><th>hält etwa</th></tr></thead><tbody>
<tr><td>Kartoffeln</td><td>dunkel, kühl, luftig (Keller, 4 bis 8 Grad)</td><td>mehrere Wochen</td></tr>
<tr><td>Möhren, Rote Bete, Pastinaken</td><td>Gemüsefach, ohne Grün, in ein feuchtes Tuch gewickelt</td><td>2 bis 3 Wochen</td></tr>
<tr><td>Weiß- und Rotkohl</td><td>kühl, am Stück</td><td>mehrere Wochen</td></tr>
<tr><td>Grünkohl, Rosenkohl</td><td>Gemüsefach</td><td>einige Tage</td></tr>
<tr><td>Feldsalat</td><td>Gemüsefach, locker in einer Dose</td><td>2 bis 3 Tage</td></tr>
<tr><td>Zwiebeln, Kürbis</td><td>trocken und luftig, nicht im Kühlschrank</td><td>mehrere Wochen</td></tr>
</tbody></table>
<ul><li>Kartoffeln nicht neben Äpfeln lagern: Äpfel geben ein Reifegas ab, das Kartoffeln schneller keimen lässt.</li><li>Grüne Stellen und Keime an Kartoffeln großzügig wegschneiden.</li><li>Erde am Wurzelgemüse erst kurz vor dem Kochen abwaschen – sie schützt vor dem Austrocknen.</li></ul>
<h2>Tipp für den Einkauf</h2>
<p>Viele Höfe verkaufen Kartoffeln, Möhren und Äpfel im Winter auch im größeren Gebinde. Das lohnt sich, wenn du einen kühlen Keller hast. Frag nach der Sorte: Für Suppe und Püree eignen sich mehlige, für Salat und Bratkartoffeln festkochende Kartoffeln.</p>`,
  },
  {
    slug: 'geschenke-aus-dem-hofladen',
    icon: 'geschenk', monate: [11, 12],
    titel: 'Geschenke aus dem Hofladen: Präsentkorb selbst zusammenstellen',
    seitentitel: 'Geschenke aus dem Hofladen: Präsentkorb mit Regionalem',
    kurz: 'Geschenke aus dem Hofladen',
    beschreibung: 'Honig, Marmelade, Saft, Wurst im Glas oder ein Gutschein: Ideen für Geschenke aus dem Hofladen und worauf du bei Haltbarkeit und Transport achtest.',
    datum: '2026-11-28',
    kurzgesagt: ['Haltbares zuerst: Honig, Marmelade, Säfte, Nudeln und Wurst im Glas kannst du Wochen vorher kaufen.', 'Frisches wie Käse, Eier oder Räucherfisch erst kurz vor dem Verschenken dazulegen.', 'Viele Hofläden packen Präsentkörbe auf Bestellung – ein Anruf ein bis zwei Wochen vorher genügt meist.'],
    links: [['/angebot/honig/', 'Honig vom Imker und vom Hof'], ['/angebot/marmelade/', 'Marmelade und Eingemachtes'], ['/angebot/getraenke/', 'Saft und Wein vom Hof'], ['/angebot/kaese/', 'Käse vom Hof']],
    html: `<p>Ein Korb mit Dingen, die ein paar Kilometer weiter gewachsen und gemacht sind, ist persönlicher als jede Pralinenschachtel – und wird garantiert aufgegessen. Die meisten Hofläden haben dafür mehr im Regal, als man denkt.</p>
<h2>Was sich gut verschenken lässt</h2>
<ul><li><b>Honig:</b> hält sich bei trockener, dunkler Lagerung sehr lange. Schön ist ein Paar aus einem hellen, cremigen und einem dunklen, kräftigen Honig.</li><li><b>Marmelade, Gelee, Chutney:</b> oft aus dem eigenen Obst und in kleinen Gläsern.</li><li><b>Saft, Most, Wein und Liköre:</b> Apfelsaft von der Streuobstwiese, Eierlikör vom Geflügelhof, Wein vom Winzer.</li><li><b>Wurst und Fleisch im Glas:</b> Leberwurst, Sülze oder Gulasch aus der Hofschlachtung halten verschlossen meist mehrere Monate – das Etikett sagt, ob das Glas gekühlt werden muss.</li><li><b>Nudeln, Mehl, Öl:</b> Eiernudeln vom Hühnerhof, Leinöl oder Rapsöl aus der Ölmühle.</li><li><b>Käse:</b> Hartkäse am Stück übersteht einen Tag ohne Kühlung besser als Frischkäse.</li></ul>
<h2>So wird ein Korb daraus</h2>
<ul><li>Fünf bis sieben Teile reichen. Wähle etwas Süßes, etwas Herzhaftes und etwas zu trinken.</li><li>Ein Thema hilft: Frühstück (Honig, Marmelade, Saft, Eier), Brotzeit (Wurst, Käse, Senf, Brot) oder Kochen (Nudeln, Öl, Soße im Glas).</li><li>Statt Folie: ein Spankorb, eine Holzkiste oder ein Geschirrtuch – das lässt sich weiterverwenden.</li><li>Holzwolle, Heu oder Stroh polstern Gläser beim Transport.</li></ul>
<h2>Haltbarkeit und Kühlung</h2>
<p>Schau auf jedes Etikett: Auch selbst gemachte Ware trägt ein Mindesthaltbarkeitsdatum. Kühlpflichtiges wie Frischkäse, Räucherfisch oder frische Wurst kommt erst am Tag des Verschenkens in den Korb – und der Beschenkte sollte wissen, dass es in den Kühlschrank gehört. Bei Likör und Wein an das Alter der Beschenkten denken.</p>
<h2>Wenn es schnell gehen muss</h2>
<p>Viele Höfe bieten Gutscheine an oder stellen fertige Körbe in verschiedenen Preisstufen zusammen. Und wer an einem Sonntag noch etwas braucht: An Regiomaten und Hofautomaten gibt es Honig, Wurst im Glas und Nudeln oft rund um die Uhr.</p>`,
  },
  {
    slug: 'erdbeeren-selbst-pfluecken',
    icon: 'erdbeere', monate: [4, 5, 6, 7],
    titel: 'Erdbeeren selbst pflücken: Saison, Regeln auf dem Feld, Lagerung',
    seitentitel: 'Erdbeeren selbst pflücken: Saison, Regeln, Lagerung',
    kurz: 'Erdbeeren selbst pflücken',
    beschreibung: 'Wann die Erdbeerfelder öffnen, was du mitbringst, welche Regeln auf dem Feld gelten und wie die Früchte zu Hause ein bis zwei Tage frisch bleiben.',
    datum: '2026-11-30',
    kurzgesagt: ['Im Freiland reifen heimische Erdbeeren etwa von Mitte Mai bis Ende Juli. Die beste Zeit zum Pflücken ist der Vormittag.', 'Mit Stiel und Kelchblättern pflücken, flach in den Korb legen und nicht in der Sonne stehen lassen.', 'Erdbeeren reifen nicht nach: ungewaschen ins Gemüsefach legen und innerhalb von ein bis zwei Tagen essen.'],
    links: [['/selbstpfluecken/', 'Felder zum Selbstpflücken'], ['/saisonkalender/erdbeeren/', 'Erdbeeren im Saisonkalender'], ['/angebot/obst/', 'Obst vom Hof'], ['/angebot/marmelade/', 'Marmelade und Eingemachtes']],
    html: `<p>Selbst gepflückte Erdbeeren sind reifer als jede Schale aus dem Supermarkt, denn sie müssen keinen Transport überstehen. Damit der Ausflug aufs Feld gelingt, hilft ein wenig Vorbereitung.</p>
<h2>Wann ist Saison?</h2>
<p>Im Freiland beginnt die Ernte je nach Wetter und Region um Mitte Mai und dauert bis Ende Juli. Unter Folie oder im Tunnel gibt es die ersten Früchte früher, mit spät tragenden Sorten verlängern manche Höfe die Saison in den August. Ob ein Feld gerade offen ist, hängt vom Tag ab: Nach einem starken Wochenende ist es oft leer gepflückt und bleibt ein, zwei Tage zu. Ein Blick auf die Website oder ein Anruf beim Hof spart den Weg.</p>
<h2>Was du mitbringst</h2>
<ul><li>Flache Körbe oder Schalen, am besten für jeden eine eigene. In hohen Eimern zerdrücken sich die unteren Früchte.</li><li>Kopfbedeckung, Sonnencreme und etwas zu trinken – auf dem Feld gibt es keinen Schatten.</li><li>Kleingeld oder Karte. Eigene Gefäße lässt du vor dem Pflücken an der Kasse wiegen.</li><li>Eine Kühltasche oder eine Decke im Kofferraum, damit die Früchte auf der Heimfahrt nicht in der Sonne stehen.</li></ul>
<h2>Regeln auf dem Feld</h2>
<ul><li>Bleib in der Reihe, die dir zugewiesen wird, und steig nicht über die Pflanzen. So findet auch der Nächste noch reife Früchte.</li><li>Pflück nur, was ganz rot ist. Erdbeeren reifen nach der Ernte nicht nach.</li><li>Heb die Blätter an: Die schönsten Früchte hängen oft darunter.</li><li>Probieren gehört dazu, satt essen nicht – bezahlt wird nach Gewicht, und davon lebt der Hof.</li><li>Hunde bleiben am Feldrand oder zu Hause. Hier wachsen Lebensmittel.</li></ul>
<h2>So pflückst du richtig</h2>
<p>Fass den Stiel knapp über der Frucht mit Daumen und Zeigefinger und knipse ihn ab, statt an der Beere zu ziehen. Stiel und grüne Kelchblätter bleiben dran: Sie schützen die Frucht, sie verliert keinen Saft und hält länger. Am Vormittag sind die Erdbeeren noch fest. Bei Regen lohnt es sich zu warten, denn nasse Früchte schimmeln schneller.</p>
<h2>Lagern und haltbar machen</h2>
<table><thead><tr><th>Was</th><th>Wie</th><th>hält etwa</th></tr></thead><tbody>
<tr><td>Frisch</td><td>ungewaschen, mit Kelch, flach ausgebreitet im Gemüsefach</td><td>1 bis 2 Tage</td></tr>
<tr><td>Eingefroren</td><td>gewaschen, entstielt, auf einem Tablett vorgefroren, dann im Beutel</td><td>bis zu ein Jahr</td></tr>
<tr><td>Püriert</td><td>als Mus eingefroren, für Soßen und Eis</td><td>mehrere Monate</td></tr>
</tbody></table>
<ul><li>Sortiere zu Hause gleich aus: Eine matschige oder schimmelige Frucht steckt die anderen an.</li><li>Erst kurz vor dem Essen waschen, nur kurz und mit Kelch. Sonst saugen sich die Früchte mit Wasser voll.</li><li>Aufgetaute Erdbeeren sind weich. Sie eignen sich für Marmelade, Kuchen und Quark, weniger zum Naschen.</li></ul>
<h2>Wie viel pflücken?</h2>
<p>Die Körbe füllen sich schneller, als man denkt. Für Kuchen und zum Naschen reichen ein bis zwei Kilo. Wer Marmelade kochen will, plant das am besten für denselben oder den nächsten Tag ein – länger sollten die Früchte nicht warten.</p>`,
  },
  {
    slug: 'ostern-eier-und-lamm-vom-hof',
    icon: 'osterei', monate: [2, 3, 4],
    titel: 'Ostern: Eier und Lamm vom Hof, bunte Eier richtig einordnen',
    seitentitel: 'Ostern: Eier und Lamm vom Hof, bunte Eier erkennen',
    kurz: 'Ostern: Eier und Lamm vom Hof',
    beschreibung: 'Eier zum Färben vom Hof, was bei fertig gefärbten Eiern auf dem Schild stehen muss, wie lange bunte Eier halten und wann du Lamm vorbestellst.',
    datum: '2026-11-30',
    kurzgesagt: ['Rohe Eier tragen in der Regel den Erzeugercode. Bei fertig gefärbten, gekochten Eiern müssen Haltung und Herkunft nicht angegeben werden.', 'Bei lose verkauften bunten Eiern genügt der Hinweis „mit Farbstoff“. Wer wissen will, woher sie kommen, fragt nach.', 'Lamm gibt es bei vielen Höfen nur auf Vorbestellung – am besten einige Wochen vor dem Fest anfragen.'],
    links: [['/angebot/eier/', 'Eier vom Hof'], ['/eierautomat/', 'Eierautomaten in der Nähe'], ['/angebot/fleisch/', 'Fleisch und Wurst vom Hof'], ['/sonntags-geoeffnet/', 'Sonntags geöffnet']],
    html: `<p>Vor Ostern werden Eier knapp, und Lammfleisch ist bei vielen Höfen früh vergeben. Wer direkt beim Erzeuger kauft, weiß bei beidem, woher es kommt – bei bunten Eiern aus dem Regal ist das nicht selbstverständlich.</p>
<h2>Eier zum Färben</h2>
<p>Rohe Eier bekommst du im Hofladen und am Eierautomaten. Für kräftige Farben eignen sich weiße Eier am besten, braune ergeben wärmere, dunklere Töne. In den Wochen vor dem Fest sind die Automaten oft schnell leer; frag im Hofladen, ob du einen Karton zurücklegen lassen kannst. Was die Ziffern im Stempel bedeuten, steht in unserem Artikel <a href="/ratgeber/eier-vom-automaten/">Eier vom Automaten und ab Hof</a>.</p>
<h2>Was auf bunten Eiern stehen muss</h2>
<p>Gekochte und gefärbte Eier gelten als verarbeitetes Lebensmittel. Für sie gelten andere Regeln als für rohe Eier:</p>
<table><thead><tr><th>Ware</th><th>Pflichtangaben</th><th>Haltung und Herkunft</th></tr></thead><tbody>
<tr><td>Rohe Eier in der Packung</td><td>Mindesthaltbarkeitsdatum, Haltungsform in Worten, Erzeugercode auf dem Ei</td><td>am Code ablesbar</td></tr>
<tr><td>Gefärbte Eier in der Packung</td><td>Mindesthaltbarkeitsdatum, Stückzahl, Name und Anschrift des Anbieters, verwendete Farbstoffe</td><td>keine Pflicht</td></tr>
<tr><td>Gefärbte Eier, lose verkauft</td><td>Schild „mit Farbstoff“</td><td>keine Pflicht, auch kein Datum</td></tr>
</tbody></table>
<p>Bei bunten Eiern ohne Angabe erfährst du also nicht, wie die Hennen gehalten wurden. Im Hofladen ist die Antwort einfach: Die Eier stammen in der Regel aus dem eigenen Stall, und der Betrieb sagt dir, wann gekocht und gefärbt wurde.</p>
<h2>Selbst färben und aufbewahren</h2>
<ul><li><b>Farben aus der Küche:</b> Schalen roter Zwiebeln und Rote Bete färben rot bis rosa, Rotkohl blau, Kurkuma gelb. Pflanzenteile auskochen, den Sud abseihen, einen Schuss Essig dazugeben und die hart gekochten Eier hineinlegen.</li><li><b>Nicht abschrecken:</b> Durch das kalte Wasser können Keime unter die Schale gelangen. Nicht abgeschreckte Eier mit heiler Schale halten gekühlt bis zu vier Wochen.</li><li><b>Angeknackste und abgeschreckte Eier</b> gehören in den Kühlschrank und werden bald gegessen.</li><li><b>Im Nest:</b> Eier, die stundenlang im warmen Zimmer oder in der Sonne lagen, isst du am besten noch am selben Tag.</li></ul>
<h2>Lamm rechtzeitig bestellen</h2>
<p>Schäfereien und Höfe mit Schafen oder Ziegen schlachten vor Ostern nur eine begrenzte Zahl von Tieren. Viele verkaufen ausschließlich auf Vorbestellung, oft als ganzes oder halbes Lamm, fertig zerlegt. Klär bei der Bestellung:</p>
<ul><li>welche Stücke du möchtest – Keule und Rücken sind zuerst weg, Schulter, Nacken und Haxen eignen sich gut zum Schmoren,</li><li>wie schwer das Paket ungefähr wird und ob es frisch oder gefroren übergeben wird,</li><li>den Abholtag. Nimm eine Kühltasche mit und leg das Fleisch zu Hause sofort an die kälteste Stelle im Kühlschrank.</li></ul>
<p>Kochst du für Schwangere, kleine Kinder oder ältere Gäste, gar das Fleisch durch: Im Kern sollen mindestens 70 Grad für zwei Minuten erreicht werden.</p>
<h2>An den Feiertagen</h2>
<p>Hofläden haben über Ostern oft geänderte Zeiten. Eierautomaten und Regiomaten sind meist auch an den Feiertagen erreichbar – wenn sie nicht gerade leer gekauft sind.</p>`,
  },
  {
    slug: 'kirschen-beeren-steinobst',
    icon: 'kirsche', monate: [5, 6, 7, 8],
    titel: 'Kirschen, Beeren und Steinobst im Sommer: Saison und Lagerung',
    seitentitel: 'Kirschen, Beeren, Steinobst: Saison und Lagerung',
    kurz: 'Kirschen, Beeren und Steinobst',
    beschreibung: 'Wann es Kirschen, Himbeeren, Johannisbeeren, Heidelbeeren und Zwetschgen ab Hof gibt, woran du reife Früchte erkennst und wie lange sie halten.',
    datum: '2026-11-30',
    kurzgesagt: ['Kirschen und Beeren reifen nach der Ernte nicht nach – kauf sie reif und iss sie innerhalb weniger Tage.', 'Ungewaschen und mit Stiel im Kühlschrank lagern, erst kurz vor dem Essen waschen.', 'Zum Einfrieren die Früchte einzeln auf einem Tablett vorfrieren; so halten sie neun bis zwölf Monate.'],
    links: [['/angebot/obst/', 'Obst vom Hof'], ['/selbstpfluecken/', 'Selbstpflücken'], ['/saisonkalender/kirschen/', 'Kirschen im Saisonkalender'], ['/saisonkalender/pflaumen-zwetschgen/', 'Pflaumen und Zwetschgen im Saisonkalender']],
    html: `<p>Von Juni bis in den September lösen sich an den Obsthöfen die Früchte ab: erst Kirschen und Johannisbeeren, dann Himbeeren und Heidelbeeren, zum Schluss Zwetschgen. Die meisten davon sind empfindlich und werden reif geerntet. Am Hofstand liegen sie deshalb oft nur einen Tag nach dem Pflücken.</p>
<h2>Was wann reif ist</h2>
<table><thead><tr><th>Obst</th><th>Saison im Freiland</th><th>hält im Kühlschrank</th></tr></thead><tbody>
<tr><td>Kirschen</td><td>Juni bis August</td><td>einige Tage, mit Stiel</td></tr>
<tr><td>Johannisbeeren</td><td>Juni bis August</td><td>wenige Tage</td></tr>
<tr><td>Stachelbeeren</td><td>Juni bis August</td><td>2 bis 3 Wochen</td></tr>
<tr><td>Himbeeren</td><td>Juni bis September</td><td>höchstens 3 Tage, besser sofort essen</td></tr>
<tr><td>Heidelbeeren</td><td>Juli bis September</td><td>eine Woche und länger</td></tr>
<tr><td>Pflaumen und Zwetschgen</td><td>Juli bis Oktober</td><td>etwa eine Woche</td></tr>
<tr><td>Aprikosen und Pfirsiche</td><td>im Hochsommer, vor allem in warmen Lagen</td><td>etwa eine Woche</td></tr>
</tbody></table>
<p>Die Zeiten verschieben sich je nach Region, Sorte und Wetter. Was bei dir gerade geerntet wird, zeigt der Saisonkalender.</p>
<h2>Reife Früchte erkennen</h2>
<ul><li><b>Kirschen:</b> prall, glänzend, mit grünem, glattem Stiel. Fehlt der Stiel oder ist die Haut gerissen, verderben sie schneller. Knorpelkirschen sind fest und knackig, Herzkirschen weich und saftig.</li><li><b>Himbeeren:</b> gleichmäßig gefärbt und trocken. Liegt Saft in der Schale, sind sie überreif.</li><li><b>Johannisbeeren:</b> an der ganzen Rispe ausgefärbt; die Beeren an der Spitze reifen zuletzt.</li><li><b>Zwetschgen und Pflaumen:</b> geben auf leichten Druck nach. Der helle Belag auf der Haut ist eine natürliche Wachsschicht und schützt die Frucht – erst vor dem Essen abwaschen.</li></ul>
<h2>Nach dem Einkauf</h2>
<ul><li>Bring empfindliches Obst zügig nach Hause und lass es nicht im warmen Auto liegen.</li><li>Leg es ungewaschen und flach ins Gemüsefach, Kirschen mit Stiel. Küchenpapier unter den Früchten nimmt Feuchtigkeit auf.</li><li>Sortiere beschädigte Früchte gleich aus und iss sie zuerst oder koch sie ein. Schimmelige wirfst du ganz weg.</li><li>Pfirsiche, Aprikosen und Pflaumen geben ein Reifegas ab. Lagere sie getrennt von Beeren, sonst altern diese schneller.</li><li>Kirschen wäschst du mit Stiel und erst kurz vor dem Essen; ohne Stiel laufen Saft und Aroma aus.</li></ul>
<h2>Einfrieren und einkochen</h2>
<p>Was du nicht gleich schaffst, lässt sich gut einfrieren. Wasch die Früchte, lass sie abtropfen, entsteine Kirschen und Zwetschgen und frier alles nebeneinander auf einem Tablett vor. Danach kommen sie in Beutel oder Dosen und kleben nicht zusammen. Bei minus 18 Grad hält Obst neun bis zwölf Monate. Für Marmelade und Gelee darf es ruhig die zweite Wahl sein: Viele Höfe verkaufen kleine oder leicht beschädigte Früchte als Einkochware günstiger – frag danach.</p>
<h2>Selbst pflücken</h2>
<p>Kirschen, Himbeeren, Heidelbeeren und Johannisbeeren bieten viele Höfe auch zum Selbstpflücken an. Bei Heidelbeeren und Himbeeren pflückst du bequem im Stehen. Kirschbäume sind meist nur dort freigegeben, wo sie niedrig gezogen sind.</p>`,
  },
  {
    slug: 'apfelernte-und-streuobst',
    icon: 'apfel', monate: [8, 9, 10],
    titel: 'Apfelernte und Streuobst: Sorten, Lagerung, Saft pressen lassen',
    seitentitel: 'Apfelernte & Streuobst: Sorten, Lagerung, Saft pressen',
    kurz: 'Apfelernte und Streuobst',
    beschreibung: 'Welche Äpfel du gleich isst und welche du einlagerst, wie Äpfel bis ins Frühjahr halten und wie du aus eigenem Obst Saft pressen lässt.',
    datum: '2026-11-30',
    kurzgesagt: ['Frühe Sorten isst du gleich, Lagersorten halten kühl, dunkel und luftig gelagert mehrere Monate.', 'Äpfel geben ein Reifegas ab: getrennt von anderem Obst, Gemüse und Kartoffeln lagern.', 'Lohnmostereien pressen Saft aus deinem eigenen Obst, meist nach Termin und ab einer Mindestmenge von oft 50 Kilo.'],
    links: [['/saisonkalender/aepfel/', 'Äpfel im Saisonkalender'], ['/angebot/obst/', 'Obst vom Hof'], ['/angebot/getraenke/', 'Saft und Wein vom Hof'], ['/selbstpfluecken/', 'Selbstpflücken']],
    html: `<p>Ab August hängen die ersten Äpfel reif am Baum, die Haupternte läuft im September und Oktober. Obsthöfe verkaufen dann kistenweise, viele laden zum Selbstpflücken ein. Aus dem Kühllager gibt es heimische Äpfel danach bis in den nächsten Sommer.</p>
<h2>Gleich essen oder einlagern?</h2>
<table><thead><tr><th>Gruppe</th><th>Beispiele</th><th>Verwendung</th></tr></thead><tbody>
<tr><td>Frühe Sorten (August)</td><td>Klarapfel, Gravensteiner</td><td>bald essen oder zu Mus verarbeiten, nicht lagerfähig</td></tr>
<tr><td>Herbstsorten (September)</td><td>Elstar, Gala, Holsteiner Cox</td><td>Tafeläpfel für die nächsten Wochen</td></tr>
<tr><td>Lagersorten (Oktober)</td><td>Boskoop, Topaz, Jonagold</td><td>halten gut gelagert über den Winter; Boskoop ist der Klassiker zum Backen</td></tr>
</tbody></table>
<p>Frag am Hof nach, welche Sorte sich wofür eignet. Viele Lagersorten schmecken erst nach einigen Wochen richtig gut: Sie werden pflückreif geerntet und entwickeln ihr Aroma im Lager.</p>
<h2>Was Streuobst ist</h2>
<p>Auf Streuobstwiesen stehen hochstämmige Obstbäume locker verteilt auf einer Wiese, oft in vielen verschiedenen, auch alten Sorten. Die Äpfel sind kleiner und weniger gleichmäßig als Tafelobst aus der Plantage, dafür meist säurebetont und aromatisch. Ein großer Teil wird zu Saft, Most und Brand verarbeitet. Steht „Streuobst“ auf einer Flasche im Hofladen, stammt das Obst in der Regel von solchen Wiesen aus der Umgebung.</p>
<h2>Äpfel zu Hause lagern</h2>
<ul><li><b>Ort:</b> kühl, dunkel und gut belüftet, am besten ein Keller oder eine ungeheizte Kammer mit eher feuchter Luft. Ideal sind wenige Grad über null.</li><li><b>Nur einwandfreie Früchte:</b> Äpfel mit Druckstellen, Wurmlöchern oder Rissen kommen nicht ins Lager, sondern in Kuchen und Mus.</li><li><b>Flach legen:</b> in Kisten oder auf Horden, möglichst in einer Lage, damit nichts drückt.</li><li><b>Getrennt lagern:</b> Äpfel geben das Reifegas Ethylen ab. Anderes Obst, Gemüse und Kartoffeln altern oder keimen daneben schneller.</li><li><b>Regelmäßig durchsehen:</b> Eine faulende Frucht steckt die Nachbarn an.</li><li><b>Ohne Keller:</b> im Gemüsefach, in einem Folienbeutel mit ein paar kleinen Löchern. So trocknen die Äpfel nicht aus.</li></ul>
<p>Unter guten Bedingungen bleiben Lagersorten bis zu fünf Monate frisch.</p>
<h2>Saft aus eigenem Obst pressen lassen</h2>
<p>Wer selbst Bäume hat oder Fallobst sammeln darf, bringt die Ernte zu einer Lohnmosterei. Dort wird dein Obst gewaschen, gepresst und abgefüllt – du bekommst den Saft aus deinen eigenen Äpfeln zurück. So läuft es meist ab:</p>
<ul><li><b>Termin:</b> Die Saison dauert etwa von Mitte September bis Ende Oktober. Fast alle Mostereien arbeiten nach Anmeldung.</li><li><b>Menge:</b> Häufig gilt eine Mindestmenge von 50 Kilo, manche Betriebe pressen schon ab 15 bis 30 Kilo, andere erst ab 100. Als grober Anhalt ergeben 50 Kilo Äpfel 25 bis 35 Liter Saft.</li><li><b>Obst:</b> reif und sauber aufgelesen. Faule und schimmelige Früchte sortierst du vorher aus.</li><li><b>Abfüllung:</b> Der Saft wird meist auf knapp 80 Grad erhitzt und in Flaschen oder in Bag-in-Box-Beutel zu 3, 5 oder 10 Litern gefüllt. Frag nach, wie lange er verschlossen und angebrochen hält.</li></ul>
<p>Frischen, nicht erhitzten Süßmost gibt es im Herbst bei manchen Mostereien und Hofläden. Er gehört in den Kühlschrank und beginnt nach wenigen Tagen zu gären.</p>`,
  },
  {
    slug: 'fleisch-direkt-vom-hof',
    icon: 'fleisch',
    titel: 'Fleisch direkt vom Hof: Mischpakete, Vorbestellung, Einfrieren',
    seitentitel: 'Fleisch direkt vom Hof: Mischpaket, Bestellen, Einfrieren',
    kurz: 'Fleisch direkt vom Hof',
    beschreibung: 'Wie der Kauf von Rind, Schwein und Lamm im Mischpaket abläuft, welche Fragen sich vor der Bestellung lohnen und wie lange Fleisch im Gefrierfach hält.',
    datum: '2026-11-30',
    kurzgesagt: ['Viele Höfe schlachten nur an wenigen Terminen im Jahr und verkaufen das Fleisch vorab in Mischpaketen.', 'Im Paket steckt ein Querschnitt vom ganzen Tier: Braten, Gulasch, Suppenfleisch, Hackfleisch und einige Steaks.', 'Bei minus 18 Grad hält Rindfleisch bis zu zwölf Monate, mageres Schweinefleisch fünf bis sieben, Hackfleisch höchstens drei.'],
    links: [['/angebot/fleisch/', 'Fleisch und Wurst vom Hof'], ['/angebot/gefluegel/', 'Geflügel vom Hof'], ['/angebot/wild/', 'Wild vom Hof und vom Jäger'], ['/bio-hofladen/', 'Bio-Hofläden']],
    html: `<p>Nicht jeder Hof mit Rindern, Schweinen oder Schafen hat eine Fleischtheke. Viele kleinere Betriebe schlachten nur wenige Male im Jahr und verkaufen dann das ganze Tier – aufgeteilt in Pakete, die vorher bestellt werden. Für dich heißt das: etwas planen, dafür Fleisch von einem Tier, dessen Weide du kennst.</p>
<h2>So läuft der Kauf ab</h2>
<ul><li><b>Termin erfahren:</b> Höfe kündigen ihre Schlachttermine auf der Website, per Aushang oder Rundmail an. Manche führen eine Liste und melden sich, wenn es so weit ist.</li><li><b>Paket bestellen:</b> Du reservierst ein Mischpaket in der angebotenen Größe, oft zwischen fünf und zehn Kilo. Erst wenn das Tier weitgehend verkauft ist, wird geschlachtet.</li><li><b>Abholen:</b> an einem festen Tag, meist in einem kurzen Zeitfenster. Das Fleisch ist dann zerlegt, portioniert und in der Regel vakuumverpackt.</li></ul>
<h2>Was im Mischpaket steckt</h2>
<p>Ein Tier besteht nicht nur aus Filet. Im Paket bekommst du deshalb von allem etwas: Braten und Rouladen, Gulasch, Suppenfleisch und Beinscheiben, Hackfleisch, dazu einige Steaks oder Koteletts. Edelteile sind anteilig dabei, nicht im Überfluss. Wer das Paket gut nutzen will, kocht auch Schmorgerichte und Brühe. Viele Höfe bieten zusätzlich Bratwurst, Burger-Patties oder Wurst im Glas an.</p>
<h2>Fragen vor der Bestellung</h2>
<ul><li>Wie werden die Tiere gehalten und gefüttert, und wo wird geschlachtet?</li><li>Wie lange reift das Rindfleisch, bevor es zerlegt wird?</li><li>Wie groß sind die Portionen, und ist jedes Stück beschriftet?</li><li>Wird das Fleisch frisch oder schon gefroren übergeben?</li><li>Lassen sich Wünsche berücksichtigen, etwa mehr Hackfleisch statt Suppenfleisch?</li></ul>
<h2>Abholen und kühlen</h2>
<p>Räum vor dem Abholtag ein Fach im Gefrierschrank frei und nimm Kühltaschen oder eine Kühlbox mit Akkus mit. Zu Hause kommt alles sofort in den Kühlschrank, an die kälteste Stelle über dem Gemüsefach. Entscheide noch am selben Tag, was du in den nächsten Tagen kochst – der Rest wird eingefroren.</p>
<table><thead><tr><th>Fleisch</th><th>im Kühlschrank</th><th>im Gefrierfach bei −18 Grad</th></tr></thead><tbody>
<tr><td>Braten, Steaks, Koteletts</td><td>2 bis 3 Tage</td><td>Rind bis zu 12 Monate, mageres Schwein 5 bis 7 Monate</td></tr>
<tr><td>Gulasch, Geschnetzeltes</td><td>möglichst am selben Tag</td><td>wie oben</td></tr>
<tr><td>Fettes Schweinefleisch</td><td>2 bis 3 Tage</td><td>2 bis 3 Monate</td></tr>
<tr><td>Hackfleisch</td><td>am selben Tag verbrauchen</td><td>höchstens 3 Monate</td></tr>
</tbody></table>
<p>Vakuumverpacktes Fleisch hält gekühlt oft länger. Maßgeblich ist das Datum auf dem Etikett.</p>
<h2>Richtig einfrieren und auftauen</h2>
<ul><li>Frier in Portionen ein, die du auf einmal verbrauchst, und drück die Luft aus dem Beutel. Flache Päckchen frieren schneller durch.</li><li>Beschrifte jedes Päckchen mit Inhalt und Datum. Je fetter das Fleisch, desto eher sollte es gegessen werden.</li><li>Tau Fleisch abgedeckt im Kühlschrank auf und gieß das Tauwasser weg. Es soll nicht mit anderen Lebensmitteln in Berührung kommen.</li><li>Rohes, einmal aufgetautes Fleisch frierst du nicht wieder ein. Gegart darf es noch einmal ins Gefrierfach.</li><li>Hackfleisch und Geflügel immer durchgaren: mindestens 70 Grad im Kern, zwei Minuten lang.</li></ul>`,
  },
  {
    slug: 'honig-vom-imker',
    icon: 'honig',
    titel: 'Honig vom Imker: Sorten, Kristallisieren, Etikett lesen',
    kurz: 'Honig vom Imker',
    beschreibung: 'Warum Honig fest wird, wie du ihn schonend wieder flüssig bekommst, was die Sorten unterscheidet und welche Angaben auf dem Etikett stehen.',
    datum: '2026-11-30',
    kurzgesagt: ['Dass Honig fest wird, ist natürlich und kein Mangel. Im Wasserbad bei höchstens 40 Grad wird er wieder flüssig.', 'Kühl, trocken, dunkel und gut verschlossen gelagert hält Honig jahrelang.', 'Seit Juni 2026 müssen bei Honigmischungen alle Ursprungsländer mit ihrem Anteil in Prozent auf dem Etikett stehen.'],
    links: [['/imker/', 'Imker in der Nähe'], ['/angebot/honig/', 'Honig vom Imker und vom Hof'], ['/wochenmaerkte/', 'Wochenmärkte'], ['/hofladen-automaten/', 'Hofladen-Automaten']],
    html: `<p>Honig von der Imkerei um die Ecke schmeckt nach dem, was im Umkreis der Bienenstöcke geblüht hat – jedes Jahr ein wenig anders. Ein paar Dinge helfen, das Glas richtig einzuordnen.</p>
<h2>Sorten im Überblick</h2>
<table><thead><tr><th>Honig</th><th>Farbe und Geschmack</th><th>Konsistenz</th></tr></thead><tbody>
<tr><td>Rapshonig</td><td>fast weiß, mild</td><td>wird innerhalb weniger Tage fest, deshalb meist cremig gerührt</td></tr>
<tr><td>Frühtracht, Sommerblüte</td><td>hell bis goldgelb, je nach Standort</td><td>meist cremig</td></tr>
<tr><td>Lindenhonig</td><td>hellgelb, kräftig und frisch</td><td>kristallisiert nach einigen Wochen</td></tr>
<tr><td>Robinienhonig („Akazie“)</td><td>sehr hell, mild</td><td>bleibt lange flüssig</td></tr>
<tr><td>Wald- und Tannenhonig</td><td>dunkel, würzig, malzig</td><td>bleibt lange flüssig, Tannenhonig oft über Jahre</td></tr>
</tbody></table>
<p>Blütenhonig entsteht aus Nektar. Waldhonig stammt aus Honigtau, einem zuckerhaltigen Saft, den die Bienen von Nadel- und Laubbäumen sammeln. Eine Sorte wie „Raps“ oder „Linde“ darf nur auf dem Glas stehen, wenn der Honig überwiegend aus dieser Pflanze stammt.</p>
<h2>Warum Honig fest wird</h2>
<p>Honig besteht vor allem aus Trauben- und Fruchtzucker. Der Traubenzucker bildet mit der Zeit Kristalle, der Fruchtzucker bleibt flüssig. Je mehr Traubenzucker ein Honig enthält, desto schneller wird er fest. Das ist ein natürlicher Vorgang und sagt nichts über die Qualität. Cremiger Honig wurde während des Kristallisierens gerührt, damit die Kristalle fein bleiben.</p>
<p>Willst du festen Honig wieder flüssig haben, stell das Glas in ein lauwarmes Wasserbad und rühr gelegentlich um. Heißer als 40 Grad sollte er nicht werden, sonst leiden Enzyme und Aroma. Die Mikrowelle ist dafür ungeeignet, weil sie ungleichmäßig erhitzt.</p>
<h2>Richtig lagern</h2>
<ul><li>Kühl, trocken und dunkel aufbewahren, zum Beispiel im Vorratsschrank. Ein Platz über dem Herd oder am Fenster ist zu warm.</li><li>Das Glas immer fest verschließen: Honig zieht Wasser aus der Luft und nimmt fremde Gerüche an.</li><li>Nur mit sauberem, trockenem Löffel entnehmen. Krümel und Wasser können ihn gären lassen.</li><li>Richtig gelagert hält Honig über Jahre. Das Datum auf dem Glas ist ein Mindesthaltbarkeitsdatum.</li></ul>
<h2>Das Etikett lesen</h2>
<ul><li><b>Bezeichnung:</b> „Honig“, „Blütenhonig“, „Waldhonig“ oder eine Sorte. Honig darf nichts zugesetzt werden – steht Zimt oder Vanille darin, ist es eine „Zubereitung mit Honig“.</li><li><b>Ursprungsland:</b> Bei Honig vom Imker steht dort schlicht „Deutschland“ oder die Region. Bei Mischungen müssen seit dem 14. Juni 2026 alle Ursprungsländer in absteigender Reihenfolge mit ihrem Prozentanteil genannt werden. Älter etikettierte Gläser dürfen noch abverkauft werden.</li><li><b>Name und Anschrift:</b> Beim Imker findest du hier den Menschen, den du fragen kannst, wo die Völker standen.</li><li><b>Füllmenge und Mindesthaltbarkeitsdatum</b> oder eine Losnummer.</li><li><b>„Echter Deutscher Honig“:</b> Das Glas des Deutschen Imkerbunds steht für strengere Regeln als die Honigverordnung, etwa höchstens 18 statt 20 Prozent Wasser.</li></ul>
<h2>Kein Honig für Babys</h2>
<p>Kinder unter zwölf Monaten sollen keinen Honig bekommen, auch nicht im Tee oder auf dem Schnuller. Honig kann Sporen eines Bakteriums enthalten, die im Darm von Säuglingen auskeimen und ein gefährliches Gift bilden können. Für ältere Kinder und Erwachsene ist das kein Risiko.</p>`,
  },
  {
    slug: 'regiomat-und-hofautomat',
    icon: 'automat',
    titel: 'Regiomat und Hofautomat: wie sie funktionieren, Bezahlen, Hygiene',
    seitentitel: 'Regiomat und Hofautomat: Funktion, Bezahlen, Hygiene',
    kurz: 'Regiomat und Hofautomat',
    beschreibung: 'Wie Regiomaten, Eierautomaten und Milchtankstellen funktionieren, womit du bezahlst, woran du gepflegte Automaten erkennst und was bei Störungen hilft.',
    datum: '2026-11-30',
    kurzgesagt: ['Hofautomaten sind meist rund um die Uhr erreichbar und nehmen Münzen, viele auch Scheine, Karte oder Handy.', 'Am Automaten müssen Name und Anschrift des Betreibers stehen – dort meldest du dich bei einer Störung.', 'Gekühlte Ware zügig nach Hause bringen, Datum auf der Packung prüfen, Rohmilch vor dem Trinken abkochen.'],
    links: [['/regiomat/', 'Regiomaten in der Nähe'], ['/hofladen-automaten/', 'Hofladen-Automaten'], ['/eierautomat/', 'Eierautomaten in der Nähe'], ['/milchtankstelle/', 'Milchtankstellen in der Nähe'], ['/sonntags-geoeffnet/', 'Sonntags geöffnet']],
    html: `<p>Eier um 22 Uhr, Grillfleisch am Sonntag, Milch frisch vom Abendmelken: Hofautomaten verkaufen dann, wenn der Hofladen zu ist. „Regiomat“ ist eigentlich ein Markenname, hat sich aber als Wort für Automaten mit regionalen Lebensmitteln eingebürgert.</p>
<h2>Welche Automaten es gibt</h2>
<table><thead><tr><th>Typ</th><th>typisches Angebot</th><th>so funktioniert er</th></tr></thead><tbody>
<tr><td>Fächerautomat</td><td>Eier, Kartoffeln, Wurst im Glas, Honig, Nudeln</td><td>Fachnummer wählen, bezahlen, Klappe öffnen</td></tr>
<tr><td>Gekühlter Automat mit Lift oder Spiralen</td><td>Fleisch, Wurst, Käse, Joghurt, Getränke</td><td>Nummer eingeben, die Ware fährt ins Ausgabefach</td></tr>
<tr><td>Milchtankstelle</td><td>Rohmilch, manchmal auch pasteurisierte Milch</td><td>Flasche unter den Hahn stellen, Betrag wählen, zapfen</td></tr>
<tr><td>Hütte oder Schrank mit Kasse des Vertrauens</td><td>Gemüse, Obst, Blumen, Eier</td><td>selbst nehmen, Geld in die Kasse werfen</td></tr>
</tbody></table>
<h2>Bezahlen</h2>
<ul><li>Münzen nimmt fast jeder Automat. Scheine werden nicht überall angenommen, und Wechselgeld gibt es oft nur begrenzt – große Scheine bleiben besser im Portemonnaie.</li><li>Neuere Geräte haben ein Kartenterminal und akzeptieren Girocard, Kreditkarte oder das Handy.</li><li>Bei der Kasse des Vertrauens zahlst du passend. Manche Höfe hängen zusätzlich einen QR-Code für die Überweisung aus.</li></ul>
<p>Welche Zahlungsarten ein Automat annimmt, steht bei uns im Eintrag unter „Bezahlen“, wenn es bekannt ist.</p>
<h2>Kühlung und Hygiene</h2>
<p>Für Automaten gelten dieselben Regeln wie für jeden Lebensmittelverkauf. Der Betreiber muss den Automaten bei der Lebensmittelüberwachung melden, die Kühlung muss auch ohne Aufsicht durchgehend halten, und verpackte Ware trägt alle Pflichtangaben wie Zutaten, Allergene und Haltbarkeitsdatum. Viele Geräte überwachen die Temperatur selbst und sperren den Verkauf, wenn die Kühlung ausfällt.</p>
<p>Einen gepflegten Automaten erkennst du selbst:</p>
<ul><li>Scheiben, Fächer und Ausgabeklappe sind sauber, der Platz davor ist aufgeräumt.</li><li>Gekühlte Fächer fühlen sich kalt an, die Scheibe ist nicht von innen beschlagen.</li><li>Der Automat steht im Schatten oder unter einem Dach, nicht in der prallen Sonne.</li><li>Die Ware ist etikettiert, das Datum liegt in der Zukunft.</li><li>Name, Anschrift und meist eine Telefonnummer des Betriebs stehen gut sichtbar am Gerät.</li></ul>
<h2>Nach dem Kauf</h2>
<ul><li>Fleisch, Wurst und Milchprodukte gehören in eine Kühltasche und zu Hause sofort in den Kühlschrank.</li><li>Achte bei Hackfleisch und frischem Geflügel auf das Verbrauchsdatum. Danach nicht mehr essen.</li><li>Rohmilch aus der Milchtankstelle kochst du vor dem Trinken ab. Mehr dazu im Artikel <a href="/ratgeber/rohmilch-milchtankstelle/">Rohmilch aus der Milchtankstelle</a>.</li></ul>
<h2>Wenn etwas nicht klappt</h2>
<p>Bleibt die Ware hängen oder schluckt der Automat das Geld, ruf die Nummer am Gerät an oder wirf einen Zettel mit Datum, Uhrzeit, Fachnummer und deiner Telefonnummer in den Briefkasten des Hofs. Die meisten Betriebe erstatten den Betrag ohne Umstände. Kommt dir ein Produkt warm oder verdorben vor, iss es nicht und sag dem Hof Bescheid. Ist ein Fach leer, lohnt ein zweiter Blick: Häufig steht am Automaten, an welchen Tagen aufgefüllt wird.</p>`,
  },
  {
    slug: 'blumen-selbst-schneiden-und-selbsternte',
    icon: 'blume', monate: [4, 5, 6, 7, 8, 9],
    titel: 'Blumen selbst schneiden und Selbsternte: So funktioniert es',
    kurz: 'Blumen schneiden und Selbsternte',
    beschreibung: 'Blumenfelder mit Kasse des Vertrauens und Gemüsegärten zur Selbsternte: wann was blüht, wie du richtig schneidest und was eine Mietparzelle bedeutet.',
    datum: '2026-11-30',
    kurzgesagt: ['An Blumenfeldern schneidest du selbst und zahlst pro Stiel in eine Kasse des Vertrauens – Kleingeld und Schere mitnehmen.', 'Morgens oder abends schneiden, die Stiele sofort ins Wasser stellen und zu Hause frisch anschneiden.', 'Bei Selbsternte-Gärten mietest du für eine Saison ein vorbereitetes Gemüsebeet und pflegst und erntest es selbst.'],
    links: [['/angebot/blumen/', 'Blumen vom Hof'], ['/selbstpfluecken/', 'Selbstpflücken'], ['/angebot/gemuese/', 'Gemüse vom Hof'], ['/solawi/', 'Solawis']],
    html: `<p>Selbst ernten heißt nicht immer Erdbeerfeld. Am Straßenrand stehen von Frühjahr bis Herbst Blumenfelder zum Selberschneiden, und immer mehr Höfe vermieten fertig bestellte Gemüsebeete für eine Saison. Beides funktioniert ohne Verkaufspersonal – und lebt davon, dass alle sich an ein paar Regeln halten.</p>
<h2>Blumen zum Selberschneiden</h2>
<p>Das Prinzip ist einfach: Du gehst aufs Feld, schneidest, was dir gefällt, zählst die Stiele und wirfst den Betrag in die Kasse. Die Preise je Stiel stehen auf einer Tafel am Feldeingang. Meist liegen Messer bereit; eine eigene Gartenschere ist praktischer und sauberer.</p>
<table><thead><tr><th>Blume</th><th>ungefähre Zeit</th><th>schneiden, wenn …</th></tr></thead><tbody>
<tr><td>Tulpen, Narzissen</td><td>April bis Mai</td><td>die Knospe Farbe zeigt, aber noch geschlossen ist</td></tr>
<tr><td>Pfingstrosen</td><td>Mai bis Juni</td><td>die Knospe weich ist und sich gerade öffnet</td></tr>
<tr><td>Gladiolen</td><td>Juli bis September</td><td>die untersten ein bis zwei Blüten offen sind</td></tr>
<tr><td>Sonnenblumen</td><td>Juli bis September</td><td>die Blüte sich eben geöffnet hat</td></tr>
<tr><td>Dahlien, Zinnien</td><td>Juli bis zum ersten Frost</td><td>die Blüte ganz offen ist – sie blühen in der Vase nicht weiter auf</td></tr>
</tbody></table>
<p>Die Zeiten sind Richtwerte und hängen von Wetter und Region ab.</p>
<h2>So halten die Blumen länger</h2>
<ul><li>Schneide am Morgen oder Abend, nicht in der Mittagshitze.</li><li>Nimm einen Eimer mit etwas Wasser mit und stell die Stiele gleich hinein.</li><li>Schneide lang und schräg, und lass der Pflanze genug Laub. Gladiolen brauchen ihre Blätter, um die Knolle zu versorgen.</li><li>Zu Hause die Stiele frisch anschneiden, Blätter entfernen, die sonst im Wasser stehen würden, und das Wasser alle zwei Tage wechseln.</li><li>Narzissen sondern einen Schleim ab, der anderen Blumen schadet. Stell sie zuerst einen Tag allein ins Wasser.</li></ul>
<h2>Fair bleiben</h2>
<p>Die Kasse des Vertrauens funktioniert nur, wenn ehrlich gezählt und bezahlt wird. Hab Kleingeld dabei, tritt keine Pflanzen nieder und schneide nur, was du mitnimmst. Bleibt die Kasse leer, verschwindet das Feld im nächsten Jahr.</p>
<h2>Gemüsegarten zur Selbsternte</h2>
<p>Bei Selbsternte-Gärten, auch Mietgarten, Mietacker oder Krautgarten genannt, bereitet ein Hof im Frühjahr einen Acker vor, sät und pflanzt viele Gemüsearten in langen Reihen und teilt das Feld quer in Parzellen. Du mietest eine davon für die Saison, meist von Mai bis in den Herbst, und übernimmst ab der Übergabe das Gießen, Hacken, Jäten und Ernten. Geräte und Wasser stellt in der Regel der Hof, oft auch Jungpflanzen zum Nachsetzen.</p>
<ul><li><b>Aufwand:</b> Rechne mit einigen Stunden pro Woche, im Hochsommer eher mit zwei Besuchen. Ein Garten in der Nähe der Wohnung ist viel wert.</li><li><b>Ertrag:</b> Du erntest, was die Jahreszeit hergibt – im Juni Salat und Radieschen, im Spätsommer Zucchini, Bohnen und Tomaten, im Herbst Kohl und Möhren.</li><li><b>Regeln:</b> Viele Gärten werden ökologisch bewirtschaftet. Mineraldünger und chemische Pflanzenschutzmittel sind dann tabu.</li><li><b>Anmeldung:</b> Die Parzellen werden oft schon im Winter vergeben. Frag früh nach.</li></ul>
<p>Wem das zu viel Arbeit ist, der fährt mit Selbstpflücken oder einem Ernteanteil bei einer Solawi besser: Dort ist der Anbau Sache des Hofs.</p>`,
  },
  {
    slug: 'kartoffeln-vom-hof',
    icon: 'kartoffel', monate: [8, 9, 10],
    titel: 'Kartoffeln vom Hof: Kochtypen, Einkellern, grüne Stellen',
    kurz: 'Kartoffeln vom Hof',
    beschreibung: 'Festkochend oder mehlig, Frühkartoffel oder Lagerware: welche Kartoffel wofür taugt, wie du einen Vorrat lagerst und was bei grünen Stellen gilt.',
    datum: '2026-11-30',
    kurzgesagt: ['Festkochende Kartoffeln für Salat und Bratkartoffeln, mehligkochende für Püree, Suppe und Klöße.', 'Lagern bei 4 bis 8 Grad, dunkel, trocken und luftig – nicht im Kühlschrank und nicht neben Äpfeln.', 'Grüne Stellen und Keime großzügig wegschneiden; stark grüne oder stark gekeimte Knollen aussortieren.'],
    links: [['/angebot/kartoffeln/', 'Kartoffeln vom Hof'], ['/saisonkalender/kartoffeln/', 'Kartoffeln im Saisonkalender'], ['/angebot/gemuese/', 'Gemüse vom Hof'], ['/hofladen-automaten/', 'Hofladen-Automaten']],
    html: `<p>Kartoffeln gehören zu den Dingen, die viele Höfe das ganze Jahr verkaufen – im Hofladen, aus der Kartoffelkiste am Straßenrand oder im Sack für den Keller. Wer direkt kauft, kann nach der Sorte fragen und bekommt meist mehr Auswahl als im Supermarkt.</p>
<h2>Welcher Kochtyp wofür?</h2>
<table><thead><tr><th>Kochtyp</th><th>Eigenschaft</th><th>geeignet für</th><th>Sortenbeispiele</th></tr></thead><tbody>
<tr><td>festkochend</td><td>bleibt beim Kochen fest und schnittfähig</td><td>Kartoffelsalat, Bratkartoffeln, Gratin</td><td>Linda, Annabelle, Belana</td></tr>
<tr><td>vorwiegend festkochend</td><td>der Alleskönner</td><td>Salz- und Pellkartoffeln, Pommes, Aufläufe</td><td>Laura, Gala, Marabel</td></tr>
<tr><td>mehligkochend</td><td>wird weich und zerfällt leicht</td><td>Püree, Suppen, Klöße, Puffer</td><td>Adretta, Gunda</td></tr>
</tbody></table>
<p>Bei lose verkauften Kartoffeln sind Sorte und Kochtyp keine Pflichtangabe. Steht nichts dabei, frag einfach – am Hof weiß man es.</p>
<h2>Frühkartoffeln und Lagerkartoffeln</h2>
<p>Die ersten heimischen Frühkartoffeln kommen im Juni. Ihre Schale ist dünn und lässt sich mit der Bürste abreiben. Sie halten nicht lange und gehören bald auf den Tisch. Mittelfrühe und späte Sorten werden ab dem Spätsommer geerntet, haben eine feste Schale und lassen sich einlagern. Aus dem Lager der Höfe gibt es sie bis in den nächsten Frühsommer.</p>
<h2>Einen Vorrat anlegen</h2>
<p>Im Herbst verkaufen viele Betriebe Einkellerungskartoffeln im großen Sack. Das lohnt sich nur, wenn du den passenden Platz hast:</p>
<ul><li><b>Temperatur:</b> 4 bis 8 Grad. Ist es wärmer, keimen die Knollen; ist es kälter, wird Stärke zu Zucker, und sie schmecken süß. Der Kühlschrank ist deshalb kein guter Ort.</li><li><b>Dunkel:</b> Licht lässt Kartoffeln grün werden. Im Keller reicht eine Kiste mit Tuch darüber, in der Wohnung eine geschlossene Vorratskiste.</li><li><b>Trocken und luftig:</b> in Holzkisten, Körben oder Säcken aus Jute oder Papier, nie im Plastikbeutel.</li><li><b>Nicht neben Äpfeln:</b> Deren Reifegas lässt Kartoffeln schneller keimen.</li><li><b>Durchsehen:</b> alle paar Wochen faule und weiche Knollen herausnehmen.</li></ul>
<p>Ohne kühlen Keller kaufst du besser kleine Mengen und holst öfter Nachschub.</p>
<h2>Grüne Stellen und Keime</h2>
<p>Kartoffeln bilden von Natur aus Bitterstoffe wie Solanin, vor allem in grünen Stellen, in Keimen, in den Augen und in der Schale. In größerer Menge führen sie zu Übelkeit und Bauchschmerzen. Die Fachleute für Lebensmittelsicherheit raten deshalb:</p>
<ul><li>Grüne Stellen und Augen großzügig herausschneiden. Stark grüne, stark gekeimte und alte, eingetrocknete Knollen nicht mehr essen.</li><li>Mit Schale nur frische, unverletzte Kartoffeln essen. Für kleine Kinder immer schälen.</li><li>Das Kochwasser nicht weiterverwenden.</li><li>Schmeckt ein Kartoffelgericht bitter, lass es stehen.</li></ul>
<h2>Am Hof nachfragen</h2>
<p>Erde an der Knolle ist kein Mangel: Ungewaschene Kartoffeln halten länger als gewaschene. Frag nach, ob die Sorte sich zum Lagern eignet und wann geerntet wurde. Und wenn du eine Sorte gefunden hast, die dir schmeckt, merk dir den Namen – im nächsten Jahr gibt es sie wieder.</p>`,
  },
];
