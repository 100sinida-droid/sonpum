// /sitemap.xml — 홈, 단지 목록, 단지별 페이지(5,000곳)를 검색엔진에 알려 줍니다.
export async function onRequest({ request, env }) {
  const origin = new URL(request.url).origin;
  const txt = await (await env.ASSETS.fetch(new URL('/data.js', request.url))).text();
  const up = (txt.match(/updated:\s*"([^"]+)"/) || [])[1] || new Date().toISOString().slice(0, 10);
  const m = txt.match(/complexes:\s*`([\s\S]*?)`/);
  const n = m ? m[1].trim().split('\n').length : 0;
  const urls = [`${origin}/`, `${origin}/apt/`];
  for (let i = 0; i < n; i++) urls.push(`${origin}/apt/${i}`);
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    urls.map((u, i) => `<url><loc>${u}</loc><lastmod>${up}</lastmod><changefreq>${i < 2 ? 'daily' : 'weekly'}</changefreq><priority>${i < 2 ? '1.0' : '0.7'}</priority></url>`).join('\n') +
    `\n</urlset>\n`;
  return new Response(xml, { headers: { 'content-type': 'application/xml; charset=utf-8', 'cache-control': 'public, max-age=3600' } });
}
