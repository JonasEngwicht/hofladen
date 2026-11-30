// Regeln, welche Hofseiten nicht in den Suchindex sollen. Benutzt vom Build (scripts/build/daten.mjs) und von den Tests.
// Die Seiten bleiben immer erreichbar und in Listen, Suche und Karte – „noindex“ betrifft nur Suchmaschinen und die Sitemap.

// Automat ohne Angaben (Entscheidung von Jonas, 30.11.2026): nur ein Gattungsname („Regiomat in X“, „Eierautomat in X“),
// keine Zeiten, kein Kontakt, kein Betreiber, keine Beschreibung und kein Angebot über die Art hinaus (artKat: Kategorien,
// die schon aus der Art folgen, z. B. Eierautomat → eier). Die Seite sagt dann nur „hier steht ein Automat“.
// Sobald eine Angabe dazukommt (OpenStreetMap, pflege/, Betreiber), wird die Seite wieder indexiert.
// Automaten mit eigenem Namen oder irgendeiner Angabe bleiben wie bisher immer indexiert (auch ohne Kontakt, Straße, Zeiten).
export function automatLeer(e, artKat = []) {
  if (e.typ !== 'automat') return false;
  const gattungsname = e.titel !== (e.name || '').trim();
  const ohneKontakt = !e.telefon && !e.website && !e.email;
  const ohneZeiten = !e.oeffnungszeiten && !e.oeffnungszeiten_text;
  const nurArt = !(e.kat || []).some((k) => !artKat.includes(k));
  return gattungsname && ohneKontakt && ohneZeiten && !e.betreiber && !e.beschreibung && nurArt;
}
