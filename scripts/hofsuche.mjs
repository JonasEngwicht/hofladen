// Regeln für die lokale Hofsuche (scripts/hofsuche-lokal.mjs): Suchanfrage, Auswahl der Treffer, Straße aus dem Text,
// Prüfung der Vorschläge des Sprachmodells. Keine Abrufe hier – alles reine Funktionen, getestet in tests/hofsuche.test.mjs.
//
// Grundsatz: Das Sprachmodell darf nur vorschlagen. Übernommen wird ein Vorschlag erst, wenn der Code ihn am Seitentext
// nachweisen kann (wörtliche Textstelle, gleiche Uhrzeiten, Postleitzahl des Eintrags, kein Vorbehalt im Umfeld).
import { parse as ohParse } from '../static/oh.js';
import {
  ALLGEMEIN, AUSSERHALB, BEREICH_STRENG, DATUM_STRENG, FEIERTAG_OK, FREMD, PORTAL_HOST, VORBEHALT_STRENG,
  falten, nameInDomain, passtZu, plausibel, zeitenBloecke,
} from './hofwebsite.mjs';

// Branchenbücher, Bewertungsportale, Wettbewerber und Register: nie als Website eines Hofs übernehmen (Datenbankrecht,
// feste Regel „keine Daten von Wettbewerbern“). Ergänzt FREMD und PORTAL_HOST aus scripts/hofwebsite.mjs.
export const GESPERRT = /(^|\.)(dasoertliche|dastelefonbuch|gelbeseiten|11880|ortsdienst|oeffnungszeitenbuch|oeffnungszeiten|werkenntdenbesten|cylex|golocal|meinestadt|branchenbuch|stadtbranchenbuch|branchen-info|yelp|tripadvisor|google|facebook|instagram|freeontour|bauernhofurlaub|landreise|rausgegangen|hofladenfinder|heimischehoflaeden|hofladen-bauernladen|creditreform|northdata|firmenwissen|wlw|kompass|unternehmensregister|bundesanzeiger|handelsregister|marktplatz-mittelstand|firmania|infobel|hotfrog|yably|meinungsmeister|kennstdueinen|provenexpert|trustlocal|wogibtswas|kaufda|marktguru|regionalwerbung|stadtplan|falk|wikipedia|youtube|pinterest|tiktok|x|twitter|linkedin|xing|amazon|ebay|kleinanzeigen)\./i;

export function hostGesperrt(url) {
  let host;
  try { host = new URL(url).hostname.toLowerCase(); } catch { return true; }
  return GESPERRT.test(host) || FREMD.test(host) || PORTAL_HOST.test(host);
}

