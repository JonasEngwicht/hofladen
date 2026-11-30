// Tipp-Bereich der Hofseiten (scripts/tipps.mjs): Zeile ohne Tipps, voller Bereich mit Tipps, Hash-Kern unverändert
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { tippsHtml, tippsKern } from '../scripts/tipps.mjs';

const datum = (t) => t.split('-').reverse().join('.');
const TIPPS = [
  { sid: 'n1', merkmale: 'eier,freundlich', text: 'Samstags gibt es <b>frisches</b> Brot.', name: 'Anna', geaendert: '2026-11-02T10:00:00Z' },
  { sid: 'n1', merkmale: 'eier', text: null, name: null, geaendert: '2026-11-03T10:00:00Z' },
];

test('ohne Tipps: nur eine Zeile, kein Kasten, keine Überschrift', () => {
  const h = tippsHtml({ sid: 'n1' }, datum);
  assert.match(h, /^<section class="tipps tipp-zeile" id="tipp" data-tipps="n1">/);
  assert.doesNotMatch(h, /class="block|<h2|Noch keine Tipps/);
  assert.match(h, /Warst du hier\? <button type="button" class="link" data-tipp-oeffnen>Schreib einen Tipp<\/button>/);
  assert.match(h, /<form class="betrieb-form tipp-form" data-tipp-form hidden>/);
});

test('mit Tipps: voller Bereich mit Merkmalen, Text, Vorname und Datum; Text wird maskiert; Formular bleibt erreichbar', () => {
  const h = tippsHtml({ sid: 'n1', tipps: TIPPS }, datum);
  assert.match(h, /^<section class="block tipps" data-tipps="n1"><h2>Was Besucher sagen<\/h2>/);
  assert.match(h, /👍 tolle Eier <b>2<\/b>/);
  assert.match(h, /Samstags gibt es &lt;b&gt;frisches&lt;\/b&gt; Brot\./);
  assert.match(h, /Anna, 02\.11\.2026/);
  assert.equal((h.match(/<li>/g) || []).length, 1, 'nur Tipps mit Text in der Liste');
  assert.equal((h.match(/ id="tipp"/g) || []).length, 1);
  assert.match(h, /data-tipp-oeffnen/);
  assert.doesNotMatch(h, /schema\.org|itemprop|aggregateRating|★/);
});

test('Hash-Kern bleibt die Fassung bis 30.11.2026 (sonst bekämen alle Hofseiten ein neues lastmod)', () => {
  const sha = (s) => createHash('sha1').update(s).digest('hex');
  assert.equal(sha(tippsKern({ sid: 'n1' }, datum)), 'fd58bf82db1f278dc98260fe35a3bf21de76c189');
  assert.equal(sha(tippsKern({ sid: 'n1', tipps: TIPPS }, datum)), 'd072d29b20b28515e1ee703c1d78a2f662fcbff4');
});
