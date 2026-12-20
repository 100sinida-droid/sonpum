// /rank/ — 전국·시도별 아파트 순위 (1년 상승률·하락률·거래량·평당가). 매일 갱신되는 실거래 자료로 서버에서 그립니다.
import { loadData, esc, won, lastP, pct, ppy, gu, dong, areaHref, SIDO, SIDO_ORDER, page, faqLd, crumbLd, faqHtml, HTML_HEADERS } from '../../ssr/common.js';

const METRICS = {
  상승률: { t: '1년 상승률 순위', i: '📈', col: '1년 변동', note: '대표 면적의 최근 3개월 월별 중위 거래가 평균을 1년 전 3개월 평균과 비교했어요. 한두 건 거래로 값이 튀지 않도록 최근 1년 매매 20건 이상, 거래 있는 달 10개월 이상인 단지만 넣었어요.' },
  하락률: { t: '1년 하락률 순위', i: '📉', col: '1년 변동', note: '대표 면적의 최근 3개월 월별 중위 거래가 평균을 1년 전 3개월 평균과 비교했어요. 한두 건 거래로 값이 튀지 않도록 최근 1년 매매 20건 이상, 거래 있는 달 10개월 이상인 단지만 넣었어요.' },
  거래량: { t: '거래량 순위', i: '🔥', col: '최근 1년 매매', note: '최근 365일 계약된 매매 신고 건수(해제 거래 제외)예요.' },
  평당가: { t: '평당가 순위', i: '💎', col: '3.3㎡당', note: '대표 면적의 최근 월 중위 거래가를 전용면적 3.3㎡당으로 나눈 값이에요. 최근 1년 매매 5건 이상인 단지만 넣었어요.' },
};
const N = 50;
// 한두 건 거래로 튀는 값을 줄이려고 최근 3개월 중위가 평균을 1년 전 3개월 평균과 비교합니다.
const avg3 = (a) => a.reduce((t, x) => t + x.p, 0) / a.length;
const chgOf = (c) => { const s = c.series.filter((x) => x.p > 0); if (s.length < 10) return null; const a = avg3(s.slice(0, 3)), b = avg3(s.slice(-3)); return a ? (b - a) / a * 100 : null; };

function ranked(cx, metric, sido) {
  let L = sido ? cx.filter((c) => c.sido === sido) : cx;
  if (metric === '상승률' || metric === '하락률') {
    L = L.filter((c) => c.cnt >= 20 && chgOf(c) != null);
    L.sort((a, b) => (metric === '상승률' ? chgOf(b) - chgOf(a) : chgOf(a) - chgOf(b)));
    if (metric === '하락률') L = L.filter((c) => chgOf(c) < 0);
  } else if (metric === '거래량') {
    L = L.slice().sort((a, b) => b.cnt - a.cnt);
  } else {
    L = L.filter((c) => c.cnt >= 5 && ppy(c) > 0).sort((a, b) => ppy(b) - ppy(a));
  }
  return L.slice(0, N);
}
const val = (c, metric) => (metric === '거래량' ? c.cnt.toLocaleString() + '건' : metric === '평당가' ? won(ppy(c)) : pct(chgOf(c)));

function table(list, metric) {
  return `<div class="box" style="overflow-x:auto"><table><tr><th>#</th><th>단지</th><th style="text-align:right">${esc(METRICS[metric].col)}</th><th style="text-align:right">최근 중위가</th></tr>${list.map((c, i) => `<tr><td>${i + 1}</td><td><a href="/apt/${c.id}">${esc(c.name)}</a><br><span class="sub"><a href="${areaHref(c)}" style="color:#666">${esc(c.sido)} ${esc(gu(c))}</a> ${esc(dong(c))} · ${c.built}년 · ${c.band}㎡</span></td><td style="text-align:right;font-weight:700">${val(c, metric)}</td><td style="text-align:right">${lastP(c) ? won(lastP(c)) : '-'}</td></tr>`).join('')}</table></div>`;
}
const href = (m, s) => '/rank/' + encodeURIComponent(m) + (s ? '/' + encodeURIComponent(s) : '');
const scopeName = (s) => (s ? SIDO[s] || s : '전국');
const monthOf = (up) => (up ? up.slice(0, 4) + '년 ' + (+up.slice(5, 7)) + '월' : '');

