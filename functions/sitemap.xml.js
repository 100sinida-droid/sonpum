// /sitemap.xml — 홈, 단지 목록, 시·군·구별 페이지, 순위·계산기 페이지, 단지별 페이지(전국)를 검색엔진에 알려 줍니다.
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
  // 순위(전국·시도별)와 계산기 페이지
  const SD = ['서울', '경기', '인천', '부산', '대구', '광주', '대전', '울산', '세종', '강원', '충북', '충남', '전북', '전남', '경북', '경남', '제주'];
  urls.push(`${origin}/rank/`, `${origin}/calc/`);
  ['상승률', '하락률', '거래량', '평당가'].forEach((m) => { urls.push(`${origin}/rank/${encodeURIComponent(m)}`); SD.forEach((s) => urls.push(`${origin}/rank/${encodeURIComponent(m)}/${encodeURIComponent(s)}`)); });
  ['취득세-계산기', '중개수수료-계산기', '대출이자-계산기', '평수-계산기'].forEach((c) => urls.push(`${origin}/calc/${encodeURIComponent(c)}`));
  urls.push(`${origin}/weekly`, `${origin}/quiz`, `${origin}/cheongyak/`);
  ['일정', '경쟁률', '줍줍', '입주'].forEach((c) => urls.push(`${origin}/cheongyak/${encodeURIComponent(c)}`));
  const hubs = urls.length;
  for (let i = 0; i < n; i++) urls.push(`${origin}/apt/${i}`);
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    urls.map((u, i) => `<url><loc>${u}</loc><lastmod>${up}</lastmod><changefreq>${i < hubs ? 'daily' : 'weekly'}</changefreq><priority>${i < 3 ? '1.0' : i < hubs ? '0.8' : '0.6'}</priority></url>`).join('\n') +
    `\n</urlset>\n`;
  return new Response(xml, { headers: { 'content-type': 'application/xml; charset=utf-8', 'cache-control': 'public, max-age=3600' } });
}
