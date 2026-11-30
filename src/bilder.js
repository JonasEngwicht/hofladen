// Fotos aus Wikimedia Commons (über die OSM-Angaben image und wikimedia_commons): verkleinerte Kopien liegen im R2-Bucket
// unter bilder/<name> und werden vom eigenen Server unter /bilder/<name> ausgeliefert – keine Anfragen an Dritte.
// Der Dateiname enthält einen Hash des Inhalts (n123-ab12cd34.jpg), eine Adresse zeigt also nie auf ein anderes Bild.
// Urheber und Lizenz stehen neben dem Bild auf der Hofseite (data/fotos-osm.json, scripts/fotos-osm.mjs).
export const BILD_NAME = /^[nwr]\d+-[0-9a-f]{8}\.jpg$/;

export async function bildAntwort(request, env, ctx, url) {
  const name = url.pathname.slice('/bilder/'.length);
  if (!BILD_NAME.test(name) || !['GET', 'HEAD'].includes(request.method)) return new Response('Nicht gefunden', { status: 404 });
  if (!env.KARTEN) return new Response('Bilder nicht eingerichtet', { status: 503, headers: { 'Cache-Control': 'no-store' } });
  const cache = typeof caches !== 'undefined' ? caches.default : null;
  const schluessel = new Request(url.origin + url.pathname);
  const treffer = cache && await cache.match(schluessel);
  if (treffer) return treffer;
  const o = await env.KARTEN.get(`bilder/${name}`);
  if (!o) return new Response('Nicht gefunden', { status: 404, headers: { 'Cache-Control': 'public, max-age=300' } });
  const antwort = new Response(o.body, { headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff' } });
  if (cache && request.method === 'GET') ctx.waitUntil(cache.put(schluessel, antwort.clone()));
  return antwort;
}

// Verwaltung: hochladen (PUT, JPEG bis 1,5 MB), liste, loeschen
export async function bilderVerwalten(request, env, url) {
  if (!env.KARTEN) return Response.json({ fehler: 'R2-Bindung KARTEN fehlt' }, { status: 503 });
  const aktion = url.searchParams.get('aktion');
  if (aktion === 'liste') {
    const dateien = [];
    let cursor;
    do {
      const l = await env.KARTEN.list({ prefix: 'bilder/', limit: 1000, cursor });
      dateien.push(...l.objects.map((o) => ({ datei: o.key.slice(7), groesse: o.size })));
      cursor = l.truncated ? l.cursor : null;
    } while (cursor);
    return Response.json({ dateien });
  }
  const datei = url.searchParams.get('datei') || '';
  if (!BILD_NAME.test(datei)) return Response.json({ fehler: 'Dateiname' }, { status: 400 });
  if (aktion === 'loeschen' && request.method === 'POST') { await env.KARTEN.delete(`bilder/${datei}`); return Response.json({ ok: true }); }
  if (aktion === 'hochladen' && request.method === 'PUT') {
    const buf = new Uint8Array(await request.arrayBuffer());
    if (buf.length < 1000 || buf.length > 1_500_000) return Response.json({ fehler: 'Größe' }, { status: 400 });
    if (!(buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff)) return Response.json({ fehler: 'kein JPEG' }, { status: 400 });
    await env.KARTEN.put(`bilder/${datei}`, buf, { httpMetadata: { contentType: 'image/jpeg' } });
    return Response.json({ datei, groesse: buf.length });
  }
  return Response.json({ fehler: 'Aktion unbekannt' }, { status: 400 });
}
