// 서버에서 그리는 검색용 페이지(/calc, /rank, /apt)가 함께 쓰는 도구 모음.
// 자료(data.js, content/policy.json)는 배포된 정적 파일에서 읽어 10분 동안 기억해 둡니다.

let DATA = null;
let POLICY = null;

export async function loadData(env, request) {
  if (DATA && Date.now() - DATA.at < 10 * 60 * 1000) return DATA;
  const txt = await (await env.ASSETS.fetch(new URL('/data.js', request.url))).text();
  const m = txt.match(/complexes:\s*`([\s\S]*?)`/);
  const up = (txt.match(/updated:\s*"([^"]+)"/) || [])[1] || '';
  const cx = (m ? m[1].trim().split('\n') : []).map((l, i) => {
    const c = l.split('|');
    return {
      id: i, name: c[0], sido: c[1], loc: c[2], built: +c[3], road: c[4], cnt: +c[5], band: +c[6],
      series: c[7] ? c[7].split(',').map((x) => { const [mm, p] = x.split(':'); return { m: mm, p: +p }; }) : [],
      recent: c[8] ? c[8].split(',').map((x) => { const [d, a, f, p] = x.split(':'); return { d, a: +a, f: +f, p: +p }; }) : [],
    };
  });
  DATA = { at: Date.now(), cx, up };
  return DATA;
}

export async function loadPolicy(env, request) {
  if (POLICY && Date.now() - POLICY.at < 10 * 60 * 1000) return POLICY;
  let p = { regions: [], updated: '' };
  try { const r = await env.ASSETS.fetch(new URL('/content/policy.json', request.url)); if (r.ok) p = await r.json(); } catch (e) { /* 규제지역 자료가 없으면 비워 둠 */ }
  POLICY = { at: Date.now(), regions: p.regions || [], updated: p.updated || '' };
  return POLICY;
}

export const SIDO = { 서울: '서울특별시', 경기: '경기도', 인천: '인천광역시', 부산: '부산광역시', 대구: '대구광역시', 광주: '광주광역시', 대전: '대전광역시', 울산: '울산광역시', 세종: '세종특별자치시', 강원: '강원특별자치도', 충북: '충청북도', 충남: '충청남도', 전북: '전북특별자치도', 전남: '전라남도', 경북: '경상북도', 경남: '경상남도', 제주: '제주특별자치도' };
export const SIDO_ORDER = Object.keys(SIDO);
export const CAPITAL = ['서울', '경기', '인천'];
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// 만원 단위 → "12억 3,000만원"
export function won(v) { v = Math.round(v); const e = Math.floor(v / 10000), m = v % 10000; if (e && m) return e + '억 ' + m.toLocaleString() + '만원'; if (e) return e + '억원'; return m.toLocaleString() + '만원'; }
// 원 단위 → "1,234만원" / "1억 2,345만원"
export const wonW = (v) => won(Math.round(v / 10000));
export const ym = (m) => '20' + m.slice(0, 2) + '년 ' + (+m.slice(2)) + '월';
export const gu = (c) => c.loc.split(' ').filter((w) => /[시군구]$/.test(w)).join(' ');
export const dong = (c) => c.loc.split(' ').filter((w) => /[동읍면가리]$/.test(w)).pop() || '';
export const areaKey = (c) => c.sido + ' ' + gu(c);
export const areaHref = (c) => '/apt/area/' + encodeURIComponent(areaKey(c).replace(/ /g, '-'));
export const lastP = (c) => (c.series.length ? c.series[c.series.length - 1].p : 0);
export const chgOf = (c) => { const s = c.series; if (s.length < 6 || !s[0].p) return null; return (s[s.length - 1].p - s[0].p) / s[0].p * 100; };
export const pct = (v) => (v >= 0 ? '+' : '') + v.toFixed(1) + '%';
export const ppy = (c) => (c.band && lastP(c) ? lastP(c) / (c.band / 3.3058) : 0); // 전용 3.3㎡당 만원