export const domainVon = (url) => String(url).trim().replace(/^https?:\/\//i, '').replace(/^www\./i, '').replace(/[/?#].*$/, '').toLowerCase();

// Kennzeichnende Wörter des Namens (keine Gattungswörter, kein Ortsname, mindestens 5 Buchstaben) – wie bezug() in hofwebsite.mjs
export function kennworte(e) {
  const ort = new Set(falten(`${e.ort || ''} ${e.ortNah || ''}`).split(/[^a-z]+/));
  return falten(namensKern(e.name)).split(/[^a-z]+/).filter((w) => w.length >= 5 && !ALLGEMEIN.has(w) && !ort.has(w));
}

// „Lehrbienenstand – Nr. 4“ → „Lehrbienenstand“ (Zähler aus dem Build gehören nicht in die Suche)
const namensKern = (name) => String(name || '').replace(/\s*[–-]\s*Nr\.\s*\d+\s*$/i, '').replace(/["„“”]/g, '').trim();

// Suchanfrage für einen Eintrag ohne Website: Name und Ort. Ohne kennzeichnendes Wort im Namen („Hofladen“, „Imkerei“)
// lohnt die Suche nicht – die Treffer wären beliebige Betriebe im Ort.
export function suchanfrage(e) {
  if (!kennworte(e).length) return null;
  const name = namensKern(e.name);
  const ort = e.ort || e.ortNah || '';
  const gattung = /hof|laden|imker|honig|gärtner|gaertner|garten|mühle|muehle|bauer|wein|käse|kaese|metzger|fleisch|obst|spargel|eier|milch|bio/i.test(name) ? '' : ` ${e.art || 'Hofladen'}`;
  return `${name} ${ort}${gattung}`.replace(/\s+/g, ' ').trim();
}

// Aus den Suchtreffern ([{ url, title }]) die Startseiten, die als eigene Website des Hofs in Frage kommen:
// gesperrte Hosts raus, je Domain einmal, Domains mit dem Namen des Hofs zuerst, höchstens `max`.
export function websiteKandidaten(treffer, e, max = 3) {
  const gesehen = new Set(), liste = [];
  for (const t of treffer || []) {
    let u; try { u = new URL(t.url); } catch { continue; }
    if (!/^https?:$/.test(u.protocol) || hostGesperrt(u.href)) continue;
    const d = domainVon(u.href);
    if (gesehen.has(d)) continue;
    gesehen.add(d);
    liste.push({ start: `${u.origin}/`, rang: nameInDomain(e, u.href) ? 0 : 1, treffer: t.url });
  }
  return liste.sort((a, b) => a.rang - b.rang).slice(0, max);
}

// Ist die abgerufene Website die eigene des Hofs? Zusätzlich zu bezug()/auswerten() (Postleitzahl oder Name, Hofbezug):
// Name in der Domain, oder ein kennzeichnendes Wort des Namens im Seitentitel, oder – wenn das Sprachmodell den Betrieb
// bestätigt – auf einer der Seiten.
export function eigeneWebsite(e, seiten, kiBestaetigt = false) {
  if (!seiten?.length) return false;
  if (nameInDomain(e, seiten[0].url)) return true;
  const worte = kennworte(e);
  if (!worte.length) return false;
  if (worte.some((w) => falten(seiten[0].titel || '').includes(w))) return true;
  return kiBestaetigt && seiten.some((s) => worte.some((w) => falten(s.text).includes(w)));
}

// ---------- Straße ----------
const VERBINDER = 'der|des|den|dem|am|an|im|in|zum|zur|zu|von|vom|auf|bei|unter|hinter|vor|über|ueber|alte|alter|altes|neue|neuer|neues|st\\.';
const WORT = `(?:[A-ZÄÖÜ][\\wäöüßÄÖÜ.'’-]*|${VERBINDER})`;
const NUMMER = '\\d{1,4}\\s?[a-zA-Z]?(?:\\s?[-/]\\s?\\d{1,4}\\s?[a-zA-Z]?)?';
const KEINE_STRASSE = /tel|fax|mobil|handy|gmbh|\bkg\b|\bag\b|e\.\s?k\.|e\.\s?v\.|inhaber|postfach|ust|hrb|amtsgericht|register|copyright|©|@|www|http|\bpf\b|steuer|bank|iban|kontakt|impressum|anschrift|adresse/i;

export function strasseGueltig(s) {
  const t = String(s || '').trim();
  return t.length >= 4 && t.length <= 60 && new RegExp(`^[A-ZÄÖÜ].*\\s${NUMMER}$`).test(t) && !KEINE_STRASSE.test(t) && /[a-zäöüß]{3}/.test(t);
}

// Straße mit Hausnummer direkt vor der Postleitzahl des Eintrags („Dorfstraße 3, 03149 Forst“, „Am Anger 5 · 03149 Forst“).
// Nur die Postleitzahlen aus plzListe zählen – eine andere Adresse auf der Seite (Steuerbüro, Webdesigner) passt nicht.
export function strasseAusText(text, plzListe) {
  const t = String(text || '');
  for (const plz of plzListe.filter((p) => /^\d{5}$/.test(p || ''))) {
    const re = new RegExp(`(${WORT}(?:[ -]${WORT}){0,5}\\s?${NUMMER})\\s*(?:[,|·•]|\\n|\\s-\\s|\\s)\\s*(?:D\\s?-\\s?)?${plz}\\s+[A-ZÄÖÜ][\\wäöüß-]*`, 'g');
    for (const m of t.matchAll(re)) {
      // Der Treffer kann davor stehenden Text mitnehmen („Hof Müller Dorfstraße 3“): ab dem letzten Zeilenumbruch oder Trenner
      const kandidat = m[1].split(/\n|[|·•]/).pop().trim();
      for (const s of verkuerzt(kandidat)) if (strasseGueltig(s)) return { wert: s.replace(/\s+/g, ' '), beleg: m[0].replace(/\s+/g, ' ').trim() };
    }
  }
  return null;
}
// „Familie Müller Dorfstraße 3“ → „Dorfstraße 3“. Gesucht wird von hinten das erste Wort, mit dem eine Straße beginnt
// (Wort mit Straßen-Endung oder „Am“, „Zur“ …). Ohne solches Wort (Ortsteil mit Hausnummer: „Groß Kölzig 12“) nur kurze Folgen.
// Endungen wie -hof, -dorf, -feld nur in Zusammensetzungen („Gutshof 3“), sonst wäre „Hof Schulze 12“ eine Straße
const STRASSENWORT = /(straße|strasse|str\.?|weg|allee|platz|gasse|ring|damm|chaussee|ufer|steig|pfad|stieg|zeile|anger|graben|kamp|wall|markt|redder|trift|höhe|hoehe|hang|park|brücke|tor|.{2,}(?:siedlung|winkel|aue|feld|berg|hof|dorf|garten|wiese|grund|tal|heide|holz|busch|bruch|mühle|muehle))$/i;
const ANFANG = /^(Am|An|Im|In|Zum|Zur|Auf|Bei|Unter|Hinter|Vor|Alte|Alter|Altes|Neue|Neuer|Neues|Großer|Kleiner|Hohe|Hoher|Lange|Langer|St\.)$/;
function* verkuerzt(s) {
  const teile = s.split(/\s+/);
  const wort = teile.slice(0, -1); // ohne Hausnummer
  for (let i = wort.length - 1; i >= 0; i--) {
    if (ANFANG.test(wort[i])) { yield teile.slice(i).join(' '); return; } // „Am Anger 5“
    // „Dorfstraße 3“, „Straße der Jugend 4“ (Straßenwort vorn, Verbinder dahinter); steht „Am“ davor, geht es dort weiter
    if (STRASSENWORT.test(wort[i].replace(/,$/, '')) && !(i > 0 && ANFANG.test(wort[i - 1]))) { yield teile.slice(i).join(' '); return; }
  }
  if (teile.length <= 3) yield s;
}

// ---------- Prüfung der Modell-Vorschläge ----------
// Vergleichsform: Striche vereinheitlichen, Leerraum zusammenfassen, Kleinschreibung
export const normal = (s) => String(s || '').replace(/[–—‒−‐‑]/g, '-').replace(/[ \s]+/g, ' ').trim().toLowerCase();

// Seite, auf der die Textstelle wörtlich steht (oder null)
export function belegSeite(beleg, seiten) {
  const b = normal(beleg);
  if (b.length < 6) return null;
  return seiten.find((s) => normal(s.text).includes(b)) || null;
}

export function kiStrassePruefen(v, seiten, plzListe) {
  if (!v?.wert || !v?.beleg) return { gruende: ['leer'] };
  const s = belegSeite(v.beleg, seiten);
  if (!s) return { gruende: ['beleg fehlt'] };
  const wert = v.wert.replace(/\s+/g, ' ').trim();
  const gruende = [];
  if (!strasseGueltig(wert)) gruende.push('keine strasse');
  if (!normal(v.beleg).includes(normal(wert))) gruende.push('nicht im beleg');
  // Die Postleitzahl des Eintrags muss in der Textstelle oder direkt dahinter stehen
  const pos = normal(s.text).indexOf(normal(v.beleg));
  const umfeld = normal(s.text).slice(pos, pos + normal(v.beleg).length + 60);
  if (!plzListe.some((p) => p && umfeld.includes(p))) gruende.push('plz fehlt');
  return gruende.length ? { gruende } : { wert, url: s.url, gruende: [] };
}

// Uhrzeit-Spannen einer Textstelle („9–12 Uhr“, „14.30 bis 18:00“) als „HH:MM-HH:MM“
export function spannenAusText(text) {
  const aus = new Set();
  const t = normal(text).replace(/uhr/g, ' ');
  for (const m of t.matchAll(/(?<![\d.:])(\d{1,2})(?:[:.](\d{2}))?\s*(?:-|bis)\s*(\d{1,2})(?:[:.](\d{2}))?(?![\d.:]*\d)/g)) {
    const [a, b] = [[m[1], m[2]], [m[3], m[4]]].map(([h, mi]) => `${h.padStart(2, '0')}:${mi || '00'}`);
    if (+a.slice(0, 2) <= 24 && +b.slice(0, 2) <= 24) aus.add(`${a}-${b}`);
  }
  return aus;
}
const spannenAusOsm = (oh) => new Set([...String(oh).matchAll(/(\d{2}:\d{2})-(\d{2}:\d{2})/g)].map((m) => `${m[1]}-${m[2]}`));

const TAGE_TEXT = [/\b(mo|montag[s]?)\b/i, /\b(di|dienstag[s]?)\b/i, /\b(mi|mittwoch[s]?)\b/i, /\b(do|donnerstag[s]?)\b/i, /\b(fr|freitag[s]?)\b/i, /\b(sa|samstag[s]?|sonnabend[s]?)\b/i, /\b(so|sonntag[s]?)\b/i];

// Öffnungszeiten vom Modell (OSM-Format + wörtlicher Zeitenblock). Gründe wie bei zeitenPruefen() in hofwebsite.mjs.
// Das Modell hilft bei Schreibweisen, die die festen Regeln nicht umwandeln können; die Sicherheitsprüfungen bleiben streng:
//  - Textstelle wörtlich auf einer Seite, OSM-Angabe lesbar und plausibel
//  - genau dieselben Uhrzeit-Spannen in Textstelle und OSM-Angabe (keine vergessene Mittagspause, keine erfundene Zeit)
//  - jeder in der Textstelle genannte Tag ist geöffnet, außer die Textstelle nennt „geschlossen“/„Ruhetag“
//  - kein Vorbehalt, kein Datum, kein anderer Betriebsteil, keine Baukasten-Vorlage im Umfeld (±200 Zeichen)
//  - kein weiterer, abweichender Zeitenblock auf den Seiten
export function kiZeitenPruefen(v, seiten) {
  if (!v?.osm || !v?.beleg) return { gruende: ['leer'] };
  if (v.vorbehalt) return { gruende: ['vorbehalt (modell)'] };
  const s = belegSeite(v.beleg, seiten);
  if (!s) return { gruende: ['beleg fehlt'] };
  const oh = String(v.osm).trim();
  if (!ohParse(oh) || !plausibel(oh)) return { gruende: ['unlesbar'] };
  const gruende = new Set();
  const imText = spannenAusText(v.beleg), imOsm = spannenAusOsm(oh);
  if (!imText.size || imText.size !== imOsm.size || [...imText].some((x) => !imOsm.has(x))) gruende.add('uhrzeiten');
  const offen = ohParse(oh).map((tag) => tag.length > 0);
  if (!/geschlossen|ruhetag/i.test(v.beleg) && TAGE_TEXT.some((re, i) => re.test(v.beleg) && !offen[i])) gruende.add('tage');
  const b = normal(v.beleg);
  for (const x of seiten) {
    const { t, bloecke } = zeitenBloecke(x.text);
    const tn = t.toLowerCase();
    const pos = x === s ? tn.indexOf(b) : -1;
    if (pos >= 0) {
      const umfeld = t.slice(Math.max(0, pos - 200), pos + b.length + 200).replace(AUSSERHALB, ' ');
      if (VORBEHALT_STRENG.test(umfeld)) gruende.add('vorbehalt');
      if (/feiertag/i.test(umfeld.replace(FEIERTAG_OK, ' '))) gruende.add('vorbehalt');
      if (DATUM_STRENG.test(umfeld.replace(/(?:©|copyright)\s*(?:\d{4}\s*-\s*)?20\d\d/gi, ' '))) gruende.add('datum');
      if (BEREICH_STRENG.test(umfeld)) gruende.add('bereich');
      if (/z\.\s?b\.|zum beispiel|beispiel|ergänzen|platzhalter|lorem/i.test(umfeld)) gruende.add('vorlage');
    }
    for (const bl of bloecke) {
      // Teil der Textstelle selbst (auch wiederholt in Kopf oder Fuß einer anderen Seite): in Ordnung
      if (b.includes(normal(t.slice(bl.anfang, bl.ende)))) continue;
      if (!passtZu(oh, bl)) gruende.add('mehrere');
    }
  }
  return gruende.size ? { gruende: [...gruende] } : { wert: oh, text: v.beleg.replace(/\s+/g, ' ').trim().slice(0, 300), url: s.url, gruende: [] };
}

// ---------- Ergebnis → data/recherche.json ----------
// felder: { feld: { wert, quelle, text? } }. Vorhandene Felder in der Datei werden nie überschrieben.
export function inRecherche(daten, schluessel, felder, stand) {
  const eintrag = daten[schluessel] ?? { felder: {} };
  eintrag.felder ??= {};
  let neu = 0;
  for (const [f, v] of Object.entries(felder)) {
    if (eintrag.felder[f] || v?.wert == null || !v.quelle) continue;
    eintrag.felder[f] = { wert: v.wert, ...(v.text ? { text: v.text } : {}), quelle: v.quelle, stand };
    neu++;
  }
  if (neu) daten[schluessel] = eintrag;
  return neu;
}
