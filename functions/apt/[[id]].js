// 단지별 검색용 페이지 (/apt/, /apt/123)
// data.js 를 읽어 서버에서 HTML로 그려 줍니다. 검색엔진·AI 크롤러가 자바스크립트 없이도 내용을 읽을 수 있게 하는 용도입니다.

import { acqCost, brokerFee, loanPlan, regOf, capLoan, loadPolicy, NAV, CAPITAL } from '../../ssr/common.js';

let CACHE = null;
// 단지별 2015년부터의 월별 매매·전세 중위가 (hist/cx/<시도-시군구>.json, 지역마다 따로 기억)
const HIST = new Map();
async function loadHist(env, request, key) {
  const h = HIST.get(key);
  if (h && Date.now() - h.at < 30 * 60 * 1000) return h.v;
  let v = null;
  try { const r = await env.ASSETS.fetch(new URL('/hist/cx/' + encodeURIComponent(key.replace(/ /g, '-')) + '.json', request.url)); if (r.ok) v = await r.json(); } catch (e) { v = null; }
  if (HIST.size > 40) HIST.delete(HIST.keys().next().value);
  HIST.set(key, { at: Date.now(), v });
  return v;
}
// 10년 시세 흐름: 해마다 월별 중위가의 중앙값, 최고가, 전세
function histBox(c, h) {
  if (!h || !h.s || h.s.length < 12) return '';
  const s = h.s.filter((x) => x[1] > 0);
  const byY = {};
  s.forEach(([m, p]) => { (byY['20' + m.slice(0, 2)] = byY['20' + m.slice(0, 2)] || []).push(p); });
  const medv = (a) => { const b = a.slice().sort((x, y) => x - y); return b[Math.floor(b.length / 2)]; };
  const years = Object.keys(byY).sort();
  const peak = s.reduce((a, b) => (b[1] > a[1] ? b : a));
  const lastv = s[s.length - 1];
  const fromPeak = (lastv[1] - peak[1]) / peak[1] * 100;
  const y0 = years[0], g = (medv(byY[years[years.length - 1]]) - medv(byY[y0])) / medv(byY[y0]) * 100;
  // 작은 그래프 (자바스크립트 없이 SVG)
  const W = 640, Hh = 160, P = 8, mn = Math.min(...s.map((x) => x[1])), mx = Math.max(...s.map((x) => x[1]));
  const X = (i) => P + i * (W - 2 * P) / Math.max(1, s.length - 1), Y = (v) => Hh - P - (v - mn) / Math.max(1, mx - mn) * (Hh - 2 * P);
  const line = s.map((x, i) => `${X(i).toFixed(1)},${Y(x[1]).toFixed(1)}`).join(' ');
  const j = (h.j || []).filter((x) => x[1] > 0), jl = j.length ? j[j.length - 1] : null;
  const jr = jl && lastv ? jl[1] / lastv[1] * 100 : null;
  const ymS = (m) => '20' + m.slice(0, 2) + '년 ' + (+m.slice(2)) + '월';
  return `<h2>${esc(c.name)} 시세 흐름 (${y0}년~)</h2><div class="box">
<svg viewBox="0 0 ${W} ${Hh}" width="100%" role="img" aria-label="${esc(c.name)} ${y0}년부터 월별 중위 거래가 그래프" style="max-height:180px"><polyline points="${line}" fill="none" stroke="#e8364a" stroke-width="2.5"/></svg>
<div class="kpi" style="margin-top:8px"><div><small>역대 최고 (월 중위)</small><b>${won(peak[1])}</b><small>${ymS(peak[0])}</small></div><div><small>최고가 대비 지금</small><b>${fromPeak >= 0 ? '+' : ''}${fromPeak.toFixed(1)}%</b><small>${ymS(lastv[0])} ${won(lastv[1])}</small></div><div><small>${y0}년 대비</small><b>${g >= 0 ? '+' : ''}${g.toFixed(0)}%</b><small>연 중위가 기준</small></div>${jl ? `<div><small>최근 전세 중위가</small><b>${won(jl[1])}</b><small>전세가율 약 ${jr.toFixed(0)}%</small></div>` : ''}</div>
<table style="margin-top:12px"><tr><th>연도</th><th>연 중위 거래가</th><th>거래 있는 달</th></tr>${years.slice().reverse().map((y) => `<tr><td>${y}년</td><td>${won(medv(byY[y]))}</td><td>${byY[y].length}개월</td></tr>`).join('')}</table>
<p class="sub" style="margin:8px 0 0">대표 면적(${c.band}㎡ 안팎) 월별 중위 거래가로 계산했어요. 국토교통부 실거래가 기준.</p></div>`;
}

