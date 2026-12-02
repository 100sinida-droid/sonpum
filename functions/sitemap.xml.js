// /sitemap.xml — 홈, 단지 목록, 시·군·구별 페이지, 단지별 페이지(전국)를 검색엔진에 알려 줍니다.
export async function onRequest({ request, env }) {
  const origin = new URL(request.url).origin;
  const txt = await (await env.ASSETS.fetch(new URL('/data.js', request.url))).text();
  const up = (txt.match(/updated:\s*"([^"]+)"/) || [])[1] || new Date().toISOString().slice(0, 10);
  const m = txt.match(/complexes:\s*`([\s\S]*?)`/);
  const n = m ? m[1].trim().split('\n').length : 0;
  const urls = [`${origin}/`, `${origin}/today`, `${origin}/apt/`];
  const areas = new Set();
  if (m) m[1].trim().split('\n').forEach((l) => { const c = l.split('|'); const gu = (c[2] || '').split(' ').filter((w) => /[시군구]$/.test(w)).join(' '); if (gu) areas.add((c[1] + ' ' + gu).replace(/ /g, '-')); });
  [...areas].sort().forEach((a) => urls.push(`${origin}/apt/area/${encodeURIComponent(a)}`));
  for (let i = 0; i < n; i++) urls.push(`${origin}/apt/${i}`);
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    urls.map((u, i) => `<url><loc>${u}</loc><lastmod>${up}</lastmod><changefreq>${i < 3 + areas.size ? 'daily' : 'weekly'}</changefreq><priority>${i < 3 ? '1.0' : i < 3 + areas.size ? '0.8' : '0.6'}</priority></url>`).join('\n') +
    `\n</urlset>\n`;
  return new Response(xml, { headers: { 'content-type': 'application/xml; charset=utf-8', 'cache-control': 'public, max-age=3600' } });
}