/* 취득세 (주택 유상취득, 지방세법) — 손품협회 분석실 계산기(lab.js)와 같은 식 */
export function acqCost(P, big, houses, adj, tmp) {
  const e = P / 1e8; let rate;
  const heavy = (adj && houses === 2 && !tmp) ? 8 : (adj && houses >= 3) ? 12 : (!adj && houses === 3) ? 8 : (!adj && houses >= 4) ? 12 : 0;
  if (heavy) rate = heavy; else rate = e <= 6 ? 1 : e <= 9 ? Math.round((e * 2 / 3 - 3) * 100) / 100 : 3;
  const tax = P * rate / 100;
  const edu = heavy ? P * 0.004 : tax * 0.1;
  const agr = big ? (heavy === 12 ? P * 0.01 : heavy === 8 ? P * 0.006 : P * 0.002) : 0;
  return { rate, tax, edu, agr, total: tax + edu + agr };
}
/* 중개보수 상한 (주택, 공인중개사법 시행규칙) */
export function brokerFee(V, lease) {
  const tb = lease
    ? [[5e7, 0.005, 2e5], [1e8, 0.004, 3e5], [6e8, 0.003, 0], [12e8, 0.004, 0], [15e8, 0.005, 0], [Infinity, 0.006, 0]]
    : [[5e7, 0.006, 25e4], [2e8, 0.005, 8e5], [9e8, 0.004, 0], [12e8, 0.005, 0], [15e8, 0.006, 0], [Infinity, 0.007, 0]];
  const [, rate, lim] = tb.find(([u]) => V < u); let fee = V * rate; if (lim && fee > lim) fee = lim; return { base: V, rate, lim, fee };
}
/* 대출 상환 (원 단위, 연 이율 %, 기간 년) */
export function loanPlan(L, r, y, kind) {
  const m = r / 1200, n = Math.max(1, Math.round(y * 12));
  if (kind === 'bullet') { const it = L * m; return { first: it, last: it + L, interest: it * n }; }
  if (kind === 'principal') { const p = L / n; return { first: p + L * m, last: p + p * m, interest: L * m * (n + 1) / 2 }; }
  const pay = m ? L * m / (1 - Math.pow(1 + m, -n)) : L / n;
  return { first: pay, last: pay, interest: pay * n - L };
}
/* 규제지역 (content/policy.json): 시·군·구 이름이 같거나 앞부분이 같으면 해당 */
export function regOf(c, regions) {
  const k = areaKey(c);
  return regions.find((r) => r.k === k || k.startsWith(r.k + ' ') || r.k.startsWith(k + ' ')) || null;
}
/* 수도권·규제지역 주택담보대출 한도 (2025.10.16~, policy.json rules 기준) */
export const capLoan = (priceMan) => (priceMan <= 150000 ? 60000 : priceMan <= 250000 ? 40000 : 20000);

const CSS = `*{box-sizing:border-box}body{margin:0;font-family:Pretendard,-apple-system,"Apple SD Gothic Neo","Malgun Gothic",sans-serif;background:#f6f6f8;color:#1b1b22;line-height:1.65}
a{color:#e8364a}header{background:#15151b;color:#fff;padding:12px 20px;display:flex;flex-wrap:wrap;gap:6px 16px;align-items:center}header a{color:#fff;text-decoration:none;font-weight:800}header nav a{font-weight:600;font-size:14px;opacity:.85}
main{max-width:860px;margin:0 auto;padding:24px 18px 60px}h1{font-size:26px;margin:6px 0 4px;letter-spacing:-.5px}h2{font-size:19px;margin:30px 0 10px}
.sub{color:#666;font-size:14px}.box{background:#fff;border:1px solid #e5e5ea;border-radius:14px;padding:18px;margin-top:14px}
.kpi{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px}.kpi div{background:#fff;border:1px solid #e5e5ea;border-radius:12px;padding:12px}.kpi b{display:block;font-size:19px}
.kpi small{color:#777;font-size:12.5px}table{width:100%;border-collapse:collapse;font-size:14px}th,td{padding:8px 6px;border-bottom:1px solid #eee;text-align:left}th{color:#666;font-weight:600}
.cta{display:inline-block;background:#e8364a;color:#fff!important;text-decoration:none;font-weight:700;padding:12px 20px;border-radius:10px;margin-top:16px}
.form{display:flex;flex-wrap:wrap;gap:10px 14px;align-items:flex-end}.form label{display:flex;flex-direction:column;font-size:13px;color:#555;gap:4px}
.form input,.form select{font:inherit;font-size:16px;padding:9px 10px;border:1.5px solid #d8d8de;border-radius:10px;background:#fff;min-width:130px}
.res{font-size:15px}.res .tot{font-size:22px;font-weight:800;color:#e8364a}.chips a{display:inline-block;margin:3px 6px 3px 0;padding:5px 11px;border:1px solid #ddd;border-radius:999px;background:#fff;text-decoration:none;color:#333;font-size:13.5px}.chips a.on{background:#15151b;color:#fff;border-color:#15151b}
ul.links{columns:2;padding-left:18px}ul.links li{break-inside:avoid;margin:3px 0}footer{color:#888;font-size:12.5px;text-align:center;padding:30px 10px}
@media(max-width:600px){ul.links{columns:1}h1{font-size:22px}}`;

export const NAV = `<nav><a href="/apt/">단지 실거래가</a> <a href="/rank/">아파트 순위</a> <a href="/calc/">부동산 계산기</a> <a href="/cheongyak/">청약 일정</a> <a href="/weekly">이번 주 핫이슈</a> <a href="/quiz">오늘의 퀴즈</a></nav>`;