async function loadData(env, request) {
  if (CACHE && Date.now() - CACHE.at < 10 * 60 * 1000) return CACHE;
  const res = await env.ASSETS.fetch(new URL('/data.js', request.url));
  const txt = await res.text();
  const pick = (key) => {
    const m = txt.match(new RegExp(key + ':\\s*`([\\s\\S]*?)`'));
    return m ? m[1].trim() : '';
  };
  const up = (txt.match(/updated:\s*"([^"]+)"/) || [])[1] || '';
  const cx = pick('complexes').split('\n').map((l, i) => {
    const c = l.split('|');
    return {
      id: i, name: c[0], sido: c[1], loc: c[2], built: +c[3], road: c[4], cnt: +c[5], band: +c[6],
      series: c[7] ? c[7].split(',').map(x => { const [m, p] = x.split(':'); return { m, p: +p }; }) : [],
      recent: c[8] ? c[8].split(',').map(x => { const [d, a, f, p] = x.split(':'); return { d, a: +a, f: +f, p: +p }; }) : [],
      videos: [],
    };
  });
  pick('videos').split('\n').forEach(l => {
    if (!l) return; const c = l.split('|'); const x = cx[+c[0]];
    if (x && x.videos.length < 8) x.videos.push({ id: c[1], t: c[2], ch: c[3] });
  });
  CACHE = { at: Date.now(), cx, up };
  return CACHE;
}

const SIDO = { 서울: '서울특별시', 경기: '경기도', 인천: '인천광역시', 부산: '부산광역시', 대구: '대구광역시', 광주: '광주광역시', 대전: '대전광역시', 울산: '울산광역시', 세종: '세종특별자치시', 강원: '강원특별자치도', 충북: '충청북도', 충남: '충청남도', 전북: '전북특별자치도', 전남: '전라남도', 경북: '경상북도', 경남: '경상남도', 제주: '제주특별자치도' };
const SIDO_ORDER = Object.keys(SIDO);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function won(v) { v = Math.round(v); const e = Math.floor(v / 10000), m = v % 10000; if (e && m) return e + '억 ' + m.toLocaleString() + '만원'; if (e) return e + '억원'; return m.toLocaleString() + '만원'; }
const ym = m => '20' + m.slice(0, 2) + '년 ' + (+m.slice(2)) + '월';
const ymd = d => '20' + d.slice(0, 2) + '.' + d.slice(2, 4) + '.' + d.slice(4, 6);
const gu = c => c.loc.split(' ').filter(w => /[시군구]$/.test(w)).join(' ');
const dong = c => c.loc.split(' ').filter(w => /[동읍면가리]$/.test(w)).pop() || '';
const pyeong = a => Math.round(a / 3.3058);
const areaKey = c => c.sido + ' ' + gu(c);
const areaSlug = k => k.replace(/ /g, '-');
const areaName = k => { const [s, ...r] = k.split(' '); return (SIDO[s] || s) + ' ' + r.join(' '); };
const shortArea = k => k.split(' ').slice(1).join(' ');
const chgOf = c => { const s = c.series; if (s.length < 6 || !s[0].p) return null; return (s[s.length - 1].p - s[0].p) / s[0].p * 100; };
const lastP = c => c.series.length ? c.series[c.series.length - 1].p : 0;
const pct = v => (v >= 0 ? '+' : '') + v.toFixed(1) + '%';
const ago = t => { const d = (Date.now() - t) / 864e5; return d < 1 ? '오늘' : d < 30 ? Math.floor(d) + '일 전' : new Date(t + 9 * 3600e3).toISOString().slice(0, 10); };

async function cxPosts(env, id) {
  if (!env.DB) return [];
  try {
    const posts = (await env.DB.prepare('SELECT id, cat, nick, title, body, created, comments FROM posts WHERE hidden = 0 AND cx = ? ORDER BY id DESC LIMIT 10').bind(id).all()).results;
    if (!posts.length) return [];
    const ids = posts.map(p => p.id);
    const cm = (await env.DB.prepare(`SELECT post_id, nick, body, created FROM comments WHERE hidden = 0 AND post_id IN (${ids.map(() => '?').join(',')}) ORDER BY id`).bind(...ids).all()).results;
    posts.forEach(p => { p.cmts = cm.filter(c => c.post_id === p.id).slice(0, 5); });
    return posts;
  } catch (e) { return []; }
}

