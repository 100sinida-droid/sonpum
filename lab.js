/* 손품협회 분석실 — 장기 실거래 데이터(hist/)로 그리는 아파트·지역·전세 분석 화면
   index.html 의 전역(CX, S, save, esc, fmt, fmtS, $, openCx, track, toast)을 그대로 씁니다. */
(function(){
const LAB={tab:'peak',regs:['수도권','서울','경기','인천'],reg:'서울',sido:'전체',period:60,sort:'drop',mapOn:true};
let RJ=null, CS=null; const CXF={};
const SIDO_ORDER=['서울','경기','인천','부산','대구','광주','대전','울산','세종','강원','충북','충남','전북','전남','경북','경남','제주'], CAP=['서울','경기','인천'];
const topMatch=(sd,t)=>t==='전체'||t==='전국'||sd===t||(t==='수도권'&&CAP.includes(sd))||(t==='지방'&&!CAP.includes(sd));
const inS=x=>topMatch(String(x).split(' ')[0],LAB.sido);
const TOPS=has=>['전국','수도권','지방',...SIDO_ORDER].filter(has);
const BUNDLES=[
  ['아파트분석',[['peak','최고가 대비'],['leader','대장 아파트'],['pop','인구·대장시세'],['tier','급지표'],['cmp','관심단지 비교']]],
  ['지역분석·비교',[['index','가격지수'],['volume','거래량 증감'],['rcmp','지역 비교'],['agesize','년식·평형 흐름']]],
  ['전세',[['jr','전세가율'],['jtrend','매매·전세 추이'],['gap','갭 작은 단지']]],
  ['흐름·기술적분석',[['flow','흐름분석'],['weekly','주간 증감·랭킹'],['lead','선도지수'],['tech','기술적분석'],['cxtech','단지 기술분석'],['dmap','데이터맵']]],
  ['연구소',[['corr','상승률·상관관계'],['honey','벌집순환모형'],['season','거래 성수기']]],
  ['시장·경제지표',[['supply','입주·분양'],['unsold','미분양·인구이동'],['buyer','외지인 거래'],['income','소득'],['macro','시장 지표']]],
];
const COLORS=['#e8364a','#6a5ae0','#14a46c','#d98a00','#2f8fd6','#ff7a45'];
const pct=v=>(v>=0?'+':'')+v.toFixed(1)+'%';
const py=v=>Math.round(v*3.3058);              // ㎡당 만원 → 평당 만원
const slug=k=>k.replace(/ /g,'-');
const guOf=c=>c.loc.split(' ').filter(w=>/[시군구]$/.test(w)&&!/\d가$/.test(w)).join(' ');
const regOf=c=>c.sido+' '+guOf(c);
const ymL=m=>(m.length===4?'20'+m.slice(0,2)+'.'+m.slice(2):m.slice(0,4)+'.'+m.slice(4));

async function gzJSON(u){ // 압축본(.gz)이 있으면 그걸 받아 브라우저에서 풉니다 (처음 접속 때 받는 양이 5~8배 줄어요)
  if(!('DecompressionStream' in window)) return null;
  try{ const r=await fetch(u+'.gz',{cache:'no-cache'}); const ct=r.headers.get('content-type')||''; if(!r.ok||ct.includes('text/html')) return null;
    const b=new Uint8Array(await r.arrayBuffer()); const t=(b[0]===0x1f&&b[1]===0x8b)?await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).text():new TextDecoder().decode(b);
    return JSON.parse(t); }catch(e){ return null; } }
const JCACHE={};
function getJSON(u){ return JCACHE[u]||(JCACHE[u]=(async()=>{ const g=await gzJSON(u); if(g) return g;
  const r=await fetch(u,{cache:'no-cache'}); const ct=r.headers.get('content-type')||''; if(!r.ok||ct.includes('text/html')) throw new Error(r.ok||r.status===404?'분석 데이터를 만드는 중이에요. 국토부 자료를 2015년부터 차례로 받고 있어서, 다 받으면 자동으로 채워져요.':'불러오기 실패 '+r.status); try{ return await r.json(); }catch(e){ throw new Error('분석 데이터를 만드는 중이에요. 잠시 뒤 다시 열어 주세요.'); } })().catch(e=>{ delete JCACHE[u]; throw e; })); }
async function loadBase(){ if(RJ&&CS) return; const [a,b]=await Promise.all([getJSON('/hist/regions.json'),getJSON('/hist/cxsum.json')]); RJ=a; CS=b; }
// 홈에 들어온 뒤 한가할 때 분석실 자료를 미리 받아 두면, 분석실을 처음 눌러도 바로 열려요.
setTimeout(()=>{ const go=()=>loadBase().catch(()=>{}); (window.requestIdleCallback||setTimeout)(go,{timeout:4000}); },3000);
async function loadCx(reg){ if(!CXF[reg]) CXF[reg]=await getJSON('/hist/cx/'+encodeURIComponent(slug(reg))+'.json').catch(()=>({})); return CXF[reg]; }
function regionKeys(){ return Object.keys(RJ.R).filter(k=>k.includes(' ')&&!k.includes('테스트')).sort(); }
function sum(c){ const s=CS&&CS.c[c.id]; if(!s) return null; const [peak,peakYm,last,lastYm,jr,ppa]=s; return {peak,peakYm,last,lastYm,jr:jr>0?jr/1000:null,ppa,drop:peak&&last?(last/peak-1)*100:null}; }
function recentAvg(arr,n){ const v=arr.slice(-n).filter(x=>x>0); return v.length?v.reduce((a,b)=>a+b,0)/v.length:0; }
function idxChg(k,months){ const i=(RJ.R[k]||{}).i||[]; if(i.length<months+1) return null; const a=i[i.length-1-months], b=i[i.length-1]; return a?(b/a-1)*100:null; }

/* ── 공통 그래프 ── */
function lines(series,opt={}){
  const W=760,H=opt.h||260,P=52,B=28; const all=series.flatMap(s=>s.pts.map(p=>p[1])).filter(v=>v!=null&&isFinite(v));
  if(!all.length) return '<div class="empty">그릴 자료가 없어요.</div>';
  let mn=Math.min(...all),mx=Math.max(...all); if(opt.zero) mn=Math.min(0,mn); const pd=(mx-mn)*.08||1; mn-=pd; mx+=pd; if(opt.zero&&mn<0) mn=0;
  const labels=opt.labels||[...new Set(series.flatMap(s=>s.pts.map(p=>p[0])))].sort(); const xi=Object.fromEntries(labels.map((l,i)=>[l,i]));
  const X=i=>P+(W-P-14)*(labels.length<2?.5:i/(labels.length-1)), Y=v=>H-B-(H-B-14)*(v-mn)/(mx-mn); const f=opt.fmt||(v=>Math.round(v).toLocaleString());
  let g=`<svg class="lab-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">`;
  for(let k=0;k<=4;k++){ const v=mn+(mx-mn)*k/4; g+=`<line x1="${P}" x2="${W-14}" y1="${Y(v)}" y2="${Y(v)}" stroke="#e6e8ee"/><text x="${P-6}" y="${Y(v)+4}" fill="#6b7280" font-size="10.5" text-anchor="end">${f(v)}</text>`; }
  const step=Math.max(1,Math.ceil(labels.length/8)); labels.forEach((l,i)=>{ if(i%step===0||(i===labels.length-1&&i%step>=step/2)) g+=`<text x="${X(i)}" y="${H-8}" fill="#6b7280" font-size="10.5" text-anchor="middle">${esc(opt.xl?opt.xl(l):l)}</text>`; });
  if(opt.ref!=null) g+=`<line x1="${P}" x2="${W-14}" y1="${Y(opt.ref)}" y2="${Y(opt.ref)}" stroke="#9a9aab" stroke-dasharray="4 4"/>`;
  series.forEach((s,si)=>{ const c=s.color||COLORS[si%COLORS.length]; let d='',pen=false;
    s.pts.forEach(([l,v])=>{ if(v==null||!isFinite(v)){ pen=false; return; } d+=(pen?'L':'M')+X(xi[l])+','+Y(v); pen=true; });
    g+=`<path d="${d}" fill="none" stroke="${c}" stroke-width="${s.w||2.2}" stroke-linejoin="round" ${s.dash?'stroke-dasharray="5 4"':''}/>`;
    if(s.pts.length<=40) s.pts.forEach(([l,v])=>{ if(v!=null&&isFinite(v)) g+=`<circle cx="${X(xi[l])}" cy="${Y(v)}" r="2.6" fill="${c}"><title>${esc(s.name)} ${esc(opt.xl?opt.xl(l):l)} ${f(v)}</title></circle>`; }); });
  g+='</svg>';
  const lg=series.length>1||opt.legend?`<div class="lab-lg">${series.map((s,si)=>`<span><i style="background:${s.color||COLORS[si%COLORS.length]}"></i>${esc(s.name)}</span>`).join('')}</div>`:'';
  return lg+g;
}
function bars(items,opt={}){ const mx=Math.max(1,...items.map(x=>Math.abs(x.v)));
  return `<div class="lab-bars">${items.map(x=>`<div class="lb ${x.hi?'hi':''}"><span class="t">${esc(x.k)}</span><div class="b"><i style="width:${Math.abs(x.v)/mx*100}%;background:${x.v<0?'#4dc3ff':x.c||'var(--accent)'}"></i></div><b>${opt.fmt?opt.fmt(x.v):Math.round(x.v).toLocaleString()}</b></div>`).join('')}</div>`; }
function regionSelect(id,val,withSido=true){ const ks=regionKeys(); return `<select class="search lab-sel" id="${id}">${withSido?TOPS(k=>RJ&&RJ.R&&RJ.R[k]).map(k=>`<option ${k===val?'selected':''}>${k}</option>`).join(''):''}${ks.map(k=>`<option ${k===val?'selected':''}>${esc(k)}</option>`).join('')}</select>`; }
function sidoChips(){ const has=new Set(CX.map(c=>c.sido)); return `<div class="chips">${['전체','수도권','지방',...SIDO_ORDER.filter(x=>has.has(x))].map(s=>`<button class="chip ${s===LAB.sido?'on':''}" data-sido="${s}">${s}</button>`).join('')}</div>`; }
function bindSido(){ document.querySelectorAll('[data-sido]').forEach(b=>b.onclick=()=>{ LAB.sido=b.dataset.sido; renderLab(); }); }
function card(title,body,note){ return `<div class="card mt"><div class="sec-title"><span class="bar"></span>${title}</div>${body}${note?`<p class="lab-note">${note}</p>`:''}</div>`; }
function cxRow(c,cells){ return `<tr data-cx="${c.id}" style="cursor:pointer"><td><b>${esc(c.name)}</b><br><small style="color:var(--sub)">${c.sido} ${esc(guOf(c))} · ${c.built}년 · ${c.band}㎡</small></td>${cells}</tr>`; }

/* ── 지도 (카카오) ── */
let LMAP=null, LMK=[];
function withKakao(cb){ if(window.kakao&&kakao.maps&&kakao.maps.Map) return kakao.maps.load?kakao.maps.load(cb):cb();
  const key=(window.KAKAO_KEY||'').trim(); if(!key) return;
  const sc=document.createElement('script'); sc.src='https://dapi.kakao.com/v2/maps/sdk.js?appkey='+encodeURIComponent(key)+'&autoload=false&libraries=clusterer'; sc.onload=()=>kakao.maps.load(cb); document.head.appendChild(sc); }
function paintDots(){ // 점이 많으면 지금 보이는 화면 안의 점만 그려서 화면이 멈추지 않게 합니다
  const pts=LMAP.__dots||[]; LMK.forEach(m=>m.setMap(null)); LMK=[];
  let list=pts; if(pts.length>600){ const b=LMAP.getBounds(); list=pts.filter(p=>b.contain(new kakao.maps.LatLng(p.lat,p.lng))); if(list.length>1200){ const step=list.length/1200; list=list.filter((_,i)=>Math.floor(i%step)===0); } }
  list.forEach(p=>{ const d=document.createElement('div'); d.className='lab-dot'+(p.label?' lbl':''); d.style.cssText=`background:${p.color};width:${p.r*2}px;height:${p.r*2}px`; if(p.label) d.innerHTML=`<span>${esc(p.label)}</span>`; d.title=p.title||'';
    if(p.cx!=null) d.onclick=()=>openCx(p.cx); else if(p.onclick) d.onclick=p.onclick;
    const o=new kakao.maps.CustomOverlay({position:new kakao.maps.LatLng(p.lat,p.lng),content:d,xAnchor:.5,yAnchor:.5,zIndex:p.z||1}); o.setMap(LMAP); LMK.push(o); }); }
function drawDots(points,legend){ // points: [{lat,lng,color,r,title,html,cx}]
  const el=$('labMap'); if(!el) return; $('labLegend').innerHTML=legend||'';
  withKakao(()=>{ if(!$('labMap')) return;
    if(!LMAP||LMAP.__el!==$('labMap')){ LMAP=new kakao.maps.Map($('labMap'),{center:new kakao.maps.LatLng(37.45,126.95),level:10}); LMAP.__el=$('labMap'); LMAP.addControl(new kakao.maps.ZoomControl(),kakao.maps.ControlPosition.RIGHT);
      kakao.maps.event.addListener(LMAP,'idle',()=>{ if(LMAP.__dots&&LMAP.__dots.length>600) paintDots(); }); }
    LPOLY.forEach(p=>p.setMap(null)); LPOLY=[]; LMAP.__dots=points;
    const fk=LAB.tab+'|'+LAB.sido; if(points.length&&LMAP.__fitd!==fk){ LMAP.__fitd=fk; const bd=new kakao.maps.LatLngBounds(); const st=Math.max(1,Math.floor(points.length/400)); points.forEach((p,i)=>{ if(i%st===0) bd.extend(new kakao.maps.LatLng(p.lat,p.lng)); }); LMAP.setBounds(bd); }
    paintDots();
    setTimeout(()=>LMAP.relayout(),50); });
}
let GEO=null, LPOLY=[];
async function loadGeo(){ if(GEO===null){ try{ GEO=await getJSON('/geo/sgg.json'); }catch(e){ GEO=false; } } return GEO; }
// 경계지도의 '서울|강남구' 같은 키를 분석 지역 이름으로 바꿔 값 찾기 (2013년 경계라 새로 나뉜 구는 묶어서 평균)
function geoVal(gk,val){ const [sd,nm]=gk.split('|'); const fix={'인천|남구':'미추홀구'}; const n=fix[gk]||nm;
  const exact=Object.keys(val).find(k=>k.startsWith(sd+' ')&&k.slice(sd.length+1).replace(/\s/g,'')===n);
  if(exact) return {k:exact,v:val[exact]};
  const base=n.replace(/(시|군|구)$/,''); const kids=Object.keys(val).filter(k=>k.startsWith(sd+' ')&&(k.slice(sd.length+1).startsWith(n)||(sd==='인천'&&n==='서구'&&/서구|서해구/.test(k))));
  if(!kids.length) return null; return {k:kids[0].split(' ').slice(0,2).join(' '),v:kids.reduce((a,k)=>a+val[k],0)/kids.length}; }
async function drawPolys(val,colr,fmt,legend,onclick){
  const g=await loadGeo(); if(!g){ return false; }
  const el=$('labMap'); if(!el) return true; $('labLegend').innerHTML=legend||'';
  withKakao(()=>{ if(!$('labMap')) return;
    if(!LMAP||LMAP.__el!==$('labMap')){ LMAP=new kakao.maps.Map($('labMap'),{center:new kakao.maps.LatLng(37.45,126.95),level:10}); LMAP.__el=$('labMap'); LMAP.addControl(new kakao.maps.ZoomControl(),kakao.maps.ControlPosition.RIGHT); }
    LMAP.__dots=null; LMK.forEach(m=>m.setMap(null)); LMK=[]; LPOLY.forEach(p=>p.setMap(null)); LPOLY=[]; const BD=new kakao.maps.LatLngBounds(); let nb=0;
    Object.entries(g).forEach(([gk,rings])=>{ const r=geoVal(gk,val); const c=r?colr(r.v):'#e9ecf1'; if(r) rings.forEach(ring=>ring.forEach(([x,y],i)=>{ if(i%4===0){ BD.extend(new kakao.maps.LatLng(y,x)); nb++; } }));
      rings.forEach(ring=>{ const pg=new kakao.maps.Polygon({path:ring.map(([x,y])=>new kakao.maps.LatLng(y,x)),strokeWeight:1,strokeColor:'#ffffff',strokeOpacity:1,fillColor:c,fillOpacity:r?.78:.5}); pg.setMap(LMAP); LPOLY.push(pg);
        if(r){ kakao.maps.event.addListener(pg,'click',()=>onclick&&onclick(r.k)); } });
      if(r){ const big=rings.reduce((a,b)=>b.length>a.length?b:a); const cx=big.reduce((a,p)=>a+p[0],0)/big.length, cy=big.reduce((a,p)=>a+p[1],0)/big.length;
        const d=document.createElement('div'); d.style.cssText='font-size:10.5px;font-weight:800;color:#1b1d22;text-shadow:0 0 3px #fff,0 0 3px #fff;white-space:nowrap;pointer-events:none;text-align:center;line-height:1.15'; d.innerHTML=esc(gk.split('|')[1].replace(/^(.+?시)(.+구)$/,'$2'))+'<br>'+esc(fmt(r.v));
        const o=new kakao.maps.CustomOverlay({position:new kakao.maps.LatLng(cy,cx),content:d,xAnchor:.5,yAnchor:.5}); o.setMap(LMAP); LMK.push(o); } });
    setTimeout(()=>{ LMAP.relayout(); const key=JSON.stringify(Object.keys(val).sort()); if(nb&&LMAP.__fit!==key){ LMAP.__fit=key; LMAP.setBounds(BD); } },50); });
  return true;
}
function mapBox(h=420){ return (window.KAKAO_KEY?`<div id="labMap" class="lab-map" style="height:${h}px"></div>`:'')+`<div id="labLegend" class="lab-lg" style="margin-top:8px"></div>`; }
function regionCenters(){ const g={}; CX.forEach(c=>{ if(!c.geo) return; const k=regOf(c); (g[k]=g[k]||[]).push(c.geo); });
  return Object.fromEntries(Object.entries(g).map(([k,a])=>[k,[a.reduce((s,x)=>s+x[0],0)/a.length,a.reduce((s,x)=>s+x[1],0)/a.length]])); }

/* ── 화면 틀 ── */
window.renderLab=async function(){
  const box=$('lab'); if(!box) return;
  const tabs=BUNDLES.map(([b,ts])=>`<div class="lab-bundle"><span>${b}</span><div class="chips">${ts.map(([k,t])=>`<button class="chip ${k===LAB.tab?'on':''}" data-lt="${k}">${t}</button>`).join('')}</div></div>`).join('');
  box.innerHTML=`<div class="card"><div class="lab-head"><div><div class="sec-title" style="margin:0"><span class="bar"></span>손품 분석실</div><small style="color:var(--sub)">국토교통부 실거래가 2015년~ <span id="labScope">전국</span> 아파트 매매·전세 <span id="labUp"></span></small></div></div>${tabs}</div><div id="labBody"><div class="empty" style="padding:40px">분석 자료를 불러오는 중…</div></div>`;
  box.querySelectorAll('[data-lt]').forEach(b=>b.onclick=()=>{ LAB.tab=b.dataset.lt; track('lab',LAB.tab); renderLab(); });
  if(location.protocol==='file:'){ $('labBody').innerHTML='<div class="card mt"><div class="empty">분석실은 사이트를 올린 뒤(https 주소)에서 열려요.</div></div>'; return; }
  const free=['supply','unsold','income','macro','weekly','buyer'].includes(LAB.tab); try{ await loadBase(); const sc=$('labScope'); if(sc) sc.textContent=RJ&&RJ.R&&RJ.R['전국']?'전국':'수도권(지방 분석 자료는 모으는 중)'; }catch(e){ if(free){ try{ await VIEWS[LAB.tab](); }catch(e2){ console.error(e2); } return; } $('labBody').innerHTML=`<div class="card mt"><div class="empty">${esc(e.message)}<br><small>그동안 시장·경제지표의 입주·분양, 미분양·인구이동, 시장 지표는 바로 볼 수 있어요.</small></div></div>`; return; }
  $('labUp').textContent='· 자료 기준 '+RJ.updated;
  try{ await (VIEWS[LAB.tab]||VIEWS.peak)(); }catch(e){ console.error(e); $('labBody').innerHTML=`<div class="card mt"><div class="empty">화면을 그리다 문제가 생겼어요: ${esc(e.message)}</div></div>`; }
};

const VIEWS={
/* ─────────── 아파트분석 ─────────── */
async peak(){
  const list=CX.filter(c=>inS(c.sido)).map(c=>({c,s:sum(c)})).filter(x=>x.s&&x.s.drop!=null&&x.s.peak);
  const col=d=>d>=-1?'#3ddc97':d>=-10?'#ffc94d':d>=-20?'#ff8a65':d>=-30?'#ff4d5e':'#b3243a';
  const srt=LAB.sort==='drop'?(a,b)=>a.s.drop-b.s.drop:(a,b)=>b.s.drop-a.s.drop;
  const top=[...list].sort(srt).slice(0,60);
  const dist=[['신고가 수준 (-1% 이내)',x=>x>=-1],['-1~-10%',x=>x<-1&&x>=-10],['-10~-20%',x=>x<-10&&x>=-20],['-20~-30%',x=>x<-20&&x>=-30],['-30% 이상',x=>x<-30]].map(([k,f],i)=>({k,v:list.filter(x=>f(x.s.drop)).length,c:['#3ddc97','#ffc94d','#ff8a65','#ff4d5e','#b3243a'][i]}));
  $('labBody').innerHTML=card('실거래 최고가 대비 지금 가격',`<div class="lab-row">${sidoChips()}<div class="chips"><button class="chip ${LAB.sort==='drop'?'on':''}" data-so="drop">많이 빠진 순</button><button class="chip ${LAB.sort==='rec'?'on':''}" data-so="rec">회복한 순</button></div></div>
    <div class="lab-2"><div>${mapBox()}</div><div><span class="label">단지 분포 (${list.length.toLocaleString()}곳)</span>${bars(dist,{fmt:v=>v.toLocaleString()+'곳'})}</div></div>`,
    '대표 면적의 월별 중위 거래가가 가장 높았던 달(2015년 이후)과 최근 6개월 중위 거래가를 비교했어요. 점을 누르면 단지로 이동해요.')+
    card(LAB.sort==='drop'?'고점 대비 많이 빠진 단지':'고점을 회복한 단지',`<div class="lab-tbl"><table class="tr"><tr><th>단지</th><th>최고 (시기)</th><th>최근 6개월</th><th>고점 대비</th></tr>${top.map(({c,s})=>cxRow(c,`<td>${fmtS(s.peak)}<br><small style="color:var(--sub)">${ymL(s.peakYm)}</small></td><td>${fmtS(s.last)}</td><td style="color:${col(s.drop)};font-weight:800">${pct(s.drop)}</td>`)).join('')}</table></div>`);
  bindSido(); document.querySelectorAll('[data-so]').forEach(b=>b.onclick=()=>{ LAB.sort=b.dataset.so; renderLab(); });
  drawDots(list.filter(x=>x.c.geo).map(({c,s})=>({lat:c.geo[0],lng:c.geo[1],color:col(s.drop),r:s.drop<-20?5:4,title:`${c.name} ${pct(s.drop)}`,cx:c.id})),dist.map(d=>`<span><i style="background:${d.c}"></i>${d.k}</span>`).join(''));
},
async leader(){
  const byReg={}; CX.forEach(c=>{ const s=sum(c); if(!s||!s.ppa||c.cnt<8) return; const k=regOf(c); if(!byReg[k]||s.ppa>byReg[k].s.ppa) byReg[k]={c,s}; });
  let rows=Object.entries(byReg).filter(([k])=>inS(k)).sort((a,b)=>b[1].s.ppa-a[1].s.ppa);
  LAB.lsel=(LAB.lsel||rows.slice(0,4).map(r=>r[1].c.id)).filter(id=>CS.c[id]);
  $('labBody').innerHTML=card('지역별 대장 아파트',`${sidoChips()}<div class="lab-tbl mt"><table class="tr"><tr><th></th><th>지역</th><th>대장 단지</th><th>평당 (최근 1년)</th><th>최근 6개월</th><th>고점 대비</th></tr>${rows.map(([k,{c,s}])=>`<tr><td><input type="checkbox" data-ls="${c.id}" ${LAB.lsel.includes(c.id)?'checked':''}></td><td>${esc(k)}</td><td data-cx="${c.id}" style="cursor:pointer"><b>${esc(c.name)}</b><br><small style="color:var(--sub)">${c.band}㎡ · ${c.built}년</small></td><td><b>${py(s.ppa).toLocaleString()}만</b></td><td>${fmtS(s.last)}</td><td>${s.drop!=null?pct(s.drop):'-'}</td></tr>`).join('')}</table></div>`,
    '지역마다 최근 1년 ㎡당 거래가가 가장 높은 단지(1년 거래 8건 이상)를 대장으로 뽑았어요. 체크한 단지(최대 5곳)를 아래 그래프에서 비교해요.')+
    card('대장 아파트 시세 흐름 (대표 면적 월별 중위가)','<div id="leaderChart"><div class="empty">불러오는 중…</div></div>');
  bindSido();
  document.querySelectorAll('[data-ls]').forEach(b=>b.onchange=()=>{ const id=+b.dataset.ls; LAB.lsel=b.checked?[...LAB.lsel,id].slice(-5):LAB.lsel.filter(x=>x!==id); drawCxLines('leaderChart',LAB.lsel); });
  drawCxLines('leaderChart',LAB.lsel);
},
async tier(){
  const ks=regionKeys().filter(k=>inS(k));
  const rows=ks.map(k=>{ const r=RJ.R[k]; return {k,p:recentAvg(r.p,12),n:r.n.slice(-12).reduce((a,b)=>a+b,0),c1:idxChg(k,12),c3:idxChg(k,36)}; }).filter(x=>x.p).sort((a,b)=>b.p-a.p);
  const tiers=['1급지','2급지','3급지','4급지','5급지']; const tierOf=i=>tiers[Math.min(4,Math.floor(i/rows.length*5))];
  $('labBody').innerHTML=card('아파트 급지표',`${sidoChips()}<div class="lab-tbl mt"><table class="tr"><tr><th>급지</th><th>지역</th><th>평당 중위가 (최근 1년)</th><th>1년 변동</th><th>3년 변동</th><th>1년 거래</th></tr>${rows.map((x,i)=>`<tr data-rg="${esc(x.k)}" style="cursor:pointer"><td><span class="tag2 ${i/rows.length<.2?'red':''}">${tierOf(i)}</span></td><td><b>${esc(x.k)}</b></td><td><b>${py(x.p).toLocaleString()}만</b></td><td>${x.c1!=null?pct(x.c1):'-'}</td><td>${x.c3!=null?pct(x.c3):'-'}</td><td>${x.n.toLocaleString()}건</td></tr>`).join('')}</table></div>`,
    '최근 12개월 ㎡당 중위 거래가로 줄 세운 뒤 다섯 등분했어요. 변동률은 같은 단지끼리 비교한 손품 가격지수 기준이에요. 지역을 누르면 지역 비교로 이동해요.');
  bindSido(); document.querySelectorAll('[data-rg]').forEach(t=>t.onclick=()=>{ LAB.regs=[t.dataset.rg,...LAB.regs.filter(x=>x!==t.dataset.rg)].slice(0,4); LAB.tab='rcmp'; renderLab(); });
},
async cmp(){
  S.cmp=(S.cmp||[]).filter(id=>CX[id]); save();
  $('labBody').innerHTML=card('관심단지 비교',`<div class="lab-row"><input class="search" id="cmpQ" placeholder="단지 이름으로 찾아서 추가 (최대 5곳)"></div><div id="cmpHits" class="chips mt"></div>
    <div class="chips mt">${S.cmp.map((id,i)=>`<button class="chip on" data-rm="${id}" style="background:${COLORS[i]};border-color:${COLORS[i]}">${esc(CX[id].name)} ✕</button>`).join('')||'<span style="color:var(--sub);font-size:13px">비교할 단지를 추가해 주세요. 단지 화면의 「비교에 담기」로도 담을 수 있어요.</span>'}</div>`)+
    (S.cmp.length?card('시세 흐름 (대표 면적 월별 중위가)','<div id="cmpChart"><div class="empty">불러오는 중…</div></div>')+card('한눈에 비교',`<div class="lab-tbl"><table class="tr"><tr><th>단지</th><th>최고가</th><th>최근 6개월</th><th>고점 대비</th><th>전세가율</th><th>평당 (1년)</th><th>1년 거래</th></tr>${S.cmp.map(id=>{ const c=CX[id],s=sum(c)||{}; return cxRow(c,`<td>${s.peak?fmtS(s.peak)+'<br><small style="color:var(--sub)">'+ymL(s.peakYm)+'</small>':'-'}</td><td>${s.last?fmtS(s.last):'-'}</td><td>${s.drop!=null?pct(s.drop):'-'}</td><td>${s.jr?Math.round(s.jr*100)+'%':'-'}</td><td>${s.ppa?py(s.ppa).toLocaleString()+'만':'-'}</td><td>${c.cnt}건</td>`); }).join('')}</table></div>`):'');
  const q=$('cmpQ'); q.oninput=()=>{ const v=q.value.replace(/\s/g,''); $('cmpHits').innerHTML=v.length<2?'':CX.filter(c=>(c.name+c.loc).replace(/\s/g,'').includes(v)).slice(0,10).map(c=>`<button class="chip" data-add="${c.id}">+ ${esc(c.name)} <small>${esc(guOf(c))}</small></button>`).join('');
    document.querySelectorAll('[data-add]').forEach(b=>b.onclick=()=>{ const id=+b.dataset.add; if(!S.cmp.includes(id)) S.cmp=[...S.cmp,id].slice(-5); save(); renderLab(); }); };
  document.querySelectorAll('[data-rm]').forEach(b=>b.onclick=()=>{ S.cmp=S.cmp.filter(x=>x!==+b.dataset.rm); save(); renderLab(); });
  if(S.cmp.length) drawCxLines('cmpChart',S.cmp,true);
},
/* ─────────── 지역분석·비교 ─────────── */
async index(){
  const ik=LAB.ik==='ji'?'ji':'i', hasJ=RJ.R['서울']&&RJ.R['서울'].ji&&RJ.R['서울'].ji.length;
  const M=RJ.months, per=ik==='ji'?Math.min(LAB.period,48):LAB.period, from=Math.max(0,M.length-per);
  const keys=LAB.regs.filter(k=>RJ.R[k]);
  const ser=keys.map((k,i)=>({name:k,pts:M.slice(from).map((m,j)=>{ const a=RJ.R[k][ik]||[]; return [m,a[from+j]?a[from+j]/10:null]; })}));
  // 기간 시작=100 으로 다시 맞추기
  ser.forEach(s=>{ const b=s.pts.find(p=>p[1])?.[1]; if(b) s.pts=s.pts.map(([m,v])=>[m,v?v/b*100:null]); });
  const chgK=(k,n)=>{ const a=(RJ.R[k]||{})[ik]||[]; const L=a.length-1; return L>n&&a[L-n]?(a[L]/a[L-n]-1)*100:null; };
  const ranks=regionKeys().map(k=>({k,v:chgK(k,12)})).filter(x=>x.v!=null).sort((a,b)=>b.v-a.v);
  const tog=hasJ?`<div class="chips"><button class="chip ${ik==='i'?'on':''}" data-ik="i">매매지수</button><button class="chip ${ik==='ji'?'on':''}" data-ik="ji">전세지수</button></div>`:'';
  $('labBody').innerHTML=card(ik==='ji'?'손품 아파트 전세지수':'손품 아파트 가격지수',`<div class="lab-row">${tog}${periodChips()}<div class="chips">${keys.map((k,i)=>`<button class="chip on" data-rr="${esc(k)}" style="background:${COLORS[i]};border-color:${COLORS[i]}">${esc(k)} ✕</button>`).join('')}</div>${regionSelect('addReg','',true)}</div>
    ${lines(ser,{xl:ymL,fmt:v=>v.toFixed(0),ref:100})}`,'같은 단지의 전월 대비 거래가 비율을 모아 이어 붙인 지수예요(기간 첫 달=100). 3개월 이동평균으로 다듬었어요.')+
    card(ik==='ji'?'최근 1년 전세지수 변동 순위':'최근 1년 가격지수 변동 순위',bars(ranks.map(x=>({k:x.k,v:x.v,c:x.v>=0?'#e8364a':'#2f6fd6'})),{fmt:pct}));
  bindRegs(); bindPeriod(); document.querySelectorAll('[data-ik]').forEach(b=>b.onclick=()=>{ LAB.ik=b.dataset.ik; renderLab(); });
},
async volume(){
  const M=RJ.months; const L=M.length; const end=L-1; // 마지막 달은 신고 기간 때문에 빼고 직전 3개월을 봅니다
  const win=k=>{ const n=RJ.R[k].n; const a=n.slice(end-3,end).reduce((x,y)=>x+y,0), b=n.slice(end-15,end-12).reduce((x,y)=>x+y,0); return {a,b,ch:b?(a/b-1)*100:null}; };
  const rows=regionKeys().map(k=>({k,...win(k)})).filter(x=>x.ch!=null&&x.b>=20).sort((a,b)=>b.ch-a.ch);
  const k0=LAB.reg in RJ.R?LAB.reg:'서울'; const n=RJ.R[k0].n;
  $('labBody').innerHTML=card(`거래량 증감 지도 (${ymL(M[end-3])}~${ymL(M[end-1])} vs 1년 전 같은 기간)`,`<div class="lab-2"><div>${mapBox(440)}</div><div class="lab-tbl" style="max-height:460px">${bars(rows.map(x=>({k:x.k,v:x.ch})),{fmt:pct})}</div></div>`,
    '실거래 신고는 계약 후 30일 안에 하므로 이번 달은 빼고 직전 3개월을 비교했어요. 원 크기는 거래량, 색은 증감이에요.')+
    card('월별 거래량',`<div class="lab-row">${regionSelect('volReg',k0)}</div>${lines([{name:k0,pts:M.slice(-60).map((m,i)=>[m,n[n.length-60+i]])}],{xl:ymL,zero:true})}`);
  $('volReg').onchange=e=>{ LAB.reg=e.target.value; renderLab(); };
  const C=regionCenters(); const mx=Math.max(...rows.map(r=>r.a));
  drawDots(rows.filter(r=>C[r.k]).map(r=>({lat:C[r.k][0],lng:C[r.k][1],r:8+18*Math.sqrt(r.a/mx),color:r.ch>=30?'#ff4d5e':r.ch>=0?'#ff8a65':r.ch>=-30?'#4dc3ff':'#2f6fd6',label:pct(r.ch).replace('.0',''),title:`${r.k} ${r.a}건 (1년 전 ${r.b}건)`,onclick:()=>{ LAB.reg=r.k; renderLab(); }})),
    '<span><i style="background:#ff4d5e"></i>+30% 이상</span><span><i style="background:#ff8a65"></i>0~30%</span><span><i style="background:#4dc3ff"></i>0~-30%</span><span><i style="background:#2f6fd6"></i>-30% 이하</span>');
},
async rcmp(){
  const keys=LAB.regs.filter(k=>RJ.R[k]).slice(0,4); const M=RJ.months;
  const stat=k=>{ const r=RJ.R[k]; const cxs=CX.filter(c=>k.includes(' ')?regOf(c)===k:topMatch(c.sido,k)).map(sum).filter(s=>s&&s.drop!=null);
    const jq=Object.values(r.jr||{}); return {p:recentAvg(r.p,12),n:r.n.slice(-13,-1).reduce((a,b)=>a+b,0),c1:idxChg(k,12),c3:idxChg(k,36),c5:idxChg(k,60),jr:jq.length?jq[jq.length-1]/10:null,
      drop:cxs.length?cxs.map(s=>s.drop).sort((a,b)=>a-b)[Math.floor(cxs.length/2)]:null,cnt:cxs.length,
      age:r.agen.map(a=>a.slice(-4).reduce((x,y)=>x+y,0))}; };
  const st=keys.map(stat); const row=(t,f)=>`<tr><th>${t}</th>${st.map((s,i)=>`<td>${f(s,i)}</td>`).join('')}</tr>`;
  const ageL=['신축(5년 이내)','6~15년','16~25년','26년 이상'];
  $('labBody').innerHTML=card('지역 비교 (최대 4곳)',`<div class="lab-row"><div class="chips">${keys.map((k,i)=>`<button class="chip on" data-rr="${esc(k)}" style="background:${COLORS[i]};border-color:${COLORS[i]}">${esc(k)} ✕</button>`).join('')}</div>${regionSelect('addReg','',true)}</div>
    <div class="lab-tbl mt"><table class="tr lab-cmp"><tr><th></th>${keys.map((k,i)=>`<th style="color:${COLORS[i]}">${esc(k)}</th>`).join('')}</tr>
    ${row('평당 중위가 (최근 1년)',s=>`<b>${py(s.p).toLocaleString()}만</b>`)}${row('가격지수 1년',s=>s.c1!=null?pct(s.c1):'-')}${row('가격지수 3년',s=>s.c3!=null?pct(s.c3):'-')}${row('가격지수 5년',s=>s.c5!=null?pct(s.c5):'-')}
    ${row('최근 1년 거래',s=>s.n.toLocaleString()+'건')}${row('전세가율 (최근 분기)',s=>s.jr!=null?s.jr.toFixed(0)+'%':'-')}${row('단지 고점 대비 (중앙값)',s=>s.drop!=null?pct(s.drop)+`<br><small style="color:var(--sub)">${s.cnt}개 단지</small>`:'-')}
    ${row('최근 1년 거래 년식 비중',s=>{ const t=s.age.reduce((a,b)=>a+b,0)||1; return s.age.map((v,j)=>`<small>${ageL[j]} ${Math.round(v/t*100)}%</small>`).join('<br>'); })}</table></div>`)+
    card('가격지수 흐름 (5년 전=100)',lines(keys.map(k=>{ const i=RJ.R[k].i, from=Math.max(0,M.length-60), b=i[from]||i.find(x=>x); return {name:k,pts:M.slice(from).map((m,j)=>[m,i[from+j]?i[from+j]/b*100:null])}; }),{xl:ymL,fmt:v=>v.toFixed(0),ref:100}))+
    card('월별 거래량',lines(keys.map(k=>({name:k,pts:M.slice(-36).map((m,j)=>[m,RJ.R[k].n[RJ.R[k].n.length-36+j]])})),{xl:ymL,zero:true}));
  bindRegs();
},
async agesize(){
  const k=LAB.reg in RJ.R?LAB.reg:'서울', r=RJ.R[k], Q=RJ.quarters; const qL=q=>q.slice(2,4)+'.'+q.slice(5)+'Q';
  const ser=(arr,names)=>arr.map((a,i)=>({name:names[i],pts:Q.map((q,j)=>[q,a[j]?py(a[j]):null])}));
  const share=(arr,names)=>{ const t=arr.map(a=>a.slice(-4).reduce((x,y)=>x+y,0)), s=t.reduce((a,b)=>a+b,0)||1; return bars(t.map((v,i)=>({k:names[i],v:v/s*100,c:COLORS[i]})),{fmt:v=>v.toFixed(0)+'%'}); };
  const AN=['신축 (5년 이내)','6~15년','16~25년','26년 이상'], SN=['소형 (60㎡ 미만)','중형 (60~85㎡)','대형 (85㎡ 초과)'];
  $('labBody').innerHTML=card(`${esc(k)} 년식별 평당 중위가 (분기)`,`<div class="lab-row">${regionSelect('asReg',k)}</div>${lines(ser(r.age,AN),{xl:qL,fmt:v=>Math.round(v).toLocaleString()+'만'})}<div class="lab-2 mt"><div><span class="label">최근 1년 거래 년식 비중</span>${share(r.agen,AN)}</div><div><span class="label">최근 1년 거래 평형 비중</span>${share(r.sizen,SN)}</div></div>`,
    '거래 시점의 년식(계약년도-건축년도)으로 나눴어요. 거래가 적은 분기는 출렁일 수 있어요.')+
    card(`${esc(k)} 평형별 평당 중위가 (분기)`,lines(ser(r.size,SN),{xl:qL,fmt:v=>Math.round(v).toLocaleString()+'만'}));
  $('asReg').onchange=e=>{ LAB.reg=e.target.value; renderLab(); };
},
async season(){
  const k=LAB.reg in RJ.R?LAB.reg:'서울', s=RJ.R[k].season; const mx=Math.max(...s), avg=s.reduce((a,b)=>a+b,0)/12;
  const top=[...s.keys()].sort((a,b)=>s[b]-s[a]).slice(0,3).map(i=>i+1+'월');
  $('labBody').innerHTML=card(`${esc(k)} 거래 성수기`,`<div class="lab-row">${regionSelect('ssReg',k)}</div>${bars(s.map((v,i)=>({k:(i+1)+'월',v,hi:v>=avg*1.1,c:v>=avg*1.1?'#ff4d5e':'#8b7cf0'})),{fmt:v=>Math.round(v).toLocaleString()+'건'})}<p style="margin-top:10px">거래가 가장 많은 달은 <b>${top.join(', ')}</b>이에요. 월평균 ${Math.round(avg).toLocaleString()}건.</p>`,
    `2015년부터 지난해까지 해마다 같은 달 거래량을 평균 냈어요.`);
  $('ssReg').onchange=e=>{ LAB.reg=e.target.value; renderLab(); };
},
/* ─────────── 전세 ─────────── */
async jr(){
  const list=CX.filter(c=>inS(c.sido)).map(c=>({c,s:sum(c)})).filter(x=>x.s&&x.s.jr&&x.s.jr>0.2&&x.s.jr<1.1);
  const col=j=>j>=.8?'#ff4d5e':j>=.7?'#ff8a65':j>=.6?'#ffc94d':j>=.5?'#3ddc97':'#4dc3ff';
  const rr=regionKeys().filter(k=>inS(k)).map(k=>{ const q=Object.entries(RJ.R[k].jr||{}); return q.length?{k,v:q[q.length-1][1]/10}:null; }).filter(Boolean).sort((a,b)=>b.v-a.v);
  $('labBody').innerHTML=card('전세가율 지도 (단지별)',`${sidoChips()}<div class="lab-2 mt"><div>${mapBox()}</div><div class="lab-tbl" style="max-height:440px"><span class="label">지역별 전세가율 (최근 분기, 단지 중앙값)</span>${bars(rr.map(x=>({k:x.k,v:x.v,c:col(x.v/100)})),{fmt:v=>v.toFixed(0)+'%'})}</div></div>`,
    '대표 면적의 최근 6개월 전세 보증금 중위값 ÷ 매매 중위값이에요. 전세가율이 높을수록 매매가와 전세가 차이(갭)가 작아요. 80% 이상은 깡통전세 위험도 함께 살펴보세요.')+
    card('전세가율 높은 단지',`<div class="lab-tbl"><table class="tr"><tr><th>단지</th><th>매매 (6개월)</th><th>전세 추정</th><th>전세가율</th></tr>${[...list].sort((a,b)=>b.s.jr-a.s.jr).slice(0,40).map(({c,s})=>cxRow(c,`<td>${fmtS(s.last)}</td><td>${fmtS(s.last*s.jr)}</td><td style="color:${col(s.jr)};font-weight:800">${Math.round(s.jr*100)}%</td>`)).join('')}</table></div>`);
  bindSido();
  drawDots(list.filter(x=>x.c.geo).map(({c,s})=>({lat:c.geo[0],lng:c.geo[1],color:col(s.jr),r:4,title:`${c.name} 전세가율 ${Math.round(s.jr*100)}%`,cx:c.id})),
    [['80% 이상','#ff4d5e'],['70~80%','#ff8a65'],['60~70%','#ffc94d'],['50~60%','#3ddc97'],['50% 미만','#4dc3ff']].map(([t,c])=>`<span><i style="background:${c}"></i>${t}</span>`).join(''));
},
async jtrend(){
  const k=LAB.reg in RJ.R?LAB.reg:'서울'; const q=Object.entries(RJ.R[k].jr||{});
  LAB.jcx=LAB.jcx!=null&&CX[LAB.jcx]?LAB.jcx:(S.cmp&&S.cmp[0]!=null?S.cmp[0]:CX.findIndex(c=>topMatch(c.sido,k.split(' ')[0])));
  $('labBody').innerHTML=card(`${esc(k)} 전세가율 흐름 (분기)`,`<div class="lab-row">${regionSelect('jtReg',k)}</div>${q.length?lines([{name:k,pts:q.map(([qq,v])=>[qq,v/10])}],{xl:x=>x.slice(2,4)+'.'+x.slice(5)+'Q',fmt:v=>v.toFixed(0)+'%'}):'<div class="empty">전세 자료가 부족해요.</div>'}`)+
    card('단지 매매·전세 추이',`<div class="lab-row"><input class="search" id="jtQ" placeholder="단지 이름으로 찾기"></div><div id="jtHits" class="chips mt"></div><div id="jtChart" class="mt"><div class="empty">불러오는 중…</div></div>`);
  $('jtReg').onchange=e=>{ LAB.reg=e.target.value; renderLab(); };
  const q2=$('jtQ'); q2.oninput=()=>{ const v=q2.value.replace(/\s/g,''); $('jtHits').innerHTML=v.length<2?'':CX.filter(c=>(c.name+c.loc).replace(/\s/g,'').includes(v)).slice(0,10).map(c=>`<button class="chip" data-jc="${c.id}">${esc(c.name)} <small>${esc(guOf(c))}</small></button>`).join('');
    document.querySelectorAll('[data-jc]').forEach(b=>b.onclick=()=>{ LAB.jcx=+b.dataset.jc; drawJ(); }); };
  const drawJ=async()=>{ const c=CX[LAB.jcx]; if(!c) return; const d=(await loadCx(regOf(c)))[c.id];
    if(!d){ $('jtChart').innerHTML='<div class="empty">이 단지는 장기 자료가 없어요.</div>'; return; }
    const from=(new Date().getFullYear()-3)%100*100; const s=d.s.filter(x=>+x[0]>=from), j=(d.j||[]);
    $('jtChart').innerHTML=`<b>${esc(c.name)}</b> <small style="color:var(--sub)">${c.band}㎡ 대표 면적</small>`+lines([{name:'매매 중위가',pts:s},{name:'전세 중위 보증금',pts:j,color:'#3ddc97'}],{xl:ymL,fmt:fmtS,legend:true}); };
  drawJ();
},
async gap(){
  const list=CX.filter(c=>inS(c.sido)).map(c=>({c,s:sum(c)})).filter(x=>x.s&&x.s.jr&&x.s.last&&x.s.jr<1).map(x=>({...x,gap:x.s.last*(1-x.s.jr)}));
  const caps=[[0,'전체'],[10000,'1억 이하'],[20000,'2억 이하'],[30000,'3억 이하'],[50000,'5억 이하']]; LAB.cap=LAB.cap||0;
  const f=list.filter(x=>!LAB.cap||x.gap<=LAB.cap).sort((a,b)=>a.gap-b.gap).slice(0,60);
  $('labBody').innerHTML=card('갭 작은 단지 (매매 − 전세)',`<div class="lab-row">${sidoChips()}<div class="chips">${caps.map(([v,t])=>`<button class="chip ${v===LAB.cap?'on':''}" data-cap="${v}">${t}</button>`).join('')}</div></div>
    <div class="lab-tbl mt"><table class="tr"><tr><th>단지</th><th>매매 (6개월)</th><th>전세 추정</th><th>갭</th><th>전세가율</th></tr>${f.map(({c,s,gap})=>cxRow(c,`<td>${fmtS(s.last)}</td><td>${fmtS(s.last*s.jr)}</td><td><b>${fmtS(gap)}</b></td><td>${Math.round(s.jr*100)}%</td>`)).join('')||'<tr><td colspan="5" class="empty">조건에 맞는 단지가 없어요.</td></tr>'}</table></div>`,
    '대표 면적 기준 추정치예요. 실제 매물 호가·전세 시세와 다르니 참고만 하세요. 투자 권유가 아닙니다.');
  bindSido(); document.querySelectorAll('[data-cap]').forEach(b=>b.onclick=()=>{ LAB.cap=+b.dataset.cap; renderLab(); });
},
/* ─────────── 시장·경제지표 ─────────── */
async supply(){
  let SP; try{ SP=await getJSON('/hist/supply.json'); }catch(e){ $('labBody').innerHTML=card('입주·분양','<div class="empty">입주·분양 자료를 아직 만들지 않았어요. 매일 새벽에 새로 받아 와요.</div>'); return; }
  const regs=[...TOPS(k=>SP.mv[k]),...Object.keys(SP.mv).filter(k=>k.includes(' ')).sort()];
  const k=regs.includes(LAB.sreg)?LAB.sreg:'수도권'; LAB.sreg=k;
  const t=new Date(), ym=(d)=>String(d.getFullYear())+String(d.getMonth()+1).padStart(2,'0'), add=(n)=>{ const d=new Date(t.getFullYear(),t.getMonth()+n,1); return ym(d); };
  const cur=add(0), mv=SP.mv[k]||{}, pb=SP.pb[k]||{};
  const sumR=(o,a,b)=>Object.entries(o).filter(([m])=>m>=a&&m<b).reduce((s,[,v])=>s+v,0);
  const next12=sumR(mv,cur,add(12)), next24=sumR(mv,add(12),add(24)), last12=sumR(mv,add(-12),cur), pbY=sumR(pb,add(-12),cur);
  const months=[]; for(let i=-24;i<36;i++) months.push(add(i));
  const W=760,H=240,P=48,B=28, mx=Math.max(1,...months.map(m=>mv[m]||0)), bw=(W-P-14)/months.length;
  let g=`<svg class="lab-svg" viewBox="0 0 ${W} ${H}">`;
  for(let q=0;q<=4;q++){ const v=mx*q/4, y=H-B-(H-B-14)*q/4; g+=`<line x1="${P}" x2="${W-14}" y1="${y}" y2="${y}" stroke="#e6e8ee"/><text x="${P-6}" y="${y+4}" fill="#6b7280" font-size="10.5" text-anchor="end">${Math.round(v).toLocaleString()}</text>`; }
  months.forEach((m,i)=>{ const v=mv[m]||0, h=(H-B-14)*v/mx, x=P+i*bw; g+=`<rect x="${x+1}" y="${H-B-h}" width="${Math.max(1,bw-2)}" height="${h}" rx="2" fill="${m<cur?'#b8bcc6':m===cur?'#e8364a':'#ff7a45'}"><title>${ymL(m)} ${v.toLocaleString()}세대</title></rect>`; if(i%6===0) g+=`<text x="${x+bw/2}" y="${H-8}" fill="#6b7280" font-size="10.5" text-anchor="middle">${ymL(m)}</text>`; });
  g+=`<line x1="${P+24*bw}" x2="${P+24*bw}" y1="14" y2="${H-B}" stroke="#e8364a" stroke-dasharray="4 4"/></svg>`;
  const sido=k.split(' ')[0]; const guRank=Object.keys(SP.mv).filter(r=>r.includes(' ')&&topMatch(r.split(' ')[0],sido)).map(r=>({k:r,v:sumR(SP.mv[r],cur,add(24))})).filter(x=>x.v>0).sort((a,b)=>b.v-a.v);
  const inK=x=>x.r===k||x.r.startsWith(k+' ')||topMatch(x.r.split(' ')[0],k);
  const sch=SP.sch.filter(inK), up=SP.up.filter(inK);
  const lk=x=>x.u?`<a href="${esc(x.u)}" target="_blank" rel="noopener" style="color:var(--accent)">공고 ↗</a>`:'';
  $('labBody').innerHTML=card('입주·분양 물량 · '+esc(k),`<div class="lab-row"><select class="search lab-sel" id="supReg">${regs.map(r=>`<option ${r===k?'selected':''}>${esc(r)}</option>`).join('')}</select></div>
    <div class="lab-kpis"><div><small>앞으로 12개월 입주</small><b>${next12.toLocaleString()}세대</b></div><div><small>그다음 12개월 입주</small><b>${next24.toLocaleString()}세대</b></div><div><small>지난 12개월 입주</small><b>${last12.toLocaleString()}세대</b></div><div><small>지난 12개월 분양 공고</small><b>${pbY.toLocaleString()}세대</b></div></div>
    <div class="lab-lg"><span><i style="background:#b8bcc6"></i>지난 입주</span><span><i style="background:#ff7a45"></i>입주 예정</span></div>${g}`,
    '청약홈 분양 공고의 입주 예정월과 공급 세대수를 모았어요. 청약으로 나온 물량 기준이라 재건축·재개발 조합원 몫이나 청약홈 이전(2020년 이전) 공고는 빠져서 실제 입주 물량보다 적게 잡혀요. 자료: '+esc(SP.source)+' · '+esc(SP.updated))+
    (guRank.length?card('지역별 앞으로 2년 입주 예정',`<div class="lab-tbl" style="max-height:460px">${bars(guRank.map(x=>({k:x.k,v:x.v,c:'#ff7a45'})),{fmt:v=>v.toLocaleString()+'세대'})}</div>`):'')+
    card('다가오는 청약 일정',sch.length?`<div class="lab-tbl"><table class="tr"><tr><th>단지</th><th>청약 접수</th><th>당첨 발표</th><th>세대</th><th>입주 예정</th><th></th></tr>${sch.slice(0,60).map(x=>`<tr><td><b>${esc(x.n)}</b><br><small style="color:var(--sub)">${esc(x.a)}${x.c?' · '+esc(x.c):''}</small></td><td>${esc(x.rb)}${x.re&&x.re!==x.rb?' ~ '+esc(x.re.slice(5)):''}</td><td>${esc(x.w)}</td><td>${x.h.toLocaleString()}</td><td>${x.mv?ymL(x.mv):'-'}</td><td>${lk(x)}</td></tr>`).join('')}</table></div>`:'<div class="empty">이 지역에 곧 열리는 청약이 없어요.</div>')+
    card('입주 예정 단지',up.length?`<div class="lab-tbl" style="max-height:620px"><table class="tr"><tr><th>입주 예정</th><th>단지</th><th>공급 세대</th><th></th></tr>${up.slice(0,300).map(x=>`<tr><td><b>${ymL(x.mv)}</b></td><td><b>${esc(x.n)}</b><br><small style="color:var(--sub)">${esc(x.a)}${x.c?' · '+esc(x.c):''}</small></td><td>${x.h.toLocaleString()}</td><td>${lk(x)}</td></tr>`).join('')}</table></div>`:'<div class="empty">입주 예정 단지가 없어요.</div>');
  $('supReg').onchange=e=>{ LAB.sreg=e.target.value; renderLab(); };
},
async unsold(){
  let K; try{ K=await getJSON('/hist/kosis.json'); }catch(e){ $('labBody').innerHTML=card('미분양·인구이동','<div class="empty">미분양·인구이동 자료를 아직 받지 않았어요. 매일 새벽에 새로 받아 와요.</div>'); return; }
  const U=(K.unsold&&K.unsold.R)||{}, G=(K.migr&&K.migr.R)||{};
  const regs=[...new Set(['전국','수도권','지방',...SIDO_ORDER,...Object.keys(U),...Object.keys(G)])].filter(r=>['전국','수도권','지방'].includes(r)||U[r]||G[r]).sort((a,b)=>(a.includes(' ')-b.includes(' '))||a.localeCompare(b));
  const k=regs.includes(LAB.ureg)?LAB.ureg:'수도권'; LAB.ureg=k; const grpS=SIDO_ORDER.filter(r=>topMatch(r,k)); const isGrp=['전국','수도권','지방'].includes(k);
  const merge=(keys,get)=>{ const o={}; keys.forEach(r=>{ const v=get(r)||{}; Object.entries(v).forEach(([m,x])=>{ o[m]=(o[m]||0)+(typeof x==='number'?x:0); }); }); return o; };
  const uAll=isGrp?merge(grpS,r=>U[r]&&U[r].all):(U[k]&&U[k].all)||{};
  const uAft=isGrp?merge(grpS,r=>U[r]&&U[r].after):(U[k]&&U[k].after)||{};
  const gm=isGrp?(()=>{ const o={}; grpS.forEach(r=>Object.entries(G[r]||{}).forEach(([m,v])=>{ o[m]=o[m]||{in:0,out:0,net:0}; ['in','out','net'].forEach(x=>o[m][x]+=v[x]||0); })); return o; })():(G[k]||{});
  const per=LAB.period||60, cut=(o)=>Object.keys(o).sort().slice(-per);
  const um=cut(uAll), gmk=cut(gm);
  const last=(o)=>{ const ks=Object.keys(o).sort(); return ks.length?[ks[ks.length-1],o[ks[ks.length-1]]]:[null,null]; };
  const [ulm,ulv]=last(uAll), [,ula]=last(uAft); const yAgo=ulm?uAll[String(+ulm.slice(0,4)-1)+ulm.slice(4)]:null;
  const g12=Object.keys(gm).sort().slice(-12).reduce((s,m)=>s+(gm[m].net||0),0);
  const sidoOf=k.split(' ')[0]; const rankU=Object.keys(U).filter(r=>r.includes(' ')&&(isGrp?topMatch(r.split(' ')[0],k):r.startsWith(sidoOf))).map(r=>{ const [,v]=last(U[r].all||{}); return {k:r,v:v||0}; }).filter(x=>x.v>0).sort((a,b)=>b.v-a.v);
  const rankG=Object.keys(G).filter(r=>r.includes(' ')&&(isGrp?topMatch(r.split(' ')[0],k):r.startsWith(sidoOf))).map(r=>({k:r,v:Object.keys(G[r]).sort().slice(-12).reduce((s,m)=>s+(G[r][m].net||0),0)})).sort((a,b)=>b.v-a.v);
  $('labBody').innerHTML=card('미분양 · '+esc(k),`<div class="lab-row"><select class="search lab-sel" id="unReg">${regs.map(r=>`<option ${r===k?'selected':''}>${esc(r)}</option>`).join('')}</select>${periodChips()}</div>
    <div class="lab-kpis"><div><small>미분양 (${ulm?ymL(ulm):'-'})</small><b>${ulv!=null?ulv.toLocaleString()+'호':'-'}</b></div><div><small>1년 전보다</small><b>${ulv!=null&&yAgo?pct((ulv/yAgo-1)*100):'-'}</b></div><div><small>준공 후 미분양</small><b>${ula!=null?ula.toLocaleString()+'호':'-'}</b></div><div><small>최근 1년 순이동</small><b style="color:${g12>=0?'#e8364a':'#2f6fd6'}">${(g12>=0?'+':'')+g12.toLocaleString()}명</b></div></div>
    ${um.length?lines([{name:'미분양',pts:um.map(m=>[m,uAll[m]])},{name:'준공 후 미분양',pts:um.map(m=>[m,uAft[m]??null]),color:'#2f6fd6'}],{xl:ymL,zero:true}):'<div class="empty">이 지역 미분양 자료가 없어요.</div>'}`,
    '미분양은 분양했는데 팔리지 않은 집, 준공 후 미분양은 다 지었는데도 남은 집이에요(이른바 악성 미분양). 늘면 그 지역 공급이 수요보다 많다는 신호예요.')+
    (rankU.length?card('지역별 미분양 (최근 달)',`<div class="lab-tbl" style="max-height:420px">${bars(rankU.map(x=>({k:x.k,v:x.v,c:'#2f6fd6'})),{fmt:v=>v.toLocaleString()+'호'})}</div>`):'')+
    card('인구 이동 · '+esc(k),gmk.length?lines([{name:'순이동 (전입−전출)',pts:gmk.map(m=>[m,gm[m].net])}],{xl:ymL,ref:0,fmt:v=>Math.round(v).toLocaleString()}):'<div class="empty">이 지역 인구 이동 자료가 없어요.</div>','전입보다 전출이 많으면 0 아래로 내려가요. 사람이 꾸준히 들어오는 지역은 집 수요도 받쳐 줘요.')+
    (rankG.length?card('최근 1년 순이동 순위',`<div class="lab-tbl" style="max-height:460px">${bars(rankG.map(x=>({k:x.k,v:x.v,c:x.v>=0?'#e8364a':'#2f6fd6'})),{fmt:v=>(v>=0?'+':'')+v.toLocaleString()+'명'})}</div>`):'')+
    `<p class="lab-note">출처: ${esc(K.source||'')} · 받은 날 ${esc(K.updated||'')}</p>`;
  $('unReg').onchange=e=>{ LAB.ureg=e.target.value; renderLab(); }; bindPeriod();
},
/* ─────────── 2차: 선도지수·단지 기술분석·연구소·인구·소득 ─────────── */
async lead(){
  const M=RJ.months, per=LAB.period, from=Math.max(0,M.length-per);
  const ks=TOPS(k=>RJ.R[k]&&RJ.R[k].li&&RJ.R[k].li.length);
  if(!ks.length){ $('labBody').innerHTML=card('손품 선도지수','<div class="empty">선도지수는 다음 데이터 갱신 때 만들어져요.</div>'); return; }
  const k=ks.includes(LAB.lreg)?LAB.lreg:ks[0]; LAB.lreg=k; const R=RJ.R[k];
  const norm=a=>{ const v=a.slice(from).map(x=>x/10); const b=v.find(x=>x); return v.map(x=>x&&b?x/b*100:null); };
  const yoy=a=>{ const L=a.length-1; return a[L]&&a[L-12]?(a[L]/a[L-12]-1)*100:null; };
  const li=norm(R.li), ii=norm(R.i), lx=M.slice(from);
  const gap=lx.map((m,j)=>{ const t=from+j; const a=R.li[t]&&R.li[t-12]?(R.li[t]/R.li[t-12]-1)*100:null, b=R.i[t]&&R.i[t-12]?(R.i[t]/R.i[t-12]-1)*100:null; return [m,a!=null&&b!=null?a-b:null]; });
  $('labBody').innerHTML=card('손품 선도지수 · '+esc(k),`<div class="lab-row"><div class="chips">${ks.map(x=>`<button class="chip ${x===k?'on':''}" data-lr="${x}">${x}</button>`).join('')}</div>${periodChips()}</div>
    <div class="lab-kpis"><div><small>선도지수 1년</small><b>${yoy(R.li)!=null?pct(yoy(R.li)):'-'}</b></div><div><small>전체 지수 1년</small><b>${yoy(R.i)!=null?pct(yoy(R.i)):'-'}</b></div><div><small>선도 − 전체</small><b>${yoy(R.li)!=null&&yoy(R.i)!=null?pct(yoy(R.li)-yoy(R.i)):'-'}</b></div><div><small>대상</small><b>상위 50개 단지</b></div></div>
    ${lines([{name:'선도지수 (상위 50개 단지)',pts:lx.map((m,j)=>[m,li[j]]),color:'#e8364a',w:2.6},{name:'전체 지수',pts:lx.map((m,j)=>[m,ii[j]]),color:'#8a909b'}],{xl:ymL,fmt:v=>v.toFixed(0),ref:100})}`,
    '최근 1년 ㎡당 거래가가 가장 높은 단지 50곳만으로 만든 지수예요. 비싼 단지가 먼저 오르고 먼저 꺾이는 경우가 많아서, 전체 시장보다 앞서 움직이는지 비교해 보세요.')+
    card('선도지수와 전체 지수의 1년 상승률 차이',lines([{name:'선도 − 전체 (%p)',pts:gap,color:'#6a5ae0'}],{xl:ymL,ref:0,fmt:v=>v.toFixed(1)}),'0보다 위면 비싼 단지가 시장보다 더 많이 오르고 있다는 뜻이에요.')+
    (R.lead&&R.lead.length?card('선도 단지 (상위 10곳)',`<div class="chips">${R.lead.map(x=>`<span class="tag2">${esc(x)}</span>`).join('')}</div>`):'');
  document.querySelectorAll('[data-lr]').forEach(b=>b.onclick=()=>{ LAB.lreg=b.dataset.lr; renderLab(); }); bindPeriod();
},
async cxtech(){
  S.cmp=(S.cmp||[]).filter(id=>CX[id]);
  const id=CX[LAB.tcx]?LAB.tcx:S.cmp[0];
  const pick=`<div class="lab-row"><input class="search" id="tcQ" placeholder="단지 이름으로 찾기"></div><div id="tcHits" class="chips mt"></div>
    <div class="chips mt">${S.cmp.map(i=>`<button class="chip ${i===id?'on':''}" data-tc="${i}">${esc(CX[i].name)}</button>`).join('')}</div>`;
  if(id==null){ $('labBody').innerHTML=card('단지 기술분석',pick+'<div class="empty">관심단지를 담거나 단지를 찾아 골라 주세요.</div>'); bindTc(); return; }
  const c=CX[id]; const d=(await loadCx(regOf(c)))[id];
  if(!d||!d.s||d.s.length<12){ $('labBody').innerHTML=card('단지 기술분석 · '+esc(c.name),pick+'<div class="empty">이 단지는 거래가 적어 기술분석을 하기 어려워요.</div>'); bindTc(); return; }
  // 빈 달은 직전 값으로 채운 월 시계열
  const mp=Object.fromEntries(d.s); const all=RJ.months.map(m=>m.slice(2)); const start=all.indexOf(d.s[0][0]);
  const xs=all.slice(start); let last=null; const v=xs.map(m=>{ if(mp[m]) last=mp[m]; return last; });
  const ma=n=>v.map((_,t)=>t<n-1?null:v.slice(t-n+1,t+1).reduce((a,b)=>a+b,0)/n);
  const m6=ma(6),m12=ma(12),m24=ma(24), L=v.length-1;
  const per=LAB.period, f=Math.max(0,xs.length-per), sl=a=>xs.slice(f).map((m,j)=>[m,a[f+j]]);
  const crosses=[]; for(let t=Math.max(1,f);t<=L;t++){ if(m6[t]&&m24[t]&&m6[t-1]&&m24[t-1]){ if(m6[t-1]<=m24[t-1]&&m6[t]>m24[t]) crosses.push([xs[t],'골든크로스']); if(m6[t-1]>=m24[t-1]&&m6[t]<m24[t]) crosses.push([xs[t],'데드크로스']); } }
  const order=m6[L]&&m12[L]&&m24[L]?(m6[L]>m12[L]&&m12[L]>m24[L]?['정배열 (상승 추세)','#e8364a']:m6[L]<m12[L]&&m12[L]<m24[L]?['역배열 (하락 추세)','#2f6fd6']:['혼조','#d98a00']):['자료 부족','#8a909b'];
  const peak=Math.max(...v.filter(x=>x));
  $('labBody').innerHTML=card('단지 기술분석 · '+esc(c.name),pick+`<div class="lab-row mt">${periodChips()}</div>
    <div class="lab-kpis"><div><small>이동평균 배열</small><b style="color:${order[1]}">${order[0]}</b></div><div><small>24개월 평균 대비</small><b>${m24[L]?pct((v[L]/m24[L]-1)*100):'-'}</b></div><div><small>최고가 대비</small><b>${pct((v[L]/peak-1)*100)}</b></div><div><small>최근 크로스</small><b>${crosses.length?ymL(crosses[crosses.length-1][0])+' '+crosses[crosses.length-1][1].slice(0,2):'-'}</b></div></div>
    ${lines([{name:'월 중위 거래가',pts:sl(v),color:'#1b1d22',w:2.6},{name:'6개월 평균',pts:sl(m6),color:'#e8364a'},{name:'12개월 평균',pts:sl(m12),color:'#d98a00'},{name:'24개월 평균',pts:sl(m24),color:'#2f6fd6',dash:1}],{xl:ymL,fmt:fmtS})}`,
    c.band+'㎡ 대표 면적의 월별 중위 거래가예요. 거래가 없는 달은 직전 달 값으로 이었어요. 거래가 드문 단지는 신호가 늦거나 흔들릴 수 있으니 참고용으로 보세요.');
  bindTc(); bindPeriod();
  function bindTc(){ document.querySelectorAll('[data-tc]').forEach(b=>b.onclick=()=>{ LAB.tcx=+b.dataset.tc; renderLab(); });
    const q=$('tcQ'); if(q) q.oninput=()=>{ const s=q.value.replace(/\s/g,''); $('tcHits').innerHTML=s.length<2?'':CX.filter(c=>(c.name+c.loc).replace(/\s/g,'').includes(s)).slice(0,10).map(c=>`<button class="chip" data-tc="${c.id}">${esc(c.name)} <small>${esc(guOf(c))}</small></button>`).join(''); document.querySelectorAll('#tcHits [data-tc]').forEach(b=>b.onclick=()=>{ LAB.tcx=+b.dataset.tc; renderLab(); }); }; }
},
async corr(){
  const M=RJ.months, ks=regionKeys().filter(k=>RJ.R[k].i&&RJ.R[k].i.length);
  const all=[...TOPS(k=>RJ.R[k]),...ks];
  const chg=(k,n)=>idxChg(k,n);
  const peakDrop=k=>{ const i=RJ.R[k].i.filter(x=>x); if(!i.length) return null; return (i[i.length-1]/Math.max(...i)-1)*100; };
  const sido=LAB.sido; const rows=ks.filter(k=>inS(k)).map(k=>({k,c1:chg(k,12),c3:chg(k,36),c5:chg(k,60),c10:chg(k,120),pd:peakDrop(k)}));
  const sk=LAB.csort||'c1'; rows.sort((a,b)=>(b[sk]??-1e9)-(a[sk]??-1e9));
  // 상관계수: 최근 60개월 월간 변화율
  const base=all.includes(LAB.creg)?LAB.creg:'서울'; LAB.creg=base;
  const rets=k=>{ const i=RJ.R[k].i, L=i.length; const out=[]; for(let t=Math.max(1,L-60);t<L;t++) out.push(i[t]&&i[t-1]?Math.log(i[t]/i[t-1]):null); return out; };
  const pear=(a,b)=>{ const p=a.map((x,j)=>[x,b[j]]).filter(([x,y])=>x!=null&&y!=null); if(p.length<12) return null; const n=p.length, ma=p.reduce((s,[x])=>s+x,0)/n, mb=p.reduce((s,[,y])=>s+y,0)/n; let sab=0,saa=0,sbb=0; p.forEach(([x,y])=>{ sab+=(x-ma)*(y-mb); saa+=(x-ma)**2; sbb+=(y-mb)**2; }); return saa&&sbb?sab/Math.sqrt(saa*sbb):null; };
  const br=rets(base); const cr=all.filter(k=>k!==base&&RJ.R[k]).map(k=>({k,v:pear(br,rets(k))})).filter(x=>x.v!=null).sort((a,b)=>b.v-a.v);
  const col=v=>v==null?'':`color:${v>=0?'#e8364a':'#2f6fd6'};font-weight:700`;
  const th=(k,t)=>`<th data-cs="${k}" style="cursor:pointer">${t}${sk===k?' ▼':''}</th>`;
  $('labBody').innerHTML=card('지역별 상승률',`${sidoChips()}<div class="lab-tbl mt" style="max-height:520px"><table class="tr"><tr><th>지역</th>${th('c1','1년')}${th('c3','3년')}${th('c5','5년')}${th('c10','10년')}${th('pd','역대 고점 대비')}</tr>${rows.map(x=>`<tr><td><b>${esc(x.k)}</b></td>${['c1','c3','c5','c10','pd'].map(c=>`<td style="${col(x[c])}">${x[c]!=null?pct(x[c]):'-'}</td>`).join('')}</tr>`).join('')}</table></div>`,
    '손품 가격지수 기준 상승률이에요. 머리글을 누르면 그 기간으로 줄 세워요.')+
    card('지역 간 상관계수 (같이 움직이는 정도)',`<div class="lab-row">${regionSelect('crReg',base)}</div><div class="lab-2"><div><span class="label">가장 비슷하게 움직인 지역</span>${bars(cr.slice(0,15).map(x=>({k:x.k,v:x.v*100,c:'#e8364a'})),{fmt:v=>(v/100).toFixed(2)})}</div><div><span class="label">가장 다르게 움직인 지역</span>${bars(cr.slice(-15).reverse().map(x=>({k:x.k,v:x.v*100,c:'#2f6fd6'})),{fmt:v=>(v/100).toFixed(2)})}</div></div>`,
    '최근 5년 월별 가격 변화가 얼마나 같이 움직였는지예요(1에 가까울수록 같이 오르내림). 기준 지역이 오를 때 따라 오를 만한 곳, 따로 움직이는 곳을 찾는 데 써요.');
  bindSido(); document.querySelectorAll('[data-cs]').forEach(t=>t.onclick=()=>{ LAB.csort=t.dataset.cs; renderLab(); }); $('crReg').onchange=e=>{ LAB.creg=e.target.value; renderLab(); };
},
async honey(){
  const k=LAB.reg in RJ.R?LAB.reg:'서울', R=RJ.R[k], M=RJ.months, L=M.length-1;
  // 분기 단위: 거래량은 5년 같은 분기 평균 대비, 가격은 전년 동기 대비
  const pts=[]; for(let t=L-1;t>=26&&pts.length<24;t-=3){ const n3=R.n.slice(t-2,t+1).reduce((a,b)=>a+b,0); const base=[12,24,36,48,60].filter(o=>t-o-2>=0).map(o=>R.n.slice(t-o-2,t-o+1).reduce((a,b)=>a+b,0)); const bm=base.reduce((a,b)=>a+b,0)/base.length; const p=R.i[t]&&R.i[t-12]?(R.i[t]/R.i[t-12]-1)*100:null; if(bm&&p!=null) pts.unshift({m:M[t],x:(n3/bm-1)*100,y:p}); }
  if(pts.length<4){ $('labBody').innerHTML=card('벌집순환모형','<div class="empty">자료가 부족해요.</div>'); return; }
  const W=760,H=460,P=50; const ax=Math.max(20,...pts.map(p=>Math.abs(p.x)))*1.1, ay=Math.max(3,...pts.map(p=>Math.abs(p.y)))*1.1;
  const X=v=>P+(W-P-14)*(v+ax)/(2*ax), Y=v=>H-P-(H-P-14)*(v+ay)/(2*ay);
  const Q=[['활황','거래↑ 가격↑',W-20,30,'end','#e8364a'],['침체 진입','거래↓ 가격↑',P+6,30,'start','#ff7a45'],['불황','거래↓ 가격↓',P+6,H-P-8,'start','#2f6fd6'],['회복 진입','거래↑ 가격↓',W-20,H-P-8,'end','#14a46c']];
  let g=`<svg class="lab-svg" viewBox="0 0 ${W} ${H}"><defs><marker id="hm" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L10 5L0 10z" fill="#6a5ae0"/></marker></defs>
    <line x1="${P}" x2="${W-14}" y1="${Y(0)}" y2="${Y(0)}" stroke="#b8bcc6"/><line x1="${X(0)}" x2="${X(0)}" y1="14" y2="${H-P}" stroke="#b8bcc6"/>
    ${Q.map(([a,b,x,y,an,c])=>`<text x="${x}" y="${y}" text-anchor="${an}" font-size="14" font-weight="800" fill="${c}">${a}</text><text x="${x}" y="${y+16}" text-anchor="${an}" font-size="11" fill="#8a909b">${b}</text>`).join('')}
    <text x="${(W+P)/2}" y="${H-12}" text-anchor="middle" font-size="12" fill="#6b7280">← 거래량 (최근 5년 같은 분기 평균 대비) →</text><text x="14" y="${(H-P)/2}" font-size="12" fill="#6b7280" transform="rotate(-90 14 ${(H-P)/2})" text-anchor="middle">← 가격 (1년 전 대비) →</text>`;
  pts.forEach((p,j)=>{ if(j) g+=`<line x1="${X(pts[j-1].x)}" y1="${Y(pts[j-1].y)}" x2="${X(p.x)}" y2="${Y(p.y)}" stroke="#6a5ae0" stroke-width="1.6" opacity="${.3+.7*j/pts.length}" marker-end="url(#hm)"/>`; });
  pts.forEach((p,j)=>{ const last=j===pts.length-1; g+=`<circle cx="${X(p.x)}" cy="${Y(p.y)}" r="${last?7:4}" fill="${last?'#e8364a':'#6a5ae0'}"><title>${ymL(p.m)} 거래 ${pct(p.x)} · 가격 ${pct(p.y)}</title></circle>${last||j%4===0?`<text x="${X(p.x)+8}" y="${Y(p.y)-6}" font-size="10.5" fill="#3b4150">${ymL(p.m)}</text>`:''}`; });
  g+='</svg>';
  const lp=pts[pts.length-1], ph=lp.x>=0?(lp.y>=0?'활황':'회복 진입'):(lp.y>=0?'침체 진입':'불황');
  $('labBody').innerHTML=card('벌집순환모형 · '+esc(k),`<div class="lab-row">${regionSelect('hcReg',k)}</div><div class="lab-kpis"><div><small>지금 국면</small><b>${ph}</b></div><div><small>거래량</small><b>${pct(lp.x)}</b></div><div><small>가격 1년</small><b>${pct(lp.y)}</b></div><div><small>기준</small><b>${ymL(lp.m)}</b></div></div>${g}`,
    '거래량과 가격으로 시장이 어디쯤 와 있는지 보는 그림이에요. 보통 회복 진입 → 활황 → 침체 진입 → 불황 순서로 시계 반대 방향으로 돌아요. 화살표는 지난 6년의 분기별 흐름, 빨간 점이 지금이에요.');
  $('hcReg').onchange=e=>{ LAB.reg=e.target.value; renderLab(); };
},
async pop(){
  let K={}; try{ K=await getJSON('/hist/kosis.json'); }catch(e){}
  const P=K.pop||{}, G=(K.migr&&K.migr.R)||{};
  const lastOf=o=>{ const ks=Object.keys(o||{}).sort(); return ks.length?[ks[ks.length-1],o[ks[ks.length-1]]]:[null,null]; };
  const byReg={}; CX.forEach(c=>{ const s=sum(c); if(!s||!s.ppa||c.cnt<8) return; const k=regOf(c); if(!byReg[k]||s.ppa>byReg[k].s.ppa) byReg[k]={c,s}; });
  const ks=regionKeys().filter(k=>inS(k));
  const rows=ks.map(k=>{ const [pm,pv]=lastOf(P[k]); const pk=pm?String(+pm.slice(0,4)-1)+pm.slice(4):null; const pv1=pk&&P[k]?P[k][pk]:null; const net=Object.keys(G[k]||{}).sort().slice(-12).reduce((s,m)=>s+(G[k][m].net||0),0); const L=byReg[k];
    return {k,pv,pc:pv&&pv1?(pv/pv1-1)*100:null,net:G[k]?net:null,L,p84:L?Math.round(L.s.ppa*84/1):null}; }).sort((a,b)=>(b.pv||0)-(a.pv||0));
  $('labBody').innerHTML=card('인구수 + 대장 아파트 시세',`${sidoChips()}<div class="lab-tbl mt"><table class="tr"><tr><th>지역</th><th>인구</th><th>1년 증감</th><th>1년 순이동</th><th>대장 단지</th><th>84㎡ 환산가</th></tr>${rows.map(x=>`<tr><td><b>${esc(x.k)}</b></td><td>${x.pv?x.pv.toLocaleString()+'명':'-'}</td><td style="color:${(x.pc||0)>=0?'#e8364a':'#2f6fd6'}">${x.pc!=null?pct(x.pc):'-'}</td><td style="color:${(x.net||0)>=0?'#e8364a':'#2f6fd6'}">${x.net!=null?(x.net>=0?'+':'')+x.net.toLocaleString()+'명':'-'}</td><td>${x.L?`<span data-cx="${x.L.c.id}" style="cursor:pointer"><b>${esc(x.L.c.name)}</b></span>`:'-'}</td><td><b>${x.p84?fmtS(x.p84):'-'}</b></td></tr>`).join('')}</table></div>`,
    '인구는 주민등록 인구, 순이동은 최근 12개월 전입−전출이에요. 대장 단지는 최근 1년 ㎡당 거래가가 가장 높은 단지이고, 84㎡ 환산가는 그 ㎡당 가격 × 84㎡예요. 인구가 늘고 사람이 들어오는 지역의 대장 가격을 비교해 보세요.');
  bindSido();
},
async income(){
  let K; try{ K=await getJSON('/hist/kosis.json'); }catch(e){ $('labBody').innerHTML=card('소득','<div class="empty">'+esc(e.message)+'</div>'); return; }
  const I=K.inc; if(!I||!I.R){ $('labBody').innerHTML=card('소득 (근로·종합)','<div class="empty">소득 자료는 다음 자동 갱신 때 받아 와요.</div>'); return; }
  const PER='1인당 평균 총급여(만원)';
  if(!I._per){ I._per=1; for(const d of Object.values(I.R)){ const a=d['금액 · 과세대상근로소득(총급여)']||d['금액 · 급여총계'], n=d['인원 · 과세대상근로소득(총급여)']||d['인원 · 급여총계']; if(a&&n){ const o={}; for(const y in a){ if(n[y]) o[y]=a[y]/n[y]*100; } d[PER]=o; } } }
  const items=[...new Set(Object.values(I.R).flatMap(d=>Object.keys(d)))].sort((x,y)=>(y===PER)-(x===PER));
  const it=items.includes(LAB.iitm)?LAB.iitm:(items.find(x=>/1인당|평균/.test(x))||items[0]); LAB.iitm=it;
  const unitOf=x=>x===PER?'만원':(/^금액/.test(x)?'백만원':(/^인원/.test(x)?'명':(I.unit||'')));
  const lastOf=o=>{ const ks=Object.keys(o||{}).sort(); return ks.length?o[ks[ks.length-1]]:null; };
  const yr=Object.keys(Object.values(I.R)[0][it]||{}).sort().pop();
  const rows=Object.keys(I.R).filter(r=>r.includes(' ')&&(inS(r))).map(r=>({k:r,v:lastOf(I.R[r][it])})).filter(x=>x.v!=null).sort((a,b)=>b.v-a.v);
  const ser=(SIDO_ORDER.includes(LAB.sido)&&I.R[LAB.sido]?[...new Set([LAB.sido,'서울'])]:['서울','경기','인천','부산','대구']).filter(r=>I.R[r]&&I.R[r][it]).map(r=>({name:r,pts:Object.entries(I.R[r][it]).sort()}));
  $('labBody').innerHTML=card('소득 · '+esc(it),`<div class="lab-row"><select class="search lab-sel" id="inItm">${items.map(x=>`<option ${x===it?'selected':''}>${esc(x)}</option>`).join('')}</select>${sidoChips()}</div>
    ${ser.length?lines(ser,{fmt:v=>Math.round(v).toLocaleString()}):''}<span class="label" style="display:block;margin-top:10px">${esc(yr||'')} 지역별 (${esc(unitOf(it))})</span><div class="lab-tbl" style="max-height:520px">${bars(rows.map(x=>({k:x.k,v:x.v,c:'#6a5ae0'})),{fmt:v=>Math.round(v).toLocaleString()})}</div>`,
    '출처: '+esc(I.table||'국세청')+'. 소득이 높은 지역일수록 비싼 집을 받쳐 줄 힘이 커요. 집값과 함께 보세요.');
  $('inItm').onchange=e=>{ LAB.iitm=e.target.value; renderLab(); }; bindSido();
},
async weekly(){
  let W; try{ W=await getJSON('/hist/reb.json'); }catch(e){ $('labBody').innerHTML=card('주간 동향','<div class="empty">주간 지수는 매주 목요일 오후에 새로 받아 와요.</div>'); return; }
  const kind=LAB.wk==='wjeon'?'wjeon':'wsale', S=W[kind]; if(!S||!S.R){ $('labBody').innerHTML=card('주간 동향','<div class="empty">주간 지수 자료가 아직 없어요.</div>'); return; }
  const item=k=>{ const d=S.R[k]||{}; return d['지수']||d[Object.keys(d)[0]]||{}; };
  const weeks=[...new Set(Object.values(S.R).flatMap(d=>Object.keys(d['지수']||d[Object.keys(d)[0]]||{})))].sort();
  const L=weeks.length-1, wi=Math.min(L,Math.max(1,LAB.wi??L)); LAB.wi=wi; const w=weeks[wi], wp=weeks[wi-1];
  const lab=x=>(S.labels&&S.labels[x])||x;
  const chg=(k,a,b)=>{ const s=item(k); return s[a]&&s[b]?(s[a]/s[b]-1)*100:null; };
  const regs=Object.keys(S.R).filter(k=>k.includes(' ')&&(inS(k)));
  const rows=regs.map(k=>({k,v:chg(k,w,wp),v4:wi>=4?chg(k,w,weeks[wi-4]):null,v52:wi>=52?chg(k,w,weeks[wi-52]):null})).filter(x=>x.v!=null).sort((a,b)=>b.v-a.v);
  const PAL=['#2f6fd6','#7aa7ec','#c9ccd4','#ff9a7a','#e8364a'], cut=[-0.1,-0.02,0.02,0.1], colr=v=>PAL[cut.filter(c=>v>c).length];
  const f=v=>(v>=0?'+':'')+v.toFixed(2)+'%';
  // 랭킹 이력: 최근 8주 상위 10곳
  const hist=[]; for(let j=Math.max(1,wi-7);j<=wi;j++){ const top=regs.map(k=>({k,v:chg(k,weeks[j],weeks[j-1])})).filter(x=>x.v!=null).sort((a,b)=>b.v-a.v).slice(0,10); hist.push({w:weeks[j],top}); }
  const base=TOPS(k=>S.R[k]); const sel=(S.R[LAB.wreg]?LAB.wreg:base[0]); LAB.wreg=sel;
  const ser=[sel].concat(sel!=='수도권'&&S.R['수도권']?['수도권']:[]).map((k,i)=>({name:k,pts:weeks.slice(-104).map(x=>[x,item(k)[x]??null]),color:COLORS[i]}));
  const sd=W.wsd&&W.wsd.R&&W.wsd.R[sel]; const sdItem=sd&&Object.keys(sd).find(x=>/수급지수/.test(x));
  $('labBody').innerHTML=card(`주간 증감지도 · ${kind==='wjeon'?'전세':'매매'} · ${esc(lab(w))}`,`<div class="lab-row"><div class="chips"><button class="chip ${kind==='wsale'?'on':''}" data-wk="wsale">매매</button><button class="chip ${kind==='wjeon'?'on':''}" data-wk="wjeon">전세</button></div>${sidoChips()}<div class="chips"><button class="chip" data-wi="-1">◀ 이전 주</button><button class="chip" data-wi="1" ${wi>=L?'disabled':''}>다음 주 ▶</button></div></div>
    <div class="lab-2"><div>${mapBox(480)}</div><div class="lab-tbl" style="max-height:500px"><table class="tr"><tr><th>지역</th><th>이번 주</th><th>4주</th><th>1년</th></tr>${rows.map(x=>`<tr data-wr="${esc(x.k)}" style="cursor:pointer"><td><b>${esc(x.k)}</b></td><td style="color:${x.v>=0?'#e8364a':'#2f6fd6'};font-weight:800">${f(x.v)}</td><td>${x.v4!=null?pct(x.v4):'-'}</td><td>${x.v52!=null?pct(x.v52):'-'}</td></tr>`).join('')}</table></div></div>`,
    '한국부동산원이 매주 발표하는 아파트 '+(kind==='wjeon'?'전세':'매매')+'가격지수의 전주 대비 변동률이에요. 지역을 누르면 아래 그래프가 그 지역으로 바뀌어요.')+
    card('주간 상승 랭킹 이력 (최근 8주, 상위 10곳)',`<div class="lab-tbl"><table class="tr"><tr><th>순위</th>${hist.map(h=>`<th>${esc(lab(h.w).slice(5))}</th>`).join('')}</tr>${[...Array(10).keys()].map(r=>`<tr><td><b>${r+1}</b></td>${hist.map(h=>{ const x=h.top[r]; return `<td>${x?`<small>${esc(x.k.split(' ').slice(1).join(' '))}</small><br><b style="color:${x.v>=0?'#e8364a':'#2f6fd6'}">${f(x.v)}</b>`:''}</td>`; }).join('')}</tr>`).join('')}</table></div>`,'같은 지역이 여러 주 연속 위에 있으면 상승 흐름이 이어지고 있다는 뜻이에요.')+
    card('주간 지수 흐름 · '+esc(sel),`<div class="lab-row"><div class="chips">${base.map(k=>`<button class="chip ${k===sel?'on':''}" data-wr="${k}">${k}</button>`).join('')}</div></div>${lines(ser,{xl:x=>lab(x).slice(2,7).replace('-','.'),fmt:v=>v.toFixed(1)})}`+
      (sdItem?`<span class="label" style="display:block;margin-top:10px">매매수급지수 (100보다 크면 사려는 사람이 더 많음)</span>`+lines([{name:sdItem,pts:Object.entries(sd[sdItem]).slice(-104),color:'#6a5ae0'}],{xl:x=>lab(x).slice(2,7).replace('-','.'),fmt:v=>v.toFixed(1),ref:100,h:180}):''));
  document.querySelectorAll('[data-wk]').forEach(b=>b.onclick=()=>{ LAB.wk=b.dataset.wk; renderLab(); });
  document.querySelectorAll('[data-wi]').forEach(b=>b.onclick=()=>{ LAB.wi=Math.min(L,Math.max(1,wi+(+b.dataset.wi))); renderLab(); });
  document.querySelectorAll('[data-wr]').forEach(t=>t.onclick=()=>{ LAB.wreg=t.dataset.wr; renderLab(); }); bindSido();
  const vmap=Object.fromEntries(rows.map(r=>[r.k,r.v]));
  const leg=['-0.1% 이하','-0.1~-0.02%','보합','+0.02~+0.1%','+0.1% 이상'].map((t,i)=>`<span><i style="background:${PAL[i]}"></i>${t}</span>`).join('');
  await drawPolys(vmap,colr,v=>f(v),leg,k=>{ LAB.wreg=k; renderLab(); });
},
async buyer(){
  let W; try{ W=await getJSON('/hist/reb.json'); }catch(e){ $('labBody').innerHTML=card('외지인 거래','<div class="empty">외지인 거래 자료는 매주 새로 받아 와요.</div>'); return; }
  const B=W.buyer; if(!B||!B.R){ $('labBody').innerHTML=card('외지인 거래','<div class="empty">외지인 거래 자료가 아직 없어요.</div>'); return; }
  const items=[...new Set(Object.values(B.R).flatMap(d=>Object.keys(d)))];
  const tot=items.find(x=>/^(계|합계|전체|총계)/.test(x)), outs=items.filter(x=>/(외|타시도|관할시도외|서울|외지)/.test(x)&&!/^(계|합계)/.test(x)&&!/관할시도내|시군구내|관할시군구내/.test(x));
  const inner=items.filter(x=>/관할시도내|시군구내|관할시군구내/.test(x));
  const mths=[...new Set(Object.values(B.R).flatMap(d=>Object.keys(d[tot]||{})))].sort(); const m=mths[mths.length-1];
  const share=(k,mm)=>{ const d=B.R[k]; if(!d||!tot||!d[tot]||!d[tot][mm]) return null; const o=outs.reduce((s,i)=>s+((d[i]||{})[mm]||0),0); return o/d[tot][mm]*100; };
  const sum12=(k,its)=>mths.slice(-12).reduce((s,mm)=>s+its.reduce((a,i)=>a+(((B.R[k]||{})[i]||{})[mm]||0),0),0);
  const regs=Object.keys(B.R).filter(k=>k.includes(' ')&&(inS(k)));
  const rows=regs.map(k=>{ const t=sum12(k,[tot]), o=sum12(k,outs); return {k,t,o,s:t?o/t*100:null,last:share(k,m)}; }).filter(x=>x.s!=null&&x.t>=30).sort((a,b)=>b.s-a.s);
  const sel=B.R[LAB.breg]?LAB.breg:(B.R['서울']?'서울':regs[0]); LAB.breg=sel;
  const lab=x=>(B.labels&&B.labels[x])||x;
  $('labBody').innerHTML=card(`외지인 거래 비율 (최근 12개월)`,`<div class="lab-row">${sidoChips()}</div><div class="lab-tbl" style="max-height:540px"><table class="tr"><tr><th>지역</th><th>외지인 비율</th><th>최근 달</th><th>외지인 거래</th><th>전체 거래</th></tr>${rows.map(x=>`<tr data-br="${esc(x.k)}" style="cursor:pointer"><td><b>${esc(x.k)}</b></td><td style="font-weight:800;color:#6a5ae0">${x.s.toFixed(1)}%</td><td>${x.last!=null?x.last.toFixed(1)+'%':'-'}</td><td>${Math.round(x.o).toLocaleString()}건</td><td>${Math.round(x.t).toLocaleString()}건</td></tr>`).join('')}</table></div>`,
    '그 지역(시·도) 밖에 사는 사람이 산 아파트 비율이에요. 외지인 비율이 갑자기 오르면 투자 수요가 몰리고 있다는 신호일 수 있어요. 항목: '+esc(outs.join(', ')||'-'))+
    card('외지인 거래 흐름 · '+esc(sel),`<div class="lab-row"><select class="search lab-sel" id="byReg">${Object.keys(B.R).sort().map(k=>`<option ${k===sel?'selected':''}>${esc(k)}</option>`).join('')}</select></div>`+
      lines([{name:'외지인 비율 (%)',pts:mths.slice(-72).map(mm=>[mm,share(sel,mm)]),color:'#6a5ae0'}],{xl:x=>lab(x).slice(0,7),fmt:v=>v.toFixed(0)+'%'})+
      lines(outs.concat(inner).slice(0,5).map((it,i)=>({name:it,pts:mths.slice(-72).map(mm=>[mm,((B.R[sel]||{})[it]||{})[mm]??null]),color:COLORS[i]})),{xl:x=>lab(x).slice(0,7),zero:true,h:220}),
      '출처: '+esc(B.table||'한국부동산원'));
  document.querySelectorAll('[data-br]').forEach(t=>t.onclick=()=>{ LAB.breg=t.dataset.br; renderLab(); }); $('byReg').onchange=e=>{ LAB.breg=e.target.value; renderLab(); }; bindSido();
},
async macro(){
  let m=null; try{ m=await getJSON('/hist/macro.json'); }catch(e){}
  if(!m||!m.series){ $('labBody').innerHTML=card('시장·경제지표','<div class="empty">금리·환율·물가 지표를 받아 오는 중이에요. 미분양·인구이동, 입주·분양, 소득은 옆 탭에서 볼 수 있어요.</div>'); return; }
  LAB.mper=LAB.mper||120; const cut=(()=>{ const t=new Date(); t.setMonth(t.getMonth()-LAB.mper); return String(t.getFullYear())+String(t.getMonth()+1).padStart(2,'0'); })();
  const pick=s=>s.pts.filter(p=>p[0]>=cut);
  const kr=m.series.find(s=>s.id==='IRSTCB01KRM156N'), us=m.series.find(s=>s.id==='FEDFUNDS');
  const head=card('시장·경제지표',`<div class="chips">${[[36,'3년'],[60,'5년'],[120,'10년'],[999,'전체']].map(([v,t])=>`<button class="chip ${v===LAB.mper?'on':''}" data-mp="${v}">${t}</button>`).join('')}</div>`+
    (kr&&us?`<div class="mt">${lines([{name:'한국 기준금리',pts:pick(kr)},{name:'미국 기준금리',pts:pick(us)}],{xl:ymL,fmt:v=>v.toFixed(2)+'%',legend:true})}</div>`:''),'한미 기준금리를 한 그래프에 겹쳐 그렸어요. 아래는 지표별 그래프예요.');
  setTimeout(()=>document.querySelectorAll('[data-mp]').forEach(b=>b.onclick=()=>{ LAB.mper=+b.dataset.mp; renderLab(); }),0);
  $('labBody').innerHTML=head+m.series.map(s=>card(esc(s.name)+(s.unit?` <small style="color:var(--sub);font-weight:500">(${esc(s.unit)})</small>`:''),lines([{name:s.name,pts:pick(s)}],{xl:ymL,fmt:v=>(+v).toLocaleString(undefined,{maximumFractionDigits:2})}),s.note?esc(s.note):'')).join('')+`<p class="lab-note">출처: ${esc(m.source||'')} · 기준 ${esc(m.updated||'')}</p>`;
},
/* ─────────── 흐름·기술적분석 ─────────── */
async flow(){
  const M=RJ.months; const ks=regionKeys().filter(k=>inS(k));
  const pts=ks.map(k=>({k,x:idxChg(k,12),y:idxChg(k,3),y0:(()=>{ const i=RJ.R[k].i; if(i.length<7) return null; const a=i[i.length-7],b=i[i.length-4]; return a?(b/a-1)*100:null; })(),n:RJ.R[k].n.slice(-13,-1).reduce((a,b)=>a+b,0)})).filter(p=>p.x!=null&&p.y!=null&&p.n>=60);
  const phase=p=>p.x>=0?(p.y>=0?'상승':'둔화'):(p.y>=0?'회복':'하락');
  const PC={상승:'#e8364a',둔화:'#ff7a45',하락:'#2f6fd6',회복:'#14a46c'};
  // 산점도
  const W=760,H=420,P=46; const xs=pts.map(p=>p.x),ys=pts.map(p=>p.y);
  const ax=Math.max(1,...xs.map(Math.abs))*1.1, ay=Math.max(.5,...ys.map(Math.abs))*1.1;
  const X=v=>P+(W-P-14)*(v+ax)/(2*ax), Y=v=>H-P-(H-P-14)*(v+ay)/(2*ay);
  let g=`<svg class="lab-svg" viewBox="0 0 ${W} ${H}"><rect x="${X(0)}" y="14" width="${W-14-X(0)}" height="${Y(0)-14}" fill="#e8364a0d"/><rect x="${P}" y="${Y(0)}" width="${X(0)-P}" height="${H-P-Y(0)}" fill="#2f6fd60d"/>
    <line x1="${P}" x2="${W-14}" y1="${Y(0)}" y2="${Y(0)}" stroke="#b8bcc6"/><line x1="${X(0)}" x2="${X(0)}" y1="14" y2="${H-P}" stroke="#b8bcc6"/>
    <text x="${W-20}" y="30" text-anchor="end" font-size="13" font-weight="800" fill="#e8364a">상승</text><text x="${W-20}" y="${H-P-8}" text-anchor="end" font-size="13" font-weight="800" fill="#ff7a45">둔화</text>
    <text x="${P+6}" y="${H-P-8}" font-size="13" font-weight="800" fill="#2f6fd6">하락</text><text x="${P+6}" y="30" font-size="13" font-weight="800" fill="#14a46c">회복</text>
    <text x="${(W+P)/2}" y="${H-12}" text-anchor="middle" font-size="12" fill="#6b7280">← 1년 가격 변동 →</text><text x="14" y="${(H-P)/2}" font-size="12" fill="#6b7280" transform="rotate(-90 14 ${(H-P)/2})" text-anchor="middle">← 최근 3개월 변동 →</text>`;
  const far=new Set([...pts].sort((a,b)=>(b.x*b.x/ax/ax+b.y*b.y/ay/ay)-(a.x*a.x/ax/ax+a.y*a.y/ay/ay)).slice(0,pts.length<=30?99:16).map(p=>p.k));
  pts.forEach(p=>{ const c=PC[phase(p)]; g+=`<g data-rg="${esc(p.k)}" style="cursor:pointer"><circle cx="${X(p.x)}" cy="${Y(p.y)}" r="5" fill="${c}" opacity=".85"><title>${esc(p.k)} 1년 ${pct(p.x)} · 3개월 ${pct(p.y)}</title></circle>${far.has(p.k)?`<text x="${X(p.x)+7}" y="${Y(p.y)+4}" font-size="10.5" fill="#3b4150">${esc(p.k.split(' ').slice(1).join(' '))}</text>`:''}</g>`; });
  g+='</svg>';
  const cnt=Object.fromEntries(['상승','둔화','하락','회복'].map(s=>[s,pts.filter(p=>phase(p)===s).length]));
  const turned=pts.filter(p=>p.y0!=null&&(p.y>=0)!==(p.y0>=0)&&Math.abs(p.y-p.y0)>=0.2).sort((a,b)=>Math.abs(b.y-b.y0)-Math.abs(a.y-a.y0));
  // 서울→경기→인천 파급
  const from=Math.max(0,M.length-120);
  const yoy=k=>{ const i=RJ.R[k].i; return M.slice(from).map((m,j)=>{ const t=from+j; return [m,i[t]&&i[t-12]?(i[t]/i[t-12]-1)*100:null]; }); };
  $('labBody').innerHTML=card('지역 흐름 사분면',`<div class="lab-row">${sidoChips()}</div><div class="lab-kpis">${Object.entries(cnt).map(([k,v])=>`<div><small style="color:${PC[k]};font-weight:800">${k}</small><b>${v}곳</b></div>`).join('')}</div>${g}`,
    '가로는 1년 가격 변동, 세로는 최근 3개월 변동이에요. 오른쪽 위(상승) → 오른쪽 아래(둔화) → 왼쪽 아래(하락) → 왼쪽 위(회복) 순서로 돌면서 시장 국면이 바뀌어요. 점을 누르면 기술적분석으로 이동해요.')+
    card('흐름이 막 바뀐 지역',turned.length?`<div class="lab-tbl"><table class="tr"><tr><th>지역</th><th>직전 3개월</th><th>최근 3개월</th><th>지금 국면</th></tr>${turned.slice(0,20).map(p=>`<tr data-rg="${esc(p.k)}" style="cursor:pointer"><td><b>${esc(p.k)}</b></td><td>${pct(p.y0)}</td><td><b>${pct(p.y)}</b></td><td style="color:${PC[phase(p)]};font-weight:800">${p.y>p.y0?'반등 시작':'꺾임 시작'} · ${phase(p)}</td></tr>`).join('')}</table></div>`:'<div class="empty">최근 방향이 바뀐 지역이 없어요.</div>','3개월 가격 변동의 부호(오름·내림)가 직전 3개월과 달라진 지역이에요.')+
    card('서울 → 경기 → 인천 흐름 (전년 같은 달 대비 변동률)',lines(['서울','경기','인천'].filter(k=>RJ.R[k]).map(k=>({name:k,pts:yoy(k)})),{xl:ymL,fmt:v=>v.toFixed(0)+'%',ref:0}),'서울이 먼저 움직이고 경기·인천이 몇 달 뒤따라오는지 비교해 보세요.');
  bindSido(); document.querySelectorAll('[data-rg]').forEach(t=>t.onclick=()=>{ LAB.reg=t.dataset.rg; LAB.tab='tech'; renderLab(); });
},
async tech(){
  const k=LAB.reg in RJ.R?LAB.reg:'서울', M=RJ.months, R=RJ.R[k], idx=R.i.map(v=>v?v/10:null);
  const ma=(n)=>idx.map((_,t)=>{ if(t<n-1) return null; const w=idx.slice(t-n+1,t+1); return w.every(v=>v)?w.reduce((a,b)=>a+b,0)/n:null; });
  const m6=ma(6),m12=ma(12),m24=ma(24); const L=idx.length-1;
  const per=LAB.period, from=Math.max(0,M.length-per);
  const crosses=[]; for(let t=Math.max(1,from);t<=L;t++){ if(m6[t]&&m24[t]&&m6[t-1]&&m24[t-1]){ if(m6[t-1]<=m24[t-1]&&m6[t]>m24[t]) crosses.push([M[t],'골든크로스']); if(m6[t-1]>=m24[t-1]&&m6[t]<m24[t]) crosses.push([M[t],'데드크로스']); } }
  const order=m6[L]&&m12[L]&&m24[L]?(m6[L]>m12[L]&&m12[L]>m24[L]?['정배열 (상승 추세)','#e8364a']:m6[L]<m12[L]&&m12[L]<m24[L]?['역배열 (하락 추세)','#2f6fd6']:['혼조 (방향 탐색)','#d98a00']):['자료 부족','#8a909b'];
  const dev=m24[L]?(idx[L]/m24[L]-1)*100:null;
  const ch=idx.slice(1).map((v,t)=>v&&idx[t]?v-idx[t]:null).slice(-12).filter(v=>v!=null); const up=ch.filter(v=>v>0).length, rsi=ch.length?Math.round(ch.filter(v=>v>0).reduce((a,b)=>a+b,0)/Math.max(1e-9,ch.reduce((a,b)=>a+Math.abs(b),0))*100):null;
  const n=R.n, v3=n.slice(-4,-1).reduce((a,b)=>a+b,0)/3, v12=n.slice(-13,-1).reduce((a,b)=>a+b,0)/12;
  const sl=(arr)=>M.slice(from).map((m,j)=>[m,arr[from+j]]);
  // 지역 전체 신호표
  const all=regionKeys().filter(r=>inS(r)).map(r=>{ const i=RJ.R[r].i.map(v=>v?v/10:null); const mm=(n,t)=>{ const w=i.slice(t-n+1,t+1); return t>=n-1&&w.every(v=>v)?w.reduce((a,b)=>a+b,0)/n:null; }; const t=i.length-1;
    const a=mm(6,t),b=mm(24,t),a0=mm(6,t-3),b0=mm(24,t-3); if(!a||!b) return null; return {r,gap:(a/b-1)*100,sig:a0&&b0?(a0<=b0&&a>b?'골든크로스':a0>=b0&&a<b?'데드크로스':''):''}; }).filter(Boolean).sort((x,y)=>y.gap-x.gap);
  $('labBody').innerHTML=card('기술적분석 · '+esc(k),`<div class="lab-row">${regionSelect('techReg',k)}${periodChips()}</div>
    <div class="lab-kpis"><div><small>이동평균 배열</small><b style="color:${order[1]}">${order[0]}</b></div><div><small>24개월 평균선 대비</small><b>${dev!=null?pct(dev):'-'}</b></div><div><small>최근 12개월 상승 달</small><b>${up}/${ch.length}개월 · 강도 ${rsi??'-'}</b></div><div><small>거래량 (최근 3개월 / 1년 평균)</small><b>${v12?Math.round(v3/v12*100)+'%':'-'}</b></div></div>
    ${lines([{name:'가격지수',pts:sl(idx),w:2.6,color:'#1b1d22'},{name:'6개월 평균',pts:sl(m6),color:'#e8364a'},{name:'12개월 평균',pts:sl(m12),color:'#d98a00'},{name:'24개월 평균',pts:sl(m24),color:'#2f6fd6',dash:1}],{xl:ymL,fmt:v=>v.toFixed(0)})}
    <span class="label" style="margin-top:10px;display:block">월별 거래량</span>${lines([{name:'거래량',pts:sl(n),color:'#8a909b'}],{xl:ymL,zero:true,h:150})}`,
    '손품 가격지수에 6·12·24개월 이동평균선을 겹쳤어요. 짧은 선이 긴 선 위로 올라가면 골든크로스(상승 전환 신호), 아래로 내려가면 데드크로스예요. 강도는 최근 12개월 오른 폭 ÷ 전체 움직임 폭(0~100, 50 위면 오름세 우세)이에요. 투자 판단의 참고용이에요.')+
    card('크로스 발생 기록',crosses.length?`<div class="chips">${crosses.reverse().map(([m,t])=>`<span class="tag2 ${t==='골든크로스'?'red':''}">${ymL(m)} ${t}</span>`).join('')}</div>`:'<div class="empty">이 기간에는 크로스가 없었어요.</div>')+
    card('지역별 추세 신호',`${sidoChips()}<div class="lab-tbl mt" style="max-height:520px"><table class="tr"><tr><th>지역</th><th>6개월선 − 24개월선</th><th>최근 3개월 신호</th></tr>${all.map(x=>`<tr data-tr="${esc(x.r)}" style="cursor:pointer"><td><b>${esc(x.r)}</b></td><td style="color:${x.gap>=0?'#e8364a':'#2f6fd6'};font-weight:800">${pct(x.gap)}</td><td>${x.sig?`<span class="tag2 ${x.sig==='골든크로스'?'red':''}">${x.sig}</span>`:''}</td></tr>`).join('')}</table></div>`);
  $('techReg').onchange=e=>{ LAB.reg=e.target.value; renderLab(); }; bindPeriod(); bindSido();
  document.querySelectorAll('[data-tr]').forEach(t=>t.onclick=()=>{ LAB.reg=t.dataset.tr; renderLab(); window.scrollTo(0,0); });
},
async dmap(){
  const MET=[['c1','1년 가격 변동'],['c3','3년 가격 변동'],['ppa','평당 가격'],['jr','전세가율'],['vol','거래량 증감'],['drop','고점 대비']];
  LAB.met=LAB.met||'c1'; const M=RJ.months, end=M.length-1;
  const drops={}; CX.forEach(c=>{ const s=sum(c); if(s&&s.drop!=null) (drops[regOf(c)]=drops[regOf(c)]||[]).push(s.drop); });
  const medv=a=>{ const s=[...a].sort((x,y)=>x-y); return s.length?s[Math.floor(s.length/2)]:null; };
  const val=k=>{ const r=RJ.R[k]; switch(LAB.met){
    case 'c1': return idxChg(k,12); case 'c3': return idxChg(k,36);
    case 'ppa': { const v=recentAvg(r.p,12); return v?py(v):null; }
    case 'jr': { const q=Object.values(r.jr||{}); return q.length?q[q.length-1]/10:null; }
    case 'vol': { const a=r.n.slice(end-3,end).reduce((x,y)=>x+y,0), b=r.n.slice(end-15,end-12).reduce((x,y)=>x+y,0); return b>=20?(a/b-1)*100:null; }
    case 'drop': return drops[k]&&drops[k].length>=3?medv(drops[k]):null; } };
  const isPct=LAB.met!=='ppa'&&LAB.met!=='jr';
  const f=v=>LAB.met==='ppa'?Math.round(v).toLocaleString()+'만':LAB.met==='jr'?Math.round(v)+'%':pct(v);
  const rows=regionKeys().filter(k=>inS(k)).map(k=>({k,v:val(k)})).filter(x=>x.v!=null&&isFinite(x.v)).sort((a,b)=>b.v-a.v);
  const vs=rows.map(r=>r.v).sort((a,b)=>a-b), q=p=>vs[Math.min(vs.length-1,Math.floor(p*vs.length))];
  const PAL=['#2f6fd6','#7aa7ec','#c9ccd4','#ff9a7a','#e8364a'];
  const cut=isPct&&LAB.met!=='drop'?[-10,-2,2,10]:[q(.2),q(.4),q(.6),q(.8)];
  const colr=v=>PAL[cut.filter(c=>v>c).length];
  $('labBody').innerHTML=card('데이터맵',`<div class="lab-row"><div class="chips">${MET.map(([k,t])=>`<button class="chip ${k===LAB.met?'on':''}" data-met="${k}">${t}</button>`).join('')}</div>${sidoChips()}</div>
    <div class="lab-2"><div>${mapBox(480)}</div><div class="lab-tbl" style="max-height:500px">${bars(rows.map(x=>({k:x.k,v:x.v,c:colr(x.v)})),{fmt:f})}</div></div>`,
    {c1:'손품 가격지수 기준 최근 12개월 변동이에요.',c3:'손품 가격지수 기준 최근 36개월 변동이에요.',ppa:'최근 12개월 ㎡당 중위 거래가를 평당으로 바꿨어요.',jr:'최근 분기 단지별 전세가율의 중앙값이에요.',vol:'직전 3개월 거래량을 1년 전 같은 기간과 비교했어요.',drop:'지역 안 단지들의 실거래 최고가 대비 지금 가격의 중앙값이에요.'}[LAB.met]+' 원을 누르면 그 지역 기술적분석으로 이동해요.');
  document.querySelectorAll('[data-met]').forEach(b=>b.onclick=()=>{ LAB.met=b.dataset.met; renderLab(); }); bindSido();
  const C=regionCenters();
  const leg=[`~${f(cut[0])}`,`${f(cut[0])}~${f(cut[1])}`,`${f(cut[1])}~${f(cut[2])}`,`${f(cut[2])}~${f(cut[3])}`,`${f(cut[3])}~`].map((t,i)=>`<span><i style="background:${PAL[i]}"></i>${t}</span>`).join('');
  const vmap=Object.fromEntries(rows.map(r=>[r.k,r.v]));
  const ok=await drawPolys(vmap,colr,v=>f(v).replace('.0',''),leg,k=>{ LAB.reg=k in RJ.R?k:LAB.reg; LAB.tab='tech'; renderLab(); });
  if(!ok) drawDots(rows.filter(r=>C[r.k]).map(r=>({lat:C[r.k][0],lng:C[r.k][1],r:17,color:colr(r.v),label:f(r.v).replace('.0',''),title:r.k+' '+f(r.v),onclick:()=>{ LAB.reg=r.k; LAB.tab='tech'; renderLab(); }})),leg);
},
};

async function drawCxLines(id,ids,withJ){
  const el=$(id); if(!el) return; if(!ids.length){ el.innerHTML='<div class="empty">단지를 골라 주세요.</div>'; return; }
  const per=LAB.period; const ds=await Promise.all(ids.map(async i=>{ const c=CX[i]; const d=(await loadCx(regOf(c)))[i]; return {c,d}; }));
  if(!$(id)) return; const minYm=(()=>{ const t=new Date(); t.setMonth(t.getMonth()-per); return String(t.getFullYear()).slice(2)+String(t.getMonth()+1).padStart(2,'0'); })();
  const ser=[]; ds.forEach(({c,d},i)=>{ if(!d) return; ser.push({name:c.name,pts:d.s.filter(x=>x[0]>=minYm),color:COLORS[i]}); if(withJ&&d.j&&d.j.length) ser.push({name:c.name+' 전세',pts:d.j.filter(x=>x[0]>=minYm),color:COLORS[i],dash:true,w:1.6}); });
  el.innerHTML=`<div class="lab-row">${periodChips()}</div>`+lines(ser,{xl:ymL,fmt:fmtS,legend:true}); bindPeriod(()=>drawCxLines(id,ids,withJ));
}
function periodChips(){ return `<div class="chips">${[[36,'3년'],[60,'5년'],[999,'전체']].map(([v,t])=>`<button class="chip ${v===LAB.period?'on':''}" data-per="${v}">${t}</button>`).join('')}</div>`; }
function bindPeriod(cb){ document.querySelectorAll('[data-per]').forEach(b=>b.onclick=()=>{ LAB.period=+b.dataset.per; cb?cb():renderLab(); }); }
function bindRegs(){ document.querySelectorAll('[data-rr]').forEach(b=>b.onclick=()=>{ LAB.regs=LAB.regs.filter(x=>x!==b.dataset.rr); renderLab(); });
  const a=$('addReg'); if(a){ a.insertAdjacentHTML('afterbegin','<option value="" selected>+ 지역 추가</option>'); a.value=''; a.onchange=e=>{ if(e.target.value){ LAB.regs=[...LAB.regs.filter(x=>x!==e.target.value),e.target.value].slice(-(LAB.tab==='rcmp'?4:5)); renderLab(); } }; } }

/* 단지 화면에서 쓰는 장기 차트·비교 담기 */
window.labDetail=async function(c){
  const el=$('labLong'); if(!el||location.protocol==='file:') return;
  try{ await loadBase(); const sc=$('labScope'); if(sc) sc.textContent=RJ&&RJ.R&&RJ.R['전국']?'전국':'수도권(지방 분석 자료는 모으는 중)'; }catch(e){ el.innerHTML=''; return; }
  const d=(await loadCx(regOf(c)))[c.id], s=sum(c); if(!$('labLong')) return;
  if(!d||!d.s.length){ el.innerHTML=''; return; }
  el.innerHTML=`<div class="card mt"><div class="sec-title"><span class="bar"></span>2015년부터 시세 흐름 <span style="color:var(--sub);font-size:13px;font-weight:600">${c.band}㎡ 대표 면적</span><span class="more" id="toCmp">비교에 담기 ›</span></div>
    ${s?`<div class="lab-kpis"><div><span class="label">역대 최고 (월 중위)</span><b>${fmtS(s.peak)}</b><small>${ymL(s.peakYm)}</small></div><div><span class="label">최근 6개월</span><b>${fmtS(s.last)}</b><small>${s.drop!=null?'고점 대비 '+pct(s.drop):''}</small></div><div><span class="label">전세가율</span><b>${s.jr?Math.round(s.jr*100)+'%':'-'}</b><small>${s.jr?'전세 약 '+fmtS(s.last*s.jr):''}</small></div><div><span class="label">평당 (최근 1년)</span><b>${s.ppa?py(s.ppa).toLocaleString()+'만':'-'}</b></div></div>`:''}
    ${lines([{name:'매매 중위가',pts:d.s},...(d.j&&d.j.length?[{name:'전세 중위 보증금',pts:d.j,color:'#3ddc97'}]:[])],{xl:ymL,fmt:fmtS,legend:true})}</div>`;
  if(d.a&&Object.keys(d.a).length>1){
    const ar=Object.entries(d.a).map(([a,sr])=>{ const vs=sr.map(x=>x[1]); const pk=Math.max(...vs); const rec=sr.slice(-6).map(x=>x[1]).sort((x,y)=>x-y); const lv=rec[Math.floor(rec.length/2)]; return {a:+a,sr,pk,pkm:sr[vs.indexOf(pk)][0],lv,lm:sr[sr.length-1][0],n:sr.length}; }).sort((x,y)=>x.a-y.a);
    el.insertAdjacentHTML('beforeend',`<div class="card mt"><div class="sec-title"><span class="bar"></span>평형별 전수 분석</div><div class="lab-tbl"><table class="tr"><tr><th>전용면적</th><th>최근 거래 (중위)</th><th>역대 최고</th><th>고점 대비</th><th>거래한 달</th></tr>${ar.map(x=>`<tr><td><b>${x.a}㎡</b> <small style="color:var(--sub)">약 ${Math.round(x.a*1.33/3.3058)}평형</small></td><td>${fmtS(x.lv)}<br><small style="color:var(--sub)">${ymL(x.lm)}까지</small></td><td>${fmtS(x.pk)}<br><small style="color:var(--sub)">${ymL(x.pkm)}</small></td><td style="font-weight:800;color:${x.lv>=x.pk*0.99?'#14a46c':'#2f6fd6'}">${pct((x.lv/x.pk-1)*100)}</td><td>${x.n}개월</td></tr>`).join('')}</table></div>${lines(ar.map((x,i)=>({name:x.a+'㎡',pts:x.sr,color:COLORS[i%COLORS.length]})),{xl:ymL,fmt:fmtS,legend:true})}<p class="lab-note">이 단지에서 거래된 면적마다 월별 중위 거래가를 따로 모았어요. 거래가 10건 넘는 면적만 보여 줘요.</p></div>`);
  }
  $('toCmp').onclick=()=>{ S.cmp=[...(S.cmp||[]).filter(x=>x!==c.id),c.id].slice(-5); save(); LAB.tab='cmp'; go('lab'); };
};
// index.html 이 먼저 화면을 열었으면 여기서 이어 그립니다
if(typeof cur!=='undefined'){ if(cur==='lab') renderLab(); if(cur==='detail'&&typeof curCx!=='undefined'&&CX[curCx]) window.labDetail(CX[curCx]); }
})();