function indexPage(cx, up, origin) {
  const blocks = Object.entries(METRICS).map(([m, x]) => { const top = ranked(cx, m, '').slice(0, 5);
    return `<h2><a href="${href(m)}" style="color:inherit">${x.i} 전국 아파트 ${esc(x.t)} ›</a></h2><div class="box"><ol style="margin:0;padding-left:20px">${top.map((c) => `<li><a href="/apt/${c.id}">${esc(c.name)}</a> <span class="sub">${esc(c.sido)} ${esc(gu(c))} · ${val(c, m)}</span></li>`).join('')}</ol>
<p class="chips" style="margin:10px 0 0">${SIDO_ORDER.map((s) => `<a href="${href(m, s)}">${esc(s)}</a>`).join('')}</p></div>`; }).join('');
  const body = `<h1>아파트 순위 (${esc(monthOf(up))})</h1><p class="sub">국토교통부 실거래가로 매일 다시 계산하는 전국·시도별 아파트 순위예요. 자료 기준일 ${esc(up)}.</p>${blocks}`;
  return page({ title: `아파트 순위 ${monthOf(up)} · 상승률·하락률·거래량·평당가 | 손품협회`, desc: `전국과 17개 시·도 아파트의 1년 상승률·하락률·거래량·평당가 순위를 국토교통부 실거래가로 매일 갱신합니다. 자료 기준일 ${up}.`, canonical: origin + '/rank/', body, ld: crumbLd(origin, [['아파트 순위', '/rank/']]) });
}

export async function onRequest({ request, env, params }) {
  const origin = new URL(request.url).origin;
  const { cx, up } = await loadData(env, request);
  const segs = (params.slug || []).map((s) => decodeURIComponent(s));
  if (!segs.length) return new Response(indexPage(cx, up, origin), { headers: HTML_HEADERS });
  const [m, s = ''] = segs;
  if (!METRICS[m] || (s && !SIDO[s]) || segs.length > 2) return new Response(page({ title: '순위를 찾을 수 없어요 | 손품협회', desc: '', canonical: origin + '/rank/', body: '<h1>순위를 찾을 수 없어요</h1><p><a href="/rank/">아파트 순위 보기</a></p>' }), { status: 404, headers: HTML_HEADERS });
  const X = METRICS[m], list = ranked(cx, m, s), sc = scopeName(s), mo = monthOf(up);
  const top = list[0], second = list[1];
  const faq = [];
  if (top) faq.push([`${sc}에서 ${X.t.replace(' 순위', '')} 1위 아파트는?`, `${mo} 손품협회 집계로 ${top.name}(${top.sido} ${gu(top)} ${dong(top)})가 ${val(top, m)}로 1위입니다.` + (second ? ` 2위는 ${second.name}(${val(second, m)})입니다.` : '')]);
  faq.push(['순위는 언제 바뀌나요?', `국토교통부 실거래가 공개시스템 자료를 매일 새벽 받아 다시 계산합니다. 이 페이지의 자료 기준일은 ${up}입니다.`]);
  faq.push(['어떻게 계산했나요?', X.note]);
  const chips = (cur) => `<p class="chips">${[['', '전국'], ...SIDO_ORDER.map((x) => [x, x])].map(([k, t]) => `<a href="${href(m, k)}"${k === cur ? ' class="on"' : ''}>${esc(t)}</a>`).join('')}</p>`;
  const mchips = `<p class="chips">${Object.entries(METRICS).map(([k, x]) => `<a href="${href(k, s)}"${k === m ? ' class="on"' : ''}>${x.i} ${esc(x.t.replace(' 순위', ''))}</a>`).join('')}</p>`;
  const body = `<div class="sub"><a href="/rank/">아파트 순위</a> › ${esc(X.t)}${s ? ' › ' + esc(s) : ''}</div>
<h1>${X.i} ${esc(sc)} 아파트 ${esc(X.t)} TOP ${list.length}</h1><div class="sub">${esc(mo)} · 자료 기준일 ${esc(up)} · 국토교통부 실거래가</div>
${mchips}${chips(s)}
${top ? `<div class="kpi" style="margin-top:12px"><div><small>1위</small><b style="font-size:16px">${esc(top.name)}</b></div><div><small>${esc(X.col)}</small><b>${val(top, m)}</b></div><div><small>지역</small><b style="font-size:16px">${esc(top.sido)} ${esc(gu(top))}</b></div></div>` : ''}
${list.length ? table(list, m) : '<div class="box">조건에 맞는 단지가 아직 없어요.</div>'}
<p class="sub">${esc(X.note)}</p>
<a class="cta" href="/go?v=charts">📊 손품협회에서 순위 그래프로 보기</a>${faqHtml(faq)}`;
  return new Response(page({ title: `${sc} 아파트 ${X.t} TOP ${list.length} (${mo}) | 손품협회`,
    desc: `${sc} 아파트 ${X.t}.` + (top ? ` 1위 ${top.name} ${val(top, m)}.` : '') + ` 국토교통부 실거래가로 매일 갱신, 자료 기준일 ${up}.`,
    canonical: origin + href(m, s), body,
    ld: [crumbLd(origin, [['아파트 순위', '/rank/'], [sc + ' ' + X.t, href(m, s)]]), faqLd(faq),
      { '@context': 'https://schema.org', '@type': 'ItemList', name: `${sc} 아파트 ${X.t}`, itemListElement: list.slice(0, 20).map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.name, url: origin + '/apt/' + c.id })) }] }), { headers: HTML_HEADERS });
}