const CSS = `*{box-sizing:border-box}body{margin:0;font-family:Pretendard,-apple-system,"Apple SD Gothic Neo","Malgun Gothic",sans-serif;background:#f6f6f8;color:#1b1b22;line-height:1.65}
a{color:#e8364a}header{background:#15151b;color:#fff;padding:12px 20px;display:flex;flex-wrap:wrap;gap:6px 16px;align-items:center}header a{color:#fff;text-decoration:none;font-weight:800}header nav a{font-weight:600;font-size:14px;opacity:.85;margin-right:12px}
main{max-width:860px;margin:0 auto;padding:24px 18px 60px}h1{font-size:26px;margin:6px 0 4px;letter-spacing:-.5px}h2{font-size:19px;margin:30px 0 10px}
.sub{color:#666;font-size:14px}.box{background:#fff;border:1px solid #e5e5ea;border-radius:14px;padding:18px;margin-top:14px}
.kpi{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px}.kpi div{background:#fff;border:1px solid #e5e5ea;border-radius:12px;padding:12px}.kpi b{display:block;font-size:19px}
.kpi small{color:#777;font-size:12.5px}table{width:100%;border-collapse:collapse;font-size:14px}th,td{padding:8px 6px;border-bottom:1px solid #eee;text-align:left}th{color:#666;font-weight:600}
.cta{display:inline-block;background:#e8364a;color:#fff!important;text-decoration:none;font-weight:700;padding:12px 20px;border-radius:10px;margin-top:16px}
ul.links{columns:2;padding-left:18px}ul.links li{break-inside:avoid;margin:3px 0}footer{color:#888;font-size:12.5px;text-align:center;padding:30px 10px}
@media(max-width:600px){ul.links{columns:1}h1{font-size:22px}}`;

function page({ title, desc, canonical, body, ld }) {
  return `<!DOCTYPE html><html lang="ko"><head><meta charset="UTF-8"><script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-7938956361770773" crossorigin="anonymous"></script><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}"><link rel="canonical" href="${canonical}">
<meta property="og:type" content="website"><meta property="og:site_name" content="손품협회"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:image" content="https://sonpum.pages.dev/og.png"><meta name="twitter:card" content="summary_large_image"><link rel="icon" href="/favicon.svg" type="image/svg+xml"><meta property="og:url" content="${canonical}">
<meta name="robots" content="index,follow,max-snippet:-1">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/static/pretendard.min.css">
<style>${CSS}</style>${ld ? `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>` : ''}</head>
<body><header><a href="/">🏠 손품협회</a>${NAV}</header><main>${body}</main>
<footer>실거래 자료: 국토교통부 실거래가 공개시스템 · 손품협회는 공개 자료를 정리해 보여 주는 서비스이며 투자 권유가 아닙니다.<br><a href="/apt/">전국 아파트 단지 전체 목록</a> · <a href="/rank/">아파트 순위</a> · <a href="/calc/">부동산 계산기</a> · <a href="/cheongyak/">청약 일정</a> · <a href="/weekly">이번 주 핫이슈</a> · <a href="/quiz">오늘의 집값 퀴즈</a> · <a href="/">손품협회 홈</a></footer><script>(function(){try{if(localStorage.getItem('sonpum_admin'))return;var v=localStorage.getItem('sonpum_vid');if(!v){try{v=(JSON.parse(localStorage.getItem('sonpum_v1'))||{}).vid}catch(e){}}if(!v){v=Math.random().toString(36).slice(2,10)+Date.now().toString(36)}localStorage.setItem('sonpum_vid',v);
var sid=sessionStorage.getItem('sp_sid');if(!sid){sid=Math.random().toString(36).slice(2,10)+Date.now().toString(36).slice(-4);sessionStorage.setItem('sp_sid',sid)}
var pg=decodeURIComponent(location.pathname),T=Date.now();function S(o,b){o.vid=v;o.sid=sid;var j=JSON.stringify(o);if(b&&navigator.sendBeacon){navigator.sendBeacon('/api/track',new Blob([j],{type:'application/json'}));return}fetch('/api/track',{method:'POST',keepalive:true,headers:{'content-type':'application/json'},body:j}).catch(function(){})}
if(!sessionStorage.getItem('sp_v')){sessionStorage.setItem('sp_v','1');var r='',k='',x='',sr='';try{if(document.referrer){var u=new URL(document.referrer);r=u.hostname.replace(/^www\./,'');if(r===location.hostname)r='';k=u.searchParams.get('query')||u.searchParams.get('q')||u.searchParams.get('keyword')||'';if(r&&!/search\.|google\.|bing\.|zum\./.test(r)&&u.pathname.length>1)x=decodeURIComponent(u.pathname).slice(0,80)}var qs=new URLSearchParams(location.search);sr=qs.get('s')==='a'?'share_apt':(qs.get('utm_source')||'')}catch(e){}
var ua=navigator.userAgent;S({type:'visit',target:document.title.split(' | ')[0].slice(0,100),ref:r||'직접 방문',kw:k.slice(0,60),src:sr,extra:x,device:/iPad|Tablet/i.test(ua)?'태블릿':/Mobi|Android|iPhone/i.test(ua)?'모바일':'PC'})}
S({type:'page',target:pg});document.addEventListener('visibilitychange',function(){if(document.hidden){var d=Math.round((Date.now()-T)/1000);if(d>=2)S({type:'leave',target:pg,dur:d},1)}else T=Date.now()});
document.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('a[href^="http"]');if(a&&a.hostname!==location.hostname)S({type:'out',target:a.hostname.replace(/^www\./,''),extra:(a.textContent||'').trim().slice(0,40)})},true)}catch(e){}})();</script></body></html>`;
}

