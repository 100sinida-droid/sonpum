// /lab?t=signal — 분석실 화면 공유 링크. 카톡 단톡방 미리보기(제목·설명)에 그 화면 이름이 보이도록
// 메인 페이지(index.html)를 받아 머리말(meta)만 바꿔 내려보냅니다. 열면 그 분석 화면이 바로 열려요.
const TABS = {"signal": ["🚦 집값 신호등", "우리 동네 오를까 내릴까? 신호 7가지로"], "flow": ["🧭 흐름 4분면", "상승·둔화·하락·회복 판별"], "forecast": ["🔮 거래량 예측", "신고 지연 보정과 3개월 예측"], "demand": ["⚖️ 수급·전망", "매수우위·전세수급·전망지수"], "index": ["📉 가격지수", "실거래로 만든 매매·전세 지수"], "weekly": ["📈 주간 증감·랭킹", "부동산원 주간 매매·전세 변동 순위"], "report": ["📰 주간 시황", "데이터가 매주 자동으로 쓰는 시장 요약"], "board": ["📋 전국 현황판", "주간 지수·거래량·미분양·금리를 한 화면에"], "jupjup": ["🎯 줍줍·무순위", "무순위·잔여세대 공고와 미달 단지"], "cmpet": ["🎟️ 청약 경쟁률", "단지·주택형별 청약 경쟁률"], "supply": ["🏗️ 입주·분양", "입주 물량과 청약 일정"], "unsold": ["🏚️ 미분양·인구이동", "미분양 추이와 전입·전출"], "policy": ["🏛️ 정책·규제지역", "규제지역·토지거래허가구역 지도와 타임라인"], "cost": ["🧾 취득세·복비 계산기", "집 살 때 드는 세금과 중개보수"], "landp": ["📜 토지거래허가", "허가 건수·면적 통계"], "afford": ["💳 구입부담·대출", "연봉 대비 집값, 가계대출, 통화량"], "macro": ["💹 경제지표", "한국·미국 금리, 환율, 물가"], "value": ["🏷️ 단지 가치 리포트", "사고 싶은 아파트의 입지·적정가·점수"], "grade": ["🅰️ 등급별 아파트", "S·A·B·C·D급, 점수대로 전국 단지 찾기"], "newhigh": ["🏆 신고가 단지", "최고가를 다시 쓴 단지 모아 보기"], "peak": ["⛰️ 최고가 대비", "고점 대비 지금 얼마나 빠졌나"], "volume": ["🔥 거래량 증감", "거래가 살아나는 동네 찾기"], "buyer": ["🧳 외지인 거래", "다른 지역 사람이 사는 비중"], "season": ["📅 거래 성수기", "거래가 몰리는 달"], "transit": ["🚆 교통 호재 현황", "GTX·신안산선·트램 진행 상황"], "region": ["🔎 지역분석", "한 지역의 가격·공급·인구·소득 종합"], "dong": ["🏘️ 읍·면·동 분석", "시·도 → 구·군 → 읍·면·동 동네 분석"], "dmap": ["🗺️ 데이터맵", "학교·상가·일자리 등 지표 지도"], "plan": ["🏙️ 도시기본계획", "도심·부도심·계획인구 요약"], "leader": ["👑 대장 아파트", "지역별 대장 단지 시세"], "tier": ["🏅 급지표", "아파트 급지 순위표"], "pop": ["👥 인구·대장시세", "인구 규모와 대장 시세 비교"], "income": ["💼 소득", "시·군·구별 근로소득"], "foreign": ["🌏 외국인 주민", "시·군·구 외국인 주민 수"], "buy": ["🔑 내 돈으로 살 수 있는 집", "현금+대출 한도로 단지 찾기"], "jr": ["🔐 전세가율", "전세가율 지도와 높은 단지"], "gap": ["💰 갭 작은 단지", "매매−전세 갭이 작은 곳"], "jtrend": ["📊 매매·전세 추이", "지역·단지 매매·전세 그래프"], "rebuild": ["🏗️ 재건축 나이 단지", "준공 30년 넘은 단지 모아 보기"], "agesize": ["🧱 연식·평형 흐름", "신축·구축, 소형·대형 따로 보기"], "band": ["🎚️ 세부흐름분석", "가격대·연식·평형 조건별 흐름"], "rcmp": ["🆚 지역 비교", "후보 지역 4곳을 나란히"], "rtech": ["📐 비교 기술분석", "지역 이동평균 추세 비교"], "corr": ["🔗 상승률·상관관계", "같이 움직이는 지역 찾기"], "multi": ["🧮 시도 멀티분석", "17개 시·도 가격·거래·공급을 한 표로"], "lead": ["🚩 선도지수", "비싼 단지 50곳으로 본 선행 흐름"], "tech": ["📏 기술적분석", "이동평균·골든크로스"], "cmp": ["🔁 관심단지 비교", "단지 시세 겹쳐 보기"], "cxtech": ["📐 단지 기술분석", "단지 이동평균 신호"], "honey": ["🐝 벌집순환모형", "가격·거래량 순환 위치"], "guide": ["전체메뉴 지도", "손품협회 분석 기능 52가지를 목적별로 정리한 안내판"], "src": ["📚 통계 출처", "자료별 출처·갱신 주기"]};
export async function onRequest({ request, env }) {
  const url = new URL(request.url);
  const t = url.searchParams.get('t') || '';
  const res = await env.ASSETS.fetch(new URL('/', request.url));
  const hit = TABS[t];
  const title = hit ? `📊 ${hit[0].replace(/^\S+\s/, '')} · 손품협회 분석실` : '📊 손품협회 분석실 · 부동산 분석 52가지 무료';
  const desc = hit ? `${hit[1]}. 국토교통부 실거래가·공공데이터로 만든 무료 부동산 분석 화면이에요. 회원가입 없이 바로 보세요.` : '집값 신호등·줍줍·단지 가치 리포트·전세가율까지 부동산 분석 52가지를 회원가입 없이 무료로.';
  const set = (v) => ({ element(e) { e.setAttribute('content', v); } });
  const page = url.origin + '/lab' + url.search;
  return new HTMLRewriter()
    .on('title', { element(e) { e.setInnerContent(title); } })
    .on('meta[name="description"]', set(desc))
    .on('meta[property="og:title"]', set(title))
    .on('meta[property="og:description"]', set(desc))
    .on('meta[property="og:url"]', set(page))
    .on('head', { element(e) { e.append(`<script>window.__VIEW="lab";${hit ? `window.__LABTAB=${JSON.stringify(t)};` : ''}</script>`, { html: true }); } })
    .transform(new Response(res.body, { status: 200, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=600' } }));
}
