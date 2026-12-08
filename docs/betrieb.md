# Betrieb von hofladenliste.de

## Abläufe (GitHub Actions)

| Workflow | Wann | Was |
| --- | --- | --- |
| Daten aktualisieren | Mo und Do nachts, bei Änderungen am Import | OSM-Daten holen, `data/osm-eintraege.json` und `data/seiten-stand.json` committen, Deploy |
| Offene Quellen aktualisieren | monatlich am 26., von Hand | Overture Maps, Foursquare Open Source Places (Secret `HUGGINGFACE_KEY`), Karte von morgen und offene Verwaltungsdaten laden (`scripts/fetch-*`), unsichere Kandidaten über die Website des Hofs prüfen (`scripts/websites-pruefen.mjs`), auswählen und abgleichen (`scripts/import-quellen.mjs`): `data/offene-quellen.json`, `data/website-pruefung.json`, Deploy |
| Angaben von Hof-Websites | monatlich am 1. | Öffnungszeiten (OSM-Format oder Freitext), Sortiment, Bezahlarten, Selbstbeschreibung und Kontakt von den eigenen Websites der Höfe (`data/ergaenzungen.json`, je Feld mit Quelle und Abrufdatum). Geprüfte Websites erst nach 90 Tagen wieder; ein Lauf hört nach 270 Minuten auf, der Rest folgt im nächsten. Regeln: `scripts/hofwebsite.mjs` |
| Fotos aus OpenStreetMap | monatlich am 2. | OSM-Angaben `image`/`wikimedia_commons`: einzelne Commons-Dateien mit CC0, CC BY oder CC BY-SA verkleinert in den R2-Bucket (`bilder/`), Urheber und Lizenz in `data/fotos-osm.json` (braucht `ADMIN_TOKEN`) |
| Betreiberdaten übernehmen | täglich | freigegebene Meldungen aus `/verwaltung/` nach `data/betreiber.json` und `data/fotos/`, Deploy |
| Nur deployen | von Hand | Cloudflare-Build auslösen |
| Live-Prüfung | nach jedem Deploy | Statuscodes, Weiterleitungen, PageSpeed (mobil) |
| Tests | bei jedem Push auf einen Branch | Build und `npm test` |

## Secrets

| Wo | Name | Wofür |
| --- | --- | --- |
| GitHub | `CF_DEPLOY_HOOK` | Cloudflare-Deploy auslösen |
| GitHub | `PAGESPEED_API_KEY` | PageSpeed in der Live-Prüfung (optional) |
| GitHub **und** Cloudflare-Worker `hofladen` | `ADMIN_TOKEN` | Verwaltung `/verwaltung/` und Übernahme der Freigaben – in beiden derselbe Wert, mindestens 20 Zeichen |

## Meldungen moderieren

1. `https://hofladenliste.de/verwaltung/` öffnen und mit `ADMIN_TOKEN` anmelden.
2. Meldung prüfen (bei Übernahmen: Ist die E-Mail-Adresse plausibel dem Betrieb zuzuordnen? Im Zweifel nachfragen), bei Bedarf die Angaben im JSON korrigieren.
3. **Freigeben**: Der tägliche Workflow übernimmt die Angaben und Fotos, danach sind sie live. Eilig? Workflow „Betreiberdaten übernehmen“ von Hand starten.
4. **Ablehnen** löscht die Fotos sofort.

Angaben aus Meldungen haben Vorrang vor OpenStreetMap. Einen freigegebenen Datensatz zurücknehmen: Eintrag aus `data/betreiber.json` löschen und committen.

## Tipps von Besuchern

Auf jeder Hofseite steht die Zeile „Warst du hier? Schreib einen Tipp“ (Anker `#tipp`, dorthin führt auch der QR-Code des Aushangs). Das Formular hat ein Textfeld und Turnstile, keine Anmeldung und keine E-Mail-Adresse. Je Hof, Tag und IP-Adresse geht ein Tipp, höchstens fünf am Tag; Links im Text werden abgelehnt.

1. In `/verwaltung/` → „Tipps“ stehen neue Tipps mit Status „neu“. Nichts erscheint ohne Freigabe.
2. **Freigeben** oder **Ablehnen**. Freigegebene Tipps übernimmt der Workflow „Betreiberdaten übernehmen“ nach `data/betrieb-export.json`; nach dem Deploy stehen sie auf der Hofseite unter „Was Besucher sagen“ (dann weiter oben, vor „Über …“).
3. Tipps sind keine Bewertungen: keine Sterne, kein `aggregateRating`, keine strukturierten Daten.

## Statistik

In `/verwaltung/` → „Statistik“: Suchen (PLZ, Ort, Standort), meistgesuchte Kreise und PLZ, Produkte, Klicks auf Route/Telefon/Website, Filter und „In meiner Nähe“ – als anonyme Tageszähler.

## Regeln

- Keine Daten, Texte oder Bilder anderer Verzeichnisse übernehmen.
- Listenseiten erst ab 3 Einträgen indexieren (`MIN_SEITE` in `scripts/build/grundlagen.mjs`).
- URLs nicht ändern; wenn doch, leitet das Seitenarchiv (`data/seiten-stand.json`) automatisch per 301 weiter.
- Keine `_redirects`-Regeln für `/…/index.html`: Cloudflare wendet sie auch auf die interne Abfrage des Workers an (alle Seiten wären 404).

## Offene Quellen

Weitere Quellen neben OSM, alle ohne Share-Alike und ohne Daten von Wettbewerbern:

