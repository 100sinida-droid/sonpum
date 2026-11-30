// 단지별 검색용 페이지 (/apt/, /apt/123)
// data.js 를 읽어 서버에서 HTML로 그려 줍니다. 검색엔진·AI 크롤러가 자바스크립트 없이도 내용을 읽을 수 있게 하는 용도입니다.

let CACHE = null;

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

const SIDO = { 서울: '서울특별시', 경기: '경기도', 인천: '인천광역시' };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function won(v) { v = Math.round(v); const e = Math.floor(v / 10000), m = v % 10000; if (e && m) return e + '억 ' + m.toLocaleString() + '만원'; if (e) return e + '억원'; return m.toLocaleString() + '만원'; }
const ym = m => '20' + m.slice(0, 2) + '년 ' + (+m.slice(2)) + '월';
const ymd = d => '20' + d.slice(0, 2) + '.' + d.slice(2, 4) + '.' + d.slice(4, 6);
const gu = c => c.loc.split(' ').filter(w => /[시군구]$/.test(w)).join(' ');
const dong = c => c.loc.split(' ').filter(w => /[동읍면가리]$/.test(w)).pop() || '';
const pyeong = a => Math.round(a / 3.3058);

const CSS = `*{box-sizing:border-box}body{margin:0;font-family:Pretendard,-apple-system,"Apple SD Gothic Neo","Malgun Gothic",sans-serif;background:#f6f6f8;color:#1b1b22;line-height:1.65}
a{color:#e8364a}header{background:#15151b;color:#fff;padding:14px 20px}header a{color:#fff;text-decoration:none;font-weight:800}
main{max-width:860px;margin:0 auto;padding:24px 18px 60px}h1{font-size:26px;margin:6px 0 4px;letter-spacing:-.5px}h2{font-size:19px;margin:30px 0 10px}
.sub{color:#666;font-size:14px}.box{background:#fff;border:1px solid #e5e5ea;border-radius:14px;padding:18px;margin-top:14px}
.kpi{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px}.kpi div{background:#fff;border:1px solid #e5e5ea;border-radius:12px;padding:12px}.kpi b{display:block;font-size:19px}
.kpi small{color:#777;font-size:12.5px}table{width:100%;border-collapse:collapse;font-size:14px}th,td{padding:8px 6px;border-bottom:1px solid #eee;text-align:left}th{color:#666;font-weight:600}
.cta{display:inline-block;background:#e8364a;color:#fff!important;text-decoration:none;font-weight:700;padding:12px 20px;border-radius:10px;margin-top:16px}
ul.links{columns:2;padding-left:18px}ul.links li{break-inside:avoid;margin:3px 0}footer{color:#888;font-size:12.5px;text-align:center;padding:30px 10px}
@media(max-width:600px){ul.links{columns:1}h1{font-size:22px}}`;

function page({ title, desc, canonical, body, ld }) {
  return `<!DOCTYPE html><html lang="ko"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}"><link rel="canonical" href="${canonical}">
<meta property="og:type" content="website"><meta property="og:site_name" content="손품협회"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${canonical}">
<meta name="robots" content="index,follow,max-snippet:-1">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/static/pretendard.min.css">
<style>${CSS}</style>${ld ? `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>` : ''}</head>
<body><header><a href="/">🏠 손품협회</a> <span style="opacity:.6;font-size:13px;margin-left:6px">수도권 아파트 실거래가·랜선 임장</span></header><main>${body}</main>
<footer>실거래 자료: 국토교통부 실거래가 공개시스템 · 손품협회는 공개 자료를 정리해 보여 주는 서비스이며 투자 권유가 아닙니다.<br><a href="/apt/">수도권 아파트 단지 전체 목록</a> · <a href="/">손품협회 홈</a></footer></body></html>`;
}

