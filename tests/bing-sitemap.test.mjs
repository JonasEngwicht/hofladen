import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';

const SKRIPT = new URL('../scripts/bing-sitemap.mjs', import.meta.url).pathname;
const lauf = (env) => spawnSync(process.execPath, [SKRIPT], { env: { PATH: process.env.PATH, ...env }, encoding: 'utf8' });

test('Bing-Sitemap: ohne Schlüssel Abbruch, im Probelauf wird nichts gesendet und die https-Sitemap genannt', () => {
  const ohne = lauf({});
  assert.equal(ohne.status, 1);
  assert.match(ohne.stderr, /BING_WEBMASTER_API_KEY fehlt/);
  const probe = lauf({ BING_TROCKEN: '1' });
  assert.equal(probe.status, 0);
  assert.match(probe.stdout, /https:\/\/hofladenliste\.de\/sitemap\.xml/);
  assert.match(probe.stdout, /nichts gesendet/);
});
