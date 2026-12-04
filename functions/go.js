// /go?v=map — 손품협회 각 메뉴 공유 링크. 카톡 미리보기(제목·설명)에 그 메뉴 이름이 보이도록 머리말만 바꿔 내려보냅니다.
const VIEWS = {"home": ["🏠", "손품협회", "전국 아파트 실거래가·분석 52가지·임장 영상을 한곳에 모은 무료 부동산 사이트"], "map": ["🗺️", "임장 지도", "전국 아파트 가치 등급이 점으로 뜨는 랜선 임장 지도"], "list": ["🔎", "단지 찾기", "전국 1만 9천여 아파트 실거래가·시세 검색"], "videos": ["🎬", "영상 피드", "단지별 유튜브 임장 영상 모아 보기"], "lounge": ["💬", "라운지", "단지별 임장 후기·질문·실시간 채팅"], "dex": ["📒", "단지 도감", "랜선 임장한 단지를 카드로 모으기"], "me": ["📓", "내 임장 일지", "손품협회 등급·배지·오늘의 미션"], "rank": ["🏆", "명예의 전당", "집값 맞히기 고수 손품러 랭킹"], "charts": ["📈", "시세 랭킹", "1년 상승률·하락률·평당가·거래량 아파트 순위"], "play": ["🎮", "부동산 놀이터", "집값 맞히기·단지 월드컵·집 성향 테스트"], "hilo": ["⚖️", "어디가 더 비쌀까?", "두 아파트 중 더 비싼 곳 맞히기 게임, 몇 연승 가능?"], "cup": ["🏟️", "살고 싶은 단지 월드컵", "아파트 이상형 월드컵으로 나의 원픽 찾기"], "budget": ["💰", "내 돈으로 어디 살까", "예산 하나로 살 수 있는 전국 아파트 찾기"], "salary": ["💼", "월급으로 몇 년?", "저축만으로 그 아파트까지 몇 년 걸릴까"], "test": ["🧭", "나의 집 성향 테스트", "6문항으로 알아보는 내 집 취향과 추천 단지"], "about": ["ℹ️", "손품협회 안내", "손품협회 소개와 데이터 출처"]};
export async function onRequest({ request, env }) {
  const url = new URL(request.url);
  const v = url.searchParams.get('v') || '';
  const res = await env.ASSETS.fetch(new URL('/', request.url));
  const hit = VIEWS[v];
  const title = hit ? `${hit[0]} ${hit[1]} · 손품협회` : '손품협회 · 부동산 관련된 모든 정보가 모여 있습니다';
  const desc = hit ? `${hit[2]}. 국토교통부 실거래가·공공데이터로 만든 무료 부동산 사이트, 회원가입 없이 바로 보세요.` : '전국 아파트 실거래가·분석·임장 영상을 회원가입 없이 무료로.';
  const set = (x) => ({ element(e) { e.setAttribute('content', x); } });
  return new HTMLRewriter()
    .on('title', { element(e) { e.setInnerContent(title); } })
    .on('meta[name="description"]', set(desc))
    .on('meta[property="og:title"]', set(title))
    .on('meta[property="og:description"]', set(desc))
    .on('meta[property="og:url"]', set(url.origin + '/go' + url.search))
    .on('head', { element(e) { if (hit && v !== 'home') e.append(`<script>window.__VIEW=${JSON.stringify(v)};</script>`, { html: true }); } })
    .transform(new Response(res.body, { status: 200, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=600' } }));
}
