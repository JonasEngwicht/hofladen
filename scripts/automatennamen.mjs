// Namen für Automaten, die in den Quellen nur eine Gattung tragen („Regiomat“, „Eierautomat“ oder gar keinen Namen).
// Ohne Abhängigkeiten, damit testbar. Benutzt vom Build (scripts/build/daten.mjs).
//
// Reihenfolge (Auftrag Inhaltsqualität, Aufgabe 4, 30.11.2026):
//   1. Betreiber laut Quelle            → „Regiomat Hof Müller“, „Eierautomat der Familie Schmid“
//   2. benannter Hofladen unter 50 m    → „Eierautomat am Hofladen Müller“
//   3. Straße                           → „Regiomat Dorfstraße, Kleindorf“
//   4. sonst wie bisher                 → „Regiomat in Kleindorf“
// Es wird nichts erfunden: Jeder Namensteil steht so in der Quelle (Betreiber, Name des Hofladens, Straße).
// Der Eintrag bleibt ein „Automat mit Gattungsnamen“ (e.name ändert sich nicht) – die Regel automatLeer() in
// scripts/indexregeln.mjs zählt deshalb genau wie vorher.

// Betreiber-Angaben, die nichts über den Standort sagen: Gattungswörter, Aufsteller, Handelsketten, fachfremde Stellen
const BETREIBER_GATTUNG = /^(der |die |das )?(regio-?mat|regio-?box|automat|hofautomat|milch-?tankstelle|milch-?automat|eier-?automat|verkaufs-?automat|lebensmittel-?automat|hofladen|privat|unbekannt|landwirt|bauer|imker|naturland|bioland|demeter|24\/7)$/i;
const BETREIBER_FREMD = /automaten\b|vending|kiosk|kaufland|globus|edeka|rewe\b|deutsche post|klinik|wohnheim|sportwagen|mineralöl|headshop|snack|^lokale[rs]? |^dr\. |https?:|www\.|\.(de|com|net)\b|[_@?]|\d{5}/i;
// Betreiber-Angaben, die selbst schon der Name des Automaten sind („LandOmat“, „StuifenKiste“, „Regiomat Rabus“)
const BETREIBER_IST_NAME = /o-?mat\b|automat\b|box\b|kiste\b|regio|tresor\b|\b24\b|häusle\b|tankstelle\b|milcheck\b/i;
// Namen aus der Quelle, die als Gattungswort stehen bleiben dürfen („Milchhäusle Hof Müller“); sonst die Art des Eintrags
const NAME_ALS_GATTUNG = /^(regio-?mat|regio-?box|milch-?tankstelle|milch-?automat|frischmilch-?automat|milchhäusle|eier-?automat|eierhäusle|kartoffel-?kiste|lebensmittel-?automat|verkaufs-?automat|wurst-?automat|grillfleisch-?automat|honig-?automat|frische-?automat|schlemmerbox)$/i;

const MAX_LAENGE = 45;

// Betreiber-Angabe für den Namen aufbereiten; null, wenn sie sich nicht eignet
export function betreiberFuerName(roh) {
  if (!roh) return null;
  let b = String(roh).replace(/\s*\([^)]*\)\s*/g, ' ').replace(/[„“”"]/g, '').replace(/\s+/g, ' ').trim();
  // Anschrift oder Inhaber hinter dem Komma weglassen („Christiansen-Hof, Klockries 58“)
  const komma = b.indexOf(',');
  if (komma > 0 && (/\d/.test(b.slice(komma)) || /^,\s*inh/i.test(b.slice(komma)))) b = b.slice(0, komma).trim();
  b = b.replace(/^(fa\.|firma)\s+/i, '');
  if (/^[^a-zäöüß]+$/.test(b) && /[A-ZÄÖÜ]{4}/.test(b)) b = b.toLowerCase().replace(/(^|[\s\-/])([a-zäöü])/g, (m, a, c) => a + c.toUpperCase());
  if (b.length < 3 || b.length > MAX_LAENGE || BETREIBER_GATTUNG.test(b) || BETREIBER_FREMD.test(b)) return null;
  return b;
}

// „am Hofladen Müller“, „an der Gärtnerei Schmidt“, „bei Müllers Hofladen“ – richtet sich nach dem ersten Wort des Namens
export function beiHofladen(name) {
  const n = String(name || '').replace(/\s+/g, ' ').trim();
  // Werbezeilen statt Namen („Eier und Kartoffeln - frisch täglich“) eignen sich nicht
  if (n.length < 3 || n.length > MAX_LAENGE || /^die /i.test(n) || /\s[-–|]\s|[:!]/.test(n)) return null;
  const artikel = n.match(/^(der|das) (.+)$/i);
  if (artikel) return `am ${artikel[2]}`;
  const w = n.split(' ');
  const erstes = (w[0].endsWith('-') && w[1] === 'und' && w[2] ? w[2] : w[0]).replace(/^(bio|bioland|demeter|naturland)-/i, '');
  if (/(hof|laden|lädle|lädele|lädchen|markt|gut|café|stand|haus|häusle|stadl|stall|garten)$/i.test(erstes)) return `am ${n}`;
  if (/(erei|mühle|farm|domäne|schule|scheune|manufaktur|genossenschaft)$/i.test(erstes) || /(^|-)alm$/i.test(erstes)) return `an der ${n}`;
  return `bei ${n}`;
}

// Straße ohne Hausnummer; null bei Sammelangaben („A-Straße 7, B-Straße 19“)
export function strasseOhneNummer(strasse) {
  const s = String(strasse || '').replace(/\s+/g, ' ').trim();
  if (!s || /[,;/]/.test(s)) return null;
  const ohne = s.replace(/\s+\d+\s*[a-zA-Z]?(\s*[-–]\s*\d+\s*[a-zA-Z]?)?$/, '').trim();
  return ohne.length >= 3 && !/^\d/.test(ohne) ? ohne : null;
}

// Neuer Name für einen Automaten mit Gattungsnamen. e: { art, name, betreiber, strasse, ortAnzeige },
// hofladen: Name des nächsten benannten Hofladens unter 50 m (oder null).
// Ergebnis: { titel, namenstyp: 'betreiber' | 'hofladen' | 'strasse' } oder null (Name bleibt wie bisher).
export function automatName(e, hofladen = null) {
  const n = (e.name || '').replace(/^(der|die|das) /i, '').trim();
  let gattung = NAME_ALS_GATTUNG.test(n) ? n : e.art;
  gattung = gattung[0].toUpperCase() + gattung.slice(1);
  const b = betreiberFuerName(e.betreiber);
  if (b) {
    if (BETREIBER_IST_NAME.test(b)) return { titel: b, namenstyp: 'betreiber' };
    const fam = b.match(/^(fam\.?|familie|famiie)\s+(.+)$/i), fams = b.match(/^familien\s+(.+)$/i);
    const titel = fams ? `${gattung} der Familien ${fams[1]}` : fam ? `${gattung} der Familie ${fam[2]}` : `${gattung} ${b}`;
    return { titel, namenstyp: 'betreiber' };
  }
  const bei = hofladen && beiHofladen(hofladen);
  if (bei) return { titel: `${gattung} ${bei}`, namenstyp: 'hofladen' };
  const str = strasseOhneNummer(e.strasse);
  if (str) return { titel: `${gattung} ${str}, ${e.ortAnzeige}`, namenstyp: 'strasse', strasse: str };
  return null;
}
