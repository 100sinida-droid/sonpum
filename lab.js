/* 손품협회 분석실 — 장기 실거래 데이터(hist/)로 그리는 아파트·지역·전세 분석 화면
   index.html 의 전역(CX, S, save, esc, fmt, fmtS, $, openCx, track, toast)을 그대로 씁니다. */
(function(){
const LAB={tab:'peak',regs:['수도권','서울','경기','인천'],reg:'서울',sido:'전체',period:60,sort:'drop',mapOn:true};
let RJ=null, CS=null; const CXF={};
const BUNDLES=[
  ['아파트분석',[['peak','최고가 대비'],['leader','대장 아파트'],['tier','급지표'],['cmp','관심단지 비교']]],
  ['지역분석·비교',[['index','가격지수'],['volume','거래량 증감'],['rcmp','지역 비교'],['agesize','년식·평형 흐름'],['season','거래 성수기']]],
  ['전세',[['jr','전세가율'],['jtrend','매매·전세 추이'],['gap','갭 작은 단지']]],
  ['시장·경제지표',[['macro','시장 지표']]],
];
const COLORS=['#ff4d5e','#8b7cf0','#3ddc97','#ffc94d','#4dc3ff','#ff8a65'];
const pct=v=>(v>=0?'+':'')+v.toFixed(1)+'%';
const py=v=>Math.round(v*3.3058);              // ㎡당 만원 → 평당 만원
const slug=k=>k.replace(/ /g,'-');
const guOf=c=>c.loc.split(' ').filter(w=>/[시군구]$/.test(w)&&!/\d가$/.test(w)).join(' ');
const regOf=c=>c.sido+' '+guOf(c);
const ymL=m=>(m.length===4?'20'+m.slice(0,2)+'.'+m.slice(2):m.slice(0,4)+'.'+m.slice(4));

async function getJSON(u){ const r=await fetch(u,{cache:'no-cache'}); if(!r.ok) throw new Error(r.status===404?'아직 분석 데이터가 만들어지지 않았어요.':'불러오기 실패 '+r.status); return r.json(); }
async function loadBase(){ if(!RJ) RJ=await getJSON('/hist/regions.json'); if(!CS) CS=await getJSON('/hist/cxsum.json'); }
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
  for(let k=0;k<=4;k++){ const v=mn+(mx-mn)*k/4; g+=`<line x1="${P}" x2="${W-14}" y1="${Y(v)}" y2="${Y(v)}" stroke="#2a2a35"/><text x="${P-6}" y="${Y(v)+4}" fill="#6b6b7b" font-size="10.5" text-anchor="end">${f(v)}</text>`; }
  const step=Math.max(1,Math.ceil(labels.length/8)); labels.forEach((l,i)=>{ if(i%step===0||(i===labels.length-1&&i%step>=step/2)) g+=`<text x="${X(i)}" y="${H-8}" fill="#6b6b7b" font-size="10.5" text-anchor="middle">${esc(opt.xl?opt.xl(l):l)}</text>`; });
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
function regionSelect(id,val,withSido=true){ const ks=regionKeys(); return `<select class="search lab-sel" id="${id}">${withSido?['수도권','서울','경기','인천'].map(k=>`<option ${k===val?'selected':''}>${k}</option>`).join(''):''}${ks.map(k=>`<option ${k===val?'selected':''}>${esc(k)}</option>`).join('')}</select>`; }
function sidoChips(){ return `<div class="chips">${['전체','서울','경기','인천'].map(s=>`<button class="chip ${s===LAB.sido?'on':''}" data-sido="${s}">${s}</button>`).join('')}</div>`; }
function bindSido(){ document.querySelectorAll('[data-sido]').forEach(b=>b.onclick=()=>{ LAB.sido=b.dataset.sido; renderLab(); }); }
function card(title,body,note){ return `<div class="card mt"><div class="sec-title"><span class="bar"></span>${title}</div>${body}${note?`<p class="lab-note">${note}</p>`:''}</div>`; }
function cxRow(c,cells){ return `<tr data-cx="${c.id}" style="cursor:pointer"><td><b>${esc(c.name)}</b><br><small style="color:var(--sub)">${c.sido} ${esc(guOf(c))} · ${c.built}년 · ${c.band}㎡</small></td>${cells}</tr>`; }

/* ── 지도 (카카오) ── */
let LMAP=null, LMK=[];
function withKakao(cb){ if(window.kakao&&kakao.maps&&kakao.maps.Map) return kakao.maps.load?kakao.maps.load(cb):cb();
  const key=(window.KAKAO_KEY||'').trim(); if(!key) return;
  const sc=document.createElement('script'); sc.src='https://dapi.kakao.com/v2/maps/sdk.js?appkey='+encodeURIComponent(key)+'&autoload=false&libraries=clusterer'; sc.onload=()=>kakao.maps.load(cb); document.head.appendChild(sc); }
function drawDots(points,legend){ // points: [{lat,lng,color,r,title,html,cx}]
  const el=$('labMap'); if(!el) return; $('labLegend').innerHTML=legend||'';
  withKakao(()=>{ if(!$('labMap')) return;
    if(!LMAP||LMAP.__el!==$('labMap')){ LMAP=new kakao.maps.Map($('labMap'),{center:new kakao.maps.LatLng(37.45,126.95),level:10}); LMAP.__el=$('labMap'); LMAP.addControl(new kakao.maps.ZoomControl(),kakao.maps.ControlPosition.RIGHT); }
    LMK.forEach(m=>m.setMap(null)); LMK=[];
    points.forEach(p=>{ const d=document.createElement('div'); d.className='lab-dot'+(p.label?' lbl':''); d.style.cssText=`background:${p.color};width:${p.r*2}px;height:${p.r*2}px`; if(p.label) d.innerHTML=`<span>${esc(p.label)}</span>`; d.title=p.title||'';
      if(p.cx!=null) d.onclick=()=>openCx(p.cx); else if(p.onclick) d.onclick=p.onclick;
      const o=new kakao.maps.CustomOverlay({position:new kakao.maps.LatLng(p.lat,p.lng),content:d,xAnchor:.5,yAnchor:.5,zIndex:p.z||1}); o.setMap(LMAP); LMK.push(o); });
    setTimeout(()=>LMAP.relayout(),50); });
}
function mapBox(h=420){ return (window.KAKAO_KEY?`<div id="labMap" class="lab-map" style="height:${h}px"></div>`:'')+`<div id="labLegend" class="lab-lg" style="margin-top:8px"></div>`; }
function regionCenters(){ const g={}; CX.forEach(c=>{ if(!c.geo) return; const k=regOf(c); (g[k]=g[k]||[]).push(c.geo); });
  return Object.fromEntries(Object.entries(g).map(([k,a])=>[k,[a.reduce((s,x)=>s+x[0],0)/a.length,a.reduce((s,x)=>s+x[1],0)/a.length]])); }

/* ── 화면 틀 ── */
window.renderLab=async function(){
  const box=$('lab'); if(!box) return;
  const tabs=BUNDLES.map(([b,ts])=>`<div class="lab-bundle"><span>${b}</span><div class="chips">${ts.map(([k,t])=>`<button class="chip ${k===LAB.tab?'on':''}" data-lt="${k}">${t}</button>`).join('')}</div></div>`).join('');
  box.innerHTML=`<div class="card"><div class="lab-head"><div><div class="sec-title" style="margin:0"><span class="bar"></span>손품 분석실</div><small style="color:var(--sub)">국토교통부 실거래가 2015년~ 서울·경기·인천 아파트 매매·전세 <span id="labUp"></span></small></div></div>${tabs}</div><div id="labBody"><div class="empty" style="padding:40px">분석 자료를 불러오는 중…</div></div>`;
  box.querySelectorAll('[data-lt]').forEach(b=>b.onclick=()=>{ LAB.tab=b.dataset.lt; track('lab',LAB.tab); renderLab(); });
  if(location.protocol==='file:'){ $('labBody').innerHTML='<div class="card mt"><div class="empty">분석실은 사이트를 올린 뒤(https 주소)에서 열려요.</div></div>'; return; }
  try{ await loadBase(); }catch(e){ $('labBody').innerHTML=`<div class="card mt"><div class="empty">${esc(e.message)}<br><small>장기 분석 자료는 매주 일요일 새벽에 새로 만들어져요.</small></div></div>`; return; }
  $('labUp').textContent='· 자료 기준 '+RJ.updated;
  try{ await (VIEWS[LAB.tab]||VIEWS.peak)(); }catch(e){ console.error(e); $('labBody').innerHTML=`<div class="card mt"><div class="empty">화면을 그리다 문제가 생겼어요: ${esc(e.message)}</div></div>`; }
};

const VIEWS={
/* ─────────── 아파트분석 ─────────── */
async peak(){
  const list=CX.filter(c=>LAB.sido==='전체'||c.sido===LAB.sido).map(c=>({c,s:sum(c)})).filter(x=>x.s&&x.s.drop!=null&&x.s.peak);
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
  let rows=Object.entries(byReg).filter(([k])=>LAB.sido==='전체'||k.startsWith(LAB.sido)).sort((a,b)=>b[1].s.ppa-a[1].s.ppa);
  LAB.lsel=(LAB.lsel||rows.slice(0,4).map(r=>r[1].c.id)).filter(id=>CS.c[id]);
  $('labBody').innerHTML=card('지역별 대장 아파트',`${sidoChips()}<div class="lab-tbl mt"><table class="tr"><tr><th></th><th>지역</th><th>대장 단지</th><th>평당 (최근 1년)</th><th>최근 6개월</th><th>고점 대비</th></tr>${rows.map(([k,{c,s}])=>`<tr><td><input type="checkbox" data-ls="${c.id}" ${LAB.lsel.includes(c.id)?'checked':''}></td><td>${esc(k)}</td><td data-cx="${c.id}" style="cursor:pointer"><b>${esc(c.name)}</b><br><small style="color:var(--sub)">${c.band}㎡ · ${c.built}년</small></td><td><b>${py(s.ppa).toLocaleString()}만</b></td><td>${fmtS(s.last)}</td><td>${s.drop!=null?pct(s.drop):'-'}</td></tr>`).join('')}</table></div>`,
    '지역마다 최근 1년 ㎡당 거래가가 가장 높은 단지(1년 거래 8건 이상)를 대장으로 뽑았어요. 체크한 단지(최대 5곳)를 아래 그래프에서 비교해요.')+
    card('대장 아파트 시세 흐름 (대표 면적 월별 중위가)','<div id="leaderChart"><div class="empty">불러오는 중…</div></div>');
  bindSido();
  document.querySelectorAll('[data-ls]').forEach(b=>b.onchange=()=>{ const id=+b.dataset.ls; LAB.lsel=b.checked?[...LAB.lsel,id].slice(-5):LAB.lsel.filter(x=>x!==id); drawCxLines('leaderChart',LAB.lsel); });
  drawCxLines('leaderChart',LAB.lsel);
},
async tier(){
  const ks=regionKeys().filter(k=>LAB.sido==='전체'||k.startsWith(LAB.sido));
  const rows=ks.map(k=>{ const r=RJ.R[k]; return {k,p:recentAvg(r.p,12),n:r.n.slice(-12).reduce((a,b)=>a+b,0),c1:idxChg(k,12),c3:idxChg(k,36)}; }).filter(x=>x.p).sort((a,b)=>b.p-a.p);
  const tiers=['1급지','2급지','3급지','4급지','5급지']; const tierOf=i=>tiers[Math.min(4,Math.floor(i/rows.length*5))];
  $('labBody').innerHTML=card('수도권 아파트 급지표',`${sidoChips()}<div class="lab-tbl mt"><table class="tr"><tr><th>급지</th><th>지역</th><th>평당 중위가 (최근 1년)</th><th>1년 변동</th><th>3년 변동</th><th>1년 거래</th></tr>${rows.map((x,i)=>`<tr data-rg="${esc(x.k)}" style="cursor:pointer"><td><span class="tag2 ${i/rows.length<.2?'red':''}">${tierOf(i)}</span></td><td><b>${esc(x.k)}</b></td><td><b>${py(x.p).toLocaleString()}만</b></td><td>${x.c1!=null?pct(x.c1):'-'}</td><td>${x.c3!=null?pct(x.c3):'-'}</td><td>${x.n.toLocaleString()}건</td></tr>`).join('')}</table></div>`,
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
  const per=LAB.period, M=RJ.months, from=Math.max(0,M.length-per);
  const keys=LAB.regs.filter(k=>RJ.R[k]);
  const ser=keys.map((k,i)=>({name:k,pts:M.slice(from).map((m,j)=>[m,RJ.R[k].i[from+j]?RJ.R[k].i[from+j]/10:null])}));
  // 기간 시작=100 으로 다시 맞추기
  ser.forEach(s=>{ const b=s.pts.find(p=>p[1])?.[1]; if(b) s.pts=s.pts.map(([m,v])=>[m,v?v/b*100:null]); });
  const ranks=regionKeys().map(k=>({k,v:idxChg(k,12)})).filter(x=>x.v!=null).sort((a,b)=>b.v-a.v);
  $('labBody').innerHTML=card('손품 아파트 가격지수',`<div class="lab-row">${periodChips()}<div class="chips">${keys.map((k,i)=>`<button class="chip on" data-rr="${esc(k)}" style="background:${COLORS[i]};border-color:${COLORS[i]}">${esc(k)} ✕</button>`).join('')}</div>${regionSelect('addReg','',true)}</div>
    ${lines(ser,{xl:ymL,fmt:v=>v.toFixed(0),ref:100})}`,'같은 단지의 전월 대비 거래가 비율을 모아 이어 붙인 지수예요(기간 첫 달=100). 3개월 이동평균으로 다듬었어요.')+
    card('최근 1년 가격지수 변동 순위',bars(ranks.map(x=>({k:x.k,v:x.v,c:x.v>=0?'#ff4d5e':'#4dc3ff'})),{fmt:pct}));
  bindRegs(); bindPeriod();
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
  const stat=k=>{ const r=RJ.R[k]; const cxs=CX.filter(c=>k.includes(' ')?regOf(c)===k:k==='수도권'||c.sido===k).map(sum).filter(s=>s&&s.drop!=null);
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
  const list=CX.filter(c=>LAB.sido==='전체'||c.sido===LAB.sido).map(c=>({c,s:sum(c)})).filter(x=>x.s&&x.s.jr&&x.s.jr>0.2&&x.s.jr<1.1);
  const col=j=>j>=.8?'#ff4d5e':j>=.7?'#ff8a65':j>=.6?'#ffc94d':j>=.5?'#3ddc97':'#4dc3ff';
  const rr=regionKeys().filter(k=>LAB.sido==='전체'||k.startsWith(LAB.sido)).map(k=>{ const q=Object.entries(RJ.R[k].jr||{}); return q.length?{k,v:q[q.length-1][1]/10}:null; }).filter(Boolean).sort((a,b)=>b.v-a.v);
  $('labBody').innerHTML=card('전세가율 지도 (단지별)',`${sidoChips()}<div class="lab-2 mt"><div>${mapBox()}</div><div class="lab-tbl" style="max-height:440px"><span class="label">지역별 전세가율 (최근 분기, 단지 중앙값)</span>${bars(rr.map(x=>({k:x.k,v:x.v,c:col(x.v/100)})),{fmt:v=>v.toFixed(0)+'%'})}</div></div>`,
    '대표 면적의 최근 6개월 전세 보증금 중위값 ÷ 매매 중위값이에요. 전세가율이 높을수록 매매가와 전세가 차이(갭)가 작아요. 80% 이상은 깡통전세 위험도 함께 살펴보세요.')+
    card('전세가율 높은 단지',`<div class="lab-tbl"><table class="tr"><tr><th>단지</th><th>매매 (6개월)</th><th>전세 추정</th><th>전세가율</th></tr>${[...list].sort((a,b)=>b.s.jr-a.s.jr).slice(0,40).map(({c,s})=>cxRow(c,`<td>${fmtS(s.last)}</td><td>${fmtS(s.last*s.jr)}</td><td style="color:${col(s.jr)};font-weight:800">${Math.round(s.jr*100)}%</td>`)).join('')}</table></div>`);
  bindSido();
  drawDots(list.filter(x=>x.c.geo).map(({c,s})=>({lat:c.geo[0],lng:c.geo[1],color:col(s.jr),r:4,title:`${c.name} 전세가율 ${Math.round(s.jr*100)}%`,cx:c.id})),
    [['80% 이상','#ff4d5e'],['70~80%','#ff8a65'],['60~70%','#ffc94d'],['50~60%','#3ddc97'],['50% 미만','#4dc3ff']].map(([t,c])=>`<span><i style="background:${c}"></i>${t}</span>`).join(''));
},
async jtrend(){
  const k=LAB.reg in RJ.R?LAB.reg:'서울'; const q=Object.entries(RJ.R[k].jr||{});
  LAB.jcx=LAB.jcx!=null&&CX[LAB.jcx]?LAB.jcx:(S.cmp&&S.cmp[0]!=null?S.cmp[0]:CX.findIndex(c=>c.sido===k.split(' ')[0]||k==='수도권'));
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
  const list=CX.filter(c=>LAB.sido==='전체'||c.sido===LAB.sido).map(c=>({c,s:sum(c)})).filter(x=>x.s&&x.s.jr&&x.s.last&&x.s.jr<1).map(x=>({...x,gap:x.s.last*(1-x.s.jr)}));
  const caps=[[0,'전체'],[10000,'1억 이하'],[20000,'2억 이하'],[30000,'3억 이하'],[50000,'5억 이하']]; LAB.cap=LAB.cap||0;
  const f=list.filter(x=>!LAB.cap||x.gap<=LAB.cap).sort((a,b)=>a.gap-b.gap).slice(0,60);
  $('labBody').innerHTML=card('갭 작은 단지 (매매 − 전세)',`<div class="lab-row">${sidoChips()}<div class="chips">${caps.map(([v,t])=>`<button class="chip ${v===LAB.cap?'on':''}" data-cap="${v}">${t}</button>`).join('')}</div></div>
    <div class="lab-tbl mt"><table class="tr"><tr><th>단지</th><th>매매 (6개월)</th><th>전세 추정</th><th>갭</th><th>전세가율</th></tr>${f.map(({c,s,gap})=>cxRow(c,`<td>${fmtS(s.last)}</td><td>${fmtS(s.last*s.jr)}</td><td><b>${fmtS(gap)}</b></td><td>${Math.round(s.jr*100)}%</td>`)).join('')||'<tr><td colspan="5" class="empty">조건에 맞는 단지가 없어요.</td></tr>'}</table></div>`,
    '대표 면적 기준 추정치예요. 실제 매물 호가·전세 시세와 다르니 참고만 하세요. 투자 권유가 아닙니다.');
  bindSido(); document.querySelectorAll('[data-cap]').forEach(b=>b.onclick=()=>{ LAB.cap=+b.dataset.cap; renderLab(); });
},
/* ─────────── 시장·경제지표 ─────────── */
async macro(){
  let m=null; try{ m=await getJSON('/hist/macro.json'); }catch(e){}
  if(!m||!m.series){ $('labBody').innerHTML=card('시장·경제지표','<div class="empty">기준금리·주택담보대출 금리·미분양·인구 이동 같은 지표는 준비 중이에요.</div>'); return; }
  LAB.mper=LAB.mper||120; const cut=(()=>{ const t=new Date(); t.setMonth(t.getMonth()-LAB.mper); return String(t.getFullYear())+String(t.getMonth()+1).padStart(2,'0'); })();
  const pick=s=>s.pts.filter(p=>p[0]>=cut);
  const kr=m.series.find(s=>s.id==='IRSTCB01KRM156N'), us=m.series.find(s=>s.id==='FEDFUNDS');
  const head=card('시장·경제지표',`<div class="chips">${[[36,'3년'],[60,'5년'],[120,'10년'],[999,'전체']].map(([v,t])=>`<button class="chip ${v===LAB.mper?'on':''}" data-mp="${v}">${t}</button>`).join('')}</div>`+
    (kr&&us?`<div class="mt">${lines([{name:'한국 기준금리',pts:pick(kr)},{name:'미국 기준금리',pts:pick(us)}],{xl:ymL,fmt:v=>v.toFixed(2)+'%',legend:true})}</div>`:''),'한미 기준금리를 한 그래프에 겹쳐 그렸어요. 아래는 지표별 그래프예요.');
  setTimeout(()=>document.querySelectorAll('[data-mp]').forEach(b=>b.onclick=()=>{ LAB.mper=+b.dataset.mp; renderLab(); }),0);
  $('labBody').innerHTML=head+m.series.map(s=>card(esc(s.name)+(s.unit?` <small style="color:var(--sub);font-weight:500">(${esc(s.unit)})</small>`:''),lines([{name:s.name,pts:pick(s)}],{xl:ymL,fmt:v=>(+v).toLocaleString(undefined,{maximumFractionDigits:2})}),s.note?esc(s.note):'')).join('')+`<p class="lab-note">출처: ${esc(m.source||'')} · 기준 ${esc(m.updated||'')}</p>`;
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
  try{ await loadBase(); }catch(e){ el.innerHTML=''; return; }
  const d=(await loadCx(regOf(c)))[c.id], s=sum(c); if(!$('labLong')) return;
  if(!d||!d.s.length){ el.innerHTML=''; return; }
  el.innerHTML=`<div class="card mt"><div class="sec-title"><span class="bar"></span>2015년부터 시세 흐름 <span style="color:var(--sub);font-size:13px;font-weight:600">${c.band}㎡ 대표 면적</span><span class="more" id="toCmp">비교에 담기 ›</span></div>
    ${s?`<div class="lab-kpis"><div><span class="label">역대 최고 (월 중위)</span><b>${fmtS(s.peak)}</b><small>${ymL(s.peakYm)}</small></div><div><span class="label">최근 6개월</span><b>${fmtS(s.last)}</b><small>${s.drop!=null?'고점 대비 '+pct(s.drop):''}</small></div><div><span class="label">전세가율</span><b>${s.jr?Math.round(s.jr*100)+'%':'-'}</b><small>${s.jr?'전세 약 '+fmtS(s.last*s.jr):''}</small></div><div><span class="label">평당 (최근 1년)</span><b>${s.ppa?py(s.ppa).toLocaleString()+'만':'-'}</b></div></div>`:''}
    ${lines([{name:'매매 중위가',pts:d.s},...(d.j&&d.j.length?[{name:'전세 중위 보증금',pts:d.j,color:'#3ddc97'}]:[])],{xl:ymL,fmt:fmtS,legend:true})}</div>`;
  $('toCmp').onclick=()=>{ S.cmp=[...(S.cmp||[]).filter(x=>x!==c.id),c.id].slice(-5); save(); LAB.tab='cmp'; go('lab'); };
};
// index.html 이 먼저 화면을 열었으면 여기서 이어 그립니다
if(typeof cur!=='undefined'){ if(cur==='lab') renderLab(); if(cur==='detail'&&typeof curCx!=='undefined'&&CX[curCx]) window.labDetail(CX[curCx]); }
})();