function detail(c, all, up, origin, posts = [], pol = { regions: [], updated: '' }, hist = null) {
  const url = `${origin}/apt/${c.id}`;
  const s = c.series, last = s[s.length - 1], first = s[0];
  const chg = last && first && first.p ? ((last.p - first.p) / first.p * 100) : null;
  const hi = c.recent.length ? c.recent.reduce((a, b) => (b.p > a.p ? b : a)) : null;
  const where = `${SIDO[c.sido] || c.sido} ${c.loc}`;
  const title = `${c.name} 실거래가·시세 추이 (${gu(c)} ${dong(c)}) | 손품협회`;
  const desc = `${where} ${c.name}(${c.built}년 준공) 최근 1년 매매 ${c.cnt}건.` +
    (last ? ` ${c.band}㎡ 기준 ${ym(last.m)} 중위 거래가 ${won(last.p)}` : '') +
    (chg != null ? `, 1년 ${chg >= 0 ? '+' : ''}${chg.toFixed(1)}%.` : '.') + ` 월별 시세, 최근 실거래, 임장 영상 ${c.videos.length}편.`;
  const near = all.filter(x => x.id !== c.id && x.sido === c.sido && gu(x) === gu(c)).sort((a, b) => b.cnt - a.cnt).slice(0, 12);
  const faq = [];
  if (last) faq.push([`${c.name} 최근 실거래가는 얼마인가요?`, `${ym(last.m)} 기준 전용 ${c.band}㎡ 안팎 매매의 중위 거래가는 ${won(last.p)}입니다(국토교통부 실거래가 기준).`]);
  if (chg != null) faq.push([`${c.name} 1년 동안 집값이 얼마나 변했나요?`, `${ym(first.m)} ${won(first.p)}에서 ${ym(last.m)} ${won(last.p)}으로 ${chg >= 0 ? '+' : ''}${chg.toFixed(1)}% 변했습니다.`]);
  if (hist && hist.s && hist.s.length >= 12) { const hs = hist.s.filter((x) => x[1] > 0); const pk = hs.reduce((a, b) => (b[1] > a[1] ? b : a)); faq.push([`${c.name} 최고가는 얼마였나요?`, `대표 면적 월 중위 거래가 기준 역대 최고는 20${pk[0].slice(0, 2)}년 ${+pk[0].slice(2)}월 ${won(pk[1])}입니다.`]);
    const hj = (hist.j || []).filter((x) => x[1] > 0); if (hj.length) { const jl = hj[hj.length - 1]; faq.push([`${c.name} 전세가는 얼마인가요?`, `20${jl[0].slice(0, 2)}년 ${+jl[0].slice(2)}월 전세 중위 거래가는 ${won(jl[1])}입니다.`]); } }
  faq.push([`${c.name}는 어디에 있고 언제 지어졌나요?`, `${where}${c.road ? ' (' + c.road + ')' : ''}에 있으며 ${c.built}년에 준공했습니다.`]);
  const ld = [
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: '손품협회', item: origin + '/' },
      { '@type': 'ListItem', position: 2, name: '전국 아파트 목록', item: origin + '/apt/' },
      { '@type': 'ListItem', position: 3, name: c.name, item: url }] },
    { '@context': 'https://schema.org', '@type': 'Residence', name: c.name, url,
      address: { '@type': 'PostalAddress', addressCountry: 'KR', addressRegion: SIDO[c.sido] || c.sido, addressLocality: c.loc, streetAddress: c.road || undefined } },
    { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
  ];
  const body = `<div class="sub"><a href="/apt/">전국 아파트</a> › ${esc(SIDO[c.sido] || c.sido)} › <a href="/apt/area/${encodeURIComponent(areaSlug(areaKey(c)))}">${esc(gu(c))}</a></div>
<h1>${esc(c.name)} 실거래가·시세</h1><div class="sub">${esc(where)}${c.road ? ' · ' + esc(c.road) : ''} · ${c.built}년 준공 · 자료 기준일 ${esc(up)}</div>
<div class="kpi" style="margin-top:16px">
<div><small>최근 중위 거래가 (${c.band}㎡ 안팎)</small><b>${last ? won(last.p) : '-'}</b></div>
<div><small>1년 변동</small><b>${chg != null ? (chg >= 0 ? '+' : '') + chg.toFixed(1) + '%' : '-'}</b></div>
<div><small>최근 1년 매매</small><b>${c.cnt.toLocaleString()}건</b></div>
<div><small>최근 최고 거래</small><b>${hi ? won(hi.p) : '-'}</b></div></div>
<a class="cta" href="/?cx=${c.id}">🗺 손품협회에서 이 단지 랜선 임장하기</a>
${costBox(c, last, pol)}
${histBox(c, hist)}
${s.length ? `<h2>월별 중위 거래가 (전용 ${c.band}㎡ 안팎)</h2><div class="box"><table><tr><th>월</th><th>중위 거래가</th></tr>${s.slice().reverse().map(x => `<tr><td>${ym(x.m)}</td><td>${won(x.p)}</td></tr>`).join('')}</table></div>` : ''}
${c.recent.length ? `<h2>최근 실거래</h2><div class="box"><table><tr><th>계약일</th><th>전용면적</th><th>층</th><th>거래가</th></tr>${c.recent.map(r => `<tr><td>${ymd(r.d)}</td><td>${r.a}㎡ (약 ${pyeong(r.a)}평)</td><td>${r.f}층</td><td>${won(r.p)}</td></tr>`).join('')}</table></div>` : ''}
${c.videos.length ? `<h2>${esc(c.name)} 임장 영상</h2><div class="box"><ul>${c.videos.map(v => `<li><a href="https://www.youtube.com/watch?v=${esc(v.id)}" rel="nofollow noopener" target="_blank">${esc(v.t)}</a> <span class="sub">· ${esc(v.ch)}</span></li>`).join('')}</ul></div>` : ''}
<h2>${esc(c.name)} 이야기 (임장 후기·질문)</h2><div class="box">${posts.length ? posts.map(p => `<div style="padding:10px 0;border-bottom:1px solid #eee"><b>[${esc(p.cat)}] ${esc(p.title)}</b> <span class="sub">${esc(p.nick)} · ${ago(p.created)}</span><div style="white-space:pre-wrap;margin-top:4px">${esc(p.body.slice(0, 600))}${p.body.length > 600 ? '…' : ''}</div>${p.cmts.map(m => `<div class="sub" style="margin:6px 0 0 12px">↳ <b>${esc(m.nick)}</b> ${esc(m.body)}</div>`).join('')}</div>`).join('') : `<p class="sub">아직 이 단지 이야기가 없어요. 영상으로 본 느낌이나 궁금한 점을 첫 글로 남겨 보세요.</p>`}<a class="cta" href="/?cx=${c.id}" style="margin-top:12px">✏️ 이 단지 글쓰기·댓글 달기</a></div>
<h2>자주 묻는 질문</h2><div class="box">${faq.map(([q, a]) => `<p><b>Q. ${esc(q)}</b><br>${esc(a)}</p>`).join('')}</div>
${near.length ? `<h2><a href="/apt/area/${encodeURIComponent(areaSlug(areaKey(c)))}" style="color:inherit">${esc(gu(c))} 아파트 실거래가 순위 ›</a></h2><ul class="links">${near.map(x => `<li><a href="/apt/${x.id}">${esc(x.name)}</a> <span class="sub">${esc(dong(x))} · ${x.cnt}건</span></li>`).join('')}</ul>` : ''}`;
  return page({ title, desc, canonical: url, body, ld });
}

