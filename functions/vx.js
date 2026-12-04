// /vx?id=123 — 단지 가치 리포트 공유 링크. 카톡 단톡방 미리보기(제목·설명)에 단지 이름과 등급이 보이도록
// 메인 페이지(index.html)를 받아 머리말(meta)만 그 단지 내용으로 바꿔 내려보냅니다. 열면 그 단지 화면의 가치 리포트로 바로 내려가요.
let CACHE = null;
const GRADE = (v) => (v >= 85 ? 'S' : v >= 72 ? 'A' : v >= 58 ? 'B' : v >= 45 ? 'C' : 'D');
const SIDO = { 서울: '서울', 경기: '경기', 인천: '인천', 부산: '부산', 대구: '대구', 광주: '광주', 대전: '대전', 울산: '울산', 세종: '세종', 강원: '강원', 충북: '충북', 충남: '충남', 전북: '전북', 전남: '전남', 경북: '경북', 경남: '경남', 제주: '제주' };
const won = (v) => (v >= 10000 ? `${(Math.round(v / 1000) / 10).toLocaleString()}억` : `${Math.round(v).toLocaleString()}만`);

async function load(env, request) {
  if (CACHE && Date.now() - CACHE.at < 10 * 60 * 1000) return CACHE;
  const [d, g] = await Promise.all([
    env.ASSETS.fetch(new URL('/data.js', request.url)).then((r) => r.text()),
    env.ASSETS.fetch(new URL('/hist/grades.json', request.url)).then((r) => (r.ok ? r.json() : null)).catch(() => null),
  ]);
  const m = d.match(/complexes:\s*`([\s\S]*?)`/);
  const lines = m ? m[1].trim().split('\n') : [];
  CACHE = { at: Date.now(), lines, g: g && Array.isArray(g.s) ? g.s : [] };
  return CACHE;
}

export async function onRequest({ request, env }) {
  const url = new URL(request.url);
  const id = parseInt(url.searchParams.get('id') || '', 10);
  const res = await env.ASSETS.fetch(new URL('/', request.url));
  let title = '🏷️ 단지 가치 리포트 — 살 만한 가치가 있을까? · 손품협회';
  let desc = '아파트 이름만 넣으면 입지·적정가·상승력·전세·동네 환경을 점수(S·A·B·C·D급)로 분석해 드려요. 국토교통부 실거래가 기준, 무료.';
  let ok = false;
  try {
    const { lines, g } = await load(env, request);
    const line = Number.isFinite(id) ? lines[id] : null;
    if (line) {
      const c = line.split('|');
      const name = c[0], sido = SIDO[c[1]] || c[1], loc = c[2], built = c[3], band = c[6];
      const ser = (c[7] || '').split(',').filter(Boolean).map((x) => +x.split(':')[1]).filter((v) => v > 0);
      const last = ser.slice(-6).sort((a, b) => a - b)[Math.floor(Math.min(6, ser.length) / 2)];
      const sc = g[id] || 0;
      title = sc ? `🏷️ ${name} 가치 리포트 · ${GRADE(sc)}등급 ${sc}점` : `🏷️ ${name} 가치 리포트 — 살 만한 가치가 있을까?`;
      desc = `${sido} ${loc} · ${built}년 준공 · ${band}㎡${last ? ` 최근 중위가 ${won(last)}` : ''}. 입지·적정가·상승력·전세·동네 환경 점수로 본 이 단지의 가치 | 손품협회`;
      ok = true;
    }
  } catch (e) { /* 머리말만 기본값으로 */ }
  const page = ok ? `${url.origin}/vx?id=${id}` : `${url.origin}/`;
  const set = (v) => ({ element(e) { e.setAttribute('content', v); } });
  return new HTMLRewriter()
    .on('title', { element(e) { e.setInnerContent(title); } })
    .on('meta[name="description"]', set(desc))
    .on('meta[property="og:title"]', set(title))
    .on('meta[property="og:description"]', set(desc))
    .on('meta[property="og:url"]', set(page))
    .on('link[rel="canonical"]', { element(e) { e.setAttribute('href', ok ? `${url.origin}/apt/${id}` : `${url.origin}/`); } })
    .on('head', { element(e) { if (ok) e.append(`<script>window.__VXCX=${id}</script>`, { html: true }); } })
    .transform(new Response(res.body, { status: 200, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=600' } }));
}