// 방문 통계 (기존 /apt 페이지와 같은 기록 방식)
const TRACK = `<script>(function(){try{if(localStorage.getItem('sonpum_admin'))return;var v=localStorage.getItem('sonpum_vid');if(!v){v=Math.random().toString(36).slice(2,10)+Date.now().toString(36);localStorage.setItem('sonpum_vid',v)}
var sid=sessionStorage.getItem('sp_sid');if(!sid){sid=Math.random().toString(36).slice(2,10)+Date.now().toString(36).slice(-4);sessionStorage.setItem('sp_sid',sid)}
var pg=decodeURIComponent(location.pathname),T=Date.now();function S(o,b){o.vid=v;o.sid=sid;var j=JSON.stringify(o);if(b&&navigator.sendBeacon){navigator.sendBeacon('/api/track',new Blob([j],{type:'application/json'}));return}fetch('/api/track',{method:'POST',keepalive:true,headers:{'content-type':'application/json'},body:j}).catch(function(){})}
if(!sessionStorage.getItem('sp_v')){sessionStorage.setItem('sp_v','1');var r='',k='',sr='';try{if(document.referrer){var u=new URL(document.referrer);r=u.hostname.replace(/^www\\./,'');if(r===location.hostname)r='';k=u.searchParams.get('query')||u.searchParams.get('q')||u.searchParams.get('keyword')||''}var qs=new URLSearchParams(location.search);sr=qs.get('utm_source')||''}catch(e){}
var ua=navigator.userAgent;S({type:'visit',target:document.title.split(' | ')[0].slice(0,100),ref:r||'직접 방문',kw:k.slice(0,60),src:sr,device:/iPad|Tablet/i.test(ua)?'태블릿':/Mobi|Android|iPhone/i.test(ua)?'모바일':'PC'})}
S({type:'page',target:pg});document.addEventListener('visibilitychange',function(){if(document.hidden){var d=Math.round((Date.now()-T)/1000);if(d>=2)S({type:'leave',target:pg,dur:d},1)}else T=Date.now()})}catch(e){}})();</script>`;

export function page({ title, desc, canonical, body, ld, script }) {
  return `<!DOCTYPE html><html lang="ko"><head><meta charset="UTF-8"><script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-7938956361770773" crossorigin="anonymous"></script><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}"><link rel="canonical" href="${canonical}">
<meta property="og:type" content="website"><meta property="og:site_name" content="손품협회"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:image" content="https://sonpum.pages.dev/og.png"><meta name="twitter:card" content="summary_large_image"><link rel="icon" href="/favicon.svg" type="image/svg+xml"><meta property="og:url" content="${canonical}">
<meta name="robots" content="index,follow,max-snippet:-1"><link rel="alternate" type="application/rss+xml" title="손품협회" href="/rss.xml">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/static/pretendard.min.css">
<style>${CSS}</style>${ld ? `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>` : ''}</head>
<body><header><a href="/">🏠 손품협회</a>${NAV}</header><main>${body}</main>
<footer>실거래 자료: 국토교통부 실거래가 공개시스템 · 손품협회는 공개 자료를 정리해 보여 주는 서비스이며 투자 권유가 아닙니다.<br><a href="/apt/">전국 아파트 실거래가</a> · <a href="/rank/">아파트 순위</a> · <a href="/calc/">부동산 계산기</a> · <a href="/cheongyak/">청약 일정·경쟁률</a> · <a href="/weekly">이번 주 핫이슈</a> · <a href="/quiz">오늘의 집값 퀴즈</a> · <a href="/">손품협회 홈</a></footer>${script || ''}${TRACK}</body></html>`;
}

export const faqLd = (faq) => ({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) });
export const crumbLd = (origin, items) => ({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: '손품협회', item: origin + '/' }, ...items.map(([n, u], i) => ({ '@type': 'ListItem', position: i + 2, name: n, item: origin + u }))] });
export const faqHtml = (faq) => `<h2>자주 묻는 질문</h2><div class="box">${faq.map(([q, a]) => `<p><b>Q. ${esc(q)}</b><br>${esc(a)}</p>`).join('')}</div>`;
export const HTML_HEADERS = { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=3600' };

/* 정적 JSON 자료 (hist/*.json) 읽기 — 10분 기억 */
const JCACHE = {};
export async function loadJSON(env, request, path) {
  const c = JCACHE[path];
  if (c && Date.now() - c.at < 10 * 60 * 1000) return c.v;
  let v = null;
  try { const r = await env.ASSETS.fetch(new URL(path, request.url)); if (r.ok) v = await r.json(); } catch (e) { v = null; }
  JCACHE[path] = { at: Date.now(), v };
  return v;
}
/* 한국 시간 오늘 YYYY-MM-DD */
export const todayKST = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
export const addDays = (ymd, n) => new Date(Date.parse(ymd + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
export const md = (ymd) => (ymd ? `${+ymd.slice(5, 7)}월 ${+ymd.slice(8, 10)}일` : '');
export const yymm = (s) => (s && s.length === 6 ? `${s.slice(0, 4)}년 ${+s.slice(4)}월` : s || '');
/* 그 주의 "몇 월 몇째 주" */
export function weekName(ymd) { const d = +ymd.slice(8, 10); return `${+ymd.slice(5, 7)}월 ${Math.floor((d - 1) / 7) + 1}주`; }
