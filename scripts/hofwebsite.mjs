// Auswertung der eigenen Website eines Hofs: Öffnungszeiten (OSM-Format oder Freitext), Sortiment, Bezahlarten,
// kurze Selbstbeschreibung, Telefon und E-Mail. Nur reine Funktionen ohne Netz (Abruf: scripts/oeffnungszeiten-websites.mjs),
// damit jede Regel testbar ist (tests/hofwebsite.test.mjs).
// Grundsatz: nur übernehmen, was auf der Seite wirklich steht. Bei Zweifel (mehrere Standorte, widersprüchliche Zeiten,
// Online-Shop, fremde Seite) lieber nichts.
import { parse as ohParse } from '../static/oh.js';

// Verzeichnisse, Portale und soziale Netzwerke: dort stehen keine Betreiberangaben bzw. Abruf nicht erlaubt
export const FREMD = /(^|\.)(facebook|instagram|google|goo\.gl|hofladen-bauernladen|regiomat|milchtankstellen|mein-bauernhof|wikipedia|youtube|linkedin|tiktok|ebay|kleinanzeigen|dein-bauernladen|landservice|regionalbewegung|bioland|demeter|naturland|marktschwaermer|solidarische-landwirtschaft|einkaufen-auf-dem-bauernhof|heimischehoflaeden|hofladenfinder|dasoertliche|gelbeseiten|11880|tripadvisor|yelp|linktr|wixsite|jimdosite|business\.site|booking|komoot|outdooractive)\./i;

// ---------- Text-Parser für deutsche Öffnungszeiten ----------
const TAG = {
  montag: 0, mo: 0, dienstag: 1, di: 1, mittwoch: 2, mi: 2, donnerstag: 3, do: 3,
  freitag: 4, fr: 4, samstag: 5, sa: 5, sonnabend: 5, sonntag: 6, so: 6,
};
const OSM_TAG = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];
const TAG_RE = '(?:montags?|dienstags?|mittwochs?|donnerstags?|freitags?|samstags?|sonnabends?|sonntags?|mo|di|mi|do|fr|sa|so)\\.?';
const ZEIT_RE = '(?:2[0-4]|[01]?\\d)(?:[:.][0-5]\\d)?(?!\\d)';
const SPANNE_RE = `${ZEIT_RE}\\s*(?:uhr\\s*)?(?:-|bis)\\s*${ZEIT_RE}`;
const TAGSPEC_RE = `(?:täglich|${TAG_RE}(?:\\s*(?:-|bis)\\s*${TAG_RE})?(?:\\s*(?:,|und|u\\.|&|\\+|/)\\s*${TAG_RE}(?:\\s*(?:-|bis)\\s*${TAG_RE})?)*)`;
const REGEL = new RegExp(`(?<![a-zäöüß])(${TAGSPEC_RE})\\s*[:.]?\\s*(?:von\\s+)?((?:${SPANNE_RE}(?:\\s*uhr)?(?:\\s*(?:,|und|&|/|;)?\\s*(?=${ZEIT_RE}\\s*(?:uhr\\s*)?(?:-|bis))\\s*)?)+|geschlossen|ruhetag|zu(?![a-zäöüß]))`, 'gi');
const MONATE = /[a-zäöüß-]*saison|(?<![a-zäöüß])(januar|februar|märz|maerz|april|mai|juni|juli|august|september|oktober|november|dezember|saison|sommer|winter|ferien|erntezeit|spargelzeit|ostern|weihnachten|advent|feiertag\w*|heiligabend|silvester)(?![a-zäöüß])/i;

