// Bausteine der Hofseiten, die sich nur aus unseren Daten rechnen lassen: nächster Wochenmarkt, gleiches Angebot in der
// Nähe, Saison im laufenden Monat. Ohne Abhängigkeiten, damit testbar. Eingebaut in scripts/build/hoefe.mjs.
// Alle drei hängen von Nachbarn oder vom Monat ab und gehören deshalb NICHT in den Seitenhash (scripts/seitenhash.mjs).

const TAG = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
const uhr = (m) => `${String(Math.floor(m / 60) % 24 || (m >= 1440 ? 24 : 0)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const und = (l) => l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} und ${l[l.length - 1]}`;

// Markttage aus der ausgewerteten Woche (parse() aus static/oh.js): „Mi und Sa 07:00–13:00“.
// Nur Tage mit Markt; leer, wenn nichts auswertbar ist oder der Platz „rund um die Uhr“ eingetragen ist (kein Markttag).
export function markttage(woche) {
  if (!woche || !woche.some((iv) => iv?.length)) return '';
  if (woche.every((iv) => iv?.length === 1 && iv[0][0] === 0 && iv[0][1] >= 1440)) return '';
  const gruppen = new Map(); // Zeiten → Tage
  woche.forEach((iv, i) => { if (!iv?.length) return; const z = iv.map(([a, b]) => `${uhr(a)}–${uhr(b)}`).join(', ');
    if (!gruppen.has(z)) gruppen.set(z, []); gruppen.get(z).push(i); });
  const tage = (ts) => { // ab drei aufeinanderfolgenden Tagen als Spanne („Di–Sa“)
    const teile = [];
    for (let i = 0; i < ts.length; i++) { let j = i; while (j + 1 < ts.length && ts[j + 1] === ts[j] + 1) j++;
      if (j - i >= 2) { teile.push(`${TAG[ts[i]]}–${TAG[ts[j]]}`); i = j; } else teile.push(TAG[ts[i]]); }
    return und(teile);
  };
  return [...gruppen].map(([z, ts]) => `${tage(ts)} ${z}`).join('; ');
}

// Nächster Markt aus einer nach Entfernung sortierten Liste [[km, markt], …]: der nächste; hat er keine Zeiten und liegt
// ein Markt mit Zeiten höchstens `umweg` km weiter, dann dieser (Markttage sind die nützlichere Angabe).
export function waehleMarkt(sortiert, { maxKm = 15, umweg = 5 } = {}) {
  const nah = sortiert.filter(([d]) => d <= maxKm);
  if (!nah.length) return null;
  if (nah[0][1].tage) return nah[0];
  return nah.find(([d, m]) => m.tage && d <= nah[0][0] + umweg) || nah[0];
}

// Hauptprodukt eines Eintrags: 1. was die Art vorgibt (Eierautomat → Eier), 2. was der Name nennt, 3. das seltenste
// Produkt im Angebot (das unterscheidet den Hof am ehesten); Nebensortiment nur, wenn es nichts anderes gibt.
const NEBEN = new Set(['tierfutter', 'weihnachtsbaeume', 'marmelade', 'nudeln', 'blumen', 'getraenke', 'brot']);
export function hauptprodukt(e, { artKat = {}, regeln = [], haeufigkeit = new Map() } = {}) {
  const kat = e.kat || [];
  if (!kat.length) return null;
  const vonArt = (artKat[e.art] || []).find((k) => kat.includes(k));
  if (vonArt) return vonArt;
  const selten = (l) => [...l].sort((a, b) => (haeufigkeit.get(a) || 0) - (haeufigkeit.get(b) || 0) || a.localeCompare(b))[0];
  const imNamen = regeln.filter(([k, re]) => kat.includes(k) && re.test(e.name || '')).map(([k]) => k);
  if (imNamen.length) return selten(imNamen);
  const haupt = kat.filter((k) => !NEBEN.has(k));
  return selten(haupt.length ? haupt : kat);
}

// Die nächsten Höfe mit demselben Hauptprodukt aus einer nach Entfernung sortierten Liste [[km, eintrag], …].
// Noindex-Seiten (duenn, leer) nur, wenn es keine indexierbare Alternative gibt; Einträge aus `meiden`
// (stehen schon unter „Weitere Hofläden in der Nähe“) werden nicht wiederholt.
export function waehleNachbarn(sortiert, { n = 3, meiden = new Set() } = {}) {
  const indexierbar = sortiert.filter(([, x]) => !x.duenn && !x.leer);
  return (indexierbar.length ? indexierbar : sortiert).filter(([, x]) => !meiden.has(x)).slice(0, n);
}

// Stand einer Sorte im Monat: 'frisch' (Erntezeit), 'lager' (Lagerware) oder null
export const saisonStatus = (frisch = [], lager = [], monat) => frisch.includes(monat) ? 'frisch' : lager.includes(monat) ? 'lager' : null;

// Sorten des Monats für die Produktgruppen eines Hofs (obst, gemuese, kartoffeln): { frisch, lager, gruppen } oder null.
// Nennt der Hof in einer Gruppe selbst Sorten (`eigene`, z. B. Spargel), bleibt die Gruppe draußen: Dann wäre die ganze
// Gemüseliste eine Vermutung, und der Stand der genannten Sorten steht schon in deren eigener Zeile.
export function saisonAmHof(kat, sorten, monat, { eigene = new Set(), max = 8 } = {}) {
  const benannt = new Set([...eigene].map((s) => s.gruppe));
  const passt = sorten.filter((s) => kat.includes(s.gruppe) && !benannt.has(s.gruppe));
  const frisch = passt.filter((s) => saisonStatus(s.frisch, s.lager, monat) === 'frisch').slice(0, max);
  const lager = passt.filter((s) => saisonStatus(s.frisch, s.lager, monat) === 'lager').slice(0, max);
  return frisch.length || lager.length ? { frisch, lager, gruppen: [...new Set([...frisch, ...lager].map((s) => s.gruppe))] } : null;
}
