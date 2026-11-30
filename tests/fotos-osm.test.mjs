// Fotos aus Wikimedia Commons: nur einzelne Dateien mit CC0, CC BY oder CC BY-SA; Auslieferung vom eigenen Server (R2)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { commonsTitel, lizenzAus } from '../scripts/fotos-osm.mjs';
import { bildAntwort, bilderVerwalten, BILD_NAME } from '../src/bilder.js';
import { hofKern } from '../scripts/seitenhash.mjs';
import { ROOT, PUB } from './hilfen.mjs';

test('Commons-Datei aus den OSM-Angaben; Kategorien und fremde Bildadressen zählen nicht', () => {
  assert.equal(commonsTitel({ image: 'https://commons.wikimedia.org/wiki/File:Hofladen_M%C3%BCller.jpg' }), 'File:Hofladen Müller.jpg');
  assert.equal(commonsTitel({ wikimedia_commons: 'File:Hof Linde 2020.jpg' }), 'File:Hof Linde 2020.jpg');
  assert.equal(commonsTitel({ image: 'https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/Hof_x.jpg/640px-Hof_x.jpg' }), 'File:Hof x.jpg');
  assert.equal(commonsTitel({ wikimedia_commons: 'Category:Hofladen Linde' }), null);
  assert.equal(commonsTitel({ image: 'https://www.hof-linde.de/bild.jpg' }), null);
  assert.equal(commonsTitel({ wikimedia_commons: 'Category:Hof', image: 'File:Hof.jpg' }), 'File:Hof.jpg');
});

test('Lizenz: nur CC0, CC BY und CC BY-SA, mit Urheber', () => {
  const m = (kurz, name, artist = '<a href="//commons.wikimedia.org/wiki/User:X">Max &amp; Moritz</a>', url) => ({ License: { value: kurz }, LicenseShortName: { value: name }, Artist: { value: artist }, ...(url ? { LicenseUrl: { value: url } } : {}) });
  assert.deepEqual(lizenzAus(m('cc-by-sa-4.0', 'CC BY-SA 4.0', undefined, 'https://creativecommons.org/licenses/by-sa/4.0')), { lizenz: 'CC BY-SA 4.0', lizenzUrl: 'https://creativecommons.org/licenses/by-sa/4.0', urheber: 'Max & Moritz' });
  assert.deepEqual(lizenzAus(m('cc-by-3.0-de', 'CC BY 3.0 de')), { lizenz: 'CC BY 3.0 DE', lizenzUrl: 'https://creativecommons.org/licenses/by/3.0/de/', urheber: 'Max & Moritz' });
  assert.equal(lizenzAus(m('cc0', 'CC0', '')).lizenz, 'CC0 1.0');
  for (const [k, n] of [['pd', 'Public domain'], ['gfdl', 'GFDL'], ['cc-by-nc-2.0', 'CC BY-NC 2.0'], ['cc-by-nd-4.0', 'CC BY-ND 4.0'], ['', ''], ['fal', 'FAL']]) assert.equal(lizenzAus(m(k, n)), null, k);
  assert.equal(lizenzAus(m('cc-by-4.0', 'CC BY 4.0', '')), null, 'CC BY ohne Urheber lässt sich nicht richtig nennen');
  assert.equal(lizenzAus(m('cc-by-4.0', 'CC BY 4.0', 'A', 'https://example.org/lizenz')), null);
  assert.equal(lizenzAus(undefined), null);
});

const r2 = () => {
  const ablage = new Map();
  return { ablage, KARTEN: {
    get: async (k) => (ablage.has(k) ? { body: ablage.get(k) } : null),
    put: async (k, v) => { ablage.set(k, v); },
    delete: async (k) => { ablage.delete(k); },
    list: async ({ prefix }) => ({ objects: [...ablage].filter(([k]) => k.startsWith(prefix)).map(([key, v]) => ({ key, size: v.length })), truncated: false }),
  } };
};
const jpeg = () => { const b = new Uint8Array(2000); b.set([0xff, 0xd8, 0xff, 0xe0]); return b; };
const ctx = { waitUntil() {} };