// 이 단지를 최근 중위가로 살 때 드는 돈: 취득세·중개보수·규제지역·대출 한도
function costBox(c, last, pol) {
  if (!last || !last.p) return '';
  const P = last.p * 1e4, big = c.band > 85, eok = Math.round(last.p / 100) / 100;
  const rg = regOf(c, pol.regions || []);
  const adj = !!(rg && rg.jj);
  const t1 = acqCost(P, big, 1, adj, false), t2 = acqCost(P, big, 2, adj, false), b = brokerFee(P, false);
  const w = (x) => won(Math.round(x / 1e4));
  const tags = rg ? [rg.tg && '투기과열지구', rg.jj && '조정대상지역', rg.th && '토지거래허가구역'].filter(Boolean) : [];
  let loanRow = '';
  const capital = CAPITAL.includes(c.sido);
  if (rg && (rg.tg || rg.jj)) {
    const L = Math.min(last.p * 0.4, capLoan(last.p));
    loanRow = `<tr><td>무주택 일반 주담대 (LTV 40%, 한도 ${won(capLoan(last.p))})</td><td style="text-align:right">최대 ${won(L)}<br><span class="sub">30년·연 4% 가정 월 ${w(loanPlan(L * 1e4, 4, 30, 'equal').first)}</span></td></tr>`;
  } else if (capital) {
    loanRow = `<tr><td>수도권 주담대 한도 (집값 기준)</td><td style="text-align:right">${won(capLoan(last.p))}까지<br><span class="sub">LTV·DSR 심사는 따로</span></td></tr>`;
  }
  return `<h2>${esc(c.name)} 살 때 드는 돈 (${ym(last.m)} 중위 거래가 ${won(last.p)} 기준)</h2><div class="box">
<p style="margin:0 0 8px"><b>규제지역:</b> ${tags.length ? esc(tags.join(' · ')) + (rg.th ? ' <span class="sub">(허가 받고 2년 실거주)</span>' : '') : '해당 없음'} <span class="sub">· ${esc(pol.updated || '')} 기준</span></p>
<table><tr><td>취득세·교육세·농특세 (1주택${big ? ', 85㎡ 초과' : ''})</td><td style="text-align:right">${w(t1.total)} <span class="sub">(${t1.rate.toFixed(2)}%)</span></td></tr>
<tr><td>2주택이 될 때${adj ? ' (조정대상지역 중과)' : ''}</td><td style="text-align:right">${w(t2.total)} <span class="sub">(${t2.rate.toFixed(2)}%)</span></td></tr>
<tr><td>중개보수 상한 (부가세 포함)</td><td style="text-align:right">${w(b.fee * 1.1)} <span class="sub">(${(b.rate * 100).toFixed(1)}%)</span></td></tr>
<tr><td><b>1주택 기준 합계</b></td><td style="text-align:right;font-weight:800;color:#e8364a">${w(t1.total + b.fee * 1.1)}</td></tr>${loanRow}</table>
<p class="sub" style="margin-top:8px">숫자를 바꿔 보려면 <a href="/calc/취득세-계산기?p=${eok}&big=${big ? 1 : 0}&adj=${adj ? 1 : 0}">취득세 계산기</a> · <a href="/calc/중개수수료-계산기?p=${eok}">중개수수료 계산기</a> · <a href="/calc/대출이자-계산기">대출이자 계산기</a>. 생애최초 감면·채권·법무사 비용은 빠져 있어요.</p></div>`;
}