function detail(c, all, up, origin) {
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
  faq.push([`${c.name}는 어디에 있고 언제 지어졌나요?`, `${where}${c.road ? ' (' + c.road + ')' : ''}에 있으며 ${c.built}년에 준공했습니다.`]);
  const ld = [
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: '손품협회', item: origin + '/' },
      { '@type': 'ListItem', position: 2, name: '수도권 아파트 목록', item: origin + '/apt/' },
      { '@type': 'ListItem', position: 3, name: c.name, item: url }] },
    { '@context': 'https://schema.org', '@type': 'Residence', name: c.name, url,
      address: { '@type': 'PostalAddress', addressCountry: 'KR', addressRegion: SIDO[c.sido] || c.sido, addressLocality: c.loc, streetAddress: c.road || undefined } },
    { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
  ];
  const body = `<div class="sub"><a href="/apt/">수도권 아파트</a> › ${esc(SIDO[c.sido] || c.sido)} › ${esc(gu(c))}</div>
<h1>${esc(c.name)} 실거래가·시세</h1><div class="sub">${esc(where)}${c.road ? ' · ' + esc(c.road) : ''} · ${c.built}년 준공 · 자료 기준일 ${esc(up)}</div>
<div class="kpi" style="margin-top:16px">
<div><small>최근 중위 거래가 (${c.band}㎡ 안팎)</small><b>${last ? won(last.p) : '-'}</b></div>
<div><small>1년 변동</small><b>${chg != null ? (chg >= 0 ? '+' : '') + chg.toFixed(1) + '%' : '-'}</b></div>
<div><small>최근 1년 매매</small><b>${c.cnt.toLocaleString()}건</b></div>
<div><small>최근 최고 거래</small><b>${hi ? won(hi.p) : '-'}</b></div></div>
<a class="cta" href="/?cx=${c.id}">🗺 손품협회에서 이 단지 랜선 임장하기</a>
${s.length ? `<h2>월별 중위 거래가 (전용 ${c.band}㎡ 안팎)</h2><div class="box"><table><tr><th>월</th><th>중위 거래가</th></tr>${s.slice().reverse().map(x => `<tr><td>${ym(x.m)}</td><td>${won(x.p)}</td></tr>`).join('')}</table></div>` : ''}
${c.recent.length ? `<h2>최근 실거래</h2><div class="box"><table><tr><th>계약일</th><th>전용면적</th><th>층</th><th>거래가</th></tr>${c.recent.map(r => `<tr><td>${ymd(r.d)}</td><td>${r.a}㎡ (약 ${pyeong(r.a)}평)</td><td>${r.f}층</td><td>${won(r.p)}</td></tr>`).join('')}</table></div>` : ''}
${c.videos.length ? `<h2>${esc(c.name)} 임장 영상</h2><div class="box"><ul>${c.videos.map(v => `<li><a href="https://www.youtube.com/watch?v=${esc(v.id)}" rel="nofollow noopener" target="_blank">${esc(v.t)}</a> <span class="sub">· ${esc(v.ch)}</span></li>`).join('')}</ul></div>` : ''}
<h2>자주 묻는 질문</h2><div class="box">${faq.map(([q, a]) => `<p><b>Q. ${esc(q)}</b><br>${esc(a)}</p>`).join('')}</div>
${near.length ? `<h2>${esc(gu(c))} 다른 아파트 실거래가</h2><ul class="links">${near.map(x => `<li><a href="/apt/${x.id}">${esc(x.name)}</a> <span class="sub">${esc(dong(x))} · ${x.cnt}건</span></li>`).join('')}</ul>` : ''}`;
  return page({ title, desc, canonical: url, body, ld });
}

function index(all, up, origin) {
  const groups = {};
  all.forEach(c => { const k = (SIDO[c.sido] || c.sido) + ' ' + gu(c); (groups[k] = groups[k] || []).push(c); });
  const keys = Object.keys(groups).sort();
  const body = `<h1>수도권 아파트 실거래가 단지 목록</h1>
<p class="sub">서울·경기·인천에서 최근 1년 매매가 많은 아파트 ${all.length.toLocaleString()}개 단지의 실거래가와 월별 시세를 정리했습니다. 자료 기준일 ${esc(up)} (국토교통부 실거래가 공개시스템).</p>
<p>${keys.map(k => `<a href="#${encodeURIComponent(k)}">${esc(k)}</a>`).join(' · ')}</p>
${keys.map(k => `<h2 id="${encodeURIComponent(k)}">${esc(k)} 아파트 (${groups[k].length}곳)</h2><ul class="links">${groups[k].sort((a, b) => b.cnt - a.cnt).map(c => `<li><a href="/apt/${c.id}">${esc(c.name)}</a> <span class="sub">${esc(dong(c))} · ${c.built}년</span></li>`).join('')}</ul>`).join('')}`;
  return page({ title: '수도권 아파트 실거래가 단지 목록 (서울·경기·인천 5,000곳) | 손품협회',
    desc: `서울·경기·인천 아파트 ${all.length.toLocaleString()}개 단지의 실거래가, 월별 시세 추이, 최근 거래, 임장 영상을 지역별로 찾아보세요.`,
    canonical: origin + '/apt/', body,
    ld: { '@context': 'https://schema.org', '@type': 'CollectionPage', name: '수도권 아파트 실거래가 단지 목록', url: origin + '/apt/' } });
}

export async function onRequest({ request, env, params }) {
  const origin = new URL(request.url).origin;
  const { cx, up } = await loadData(env, request);
  const seg = (params.id || [])[0];
  const headers = { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=3600' };
  if (!seg) return new Response(index(cx, up, origin), { headers });
  const c = cx[+seg];
  if (!/^\d+$/.test(seg) || !c) return new Response(page({ title: '단지를 찾을 수 없어요 | 손품협회', desc: '', canonical: origin + '/apt/', body: '<h1>단지를 찾을 수 없어요</h1><p><a href="/apt/">전체 목록 보기</a></p>' }), { status: 404, headers });
  return new Response(detail(c, cx, up, origin), { headers });
}
