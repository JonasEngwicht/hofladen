// Regeln, welche Hofseiten nicht in den Suchindex sollen. Benutzt vom Build (scripts/build/daten.mjs) und von den Tests.
// Die Seiten bleiben immer erreichbar und in Listen, Suche und Karte – „noindex“ betrifft nur Suchmaschinen und die Sitemap.

// Dünner Hofladen (Entscheidung von Jonas, 7.12.2026; vorher seit 26.11. nur „ohne Kontakt, Straße und Zeiten“):
// Im Index bleibt ein Hofladen nur mit mindestens zwei von drei Angaben – Straße, Kontakt (Telefon, Website oder E-Mail),
// Öffnungszeiten. Eine Seite mit nur einer davon (oder keiner) hilft bei der Frage „wo ist das, wann ist offen, wen frage ich“
// zu wenig. Die alte Regel ist darin enthalten: Wer weder Kontakt noch Zeiten hat, kommt höchstens auf eine Angabe.
// Sobald die zweite Angabe dazukommt (OpenStreetMap, pflege/, Betreiber), wird die Seite wieder indexiert.
// Für Automaten gilt das nicht (meist nur eine der drei Angaben): siehe automatLeer() und automatOhneAnhalt().
export function hofDuenn(e) {
  if (e.typ === 'automat') return false;
  const kontakt = !!(e.telefon || e.website || e.email);
  const zeiten = !!(e.oeffnungszeiten || e.oeffnungszeiten_text);
  return [!!e.strasse, kontakt, zeiten].filter(Boolean).length < 2;
}

// Automat ohne Angaben (Entscheidung von Jonas, 30.11.2026): nur ein Gattungsname („Regiomat in X“, „Eierautomat in X“),
// keine Zeiten, kein Kontakt, kein Betreiber, keine Beschreibung und kein Angebot über die Art hinaus (artKat: Kategorien,
// die schon aus der Art folgen, z. B. Eierautomat → eier). Die Seite sagt dann nur „hier steht ein Automat“.
// Sobald eine Angabe dazukommt (OpenStreetMap, pflege/, Betreiber), wird die Seite wieder indexiert.
// Seit 8.12.2026 kommt automatOhneAnhalt() dazu; e.leer ist gesetzt, wenn eine der beiden Regeln greift.
export function automatLeer(e, artKat = []) {
  if (e.typ !== 'automat') return false;
  const gattungsname = e.titel !== (e.name || '').trim();
  const ohneKontakt = !e.telefon && !e.website && !e.email;
  const ohneZeiten = !e.oeffnungszeiten && !e.oeffnungszeiten_text;
  const nurArt = !(e.kat || []).some((k) => !artKat.includes(k));
  return gattungsname && ohneKontakt && ohneZeiten && !e.betreiber && !e.beschreibung && nurArt;
}

// Automat ohne Anhaltspunkt (Entscheidung von Jonas, 8.12.2026, nach der AdSense-Ablehnung „Minderwertige Inhalte“):
// weder Straße noch Kontakt (Telefon, Website, E-Mail) noch Öffnungszeiten – auch mit eigenem Namen, Betreiber oder Angebot.
// Mildere Fassung der Hofladen-Regel: Beim Automaten reicht eine der drei Angaben, beim Hofladen braucht es zwei.
// Die Seite bleibt erreichbar und steht weiter in Listen, PLZ-Suche und Karte.
export function automatOhneAnhalt(e) {
  if (e.typ !== 'automat') return false;
  return !e.strasse && !e.telefon && !e.website && !e.email && !e.oeffnungszeiten && !e.oeffnungszeiten_text;
}