function area(key, list, all, up, origin) {
  const url = `${origin}/apt/area/${encodeURIComponent(areaSlug(key))}`;
  const nm = areaName(key), sh = shortArea(key) || nm;
  const ym0 = up.slice(0, 4) + '년 ' + (+up.slice(5, 7)) + '월';
  const byCnt = list.slice().sort((a, b) => b.cnt - a.cnt);
  const withChg = list.filter(c => chgOf(c) != null).sort((a, b) => chgOf(b) - chgOf(a));
  const byPrice = list.filter(c => lastP(c)).sort((a, b) => lastP(b) - lastP(a));
  const total = list.reduce((t, c) => t + c.cnt, 0);
  const row = (c, extra) => `<tr><td><a href="/apt/${c.id}">${esc(c.name)}</a><br><span class="sub">${esc(dong(c))} · ${c.built}년</span></td>${extra}</tr>`;
  const faq = [];
  if (byCnt[0]) faq.push([`${sh}에서 최근 1년 거래가 가장 많은 아파트는?`, `${byCnt[0].name}(${dong(byCnt[0])})로 최근 1년 매매 ${byCnt[0].cnt}건입니다.` + (byCnt[1] ? ` 다음은 ${byCnt[1].name} ${byCnt[1].cnt}건입니다.` : '')]);
  if (withChg[0]) faq.push([`${sh}에서 1년 동안 가장 많이 오른 아파트는?`, `대표 면적 월별 중위 거래가 기준으로 ${withChg[0].name}가 ${pct(chgOf(withChg[0]))} 변했습니다.`]);
  if (byPrice[0]) faq.push([`${sh}에서 가장 비싸게 거래되는 아파트는?`, `최근 월 중위 거래가 기준으로 ${byPrice[0].name}(${byPrice[0].band}㎡ 안팎) ${won(lastP(byPrice[0]))}입니다.`]);
  const nearAreas = [...new Set(all.filter(c => c.sido === list[0].sido).map(areaKey))].filter(k => k !== key).sort();
  const body = `<div class="sub"><a href="/apt/">전국 아파트</a> › ${esc(SIDO[list[0].sido] || list[0].sido)}</div>
<h1>${esc(sh)} 아파트 실거래가·시세 순위</h1><div class="sub">${esc(nm)} · 단지 ${list.length}곳 · 최근 1년 매매 ${total.toLocaleString()}건 · 자료 기준일 ${esc(up)}</div>
<div class="kpi" style="margin-top:16px">
<div><small>거래 1위 단지</small><b style="font-size:16px">${byCnt[0] ? esc(byCnt[0].name) : '-'}</b></div>
<div><small>1년 상승률 1위</small><b style="font-size:16px">${withChg[0] ? esc(withChg[0].name) + ' ' + pct(chgOf(withChg[0])) : '-'}</b></div>
<div><small>최고 중위 거래가</small><b style="font-size:16px">${byPrice[0] ? won(lastP(byPrice[0])) : '-'}</b></div></div>
<a class="cta" href="/">🗺 손품협회 지도에서 ${esc(sh)} 랜선 임장하기</a>
<h2>${esc(sh)} 아파트 거래량 순위 (최근 1년)</h2><div class="box"><table><tr><th>단지</th><th>매매 건수</th><th>최근 중위가</th></tr>${byCnt.slice(0, 20).map(c => row(c, `<td>${c.cnt}건</td><td>${lastP(c) ? won(lastP(c)) : '-'}</td>`)).join('')}</table></div>
${withChg.length ? `<h2>${esc(sh)} 아파트 1년 상승률 순위</h2><div class="box"><table><tr><th>단지</th><th>1년 변동</th><th>${ym0} 중위가</th></tr>${withChg.slice(0, 15).map(c => row(c, `<td>${pct(chgOf(c))}</td><td>${won(lastP(c))}</td>`)).join('')}</table><p class="sub" style="margin-top:8px">대표 면적의 월별 중위 거래가를 1년 전과 비교한 값입니다. 거래가 6개월 이상 있는 단지만 넣었습니다.</p></div>` : ''}
${byPrice.length ? `<h2>${esc(sh)} 아파트 거래가 높은 순</h2><div class="box"><table><tr><th>단지</th><th>대표 면적</th><th>최근 중위가</th></tr>${byPrice.slice(0, 10).map(c => row(c, `<td>${c.band}㎡</td><td>${won(lastP(c))}</td>`)).join('')}</table></div>` : ''}
<h2>자주 묻는 질문</h2><div class="box">${faq.map(([q, a]) => `<p><b>Q. ${esc(q)}</b><br>${esc(a)}</p>`).join('')}</div>
<h2>${esc(sh)} 아파트 전체 (${list.length}곳)</h2><ul class="links">${byCnt.map(c => `<li><a href="/apt/${c.id}">${esc(c.name)}</a> <span class="sub">${esc(dong(c))} · ${c.cnt}건</span></li>`).join('')}</ul>
<p class="sub" style="margin-top:20px">${esc(SIDO[list[0].sido] || list[0].sido)} 전체 순위: <a href="/rank/%EC%83%81%EC%8A%B9%EB%A5%A0/${encodeURIComponent(list[0].sido)}">상승률</a> · <a href="/rank/%EA%B1%B0%EB%9E%98%EB%9F%89/${encodeURIComponent(list[0].sido)}">거래량</a> · <a href="/rank/%ED%8F%89%EB%8B%B9%EA%B0%80/${encodeURIComponent(list[0].sido)}">평당가</a></p>
${nearAreas.length ? `<h2>${esc(SIDO[list[0].sido] || list[0].sido)} 다른 지역</h2><p>${nearAreas.map(k => `<a href="/apt/area/${encodeURIComponent(areaSlug(k))}">${esc(shortArea(k))}</a>`).join(' · ')}</p>` : ''}`;
  const desc = `${nm} 아파트 ${list.length}곳 실거래가 순위. 최근 1년 거래량 1위 ${byCnt[0] ? byCnt[0].name : ''}` + (withChg[0] ? `, 1년 상승률 1위 ${withChg[0].name}(${pct(chgOf(withChg[0]))})` : '') + `. 단지별 시세 추이와 임장 영상.`;
  return page({ title: `${sh} 아파트 실거래가·시세 순위 (${ym0}) | 손품협회`, desc, canonical: url, body,
    ld: [{ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: '손품협회', item: origin + '/' },
      { '@type': 'ListItem', position: 2, name: '전국 아파트 목록', item: origin + '/apt/' },
      { '@type': 'ListItem', position: 3, name: sh + ' 아파트', item: url }] },
      { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) }] });
}