test('Bilder: Hochladen nur als JPEG mit gültigem Namen, Auslieferung mit langem Cache, sonst 404', async () => {
  const env = r2();
  const u = (q) => new URL(`https://hofladenliste.de/api/verwaltung/bilder?${q}`);
  const put = (q, body) => bilderVerwalten(new Request(u(q), { method: 'PUT', body }), env, u(q));
  assert.equal((await put('aktion=hochladen&datei=n1-0123abcd.jpg', jpeg())).status, 200);
  assert.equal((await put('aktion=hochladen&datei=../geheim.jpg', jpeg())).status, 400);
  assert.equal((await put('aktion=hochladen&datei=n2-0123abcd.jpg', new Uint8Array(2000))).status, 400, 'kein JPEG');
  assert.deepEqual((await (await bilderVerwalten(new Request(u('aktion=liste')), env, u('aktion=liste'))).json()).dateien, [{ datei: 'n1-0123abcd.jpg', groesse: 2000 }]);
  const hole = (p) => { const url = new URL(`https://hofladenliste.de${p}`); return bildAntwort(new Request(url), env, ctx, url); };
  const ok = await hole('/bilder/n1-0123abcd.jpg');
  assert.equal(ok.status, 200);
  assert.equal(ok.headers.get('content-type'), 'image/jpeg');
  assert.match(ok.headers.get('cache-control'), /immutable/);
  assert.equal((await hole('/bilder/n9-0123abcd.jpg')).status, 404);
  assert.equal((await hole('/bilder/de-20261118.pmtiles')).status, 404, 'andere Dateien im Bucket sind nicht erreichbar');
  assert.ok(BILD_NAME.test('w123-ab12cd34.jpg') && !BILD_NAME.test('w123.jpg'));
  const l = u('aktion=loeschen&datei=n1-0123abcd.jpg');
  await bilderVerwalten(new Request(l, { method: 'POST' }), env, l);
  assert.equal(env.ablage.size, 0);
});

test('Seitenhash: ein Foto ändert den Hash nur der eigenen Seite', () => {
  const e = { name: 'Hof', kat: [], k: { code: 'x' } };
  assert.deepEqual(hofKern(e), hofKern({ ...e, foto: undefined }));
  assert.notDeepEqual(hofKern(e), hofKern({ ...e, foto: { datei: '/bilder/n1-0123abcd.jpg' } }));
});

test('Hofseiten mit Foto nennen Urheber, Lizenz und Quelle direkt am Bild; das Bild kommt vom eigenen Server', () => {
  const datei = join(ROOT, 'data', 'fotos-osm.json');
  const fotos = existsSync(datei) ? JSON.parse(readFileSync(datei, 'utf8')) : {};
  const stand = JSON.parse(readFileSync(join(ROOT, 'src', 'generated', 'eintraege.json'), 'utf8'));
  let geprueft = 0;
  for (const [id, f] of Object.entries(fotos)) {
    assert.match(f.datei, /^\/bilder\/[nwr]\d+-[0-9a-f]{8}\.jpg$/);
    assert.match(f.lizenz, /^(CC0 1\.0|CC BY(-SA)? \d\.\d( [A-Z]{2,3})?)$/);
    assert.match(f.lizenzUrl, /^https:\/\/creativecommons\.org\//);
    assert.match(f.quelle, /^https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
    if (f.lizenz !== 'CC0 1.0') assert.ok(f.urheber, `${id}: Urheber fehlt`);
    const sid = id.replace(/^(.)[a-z]+\//, '$1');
    const zeile = (Array.isArray(stand) ? stand : []).find((z) => z.includes(sid));
    if (!zeile) continue;
    const html = readFileSync(join(PUB, 'hof', zeile[2], 'index.html'), 'utf8');
    const fig = html.match(/<figure class="hof-foto">[\s\S]*?<\/figure>/)?.[0] || '';
    assert.ok(fig.includes(`src="${f.datei}"`), id);
    assert.ok(fig.includes(f.lizenz) && fig.includes('Wikimedia Commons') && (!f.urheber || fig.includes(f.urheber.replace(/&/g, '&amp;'))), id);
    assert.ok(!/src="https?:/.test(fig), 'kein Bild von fremden Servern');
    geprueft++;
  }
  assert.ok(geprueft === Object.keys(fotos).length || geprueft > 0 || !Object.keys(fotos).length);
});