| Quelle | Lizenz | ID-Präfix | Rang |
| --- | --- | --- | --- |
| Offene Verwaltungsdaten (Rothenburg o. d. T., BayernCloud Tourismus) | CC0 / CC BY 4.0 (nur solche Einträge) | `g-` | 1 |
| Karte von morgen (OpenFairDB) | CC0-1.0 | `k-` | 2 |
| Overture Maps Places | CDLA-Permissive-2.0 / Apache-2.0 | `o-` | 3 |
| Foursquare Open Source Places (Hugging Face, zugangsbeschränkt) | Apache-2.0 | `f-` | 4 |

- **Neue Einträge** nur mit eindeutigem Namen (Hofladen, Hofverkauf, Milchtankstelle …, Konfidenz ≥ 0,7), Hof-Namen wie Obsthof/Biohof mit Hof-Kategorie (≥ 0,8) oder wenn die Quelle den Ort selbst als Hofladen/Direktvermarkter einordnet (Schlagwort bei der Karte von morgen, Direktvermarkter-Datensatz). Regeln: `scripts/quellen.mjs`.
- **Website-Prüfung:** Kandidaten, denen nur die Konfidenz fehlt, werden aufgenommen, wenn ihre eigene Website einen Hofladen, Hofverkauf o. ä. erwähnt (Ergebnis je URL in `data/website-pruefung.json`, erneute Prüfung nach 180 Tagen).
- **Keine Doppelungen:** Ein Kandidat entfällt, wenn ein Eintrag weniger als 150 m entfernt ist oder bis 2 km mit ähnlichem Namen – gegen OSM und zwischen den Quellen. Kennen mehrere Quellen denselben Hof, gewinnt der bereits veröffentlichte Eintrag, sonst die Quelle mit dem kleineren Rang; Felder der anderen Quellen werden ergänzt. Der Build prüft bei jedem Lauf erneut gegen OSM.
- **Ergänzungen** für OSM-Einträge: Telefon, Website, E-Mail, Facebook/Instagram, Adresse und Öffnungszeiten (als Text), nur leere Felder, je Feld mit Quelle.
- **Ausfall einer Quelle:** Schlägt ein Abruf fehl, bleiben deren bisherige Einträge und Ergänzungen erhalten. Liefert eine Quelle 30 % weniger neue Einträge als zuvor, wird nichts überschrieben (`ERLAUBE_SCHWUND=1` erzwingt es).
- **Foursquare:** Der Schlüssel `HUGGINGFACE_KEY` gehört zum Hugging-Face-Konto, das den Bedingungen auf huggingface.co/datasets/foursquare/fsq-os-places zugestimmt hat (fine-grained Token mit „Read access to public gated repos“).

## Recherche-Funde übernehmen

Funde aus einer Recherche-Datenbank (SQLite mit Tabelle `anreicherung`) übernimmt
`node scripts/recherche-uebernehmen.mjs pfad/zur/hofladen.sqlite` nach `data/recherche.json`.
Übernommen werden nur Konfidenz „hoch“ und „mittel“, keine Branchenbücher oder kommerziellen
Verzeichnisse. Die Funde füllen im Build nur leere Felder und werden auf der Hofseite mit Quelle
und Stand genannt. Öffnungszeiten werden nur strukturiert übernommen, wenn sie eindeutig lesbar
sind (`--test` prüft den Parser), sonst als Text.

## Lokale Hofsuche für dünne Hofseiten

`scripts/hofsuche-lokal.mjs` läuft auf dem eigenen Rechner (nicht in den Workflows, weil viele Hof-Websites GitHub-Adressen
mit HTTP 403 sperren). Für jede dünne Hofladen-Seite (`e.duenn`) ohne Website sucht es „Name Ort“ über die **Brave Search API**
(offizielle Schnittstelle, kein Google-Scraping) und prüft höchstens drei Treffer. Branchenbücher, Portale und Wettbewerber
fallen vorher weg (`GESPERRT` in `scripts/hofsuche.mjs`). Abruf und Auswertung wie im Monatslauf (`seitenVon`, `auswerten`:
robots.txt, Bezug über PLZ oder Namen). Dazu Straße mit Hausnummer direkt vor der PLZ des Eintrags.

Optional bestätigt ein kleines Sprachmodell (Standard `claude-haiku-5-5`) den Betrieb und schlägt Straße und Öffnungszeiten vor,
wo die Regeln nichts fanden. Übernommen wird nur, was der Code am Seitentext nachweist (`kiStrassePruefen`, `kiZeitenPruefen`:
wörtliche Textstelle, gleiche Uhrzeiten, genannte Tage geöffnet, kein Vorbehalt/Datum/anderer Betriebsteil, kein weiterer Block).

```sh
# Schlüssel in .env.lokal (nicht im Repo): BRAVE_API_KEY=…  und optional ANTHROPIC_API_KEY=…
node scripts/hofsuche-lokal.mjs --max=50          # Probelauf; weitere Läufe machen dort weiter (Cache in .hofsuche/)
# .hofsuche/bericht.csv gegenlesen (Stichprobe), dann:
node scripts/hofsuche-lokal.mjs --uebernehmen      # → data/recherche.json (nur leere Felder, Quelle auf der Hofseite)
```

Weitere Schalter: `--plz=03` (PLZ-Anfang), `--id=<ID>`, `--ohne-ki`, `--modell=…`, `--neu` (alles neu bestimmen),
beim Übernehmen `--ohne-ki-zeiten` (nur von festen Regeln gefundene Zeiten). Sortiment und Beschreibung holt der Monatslauf
„Öffnungszeiten von Hof-Websites“, sobald die Website bekannt ist.

## Kontakt

Für alles, wo eine E-Mail-Adresse gebraucht wird (Impressum, Datenschutz, Formular, Bots, Dienste): **hofladenliste@gmail.com**. Die Adresse steht zentral in `site.config.json`.