function index(all, up, origin) {
  // 시·도별로 시·군·구 순위 페이지 링크와 거래 많은 단지 10곳을 보여 줍니다 (전국 단지를 한 쪽에 다 늘어놓으면 너무 무거워서)
  const bySido = {};
  all.forEach(c => { const sd = c.sido; const k = areaKey(c); ((bySido[sd] = bySido[sd] || {})[k] = bySido[sd][k] || []).push(c); });
  const sidos = SIDO_ORDER.filter(s => bySido[s]).concat(Object.keys(bySido).filter(s => !SIDO_ORDER.includes(s)));
  const body = `<h1>전국 아파트 실거래가 단지 목록</h1>
<p class="sub">전국에서 최근 1년 매매가 많은 아파트 ${all.length.toLocaleString()}개 단지의 실거래가와 월별 시세를 정리했습니다. 자료 기준일 ${esc(up)} (국토교통부 실거래가 공개시스템).</p>
<p>${sidos.map(s => `<a href="#${encodeURIComponent(s)}">${esc(SIDO[s] || s)}</a>`).join(' · ')}</p>
${sidos.map(s => { const areas = Object.keys(bySido[s]).sort(); const list = Object.values(bySido[s]).flat().sort((a, b) => b.cnt - a.cnt);
  return `<h2 id="${encodeURIComponent(s)}">${esc(SIDO[s] || s)} 아파트 (${list.length.toLocaleString()}곳)</h2>
<p>${areas.map(k => `<a href="/apt/area/${encodeURIComponent(areaSlug(k))}">${esc(shortArea(k))} (${bySido[s][k].length})</a>`).join(' · ')}</p>
<ul class="links">${list.slice(0, 10).map(c => `<li><a href="/apt/${c.id}">${esc(c.name)}</a> <small>${esc(gu(c))} · 최근 1년 ${c.cnt}건</small></li>`).join('')}</ul>`; }).join('')}`;
  return page({ title: `전국 아파트 실거래가 단지 목록 (${all.length.toLocaleString()}곳) | 손품협회`,
    desc: `서울·경기·인천·부산·대구·광주·대전·울산·세종 등 전국 아파트 ${all.length.toLocaleString()}개 단지의 실거래가, 월별 시세 추이, 최근 거래, 임장 영상을 지역별로 찾아보세요.`,
    canonical: origin + '/apt/', body,
    ld: { '@context': 'https://schema.org', '@type': 'CollectionPage', name: '전국 아파트 실거래가 단지 목록', url: origin + '/apt/' } });
}

