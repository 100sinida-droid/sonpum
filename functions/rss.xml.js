// /rss.xml — 네이버 서치어드바이저·구글에 제출하는 RSS. 매일 갱신되는 페이지(생생정보·순위)를 그날 날짜로 알립니다.
import { loadData, esc, lastP, pct, won } from '../ssr/common.js';
const avg3 = (a) => a.reduce((t, x) => t + x.p, 0) / a.length;
const chgOf = (c) => { const s = c.series.filter((x) => x.p > 0); if (s.length < 10) return null; const a = avg3(s.slice(0, 3)), b = avg3(s.slice(-3)); return a ? (b - a) / a * 100 : null; };

export async function onRequest({ request, env }) {
  const origin = new URL(request.url).origin;
  const { cx, up } = await loadData(env, request);
  const pub = new Date((up || new Date().toISOString().slice(0, 10)) + 'T06:00:00+09:00').toUTCString();
  const [Y, M, D] = (up || '').split('-').map(Number);
  const rise = cx.filter((c) => c.cnt >= 20 && chgOf(c) != null).sort((a, b) => chgOf(b) - chgOf(a))[0];
  const vol = cx.slice().sort((a, b) => b.cnt - a.cnt)[0];
  const items = [
    [`${M}월 ${D}일 오늘의 집값 퀴즈`, `${origin}/quiz`, '두 아파트 중 어디가 더 비쌀까? 실거래가로 만든 5문제가 매일 바뀌어요.'],
    [`${M}월 ${D}일 기준 이번 주 부동산 핫이슈`, `${origin}/weekly`, '시도별 1년 상승 1위 아파트, 최근 2주 최고가 거래, 다가오는 청약 접수를 한 페이지에 모았어요.'],
    [`아파트 청약 일정·경쟁률·줍줍 (${M}월 ${D}일)`, `${origin}/cheongyak/`, '청약홈 공공데이터로 매일 정리하는 청약 접수 일정, 최근 경쟁률 순위, 무순위 공고, 입주 예정 아파트.'],
    [`${M}월 ${D}일 부동산 생생정보`, `${origin}/today`, '오늘의 주간 아파트값, 신고가 단지, 청약 일정, 입주 물량, 미분양, 금리를 한 화면에 모았어요.'],
    [`전국 아파트 1년 상승률 순위 (${up})`, `${origin}/rank/${encodeURIComponent('상승률')}`, rise ? `1위 ${rise.name} ${pct(chgOf(rise))}, 최근 중위가 ${won(lastP(rise))}. 국토교통부 실거래가 기준 TOP 50.` : '국토교통부 실거래가 기준 TOP 50.'],
    [`전국 아파트 거래량 순위 (${up})`, `${origin}/rank/${encodeURIComponent('거래량')}`, vol ? `1위 ${vol.name} 최근 1년 매매 ${vol.cnt}건. 국토교통부 실거래가 기준 TOP 50.` : ''],
    [`전국 아파트 1년 하락률 순위 (${up})`, `${origin}/rank/${encodeURIComponent('하락률')}`, '1년 동안 중위 거래가가 가장 많이 내린 단지 TOP 50.'],
    [`전국 아파트 평당가 순위 (${up})`, `${origin}/rank/${encodeURIComponent('평당가')}`, '전용 3.3㎡당 최근 중위 거래가가 높은 단지 TOP 50.'],
  ];
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel><title>손품협회</title><link>${origin}/</link><description>전국 아파트 실거래가·순위·부동산 계산기·임장 영상</description><language>ko</language><lastBuildDate>${pub}</lastBuildDate>
${items.map(([t, l, d]) => `<item><title>${esc(t)}</title><link>${l}</link><description>${esc(d)}</description><pubDate>${pub}</pubDate><guid isPermaLink="false">${l}#${up}</guid></item>`).join('\n')}
</channel></rss>
`;
  return new Response(xml, { headers: { 'content-type': 'application/rss+xml; charset=utf-8', 'cache-control': 'public, max-age=3600' } });
}