function tagIndex(w) { return TAG[w.toLowerCase().replace(/\.$/, '').replace(/s$/, '')] ?? TAG[w.toLowerCase().replace(/\.$/, '')]; }
function zeit(z) {
  const m = z.match(/^(\d{1,2})(?:[:.](\d{2}))?$/);
  if (!m) return null;
  const h = +m[1], min = +(m[2] || 0);
  if (h > 24 || min > 59) return null;
  return `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
}
function tageAus(spec) {
  const s = spec.toLowerCase();
  if (s.startsWith('täglich')) return [0, 1, 2, 3, 4, 5, 6];
  const tage = new Set();
  for (const teil of s.split(/\s*(?:,|und|u\.|&|\+|\/)\s*/)) {
    const [a, b] = teil.split(/\s*(?:-|bis)\s*/);
    const ia = tagIndex(a), ib = b ? tagIndex(b) : ia;
    if (ia == null || ib == null) return null;
    for (let i = ia; ; i = (i + 1) % 7) { tage.add(i); if (i === ib) break; }
  }
  return [...tage];
}

// Text → opening_hours. null, wenn nichts Sicheres dasteht. Derselbe Wochentag mit zwei verschiedenen Angaben
// (z. B. Hofladen und Hofcafé im selben Abschnitt) gilt als widersprüchlich → null.
export function textZuOsm(text) {
  const t = text.replace(/[–—‒−‐‑]/g, '-').replace(/\s+/g, ' ');
  const woche = Array.from({ length: 7 }, () => null);
  let treffer = 0;
  for (const m of t.matchAll(REGEL)) {
    const tage = tageAus(m[1]);
    if (!tage) continue;
    let intervalle;
    if (/^(geschlossen|ruhetag|zu)$/i.test(m[2].trim())) intervalle = [];
    else {
      intervalle = [];
      for (const sp of m[2].matchAll(new RegExp(`(${ZEIT_RE})\\s*(?:uhr\\s*)?(?:-|bis)\\s*(${ZEIT_RE})`, 'gi'))) {
        const von = zeit(sp[1]), bis = zeit(sp[2]);
        if (!von || !bis || bis <= von) return null; // unplausibel → lieber nichts
        intervalle.push(`${von}-${bis}`);
      }
      if (!intervalle.length) continue;
    }
    for (const d of tage) {
      if (woche[d] && woche[d].join() !== intervalle.join()) return null; // widersprüchlich
      woche[d] = intervalle;
    }
    treffer++;
  }
  if (!treffer || woche.every((w) => !w || !w.length)) return null;
  // Gleiche aufeinanderfolgende Tage zusammenfassen
  const regeln = [];
  for (let i = 0; i < 7;) {
    const w = woche[i];
    if (!w || !w.length) { i++; continue; }
    let j = i;
    while (j + 1 < 7 && woche[j + 1] && woche[j + 1].join() === w.join()) j++;
    regeln.push(`${OSM_TAG[i]}${j > i ? `-${OSM_TAG[j]}` : ''} ${w.join(',')}`);
    i = j + 1;
  }
  const oh = regeln.join('; ');
  return plausibel(oh) ? oh : null;
}

// Zweiter Bereich im selben Abschnitt (Café, Automat, Marktstand, Büro …): Zuordnung der Zeiten unsicher
const ZWEITER_BEREICH = /caf[eé]|restaurant|biergarten|büro|automat|wochenm[aä]rkt|marktstand|imbiss|gastst|bistro|lieferservice|abholzeit|abholung|erreichbar|sprechzeit|bäckerei|metzgerei|tankstelle|werkstatt|besichtigung|führung|stall|hofcaf|selbstbedienung|sb-|beratung|bestell/i;
const VORBEHALT = /solange|sofern|falls |wenn (?:jemand|wir)|in der regel|meist|vorher (?:kurz )?anrufen|anmeld|klingeln|nach bedarf|voraussichtlich|geplant|ab sofort|vorübergehend|urlaub|betriebsferien/i;
// ausgeschriebene Tage in jeder Schreibweise („Mittwoch Nachmittag geschlossen“ – bis 1.12.2026 fehlte hier das i-Flag),
// Abkürzungen nur groß geschrieben
const REST_TAG_VOLL = /(?<![a-zäöüß])(?:montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonnabend|sonntag|sonn-|feiertag|werktag|wochentag|täglich)/i;
const REST_TAG = { test: (z) => REST_TAG_VOLL.test(z) || /(?<![A-Za-zäöüß])(?:Mo|Di|Die|Mi|Do|Fr|Sa|So)\.?(?![A-Za-zäöüß])/.test(z) };
// Strenge Umwandlung für Website-Text: nur wenn der ganze Abschnitt aufgeht. Bleibt neben den erkannten Regeln eine Uhrzeit,
// ein Wochentag (auch Tippfehler wie „Donnestag: 10–13 Uhr“ fallen so auf) oder ein angefangener Bereich („Die. – Fr.“,
// „Mo / Mi / Fr“ mit unbekanntem Teil) übrig, ist das Ergebnis unvollständig → { unsicher }. Nennt der Abschnitt einen zweiten
// Bereich (Café, Automat, Markt …), gehören die Zeiten vielleicht nicht zum Laden → { bereich }.
export function textZuOsmStreng(text) {
  const t = text.replace(/[–—‒−‐‑]/g, '-').replace(/\s+/g, ' ');
  const treffer = [...t.matchAll(REGEL)];
  if (!treffer.length) return {};
  const anfang = treffer[0].index, letzter = treffer[treffer.length - 1];
  const ende = Math.min(t.length, letzter.index + letzter[0].length + 70);
  if (ZWEITER_BEREICH.test(t.slice(Math.max(0, anfang - 100), ende))) return { bereich: true };
  let rest = '', pos = anfang;
  for (const m of treffer) {
    const davor = t.slice(Math.max(0, m.index - 16), m.index);
    // Verbindungswort direkt vor dem Tag, ohne dass davor eine Uhrzeit endet: der Anfang des Bereichs wurde nicht erkannt
    if (/(?:-|bis|\/|,|und|&|\+)\s*$/.test(davor) && !/(?:\d|uhr|geschlossen|ruhetag|¦)\s*[.)]?\s*(?:-|bis|\/|,|und|&|\+|;)\s*$/i.test(davor)) return { unsicher: true };
    rest += `${t.slice(pos, m.index)} ¦ `; pos = m.index + m[0].length;
  }
  rest += t.slice(pos, ende);
  if (ZEILE_ZEIT.test(rest) || REST_TAG.test(rest) || MONATE.test(rest)) return { unsicher: true };
  // Vorbehalt im selben Abschnitt („solange jemand im Haus ist“, „in der Regel“, „vorher anrufen“): nur als Freitext
  if (VORBEHALT.test(t.slice(Math.max(0, anfang - 100), ende))) return { unsicher: true };
  const oh = textZuOsm(t.slice(anfang, pos));
  return oh ? { oeffnungszeiten: oh } : { unsicher: true };
}

// Leere oder unsinnige Spannen (z. B. 00:00-00:00 aus Website-Baukästen) verwerfen
export function plausibel(oh) {
  if (!oh || !ohParse(oh)) return false;
  for (const m of oh.matchAll(/(\d{2}):(\d{2})-(\d{2}):(\d{2})/g)) {
    const von = +m[1] * 60 + +m[2], bis = +m[3] * 60 + +m[4];
    if (bis <= von && !(bis === 0 && von > 0)) return false;
  }
  return true;
}

// ---------- HTML ----------
const NAMEN = { nbsp: ' ', amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', auml: 'ä', ouml: 'ö', uuml: 'ü', Auml: 'Ä', Ouml: 'Ö', Uuml: 'Ü', szlig: 'ß',
  ndash: '-', mdash: '-', hellip: '…', bdquo: '„', ldquo: '“', rdquo: '”', laquo: '«', raquo: '»', eacute: 'é', egrave: 'è', shy: '', euro: '€', middot: '·', bull: '•' };
export function entitaeten(s) {
  return String(s)
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16) || 32))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d || 32))
    .replace(/&([a-zA-Z]+);/g, (m, n) => NAMEN[n] ?? ' ')
    .replace(/­/g, '').replace(/ /g, ' ');
}
export function htmlZuText(html) {
  return entitaeten(html
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(script|style|noscript|svg|template|iframe)\b[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<br\s*\/?>|<\/(p|div|li|tr|h\d|section|article|dt|dd|ul|ol|table|header|footer|nav|address)>/gi, '\n')
    .replace(/<\/t[dh]>/gi, ' ')
    .replace(/<[^>]+>/g, ' '))
    .replace(/[–—‒−‐‑]/g, '-')
    .replace(/[ \t\r\f\v]+/g, ' ').replace(/ ?\n\s*/g, '\n');
}

const SCHEMA_TAG = { monday: 'Mo', tuesday: 'Tu', wednesday: 'We', thursday: 'Th', friday: 'Fr', saturday: 'Sa', sunday: 'Su' };
export function ausJsonLd(html) {
  const ergebnis = {};
  for (const m of html.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    let d; try { d = JSON.parse(m[1].trim()); } catch { continue; }
    const stapel = [d];
    while (stapel.length) {
      const o = stapel.pop();
      if (!o || typeof o !== 'object') continue;
      if (Array.isArray(o)) { stapel.push(...o); continue; }
      if (o.openingHours && !ergebnis.oeffnungszeiten) {
        const oh = (Array.isArray(o.openingHours) ? o.openingHours : [o.openingHours]).join('; ');
        if (plausibel(oh)) ergebnis.oeffnungszeiten = oh;
      }
      if (o.openingHoursSpecification && !ergebnis.oeffnungszeiten) {
        const woche = Array.from({ length: 7 }, () => []);
        for (const s of [].concat(o.openingHoursSpecification)) {
          if (!s || s.validFrom || s.validThrough) continue;
          const von = zeit(String(s.opens || '').slice(0, 5)), bis = zeit(String(s.closes || '').slice(0, 5));
          if (!von || !bis || bis <= von) continue;
          for (const t of [].concat(s.dayOfWeek || [])) {
            const k = String(t).split('/').pop().toLowerCase();
            const i = OSM_TAG.indexOf(SCHEMA_TAG[k]);
            if (i >= 0) woche[i].push(`${von}-${bis}`);
          }
        }
        const text = woche.map((w, i) => (w.length ? `${['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'][i]} ${w.join(', ')}` : '')).filter(Boolean).join('; ');
        const oh = text && textZuOsm(text);
        if (oh) ergebnis.oeffnungszeiten = oh;
      }
      if (o.telephone && !ergebnis.telefon) ergebnis.telefon = String(o.telephone).trim();
      if (o.email && !ergebnis.email) ergebnis.email = String(o.email).replace(/^mailto:/, '').trim();
      for (const v of Object.values(o)) if (v && typeof v === 'object') stapel.push(v);
    }
  }
  return ergebnis;
}

// Postleitzahlen mit Ortsnamen im Text (für „mehrere Standorte“ und den Bezug zum Eintrag)
export const plzImText = (text) => new Set([...text.matchAll(/(?<!\d)(\d{5})\s+[A-ZÄÖÜ][a-zäöüß]/g)].map((m) => m[1]));

const STICHWORT = /öffnungszeit|oeffnungszeit|geöffnet|verkaufszeit|ladenöffnung|ladenzeit|hofladenzeit/gi;
const ZEILE_ZEIT = new RegExp(`(?<![a-zäöüß\\d])(?:${ZEIT_RE}\\s*(?:uhr|h(?![a-zäöüß]))|${ZEIT_RE}\\s*(?:-|bis)\\s*${ZEIT_RE})`, 'i');
const ZEILE_TAG = new RegExp(`(?<![a-zäöüß])(?:täglich|werktags|wochentags|${TAG_RE})(?![a-zäöüß])`, 'i');
const ABSPRACHE = /nach (telefonischer |vorheriger |tel\. )?(vereinbarung|absprache|anmeldung)|rund um die uhr|24\s*(stunden|h)(?![a-zäöüß])/i;

// Wochentag in einer Zeitzeile: ausgeschriebene Tage; Abkürzungen nur groß geschrieben und gefolgt von Uhrzeit oder Trenner
// (sonst wird aus „So finden Sie zu uns“ ein Sonntag und aus „täglich frisch“ eine Öffnungszeit).
const TAG_VOLL = /(?<![a-zäöüß])(?:montags?|dienstags?|mittwochs?|donnerstags?|freitags?|samstags?|sonnabends?|sonntags?|sonn-|feiertags?e?n?|täglich|werktags|wochentags)(?![a-zäöüß])/i;
const TAG_KURZ = /(?<![A-Za-zäöüß])(?:Mo|Di|Mi|Do|Fr|Sa|So|MO|DI|MI|DO|FR|SA|SO)\.?(?=\s*(?:[-:,/&+]|bis|und|\d|$))/;
const TAG_STRENG = { test: (z) => TAG_VOLL.test(z) || TAG_KURZ.test(z) };
const KOPFZEILE = /(?:öffnungszeit|oeffnungszeit|verkaufszeit|ladenöffnung|ladenzeit|geöffnet)/i;
const BINDEWORT = /^(?:und|sowie|&|\+|außerdem|zusätzlich|oder)$/i;
const DATUM = /\d{1,2}\.\s?\d{1,2}\.|\d{1,2}\.\s*(?:januar|februar|märz|april|mai|juni|juli|august|september|oktober|november|dezember)|(?<!\d)20\d\d(?!\d)/i;
const SAISONKOPF = /saison|(?<![a-zäöüß])nur |winter|sommer|frühjahr|herbst/i;
const ZEITZEILE = (z) => z.length <= 110 && ((ZEILE_ZEIT.test(z) && TAG_STRENG.test(z)) || (ABSPRACHE.test(z) && z.length <= 70) || (TAG_STRENG.test(z) && /geschlossen|ruhetag/i.test(z)));

// Freitext der Öffnungszeiten (für alles, was sich nicht sicher umwandeln lässt: saisonale Zeiten, „nach Vereinbarung“).
// Nach der zweiten Stichprobe (30.11.2026, 6 von 11 Freitexten falsch oder unvollständig) bewusst eng: nur der geschlossene
// Block direkt unter einer Überschrift mit „Öffnungszeiten“ – keine Sätze aus dem Fließtext, kein Block mit Datum
// (Aktionen, Feiertage), kein zweiter Bereich, und nichts, wenn direkt nach dem Block weitere Zeiten folgen.
export function zeitenText(fenster) {
  const zeilen = fenster.split('\n').map((z) => z.trim()).filter(Boolean);
  const kopf = zeilen[0] || '';
  if (!KOPFZEILE.test(kopf) || kopf.length > 120) return null;
  const rest = kopf.replace(/^.*?(?:öffnungszeit(?:en)?|oeffnungszeit(?:en)?|geöffnet|verkaufszeit(?:en)?|ladenöffnung(?:szeiten)?|ladenzeit(?:en)?)\s*(?:des hofladens|unseres hofladens|im hofladen|hofladen)?\s*[:.-]?\s*/i, '');
  // Überschrift allein („Unsere Öffnungszeiten:“) oder Überschrift mit der Angabe in derselben Zeile
  const block = [];
  if (rest) { if (!ZEITZEILE(rest) || kopf.length - rest.length > 45) return null; block.push(rest); }
  else if (kopf.length > 70) return null;
  let i = 1, offen = null; // offen: Zeile, die erst mit der folgenden eine Angabe ergibt (Tag ohne Uhrzeit, „und“, Saison-Überschrift)
  if (!rest && zeilen[1] && !ZEITZEILE(zeilen[1]) && !TAG_STRENG.test(zeilen[1]) && !SAISONKOPF.test(zeilen[1]) && zeilen[1].length <= 25 && !/\d/.test(zeilen[1])) i = 2; // Zwischenzeile wie „Hofladen“
  for (; i < zeilen.length && block.length < 9; i++) {
    const z = zeilen[i];
    if (ZEITZEILE(z)) { block.push(offen ? `${offen.replace(/[:\s]+$/, '')}${BINDEWORT.test(offen) ? ' ' : ': '}${z}` : z); offen = null; continue; }
    if (offen) {
      // Tag in einer Zeile, Uhrzeit in der nächsten
      if (ZEILE_ZEIT.test(z) && z.length <= 60 && TAG_STRENG.test(offen)) { block.push(`${offen.replace(/[:\s]+$/, '')}: ${z}`); offen = null; continue; }
      return null; // angefangene Angabe ohne Fortsetzung
    }
    if (z.length <= 60 && (BINDEWORT.test(z) ? block.length : (TAG_STRENG.test(z) || SAISONKOPF.test(z)) && !ZEILE_ZEIT.test(z))) { offen = z; continue; }
    break;
  }
  if (offen || !block.length) return null;
  // Folgen direkt danach weitere Zeiten, haben wir den Abschnitt nicht ganz erfasst
  if (zeilen.slice(i, i + 3).some((z) => ZEILE_ZEIT.test(z) && z.length <= 140)) return null;
  const text = block.join('; ').replace(/\s+/g, ' ').replace(/\s*[;,:]\s*$/, '').trim();
  if (DATUM.test(text) || ZWEITER_BEREICH.test(`${kopf} ${text}`) || text.length > 200 || text.length < 8 || /�/.test(text)) return null;
  return text;
}

// Öffnungszeiten aus dem sichtbaren Text einer Seite. Ergebnis: { oeffnungszeiten } (sicher umgewandelt),
// { oeffnungszeiten_text } (Freitext, z. B. saisonale Zeiten), { mehrereStandorte } oder {}.
// Kurze Überschrift mit „Öffnungszeiten“ darf nur allgemeine Wörter enthalten („Unsere Öffnungszeiten Hofladen:“). Steht dort
// ein anderer Name oder Bereich („Tante-M Öffnungszeiten“, „Öffnungszeiten Wochenmärkte“), gehören die Zeiten nicht sicher zum Laden.
const KOPF_WORT = /^(?:unsere[rnms]?|unser|die|der|des|den|im|in|hofladens?|hofladen:|ladens?|bauernladens?|hofverkaufs?|verkaufs?|direktverkaufs?|aktuelle[n]?|neue[n]?|reguläre[n]?|wir|haben|sind|ist|hat|für|sie|euch|dich|geöffnet|öffnungszeit(?:en)?|oeffnungszeit(?:en)?|verkaufszeit(?:en)?|ladenöffnungszeit(?:en)?|ladenzeit(?:en)?|wie|folgt|zu|diesen|folgenden|zeiten|tagen|an|von|immer|und|&)$/i;
const kopfWorte = (t) => t.split(/[\s:.!,–-]+/).filter(Boolean).every((w) => KOPF_WORT.test(w));
// vor: Text der Zeile vor dem Stichwort; nach: Text danach bis zur ersten Zeitangabe
function kopfAllgemein(zeile, pos) {
  if (zeile.length > 110) return true; // ganzer Satz, keine Überschrift
  const nachRoh = zeile.slice(pos).replace(/^[a-zäöüß]+/i, '');
  const schnitt = nachRoh.search(/\d|montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonnabend|sonntag|täglich|werktags|nach |rund um|(?<![A-Za-zäöüß])(?:Mo|Di|Mi|Do|Fr|Sa|So|MO|DI|MI|DO|FR|SA|SO)(?![A-Za-zäöüß])/i);
  return kopfWorte(zeile.slice(0, pos)) && kopfWorte(schnitt < 0 ? nachRoh : nachRoh.slice(0, schnitt));
}
export function zeitenAusText(text, { nurLaden = false } = {}) {
  if (plzImText(text).size > 1) return { mehrereStandorte: true }; // Zeiten gehören evtl. zu einem anderen Standort
  // Seiten, die Verkaufsstellen, Stände oder Filialen aufzählen: die Zeiten gehören oft zu einem fremden Geschäft
  if (/verkaufsstellen?(?![a-zäöü])|unsere standorte|filialen|verkaufsst[aä]nde?(?![a-zäöü])|hier erhältlich|erhalten sie (?:auch )?bei/i.test(text)) return { mehrereStandorte: true };
  let n = 0;
  for (const m of text.matchAll(STICHWORT)) {
    if (++n > 8) break;
    const anfang = text.lastIndexOf('\n', m.index) + 1;
    const fenster = text.slice(anfang, m.index + 500);
    const kopfzeile = text.slice(anfang, (text.indexOf('\n', m.index) + 1 || text.length + 1) - 1).trim();
    if (!kopfAllgemein(text.slice(anfang, (text.indexOf('\n', m.index) + 1 || text.length + 1) - 1), m.index - anfang)) continue;
    // Website eines Gasthofs, Hotels oder Cafés: nur Zeiten, die ausdrücklich für den Laden angegeben sind
    if (nurLaden && !/laden|verkauf/i.test(kopfzeile)) continue;
    const ab = text.slice(m.index, m.index + 500);
    // Meldung mit Datum direkt davor („Vom 2. bis 31. Oktober … geöffnet haben wir“): Aktion, keine regulären Zeiten
    if (DATUM.test(text.slice(Math.max(0, m.index - 250), m.index + 120))) continue;
    const r = MONATE.test(ab.slice(0, 350)) ? { unsicher: true } : textZuOsmStreng(ab);
    if (r.oeffnungszeiten) return r;
    if (r.bereich) return { widerspruch: true };
    if (ZWEITER_BEREICH.test(fenster.slice(0, 350))) { if (ZEILE_ZEIT.test(fenster.slice(0, 350))) return { widerspruch: true }; continue; }
    const freitext = zeitenText(fenster);
    if (freitext) return { oeffnungszeiten_text: freitext };
    if (r.unsicher) return { widerspruch: true }; // Zeiten stehen da, lassen sich aber nicht sauber fassen
  }
  return {};
}

// ---------- Strenge Endprüfung der umgewandelten Zeiten (seit 1.12.2026) ----------
// Vierte Stichprobe (30.11.2026): 3 von 22 umgewandelten Zeiten falsch („täglich 8–18 Uhr, sonntags nach Vereinbarung“ als
// täglich geöffnet, zwei Läden mit eigenen Zeiten auf einer Seite, „keine festen Öffnungszeiten … grundsätzlich täglich“).
// Falsche Zeiten schicken Besucher vor verschlossene Türen; fehlende nur auf die Website. Deshalb prüft zeitenPruefen() alle
// abgerufenen Seiten eines Hofs und verwirft die Zeiten bei jedem Zweifel. Wer die Regeln ändert, erhöht ZEITEN_VERSION:
// Der Build übernimmt nur Zeiten, die nach der aktuellen Version geprüft sind.
export const ZEITEN_VERSION = 1;
// Vorbehalte im Umfeld der Zeiten: Termine, Saison, Ausnahmen, Unverbindliches
export const VORBEHALT_STRENG = /vereinbarung|absprache|anmeldung|auf anfrage|telefonisch|vorher (?:kurz )?anruf|(?:bitte|kurz) anruf|nach termin|terminvereinbarung|terminabsprache|saison|saisonal|winter|sommer|frühjahr|herbst|ferien|urlaub|betriebspause|geändert|änderung|abweichend|ausnahme|vorübergehend|derzeit|zurzeit|zur zeit|bis auf weiteres|ab sofort|kurzfristig|flexibel|auf gut glück|keine festen|grundsätzlich|in der regel|meist|solange|sofern|witterung|wetter|vorrat|ca\.|circa|ungefähr|erntezeit|ernte(?![a-zäöü])|(?<![a-zäöüß])(?:januar|februar|märz|april|mai|juni|juli|august|september|oktober|november|dezember)(?![a-zäöüß])|ostern|pfingsten|weihnacht|advent|silvester|heiligabend|brückentag|rosenmontag|fasching|karneval|ändern|jahreszeit|nach nachfrage|google[- ]?business|aktuelle öffnungszeiten finden sie|(?:erdbeer|spargel|kirsch|beeren|kürbis|apfel|weihnachts|advents|oster|ernte)zeit|nur (?:während|in der|zur|im|bei)|schild|offen ist,? wenn|wenn (?:das|die|der|wir|jemand)/i;
// Anderer Betriebsteil oder anderer Ort im Umfeld: Zuordnung der Zeiten unsicher
export const BEREICH_STRENG = /marktschw|schwärmer|therap|praxis|reitschule|reitstunde|gasthof|gasthaus|gaststätte|besenwirtschaft|straußwirtschaft|restaurant|caf[eé]|büro|besen|standort|filiale|wochenm[aä]rkt|m[aä]rkten|markttag|marktstand|bauernmarkt|automat|ferienwohnung|hofführung|imbiss|bistro|biergarten|abhol|liefer|zweiter laden|weitere[rn]? (?:laden|hofladen|verkaufsstelle)/i;
export const DATUM_STRENG = /\d{1,2}\.\s?\d{1,2}\.|\d{1,2}\.\s*(?:jan|feb|mär|apr|mai|jun|jul|aug|sep|okt|nov|dez)|(?<!\d)20\d\d(?!\d)/i;
// Feiertage dürfen nur als „geschlossen“ im Umfeld stehen
export const FEIERTAG_OK = /(?:sonn-?\s*(?:und|&|\/)\s*)?feiertag\w*\s*(?:sind wir |haben wir |ist |bleibt )?(?:geschlossen|ruhetag)/gi;
// Sätze, die nur sagen, was außerhalb der Zeiten geht (Bestellung per Telefon, Automat), gehören nicht zum Block
export const AUSSERHALB = /außerhalb (?:der|unserer) (?:öffnungs|laden|verkaufs)zeiten[^.!\n]*/gi;

// Zeitenblöcke einer Seite: zusammenhängende Folgen von „Tag(e) + Uhrzeit“ (Abstand höchstens 40 Zeichen), dazu lose Uhrzeiten,
// neben denen ein Wochentag steht (Markttage, Brotbacktage …). Je Block das Ergebnis von textZuOsm (null = nicht umwandelbar).
export function zeitenBloecke(text) {
  const t = text.replace(/[–—‒−‐‑]/g, '-').replace(/\s+/g, ' ');
  const bloecke = [];
  for (const m of t.matchAll(REGEL)) {
    const b = bloecke[bloecke.length - 1];
    if (b && m.index - b.ende <= 40) { b.rest += t.slice(b.ende, m.index) + ' ¦ '; b.ende = m.index + m[0].length; }
    else bloecke.push({ anfang: m.index, ende: m.index + m[0].length, rest: '' });
  }
  // Zwischen den erkannten Regeln eines Blocks darf kein Tag, keine Tageszeit und keine Uhrzeit übrig bleiben
  // („Mo – Fr 9–12, 13:30–18 Uhr, Mittwoch Nachmittag geschlossen“); direkt danach auch kein Tag ohne Uhrzeit
  for (const b of bloecke) {
    const nach = t.slice(b.ende, b.ende + 50).replace(FEIERTAG_OK, ' ');
    b.oh = REST_TAG.test(b.rest) || /vormittag|nachmittag|mittags|abends|morgens/i.test(b.rest) || ZEILE_ZEIT.test(b.rest) || /\d{1,2}[:.]\d{2}/.test(b.rest) || REST_TAG_VOLL.test(nach) || /vormittag|nachmittag/i.test(nach) ? null : textZuOsm(t.slice(b.anfang, b.ende));
  }
  // lose Uhrzeiten außerhalb der Blöcke mit einem Wochentag in der Nähe
  const lose = [];
  for (const m of t.matchAll(new RegExp(ZEILE_ZEIT.source, 'gi'))) {
    if (bloecke.some((b) => m.index >= b.anfang - 5 && m.index <= b.ende + 5)) continue;
    const umfeld = t.slice(Math.max(0, m.index - 60), m.index + m[0].length + 30);
    if (TAG_STRENG.test(umfeld)) lose.push({ anfang: m.index, ende: m.index + m[0].length, oh: null, lose: true });
  }
  return { t, bloecke: [...bloecke, ...lose] };
}

// Passt Block b zur übernommenen Angabe? Jeder Tag, den der Block nennt, muss dieselben Zeiten haben (Kopf und Fuß der Seite
// dürfen dieselben Zeiten wiederholen, auch aufgeteilt). Ein Block, der nicht umwandelbar ist, passt nie.
export function passtZu(oh, b) {
  if (!b.oh) return false;
  const a = ohParse(oh), c = ohParse(b.oh);
  if (!a || !c) return false;
  return c.every((tag, i) => !tag.length || JSON.stringify(tag) === JSON.stringify(a[i]));
}

// Endprüfung für umgewandelte Zeiten über alle abgerufenen Seiten eines Hofs. Ergebnis: Liste der Gründe (leer = übernehmen).
// mehrere: ein weiterer, abweichender oder nicht umwandelbarer Zeitenblock (zweiter Laden, Café, Markt, Saisonzeiten …)
// vorbehalt: Vorbehalt im Umfeld („nach Vereinbarung“, „in der Saison“, „Winterpause“, „grundsätzlich“ …)
// datum: Datumsangabe im Umfeld (geänderte Zeiten, Aktionen)
// bereich: anderer Betriebsteil im Umfeld (Gasthof, Café, Büro, Markt, Automat, Standort …)
export function zeitenPruefen(oh, seiten) {
  const gruende = new Set();
  if (!oh || !plausibel(oh)) return ['unlesbar'];
  // Spannen, die direkt aneinanderstoßen oder sich überschneiden („Freitags 9–17 Uhr, 17–18:30 Uhr Marktschwärmer“):
  // die zweite gehört fast immer zu etwas anderem
  for (const tag of ohParse(oh)) for (let i = 1; i < tag.length; i++) if (tag[i][0] <= tag[i - 1][1]) gruende.add('mehrere');
  for (const s of seiten) {
    const { t, bloecke } = zeitenBloecke(s.text);
    for (const b of bloecke) {
      if (!passtZu(oh, b)) gruende.add('mehrere');
      // Wochentag ohne eigene Uhrzeit direkt vor dem Block (Tage und Zeiten in getrennten Spalten: „Montag: Dienstag: … Sonntag:
      // 8–19 Uhr 8–19 Uhr …“) – die Zuordnung der Zeiten zu den Tagen ist unklar
      if (!b.lose && TAG_STRENG.test(t.slice(Math.max(0, b.anfang - 40), b.anfang))) gruende.add('mehrere');
      const umfeld = t.slice(Math.max(0, b.anfang - 200), b.ende + 200).replace(AUSSERHALB, ' ');
      if (VORBEHALT_STRENG.test(umfeld)) gruende.add('vorbehalt');
      const ohneFeiertag = umfeld.replace(FEIERTAG_OK, ' ');
      if (/feiertag/i.test(ohneFeiertag)) gruende.add('vorbehalt');
      if (DATUM_STRENG.test(umfeld.replace(/(?:©|copyright)\s*(?:\d{4}\s*-\s*)?20\d\d/gi, ' '))) gruende.add('datum');
      if (BEREICH_STRENG.test(umfeld)) gruende.add('bereich');
      // Vorlagen von Website-Baukästen („[Bitte Öffnungszeiten ergänzen, z. B. Mo-Fr 8:00-17:00 Uhr.]“)
      if (/z\.\s?b\.|zum beispiel|beispiel|ergänzen|platzhalter|lorem|\[[^\]]{0,80}$/i.test(t.slice(Math.max(0, b.anfang - 60), b.ende + 20))) gruende.add('vorlage');
    }
  }
  return [...gruende];
}

export function kontakteAusHtml(html) {
  const r = {};
  const tel = html.match(/href=["']tel:([+\d][\d\s/()-]{5,})["']/i);
  if (tel) r.telefon = tel[1].replace(/\s+/g, ' ').trim();
  const mail = html.match(/href=["']mailto:([^"'?]+@[^"'?]+)["'?]/i);
  if (mail) { try { r.email = decodeURIComponent(mail[1]).trim(); } catch { /* kaputte Kodierung */ } }
  return r;
}

// ---------- Selbstbeschreibung (Meta-Beschreibung der Startseite) ----------
const attribut = (tag, name) => { const m = tag.match(new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'i')); return m ? (m[1] ?? m[2]) : null; };
export function metaAngaben(html) {
  const r = {};
  const t = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  if (t) r.titel = entitaeten(t[1]).replace(/\s+/g, ' ').trim();
  for (const m of html.matchAll(/<meta\b[^>]*>/gi)) {
    const name = (attribut(m[0], 'name') || attribut(m[0], 'property') || '').toLowerCase();
    const inhalt = attribut(m[0], 'content');
    if (!inhalt) continue;
    if (name === 'description') r.beschreibung ??= entitaeten(inhalt).replace(/\s+/g, ' ').trim();
    if (name === 'og:description') r.og ??= entitaeten(inhalt).replace(/\s+/g, ' ').trim();
  }
  return r;
}
export const HOF_WORT = /hof|laden|bauer|landwirt|direktvermarkt|imker|honig|obst|gemüse|eier|fleisch|wurst|milch|käse|wein|gärtner|bio|regional|erzeug|mühle|fisch|kartoffel|spargel|erdbeer|familienbetrieb|ernte|metzger|geflügel|solawi|ziegen|schaf|rind/i;
const MUELL = /cookie|javascript|wordpress|just another|domain|hosting|jimdo|wix\.com|lorem ipsum|coming soon|baustelle|wartung|404|nicht gefunden|not found|homepage-?baukasten|webdesign|\bseo\b|impressum|datenschutz|warenkorb|versandkosten|online-?shop|onlineshop|jetzt bestellen|jetzt kaufen|gratis versand|\bshop\b|ferienwohnung|hotel|zimmer|\bcamping/i;
const DEUTSCH = /(?<![a-zäöüß])(und|der|die|das|mit|vom|aus|für|wir|unser|unsere|in|auf|bei|ist|sind)(?![a-zäöüß])/i;
// Kurze Selbstbeschreibung: die Meta-Beschreibung, die der Hof seiner Startseite gegeben hat. Nur deutsche, hofbezogene Texte
// ohne Shop-/Technik-Floskeln; höchstens 240 Zeichen, an der Satzgrenze gekürzt (sonst mit „…“).
export function selbstbeschreibung(html) {
  const m = metaAngaben(html);
  for (let s of [m.beschreibung, m.og]) {
    if (!s || /[[\]]|&#|&[a-z]+;/.test(s)) continue; // Shortcodes, doppelt kodierte Zeichen
    const og = s === m.og && s !== m.beschreibung;
    s = s.replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}✓✔►▶★☆•|]+/gu, ' ').replace(/\s+/g, ' ').replace(/\s+([.,!?])/g, '$1').trim();
    if (s.length < 50 || /�|[<>{}]|https?:|www\./.test(s) || MUELL.test(s) || !HOF_WORT.test(s) || !DEUTSCH.test(s)) continue;
    if ((s.match(/,/g) || []).length > 8) continue; // Stichwortlisten für Suchmaschinen
    // Tagesaktuelles (Termine, Öffnungszeiten, Preise) veraltet schnell; Verzeichnis-Floskeln stammen nicht vom Hof
    if (/\d{1,2}\.\s?\d{1,2}\.|(?<![a-zäöüß])uhr(?![a-zäöüß])|öffnungszeit|geöffnet|aktuell|neuigkeit|\d\s?(€|euro)|firmen aus|branchen|regioseiten|bewertungen|telefonnummer|bedanken|danke|eröffnungstag|\s\?|\?[,?]|telefon|tel\.|\d{5,}/i.test(s)) continue;
    if (!/[.,!:;–-]/.test(s)) continue; // bloße Stichwortreihe ohne Satzzeichen
    if (s.length > 240) {
      const satz = s.slice(0, 240).match(/^[\s\S]*[.!?](?=\s|$)/);
      if (satz && satz[0].length >= 80) s = satz[0];
      else s = `${s.slice(0, 230).replace(/\s+\S*$/, '').replace(/[,;:–-]+$/, '')} …`;
    }
    // og:description ist oft ein abgeschnittener Seitenanfang: nur als ganzer Satz
    if (og && !/[.!?]$/.test(s)) continue;
    return s;
  }
  return null;
}

// ---------- Sortiment ----------
// Bewusst enger als KAT_REGELN im Build: nur eindeutige deutsche Warenbezeichnungen als ganzes Wort.
const W = (liste) => new RegExp(`(?<![a-zäöüß-])(?:${liste})(?![a-zäöüß])`, 'i');
export const PRODUKT_WEB = [
  ['eier', W('eier|freilandeier|bio-?eier|hühnereier|wachteleier')],
  // „Milch“ allein fällt bei Käsereien als Rohstoff („die Milch unserer Ziegen verarbeiten wir“): nur in Aufzählungen oder als Ware benannt
  ['milch', new RegExp(`${W('rohmilch|frischmilch|heumilch|vorzugsmilch|joghurt|quark|milchprodukte|milchtankstelle|milchautomat').source}|(?:,|:|(?<![a-zäöüß])und|(?<![a-zäöüß])wie)\\s+(?:frische\\s+)?milch(?=\\s*(?:,|\\.|;|und(?![a-zäöüß])|sowie|oder|$))|(?<![a-zäöüß-])(?:frische\\s+)?milch(?=\\s*(?:,|und(?![a-zäöüß])|sowie)\\s+(?:joghurt|quark|käse|eier|butter|kartoffeln|honig|fleisch|wurst))`, 'i')],
  ['kaese', W('käse|ziegenkäse|schafskäse|frischkäse|bergkäse|käsesorten|käsespezialitäten|hofkäse')],
  ['fleisch', W('fleisch|rindfleisch|schweinefleisch|lammfleisch|wurst|wurstwaren|wurstspezialitäten|schinken|fleischwaren|dosenwurst|hausmacher wurst')],
  ['gemuese', W('gemüse|spargel|salate|tomaten|gurken|kürbisse|zwiebeln|möhren|karotten|frischgemüse')],
  ['obst', W('obst|äpfel|birnen|erdbeeren|kirschen|himbeeren|heidelbeeren|zwetschgen|pflaumen|beerenobst|tafeläpfel')],
  ['kartoffeln', W('kartoffeln|speisekartoffeln|frühkartoffeln')],
  ['honig', W('honig|blütenhonig|waldhonig|imkerhonig|honigsorten|rapshonig')],
  ['brot', W('brot|bauernbrot|holzofenbrot|backwaren|steinofenbrot')],
  ['getraenke', W('säfte|apfelsaft|fruchtsäfte|traubensaft|weine|most|apfelwein|apfelsaftschorle|direktsaft')],
  ['blumen', W('schnittblumen|blumen zum selberschneiden|blumen zum selbstschneiden|tulpen|sonnenblumen|blumensträuße')],
  ['weihnachtsbaeume', W('weihnachtsbäume|weihnachtsbaum|christbäume|christbaum|tannenbäume|nordmanntannen')],
  // lebende Tiere („unsere Gänse und Enten“) sind kein Angebot: nur Bezeichnungen für die Ware
  ['gefluegel', W('geflügel|hähnchen|suppenhühner|weidegänse|freilandgänse|martinsgänse|weihnachtsgänse|flugenten|freilandhähnchen|geflügelfleisch|putenfleisch|hähnchenfleisch')],
  ['wild', W('wildfleisch|wildbret|wildspezialitäten|wildprodukte|hirschfleisch|rehfleisch|wildschweinfleisch')],
  ['fisch', W('forellen|karpfen|räucherfisch|saiblinge|räucherforellen|frischfisch')],
  ['nudeln', W('nudeln|eiernudeln|teigwaren|spätzle|hofnudeln')],
  ['marmelade', W('marmelade|marmeladen|konfitüre|konfitüren|fruchtaufstrich|fruchtaufstriche|gelees')],
];
const AUSLOESER = /(?<![a-zäöüß])(unser(?:e[mnrs]?)?\s+(?:sortiment|angebot|produkte|hofladen|hofprodukte|erzeugnisse)|im\s+hofladen|in\s+unserem\s+(?:hof)?laden|wir\s+bieten|bieten\s+wir|bei\s+uns\s+(?:gibt\s+es|erhalten|bekommen|finden|können\s+sie|kaufen)|aus\s+eigener\s+(?:erzeugung|herstellung|produktion|schlachtung|imkerei|landwirtschaft|ernte|aufzucht)|ab\s+hof|verkaufen\s+wir|wir\s+verkaufen|aus\s+eigenem\s+anbau|hofeigene[nrs]?)/gi;
// Kein Sortiment: Rezepte, Speisekarten, Bewirtung bei Festen und Veranstaltungen (Stichprobe 30.11.2026: „Bratwurst und Pommes“
// beim Weihnachtsbaumverkauf, Essen beim Blütenfest), Zutaten eigener Erzeugnisse („Nudeln mit Eiern von unseren Hühnern“)
const KEIN_ANGEBOT = /rezept|zutaten|gramm|\d\s?g\b|\d\s?ml\b|esslöffel|teelöffel|speisekarte|frühstück|mittagstisch|brunch|kuchenbuffet|fest(?![a-zäöü]*(?:kochend|e[nr]?\s))|feier|event|veranstaltung|bratwurst|bratwürst|pommes|glühwein|kaffee und kuchen|imbiss|aufwärmen|verpflegung|bewirt|catering|grill|caf[eé]|gericht|menü|verkostung|brotzeit|vesper|verwenden|hergestellt (?:mit|aus)|gemacht (?:mit|aus)|gefüttert|futter|kaffee|köchin|koch(?![a-zäöü])|belegte|snack|bistro|mittagessen|heiße theke/i;
// Sortiment laut Website: Warenbezeichnungen, die direkt bei einer Aussage über das eigene Angebot stehen
// („In unserem Hofladen …“, „Wir bieten …“, „aus eigener Erzeugung“) – höchstens 180 Zeichen und drei Zeilen danach.
// Rezepte und Speisekarten zählen nicht. Dazu die Selbstbeschreibung der Startseite (nur wenn sie als Hoftext durchgeht).
export function sortimentAusText(text, beschreibung = '') {
  const kat = new Set();
  const stellen = [];
  for (const m of text.matchAll(AUSLOESER)) {
    const ende = m.index + 180;
    const zeilen = text.slice(m.index, ende).split('\n');
    const leer = zeilen.findIndex((z) => !z.trim());
    const fenster = zeilen.slice(0, Math.min(3, leer < 0 ? 3 : leer)).join(' ');
    if (KEIN_ANGEBOT.test(fenster)) continue;
    stellen.push(fenster);
  }
  if (beschreibung && !KEIN_ANGEBOT.test(beschreibung)) stellen.push(beschreibung);
  // „Käse aus eigener Rohmilch“ ist Käse, keine Milch
  for (let n = 0; n < stellen.length; n++) stellen[n] = stellen[n].replace(/aus\s+(?:\S+\s+){0,2}\S*milch(?![a-zäöü])/gi, ' ');
  for (const s of stellen) for (const [k, re] of PRODUKT_WEB) if (re.test(s) && !new RegExp(`(?:kein|keine|keinen|ohne)\\s+(?:\\S+\\s+)?(?:${re.source})`, 'i').test(s)) kat.add(k);
  return [...kat];
}

// ---------- Bezahlarten ----------
const SHOP = /warenkorb|zur kasse|versandkosten|woocommerce|shopify|in den warenkorb|checkout|lieferadresse/i;
// Nur ausdrückliche Aussagen zum Bezahlen vor Ort. Seiten mit Online-Shop zählen nicht (dort geht es um den Versand).
export function zahlungAusText(text) {
  if (SHOP.test(text)) return [];
  const z = new Set();
  for (const m of text.matchAll(/[^\n.!?]{0,160}(?:bezahl|zahlung|zahlen|ec-karte|girocard|bargeld|nur bar)[^\n.!?]{0,160}/gi)) {
    const s = m[0];
    if (/paypal|überweisung|vorkasse|rechnung|lastschrift|versand|bestell|online/i.test(s)) continue; // Bestellungen, nicht der Laden
    // Automat am Hof: dort gelten andere Bezahlarten als im Laden
    if (/automat|außerhalb der öffnungszeiten|rund um die uhr|24\/7/i.test(text.slice(Math.max(0, m.index - 250), m.index + s.length))) continue;
    const nein = /(?:kein|keine|nicht|leider)\b[^.]{0,40}(?:karte|ec|girocard)|(?:karte|ec|girocard)[^.]{0,30}nicht möglich|nur\s+bar|ausschließlich\s+bar|nur\s+barzahlung/i.test(s);
    if (/nur\s+bar|ausschließlich\s+bar|nur\s+barzahlung|nur\s+mit\s+bargeld|nur\s+bargeld/i.test(s)) z.add('bar');
    if (nein) continue;
    if (/(?<![a-zäöüß])(ec-?karte|ec-?zahlung|ec-?cash|girocard|girokarte)(?![a-zäöüß])/i.test(s)) z.add('girocard');
    if (/(?<![a-zäöüß])(kreditkarte|visa|mastercard)(?![a-zäöüß])/i.test(s)) z.add('kreditkarte');
    if (/kontaktlos|apple pay|google pay/i.test(s)) z.add('kontaktlos');
    if (/(?<![a-zäöüß])(barzahlung|bargeld|bar und|in bar|bar oder)(?![a-zäöüß])/i.test(s)) z.add('bar');
  }
  return ['bar', 'girocard', 'kreditkarte', 'kontaktlos'].filter((k) => z.has(k));
}

// ---------- Bezug der Seite zum Eintrag ----------
export const ALLGEMEIN = new Set(['hofladen', 'bauernladen', 'bauernhof', 'hofverkauf', 'direktvermarktung', 'biohof', 'bioland', 'landwirtschaft', 'imkerei', 'hofcafe', 'gärtnerei', 'gaertnerei', 'obsthof', 'familie', 'regiomat', 'milchtankstelle', 'eierautomat', 'automat', 'landhandel', 'hofkäserei', 'demeter', 'naturland', 'geflügelhof', 'spargelhof', 'weingut', 'metzgerei', 'bäckerei']);
export const falten = (s) => String(s || '').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss');
// Gehört die abgerufene Website wirklich zu diesem Eintrag? Ja, wenn die Postleitzahl des Eintrags auf einer der Seiten steht
// oder ein kennzeichnendes Wort des Namens (kein Gattungswort, kein Ortsname) in Domain oder Seitentitel vorkommt.
export function bezug(e, seiten) {
  const plz = [e.plz, e.plzNah].filter((p) => /^\d{5}$/.test(p || ''));
  for (const s of seiten) { const gefunden = plzImText(s.text); if (plz.some((p) => gefunden.has(p))) return 'plz'; }
  const ort = new Set(falten(`${e.ort || ''} ${e.ortNah || ''}`).split(/[^a-z]+/));
  const worte = falten(e.name).split(/[^a-z]+/).filter((w) => w.length >= 5 && !ALLGEMEIN.has(w) && !ort.has(w));
  if (!worte.length) return null;
  const host = falten(new URL(seiten[0].url).host).replace(/[^a-z]/g, '');
  const titel = falten(seiten[0].titel || '');
  if (!worte.some((w) => host.includes(w) || titel.includes(w))) return null;
  // Gleicher Name, anderer Ort (Stichprobe: „Möller-Hof“ an der Elbe und im Ringgau): nennt die Website Postleitzahlen und liegt
  // keine davon in der Region des Eintrags (gleiche zwei Anfangsziffern), ist es ein anderer Betrieb
  const alle = new Set(seiten.flatMap((x) => [...plzImText(x.text)]));
  if (alle.size && plz.length && ![...alle].some((p) => plz.some((q) => q.slice(0, 2) === p.slice(0, 2)))) return null;
  return 'name';
}

// Kennzeichnendes Wort des Namens in der Domain (hof-maier.de für „Hofladen Maier“): die Website gehört dem Hof selbst
export function nameInDomain(e, url) {
  const ort = new Set(falten(`${e.ort || ''} ${e.ortNah || ''}`).split(/[^a-z]+/));
  const worte = falten(e.name).split(/[^a-z]+/).filter((w) => w.length >= 5 && !ALLGEMEIN.has(w) && !ort.has(w));
  const host = falten(new URL(url).host).replace(/[^a-z]/g, '');
  return worte.some((w) => host.includes(w));
}

// Website eines anderen Betriebs (Gastronomie, Reittherapie …): nur Zeiten, die ausdrücklich für den Laden gelten
export const PORTAL_HOST = /touris|marketing|stadt-|gemeinde|verwaltung|landkreis|kreis-|region-|regional-|portal|verzeichnis|branchen|city-map/i;
const GASTRO = /gasthof|gasthaus|restaurant|hotel|wirtshaus|pension|caf[eé]|brauerei|biergarten|therap|reitschule|reitstall/i;
const GEPARKT = /domain (steht|ist) zum verkauf|diese domain (kaufen|erwerben|steht)|domain kaufen|buy this domain|domain is for sale|sedo\.com|parkingcrew|hier entsteht (eine|in kürze)|this domain|domain wurde (gekündigt|registriert)|webseite ist (zurzeit|derzeit) nicht erreichbar|site is under construction|bald für sie da/i;
export const geparkt = (text) => GEPARKT.test(text.slice(0, 3000)) || text.replace(/\s+/g, ' ').trim().length < 80;

// Unterseiten, die sich lohnen (höchstens `max`, gleiche Domain): zuerst Öffnungszeiten/Hofladen, dann Sortiment, dann Kontakt, zuletzt Impressum
export function unterseiten(html, basisUrl, max = 3) {
  const basis = new URL(basisUrl);
  const rang = (s) => (/öffnungszeit|oeffnungszeit/i.test(s) ? 0 : /hofladen|laden(?![a-z]*zeile)|verkauf/i.test(s) ? 1 : /sortiment|angebot|produkte|unsere-?erzeugnisse/i.test(s) ? 2 : /kontakt|anfahrt/i.test(s) ? 3 : /impressum/i.test(s) ? 4 : -1);
  const gefunden = new Map();
  for (const [, href, txt] of html.matchAll(/<a\b[^>]*\bhref=["']([^"'#]+)["'][^>]*>([\s\S]*?)<\/a>/gi)) {
    let u; try { u = new URL(entitaeten(href), basis); } catch { continue; }
    if (!/^https?:$/.test(u.protocol) || u.host !== basis.host || /\.(pdf|jpe?g|png|zip|docx?|webp|gif)$/i.test(u.pathname)) continue;
    if (/warenkorb|cart|checkout|login|konto|account|wp-admin|feed/i.test(u.pathname)) continue;
    u.hash = '';
    const ziel = u.toString();
    if (ziel.replace(/\/$/, '') === basis.toString().replace(/\/$/, '')) continue;
    const r = rang(`${u.pathname} ${txt.replace(/<[^>]+>/g, ' ')}`);
    if (r < 0) continue;
    if (!gefunden.has(ziel) || gefunden.get(ziel) > r) gefunden.set(ziel, r);
  }
  // je Rang höchstens zwei, damit neben den Zeiten auch Sortiment und Kontakt drankommen
  const proRang = {};
  return [...gefunden].sort((a, b) => a[1] - b[1]).filter(([, r]) => (proRang[r] = (proRang[r] || 0) + 1) <= 2).slice(0, max).map(([u]) => u);
}

// ---------- Gesamtauswertung für einen Eintrag ----------
// seiten: [{ url, html }] (Startseite zuerst). e: Eintrag (name, plz, plzNah, ort, ortNah, typ).
// geteilt: Anzahl der Einträge, die dieselbe Domain nennen.
// Ergebnis: { felder: { feld: wert }, quellen: { feld: url }, hinweis? }
export function auswerten(e, seiten, { geteilt = 1 } = {}) {
  const s = seiten.map((x) => ({ ...x, text: x.text ?? htmlZuText(x.html), titel: x.titel ?? metaAngaben(x.html).titel }));
  if (!s.length || geparkt(s[0].text)) return { felder: {}, quellen: {}, hinweis: 'geparkt' };
  const felder = {}, quellen = {};
  const setze = (f, wert, url) => { if (felder[f] == null) { felder[f] = wert; quellen[f] = url; } };
  const b = bezug(e, s);
  if (!b) return { felder, quellen, hinweis: 'kein Bezug' };
  // Die Startseite muss erkennbar von Hof, Laden oder Erzeugung handeln (sonst z. B. der Landmaschinenhandel derselben Familie)
  if (!HOF_WORT.test(`${s[0].titel || ''} ${metaAngaben(s[0].html).beschreibung || ''} ${s[0].text.slice(0, 1500)}`)) return { felder, quellen, hinweis: 'kein Hofbezug' };
  // Unterseite eines Portals oder Verbands (tiefer Pfad, Name nicht in der Domain): Beschreibung und Sortiment gehören dem Portal
  const eigeneSeite = nameInDomain(e, s[0].url) || new URL(s[0].url).pathname.split('/').filter(Boolean).length < 2;
  const automat = e.typ === 'automat';
  let hinweis = null;
  for (const x of s) {
    const ld = ausJsonLd(x.html);
    // Automaten: Website-Zeiten gelten meist für den Laden. Geteilte Domains und Seiten über Marktstände/Filialen: Zuordnung unsicher.
    // Portal- oder Tourismusseite (Stichprobe 1.12.2026: Zeiten der Tourist-Information auf der Seite eines Hofs): keine Zeiten
    if (!automat && geteilt <= 1 && eigeneSeite && !PORTAL_HOST.test(new URL(x.url).host)) {
      // Zeiten aus unsichtbaren schema.org-Angaben übernehmen wir nicht: im Vergleich mit OpenStreetMap stimmten sie nur bei einem
      // Drittel (oft Vorgaben des Website-Baukastens). Es zählt, was sichtbar auf der Seite steht.
      if (!/markt|maerkt|märkt|verkaufsst|filial|standort|wochenm/i.test(x.url)) {
        const z = zeitenAusText(x.text, { nurLaden: GASTRO.test(`${new URL(x.url).host} ${s[0].titel || ''} ${x.titel || ''}`) });
        if (z.oeffnungszeiten && felder.oeffnungszeiten == null && felder.oeffnungszeiten_text == null) { setze('oeffnungszeiten', z.oeffnungszeiten, x.url); felder.methode = 'text'; }
        else if (z.oeffnungszeiten_text && felder.oeffnungszeiten == null) setze('oeffnungszeiten_text', z.oeffnungszeiten_text, x.url);
        else if (z.widerspruch || z.mehrereStandorte) hinweis ??= z.widerspruch ? 'widerspruch' : 'mehrere Standorte';
      }
    }
    const k = { ...kontakteAusHtml(x.html), ...(ld.telefon ? { telefon: ld.telefon } : {}), ...(ld.email ? { email: ld.email } : {}) };
    if (geteilt <= 3) for (const f of ['telefon', 'email']) if (k[f]) setze(f, k[f], x.url);
  }
  // Endprüfung über alle Seiten: bei jedem Zweifel keine umgewandelten Zeiten (Gründe für die Statistik des Laufs)
  let zeitenVerworfen = null;
  if (felder.oeffnungszeiten) {
    const gruende = zeitenPruefen(felder.oeffnungszeiten, s);
    if (gruende.length) { zeitenVerworfen = gruende; delete felder.oeffnungszeiten; delete quellen.oeffnungszeiten; delete felder.methode; }
  }
  // sicher umgewandelte Zeiten gehen vor Freitext
  if (felder.oeffnungszeiten && felder.oeffnungszeiten_text) { delete felder.oeffnungszeiten_text; delete quellen.oeffnungszeiten_text; }
  if (!automat && geteilt <= 3 && eigeneSeite) {
    const besch = selbstbeschreibung(s[0].html);
    if (besch) setze('beschreibung', besch, s[0].url);
    // Sortiment von genau einer Seite (der mit den meisten Angaben), damit sich jede Kategorie an der genannten Quelle nachprüfen lässt
    let beste = null;
    s.forEach((x, i) => { const k = sortimentAusText(x.text, i === 0 ? [besch, x.titel].filter(Boolean).join(' ') : ''); if (k.length > (beste?.k.length || 0)) beste = { k, url: x.url }; });
    if (beste) setze('angebot', PRODUKT_WEB.map(([k2]) => k2).filter((k2) => beste.k.includes(k2)), beste.url);
    for (const x of s) { const z = zahlungAusText(x.text); if (z.length) { setze('zahlung', z, x.url); break; } }
  }
  return { felder, quellen, bezug: b, ...(hinweis ? { hinweis } : {}), ...(zeitenVerworfen ? { zeitenVerworfen } : {}), zeitenRoh: zeitenRoh(s) };
}

// Rohtext rund um die Zeitenblöcke (gekürzt, höchstens zwei Seiten), damit sich geänderte Regeln ohne neuen Abruf prüfen lassen
export function zeitenRoh(seiten) {
  const aus = [];
  for (const s of seiten) {
    if (aus.length >= 2) break;
    const { t, bloecke } = zeitenBloecke(s.text);
    if (!bloecke.length) continue;
    const anfang = Math.max(0, Math.min(...bloecke.map((b) => b.anfang)) - 300);
    const ende = Math.min(t.length, Math.max(...bloecke.map((b) => b.ende)) + 300);
    aus.push({ url: s.url, text: t.slice(anfang, Math.min(ende, anfang + 1500)) });
  }
  return aus;
}
