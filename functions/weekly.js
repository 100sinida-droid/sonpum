// /weekly — 이번 주 부동산 핫이슈. 카톡 단톡방에 붙이면 미리보기에 그 주 내용이 뜨는 공유용 페이지.
// 실거래(data.js)·청약홈(hist/supply.json)·한국부동산원 주간 통계(hist/reb.json)로 서버에서 그립니다.
import { loadData, loadJSON, esc, won, lastP, gu, dong, todayKST, addDays, md, weekName, SIDO, SIDO_ORDER, page, faqLd, crumbLd, faqHtml } from '../ssr/common.js';

const avg3 = (a) => a.reduce((t, x) => t + x.p, 0) / a.length;
const chg = (c) => { const s = c.series.filter((x) => x.p > 0); if (s.length < 10) return null; const a = avg3(s.slice(0, 3)), b = avg3(s.slice(-3)); return a ? (b - a) / a * 100 : null; };
const pct = (v) => (v >= 0 ? '+' : '') + v.toFixed(2) + '%';
const pct1 = (v) => (v >= 0 ? '+' : '') + v.toFixed(1) + '%';
const ymd6 = (d) => '20' + d.slice(0, 2) + '-' + d.slice(2, 4) + '-' + d.slice(4, 6);

export async function onRequest({ request, env }) {
  const origin = new URL(request.url).origin;
  const today = todayKST(), wk = weekName(today);
  const [{ cx, up }, S, R] = await Promise.all([loadData(env, request), loadJSON(env, request, '/hist/supply.json'), loadJSON(env, request, '/hist/reb.json')]);

  // 1) 시도별 1년 상승 1위 단지
  const tops = SIDO_ORDER.map((s) => cx.filter((c) => c.sido === s && c.cnt >= 20 && chg(c) > 0).sort((a, b) => chg(b) - chg(a))[0]).filter(Boolean);
  // 2) 최근 2주 계약·신고된 최고가 거래
  const since = addDays(today, -14);
  const deals = [];
  cx.forEach((c) => c.recent.forEach((r) => { const d = ymd6(r.d); if (d >= since) deals.push({ c, r, d }); }));
  deals.sort((a, b) => b.r.p - a.r.p);
  const seen = new Set(), topDeals = [];
  for (const x of deals) { if (seen.has(x.c.id)) continue; seen.add(x.c.id); topDeals.push(x); if (topDeals.length >= 10) break; }
  // 3) 다가오는 청약
  const sch = ((S && S.sch) || []).filter((x) => (x.re || x.rb) >= today && x.rb <= addDays(today, 14)).sort((a, b) => (a.rb < b.rb ? -1 : 1));
  const rem = ((S && S.rem) || []).filter((x) => (x.re || x.rb) >= today).sort((a, b) => (a.rb < b.rb ? -1 : 1)).slice(0, 6);
  // 4) 한국부동산원 주간 아파트값 (최근 3주 안 자료만)
  let reb = '';
  try {
    const W = R && R.wsale, J = R && R.wjeon;
    const weeks = Object.keys(W.R['수도권']['지수']).sort();
    const w1 = weeks[weeks.length - 1], w0 = weeks[weeks.length - 2], wd = W.labels[w1];
    if (wd && wd >= addDays(today, -21)) {
      const ch = (T, k) => { const x = T.R[k] && T.R[k]['지수']; return x && x[w1] && x[w0] ? (x[w1] / x[w0] - 1) * 100 : null; };
      const gus = Object.keys(W.R).filter((k) => k.split(' ').length >= 2 && ch(W, k) != null);
      const up5 = gus.slice().sort((a, b) => ch(W, b) - ch(W, a)).slice(0, 5), dn5 = gus.slice().sort((a, b) => ch(W, a) - ch(W, b)).slice(0, 5);
      reb = `<h2>📈 수도권 주간 아파트값 (${md(wd)} 조사)</h2><div class="kpi">${['수도권', '서울', '경기', '인천'].map((k) => `<div><small>${k} 매매 / 전세</small><b>${ch(W, k) != null ? pct(ch(W, k)) : '-'}</b><small>전세 ${ch(J, k) != null ? pct(ch(J, k)) : '-'}</small></div>`).join('')}</div>
<div class="box"><b>매매 많이 오른 곳</b>: ${up5.map((k) => `${esc(k)} ${pct(ch(W, k))}`).join(' · ')}<br><b>매매 많이 내린 곳</b>: ${dn5.map((k) => `${esc(k)} ${pct(ch(W, k))}`).join(' · ')}<p class="sub" style="margin:6px 0 0">한국부동산원 주간 아파트 가격지수의 지난주 대비 변동률이에요.</p></div>`;
    }
  } catch (e) { reb = ''; }

  const t1 = tops.slice().sort((a, b) => chg(b) - chg(a))[0];
  const title = `🔥 ${wk} 부동산 핫이슈 · 시도별 상승 1위 단지와 이번 주 청약`;
  const desc = (t1 ? `1년 상승 1위 ${t1.name}(${t1.sido} ${gu(t1)}) ${pct1(chg(t1))}. ` : '') + (topDeals[0] ? `최근 2주 최고가 거래 ${topDeals[0].c.name} ${won(topDeals[0].r.p)}. ` : '') + `다가오는 청약 ${sch.length}곳. 매주 새로 고쳐지는 무료 부동산 정리.`;
  const body = `<h1>🔥 ${esc(wk)} 부동산 핫이슈</h1><p class="sub">${md(today)} 기준 · 국토교통부 실거래가 ${esc(up)}, 청약홈 ${esc((S && S.updated) || '')} 자료. 단톡방에 이 주소를 그대로 공유하면 이번 주 내용으로 보여요.</p>
<h2>🏆 시도별 1년 상승 1위 아파트</h2><div class="box" style="overflow-x:auto"><table><tr><th>시도</th><th>단지</th><th style="text-align:right">1년 변동</th><th style="text-align:right">최근 중위가</th></tr>${tops.map((c) => `<tr><td>${esc(c.sido)}</td><td><a href="/apt/${c.id}">${esc(c.name)}</a><br><span class="sub">${esc(gu(c))} ${esc(dong(c))} · ${c.built}년</span></td><td style="text-align:right;font-weight:700">${pct1(chg(c))}</td><td style="text-align:right">${won(lastP(c))}</td></tr>`).join('')}</table><p class="sub" style="margin:6px 0 0">대표 면적 최근 3개월 중위가를 1년 전 3개월과 비교, 최근 1년 매매 20건 이상 단지. <a href="/rank/">전체 순위 보기</a></p></div>
${topDeals.length ? `<h2>💰 최근 2주 최고가 거래 TOP 10</h2><div class="box" style="overflow-x:auto"><table><tr><th>단지</th><th>계약일</th><th style="text-align:right">거래가</th></tr>${topDeals.map(({ c, r, d }) => `<tr><td><a href="/apt/${c.id}">${esc(c.name)}</a><br><span class="sub">${esc(c.sido)} ${esc(gu(c))} · 전용 ${r.a}㎡ · ${r.f}층</span></td><td>${md(d)}</td><td style="text-align:right;font-weight:700">${won(r.p)}</td></tr>`).join('')}</table><p class="sub" style="margin:6px 0 0">계약 뒤 30일 안에 신고하므로 최근 거래는 앞으로 더 늘어나요.</p></div>` : ''}
${reb}
<h2>📅 앞으로 2주 청약 접수</h2><div class="box">${sch.length ? `<table>${sch.map((x) => `<tr><td><b>${esc(x.n)}</b><br><span class="sub">${esc(x.r)} · ${(+x.h || 0).toLocaleString()}세대</span></td><td style="text-align:right">${md(x.rb)}${x.re && x.re !== x.rb ? '~' + md(x.re) : ''}</td></tr>`).join('')}</table>` : '접수 예정 단지가 없어요.'}<p class="sub" style="margin:6px 0 0"><a href="/cheongyak/">청약 일정·경쟁률·줍줍 전체 보기</a></p></div>
${rem.length ? `<h2>🎯 무순위·줍줍</h2><div class="box"><ul style="margin:0;padding-left:18px">${rem.map((x) => `<li><b>${esc(x.n)}</b> <span class="sub">${esc(x.r)} · ${md(x.rb)} 접수 · ${x.h}세대</span></li>`).join('')}</ul></div>` : ''}
<a class="cta" href="/">🗺 손품협회에서 우리 동네 찾아보기</a>`;
  const faq = [];
  if (t1) faq.push(['요즘 가장 많이 오른 아파트는?', `${md(today)} 손품협회 집계로 ${t1.name}(${SIDO[t1.sido]} ${gu(t1)})가 1년 동안 ${pct1(chg(t1))} 올라 시도별 1위 중 가장 높습니다.`]);
  if (topDeals[0]) faq.push(['최근 가장 비싸게 거래된 아파트는?', `최근 2주 계약·신고 기준 ${topDeals[0].c.name} 전용 ${topDeals[0].r.a}㎡가 ${won(topDeals[0].r.p)}에 거래됐습니다.`]);
  return new Response(page({ title: title + ' | 손품협회', desc, canonical: origin + '/weekly', body: body + (faq.length ? faqHtml(faq) : ''),
    ld: [crumbLd(origin, [['이번 주 부동산 핫이슈', '/weekly']]), ...(faq.length ? [faqLd(faq)] : [])] }), { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=1800' } });
}
