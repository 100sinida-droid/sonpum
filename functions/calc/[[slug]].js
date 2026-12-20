// /calc/ — 부동산 계산기 (취득세·중개수수료·대출이자·평수). 서버에서 계산 결과까지 그려서
// 자바스크립트 없이도 동작하고, 검색엔진이 요율표·실제 단지 예시까지 읽을 수 있게 합니다.
import { loadData, esc, won, wonW, lastP, gu, dong, acqCost, brokerFee, loanPlan, page, faqLd, crumbLd, faqHtml, HTML_HEADERS } from '../../ssr/common.js';

const CALCS = {
  '취득세-계산기': { t: '취득세 계산기', i: '🧾', d: '아파트 살 때 내는 취득세·지방교육세·농어촌특별세를 매매가와 주택 수로 바로 계산' },
  '중개수수료-계산기': { t: '중개수수료(복비) 계산기', i: '🤝', d: '매매·전세·월세 중개보수 상한을 법정 요율로 계산' },
  '대출이자-계산기': { t: '주택담보대출 이자 계산기', i: '🏦', d: '원리금균등·원금균등·만기일시 상환의 월 상환액과 총이자 계산' },
  '평수-계산기': { t: '평수 계산기 (㎡ ↔ 평)', i: '📐', d: '전용면적 ㎡를 평으로, 평을 ㎡로 바꾸고 흔한 아파트 평형 정리' },
};
const num = (v, d) => { const n = parseFloat(String(v ?? '').replace(/,/g, '')); return Number.isFinite(n) ? n : d; };
const sel = (name, v, opts) => `<select name="${name}">${opts.map(([a, t]) => `<option value="${a}"${String(a) === String(v) ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select>`;
const inp = (name, v, step) => `<input name="${name}" type="number" inputmode="decimal" step="${step}" value="${esc(v)}">`;
const row = (a, b, strong) => `<tr><td>${a}</td><td style="text-align:right${strong ? ';font-weight:800;color:#e8364a' : ''}">${b}</td></tr>`;
const eok = (v) => (Math.round(v * 100) / 100).toString();

// 실제 단지 예시: 가격대별로 최근 1년 거래가 가장 많은 단지
function samples(cx, bands) {
  return bands.map(([lo, hi]) => cx.filter((c) => { const p = lastP(c); return p > lo && p <= hi && c.series.length >= 6; }).sort((a, b) => b.cnt - a.cnt)[0]).filter(Boolean);
}
const cxLink = (c) => `<a href="/apt/${c.id}">${esc(c.name)}</a> <span class="sub">${esc(gu(c))} ${esc(dong(c))} · 대표 ${c.band}㎡ 안팎</span>`;

function acq(q, cx, up) {
  const P = num(q.get('p'), 8), big = +q.get('big') || 0, h = Math.min(4, Math.max(1, num(q.get('h'), 1))), adj = +q.get('adj') || 0, tmp = +q.get('tmp') || 0;
  const r = acqCost(P * 1e8, !!big, h, !!adj, !!tmp);
  const ex = samples(cx, [[20000, 60000], [60000, 90000], [90000, 200000], [200000, 999999]]);
  const form = `<form class="form box" method="get"><label>매매가(억 원)${inp('p', P, 0.1)}</label><label>전용면적${sel('big', big, [[0, '85㎡ 이하'], [1, '85㎡ 초과']])}</label>
<label>산 뒤 주택 수${sel('h', h, [[1, '1채'], [2, '2채'], [3, '3채'], [4, '4채 이상']])}</label><label>조정대상지역${sel('adj', adj, [[0, '아님'], [1, '맞음']])}</label>
<label>일시적 2주택${sel('tmp', tmp, [[0, '아님'], [1, '맞음']])}</label><button class="cta" style="margin:0;border:0;cursor:pointer;font:inherit;font-weight:700">계산하기</button></form>`;
  const res = `<div class="box res"><b>${eok(P)}억 원 · ${h}주택${adj ? ' · 조정대상지역' : ''}${big ? ' · 85㎡ 초과' : ''}</b><table>${row(`취득세 (${r.rate.toFixed(2)}%)`, wonW(r.tax))}${row('지방교육세', wonW(r.edu))}${row('농어촌특별세', wonW(r.agr))}${row('합계', wonW(r.total), 1)}${row('매매가 대비', (r.total / (P * 1e8) * 100).toFixed(2) + '%')}</table>
<p class="sub">중개보수까지 더하면 <a href="/calc/중개수수료-계산기?p=${eok(P)}">중개수수료 계산기</a>에서 볼 수 있어요.</p></div>`;
  const table = `<h2>2026년 주택 취득세율 표</h2><div class="box"><table><tr><th>구분</th><th>취득세율</th><th>지방교육세</th><th>농특세(85㎡ 초과)</th></tr>
<tr><td>1주택 6억 원 이하</td><td>1%</td><td>0.1%</td><td>0.2%</td></tr><tr><td>1주택 6억~9억 원</td><td>1.01~2.99% (가격 비례)</td><td>세율의 10%</td><td>0.2%</td></tr><tr><td>1주택 9억 원 초과</td><td>3%</td><td>0.3%</td><td>0.2%</td></tr>
<tr><td>조정대상지역 2주택 (일시적 2주택 제외)</td><td>8%</td><td>0.4%</td><td>0.6%</td></tr><tr><td>조정대상지역 3주택 이상</td><td>12%</td><td>0.4%</td><td>1%</td></tr>
<tr><td>비조정지역 2주택</td><td>1~3% (1주택과 같음)</td><td>세율의 10%</td><td>0.2%</td></tr><tr><td>비조정지역 3주택</td><td>8%</td><td>0.4%</td><td>0.6%</td></tr><tr><td>비조정지역 4주택 이상</td><td>12%</td><td>0.4%</td><td>1%</td></tr></table>
<p class="sub">6억~9억 원 구간 세율 = (취득가액(억 원) × 2/3 − 3)%. 생애최초 주택 감면, 지방 미분양 감면, 국민주택채권, 법무사 비용은 빠져 있어요. 정확한 세액은 위택스나 시·군·구청에서 확인하세요.</p></div>`;
  const exHtml = ex.length ? `<h2>실제 단지로 본 취득세 (1주택 기준)</h2><div class="box"><table><tr><th>단지 (최근 월 중위 거래가)</th><th style="text-align:right">취득세 등 합계</th></tr>${ex.map((c) => { const p = lastP(c); const t = acqCost(p * 1e4, c.band > 85, 1, false, false); return `<tr><td>${cxLink(c)}<br><span class="sub">${won(p)}</span></td><td style="text-align:right"><a href="/calc/취득세-계산기?p=${eok(p / 1e4)}&big=${c.band > 85 ? 1 : 0}">${wonW(t.total)}</a></td></tr>`; }).join('')}</table><p class="sub">국토교통부 실거래가 ${esc(up)} 기준, 가격대별로 최근 1년 거래가 가장 많은 단지예요.</p></div>` : '';
  const faq = [
    ['6억 원 아파트 취득세는 얼마인가요?', `1주택이고 전용 85㎡ 이하라면 취득세 1% 600만 원과 지방교육세 60만 원을 더해 660만 원입니다.`],
    ['9억 원 넘는 아파트 취득세율은?', '1주택(또는 일시적 2주택)이면 3%이고, 지방교육세 0.3%, 85㎡ 초과면 농어촌특별세 0.2%가 더해집니다.'],
    ['조정대상지역에서 두 번째 집을 사면?', '일시적 2주택이 아니면 취득세 8%가 적용되고 지방교육세 0.4%가 붙습니다. 조정대상지역 여부는 손품협회 정책·규제지역 화면이나 시·군·구청 공고로 확인하세요.'],
  ];
  return { form, res, extra: table + exHtml, faq };
}

function broker(q, cx, up) {
  const kind = q.get('k') === 'lease' ? 'lease' : q.get('k') === 'rent' ? 'rent' : 'sale';
  const P = num(q.get('p'), 8), dep = num(q.get('dep'), 3), mon = num(q.get('mon'), 0);
  let V = P * 1e8;
  if (kind === 'lease') V = dep * 1e8;
  if (kind === 'rent') { V = dep * 1e8 + mon * 1e4 * 100; if (V < 5e7) V = dep * 1e8 + mon * 1e4 * 70; }
  const f = brokerFee(V, kind !== 'sale');
  const form = `<form class="form box" method="get"><label>거래 종류${sel('k', kind, [['sale', '매매'], ['lease', '전세'], ['rent', '월세']])}</label><label>매매가(억 원)${inp('p', P, 0.1)}</label>
<label>보증금(억 원)${inp('dep', dep, 0.1)}</label><label>월세(만 원)${inp('mon', mon, 5)}</label><button class="cta" style="margin:0;border:0;cursor:pointer;font:inherit;font-weight:700">계산하기</button></form>`;
  const res = `<div class="box res"><b>${kind === 'sale' ? '매매 ' + eok(P) + '억 원' : kind === 'lease' ? '전세 ' + eok(dep) + '억 원' : `월세 보증금 ${eok(dep)}억 원 · 월 ${mon.toLocaleString()}만 원`}</b><table>${row('거래금액' + (kind === 'rent' ? ' (보증금 + 월세 × 100, 5천만 원 미만이면 × 70)' : ''), wonW(V))}${row('상한요율', (f.rate * 100).toFixed(1) + '%' + (f.lim ? ` (한도 ${wonW(f.lim)})` : ''))}${row('중개보수 상한', wonW(f.fee))}${row('부가세 10% 포함', wonW(f.fee * 1.1), 1)}</table>
<p class="sub">상한요율 안에서 중개사와 협의해 정해요. 일반과세자인 중개사무소는 부가세 10%를 더 받을 수 있어요.</p></div>`;
  const table = `<h2>주택 중개보수 상한요율 (2021년 10월 개정)</h2><div class="box"><table><tr><th>매매·교환 거래금액</th><th>상한요율</th><th>한도</th></tr><tr><td>5천만 원 미만</td><td>0.6%</td><td>25만 원</td></tr><tr><td>5천만~2억 원 미만</td><td>0.5%</td><td>80만 원</td></tr><tr><td>2억~9억 원 미만</td><td>0.4%</td><td>-</td></tr><tr><td>9억~12억 원 미만</td><td>0.5%</td><td>-</td></tr><tr><td>12억~15억 원 미만</td><td>0.6%</td><td>-</td></tr><tr><td>15억 원 이상</td><td>0.7%</td><td>-</td></tr></table>
<table style="margin-top:14px"><tr><th>전세·월세 거래금액</th><th>상한요율</th><th>한도</th></tr><tr><td>5천만 원 미만</td><td>0.5%</td><td>20만 원</td></tr><tr><td>5천만~1억 원 미만</td><td>0.4%</td><td>30만 원</td></tr><tr><td>1억~6억 원 미만</td><td>0.3%</td><td>-</td></tr><tr><td>6억~12억 원 미만</td><td>0.4%</td><td>-</td></tr><tr><td>12억~15억 원 미만</td><td>0.5%</td><td>-</td></tr><tr><td>15억 원 이상</td><td>0.6%</td><td>-</td></tr></table></div>`;
  const ex = samples(cx, [[20000, 60000], [60000, 90000], [90000, 120000], [120000, 150000], [150000, 999999]]);
  const exHtml = ex.length ? `<h2>실제 단지로 본 매매 중개보수</h2><div class="box"><table><tr><th>단지 (최근 월 중위 거래가)</th><th style="text-align:right">상한 (부가세 포함)</th></tr>${ex.map((c) => { const p = lastP(c); const b = brokerFee(p * 1e4, false); return `<tr><td>${cxLink(c)}<br><span class="sub">${won(p)} · 요율 ${(b.rate * 100).toFixed(1)}%</span></td><td style="text-align:right"><a href="/calc/중개수수료-계산기?p=${eok(p / 1e4)}">${wonW(b.fee * 1.1)}</a></td></tr>`; }).join('')}</table><p class="sub">국토교통부 실거래가 ${esc(up)} 기준.</p></div>` : '';
  const faq = [
    ['10억 원 아파트 매매 중개수수료는?', '9억~12억 원 구간 상한요율 0.5%로 500만 원이 상한이고, 부가세를 더하면 550만 원입니다.'],
    ['전세 5억 원 중개수수료는?', '1억~6억 원 구간 상한요율 0.3%로 150만 원이 상한입니다.'],
    ['월세 중개수수료는 어떻게 계산하나요?', '보증금 + 월세 × 100으로 거래금액을 정하고, 그 값이 5천만 원 미만이면 보증금 + 월세 × 70으로 다시 계산해 요율을 곱합니다.'],
  ];
  return { form, res, extra: table + exHtml, faq };
}

function loan(q) {
  const L = num(q.get('l'), 3), r = num(q.get('r'), 4), y = num(q.get('y'), 30), kind = ['equal', 'principal', 'bullet'].includes(q.get('k')) ? q.get('k') : 'equal';
  const pl = loanPlan(L * 1e8, r, y, kind);
  const form = `<form class="form box" method="get"><label>대출 금액(억 원)${inp('l', L, 0.1)}</label><label>연 금리(%)${inp('r', r, 0.05)}</label><label>기간(년)${inp('y', y, 1)}</label>
<label>상환 방식${sel('k', kind, [['equal', '원리금균등'], ['principal', '원금균등'], ['bullet', '만기일시']])}</label><button class="cta" style="margin:0;border:0;cursor:pointer;font:inherit;font-weight:700">계산하기</button></form>`;
  const kn = { equal: '원리금균등', principal: '원금균등', bullet: '만기일시' }[kind];
  const res = `<div class="box res"><b>${eok(L)}억 원 · 연 ${r}% · ${y}년 · ${kn}</b><table>${row(kind === 'equal' ? '매달 상환액' : '첫 달 상환액', wonW(pl.first), 1)}${kind !== 'equal' ? row(kind === 'bullet' ? '마지막 달 (원금 포함)' : '마지막 달 상환액', wonW(pl.last)) : ''}${row('총이자', wonW(pl.interest))}${row('총상환액', wonW(pl.interest + L * 1e8))}</table></div>`;
  const grid = [1, 2, 3, 4, 5, 6].map((l) => `<tr><td>${l}억 원</td>${[3.5, 4, 4.5, 5].map((rr) => `<td style="text-align:right">${wonW(loanPlan(l * 1e8, rr, 30, 'equal').first)}</td>`).join('')}</tr>`).join('');
  const extra = `<h2>대출 금액·금리별 월 상환액 (30년 원리금균등)</h2><div class="box"><table><tr><th>대출</th><th style="text-align:right">연 3.5%</th><th style="text-align:right">연 4%</th><th style="text-align:right">연 4.5%</th><th style="text-align:right">연 5%</th></tr>${grid}</table></div>
<h2>상환 방식 차이</h2><div class="box"><p><b>원리금균등</b>은 매달 같은 금액을 내서 계획 세우기 쉽고, <b>원금균등</b>은 초반 부담이 크지만 총이자가 적어요. <b>만기일시</b>는 매달 이자만 내고 마지막에 원금을 한 번에 갚아 총이자가 가장 많아요.</p>
<p class="sub">수도권·규제지역 주택담보대출 한도(2025년 10월 16일부터)는 집값 15억 원 이하 6억 원, 15억~25억 원 4억 원, 25억 원 초과 2억 원까지예요. 실제 한도는 소득(DSR)과 은행 심사로 정해져요.</p></div>`;
  const faq = [
    ['3억 원을 연 4%로 30년 빌리면 한 달에 얼마인가요?', `원리금균등 상환이면 매달 약 ${wonW(loanPlan(3e8, 4, 30, 'equal').first)}을 갚습니다.`],
    ['원리금균등과 원금균등 중 무엇이 이자가 적나요?', '원금균등이 총이자가 적습니다. 대신 첫해 상환액이 더 큽니다.'],
    ['주택담보대출은 얼마까지 받을 수 있나요?', '규제지역 LTV, 수도권·규제지역 한도(6억·4억·2억 원), 소득 대비 원리금(DSR)을 함께 따져 가장 작은 금액까지 받을 수 있습니다.'],
  ];
  return { form, res, extra, faq };
}

function area(q) {
  const m2 = num(q.get('m2'), 84), py = num(q.get('py'), 0);
  const form = `<form class="form box" method="get"><label>㎡ → 평${inp('m2', m2, 0.1)}</label><label>평 → ㎡${inp('py', py || '', 0.1)}</label><button class="cta" style="margin:0;border:0;cursor:pointer;font:inherit;font-weight:700">바꾸기</button></form>`;
  const res = `<div class="box res"><table>${row(`${m2}㎡`, (m2 / 3.3058).toFixed(2) + '평', 1)}${py ? row(`${py}평`, (py * 3.3058).toFixed(2) + '㎡', 1) : ''}</table><p class="sub">1평 = 3.3058㎡ (400/121㎡)</p></div>`;
  const common = [[39, '15~17평형'], [49, '19~21평형'], [59, '24~26평형'], [74, '29~31평형'], [84, '32~35평형'], [101, '38~40평형'], [114, '43~46평형'], [135, '50~53평형']];
  const extra = `<h2>아파트 전용면적별 평수</h2><div class="box"><table><tr><th>전용면적</th><th>전용 평수</th><th>흔히 부르는 평형 (공급면적 기준)</th></tr>${common.map(([a, t]) => `<tr><td>${a}㎡</td><td>${(a / 3.3058).toFixed(1)}평</td><td>${t}</td></tr>`).join('')}</table>
<p class="sub">흔히 부르는 "34평"은 전용면적에 계단·복도 같은 공용면적을 더한 공급면적 기준이에요. 공용면적 비율은 단지마다 달라 범위로 적었어요. 실거래가는 전용면적으로 신고돼요.</p></div>`;
  const faq = [['84㎡는 몇 평인가요?', '전용 84㎡는 약 25.4평이고, 공급면적 기준으로는 보통 32~35평형으로 부릅니다.'], ['59㎡는 몇 평인가요?', '전용 59㎡는 약 17.8평이고, 보통 24~26평형으로 부릅니다.'], ['평을 ㎡로 바꾸는 식은?', '평 × 3.3058 = ㎡, ㎡ ÷ 3.3058 = 평입니다.']];
  return { form, res, extra, faq };
}

function indexPage(origin) {
  const body = `<h1>부동산 계산기</h1><p class="sub">집을 사고팔거나 전세를 구할 때 필요한 돈을 바로 계산해 보세요. 회원가입 없이 무료예요.</p>
${Object.entries(CALCS).map(([s, c]) => `<div class="box"><h2 style="margin:0 0 4px"><a href="/calc/${encodeURIComponent(s)}" style="color:inherit">${c.i} ${esc(c.t)}</a></h2><p class="sub" style="margin:0">${esc(c.d)}</p></div>`).join('')}
<div class="box"><h2 style="margin:0 0 4px"><a href="/apt/" style="color:inherit">🏢 단지별 "살 때 드는 돈"</a></h2><p class="sub" style="margin:0">전국 아파트 단지 페이지마다 최근 실거래가 기준 취득세·중개보수·대출 한도를 미리 계산해 두었어요.</p></div>`;
  return page({ title: '부동산 계산기 모음 (취득세·중개수수료·대출이자·평수) | 손품협회', desc: '취득세 계산기, 중개수수료(복비) 계산기, 주택담보대출 이자 계산기, 평수 계산기를 한곳에. 2026년 세율·법정 요율 기준, 무료.', canonical: origin + '/calc/', body, ld: crumbLd(origin, [['부동산 계산기', '/calc/']]) });
}

export async function onRequest({ request, env, params }) {
  const url = new URL(request.url), origin = url.origin;
  const slug = decodeURIComponent((params.slug || [])[0] || '');
  if (!slug) return new Response(indexPage(origin), { headers: HTML_HEADERS });
  const meta = CALCS[slug];
  if (!meta) return new Response(page({ title: '계산기를 찾을 수 없어요 | 손품협회', desc: '', canonical: origin + '/calc/', body: '<h1>계산기를 찾을 수 없어요</h1><p><a href="/calc/">계산기 모음 보기</a></p>' }), { status: 404, headers: HTML_HEADERS });
  const { cx, up } = await loadData(env, request);
  const q = url.searchParams;
  const out = slug === '취득세-계산기' ? acq(q, cx, up) : slug === '중개수수료-계산기' ? broker(q, cx, up) : slug === '대출이자-계산기' ? loan(q) : area(q);
  const canonical = origin + '/calc/' + encodeURIComponent(slug);
  const others = Object.entries(CALCS).filter(([s]) => s !== slug).map(([s, c]) => `<a href="/calc/${encodeURIComponent(s)}">${c.i} ${esc(c.t)}</a>`).join(' · ');
  const body = `<div class="sub"><a href="/calc/">부동산 계산기</a> › ${esc(meta.t)}</div><h1>${meta.i} ${esc(meta.t)}</h1><p class="sub">${esc(meta.d)}. 숫자를 바꾸고 계산하기를 누르세요.</p>
${out.form}${out.res}${out.extra}${faqHtml(out.faq)}<h2>다른 계산기</h2><p>${others}</p>`;
  const title = `${meta.t} 2026 | 손품협회`;
  return new Response(page({ title, desc: meta.d + '. 2026년 기준, 실제 아파트 실거래가 예시 포함, 무료.', canonical, body,
    ld: [crumbLd(origin, [['부동산 계산기', '/calc/'], [meta.t, '/calc/' + encodeURIComponent(slug)]]), faqLd(out.faq),
      { '@context': 'https://schema.org', '@type': 'WebApplication', name: meta.t, url: canonical, applicationCategory: 'FinanceApplication', operatingSystem: 'All', offers: { '@type': 'Offer', price: '0', priceCurrency: 'KRW' } }] }), { headers: HTML_HEADERS });
}
