// /cheongyak/ — 청약 일정·경쟁률·무순위(줍줍)·입주 예정. 한국부동산원 청약홈 공공데이터(hist/supply.json, 매일 갱신)를
// 서버에서 그려 검색엔진이 읽고, 카톡에 공유했을 때 미리보기가 그 주 내용으로 보이게 합니다.
import { loadJSON, esc, todayKST, addDays, md, yymm, weekName, SIDO, SIDO_ORDER, page, faqLd, crumbLd, faqHtml } from '../../ssr/common.js';

const PAGES = {
  일정: { t: '아파트 청약 일정', i: '📅' },
  경쟁률: { t: '아파트 청약 경쟁률 순위', i: '🎟️' },
  줍줍: { t: '무순위·줍줍 청약 일정', i: '🎯' },
  입주: { t: '입주 예정 아파트', i: '🏗️' },
};
const H = { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=1800' };
const sidoOf = (x) => (x.r || '').split(' ')[0];
const link = (x) => (/^https:\/\/www\.applyhome\.co\.kr\//.test(x.u || '') ? ` <a href="${esc(x.u)}" rel="nofollow noopener" target="_blank" class="sub">공고 ›</a>` : '');
const rng = (a, b) => (a === b || !b ? md(a) : `${md(a)}~${md(b)}`);
const chips = (base, cur) => `<p class="chips"><a href="${base}"${!cur ? ' class="on"' : ''}>전국</a>${SIDO_ORDER.map((s) => `<a href="${base}?sido=${encodeURIComponent(s)}"${s === cur ? ' class="on"' : ''}>${esc(s)}</a>`).join('')}</p>`;
const tabs = (cur) => `<p class="chips">${Object.entries(PAGES).map(([k, x]) => `<a href="/cheongyak/${encodeURIComponent(k)}"${k === cur ? ' class="on"' : ''}>${x.i} ${esc(x.t)}</a>`).join('')}</p>`;

function schTable(list) {
  return `<div class="box" style="overflow-x:auto"><table><tr><th>단지</th><th>청약 접수</th><th>당첨 발표</th><th style="text-align:right">공급</th></tr>${list.map((x) => `<tr><td><b>${esc(x.n)}</b>${link(x)}<br><span class="sub">${esc(x.r)} · ${esc(x.t || '')}${x.mv ? ' · 입주 ' + esc(yymm(x.mv)) : ''}</span></td><td>${rng(x.rb, x.re)}</td><td>${md(x.w)}</td><td style="text-align:right">${(+x.h || 0).toLocaleString()}세대</td></tr>`).join('')}</table></div>`;
}

function schedule(S, today, sido) {
  const all = (S.sch || []).filter((x) => !sido || sidoOf(x) === sido).sort((a, b) => (a.rb < b.rb ? -1 : 1));
  const open = all.filter((x) => (x.re || x.rb) >= today);
  const past = all.filter((x) => (x.re || x.rb) < today).reverse().slice(0, 15);
  const wk = all.filter((x) => x.rb >= today && x.rb <= addDays(today, 7));
  const sc = sido ? SIDO[sido] : '전국';
  const body = `<p class="sub">${esc(sc)} · ${md(today)} 기준 · 한국부동산원 청약홈 자료 ${esc(S.updated || '')} 갱신</p>
${chips('/cheongyak/' + encodeURIComponent('일정'), sido)}
<div class="kpi"><div><small>접수 예정·진행 중</small><b>${open.length}곳</b></div><div><small>앞으로 7일 안 접수 시작</small><b>${wk.length}곳</b></div><div><small>공급 세대 (예정·진행)</small><b>${open.reduce((t, x) => t + (+x.h || 0), 0).toLocaleString()}세대</b></div></div>
<h2>접수 예정·진행 중인 청약</h2>${open.length ? schTable(open) : '<div class="box">지금 접수 예정인 단지가 없어요.</div>'}
${past.length ? `<h2>최근 접수가 끝난 청약</h2>${schTable(past)}<p class="sub">경쟁률은 <a href="/cheongyak/${encodeURIComponent('경쟁률')}">청약 경쟁률 순위</a>에서 볼 수 있어요.</p>` : ''}`;
  const faq = [
    ['이번 주 아파트 청약 일정은?', wk.length ? `${md(today)}부터 7일 안에 ${wk.map((x) => `${x.n}(${md(x.rb)} 접수)`).slice(0, 5).join(', ')}${wk.length > 5 ? ` 등 ${wk.length}곳` : ''}의 청약 접수가 시작됩니다.` : `${md(today)}부터 7일 안에 접수를 시작하는 단지는 없습니다.`],
    ['청약 일정은 어디서 확인하나요?', '청약 신청은 한국부동산원 청약홈에서 합니다. 손품협회는 청약홈 공공데이터를 매일 받아 일정을 정리합니다.'],
  ];
  return { title: `${sc} 아파트 청약 일정 (${weekName(today)})`, desc: `${sc} 아파트 청약 접수 예정 ${open.length}곳.` + (open[0] ? ` 가장 가까운 접수: ${open[0].n} ${rng(open[0].rb, open[0].re)}.` : '') + ' 청약홈 공공데이터로 매일 갱신.', body, faq };
}

function compete(S, today, sido) {
  const from = addDays(today, -90);
  const L = (S.cmp || []).filter((x) => x.rb >= from && (!sido || sidoOf(x) === sido) && x.s > 0);
  const hot = L.slice().sort((a, b) => b.rt - a.rt).slice(0, 30);
  const miss = L.filter((x) => x.rt < 1).sort((a, b) => a.rt - b.rt).slice(0, 20);
  const sc = sido ? SIDO[sido] : '전국';
  const tbl = (list) => `<div class="box" style="overflow-x:auto"><table><tr><th>#</th><th>단지</th><th style="text-align:right">경쟁률</th><th style="text-align:right">공급·접수</th></tr>${list.map((x, i) => { const top = (x.ty || []).slice().sort((a, b) => b.r - a.r)[0];
    return `<tr><td>${i + 1}</td><td><b>${esc(x.n)}</b>${link(x)}<br><span class="sub">${esc(x.r)} · ${md(x.rb)} 접수${top ? ` · 최고 ${esc(String(Math.round(parseFloat(top.t))))}㎡ ${top.r}대 1` : ''}</span></td><td style="text-align:right;font-weight:700">${x.rt}대 1</td><td style="text-align:right">${x.s.toLocaleString()}세대<br><span class="sub">${x.q.toLocaleString()}명</span></td></tr>`; }).join('')}</table></div>`;
  const body = `<p class="sub">${esc(sc)} · 최근 90일 1순위 접수 기준 · 청약홈 자료 ${esc(S.updated || '')}</p>${chips('/cheongyak/' + encodeURIComponent('경쟁률'), sido)}
<div class="kpi"><div><small>최근 90일 청약 단지</small><b>${L.length}곳</b></div><div><small>최고 경쟁률</small><b>${hot[0] ? hot[0].rt + '대 1' : '-'}</b></div><div><small>미달 (1대 1 미만)</small><b>${L.filter((x) => x.rt < 1).length}곳</b></div></div>
<h2>청약 경쟁률 높은 순</h2>${hot.length ? tbl(hot) : '<div class="box">자료가 없어요.</div>'}
${miss.length ? `<h2>미달 단지 (경쟁률 1대 1 미만)</h2>${tbl(miss)}<p class="sub">미달 단지는 나중에 무순위(줍줍)로 다시 나오기도 해요. <a href="/cheongyak/${encodeURIComponent('줍줍')}">무순위 일정 보기</a></p>` : ''}`;
  const faq = [];
  if (hot[0]) faq.push([`최근 ${sc} 청약 경쟁률 1위는?`, `최근 90일 1순위 접수 기준 ${hot[0].n}(${hot[0].r})가 ${hot[0].s}세대 모집에 ${hot[0].q.toLocaleString()}명이 접수해 ${hot[0].rt}대 1을 기록했습니다.`]);
  faq.push(['경쟁률은 어떻게 계산하나요?', '1순위 접수 건수를 일반공급 세대 수로 나눈 값입니다. 특별공급은 빠져 있습니다.']);
  return { title: `${sc} 아파트 청약 경쟁률 순위 (${yymm(today.slice(0, 4) + today.slice(5, 7))})`, desc: `최근 90일 ${sc} 아파트 청약 경쟁률 순위.` + (hot[0] ? ` 1위 ${hot[0].n} ${hot[0].rt}대 1.` : '') + ` 미달 ${L.filter((x) => x.rt < 1).length}곳.`, body, faq };
}

function remain(S, today, sido) {
  const L = (S.rem || []).filter((x) => !sido || sidoOf(x) === sido).sort((a, b) => (a.rb < b.rb ? -1 : 1));
  const open = L.filter((x) => (x.re || x.rb) >= today);
  const past = L.filter((x) => (x.re || x.rb) < today).reverse().slice(0, 15);
  const sc = sido ? SIDO[sido] : '전국';
  const tbl = (list) => `<div class="box" style="overflow-x:auto"><table><tr><th>단지</th><th>접수</th><th>발표</th><th style="text-align:right">세대</th></tr>${list.map((x) => `<tr><td><b>${esc(x.n)}</b>${link(x)}<br><span class="sub">${esc(x.r)} · ${esc(x.t || '무순위')}</span></td><td>${rng(x.rb, x.re)}</td><td>${md(x.w)}</td><td style="text-align:right">${(+x.h || 0).toLocaleString()}세대</td></tr>`).join('')}</table></div>`;
  const body = `<p class="sub">${esc(sc)} · ${md(today)} 기준 · 청약홈 무순위·잔여세대 공고 ${esc(S.updated || '')} 갱신</p>${chips('/cheongyak/' + encodeURIComponent('줍줍'), sido)}
<div class="kpi"><div><small>접수 예정·진행 중</small><b>${open.length}곳</b></div><div><small>세대 수</small><b>${open.reduce((t, x) => t + (+x.h || 0), 0).toLocaleString()}세대</b></div></div>
<h2>접수 예정·진행 중인 무순위·줍줍</h2>${open.length ? tbl(open) : '<div class="box">지금 접수 예정인 무순위 공고가 없어요.</div>'}${past.length ? `<h2>최근 끝난 무순위 공고</h2>${tbl(past)}` : ''}
<p class="sub">무순위(줍줍)는 당첨자 계약 포기나 부적격으로 남은 세대를 다시 뽑는 청약이에요. 지역·무주택 조건은 공고마다 달라 꼭 공고문을 확인하세요.</p>`;
  const faq = [['줍줍 청약이란?', '1·2순위 당첨자가 계약하지 않았거나 부적격으로 남은 세대를 무순위로 다시 모집하는 것을 흔히 줍줍이라고 부릅니다.'],
    ['이번 주 무순위 청약은?', open.length ? `${open.slice(0, 5).map((x) => `${x.n}(${rng(x.rb, x.re)})`).join(', ')}${open.length > 5 ? ` 등 ${open.length}곳` : ''}이 접수 예정이거나 진행 중입니다.` : '지금 접수 예정인 무순위 공고는 없습니다.']];
  return { title: `${sc} 무순위·줍줍 청약 일정 (${weekName(today)})`, desc: `${sc} 무순위·잔여세대(줍줍) 청약 ${open.length}곳 접수 예정·진행 중. 청약홈 공고로 매일 갱신.`, body, faq };
}

function movein(S, today, sido) {
  const ym0 = today.slice(0, 4) + today.slice(5, 7);
  const L = (S.up || []).filter((x) => x.mv >= ym0 && (!sido || sidoOf(x) === sido)).sort((a, b) => (a.mv < b.mv ? -1 : a.mv > b.mv ? 1 : b.h - a.h));
  const months = [...new Set(L.map((x) => x.mv))].slice(0, 12);
  const sc = sido ? SIDO[sido] : '전국';
  const body = `<p class="sub">${esc(sc)} · 분양 공고에 적힌 입주 예정월 기준 · 청약홈 자료 ${esc(S.updated || '')}</p>${chips('/cheongyak/' + encodeURIComponent('입주'), sido)}
<div class="kpi">${months.slice(0, 3).map((m) => { const g = L.filter((x) => x.mv === m); return `<div><small>${esc(yymm(m))} 입주 예정</small><b>${g.reduce((t, x) => t + (+x.h || 0), 0).toLocaleString()}세대</b><small>${g.length}개 단지</small></div>`; }).join('')}</div>
${months.map((m) => { const g = L.filter((x) => x.mv === m); return `<h2>${esc(yymm(m))} 입주 예정 (${g.reduce((t, x) => t + (+x.h || 0), 0).toLocaleString()}세대)</h2><div class="box"><table>${g.slice(0, 25).map((x) => `<tr><td><b>${esc(x.n)}</b><br><span class="sub">${esc(x.r)}${x.c ? ' · ' + esc(x.c) : ''}</span></td><td style="text-align:right">${(+x.h || 0).toLocaleString()}세대</td></tr>`).join('')}</table>${g.length > 25 ? `<p class="sub">외 ${g.length - 25}곳</p>` : ''}</div>`; }).join('')}
<p class="sub">청약홈에 분양 공고가 올라온 단지만 들어 있어요. 공사 일정에 따라 실제 입주는 달라질 수 있어요.</p>`;
  const nx = months[0] ? L.filter((x) => x.mv === months[0]) : [];
  const faq = [[`${sc} 다음 달 입주 예정 아파트는?`, months[0] ? `${yymm(months[0])}에는 ${nx.slice(0, 3).map((x) => x.n).join(', ')} 등 ${nx.length}개 단지 ${nx.reduce((t, x) => t + (+x.h || 0), 0).toLocaleString()}세대가 입주 예정입니다.` : '청약홈 공고 기준 입주 예정 단지가 없습니다.']];
  return { title: `${sc} 입주 예정 아파트 (${months[0] ? yymm(months[0]) : ''}부터)`, desc: `${sc} 월별 입주 예정 아파트와 세대 수. 청약홈 분양 공고 기준, 매일 갱신.`, body, faq };
}

function hub(S, today) {
  const wk = (S.sch || []).filter((x) => (x.re || x.rb) >= today).sort((a, b) => (a.rb < b.rb ? -1 : 1)).slice(0, 8);
  const hot = (S.cmp || []).filter((x) => x.rb >= addDays(today, -30) && x.s > 0).sort((a, b) => b.rt - a.rt).slice(0, 5);
  const rem = (S.rem || []).filter((x) => (x.re || x.rb) >= today).sort((a, b) => (a.rb < b.rb ? -1 : 1)).slice(0, 5);
  const body = `<p class="sub">${md(today)} 기준 · 한국부동산원 청약홈 공공데이터를 매일 정리해요.</p>${tabs('')}
<h2><a href="/cheongyak/${encodeURIComponent('일정')}" style="color:inherit">📅 다가오는 청약 접수 ›</a></h2>${wk.length ? schTable(wk) : '<div class="box">접수 예정 단지가 없어요.</div>'}
<h2><a href="/cheongyak/${encodeURIComponent('경쟁률')}" style="color:inherit">🎟️ 최근 30일 경쟁률 TOP 5 ›</a></h2><div class="box"><ol style="margin:0;padding-left:20px">${hot.map((x) => `<li><b>${esc(x.n)}</b> <span class="sub">${esc(x.r)} · ${md(x.rb)}</span> — ${x.rt}대 1</li>`).join('') || '<li>자료 없음</li>'}</ol></div>
<h2><a href="/cheongyak/${encodeURIComponent('줍줍')}" style="color:inherit">🎯 무순위·줍줍 ›</a></h2><div class="box"><ol style="margin:0;padding-left:20px">${rem.map((x) => `<li><b>${esc(x.n)}</b> <span class="sub">${esc(x.r)} · ${rng(x.rb, x.re)} · ${x.h}세대</span></li>`).join('') || '<li>접수 예정 공고 없음</li>'}</ol></div>
<h2><a href="/cheongyak/${encodeURIComponent('입주')}" style="color:inherit">🏗️ 입주 예정 아파트 ›</a></h2>`;
  return { title: `청약 일정·경쟁률·줍줍 한눈에 (${weekName(today)})`, desc: `이번 주 아파트 청약 일정 ${wk.length}곳, 최근 경쟁률 순위, 무순위 줍줍 일정, 입주 예정 아파트. 청약홈 공공데이터로 매일 갱신.`, body, faq: [] };
}

export async function onRequest({ request, env, params }) {
  const url = new URL(request.url), origin = url.origin;
  const slug = decodeURIComponent((params.slug || [])[0] || '');
  const S = (await loadJSON(env, request, '/hist/supply.json')) || {};
  const today = todayKST();
  const sido = SIDO[url.searchParams.get('sido') || ''] ? url.searchParams.get('sido') : '';
  if (slug && !PAGES[slug]) return new Response(page({ title: '페이지를 찾을 수 없어요 | 손품협회', desc: '', canonical: origin + '/cheongyak/', body: '<h1>페이지를 찾을 수 없어요</h1><p><a href="/cheongyak/">청약 정보 보기</a></p>' }), { status: 404, headers: H });
  const out = !slug ? hub(S, today) : slug === '일정' ? schedule(S, today, sido) : slug === '경쟁률' ? compete(S, today, sido) : slug === '줍줍' ? remain(S, today, sido) : movein(S, today, sido);
  const path = '/cheongyak/' + (slug ? encodeURIComponent(slug) : '');
  const canonical = origin + path + (sido ? '?sido=' + encodeURIComponent(sido) : '');
  const body = `<div class="sub"><a href="/cheongyak/">청약 정보</a>${slug ? ' › ' + esc(PAGES[slug].t) : ''}</div><h1>${slug ? PAGES[slug].i + ' ' : '🏠 '}${esc(out.title)}</h1>${slug ? tabs(slug) : ''}${out.body}${out.faq.length ? faqHtml(out.faq) : ''}
<p class="sub" style="margin-top:20px">청약 신청은 한국부동산원 청약홈에서 해요. 손품협회는 공공데이터를 보기 쉽게 정리할 뿐이며, 자격과 일정은 반드시 공고문으로 확인하세요.</p>`;
  return new Response(page({ title: out.title + ' | 손품협회', desc: out.desc, canonical, body,
    ld: [crumbLd(origin, [['청약 정보', '/cheongyak/'], ...(slug ? [[PAGES[slug].t, path]] : [])]), ...(out.faq.length ? [faqLd(out.faq)] : [])] }), { headers: H });
}
