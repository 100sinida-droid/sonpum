// /today — 오늘의 부동산 생생정보. 카톡 단톡방 미리보기(제목·설명·그림)가 날짜마다 바뀌도록
// 메인 페이지(index.html)를 받아 머리말(meta)만 오늘 날짜로 바꿔 내려보냅니다.
export async function onRequest({ request, env }) {
  const url = new URL(request.url);
  const res = await env.ASSETS.fetch(new URL('/', request.url));
  const k = new Date(Date.now() + 9 * 3600e3); // 한국 시간
  const M = k.getUTCMonth() + 1, D = k.getUTCDate(), W = '일월화수목금토'[k.getUTCDay()];
  const ymd = `${k.getUTCFullYear()}${String(M).padStart(2, '0')}${String(D).padStart(2, '0')}`;
  const title = `📢 ${M}월 ${D}일(${W}) 부동산 생생정보 · 손품협회`;
  const desc = `오늘의 주간 아파트값·신고가 단지·청약 일정·입주 물량·미분양·금리를 한눈에. 매일 새로 고쳐지는 전국 부동산 정보예요.`;
  const page = `${url.origin}/today?d=${url.searchParams.get('d') || ymd}`;
  const set = (v) => ({ element(e) { e.setAttribute('content', v); } });
  return new HTMLRewriter()
    .on('title', { element(e) { e.setInnerContent(title); } })
    .on('meta[name="description"]', set(desc))
    .on('meta[property="og:title"]', set(title))
    .on('meta[property="og:description"]', set(desc))
    .on('meta[property="og:url"]', set(page))
    .on('link[rel="canonical"]', { element(e) { e.setAttribute('href', `${url.origin}/today`); } })
    .on('head', { element(e) { e.append('<script>window.__VIEW="today"</script>', { html: true }); } })
    .transform(new Response(res.body, { status: 200, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=600' } }));
}
