// Tipps von Besuchern auf den Hofseiten („Was Besucher sagen“). Ohne Abhängigkeiten zum Build, damit testbar.
// Ohne Tipps steht nur eine Zeile („Warst du hier? Schreib einen Tipp“), der volle Bereich erscheint erst mit freigegebenen Tipps.
// Das Formular öffnet static/app.js beim Klick oder über den Anker #tipp (QR-Code auf dem Aushang).
// Keine strukturierten Daten: Tipps sind keine Bewertungen (kein aggregateRating, keine Sterne).
import { esc } from '../static/helfer.js';
import { TIPP_MERKMALE } from '../src/betrieb.js';

const merkmalZahl = (ts) => {
  const z = {};
  for (const t of ts) for (const m of String(t.merkmale || '').split(',').filter((x) => TIPP_MERKMALE[x])) z[m] = (z[m] || 0) + 1;
  return Object.entries(z).sort((a, b) => b[1] - a[1]);
};
const neueste = (ts) => ts.filter((t) => t.text).slice(-5).reverse();
const chips = (ts) => { const z = merkmalZahl(ts); return z.length ? `<p class="tipp-chips">${z.map(([m, n]) => `<span>👍 ${esc(TIPP_MERKMALE[m])}${n > 1 ? ` <b>${n}</b>` : ''}</span>`).join('')}</p>` : ''; };
const texte = (ts, datumDe) => { const l = neueste(ts); return l.length ? `<ul class="tipp-texte">${l.map((t) => `<li><p>${esc(t.text)}</p><p class="leise">${t.name ? `${esc(t.name)}, ` : ''}${esc(datumDe((t.geaendert || '').slice(0, 10)))}</p></li>`).join('')}</ul>` : ''; };

// Ein Textfeld und der Spam-Schutz; Merkmale und Vorname sind freiwillig und eingeklappt. Keine Anmeldung, keine E-Mail-Adresse.
const FORMULAR = `<form class="betrieb-form tipp-form" data-tipp-form hidden>
      <label class="breit">Dein Tipp <textarea name="text" maxlength="280" rows="3" required minlength="15" placeholder="z. B. Samstags gibt es frisches Brot vom Nachbarhof."></textarea></label>
      <details class="breit tipp-mehr"><summary>Mehr sagen (freiwillig)</summary>
        <fieldset><legend>Was war gut? (bis zu 3)</legend><p class="tipp-auswahl">${Object.entries(TIPP_MERKMALE).map(([k, t]) => `<label><input type="checkbox" name="merkmale" value="${k}"> ${esc(t)}</label>`).join('')}</p></fieldset>
        <label>Vorname <input name="name" maxlength="40" autocomplete="given-name"></label>
      </details>
      <div class="breit" data-turnstile></div>
      <button type="submit" class="knopf">Tipp abschicken</button>
      <p class="leise" data-status aria-live="polite">Ohne Anmeldung. Wir lesen jeden Tipp, bevor er erscheint. Zum Schutz vor Spam lädt Cloudflare Turnstile, sobald du schreibst (<a href="/datenschutz/">Datenschutz</a>).</p>
    </form>`;

// Hofseite ohne Tipps: eine Zeile. Mit Tipps: voller Bereich (steht dann weiter oben auf der Seite, siehe hoefe.mjs).
export function tippsHtml(e, datumDe) {
  const ts = e.tipps || [];
  if (!ts.length) return `<section class="tipps tipp-zeile" id="tipp" data-tipps="${esc(e.sid)}">
    <p class="tipp-einladung" data-tipp-einladung>Warst du hier? <button type="button" class="link" data-tipp-oeffnen>Schreib einen Tipp</button> für alle, die nach dir kommen.</p>
    ${FORMULAR}</section>`;
  return `<section class="block tipps" data-tipps="${esc(e.sid)}"><h2>Was Besucher sagen</h2>
    ${chips(ts)}
    ${texte(ts, datumDe)}
    <div id="tipp"><p data-tipp-einladung>Warst du auch hier? <button type="button" class="link" data-tipp-oeffnen>Schreib einen Tipp</button></p>
    ${FORMULAR}</div></section>`;
}

// Für den Seitenhash (scripts/seitenhash.mjs): der Tipp-Bereich in der Fassung bis 30.11.2026, Zeichen für Zeichen.
// So ändert die neue Darstellung keinen Hash und kein lastmod; der Hash springt weiter nur, wenn ein Tipp dazukommt.
// Beim nächsten Erhöhen von HASH_VERSION kann das durch die Tipp-Daten selbst ersetzt werden.
export function tippsKern(e, datumDe) {
  const ts = e.tipps || [];
  const zahl_ = {};
  for (const t of ts) for (const m of String(t.merkmale || '').split(',').filter((x) => TIPP_MERKMALE[x])) zahl_[m] = (zahl_[m] || 0) + 1;
  const texte_ = ts.filter((t) => t.text).slice(-5).reverse();
  return `<section class="block tipps" data-tipps="${esc(e.sid)}"><h2>Was Besucher sagen</h2>
    ${Object.keys(zahl_).length ? `<p class="tipp-chips">${Object.entries(zahl_).sort((a, b) => b[1] - a[1]).map(([m, n]) => `<span>👍 ${esc(TIPP_MERKMALE[m])}${n > 1 ? ` <b>${n}</b>` : ''}</span>`).join('')}</p>` : ''}
    ${texte_.length ? `<ul class="tipp-texte">${texte_.map((t) => `<li><p>${esc(t.text)}</p><p class="leise">${t.name ? `${esc(t.name)}, ` : ''}${esc(datumDe((t.geaendert || '').slice(0, 10)))}</p></li>`).join('')}</ul>` : ''}
    ${ts.length ? '' : '<p class="leise">Noch keine Tipps. Warst du schon dort?</p>'}
    <p><button type="button" class="knopf knopf-hell" data-tipp-oeffnen>Tipp geben</button></p>
    <form class="betrieb-form" data-tipp-form hidden>
      <fieldset class="breit"><legend>Was war gut? (bis zu 3)</legend><p class="tipp-auswahl">${Object.entries(TIPP_MERKMALE).map(([k, t]) => `<label><input type="checkbox" name="merkmale" value="${k}"> ${esc(t)}</label>`).join('')}</p></fieldset>
      <label class="breit">Kurzer Tipp (optional) <textarea name="text" maxlength="280" rows="2" placeholder="z. B. Samstags gibt es frisches Brot vom Nachbarhof."></textarea></label>
      <label>Vorname (optional) <input name="name" maxlength="40" autocomplete="given-name"></label>
      <label>E-Mail für den Bestätigungslink <input name="email" type="email" required autocomplete="email"></label>
      <div class="breit" data-turnstile></div>
      <button type="submit" class="knopf">Tipp abschicken</button>
      <p class="leise" data-status aria-live="polite">Wir prüfen jeden Tipp, bevor er erscheint. Die E-Mail-Adresse wird nicht veröffentlicht. Beim Öffnen lädt Cloudflare Turnstile (Spam-Schutz).</p>
    </form></section>`;
}