export async function onRequest({ request, env, params }) {
  const origin = new URL(request.url).origin;
  const { cx, up } = await loadData(env, request);
  const segs = params.id || [];
  const seg = segs[0];
  const headers = { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=3600' };
  if (!seg) return new Response(index(cx, up, origin), { headers });
  if (seg === 'area') {
    const key = decodeURIComponent(segs[1] || '').replace(/-/g, ' ');
    const list = cx.filter(c => areaKey(c) === key);
    if (!list.length) return new Response(page({ title: '지역을 찾을 수 없어요 | 손품협회', desc: '', canonical: origin + '/apt/', body: '<h1>지역을 찾을 수 없어요</h1><p><a href="/apt/">전체 목록 보기</a></p>' }), { status: 404, headers });
    return new Response(area(key, list, cx, up, origin), { headers });
  }
  const c = cx[+seg];
  if (!/^\d+$/.test(seg) || !c) return new Response(page({ title: '단지를 찾을 수 없어요 | 손품협회', desc: '', canonical: origin + '/apt/', body: '<h1>단지를 찾을 수 없어요</h1><p><a href="/apt/">전체 목록 보기</a></p>' }), { status: 404, headers });
  const [posts, pol, hf] = await Promise.all([cxPosts(env, c.id), loadPolicy(env, request), loadHist(env, request, areaKey(c))]);
  return new Response(detail(c, cx, up, origin, posts, pol, hf ? hf[String(c.id)] : null), { headers: { ...headers, 'cache-control': 'public, max-age=600' } });
}
