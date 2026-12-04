/* 손품협회 분석실 — 장기 실거래 데이터(hist/)로 그리는 아파트·지역·전세 분석 화면
   index.html 의 전역(CX, S, save, esc, fmt, fmtS, $, openCx, track, toast)을 그대로 씁니다. */
(function(){
const LAB={tab:(()=>{ try{ const t=new URLSearchParams(location.search).get('t'); if(t) return t; }catch(e){} return window.__LABTAB||'signal'; })(),regs:['수도권','서울','경기','인천'],reg:'서울',sido:'전체',period:60,sort:'drop',mapOn:true};
let RJ=null, CS=null; const CXF={};
const SIDO_ORDER=['서울','경기','인천','부산','대구','광주','대전','울산','세종','강원','충북','충남','전북','전남','경북','경남','제주'], CAP=['서울','경기','인천'];
const topMatch=(sd,t)=>t==='전체'||t==='전국'||sd===t||(t==='수도권'&&CAP.includes(sd))||(t==='지방'&&!CAP.includes(sd));
const inS=x=>{ const k=String(x), sd=k.split(' ')[0]; if(!topMatch(sd,LAB.sido)) return false; if(LAB.gu&&k.includes(' ')) return k.slice(sd.length+1)===LAB.gu; return true; };
const dongOf=c=>{ const w=c.loc.split(' '), g=guOf(c).split(' ').filter(Boolean); return w.slice(g.length)[0]||''; };
const inC=c=>topMatch(c.sido,LAB.sido)&&(!LAB.gu||guOf(c)===LAB.gu)&&(!LAB.dong||dongOf(c)===LAB.dong);
const TOPS=has=>['전국','수도권','지방',...SIDO_ORDER].filter(has);
const BUNDLES=[
  ['① 집값 전망',[['signal','🚦 집값 신호등'],['flow','흐름 4분면'],['forecast','거래량 예측'],['demand','수급·전망'],['index','가격지수'],['weekly','주간 증감·랭킹'],['report','주간 시황'],['board','전국 현황판']]],
  ['② 청약·줍줍',[['jupjup','🎯 줍줍·무순위'],['cmpet','청약 경쟁률'],['supply','입주·분양'],['unsold','미분양·인구이동']]],
  ['③ 정책·세금',[['policy','정책·규제지역'],['cost','🧾 취득세·복비 계산'],['landp','토지거래허가'],['afford','구입부담·대출'],['macro','경제지표']]],
  ['④ 실거래·신고가',[['value','🏷️ 단지 가치 리포트'],['grade','🅰️ 등급별 아파트'],['newhigh','🏆 신고가 단지'],['peak','최고가 대비'],['volume','거래량 증감'],['buyer','외지인 거래'],['season','거래 성수기']]],
  ['⑤ 동네·입지·교통',[['transit','🚆 교통 호재 현황'],['region','지역분석'],['dong','읍·면·동 분석'],['dmap','데이터맵'],['plan','도시기본계획'],['leader','대장 아파트'],['tier','급지표'],['pop','인구·대장시세'],['income','소득'],['foreign','외국인 주민']]],
  ['⑥ 전세·내집마련',[['buy','🔑 내 돈으로 살 수 있는 집'],['jr','전세가율'],['gap','갭 작은 단지'],['jtrend','매매·전세 추이']]],
  ['⑦ 재건축·연식',[['rebuild','🏗️ 재건축 나이 단지'],['agesize','연식·평형 흐름'],['band','세부흐름분석']]],
  ['⑧ 비교·기술분석',[['rcmp','지역 비교'],['rtech','비교 기술분석'],['corr','상승률·상관관계'],['multi','시도 멀티분석'],['lead','선도지수'],['tech','기술적분석'],['cmp','관심단지 비교'],['cxtech','단지 기술분석'],['honey','벌집순환모형']]],
  ['도구',[['guide','전체메뉴 지도'],['src','통계 출처']]],
];
const COLORS=['#e8364a','#6a5ae0','#14a46c','#d98a00','#2f8fd6','#ff7a45'];
const pct=v=>(v>=0?'+':'')+v.toFixed(1)+'%';
const py=v=>Math.round(v*3.3058);              // ㎡당 만원 → 평당 만원
const slug=k=>k.replace(/ /g,'-');
const guOf=c=>c.loc.split(' ').filter(w=>/[시군구]$/.test(w)&&!/\d가$/.test(w)).join(' ');
const regOf=c=>c.__rg||(c.__rg=c.sido+' '+guOf(c));
let REGIX=null; // 지역별 단지 목록 (한 번만 만들어 둡니다)
function cxOfReg(k){ if(!REGIX){ REGIX={}; CX.forEach(c=>{ if(!c) return; const r=regOf(c); (REGIX[r]=REGIX[r]||[]).push(c); }); } return REGIX[k]||[]; }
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
function sidoChips(opt){ opt=opt||{}; const has=new Set(CX.map(c=>c.sido));
  let h=`<div class="chips">${['전체','수도권','지방',...SIDO_ORDER.filter(x=>has.has(x))].map(s=>`<button class="chip ${s===LAB.sido?'on':''}" data-sido="${s}">${s}</button>`).join('')}</div>`;
  if(SIDO_ORDER.includes(LAB.sido)){ const cnt={}; CX.forEach(c=>{ if(c.sido===LAB.sido){ const g=guOf(c); if(g) cnt[g]=(cnt[g]||0)+1; } });
    const gs=Object.keys(cnt).sort((a,b)=>a.localeCompare(b,'ko')); if(LAB.gu&&!cnt[LAB.gu]){ LAB.gu=''; LAB.dong=''; }
    if(gs.length>1) h+=`<div class="chips lab-sub"><span class="lab-subl">구·군</span><button class="chip sm ${!LAB.gu?'on':''}" data-gu="">전체</button>${gs.map(g=>`<button class="chip sm ${g===LAB.gu?'on':''}" data-gu="${esc(g)}">${esc(g)}</button>`).join('')}</div>`;
    if(opt.dong&&(LAB.gu||gs.length<=1)){ const dc={}; CX.forEach(c=>{ if(c.sido===LAB.sido&&(!LAB.gu||guOf(c)===LAB.gu)){ const d=dongOf(c); if(d) dc[d]=(dc[d]||0)+1; } });
      const ds=Object.keys(dc).sort((a,b)=>a.localeCompare(b,'ko')); if(LAB.dong&&!dc[LAB.dong]) LAB.dong='';
      h+=`<div class="chips lab-sub"><span class="lab-subl">읍·면·동</span><button class="chip sm ${!LAB.dong?'on':''}" data-dong="">전체</button>${ds.map(d=>`<button class="chip sm ${d===LAB.dong?'on':''}" data-dong="${esc(d)}">${esc(d)} <i>${dc[d]}</i></button>`).join('')}</div>`; }
  } else { LAB.gu=''; LAB.dong=''; }
  if(!opt.dong) LAB.dong='';
  return `<div class="lab-regsel">${h}</div>`; }
function bindSido(){ document.querySelectorAll('[data-sido]').forEach(b=>b.onclick=()=>{ LAB.sido=b.dataset.sido; LAB.gu=''; LAB.dong=''; renderLab(); });
  document.querySelectorAll('[data-gu]').forEach(b=>b.onclick=()=>{ LAB.gu=b.dataset.gu; LAB.dong=''; renderLab(); });
  document.querySelectorAll('[data-dong]').forEach(b=>b.onclick=()=>{ LAB.dong=b.dataset.dong; renderLab(); }); }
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
/* 지도 도구: 일반·위성·지적편집도 전환과 PNG 저장 */
function mkLMAP(){ if(LMAP&&LMAP.__el===$('labMap')) return LMAP;
  LMAP=new kakao.maps.Map($('labMap'),{center:new kakao.maps.LatLng(37.45,126.95),level:10}); LMAP.__el=$('labMap'); LMAP.addControl(new kakao.maps.ZoomControl(),kakao.maps.ControlPosition.RIGHT);
  kakao.maps.event.addListener(LMAP,'idle',()=>{ if(LMAP.__dots&&LMAP.__dots.length>600) paintDots(); });
  applyMapType(); return LMAP; }
function polyOp(has){ mapPref(); const see=LAB.cad||LAB.mtype==='sky'; return has?(see?.42:.78):(see?.15:.5); }
function mapPref(){ if(LAB.mtype===undefined){ let o={}; try{ o=JSON.parse(localStorage.getItem('sonpum_mt')||'{}')||{}; }catch(e){} LAB.mtype=o.m==='sky'?'sky':'road'; LAB.cad=!!o.c; } }
function applyMapType(){ mapPref();
  document.querySelectorAll('[data-mt]').forEach(b=>{ const t=b.dataset.mt; b.classList.toggle('on',t==='sky'?LAB.mtype==='sky':t==='road'?LAB.mtype!=='sky':t==='cad'?LAB.cad:false); });
  if(!LMAP||!window.kakao||!kakao.maps.MapTypeId) return; const T=kakao.maps.MapTypeId;
  try{ LMAP.setMapTypeId(LAB.mtype==='sky'?T.HYBRID:T.ROADMAP); }catch(e){}
  try{ LMAP.removeOverlayMapTypeId(T.USE_DISTRICT); }catch(e){} if(LAB.cad){ try{ LMAP.addOverlayMapTypeId(T.USE_DISTRICT); }catch(e){} } (typeof LPOLY!=='undefined'?LPOLY:[]).forEach(p=>{ try{ p.setOptions({fillOpacity:polyOp(p.__r)}); }catch(e){} }); }
document.addEventListener('click',e=>{ const b=e.target.closest&&e.target.closest('[data-mt]'); if(!b) return; mapPref(); const t=b.dataset.mt;
  if(t==='save') return saveMap(); if(t==='cad'){ LAB.cad=!LAB.cad; if(LAB.cad&&LMAP&&LMAP.getLevel()>5) toast('지적편집도는 지도를 동네 크기까지 확대하면 보여요.'); } else LAB.mtype=t;
  try{ localStorage.setItem('sonpum_mt',JSON.stringify({m:LAB.mtype,c:LAB.cad})); }catch(e){} applyMapType(); });
function mapTool(){ mapPref(); return window.KAKAO_KEY?`<div class="lab-mtool chips" style="margin-bottom:8px"><button class="chip" data-mt="road">지도</button><button class="chip" data-mt="sky">위성</button><button class="chip" data-mt="cad" title="필지 경계와 용도지역(지적편집도). 확대하면 보여요">지적편집도</button><button class="chip" data-mt="save">⬇ 지도 저장</button></div>`:''; }
function tabName(){ for(const [,ts] of BUNDLES) for(const [k,t] of ts) if(k===LAB.tab) return t; return '손품 분석실'; }
async function saveMap(){
  const el=$('labMap'); if(!LMAP||!el||!LMAP.__save){ toast('이 화면에는 저장할 지도가 없어요.'); return; }
  const S=LMAP.__save, bd=LMAP.getBounds(), sw=bd.getSouthWest(), ne=bd.getNorthEast();
  const W=1400, H=Math.round(W*(el.clientHeight||480)/(el.clientWidth||800)), TOP=96, FOOT=110, sc=W/(el.clientWidth||800);
  const mx=l=>(l+180)/360, my=a=>{ const r=a*Math.PI/180; return (1-Math.log(Math.tan(r)+1/Math.cos(r))/Math.PI)/2; };
  const x0=mx(sw.getLng()), x1=mx(ne.getLng()), y0=my(ne.getLat()), y1=my(sw.getLat());
  const px=(lng,lat)=>[(mx(lng)-x0)/(x1-x0)*W, TOP+(my(lat)-y0)/(y1-y0)*H];
  const cv=document.createElement('canvas'); cv.width=W; cv.height=TOP+H+FOOT; const c=cv.getContext('2d');
  c.fillStyle='#ffffff'; c.fillRect(0,0,W,cv.height); c.fillStyle='#f1f3f6'; c.fillRect(0,TOP,W,H);
  c.save(); c.beginPath(); c.rect(0,TOP,W,H); c.clip(); c.lineJoin='round';
  const FONT='"Pretendard","Apple SD Gothic Neo","Malgun Gothic",sans-serif';
  const label=(t1,t2,x,y)=>{ c.textAlign='center'; c.lineWidth=4; c.strokeStyle='#fff'; c.fillStyle='#1b1d22'; c.font='700 15px '+FONT; c.strokeText(t1,x,y); c.fillText(t1,x,y); if(t2){ c.font='800 16px '+FONT; c.strokeText(t2,x,y+18); c.fillText(t2,x,y+18); } };
  if(S.kind==='poly'){ const labs=[];
    Object.entries(S.g).forEach(([gk,rings])=>{ const r=geoVal(gk,S.val); c.fillStyle=r?S.colr(r.v):'#e3e6eb'; c.globalAlpha=r?.85:.6;
      rings.forEach(ring=>{ c.beginPath(); ring.forEach(([x,y],i)=>{ const [a,b]=px(x,y); i?c.lineTo(a,b):c.moveTo(a,b); }); c.closePath(); c.fill(); c.globalAlpha=1; c.strokeStyle='#ffffff'; c.lineWidth=1.2; c.stroke(); c.globalAlpha=r?.85:.6; }); c.globalAlpha=1;
      if(r){ const big=rings.reduce((a,b)=>b.length>a.length?b:a); const cx=big.reduce((a,p)=>a+p[0],0)/big.length, cy=big.reduce((a,p)=>a+p[1],0)/big.length; const [a,b]=px(cx,cy); if(a>0&&a<W&&b>TOP&&b<TOP+H) labs.push([gk.split('|')[1].replace(/^(.+?시)(.+구)$/,'$2'),S.fmt(r.v),a,b]); } });
    labs.forEach(l=>label(l[0],l[1],l[2],l[3]-6));
  } else { const pts=(LMAP.__dots||[]).filter(p=>p.lat<=ne.getLat()&&p.lat>=sw.getLat()&&p.lng>=sw.getLng()&&p.lng<=ne.getLng());
    pts.forEach(p=>{ const [a,b]=px(p.lng,p.lat); const r=Math.max(3,(p.r||5)*sc*.8); c.beginPath(); c.arc(a,b,r,0,Math.PI*2); c.fillStyle=p.color||'#6a5ae0'; c.globalAlpha=.9; c.fill(); c.globalAlpha=1; c.strokeStyle='#fff'; c.lineWidth=1.5; c.stroke();
      if(p.label){ c.textAlign='center'; c.fillStyle='#fff'; c.font='800 '+Math.max(11,Math.round(r*.75))+'px '+FONT; c.fillText(p.label,a,b+4); } }); }
  c.restore(); c.strokeStyle='#d9dde3'; c.lineWidth=1; c.strokeRect(.5,TOP+.5,W-1,H-1);
  const on=[...document.querySelectorAll('#labBody .chip.on')].map(b=>b.textContent.trim()).filter(t=>t&&!/^(지도|위성|지적편집도)$/.test(t));
  c.textAlign='left'; c.fillStyle='#1b1d22'; c.font='800 30px '+FONT; c.fillText(tabName(),28,48); c.fillStyle='#6b7280'; c.font='500 18px '+FONT; c.fillText(on.slice(0,3).join(' · '),28,78);
  let lx=28; const ly=TOP+H+38; c.font='600 16px '+FONT; document.querySelectorAll('#labLegend span').forEach(sp=>{ const i=sp.querySelector('i'); const t=sp.textContent.trim(); if(i){ c.fillStyle=getComputedStyle(i).backgroundColor||'#999'; c.fillRect(lx,ly-13,16,16); lx+=22; } c.fillStyle='#374151'; c.fillText(t,lx,ly); lx+=c.measureText(t).width+26; });
  const d=new Date(), ds=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
  c.fillStyle='#9ca3af'; c.font='500 15px '+FONT; c.fillText('손품협회 · sonpum.pages.dev · '+ds+' · 자료: 국토교통부 실거래가 외 공공데이터',28,TOP+H+82);
  cv.toBlob(b=>{ if(!b) return; const a=document.createElement('a'); a.href=URL.createObjectURL(b); a.download='손품협회_'+tabName().replace(/[\\/:*?"<>|\s]+/g,'_')+'_'+ds+'.png'; document.body.appendChild(a); a.click(); setTimeout(()=>{ URL.revokeObjectURL(a.href); a.remove(); },500); toast('지도 그림을 저장했어요.'); },'image/png');
}
function drawDots(points,legend){ // points: [{lat,lng,color,r,title,html,cx}]
  const el=$('labMap'); if(!el) return; $('labLegend').innerHTML=legend||'';
  withKakao(()=>{ if(!$('labMap')) return;
    mkLMAP();
    LPOLY.forEach(p=>p.setMap(null)); LPOLY=[]; LMAP.__dots=points; LMAP.__save={kind:'dots'};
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
    mkLMAP();
    LMAP.__dots=null; LMAP.__save={kind:'poly',g,val,colr,fmt}; LMK.forEach(m=>m.setMap(null)); LMK=[]; LPOLY.forEach(p=>p.setMap(null)); LPOLY=[]; const BD=new kakao.maps.LatLngBounds(); let nb=0;
    Object.entries(g).forEach(([gk,rings])=>{ const r=geoVal(gk,val); const c=r?colr(r.v):'#e9ecf1'; if(r) rings.forEach(ring=>ring.forEach(([x,y],i)=>{ if(i%4===0){ BD.extend(new kakao.maps.LatLng(y,x)); nb++; } }));
      rings.forEach(ring=>{ const pg=new kakao.maps.Polygon({path:ring.map(([x,y])=>new kakao.maps.LatLng(y,x)),strokeWeight:1,strokeColor:'#ffffff',strokeOpacity:1,fillColor:c,fillOpacity:polyOp(!!r)}); pg.__r=!!r; pg.setMap(LMAP); LPOLY.push(pg);
        if(r){ kakao.maps.event.addListener(pg,'click',()=>onclick&&onclick(r.k)); } });
      if(r){ const big=rings.reduce((a,b)=>b.length>a.length?b:a); const cx=big.reduce((a,p)=>a+p[0],0)/big.length, cy=big.reduce((a,p)=>a+p[1],0)/big.length;
        const d=document.createElement('div'); d.style.cssText='font-size:10.5px;font-weight:800;color:#1b1d22;text-shadow:0 0 3px #fff,0 0 3px #fff;white-space:nowrap;pointer-events:none;text-align:center;line-height:1.15'; d.innerHTML=esc(gk.split('|')[1].replace(/^(.+?시)(.+구)$/,'$2'))+'<br>'+esc(fmt(r.v));
        const o=new kakao.maps.CustomOverlay({position:new kakao.maps.LatLng(cy,cx),content:d,xAnchor:.5,yAnchor:.5}); o.setMap(LMAP); LMK.push(o); } });
    setTimeout(()=>{ LMAP.relayout(); const key=JSON.stringify(Object.keys(val).sort()); if(nb&&LMAP.__fit!==key){ LMAP.__fit=key; LMAP.setBounds(BD); } },50); });
  return true;
}
function mapBox(h=420){ return mapTool()+(window.KAKAO_KEY?`<div id="labMap" class="lab-map" style="height:${h}px"></div>`:'')+`<div id="labLegend" class="lab-lg" style="margin-top:8px"></div>`; }
function regionCenters(){ const g={}; CX.forEach(c=>{ if(!c.geo) return; const k=regOf(c); (g[k]=g[k]||[]).push(c.geo); });
  return Object.fromEntries(Object.entries(g).map(([k,a])=>[k,[a.reduce((s,x)=>s+x[0],0)/a.length,a.reduce((s,x)=>s+x[1],0)/a.length]])); }

/* ── 화면 틀 ── */
window.renderLab=async function(){
  if(window.__LABTAB){ LAB.tab=window.__LABTAB; window.__LABTAB=null; }
  const box=$('lab'); if(!box) return;
  const tabs=BUNDLES.map(([b,ts])=>`<div class="lab-bundle"><span>${b}</span><div class="chips">${ts.map(([k,t])=>`<button class="chip ${k===LAB.tab?'on':''}" data-lt="${k}">${t}</button>`).join('')}</div></div>`).join('');
  box.innerHTML=`<div class="card"><div class="lab-head"><div><div class="sec-title" style="margin:0"><span class="bar"></span>손품 분석실</div><small style="color:var(--sub)">국토교통부 실거래가 2015년~ <span id="labScope">전국</span> 아파트 매매·전세 <span id="labUp"></span></small><div><span class="lab-free">📊 분석 화면 <b>${BUNDLES.reduce((a,b)=>a+b[1].length,0)}개</b> · 전부 무료 · 가입 없음</span></div></div></div>${tabs}</div><div id="labShare"></div><div id="labBody"><div class="empty" style="padding:40px">분석 자료를 불러오는 중…</div></div>`;
  if(!VIEWS[LAB.tab]) LAB.tab='signal';
  labShareBar();
  box.querySelectorAll('[data-lt]').forEach(b=>b.onclick=()=>{ LAB.tab=b.dataset.lt; track('lab',LAB.tab); renderLab(); });
  if(location.protocol==='file:'){ $('labBody').innerHTML='<div class="card mt"><div class="empty">분석실은 사이트를 올린 뒤(https 주소)에서 열려요.</div></div>'; return; }
  const free=['value','grade','jupjup','cost','transit','supply','cmpet','unsold','income','macro','weekly','buyer','guide','demand','afford','foreign','policy','plan','landp'].includes(LAB.tab); try{ await loadBase(); const sc=$('labScope'); if(sc) sc.textContent=RJ&&RJ.R&&RJ.R['전국']?'전국':'수도권(지방 분석 자료는 모으는 중)'; }catch(e){ if(free){ try{ await VIEWS[LAB.tab](); }catch(e2){ console.error(e2); } return; } $('labBody').innerHTML=`<div class="card mt"><div class="empty">${esc(e.message)}<br><small>그동안 시장·경제지표의 입주·분양, 미분양·인구이동, 시장 지표는 바로 볼 수 있어요.</small></div></div>`; return; }
  $('labUp').textContent='· 자료 기준 '+RJ.updated;
  try{ await (VIEWS[LAB.tab]||VIEWS.peak)(); }catch(e){ console.error(e); $('labBody').innerHTML=`<div class="card mt"><div class="empty">화면을 그리다 문제가 생겼어요: ${esc(e.message)}</div></div>`; }
};

const VIEWS={
/* ─────────── 아파트분석 ─────────── */
async peak(){
  const list=CX.filter(c=>inC(c)).map(c=>({c,s:sum(c)})).filter(x=>x.s&&x.s.drop!=null&&x.s.peak);
  const col=d=>d>=-1?'#3ddc97':d>=-10?'#ffc94d':d>=-20?'#ff8a65':d>=-30?'#ff4d5e':'#b3243a';
  const srt=LAB.sort==='drop'?(a,b)=>a.s.drop-b.s.drop:(a,b)=>b.s.drop-a.s.drop;
  const top=[...list].sort(srt).slice(0,60);
  const dist=[['신고가 수준 (-1% 이내)',x=>x>=-1],['-1~-10%',x=>x<-1&&x>=-10],['-10~-20%',x=>x<-10&&x>=-20],['-20~-30%',x=>x<-20&&x>=-30],['-30% 이상',x=>x<-30]].map(([k,f],i)=>({k,v:list.filter(x=>f(x.s.drop)).length,c:['#3ddc97','#ffc94d','#ff8a65','#ff4d5e','#b3243a'][i]}));
  $('labBody').innerHTML=card('실거래 최고가 대비 지금 가격',`<div class="lab-row">${sidoChips({dong:1})}<div class="chips"><button class="chip ${LAB.sort==='drop'?'on':''}" data-so="drop">많이 빠진 순</button><button class="chip ${LAB.sort==='rec'?'on':''}" data-so="rec">회복한 순</button></div></div>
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
  const list=CX.filter(c=>inC(c)).map(c=>({c,s:sum(c)})).filter(x=>x.s&&x.s.jr&&x.s.jr>0.2&&x.s.jr<1.1);
  const col=j=>j>=.8?'#ff4d5e':j>=.7?'#ff8a65':j>=.6?'#ffc94d':j>=.5?'#3ddc97':'#4dc3ff';
  const rr=regionKeys().filter(k=>inS(k)).map(k=>{ const q=Object.entries(RJ.R[k].jr||{}); return q.length?{k,v:q[q.length-1][1]/10}:null; }).filter(Boolean).sort((a,b)=>b.v-a.v);
  $('labBody').innerHTML=card('전세가율 지도 (단지별)',`${sidoChips({dong:1})}<div class="lab-2 mt"><div>${mapBox()}</div><div class="lab-tbl" style="max-height:440px"><span class="label">지역별 전세가율 (최근 분기, 단지 중앙값)</span>${bars(rr.map(x=>({k:x.k,v:x.v,c:col(x.v/100)})),{fmt:v=>v.toFixed(0)+'%'})}</div></div>`,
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
  const list=CX.filter(c=>inC(c)).map(c=>({c,s:sum(c)})).filter(x=>x.s&&x.s.jr&&x.s.last&&x.s.jr<1).map(x=>({...x,gap:x.s.last*(1-x.s.jr)}));
  const caps=[[0,'전체'],[10000,'1억 이하'],[20000,'2억 이하'],[30000,'3억 이하'],[50000,'5억 이하']]; LAB.cap=LAB.cap||0;
  const f=list.filter(x=>!LAB.cap||x.gap<=LAB.cap).sort((a,b)=>a.gap-b.gap).slice(0,60);
  $('labBody').innerHTML=card('갭 작은 단지 (매매 − 전세)',`<div class="lab-row">${sidoChips({dong:1})}<div class="chips">${caps.map(([v,t])=>`<button class="chip ${v===LAB.cap?'on':''}" data-cap="${v}">${t}</button>`).join('')}</div></div>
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
  const kr=m.series.find(s=>s.id==='IRSTCB01KRM156N')||m.series.find(s=>s.id==='K_RATE'), us=m.series.find(s=>s.id==='FEDFUNDS');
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

/* ─────────── 3차: 지역분석 한 화면 · 지역비교 확장 · 비교 기술분석 · 세부흐름 · 시도 멀티 · 전국 현황판 · 전체메뉴 · 출처 ─────────── */
let XTRA=null;
async function loadExtra(){ if(XTRA) return XTRA; const g=u=>getJSON(u).catch(()=>null);
  const [sp,ko,rb,ma,poi]=await Promise.all([g('/hist/supply.json'),g('/hist/kosis.json'),g('/hist/reb.json'),g('/hist/macro.json'),g('/hist/poi.json')]);
  return XTRA={sp,ko,rb,ma,poi}; }
function poiOf(X,k){ const P=X.poi||{}; const sc=(P.school||{})[k]||null, st=(P.store||{})[k]||null; if(!sc&&!st&&!(P.avoid||{})[k]) return null; const sum=o=>o?Object.values(o).reduce((a,b)=>a+b,0):null; const av=(P.avoid||{})[k]||null; return {school:sum(sc),sc,acad:st?(st['학원']||0):null,clinic:st?(st['병원·의원']||0):null,st,store:st&&st['전체']?st['전체']:null,food:st&&st['음식점']?st['음식점']:null,av,avoid:av?(av['화장시설']||0)+(av['봉안시설']||0):(P.avoid?0:null)}; }
const GROUPS=['전국','수도권','지방'];
const isTop=k=>GROUPS.includes(k)||SIDO_ORDER.includes(k);
const kidsOf=k=>SIDO_ORDER.filter(s=>topMatch(s,k));
function lastKV(o){ const ks=Object.keys(o||{}).sort(); return ks.length?[ks[ks.length-1],o[ks[ks.length-1]]]:[null,null]; }
function sumMaps(maps){ const o={}; maps.forEach(m=>Object.entries(m||{}).forEach(([t,v])=>{ if(typeof v==='number') o[t]=(o[t]||0)+v; })); return o; }
// 미분양 월별 (지역·묶음 모두)
function unsoldOf(X,k){ const U=(X.ko&&X.ko.unsold&&X.ko.unsold.R)||{}; if(U[k]&&U[k].all) return U[k].all; return GROUPS.includes(k)?sumMaps(kidsOf(k).map(s=>U[s]&&U[s].all)):{}; }
// 순이동 월별
function empOf(Y,k){ const E=Y&&Y.k2&&Y.k2.emp&&Y.k2.emp.R; if(!E) return null;
  const one=r=>{ const d=E[r]; if(!d) return null; const ks=Object.keys(d).filter(x=>/종사자/.test(x)); if(!ks.length) return null;
    const key=ks.find(x=>!x.includes(' · '))||ks.find(x=>/전산업|합계|전체|총계|^종사자수 · 계/.test(x))||[...ks].sort((a,b)=>a.length-b.length)[0]; return lastOfS(d[key])[1]; };
  let v=one(k); if(v==null&&GROUPS.includes(k)){ const a=kidsOf(k).map(one).filter(x=>x!=null); v=a.length?a.reduce((s,x)=>s+x,0):null; } return v; }
function migrOf(X,k){ const G=(X.ko&&X.ko.migr&&X.ko.migr.R)||{}; const one=r=>Object.fromEntries(Object.entries(G[r]||{}).map(([m,v])=>[m,v.net||0]));
  if(G[k]) return one(k); return GROUPS.includes(k)?sumMaps(kidsOf(k).map(one)):{}; }
function popOf(X,k){ const P=(X.ko&&X.ko.pop)||{}; if(P[k]) return P[k]; return GROUPS.includes(k)?sumMaps(kidsOf(k).map(s=>P[s])):{}; }
function incOf(X,k){ const R=(X.ko&&X.ko.inc&&X.ko.inc.R)||{}; const d=R[k]; if(!d) return null;
  const a=d['금액 · 과세대상근로소득(총급여)']||d['금액 · 급여총계'], n=d['인원 · 과세대상근로소득(총급여)']||d['인원 · 급여총계']; if(!a||!n) return null;
  const [y,av]=lastKV(a); return y&&n[y]?{y,v:av/n[y]*100}:null; }  // 만원
function supplyOf(X,k){ const S=X.sp; if(!S) return {mv:{},pb:{}}; return {mv:S.mv[k]||{},pb:S.pb[k]||{}}; }
function ymAdd(n){ const t=new Date(); const d=new Date(t.getFullYear(),t.getMonth()+n,1); return String(d.getFullYear())+String(d.getMonth()+1).padStart(2,'0'); }
function sumRange(o,a,b){ return Object.entries(o||{}).filter(([m])=>m>=a&&m<b).reduce((s,[,v])=>s+v,0); }
function phaseOf(k){ const x=idxChg(k,12), y=idxChg(k,3); if(x==null||y==null) return null; return x>=0?(y>=0?'상승':'둔화'):(y>=0?'회복':'하락'); }
const PHC={상승:'#e8364a',둔화:'#ff7a45',하락:'#2f6fd6',회복:'#14a46c'};
function jrLast(k){ const q=Object.values((RJ.R[k]||{}).jr||{}); return q.length?q[q.length-1]/10:null; }
function volChg(k){ const n=(RJ.R[k]||{}).n||[], e=n.length-1; const a=n.slice(e-3,e).reduce((x,y)=>x+y,0), b=n.slice(e-15,e-12).reduce((x,y)=>x+y,0); return b>=20?(a/b-1)*100:null; }
function cxIn(k){ return CX.filter(c=>k.includes(' ')?regOf(c)===k:topMatch(c.sido,k)); }
function maSig(k){ const i=((RJ.R[k]||{}).i||[]).map(v=>v?v/10:null); const t=i.length-1; const mm=(n,t)=>{ const w=i.slice(t-n+1,t+1); return t>=n-1&&w.length===n&&w.every(v=>v)?w.reduce((a,b)=>a+b,0)/n:null; };
  const a=mm(6,t),b=mm(12,t),c=mm(24,t),a0=mm(6,t-3),c0=mm(24,t-3); if(!a||!c) return null;
  const ord=a>b&&b>c?'정배열':a<b&&b<c?'역배열':'혼조'; const ch=i.slice(-13).map((v,j,arr)=>j&&v&&arr[j-1]?v-arr[j-1]:null).filter(v=>v!=null);
  const str=ch.length?Math.round(ch.filter(v=>v>0).reduce((x,y)=>x+y,0)/Math.max(1e-9,ch.reduce((x,y)=>x+Math.abs(y),0))*100):null;
  return {ord,gap:(a/c-1)*100,str,sig:a0&&c0?(a0<=c0&&a>c?'골든크로스':a0>=c0&&a<c?'데드크로스':''):''}; }
function spark(vals,color='#e8364a',w=120,h=34){ const v=vals.filter(x=>x!=null&&isFinite(x)); if(v.length<2) return ''; const mn=Math.min(...v),mx=Math.max(...v),r=mx-mn||1;
  let d='',pen=false; vals.forEach((x,i)=>{ if(x==null||!isFinite(x)){ pen=false; return; } d+=(pen?'L':'M')+(i/(vals.length-1)*w).toFixed(1)+','+(h-2-(x-mn)/r*(h-4)).toFixed(1); pen=true; });
  return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" style="display:block"><path d="${d}" fill="none" stroke="${color}" stroke-width="1.8"/></svg>`; }
const cpct=v=>v==null||!isFinite(v)?'-':`<b style="color:${v>=0?'#e8364a':'#2f6fd6'}">${pct(v)}</b>`;
function allRegionOptions(val){ const ks=regionKeys(); return TOPS(k=>RJ.R[k]).concat(ks).map(k=>`<option ${k===val?'selected':''}>${esc(k)}</option>`).join(''); }
function weekSeries(W,kind,k){ const S=W&&W[kind]; if(!S||!S.R[k]) return null; const d=S.R[k]; return d['지수']||d[Object.keys(d)[0]]||null; }
function weekChg(W,k,back=1){ const s=weekSeries(W,'wsale',k); if(!s) return null; const ks=Object.keys(s).sort(); const L=ks.length-1; if(L<back) return null; const a=s[ks[L-back]], b=s[ks[L]]; return a?(b/a-1)*100:null; }

Object.assign(VIEWS,{
/* ① 지역분석 — 한 지역을 골라 모든 자료를 한 화면에서 */
async region(){
  const X=await loadExtra(); const k=LAB.reg in RJ.R?LAB.reg:'서울'; LAB.reg=k; const R=RJ.R[k], M=RJ.months;
  const SUBS=[['sum','요약'],['multi','멀티차트'],['mj','매매·전세'],['q4','4분면'],['supply','공급·입주'],['vol','거래량'],['unsold','미분양'],['jr','전세가율'],['pop','인구·이동'],['inc','소득'],['dm','수급·전망'],['infra','학교·학원·병원'],['sub','청약'],['tier','급지'],['apt','아파트']];
  LAB.rsub=SUBS.some(s=>s[0]===LAB.rsub)?LAB.rsub:'sum';
  const U=unsoldOf(X,k), G=migrOf(X,k), P=popOf(X,k), I=incOf(X,k), SP=supplyOf(X,k);
  const [um,uv]=lastKV(U), [pm,pv]=lastKV(P); const g12=Object.keys(G).sort().slice(-12).reduce((s,m)=>s+(G[m]||0),0);
  const up2=sumRange(SP.mv,ymAdd(0),ymAdd(24)); const ph=phaseOf(k); const ppa=recentAvg(R.p,12);
  const kp=(t,v,s='')=>`<div><small>${t}</small><b>${v}</b>${s?`<small>${s}</small>`:''}</div>`;
  const kpis=`<div class="lab-kpis lab-kpis6">${kp('평당 중위가 (1년)',ppa?py(ppa).toLocaleString()+'만':'-')}${kp('가격지수 1년',cpct(idxChg(k,12)))}${kp('가격지수 3년',cpct(idxChg(k,36)))}${kp('지금 국면',ph?`<span style="color:${PHC[ph]}">${ph}</span>`:'-')}
    ${kp('거래량 (1년 전 대비)',cpct(volChg(k)),'최근 3개월')}${kp('전세가율',jrLast(k)!=null?jrLast(k).toFixed(0)+'%':'-')}${kp('미분양',uv!=null?uv.toLocaleString()+'호':'-',um?ymL(um):'')}${kp('1년 순이동',Object.keys(G).length?`<span style="color:${g12>=0?'#e8364a':'#2f6fd6'}">${(g12>=0?'+':'')+g12.toLocaleString()}명</span>`:'-')}
    ${kp('인구',pv!=null?pv.toLocaleString()+'명':'-')}${kp('1인당 근로소득',I?Math.round(I.v).toLocaleString()+'만':'-',I?I.y+'년':'')}${kp('앞으로 2년 입주',up2?up2.toLocaleString()+'세대':'-')}${kp('최근 1년 거래',R.n.slice(-13,-1).reduce((a,b)=>a+b,0).toLocaleString()+'건')}</div>`;
  const head=card(`${esc(k)} 지역분석`,`<div class="lab-row"><select class="search lab-sel" id="rgSel">${allRegionOptions(k)}</select>${periodChips()}</div>${kpis}<div class="chips mt">${SUBS.map(([s,t])=>`<button class="chip ${s===LAB.rsub?'on':''}" data-rs="${s}">${t}</button>`).join('')}</div>`,
    '고른 지역의 가격·거래·전세·공급·미분양·인구·소득을 한곳에 모았어요. 아래 탭을 바꿔 가며 깊게 보세요.');
  const per=LAB.period, from=Math.max(0,M.length-per), sl=a=>M.slice(from).map((m,j)=>[m,a[from+j]]);
  const idx=R.i.map(v=>v?v/10:null), jidx=(R.ji||[]).map(v=>v?v/10:null);
  const monthsOf=o=>M.slice(from).map(m=>[m,o[m]??null]);
  const roll12=o=>{ const ks=Object.keys(o).sort(); return Object.fromEntries(ks.map((m,j)=>[m,j>=11?ks.slice(j-11,j+1).reduce((s,x)=>s+(o[x]||0),0):null])); };
  const jrM=(()=>{ const o={}; Object.entries(R.jr||{}).forEach(([q,v])=>{ const y=q.slice(0,4), qq=+q.slice(5); o[y+String(qq*3).padStart(2,'0')]=v/10; }); return o; })();
  let body='';
  const sub=LAB.rsub;
  if(sub==='sum'||sub==='multi'){
    const panels=[['가격지수',sl(idx),'#1b1d22',v=>v.toFixed(0)],['거래량',sl(R.n),'#8a909b',v=>Math.round(v).toLocaleString()],['전세가율 (%)',monthsOf(jrM),'#14a46c',v=>v.toFixed(0)+'%'],
      ['미분양 (호)',monthsOf(U),'#2f6fd6',v=>Math.round(v).toLocaleString()],['순이동 12개월 합',monthsOf(roll12(G)),'#6a5ae0',v=>Math.round(v).toLocaleString()]];
    body+=card(sub==='sum'?'핵심 흐름 한눈에':'멀티차트 (같은 기간을 세로로 맞춰 겹쳐 보기)',panels.filter(p=>p[1].some(x=>x[1]!=null)).map(([t,pts,c,f])=>`<span class="label" style="display:block;margin-top:8px">${t}</span>${lines([{name:t,pts,color:c}],{xl:ymL,fmt:f,h:140,labels:M.slice(from)})}`).join(''),
      '가격이 먼저 움직이는지, 거래량·미분양·인구 이동이 먼저 움직이는지 세로로 맞춰 비교해 보세요.');
  }
  if(sub==='sum'||sub==='mj'){
    const b=(a)=>{ const v=a.slice(from); const f=v.find(x=>x); return v.map(x=>x&&f?x/f*100:null); };
    body+=card('매매·전세 지수 (기간 첫 달=100)',lines([{name:'매매지수',pts:M.slice(from).map((m,j)=>[m,b(idx)[j]]),color:'#e8364a'},...(jidx.length?[{name:'전세지수',pts:M.slice(from).map((m,j)=>[m,b(jidx)[j]]),color:'#14a46c'}]:[])],{xl:ymL,fmt:v=>v.toFixed(0),ref:100,legend:true}),'전세지수가 매매지수보다 빠르게 오르면 갭이 좁아지고, 매매를 밀어 올리는 힘이 생겨요.');
  }
  if(sub==='q4'){
    const L=R.i.length-1, path=[]; for(let t=Math.max(13,L-23);t<=L;t++){ const a=R.i[t],b=R.i[t-12],c=R.i[t-3]; if(a&&b&&c) path.push({m:M[t],x:(a/b-1)*100,y:(a/c-1)*100}); }
    if(path.length){ const W=760,H=400,Pd=46, ax=Math.max(1,...path.map(p=>Math.abs(p.x)))*1.15, ay=Math.max(.5,...path.map(p=>Math.abs(p.y)))*1.15;
      const Xf=v=>Pd+(W-Pd-14)*(v+ax)/(2*ax), Yf=v=>H-Pd-(H-Pd-14)*(v+ay)/(2*ay);
      let g=`<svg class="lab-svg" viewBox="0 0 ${W} ${H}"><line x1="${Pd}" x2="${W-14}" y1="${Yf(0)}" y2="${Yf(0)}" stroke="#b8bcc6"/><line x1="${Xf(0)}" x2="${Xf(0)}" y1="14" y2="${H-Pd}" stroke="#b8bcc6"/>
        <text x="${W-20}" y="30" text-anchor="end" font-size="13" font-weight="800" fill="#e8364a">상승</text><text x="${W-20}" y="${H-Pd-8}" text-anchor="end" font-size="13" font-weight="800" fill="#ff7a45">둔화</text><text x="${Pd+6}" y="${H-Pd-8}" font-size="13" font-weight="800" fill="#2f6fd6">하락</text><text x="${Pd+6}" y="30" font-size="13" font-weight="800" fill="#14a46c">회복</text>
        <path d="${path.map((p,i)=>(i?'L':'M')+Xf(p.x)+','+Yf(p.y)).join('')}" fill="none" stroke="#8a909b" stroke-width="1.5"/>`;
      path.forEach((p,i)=>{ const last=i===path.length-1; g+=`<circle cx="${Xf(p.x)}" cy="${Yf(p.y)}" r="${last?7:3.5}" fill="${last?'#e8364a':'#b8bcc6'}"><title>${ymL(p.m)} 1년 ${pct(p.x)} · 3개월 ${pct(p.y)}</title></circle>${i%6===0||last?`<text x="${Xf(p.x)+8}" y="${Yf(p.y)-6}" font-size="10.5" fill="#3b4150">${ymL(p.m)}</text>`:''}`; });
      body+=card(`${esc(k)} 4분면 궤적 (최근 2년)`,g+'</svg>','가로는 1년 변동, 세로는 최근 3개월 변동이에요. 빨간 큰 점이 지금 위치예요. 시계 방향(상승→둔화→하락→회복)으로 돌아요.');
    } else body+=card('4분면','<div class="empty">자료가 부족해요.</div>');
  }
  if(sub==='sum'||sub==='supply'){
    const mv=SP.mv, pb=SP.pb, ms=[]; for(let i=-36;i<36;i++) ms.push(ymAdd(i)); const cur=ymAdd(0);
    const mx=Math.max(1,...ms.map(m=>mv[m]||0)), W=760,H=200,Pd=48,B=26,bw=(W-Pd-14)/ms.length;
    let g=`<svg class="lab-svg" viewBox="0 0 ${W} ${H}">`; ms.forEach((m,i)=>{ const v=mv[m]||0, h=(H-B-14)*v/mx, x=Pd+i*bw; g+=`<rect x="${x+1}" y="${H-B-h}" width="${Math.max(1,bw-2)}" height="${h}" fill="${m<cur?'#b8bcc6':'#ff7a45'}"><title>${ymL(m)} ${v.toLocaleString()}세대</title></rect>`; if(i%12===0) g+=`<text x="${x}" y="${H-8}" font-size="10.5" fill="#6b7280">${ymL(m)}</text>`; });
    g+=`<text x="${Pd-6}" y="20" font-size="10.5" fill="#6b7280" text-anchor="end">${mx.toLocaleString()}</text></svg>`;
    const yrs=[...new Set(Object.keys(pb).map(m=>m.slice(0,4)))].sort().slice(-6);
    body+=card('공급(분양)·입주 물량',`<div class="lab-kpis">${kp('지난 12개월 입주',sumRange(mv,ymAdd(-12),cur).toLocaleString()+'세대')}${kp('앞으로 12개월 입주',sumRange(mv,cur,ymAdd(12)).toLocaleString()+'세대')}${kp('그다음 12개월',sumRange(mv,ymAdd(12),ymAdd(24)).toLocaleString()+'세대')}${kp('지난 12개월 분양 공고',sumRange(pb,ymAdd(-12),cur).toLocaleString()+'세대')}</div>
      <div class="lab-lg"><span><i style="background:#b8bcc6"></i>지난 입주</span><span><i style="background:#ff7a45"></i>입주 예정</span></div>${g}
      ${yrs.length?`<span class="label" style="display:block;margin-top:8px">해마다 분양(공급) 공고 세대수</span>${bars(yrs.map(y=>({k:y+'년',v:Object.entries(pb).filter(([m])=>m.startsWith(y)).reduce((s,[,v])=>s+v,0),c:'#6a5ae0'})),{fmt:v=>v.toLocaleString()+'세대'})}`:''}`,
      '청약홈 분양 공고 기준이에요(조합원 몫 제외). 입주가 몰리는 해에는 전세가 약해지는 경우가 많아요.');
  }
  if(sub==='vol'){ const n=R.n; body+=card('월별 거래량',lines([{name:'거래량',pts:sl(n),color:'#8a909b'},{name:'12개월 평균',pts:sl(n.map((_,t)=>t>=11?n.slice(t-11,t+1).reduce((a,b)=>a+b,0)/12:null)),color:'#e8364a',dash:1}],{xl:ymL,zero:true,legend:true}),'이번 달은 신고 기간(30일) 때문에 적게 잡혀요.')+card('계절별 거래 (해마다 같은 달 평균)',bars(R.season.map((v,i)=>({k:(i+1)+'월',v,c:'#8b7cf0'})),{fmt:v=>Math.round(v).toLocaleString()+'건'})); }
  if(sub==='unsold'){ const um2=Object.keys(U).sort().slice(-per); body+=card('미분양',um2.length?lines([{name:'미분양',pts:um2.map(m=>[m,U[m]]),color:'#2f6fd6'}],{xl:ymL,zero:true}):'<div class="empty">이 지역 미분양 자료가 없어요.</div>','국토교통부 시·군·구별 미분양 현황(KOSIS)이에요.'); }
  if(sub==='sum'||sub==='jr'){ const q=Object.entries(R.jr||{}); body+=card('전세가율 흐름 (분기)',q.length?lines([{name:'전세가율',pts:q.map(([qq,v])=>[qq,v/10]),color:'#14a46c'}],{xl:x=>x.slice(2,4)+'.'+x.slice(5)+'Q',fmt:v=>v.toFixed(0)+'%'}):'<div class="empty">전세 자료가 부족해요.</div>','같은 단지·같은 면적의 전세 보증금 ÷ 매매가 중앙값이에요. 높을수록 갭이 작아요.'); }
  if(sub==='pop'){ const pk=Object.keys(P).sort(), gk=Object.keys(G).sort().slice(-per);
    body+=card('인구 (주민등록)',pk.length?lines([{name:'인구',pts:pk.map(m=>[m,P[m]]),color:'#6a5ae0'}],{xl:ymL}):'<div class="empty">인구 자료가 없어요.</div>')+
      card('인구 이동 (전입 − 전출)',gk.length?lines([{name:'순이동',pts:gk.map(m=>[m,G[m]]),color:'#e8364a'},{name:'12개월 합',pts:gk.map(m=>[m,roll12(G)[m]]),color:'#2f6fd6',dash:1}],{xl:ymL,ref:0,legend:true}):'<div class="empty">인구 이동 자료가 없어요.</div>','사람이 꾸준히 들어오는 곳은 집 수요가 받쳐 줘요.'); }
  if(sub==='inc'){ const IR=(X.ko&&X.ko.inc&&X.ko.inc.R)||{}; const peer=Object.keys(IR).filter(r=>r.includes(' ')&&r.split(' ')[0]===k.split(' ')[0]).map(r=>({k:r,v:(incOf(X,r)||{}).v})).filter(x=>x.v).sort((a,b)=>b.v-a.v);
    const d=IR[k]; const a=d&&(d['금액 · 과세대상근로소득(총급여)']||d['금액 · 급여총계']), n=d&&(d['인원 · 과세대상근로소득(총급여)']||d['인원 · 급여총계']);
    body+=card('1인당 근로소득 (만원)',a&&n?lines([{name:k,pts:Object.keys(a).sort().map(y=>[y,n[y]?a[y]/n[y]*100:null]),color:'#6a5ae0'}],{fmt:v=>Math.round(v).toLocaleString()}):'<div class="empty">이 지역 소득 자료가 없어요.</div>','국세청 시·군·구별 근로소득 연말정산(주소지 기준) 총급여 ÷ 인원이에요.')+
      (peer.length?card('같은 시·도 안 1인당 근로소득 순위',bars(peer.map(x=>({k:x.k,v:x.v,c:x.k===k?'#e8364a':'#6a5ae0',hi:x.k===k})),{fmt:v=>Math.round(v).toLocaleString()+'만'})):''); }
  if(sub==='dm'){ const Y=await loadExtra2(); const sd=k.split(' ')[0]; const tryK=src=>src&&src.R?(src.R[k]?k:src.R[sd]?sd:null):null;
    const defs=[['매매수급동향 (주간)',X.rb&&X.rb.wsd,wkL(X.rb&&X.rb.wsd),100],['전세수급동향 (주간)',Y.r2&&Y.r2.jsd,wkL(Y.r2&&Y.r2.jsd),100],['전월세전환율 (월)',Y.r2&&Y.r2.conv,prdL,null],['매매거래지수 (월)',Y.r2&&Y.r2.tact,prdL,100],['가격 전망지수 (월)',Y.r2&&Y.r2.outl,prdL,100],['주택구입부담지수 (분기)',Y.k2&&Y.k2.hai,qL(Y.k2&&Y.k2.hai),100]];
    const got=defs.map(([t,src,xl,ref])=>{ const kk=tryK(src); if(!kk) return ''; const it=pickItem(src.R[kk]); const ks=Object.keys(it.s).sort().slice(-104); return card(`${t} · ${esc(kk)}`,lines([{name:it.name,pts:ks.map(p=>[p,it.s[p]]),color:'#6a5ae0'}],{xl,fmt:v=>(+v).toFixed(1),ref}),kk!==k?'시·군·구 자료가 없어 시·도 기준으로 보여 줘요.':''); }).join('');
    body+=got||card('수급·전망','<div class="empty">이 지역 수급·전망 자료를 받아 오는 중이에요.</div>'); }
  if(sub==='infra'){ const p=poiOf(X,k); const peers=regionKeys().filter(r=>r.split(' ')[0]===k.split(' ')[0]).map(r=>({k:r,p:poiOf(X,r)})).filter(x=>x.p);
    body+=p?card('생활 인프라 · '+esc(k),`<div class="lab-kpis">${Object.entries(p.sc||{}).map(([t,v])=>kp(t,v.toLocaleString()+'곳')).join('')}${kp('학원',p.acad!=null?p.acad.toLocaleString()+'곳':'-')}${kp('병원·의원',p.clinic!=null?p.clinic.toLocaleString()+'곳':'-')}</div>
      ${peers.length>1?`<span class="label" style="display:block;margin-top:8px">같은 시·도 학원 수 순위</span>${bars(peers.filter(x=>x.p.acad!=null).sort((a,b)=>b.p.acad-a.p.acad).map(x=>({k:x.k,v:x.p.acad,c:x.k===k?'#e8364a':'#6a5ae0',hi:x.k===k})),{fmt:v=>v.toLocaleString()+'곳'})}`:''}`,'공공데이터포털 학교 위치·상가 정보를 시·군·구별로 셌어요.'):card('생활 인프라','<div class="empty">학교·학원·병원 자료를 받아 오는 중이에요(공공데이터 활용 승인 뒤 채워져요).</div>'); }
  if(sub==='sub'&&X.sp){ const inK=x=>x.r===k||x.r.startsWith(k+' ')||topMatch(x.r.split(' ')[0],k); const sch=X.sp.sch.filter(inK);
    body+=card('다가오는 청약 일정',sch.length?`<div class="lab-tbl"><table class="tr"><tr><th>단지</th><th>접수</th><th>발표</th><th>세대</th><th>입주</th></tr>${sch.slice(0,50).map(x=>`<tr><td><b>${esc(x.n)}</b><br><small style="color:var(--sub)">${esc(x.a)}</small></td><td>${esc(x.rb)}</td><td>${esc(x.w)}</td><td>${x.h.toLocaleString()}</td><td>${x.mv?ymL(x.mv):'-'}</td></tr>`).join('')}</table></div>`:'<div class="empty">곧 열리는 청약이 없어요.</div>'); }
  if(sub==='sum'||sub==='tier'){
    if(!k.includes(' ')){ const ks=regionKeys().filter(r=>topMatch(r.split(' ')[0],k)).map(r=>({k:r,v:py(recentAvg(RJ.R[r].p,12))})).filter(x=>x.v).sort((a,b)=>b.v-a.v);
      body+=card(`${esc(k)} 시·군·구 급지 (평당 중위가)`,`<div class="lab-tbl" style="max-height:${sub==='sum'?320:620}px">${bars(ks.map((x,i)=>({k:`${Math.min(5,Math.floor(i/Math.max(1,ks.length/5))+1)}급지 · ${x.k}`,v:x.v,c:['#b3243a','#e8364a','#ff7a45','#ffc94d','#8a909b'][Math.min(4,Math.floor(i/Math.max(1,ks.length/5)))]})),{fmt:v=>v.toLocaleString()+'만'})}</div>`,'최근 1년 ㎡당 중위 거래가를 평당으로 바꿔 5단계로 나눴어요.');
    } else { const cs=cxIn(k).map(c=>({c,s:sum(c)})).filter(x=>x.s&&x.s.ppa).sort((a,b)=>b.s.ppa-a.s.ppa);
      body+=card(`${esc(k)} 아파트 급지 (평당가 순)`,`<div class="lab-tbl" style="max-height:${sub==='sum'?320:620}px"><table class="tr"><tr><th>급지</th><th>단지</th><th>평당</th><th>최근 거래</th></tr>${cs.slice(0,80).map((x,i)=>`<tr data-cx="${x.c.id}" style="cursor:pointer"><td>${Math.min(5,Math.floor(i/Math.max(1,cs.length/5))+1)}급지</td><td><b>${esc(x.c.name)}</b><br><small style="color:var(--sub)">${x.c.built}년 · ${x.c.band}㎡</small></td><td>${py(x.s.ppa).toLocaleString()}만</td><td>${fmtS(x.s.last)}</td></tr>`).join('')}</table></div>`); } }
  if(sub==='apt'){ const cs=cxIn(k).map(c=>({c,s:sum(c)})).filter(x=>x.s).sort((a,b)=>b.c.cnt-a.c.cnt);
    body+=card(`${esc(k)} 아파트 (거래 많은 순)`,`<div class="lab-tbl" style="max-height:620px"><table class="tr"><tr><th>단지</th><th>최근 6개월</th><th>고점 대비</th><th>전세가율</th><th>1년 거래</th></tr>${cs.slice(0,120).map(({c,s})=>cxRow(c,`<td>${fmtS(s.last)}</td><td>${s.drop!=null?cpct(s.drop):'-'}</td><td>${s.jr?Math.round(s.jr*100)+'%':'-'}</td><td>${c.cnt}건</td>`)).join('')}</table></div>`); }
  $('labBody').innerHTML=head+body;
  $('rgSel').onchange=e=>{ LAB.reg=e.target.value; renderLab(); }; bindPeriod();
  document.querySelectorAll('[data-rs]').forEach(b=>b.onclick=()=>{ LAB.rsub=b.dataset.rs; renderLab(); });
  document.querySelectorAll('#labBody [data-cx]').forEach(t=>t.onclick=()=>openCx(+t.dataset.cx));
},
/* ② 지역비교 (확장) */
async rcmp(){
  const X=await loadExtra(); const keys=LAB.regs.filter(k=>RJ.R[k]).slice(0,4); const M=RJ.months;
  const stat=k=>{ const r=RJ.R[k]; const cxs=cxIn(k).map(sum).filter(s=>s&&s.drop!=null);
    const U=unsoldOf(X,k), G=migrOf(X,k), P=popOf(X,k), I=incOf(X,k), SP=supplyOf(X,k);
    const inK=x=>x.r===k||x.r.startsWith(k+' ')||topMatch(x.r.split(' ')[0],k);
    return {p:recentAvg(r.p,12),n:r.n.slice(-13,-1).reduce((a,b)=>a+b,0),c1:idxChg(k,12),c3:idxChg(k,36),c5:idxChg(k,60),jr:jrLast(k),vol:volChg(k),ph:phaseOf(k),
      drop:cxs.length?cxs.map(s=>s.drop).sort((a,b)=>a-b)[Math.floor(cxs.length/2)]:null,cnt:cxs.length,age:r.agen.map(a=>a.slice(-4).reduce((x,y)=>x+y,0)),
      un:lastKV(U)[1],mg:Object.keys(G).sort().slice(-12).reduce((s,m)=>s+(G[m]||0),0),hasG:Object.keys(G).length>0,pop:lastKV(P)[1],inc:I&&I.v,up:sumRange(SP.mv,ymAdd(0),ymAdd(24)),
      sch:X.sp?X.sp.sch.filter(inK).length:0,wk:weekChg(X.rb,k,1),wk4:weekChg(X.rb,k,4),sig:maSig(k)}; };
  const st=keys.map(stat); const row=(t,f)=>`<tr><th>${t}</th>${st.map((s,i)=>`<td>${f(s,i)}</td>`).join('')}</tr>`;
  const ageL=['신축(5년 이내)','6~15년','16~25년','26년 이상'];
  const sec=t=>`<tr><th colspan="${keys.length+1}" style="background:var(--panel2);text-align:left">${t}</th></tr>`;
  $('labBody').innerHTML=card('지역 비교 (최대 4곳)',`<div class="lab-row"><div class="chips">${keys.map((k,i)=>`<button class="chip on" data-rr="${esc(k)}" style="background:${COLORS[i]};border-color:${COLORS[i]}">${esc(k)} ✕</button>`).join('')}</div>${regionSelect('addReg','',true)}</div>
    <div class="lab-tbl mt"><table class="tr lab-cmp"><tr><th></th>${keys.map((k,i)=>`<th style="color:${COLORS[i]}">${esc(k)}</th>`).join('')}</tr>
    ${sec('가격')}${row('평당 중위가 (최근 1년)',s=>`<b>${py(s.p).toLocaleString()}만</b>`)}${row('가격지수 1년',s=>cpct(s.c1))}${row('가격지수 3년',s=>cpct(s.c3))}${row('가격지수 5년',s=>cpct(s.c5))}${row('주간 지수 (최근 1주 / 4주)',s=>s.wk!=null?`${cpct(s.wk)} / ${cpct(s.wk4)}`:'-')}${row('단지 고점 대비 (중앙값)',s=>s.drop!=null?cpct(s.drop)+`<br><small style="color:var(--sub)">${s.cnt}개 단지</small>`:'-')}
    ${sec('흐름')}${row('지금 국면',s=>s.ph?`<b style="color:${PHC[s.ph]}">${s.ph}</b>`:'-')}${row('이동평균 배열',s=>s.sig?s.sig.ord+(s.sig.sig?`<br><small>${s.sig.sig}</small>`:''):'-')}${row('최근 1년 거래',s=>s.n.toLocaleString()+'건')}${row('거래량 (1년 전 대비)',s=>cpct(s.vol))}
    ${sec('전세')}${row('전세가율 (최근 분기)',s=>s.jr!=null?s.jr.toFixed(0)+'%':'-')}
    ${sec('공급·수요')}${row('앞으로 2년 입주',s=>s.up?s.up.toLocaleString()+'세대':'-')}${row('미분양 (최근)',s=>s.un!=null?s.un.toLocaleString()+'호':'-')}${row('곧 열리는 청약',s=>s.sch+'건')}${row('인구',s=>s.pop?s.pop.toLocaleString()+'명':'-')}${row('1년 순이동',s=>s.hasG?`<b style="color:${s.mg>=0?'#e8364a':'#2f6fd6'}">${(s.mg>=0?'+':'')+s.mg.toLocaleString()}명</b>`:'-')}${row('1인당 근로소득',s=>s.inc?Math.round(s.inc).toLocaleString()+'만':'-')}
    ${sec('구성')}${row('최근 1년 거래 년식 비중',s=>{ const t=s.age.reduce((a,b)=>a+b,0)||1; return s.age.map((v,j)=>`<small>${ageL[j]} ${Math.round(v/t*100)}%</small>`).join('<br>'); })}</table></div>`)+
    card('가격지수 흐름 (5년 전=100)',lines(keys.map(k=>{ const i=RJ.R[k].i, from=Math.max(0,M.length-60), b=i[from]||i.find(x=>x); return {name:k,pts:M.slice(from).map((m,j)=>[m,i[from+j]?i[from+j]/b*100:null])}; }),{xl:ymL,fmt:v=>v.toFixed(0),ref:100}))+
    card('월별 거래량',lines(keys.map(k=>({name:k,pts:M.slice(-36).map((m,j)=>[m,RJ.R[k].n[RJ.R[k].n.length-36+j]])})),{xl:ymL,zero:true}))+
    card('미분양 비교',lines(keys.map(k=>{ const U=unsoldOf(X,k); return {name:k,pts:Object.keys(U).sort().slice(-60).map(m=>[m,U[m]])}; }),{xl:ymL,zero:true}))+
    card('인구 순이동 (12개월 합)',lines(keys.map(k=>{ const G=migrOf(X,k), ks=Object.keys(G).sort(); return {name:k,pts:ks.slice(-60).map(m=>{ const j=ks.indexOf(m); return [m,j>=11?ks.slice(j-11,j+1).reduce((s,x)=>s+(G[x]||0),0):null]; })}; }),{xl:ymL,ref:0}))+
    card('앞으로 2년 입주 예정',bars(keys.map((k,i)=>({k,v:stat(k).up||0,c:COLORS[i]})),{fmt:v=>v.toLocaleString()+'세대'}));
  bindRegs();
},
/* ③ 지역비교 기술분석 */
async rtech(){
  const keys=LAB.regs.filter(k=>RJ.R[k]).slice(0,4); const M=RJ.months, per=LAB.period, from=Math.max(0,M.length-per);
  const gapS=k=>{ const i=RJ.R[k].i.map(v=>v?v/10:null); const ma=n=>i.map((_,t)=>{ if(t<n-1) return null; const w=i.slice(t-n+1,t+1); return w.every(v=>v)?w.reduce((a,b)=>a+b,0)/n:null; }); const a=ma(6),c=ma(24); return M.slice(from).map((m,j)=>{ const t=from+j; return [m,a[t]&&c[t]?(a[t]/c[t]-1)*100:null]; }); };
  const st=keys.map(k=>({k,s:maSig(k)}));
  $('labBody').innerHTML=card('지역비교 기술분석',`<div class="lab-row"><div class="chips">${keys.map((k,i)=>`<button class="chip on" data-rr="${esc(k)}" style="background:${COLORS[i]};border-color:${COLORS[i]}">${esc(k)} ✕</button>`).join('')}</div>${regionSelect('addReg','',true)}${periodChips()}</div>
    <div class="lab-tbl mt"><table class="tr"><tr><th>지역</th><th>이동평균 배열</th><th>6개월선 − 24개월선</th><th>강도 (0~100)</th><th>최근 3개월 신호</th></tr>${st.map(({k,s},i)=>`<tr><td><b style="color:${COLORS[i]}">${esc(k)}</b></td><td>${s?s.ord:'-'}</td><td>${s?cpct(s.gap):'-'}</td><td>${s&&s.str!=null?s.str:'-'}</td><td>${s&&s.sig?`<span class="tag2 ${s.sig==='골든크로스'?'red':''}">${s.sig}</span>`:''}</td></tr>`).join('')}</table></div>`,
    '지역마다 가격지수에 6·12·24개월 이동평균을 적용해 같은 잣대로 나란히 놓았어요.')+
    card('추세 강도 비교 (6개월선 − 24개월선, %)',lines(keys.map(k=>({name:k,pts:gapS(k)})),{xl:ymL,ref:0,fmt:v=>v.toFixed(1)}),'0 위로 올라가면 상승 추세, 0 아래면 하락 추세예요. 누가 먼저 0을 뚫고 올라가는지 보세요.')+
    card('가격지수 (기간 첫 달=100)',lines(keys.map(k=>{ const i=RJ.R[k].i, b=i[from]||i.find(x=>x); return {name:k,pts:M.slice(from).map((m,j)=>[m,i[from+j]?i[from+j]/b*100:null])}; }),{xl:ymL,ref:100,fmt:v=>v.toFixed(0)}));
  bindRegs(); bindPeriod();
},
/* ④ 세부흐름분석 — 가격대·년식·평형 조건으로 단지를 묶어 흐름 보기 */
async band(){
  const k=LAB.reg in RJ.R?LAB.reg:'서울'; LAB.reg=k; LAB.bf=LAB.bf||{p:0,a:0,s:0};
  const lastOf=c=>c.series.length?c.series[c.series.length-1].p:0; const yr=new Date().getFullYear();
  const PB=[[0,'전체',0,1e9],[1,'3억 이하',0,30000],[2,'3~6억',30000,60000],[3,'6~10억',60000,100000],[4,'10~15억',100000,150000],[5,'15~20억',150000,200000],[6,'20억 넘게',200000,1e9]];
  const AB=[[0,'전체',-99,999],[1,'5년 이내',-99,5],[2,'6~10년',6,10],[3,'11~20년',11,20],[4,'21~30년',21,30],[5,'30년 넘게',31,999]];
  const SB=[[0,'전체',0,999],[1,'20평형대 이하 (~60㎡)',0,60],[2,'30평형대 (60~85㎡)',60.01,85.99],[3,'40평형대 (86~135㎡)',86,135],[4,'50평형 이상',135.01,999]];
  const inP=(c,b)=>{ const v=lastOf(c); return v>b[2]&&v<=b[3]; }, inA=(c,b)=>{ const a=yr-c.built; return a>=b[2]&&a<=b[3]; }, inSz=(c,b)=>c.band>=b[2]&&c.band<=b[3];
  const base=cxIn(k).filter(c=>c.series.length);
  const f=LAB.bf, pick=base.filter(c=>inP(c,PB[f.p])&&inA(c,AB[f.a])&&inSz(c,SB[f.s]));
  const share=(arr,fn)=>{ const t=base.length||1; return bars(arr.slice(1).map((b,i)=>({k:b[1],v:base.filter(c=>fn(c,b)).length/t*100,c:COLORS[i%COLORS.length]})),{fmt:v=>v.toFixed(0)+'%'}); };
  const chips=(arr,key)=>`<div class="chips">${arr.map(b=>`<button class="chip ${b[0]===f[key]?'on':''}" data-bf="${key}:${b[0]}">${b[1]}</button>`).join('')}</div>`;
  // 흐름: 시·군·구면 2015년부터(단지 파일), 넓은 지역이면 최근 1년(단지 목록의 월별 중위가)
  let trend='', note='';
  const chain=(seriesList,months)=>{ let cur=100; const out=[]; const last={}; months.forEach((m,t)=>{ const rs=[]; seriesList.forEach((s,si)=>{ const v=s[m]; if(!v) return; if(last[si]&&t-last[si][0]<=3) rs.push(Math.pow(v/last[si][1],1/(t-last[si][0]))); last[si]=[t,v]; }); if(rs.length>=3){ rs.sort((a,b)=>a-b); cur*=Math.max(.9,Math.min(1.1,rs[Math.floor(rs.length/2)])); } out.push([m,rs.length>=3||t===0?cur:null]); }); return out; };
  if(k.includes(' ')){ const d=await loadCx(k); const ss=pick.map(c=>d[c.id]).filter(x=>x&&x.s.length).map(x=>Object.fromEntries(x.s)); const months=[...new Set(ss.flatMap(o=>Object.keys(o)))].sort();
    const per=LAB.period, ms=months.slice(-Math.min(per,months.length)); trend=ss.length?lines([{name:'조건에 맞는 단지 지수',pts:chain(ss,ms),color:'#e8364a',w:2.6},{name:'거래가 있었던 단지 수',pts:[],color:'#8a909b'}].slice(0,1),{xl:ymL,fmt:v=>v.toFixed(0),ref:100})+`<span class="label" style="display:block;margin-top:8px">달마다 거래가 있었던 단지 수</span>`+lines([{name:'단지 수',pts:ms.map(m=>[m,ss.filter(o=>o[m]).length]),color:'#8a909b'}],{xl:ymL,zero:true,h:130}):'';
    note='같은 단지의 대표 면적 월별 중위가를 이어 붙인 지수예요(기간 첫 달=100). 2015년부터 볼 수 있어요.';
  } else { const ss=pick.map(c=>Object.fromEntries(c.series.map(x=>[x.m,x.p]))); const months=[...new Set(ss.flatMap(o=>Object.keys(o)))].sort();
    trend=ss.length?lines([{name:'조건에 맞는 단지 지수',pts:chain(ss,months),color:'#e8364a',w:2.6}],{xl:ymL,fmt:v=>v.toFixed(0),ref:100})+`<span class="label" style="display:block;margin-top:8px">달마다 거래가 있었던 단지 수</span>`+lines([{name:'단지 수',pts:months.map(m=>[m,ss.filter(o=>o[m]).length]),color:'#8a909b'}],{xl:ymL,zero:true,h:130}):'';
    note='시·도처럼 넓은 지역은 최근 1년 흐름을 보여 줘요. 시·군·구를 고르면 2015년부터 볼 수 있어요.'; }
  const rows=pick.map(c=>({c,s:sum(c),ch:c.series.length>=6&&c.series[0].p?(lastOf(c)/c.series[0].p-1)*100:null})).sort((a,b)=>b.c.cnt-a.c.cnt);
  $('labBody').innerHTML=card('세부흐름분석 (가격대·년식·평형)',`<div class="lab-row"><select class="search lab-sel" id="bdReg">${allRegionOptions(k)}</select>${k.includes(' ')?periodChips():''}</div>
    <span class="label" style="display:block;margin-top:10px">가격대 (대표 면적 최근 거래)</span>${chips(PB,'p')}<span class="label" style="display:block;margin-top:8px">년식</span>${chips(AB,'a')}<span class="label" style="display:block;margin-top:8px">평형</span>${chips(SB,'s')}
    <div class="lab-kpis mt"><div><small>조건에 맞는 단지</small><b>${pick.length.toLocaleString()}곳</b><small>전체 ${base.length.toLocaleString()}곳 중</small></div><div><small>최근 1년 거래</small><b>${pick.reduce((a,c)=>a+c.cnt,0).toLocaleString()}건</b></div><div><small>대표 면적 중위가</small><b>${pick.length?fmtS(pick.map(lastOf).sort((a,b)=>a-b)[Math.floor(pick.length/2)]):'-'}</b></div></div>
    ${trend||'<div class="empty">조건에 맞는 단지가 없어요. 조건을 넓혀 보세요.</div>'}`,note)+
    card('이 지역 단지 분포 (표본 비율)',`<div class="lab-3"><div><span class="label">가격대</span>${share(PB,inP)}</div><div><span class="label">년식</span>${share(AB,inA)}</div><div><span class="label">평형</span>${share(SB,inSz)}</div></div>`,'지역 안 단지가 어느 구간에 몰려 있는지 보여 줘요.')+
    card('조건에 맞는 단지',`<div class="lab-tbl" style="max-height:560px"><table class="tr"><tr><th>단지</th><th>최근 거래</th><th>1년 변동</th><th>고점 대비</th><th>1년 거래</th></tr>${rows.slice(0,100).map(({c,s,ch})=>cxRow(c,`<td>${fmtS(lastOf(c))}</td><td>${cpct(ch)}</td><td>${s&&s.drop!=null?cpct(s.drop):'-'}</td><td>${c.cnt}건</td>`)).join('')||'<tr><td colspan="5" class="empty">없어요</td></tr>'}</table></div>`);
  $('bdReg').onchange=e=>{ LAB.reg=e.target.value; renderLab(); }; bindPeriod();
  document.querySelectorAll('[data-bf]').forEach(b=>b.onclick=()=>{ const [key,v]=b.dataset.bf.split(':'); LAB.bf={...LAB.bf,[key]:+v}; renderLab(); });
},
/* ⑤ 시도단위 멀티분석 */
async multi(){
  const X=await loadExtra(); const M=RJ.months; const ks=TOPS(k=>RJ.R[k]&&RJ.R[k].i&&RJ.R[k].i.length);
  LAB.msort=LAB.msort||'c12';
  const rows=ks.map(k=>{ const SP=supplyOf(X,k), U=unsoldOf(X,k), G=migrOf(X,k); return {k,ppa:py(recentAvg(RJ.R[k].p,12)),c1:idxChg(k,1),c3:idxChg(k,3),c12:idxChg(k,12),c36:idxChg(k,36),vol:volChg(k),jr:jrLast(k),wk:weekChg(X.rb,k,1),
    un:lastKV(U)[1],mg:Object.keys(G).length?Object.keys(G).sort().slice(-12).reduce((s,m)=>s+(G[m]||0),0):null,up:sumRange(SP.mv,ymAdd(0),ymAdd(24)),ph:phaseOf(k)}; });
  const grp=rows.filter(r=>GROUPS.includes(r.k)), sd=rows.filter(r=>!GROUPS.includes(r.k)).sort((a,b)=>(b[LAB.msort]??-1e9)-(a[LAB.msort]??-1e9));
  const COLS=[['ppa','평당가'],['c1','1개월'],['c3','3개월'],['c12','1년'],['c36','3년'],['wk','주간'],['vol','거래량'],['jr','전세가율'],['un','미분양'],['mg','순이동 1년'],['up','2년 입주']];
  const cell=(r,c)=>{ const v=r[c]; if(v==null) return '-'; if(['c1','c3','c12','c36','wk','vol'].includes(c)) return cpct(v); if(c==='ppa') return v.toLocaleString()+'만'; if(c==='jr') return v.toFixed(0)+'%'; if(c==='mg') return `<span style="color:${v>=0?'#e8364a':'#2f6fd6'}">${(v>=0?'+':'')+v.toLocaleString()}</span>`; return v.toLocaleString(); };
  const tr=r=>`<tr data-go-r="${esc(r.k)}" style="cursor:pointer"><td><b>${esc(r.k)}</b>${r.ph?` <small style="color:${PHC[r.ph]};font-weight:800">${r.ph}</small>`:''}</td>${COLS.map(([c])=>`<td>${cell(r,c)}</td>`).join('')}</tr>`;
  const from=Math.max(0,M.length-36);
  $('labBody').innerHTML=card('시도단위 멀티분석',`<div class="lab-tbl"><table class="tr"><tr><th>지역</th>${COLS.map(([c,t])=>`<th data-ms="${c}" style="cursor:pointer;${c===LAB.msort?'color:var(--accent)':''}">${t}${c===LAB.msort?' ▼':''}</th>`).join('')}</tr>${grp.map(tr).join('')}${sd.map(tr).join('')}</table></div>`,
    '가격지수 변동은 손품 실거래 지수, 주간은 부동산원 주간 매매지수, 거래량은 최근 3개월을 1년 전과 비교한 값이에요. 머리글을 누르면 그 기준으로 정렬하고, 지역을 누르면 지역분석으로 가요.')+
    card('시·도별 가격지수 3년 흐름',`<div class="lab-spark">${sd.map(r=>{ const i=RJ.R[r.k].i.slice(from).map(v=>v?v/10:null); return `<div data-go-r="${esc(r.k)}" style="cursor:pointer"><b>${esc(r.k)}</b> ${cpct(r.c36)}${spark(i,(r.c36||0)>=0?'#e8364a':'#2f6fd6',150,40)}</div>`; }).join('')}</div>`);
  document.querySelectorAll('[data-ms]').forEach(b=>b.onclick=()=>{ LAB.msort=b.dataset.ms; renderLab(); });
  document.querySelectorAll('[data-go-r]').forEach(t=>t.onclick=()=>{ LAB.reg=t.dataset.goR; LAB.tab='region'; LAB.rsub='sum'; renderLab(); window.scrollTo(0,0); });
},
/* ⑥ 전국 부동산 현황판 */
async board(){
  const X=await loadExtra(); const W=X.rb; const top=RJ.R['전국']?'전국':'수도권';
  const wk=k=>weekChg(W,k,1); const wkS=weekSeries(W,'wsale',top)||weekSeries(W,'wsale','수도권');
  const weeks=wkS?Object.keys(wkS).sort():[]; const lastW=weeks.length?(W.wsale.labels&&W.wsale.labels[weeks[weeks.length-1]])||weeks[weeks.length-1]:'';
  const U=unsoldOf(X,top), SP=supplyOf(X,top); const rate=X.ma&&X.ma.series?X.ma.series.find(s=>s.id==='IRSTCB01KRM156N'):null; const rl=rate&&rate.pts.length?rate.pts[rate.pts.length-1]:null;
  const kp=(t,v,s='')=>`<div><small>${t}</small><b>${v}</b>${s?`<small>${s}</small>`:''}</div>`;
  const [um,uv]=lastKV(U);
  // 주간 히트맵 (시·도 × 최근 8주)
  const sidos=['전국','수도권','지방',...SIDO_ORDER].filter(k=>weekSeries(W,'wsale',k));
  const heat=(()=>{ if(!sidos.length||!weeks.length) return '<div class="empty">주간 지수를 받아 오는 중이에요.</div>'; const ws=weeks.slice(-9);
    const col=v=>v==null?'#f1f3f6':v>=.2?'#e8364a':v>=.05?'#ff8a95':v>-.05?'#eef0f4':v>-.2?'#8fb5f0':'#2f6fd6';
    return `<div class="lab-tbl"><table class="tr lab-heat"><tr><th>지역</th>${ws.slice(1).map(w=>`<th>${esc(((W.wsale.labels||{})[w]||w).slice(5)||w)}</th>`).join('')}</tr>${sidos.map(k=>{ const s=weekSeries(W,'wsale',k); return `<tr><td><b>${esc(k)}</b></td>${ws.slice(1).map((w,j)=>{ const a=s[ws[j]],b=s[w]; const v=a&&b?(b/a-1)*100:null; return `<td style="background:${col(v)};color:${v!=null&&Math.abs(v)>=.2?'#fff':'#1b1d22'};text-align:center">${v==null?'':(v>=0?'+':'')+v.toFixed(2)}</td>`; }).join('')}</tr>`; }).join('')}</table></div>`; })();
  const gu=regionKeys().filter(k=>weekSeries(W,'wsale',k)).map(k=>({k,v:wk(k)})).filter(x=>x.v!=null).sort((a,b)=>b.v-a.v);
  const mo=regionKeys().map(k=>({k,v:idxChg(k,3)})).filter(x=>x.v!=null&&RJ.R[x.k].n.slice(-13,-1).reduce((a,b)=>a+b,0)>=60).sort((a,b)=>b.v-a.v);
  const soon=X.sp?X.sp.sch.filter(x=>x.rb&&x.rb>=new Date().toISOString().slice(0,10)).slice(0,10):[];
  $('labBody').innerHTML=card(`전국 부동산 현황판`,`<div class="lab-kpis lab-kpis6">${kp(`${top} 주간 매매지수`,cpct(wk(top)),lastW?String(lastW)+' 기준':'')}${kp('지방 주간 매매지수',cpct(wk('지방')))}${kp(`${top} 실거래 지수 1년`,cpct(idxChg(top,12)))}${kp(`${top} 거래량 (1년 전 대비)`,cpct(volChg(top)),'최근 3개월')}
    ${kp(`${top} 미분양`,uv!=null?uv.toLocaleString()+'호':'-',um?ymL(um):'')}${kp('앞으로 12개월 입주',sumRange(SP.mv,ymAdd(0),ymAdd(12)).toLocaleString()+'세대')}${kp('기준금리',rl?(+rl[1]).toFixed(2)+'%':'-',rl?ymL(rl[0]):'')}${kp('전세가율',jrLast(top)!=null?jrLast(top).toFixed(0)+'%':'-')}</div>`,
    '부동산원 주간 지수, 국토부 실거래, 미분양, 청약홈 입주 물량, 기준금리를 한 화면에 모았어요.')+
    card('시·도별 주간 매매지수 변동 (%)',heat,'빨갈수록 많이 오르고, 파랄수록 많이 내렸어요(부동산원 주간 아파트 매매가격지수).')+
    `<div class="lab-2">${card('이번 주 많이 오른 곳 (주간)',gu.length?bars(gu.slice(0,12).map(x=>({k:x.k,v:x.v,c:'#e8364a'})),{fmt:v=>pct(v).replace('.0','')}):'<div class="empty">주간 자료 준비 중</div>')}${card('이번 주 많이 내린 곳 (주간)',gu.length?bars(gu.slice(-12).reverse().map(x=>({k:x.k,v:x.v,c:'#2f6fd6'})),{fmt:v=>pct(v)}):'<div class="empty">주간 자료 준비 중</div>')}</div>`+
    `<div class="lab-2">${card('최근 3개월 실거래 상승 상위',bars(mo.slice(0,12).map(x=>({k:x.k,v:x.v,c:'#e8364a'})),{fmt:pct}))}${card('최근 3개월 실거래 하락 상위',bars(mo.slice(-12).reverse().map(x=>({k:x.k,v:x.v,c:'#2f6fd6'})),{fmt:pct}))}</div>`+
    card('곧 열리는 청약',soon.length?`<div class="lab-tbl"><table class="tr"><tr><th>단지</th><th>접수</th><th>세대</th></tr>${soon.map(x=>`<tr><td><b>${esc(x.n)}</b><br><small style="color:var(--sub)">${esc(x.a)}</small></td><td>${esc(x.rb)}</td><td>${x.h.toLocaleString()}</td></tr>`).join('')}</table></div>`:'<div class="empty">곧 열리는 청약이 없어요.</div>');
},
/* 데이터맵 (겹쳐 보는 정보 확장) */
async dmap(){
  const X=await loadExtra(); const Y=await loadExtra2();
  const MET=[['c1','1년 가격 변동'],['c3','3년 가격 변동'],['ppa','평당 가격'],['jr','전세가율'],['vol','거래량 증감'],['drop','고점 대비'],['age','평균 년식'],['lead','대장 단지 평당가'],['up','2년 입주 예정'],['un','미분양'],['mg','1년 순이동'],['pop','인구'],['inc','1인당 소득'],['wk','주간 변동'],['school','학교 수'],['acad','학원 수'],['clinic','병원·의원 수'],['store','상가 업소 수'],['storep','인구 1천 명당 상가'],['food','음식점 수'],['avoid','기피시설(화장·봉안)'],['job','일자리(종사자 수)'],['jobr','인구 대비 일자리']];
  LAB.met=MET.some(m=>m[0]===LAB.met)?LAB.met:'c1'; const M=RJ.months, end=M.length-1;
  const drops={}, ages={}, leads={}; const yr=new Date().getFullYear(); CX.forEach(c=>{ const k=regOf(c); const s=sum(c); if(s&&s.drop!=null) (drops[k]=drops[k]||[]).push(s.drop); (ages[k]=ages[k]||[]).push(yr-c.built); if(s&&s.ppa) leads[k]=Math.max(leads[k]||0,py(s.ppa)); });
  const medv=a=>{ const s=[...a].sort((x,y)=>x-y); return s.length?s[Math.floor(s.length/2)]:null; };
  const val=k=>{ const r=RJ.R[k]; switch(LAB.met){
    case 'c1': return idxChg(k,12); case 'c3': return idxChg(k,36);
    case 'ppa': { const v=recentAvg(r.p,12); return v?py(v):null; }
    case 'jr': return jrLast(k);
    case 'vol': { const a=r.n.slice(end-3,end).reduce((x,y)=>x+y,0), b=r.n.slice(end-15,end-12).reduce((x,y)=>x+y,0); return b>=20?(a/b-1)*100:null; }
    case 'drop': return drops[k]&&drops[k].length>=3?medv(drops[k]):null;
    case 'age': return ages[k]&&ages[k].length>=3?ages[k].reduce((a,b)=>a+b,0)/ages[k].length:null;
    case 'lead': return leads[k]||null;
    case 'up': { const v=sumRange(supplyOf(X,k).mv,ymAdd(0),ymAdd(24)); return v||null; }
    case 'un': return lastKV(unsoldOf(X,k))[1];
    case 'mg': { const G=migrOf(X,k); return Object.keys(G).length?Object.keys(G).sort().slice(-12).reduce((s,m)=>s+(G[m]||0),0):null; }
    case 'pop': return lastKV(popOf(X,k))[1];
    case 'inc': { const v=incOf(X,k); return v?v.v:null; }
    case 'wk': return weekChg(X.rb,k,1);
    case 'school': { const p=poiOf(X,k); return p&&p.school; } case 'acad': { const p=poiOf(X,k); return p&&p.acad; } case 'clinic': { const p=poiOf(X,k); return p&&p.clinic; }
    case 'store': { const p=poiOf(X,k); return p&&p.store; } case 'food': { const p=poiOf(X,k); return p&&p.food; }
    case 'storep': { const p=poiOf(X,k), n=lastKV(popOf(X,k))[1]; return p&&p.store&&n?p.store/n*1000:null; }
    case 'avoid': { if(!(X.poi&&X.poi.avoid)) return null; const p=poiOf(X,k); return p?p.avoid:0; }
    case 'job': return empOf(Y,k);
    case 'jobr': { const e=empOf(Y,k), p=lastKV(popOf(X,k))[1]; return e&&p?e/p*100:null; } } };
  const PCT=['c1','c3','vol','drop','wk'];
  const f=v=>{ switch(LAB.met){ case 'ppa': case 'lead': case 'inc': return Math.round(v).toLocaleString()+'만'; case 'jr': return Math.round(v)+'%'; case 'age': return v.toFixed(0)+'년'; case 'up': return Math.round(v).toLocaleString()+'세대'; case 'un': return Math.round(v).toLocaleString()+'호'; case 'mg': return (v>=0?'+':'')+Math.round(v).toLocaleString()+'명'; case 'pop': return (v/10000).toFixed(1)+'만명'; case 'school': case 'acad': case 'clinic': case 'store': case 'food': case 'avoid': return Math.round(v).toLocaleString()+'곳'; case 'storep': return Math.round(v)+'곳'; case 'job': return v>=10000?(v/10000).toFixed(1)+'만명':Math.round(v).toLocaleString()+'명'; case 'jobr': return Math.round(v)+'명'; default: return LAB.met==='wk'?pct(v).replace(/(\.\d)%/,'$1%'):pct(v); } };
  const rows=regionKeys().filter(k=>inS(k)).map(k=>({k,v:val(k)})).filter(x=>x.v!=null&&isFinite(x.v)).sort((a,b)=>b.v-a.v);
  const vs=rows.map(r=>r.v).sort((a,b)=>a-b), q=p=>vs[Math.min(vs.length-1,Math.floor(p*vs.length))];
  const PAL=['#2f6fd6','#7aa7ec','#c9ccd4','#ff9a7a','#e8364a'];
  const cut=['c1','c3','vol'].includes(LAB.met)?[-10,-2,2,10]:LAB.met==='wk'?[-.1,-.02,.02,.1]:LAB.met==='mg'?[-3000,-300,300,3000]:[q(.2),q(.4),q(.6),q(.8)];
  const colr=v=>PAL[cut.filter(c=>v>c).length];
  const NOTE={c1:'손품 가격지수 기준 최근 12개월 변동이에요.',c3:'손품 가격지수 기준 최근 36개월 변동이에요.',ppa:'최근 12개월 ㎡당 중위 거래가를 평당으로 바꿨어요.',jr:'최근 분기 단지별 전세가율의 중앙값이에요.',vol:'직전 3개월 거래량을 1년 전 같은 기간과 비교했어요.',drop:'지역 안 단지들의 실거래 최고가 대비 지금 가격의 중앙값이에요.',
    age:'지역 안 단지들의 평균 년식이에요(올해 − 준공연도).',lead:'지역에서 평당가가 가장 높은 단지의 평당가예요.',up:'청약홈 공고 기준 앞으로 24개월 입주 예정 세대수예요.',un:'가장 최근 달 미분양 주택 수예요(KOSIS).',mg:'최근 12개월 전입 − 전출이에요(KOSIS).',pop:'주민등록 인구예요(KOSIS).',inc:'국세청 근로소득 연말정산 총급여 ÷ 인원이에요.',wk:'부동산원 주간 아파트 매매가격지수의 최근 1주 변동이에요.',school:'운영 중인 초·중·고등학교 수예요(전국초중등학교위치표준데이터).',acad:'상가정보의 학원 수예요. 학원가가 큰 곳은 학군 수요가 커요.',clinic:'상가정보의 병원·의원 수예요.',store:'소상공인시장진흥공단 상가(상권)정보에 등록된 영업 중인 업소 수예요. 많을수록 상권이 커요.',storep:'주민 1천 명당 상가 업소 수예요. 높으면 밖에서 찾아오는 상권, 낮으면 주거 위주 동네예요.',food:'상가정보의 음식점 수예요.',avoid:'보건복지부 화장시설·봉안시설 현황이에요. 0곳인 지역도 함께 보여 줘요.',job:'그 지역 사업체에서 일하는 사람 수예요(통계청 전국사업체조사). 일자리가 많은 곳은 출퇴근 수요가 커요.',jobr:'주민 100명당 그 지역 일자리 수예요. 100명이 넘으면 밖에서 일하러 들어오는 사람이 더 많은 직장 밀집지예요.'};
  $('labBody').innerHTML=card('데이터맵',`<div class="lab-row"><div class="chips">${MET.map(([k,t])=>`<button class="chip ${k===LAB.met?'on':''}" data-met="${k}">${t}</button>`).join('')}</div>${sidoChips()}</div>
    <div class="lab-2"><div>${mapBox(480)}</div><div class="lab-tbl" style="max-height:500px">${rows.length?bars(rows.map(x=>({k:x.k,v:x.v,c:colr(x.v)})),{fmt:f}):'<div class="empty">이 정보는 아직 자료가 없어요.</div>'}</div></div>`,NOTE[LAB.met]+' 지역을 누르면 그 지역 지역분석으로 이동해요.');
  document.querySelectorAll('[data-met]').forEach(b=>b.onclick=()=>{ LAB.met=b.dataset.met; renderLab(); }); bindSido();
  const C=regionCenters(); const fmtC=v=>f(v).replace('.0','');
  const leg=[`~${fmtC(cut[0])}`,`${fmtC(cut[0])}~${fmtC(cut[1])}`,`${fmtC(cut[1])}~${fmtC(cut[2])}`,`${fmtC(cut[2])}~${fmtC(cut[3])}`,`${fmtC(cut[3])}~`].map((t,i)=>`<span><i style="background:${PAL[i]}"></i>${t}</span>`).join('');
  const vmap=Object.fromEntries(rows.map(r=>[r.k,r.v])); const go=k=>{ LAB.reg=k in RJ.R?k:LAB.reg; LAB.tab='region'; LAB.rsub='sum'; renderLab(); window.scrollTo(0,0); };
  const ok=await drawPolys(vmap,colr,fmtC,leg,go);
  if(!ok) drawDots(rows.filter(r=>C[r.k]).map(r=>({lat:C[r.k][0],lng:C[r.k][1],r:17,color:colr(r.v),label:fmtC(r.v),title:r.k+' '+f(r.v),onclick:()=>go(r.k)})),leg);
},
/* 전체메뉴 지도 */
async guide(){
  const D={board:'전국 주간 지수·거래량·미분양·입주·금리를 한 화면에',multi:'시·도를 한 표에 놓고 가격·거래·공급·인구 비교',weekly:'부동산원 주간 매매·전세 지수 지도와 랭킹 이력',index:'실거래로 만든 손품 가격지수(매매·전세)',volume:'거래량이 늘어난 곳·줄어든 곳 지도',buyer:'다른 지역 사람이 사는 비중(외지인 거래)',macro:'금리·환율·물가 등 경제지표',income:'시·군·구별 근로소득',
    region:'한 지역을 골라 가격·거래·전세·공급·미분양·인구·소득을 한곳에',supply:'입주·분양 물량과 청약 일정',unsold:'미분양과 인구 이동',jr:'전세가율 지도와 높은 단지',jtrend:'지역·단지 매매·전세 추이',
    rcmp:'후보 지역 4곳을 나란히 비교',rtech:'후보 지역의 이동평균 추세를 같은 잣대로',corr:'지역별 상승률과 같이 움직이는 지역',
    flow:'상승·둔화·하락·회복 4분면과 흐름이 바뀐 지역',lead:'비싼 단지 50곳으로 만든 선도지수',agesize:'년식·평형별 가격 흐름',band:'가격대·년식·평형 조건으로 묶은 단지들의 흐름',tech:'지역 가격지수 이동평균·골든크로스',
    peak:'실거래 최고가 대비 지금 가격',leader:'지역별 대장 아파트',pop:'인구와 대장 아파트 시세',tier:'아파트 급지표',cmp:'관심 단지 시세 비교',cxtech:'단지 이동평균 분석',gap:'매매−전세 갭이 작은 단지',
    dmap:'23가지 정보를 지도에 칠해 비교 (위성·지적편집도·지도 저장)',report:'데이터로 매주 자동으로 쓰는 시장 요약',policy:'규제지역·토지거래허가구역 지도와 정책 흐름',plan:'시·도 도시기본계획 요약 (도심·부도심·계획인구)',demand:'부동산원 매매·전세 수급, 전환율, 전망지수',dong:'시·도 → 구·군 → 읍·면·동으로 좁혀 보는 동네 분석',cmpet:'청약홈 아파트 청약 경쟁률 (단지·주택형별)',afford:'주택구입부담지수·가계대출·통화량',foreign:'시·군·구 외국인 주민',forecast:'최근 두 달 최종 거래량 추정과 3개월 예측',landp:'토지거래허가 통계와 허가구역',honey:'가격·거래량으로 본 시장 순환',season:'거래가 몰리는 달',guide:'이 화면',src:'자료마다 어디서 언제 받는지'};
  $('labBody').innerHTML=card('전체메뉴 지도',`<p style="margin-bottom:10px">큰 흐름(시장) → 지역 → 비교 → 타이밍 → 단지 순서로 좁혀 가면 돼요.</p><div class="lab-guide">${BUNDLES.map(([b,ts],i)=>`<div class="lg-step"><div class="lg-h">${esc(b)}</div>${ts.map(([k,t])=>`<div class="lg-i" data-lt2="${k}"><b>${esc(t)}</b><small>${esc(D[k]||'')}</small></div>`).join('')}</div>`).join('')}</div>`);
  document.querySelectorAll('[data-lt2]').forEach(b=>b.onclick=()=>{ LAB.tab=b.dataset.lt2; renderLab(); window.scrollTo(0,0); });
},
/* 통계 출처 */
async src(){
  const X=await loadExtra();
  const T=[['아파트 매매·전월세 실거래','국토교통부 실거래가 공개시스템','매일 (계약 후 30일 안 신고)','매일 새벽 5시 · 장기 분석은 주 1회','단지·지역 시세, 손품 지수, 거래량, 전세가율',RJ.updated],
    ['주간 아파트 매매·전세 가격지수, 매매수급','한국부동산원 R-ONE','매주 목요일','매주 목요일 오후','주간 증감·랭킹, 현황판',X.rb&&X.rb.updated],
    ['매입자 거주지별 아파트 거래','한국부동산원 R-ONE','매월','매주 목요일','외지인 거래',X.rb&&X.rb.updated],
    ['분양 공고·입주 예정·청약 일정','한국부동산원 청약홈 (공공데이터포털)','수시','매일 새벽','입주·분양, 지역분석',X.sp&&X.sp.updated],
    ['시·군·구별 미분양','국토교통부 (KOSIS)','매월 말','매일 새벽','미분양, 지역분석',X.ko&&X.ko.updated],
    ['시·군·구별 인구 이동·주민등록 인구','국가데이터처 (KOSIS)','매월','매일 새벽','인구·이동, 지역분석',X.ko&&X.ko.updated],
    ['시·군·구별 근로소득','국세청 국세통계 (KOSIS)','매년','매주 일요일','소득',X.ko&&X.ko.updated],
    ['금리·환율·물가·주택가격지수','FRED (미국 세인트루이스 연준 공개 자료)','매월·분기','매주','시장 지표',X.ma&&X.ma.updated],
    ['전세수급·전월세전환율·거래지수·전망지수','한국부동산원 R-ONE','매주·매월','매주 금요일','수급·전망',''],
    ['주택구입부담지수·가계대출·통화량·외국인 주민·토지거래허가','한국주택금융공사·한국은행·행정안전부 등 (KOSIS)','분기·매월·매년','매일 새벽','구입부담·대출, 외국인 주민, 토지거래허가',''],
    ['학교 위치, 학원·병원 상가 정보','공공데이터포털 (교육부 표준데이터, 소상공인시장진흥공단)','수시','매주 일요일','데이터맵, 지역분석',''],
    ['규제지역·정책, 도시기본계획','정부·시도 발표 (손품협회 정리)','수시','바뀔 때마다','정책·규제지역, 도시기본계획',''],
    ['시·군·구 경계','통계청 (2013년 경계)','-','-','데이터맵·지도',''],
    ['단지 좌표','OpenStreetMap Nominatim','-','새 단지가 생길 때','임장 지도','']];
  $('labBody').innerHTML=card('통계 출처 (공표 주기)',`<div class="lab-tbl"><table class="tr"><tr><th>자료</th><th>출처</th><th>공표 주기</th><th>손품협회 갱신</th><th>쓰는 화면</th><th>마지막 받은 날</th></tr>${T.map(r=>`<tr><td><b>${esc(r[0])}</b></td><td>${esc(r[1])}</td><td>${esc(r[2])}</td><td>${esc(r[3])}</td><td><small>${esc(r[4])}</small></td><td>${esc(r[5]||'-')}</td></tr>`).join('')}</table></div>`,
    '모두 공개된 공공 자료예요. 손품협회는 이 자료를 정리해 보여 주는 개인 사이트이며 투자 권유가 아닙니다.');
},
});

/* ─────────── 4차: 수급·전망 · 구입부담·대출·통화량 · 외국인 주민 · 경제지표(한국/글로벌) ─────────── */
let X2=null;
async function loadExtra2(){ if(X2) return X2; const g=u=>getJSON(u).catch(()=>null); const [r2,k2]=await Promise.all([g('/hist/reb2.json'),g('/hist/kosis2.json')]); return X2={r2,k2}; }
// R[지역][항목]{시점} 에서 항목 하나 고르기
function pickItem(d,pat){ if(!d) return null; const ks=Object.keys(d); const k=(pat&&ks.find(x=>pat.test(x)))||ks[0]; return k?{name:k,s:d[k]}:null; }
function seriesOf(src,k,pat){ if(!src||!src.R) return null; const d=src.R[k]; return pickItem(d,pat); }
const prdL=p=>{ p=String(p); if(/^\d{6}$/.test(p)){ const y=p.slice(0,4), r=+p.slice(4); return (r>=1&&r<=12)?y+'.'+String(r).padStart(2,'0'):p; } if(/^\d{4}Q\d$/.test(p)) return p.slice(2,4)+'.'+p.slice(5)+'Q'; return p; };
const qL=(src)=>src&&src.prd==='Q'?(p=>{ p=String(p); return p.slice(0,4)+'.'+(+p.slice(4))+'Q'; }):prdL;
const wkL=(W)=>p=>((W&&W.labels&&W.labels[p])||p).slice(2);
function availRegions(src){ return src&&src.R?Object.keys(src.R):[]; }
function regPick(id,list,val){ return `<select class="search lab-sel" id="${id}">${list.map(k=>`<option ${k===val?'selected':''}>${esc(k)}</option>`).join('')}</select>`; }
function orderRegs(list){ const top=['전국','수도권','지방',...SIDO_ORDER]; return [...top.filter(k=>list.includes(k)),...list.filter(k=>!top.includes(k)).sort()]; }
function lastOfS(s){ const ks=Object.keys(s||{}).sort(); return ks.length?[ks[ks.length-1],s[ks[ks.length-1]]]:[null,null]; }

Object.assign(VIEWS,{
/* 수급·전망 (부동산원) */
async demand(){
  const X=await loadExtra(); const Y=await loadExtra2(); const W=X.rb, R2=Y.r2||{};
  const srcs=[['wsd','매매수급동향 (주간)',W&&W.wsd,/수급|지수/,'100보다 크면 사려는 사람이 더 많아요(매수 우위).',wkL(W&&W.wsd)],['jsd','전세수급동향 (주간)',R2.jsd,/수급|지수/,'100보다 크면 전세 구하는 사람이 더 많아요(전세 공급 부족).',wkL(R2.jsd)],
    ['conv','전월세전환율 (월)',R2.conv,/전환율|아파트/,'전세를 월세로 바꿀 때 적용되는 연 이율이에요. 높을수록 월세 부담이 커요.',prdL],['tact','매매거래지수 (월)',R2.tact,/거래|지수/,'100보다 크면 거래가 활발해요.',prdL],['outl','가격 전망지수 (월)',R2.outl,/전망|매매/,'100보다 크면 오를 거라 보는 공인중개사가 더 많아요.',prdL]];
  const have=srcs.filter(s=>s[2]&&s[2].R&&Object.keys(s[2].R).length);
  if(!have.length){ $('labBody').innerHTML=card('수급·전망','<div class="empty">부동산원 수급·전환율·전망 지표를 받아 오는 중이에요. 매주 금요일에 새로 받아 와요.</div>'); return; }
  const regs=orderRegs([...new Set(have.flatMap(s=>availRegions(s[2])))]); const k=regs.includes(LAB.dreg)?LAB.dreg:(regs.includes('전국')?'전국':regs[0]); LAB.dreg=k;
  const body=have.map(([id,t,src,pat,note,xl])=>{ const it=seriesOf(src,k,pat); if(!it) return card(t+' · '+esc(k),'<div class="empty">이 지역 자료가 없어요.</div>');
    const ks=Object.keys(it.s).sort().slice(id==='wsd'||id==='jsd'?-104:-60); const [lm,lv]=lastOfS(it.s);
    const rank=availRegions(src).filter(r=>r!==k&&(isTop(r)?true:inS(r))).map(r=>{ const x=seriesOf(src,r,pat); const v=x?lastOfS(x.s)[1]:null; return {k:r,v}; }).filter(x=>x.v!=null).sort((a,b)=>b.v-a.v);
    return card(`${t} · ${esc(k)} <small style="color:var(--sub);font-weight:500">${esc(it.name)}</small>`,`<div class="lab-kpis"><div><small>최근 (${esc(xl(lm))})</small><b>${lv!=null?(+lv).toFixed(1):'-'}</b></div></div>${lines([{name:it.name,pts:ks.map(p=>[p,it.s[p]]),color:'#6a5ae0'}],{xl,fmt:v=>(+v).toFixed(1),ref:id==='conv'?null:100})}
      ${rank.length>1?`<details class="mt"><summary style="cursor:pointer;color:var(--sub)">지역별 최근 값 보기 (${rank.length}곳)</summary><div class="lab-tbl" style="max-height:360px">${bars(rank.map(x=>({k:x.k,v:x.v,c:x.v>=100?'#e8364a':'#2f6fd6'})),{fmt:v=>(+v).toFixed(1)})}</div></details>`:''}`,note+` 자료: 한국부동산원 ${esc(src.table||'')}`); }).join('');
  $('labBody').innerHTML=card('수급·전망 (한국부동산원)',`<div class="lab-row">${regPick('dmReg',regs,k)}${sidoChips()}</div>`,'공인중개사 설문으로 만든 수급·전망 지수와 전월세전환율이에요. 실거래보다 한발 앞서 움직이는 경우가 많아요.')+body;
  $('dmReg').onchange=e=>{ LAB.dreg=e.target.value; renderLab(); }; bindSido();
},
/* 구입부담·가계대출·통화량 */
async afford(){
  const Y=await loadExtra2(); const K2=Y.k2||{};
  const blocks=[];
  if(K2.hai&&K2.hai.R){ const regs=orderRegs(availRegions(K2.hai)); const k=regs.includes(LAB.areg)?LAB.areg:(regs.includes('서울')?'서울':regs[0]); LAB.areg=k;
    const multi=['전국','서울','경기','인천','부산','대구'].filter(r=>K2.hai.R[r]).slice(0,5); const sel=[...new Set([k,...multi])].slice(0,5);
    const sers=sel.map((r,i)=>{ const it=seriesOf(K2.hai,r,/부담|지수/); return it?{name:r,pts:Object.keys(it.s).sort().map(p=>[p,it.s[p]]),color:COLORS[i]}:null; }).filter(Boolean);
    const rank=regs.map(r=>{ const it=seriesOf(K2.hai,r,/부담|지수/); return {k:r,v:it?lastOfS(it.s)[1]:null}; }).filter(x=>x.v!=null).sort((a,b)=>b.v-a.v);
    blocks.push(card('주택구입부담지수 (K-HAI)',`<div class="lab-row">${regPick('afReg',regs,k)}</div>${lines(sers,{xl:qL(K2.hai),fmt:v=>(+v).toFixed(0),ref:100,legend:true})}<span class="label" style="display:block;margin-top:8px">지역별 최근 값</span>${bars(rank.map(x=>({k:x.k,v:x.v,c:x.v>=100?'#e8364a':'#6a5ae0',hi:x.k===k})),{fmt:v=>(+v).toFixed(0)})}`,
      '중간 소득 가구가 중간 가격 주택을 대출로 살 때 갚는 부담이에요. 100이면 소득의 약 25%를 원리금으로 낸다는 뜻이고, 높을수록 집 사기 버거워요. 자료: '+esc(K2.hai.table||'한국주택금융공사')));
  }
  if(K2.loan&&K2.loan.R){ const regs=orderRegs(availRegions(K2.loan)); const k=regs.includes(LAB.lreg2)?LAB.lreg2:(regs.includes('서울')?'서울':regs[0]); LAB.lreg2=k; const it=seriesOf(K2.loan,k,/가계|대출|잔액/);
    const yoy=s=>{ const ks=Object.keys(s).sort(); return ks.map((p,j)=>{ const q=ks.find(x=>x===String(+p.slice(0,4)-1)+p.slice(4)); return [p,q&&s[q]?(s[p]/s[q]-1)*100:null]; }); };
    const rank=regs.filter(r=>!GROUPS.includes(r)).map(r=>{ const x=seriesOf(K2.loan,r,/가계|대출|잔액/); if(!x) return null; const y=yoy(x.s).filter(p=>p[1]!=null); return y.length?{k:r,v:y[y.length-1][1]}:null; }).filter(Boolean).sort((a,b)=>b.v-a.v);
    blocks.push(card('지역별 가계대출',`<div class="lab-row">${regPick('lnReg',regs,k)}</div>${it?lines([{name:'잔액',pts:Object.keys(it.s).sort().slice(-120).map(p=>[p,it.s[p]]),color:'#2f6fd6'}],{xl:qL(K2.loan),fmt:v=>Math.round(v).toLocaleString()})+`<span class="label" style="display:block;margin-top:8px">1년 전보다 증가율</span>`+lines([{name:'증가율',pts:yoy(it.s).slice(-120),color:'#e8364a'}],{xl:qL(K2.loan),fmt:v=>v.toFixed(1)+'%',ref:0,h:160}):'<div class="empty">자료 없음</div>'}
      ${rank.length?`<span class="label" style="display:block;margin-top:8px">지역별 1년 증가율</span>${bars(rank.map(x=>({k:x.k,v:x.v,c:x.v>=0?'#e8364a':'#2f6fd6'})),{fmt:pct})}`:''}`,'가계대출이 빠르게 늘면 집을 사려는 수요가 강하다는 신호예요. 단위: '+esc(K2.loan.unit||'')+' · 자료: '+esc(K2.loan.table||'한국은행')));
  }
  if(K2.m2&&K2.m2.R){ const it=seriesOf(K2.m2,availRegions(K2.m2).includes('전국')?'전국':availRegions(K2.m2)[0],/^M2[^·]*$/)||seriesOf(K2.m2,'전국',/M2/); if(it){ const ks=Object.keys(it.s).sort();
    const yoy=ks.map(p=>{ const q=String(+p.slice(0,4)-1)+p.slice(4); return [p,it.s[q]?(it.s[p]/it.s[q]-1)*100:null]; });
    blocks.push(card('통화량 (M2)',lines([{name:it.name,pts:ks.slice(-144).map(p=>[p,it.s[p]]),color:'#d98a00'}],{xl:prdL,fmt:v=>Math.round(v).toLocaleString()})+`<span class="label" style="display:block;margin-top:8px">1년 전보다 증가율</span>`+lines([{name:'증가율',pts:yoy.slice(-144),color:'#e8364a'}],{xl:prdL,fmt:v=>v.toFixed(1)+'%',ref:0,h:160}),'시중에 풀린 돈의 양이에요. 통화량이 빨리 늘면 자산 가격이 오르기 쉬워요. 자료: '+esc(K2.m2.table||'한국은행'))); } }
  // 연봉 대비 집값: 84㎡ 아파트 값 ÷ 1인당 근로소득 (지역 비교용 손품 지표)
  try{ if(RJ){ const X=await loadExtra(); const rows=[...TOPS(k=>RJ.R[k]),...regionKeys()].map(k=>{ const p=recentAvg(RJ.R[k].p,12), inc=incOf(X,k); return p&&inc&&inc.v?{k,v:p*84/inc.v,price:p*84,inc:inc.v}:null; }).filter(Boolean);
    const top=rows.filter(r=>isTop(r.k)), gu=rows.filter(r=>!isTop(r.k)&&inS(r.k)).sort((a,b)=>b.v-a.v);
    if(rows.length) blocks.unshift(card('연봉 대비 집값 (손품 추정)',`<div class="lab-row">${sidoChips()}</div><div class="lab-kpis">${top.slice(0,4).map(r=>`<div><small>${esc(r.k)}</small><b>${r.v.toFixed(1)}년</b><small>${fmtS(r.price)} ÷ ${Math.round(r.inc).toLocaleString()}만</small></div>`).join('')}</div><div class="lab-tbl" style="max-height:520px">${bars(gu.map(x=>({k:x.k,v:x.v,c:x.v>=20?'#e8364a':x.v>=12?'#ff7a45':'#14a46c'})),{fmt:v=>v.toFixed(1)+'년'})}</div>`,
      '최근 1년 ㎡당 중위 거래가로 계산한 84㎡ 아파트 값을, 그 지역 근로자 1인당 총급여로 나눴어요. 한 사람이 월급을 한 푼도 안 쓰고 모으면 몇 년 걸리는지 보는 거친 비교용 지표예요(가구소득이 아니라 1인 급여 기준).')); } }catch(e){}
  $('labBody').innerHTML=blocks.length?blocks.join(''):card('구입부담·대출·통화량','<div class="empty">주택구입부담지수·가계대출·통화량 자료를 받아 오는 중이에요. 매일 새벽에 새로 받아 와요.</div>');
  bindSido(); if($('afReg')) $('afReg').onchange=e=>{ LAB.areg=e.target.value; renderLab(); }; if($('lnReg')) $('lnReg').onchange=e=>{ LAB.lreg2=e.target.value; renderLab(); };
},
/* 외국인 주민 */
async foreign(){
  const X=await loadExtra(); const Y=await loadExtra2(); const F=Y.k2&&Y.k2.frgn;
  if(!F||!F.R){ $('labBody').innerHTML=card('외국인 주민','<div class="empty">시·군·구 외국인 주민 자료를 받아 오는 중이에요.</div>'); return; }
  const rows=Object.keys(F.R).filter(r=>r.includes(' ')&&inS(r)).map(r=>{ const it=pickItem(F.R[r],/외국인|계|합계|총/); const [y,v]=it?lastOfS(it.s):[null,null]; const p=lastKV(popOf(X,r))[1]; return {k:r,y,v,share:v&&p?v/p*100:null}; }).filter(x=>x.v!=null);
  const by=LAB.fsort==='share'?'share':'v'; rows.sort((a,b)=>(b[by]??-1)-(a[by]??-1));
  $('labBody').innerHTML=card('외국인 주민 (시·군·구)',`<div class="lab-row">${sidoChips()}<div class="chips"><button class="chip ${by==='v'?'on':''}" data-fs="v">많은 순</button><button class="chip ${by==='share'?'on':''}" data-fs="share">인구 대비 비율 순</button></div></div>
    <div class="lab-tbl" style="max-height:620px">${bars(rows.slice(0,80).map(x=>({k:x.k,v:by==='v'?x.v:x.share,c:'#14a46c'})),{fmt:v=>by==='v'?Math.round(v).toLocaleString()+'명':v.toFixed(1)+'%'})}</div>`,
    '외국인 근로자·결혼이민자·유학생 등 외국인 주민 수예요. 산업단지 근처는 임대 수요가 받쳐 주는 경우가 많아요. 자료: '+esc(F.table||'행정안전부')+(rows[0]&&rows[0].y?' · '+esc(rows[0].y)+'년':''));
  bindSido(); document.querySelectorAll('[data-fs]').forEach(b=>b.onclick=()=>{ LAB.fsort=b.dataset.fs; renderLab(); });
},
/* 경제지표 — 한국 / 글로벌 */
async macro(){
  let m=null; try{ m=await getJSON('/hist/macro.json'); }catch(e){}
  if(!m||!m.series){ $('labBody').innerHTML=card('경제지표','<div class="empty">금리·환율·물가 지표를 받아 오는 중이에요. 매일 새벽에 새로 받아 와요.</div>'); return; }
  LAB.mper=LAB.mper||120; LAB.mg=LAB.mg||'kr'; const cut=(()=>{ const t=new Date(); t.setMonth(t.getMonth()-LAB.mper); return String(t.getFullYear())+String(t.getMonth()+1).padStart(2,'0'); })();
  const pick=s=>s.pts.filter(p=>p[0]>=cut); const grp=s=>s.g||((/^(DGS10|CPIAUCSL|SP500|DTWEXBGS|DCOILWTICO|CSUSHPINSA)$/.test(s.id))?'global':'kr');
  const kr=m.series.find(s=>s.id==='IRSTCB01KRM156N')||m.series.find(s=>s.id==='K_RATE'), us=m.series.find(s=>s.id==='FEDFUNDS');
  const list=m.series.filter(s=>grp(s)===LAB.mg||(LAB.mg==='global'&&s.id==='FEDFUNDS'));
  $('labBody').innerHTML=card('경제지표',`<div class="lab-row"><div class="chips"><button class="chip ${LAB.mg==='kr'?'on':''}" data-mg="kr">한국 경제지표</button><button class="chip ${LAB.mg==='global'?'on':''}" data-mg="global">글로벌 경제지표</button></div><div class="chips">${[[36,'3년'],[60,'5년'],[120,'10년'],[999,'전체']].map(([v,t])=>`<button class="chip ${v===LAB.mper?'on':''}" data-mp="${v}">${t}</button>`).join('')}</div></div>`+
    (kr&&us?`<div class="mt">${lines([{name:'한국 기준금리',pts:pick(kr)},{name:'미국 기준금리',pts:pick(us)}],{xl:ymL,fmt:v=>v.toFixed(2)+'%',legend:true})}</div>`:''),'한미 기준금리를 한 그래프에 겹쳐 그렸어요. 아래는 지표별 그래프예요.')+
    list.map(s=>card(esc(s.name)+(s.unit?` <small style="color:var(--sub);font-weight:500">(${esc(s.unit)})</small>`:''),lines([{name:s.name,pts:pick(s)}],{xl:ymL,fmt:v=>(+v).toLocaleString(undefined,{maximumFractionDigits:2})}),s.note?esc(s.note):'')).join('')+`<p class="lab-note">출처: ${esc(m.source||'')} · 기준 ${esc(m.updated||'')}</p>`;
  document.querySelectorAll('[data-mp]').forEach(b=>b.onclick=()=>{ LAB.mper=+b.dataset.mp; renderLab(); });
  document.querySelectorAll('[data-mg]').forEach(b=>b.onclick=()=>{ LAB.mg=b.dataset.mg; renderLab(); });
},
});

/* ─────────── 5차: 정책·규제지역 · 도시기본계획 위키 · 주간 자동 시황 ─────────── */
Object.assign(VIEWS,{
async policy(){
  let P=null; try{ P=await getJSON('/content/policy.json'); }catch(e){}
  if(!P){ $('labBody').innerHTML=card('부동산 정책·규제지역','<div class="empty">정책 자료를 불러오지 못했어요.</div>'); return; }
  const mark=v=>v?'<b style="color:#e8364a">●</b>':'<span style="color:#c9ccd4">-</span>';
  const vmap=Object.fromEntries(P.regions.map(r=>[r.k,r.tg+r.jj+r.th]));
  $('labBody').innerHTML=card('규제지역·토지거래허가구역 현황',`<div class="lab-2"><div>${mapBox(440)}</div><div class="lab-tbl" style="max-height:460px"><table class="tr"><tr><th>지역</th><th>투기과열</th><th>조정대상</th><th>토지거래허가</th><th>지정</th></tr>${P.regions.map(r=>`<tr data-pr="${esc(r.k)}" style="cursor:pointer"><td><b>${esc(r.k)}</b><br><small style="color:var(--sub)">${esc(r.batch||'')}</small></td><td>${mark(r.tg)}</td><td>${mark(r.jj)}</td><td>${mark(r.th)}${r.th_period?`<br><small style="color:var(--sub)">${esc(r.th_period)}</small>`:''}</td><td><small>${esc(r.since)}</small></td></tr>`).join('')}</table></div></div>`,
    esc(P.note)+' 지역을 누르면 그 지역 지역분석으로 이동해요.')+
    card('규제지역에서 달라지는 것',`<div class="lab-tbl"><table class="tr">${P.rules.map(([t,d])=>`<tr><th style="white-space:nowrap">${esc(t)}</th><td>${esc(d)}</td></tr>`).join('')}</table></div>`,'대출·세금은 집값, 소득, 보유 주택 수에 따라 달라져요. 실제 거래 전에는 금융기관·세무 전문가와 상담하세요.')+
    card('최근 부동산 정책 흐름',`<div class="lab-timeline">${[...P.timeline].reverse().map(([d,t,x])=>`<div class="lt-i"><small>${esc(d)}</small><b>${esc(t)}</b><p>${esc(x)}</p></div>`).join('')}</div>`)+
    card('공식 자료',`<div class="chips">${P.links.map(([t,u])=>`<a class="chip" href="${esc(u)}" target="_blank" rel="noopener">${esc(t)} ↗</a>`).join('')}</div>`,'기준일 '+esc(P.updated));
  document.querySelectorAll('[data-pr]').forEach(t=>t.onclick=()=>{ const k=t.dataset.pr; LAB.reg=RJ.R[k]?k:(RJ.R[k.split(' ').slice(0,2).join(' ')]?k.split(' ').slice(0,2).join(' '):k.split(' ')[0]); LAB.tab='region'; LAB.rsub='sum'; renderLab(); window.scrollTo(0,0); });
  const colr=v=>v>=3?'#e8364a':v>=2?'#ff8a95':'#ffd0d6';
  await drawPolys(vmap,colr,()=>'',`<span><i style="background:#e8364a"></i>투기과열·조정대상·토지거래허가 3중 규제</span>`,k=>{ LAB.reg=RJ.R[k]?k:LAB.reg; LAB.tab='region'; renderLab(); });
},
async plan(){
  let D=null; try{ D=await getJSON('/content/plans.json'); }catch(e){}
  if(!D){ $('labBody').innerHTML=card('도시기본계획','<div class="empty">자료를 불러오지 못했어요.</div>'); return; }
  const sidos=[...new Set(D.plans.map(p=>p.sido))]; LAB.psd=sidos.includes(LAB.psd)?LAB.psd:'전체';
  const list=D.plans.filter(p=>LAB.psd==='전체'||p.sido===LAB.psd);
  $('labBody').innerHTML=card('도시기본계획 위키',`<div class="chips">${['전체',...sidos].map(s=>`<button class="chip ${s===LAB.psd?'on':''}" data-psd="${s}">${s}</button>`).join('')}</div>
    <div class="lab-plans mt">${list.map(p=>`<div class="lp"><div class="lp-h"><b>${esc(p.name)}</b><span class="tag2 ${/확정|승인/.test(p.status)?'red':''}">${esc(p.status)}</span></div>
      ${p.vision?`<p class="lp-v">“${esc(p.vision)}”</p>`:''}${p.pop?`<p><small>계획인구</small> <b>${esc(p.pop)}</b></p>`:''}${p.structure?`<p><small>공간구조</small><br>${esc(p.structure)}</p>`:''}
      ${p.points&&p.points.length?`<ul>${p.points.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:''}<a href="${esc(p.link)}" target="_blank" rel="noopener" style="color:var(--accent);font-weight:700">원문 보러 가기 ↗</a></div>`).join('')}</div>`,
    esc(D.note)+' 도시기본계획의 도심·부도심은 앞으로 업무·상업 기능과 교통이 모일 곳이라, 장기 입지를 볼 때 기준이 돼요.')+
    card('이 지역 이야기 나누기',`<p>계획에서 빠진 내용이나 새 소식을 알고 계시면 라운지 「투자분석」 게시판에 남겨 주세요. 확인해서 위키에 반영할게요.</p><button class="btn sm mt" id="plGo">라운지로 가기</button>`);
  document.querySelectorAll('[data-psd]').forEach(b=>b.onclick=()=>{ LAB.psd=b.dataset.psd; renderLab(); });
  $('plGo').onclick=()=>go('lounge');
},
/* 주간 시황 — 손품협회 데이터로 매주 자동으로 쓰는 시장 요약 */
async report(){
  const X=await loadExtra(); const W=X.rb; const top=RJ.R['전국']?'전국':'수도권';
  const wk=(k,b=1)=>weekChg(W,k,b); const ws=weekSeries(W,'wsale',top)||weekSeries(W,'wsale','수도권');
  const wks=ws?Object.keys(ws).sort():[]; const lw=wks.length?((W.wsale.labels||{})[wks[wks.length-1]]||wks[wks.length-1]):'';
  const f=v=>v==null?'-':(v>=0?'+':'')+v.toFixed(2)+'%';
  const word=v=>v==null?'':v>=.15?'크게 올랐어요':v>=.03?'올랐어요':v>-.03?'보합이었어요':v>-.15?'내렸어요':'크게 내렸어요';
  const sidos=SIDO_ORDER.filter(k=>weekSeries(W,'wsale',k)).map(k=>({k,v:wk(k)})).filter(x=>x.v!=null).sort((a,b)=>b.v-a.v);
  const gus=regionKeys().filter(k=>weekSeries(W,'wsale',k)).map(k=>({k,v:wk(k),v4:wk(k,4)})).filter(x=>x.v!=null).sort((a,b)=>b.v-a.v);
  const streak=(k)=>{ const s=weekSeries(W,'wsale',k); if(!s) return 0; const ks=Object.keys(s).sort(); let n=0; for(let i=ks.length-1;i>0;i--){ if(s[ks[i]]>s[ks[i-1]]) n++; else break; } return n; };
  const mo=regionKeys().map(k=>({k,v:idxChg(k,3)})).filter(x=>x.v!=null&&RJ.R[x.k].n.slice(-13,-1).reduce((a,b)=>a+b,0)>=60).sort((a,b)=>b.v-a.v);
  const vol=volChg(top); const U=unsoldOf(X,top); const uk=Object.keys(U).sort(); const ul=uk.length?U[uk[uk.length-1]]:null, ul1=uk.length>1?U[uk[uk.length-2]]:null;
  const SP=supplyOf(X,top); const up3=sumRange(SP.mv,ymAdd(0),ymAdd(3)), upY=sumRange(SP.mv,ymAdd(0),ymAdd(12));
  const soon=X.sp?X.sp.sch.filter(x=>x.rb&&x.rb>=new Date().toISOString().slice(0,10)).length:0;
  const flows=regionKeys().map(k=>({k,p:phaseOf(k)})).filter(x=>x.p); const cnt=['상승','둔화','하락','회복'].map(p=>[p,flows.filter(x=>x.p===p).length]);
  const P=[];
  if(ws){ P.push(`<p>📅 <b>${esc(lw)}</b> 기준 한국부동산원 주간 아파트 매매가격은 ${top}에서 <b>${f(wk(top))}</b>로 ${word(wk(top))}. ${wk('지방')!=null?`지방은 <b>${f(wk('지방'))}</b>로 ${word(wk('지방'))}.`:''} ${streak(top)>=2?`${top}은 <b>${streak(top)}주 연속</b> 올랐어요.`:''}</p>`);
    if(sidos.length) P.push(`<p>시·도별로는 <b>${sidos.slice(0,5).map(x=>`${x.k} ${f(x.v)}`).join(', ')}</b> 순이에요.${sidos.length>=6?` 가장 약한 곳은 ${sidos.slice(-2).reverse().map(x=>`${x.k} ${f(x.v)}`).join(', ')} 순이에요.`:''}</p>`);
    if(gus.length) P.push(`<p>이번 주 시·군·구 상승 상위는 <b>${gus.slice(0,5).map(x=>`${x.k} ${f(x.v)}`).join(', ')}</b> 순이에요. 가장 약한 곳은 ${gus.slice(-3).reverse().map(x=>`${x.k} ${f(x.v)}`).join(', ')} 순이에요.</p>`); }
  P.push(`<p>📈 실거래로 만든 손품 지수로 보면 최근 3개월 동안 <b>${mo.slice(0,5).map(x=>`${x.k} ${pct(x.v)}`).join(', ')}</b> 순으로 많이 올랐어요. ${top} 전체의 1년 변동은 ${pct(idxChg(top,12)||0)}예요.</p>`);
  if(vol!=null) P.push(`<p>🔁 ${top} 아파트 거래량은 최근 3개월이 1년 전 같은 기간보다 <b>${pct(vol)}</b> ${vol>=0?'많아요':'적어요'}. ${Math.abs(vol)>=20?(vol>=0?'거래가 눈에 띄게 살아나고 있어요.':'거래가 많이 줄어 관망세가 짙어요.'):''}</p>`);
  P.push(`<p>🧭 지역 흐름 4분면으로 보면 상승 ${cnt[0][1]}곳, 둔화 ${cnt[1][1]}곳, 하락 ${cnt[2][1]}곳, 회복 ${cnt[3][1]}곳이에요.</p>`);
  if(ul!=null) P.push(`<p>🏚️ ${top} 미분양은 ${ymL(uk[uk.length-1])} 기준 <b>${ul.toLocaleString()}호</b>로 전달보다 ${ul1?(ul>=ul1?`${(ul-ul1).toLocaleString()}호 늘었어요`:`${(ul1-ul).toLocaleString()}호 줄었어요`):'-'}.</p>`);
  P.push(`<p>🏗️ 앞으로 3개월 동안 ${top}에 <b>${up3.toLocaleString()}세대</b>, 12개월 동안 ${upY.toLocaleString()}세대가 입주할 예정이고, 곧 접수가 열리는 청약은 ${soon}건이에요.</p>`);
  $('labBody').innerHTML=card(`이번 주 부동산 시황 <small style="color:var(--sub);font-weight:500">${esc(lw)}</small>`,`<div class="lab-report">${P.join('')}</div><button class="btn sm mt" id="rpShare">📤 시황 공유하기</button>`,
    '손품협회가 부동산원 주간 지수, 국토부 실거래, 미분양, 청약홈 자료로 매주 자동으로 쓰는 요약이에요. 사람이 쓴 전망이 아니며 투자 권유가 아닙니다.')+
    `<div class="lab-2">${card('이번 주 상승 상위',gus.length?bars(gus.slice(0,10).map(x=>({k:x.k,v:x.v,c:'#e8364a'})),{fmt:f}):'<div class="empty">주간 자료 준비 중</div>')}${card('4주 누적 상승 상위',gus.length?bars([...gus].filter(x=>x.v4!=null).sort((a,b)=>b.v4-a.v4).slice(0,10).map(x=>({k:x.k,v:x.v4,c:'#ff7a45'})),{fmt:f}):'<div class="empty">주간 자료 준비 중</div>')}</div>`;
  $('rpShare').onclick=()=>{ const t=$('labBody').querySelector('.lab-report').innerText.replace(/\n+/g,'\n'); copy(`🏠 손품협회 이번 주 시황 (${lw})\n${t.slice(0,600)}\n👉 ${location.origin}/?v=lab`); };
},
});



/* ─────────── 읍·면·동 분석: 시·도 → 구·군 → 읍·면·동 ─────────── */
Object.assign(VIEWS,{
async dong(){
  if(!SIDO_ORDER.includes(LAB.sido)) LAB.sido=(CX.find(c=>c.sido==='서울')?'서울':CX[0].sido);
  const chips=sidoChips({dong:1});
  const med=a=>{ const b=a.filter(x=>x!=null&&isFinite(x)).sort((x,y)=>x-y); return b.length?b[Math.floor(b.length/2)]:null; };
  const base=CX.filter(c=>c.sido===LAB.sido&&(!LAB.gu||guOf(c)===LAB.gu));
  const stat=l=>{ const ss=l.map(c=>({c,s:sum(c)})).filter(x=>x.s); return {n:l.length,cnt:l.reduce((a,c)=>a+c.cnt,0),ppa:med(ss.map(x=>x.s.ppa).filter(Boolean)),last:med(ss.map(x=>x.s.last)),jr:med(ss.map(x=>x.s.jr)),drop:med(ss.map(x=>x.s.drop)),built:med(l.map(c=>c.built))}; };
  const grp={}; base.forEach(c=>{ const k=LAB.gu?dongOf(c):guOf(c); if(k) (grp[k]=grp[k]||[]).push(c); });
  const rows=Object.entries(grp).map(([k,l])=>({k,...stat(l)})).filter(r=>r.ppa).sort((a,b)=>b.ppa-a.ppa);
  const sel=base.filter(c=>!LAB.dong||dongOf(c)===LAB.dong); const S=stat(sel);
  const name=[LAB.sido,LAB.gu,LAB.dong].filter(Boolean).join(' ');
  const col=v=>v>=-1?'#3ddc97':v>=-10?'#ffc94d':v>=-20?'#ff8a65':'#ff4d5e';
  const list=sel.map(c=>({c,s:sum(c)})).filter(x=>x.s).sort((a,b)=>(b.s.ppa||0)-(a.s.ppa||0));
  const unit=LAB.gu?'읍·면·동':'구·군';
  $('labBody').innerHTML=card(`읍·면·동 분석 <small style="color:var(--sub);font-weight:500">${esc(name)}</small>`,
    `${chips}<div class="lab-kpis mt"><div><small>아파트 단지</small><b>${S.n.toLocaleString()}곳</b></div><div><small>평당가 (중간값)</small><b>${S.ppa?py(S.ppa).toLocaleString()+'만':'-'}</b></div><div><small>대표 면적 최근가 (중간값)</small><b>${S.last?fmtS(S.last):'-'}</b></div><div><small>전세가율 (중간값)</small><b>${S.jr?Math.round(S.jr*100)+'%':'-'}</b></div><div><small>고점 대비 (중간값)</small><b style="color:${S.drop!=null?col(S.drop):'inherit'}">${S.drop!=null?pct(S.drop):'-'}</b></div><div><small>거래 건수</small><b>${S.cnt.toLocaleString()}건</b></div><div><small>준공 연도 (중간값)</small><b>${S.built||'-'}년</b></div></div>`,
    '시·도 → 구·군 → 읍·면·동 순서로 고르세요. 국토교통부 실거래가 기준이고, 단지마다 대표 면적으로 계산한 값의 중간값이에요. 미분양·인구이동·소득 같은 통계는 시·군·구까지만 공개돼서 동 단위로는 실거래 지표만 보여 드려요.')+
    `<div class="lab-2"><div>${card(`${esc(name)} 단지 지도`,mapBox(400))}</div><div>${card(`${esc([LAB.sido,LAB.gu].filter(Boolean).join(' '))} ${unit}별 비교`,rows.length?`<div class="lab-tbl" style="max-height:420px;overflow:auto"><table class="tr"><tr><th>${unit}</th><th>단지</th><th>평당가</th><th>전세가율</th><th>고점 대비</th><th>거래</th></tr>${rows.map(r=>`<tr data-${LAB.gu?'dong':'gu'}="${esc(r.k)}" style="cursor:pointer;${(LAB.gu?LAB.dong:LAB.gu)===r.k?'background:var(--panel2)':''}"><td><b>${esc(r.k)}</b></td><td>${r.n}</td><td>${py(r.ppa).toLocaleString()}만</td><td>${r.jr?Math.round(r.jr*100)+'%':'-'}</td><td style="color:${r.drop!=null?col(r.drop):'inherit'};font-weight:700">${r.drop!=null?pct(r.drop):'-'}</td><td>${r.cnt.toLocaleString()}건</td></tr>`).join('')}</table></div>`:'<div class="empty">자료가 없어요</div>',`${unit} 이름을 누르면 그곳으로 좁혀 봐요.`)}</div></div>`+
    card(`${esc(name)} 아파트 (${list.length.toLocaleString()}곳)`,`<div class="lab-tbl" style="max-height:520px;overflow:auto"><table class="tr"><tr><th>단지</th><th>평당가</th><th>최근 6개월</th><th>최고가</th><th>고점 대비</th><th>전세가율</th><th>거래</th></tr>${list.slice(0,200).map(({c,s})=>cxRow(c,`<td>${s.ppa?py(s.ppa).toLocaleString()+'만':'-'}</td><td>${s.last?fmtS(s.last):'-'}</td><td>${s.peak?fmtS(s.peak):'-'}</td><td style="color:${s.drop!=null?col(s.drop):'inherit'};font-weight:700">${s.drop!=null?pct(s.drop):'-'}</td><td>${s.jr?Math.round(s.jr*100)+'%':'-'}</td><td>${c.cnt}건</td>`)).join('')}</table></div>`);
  bindSido();
  const pts=list.filter(x=>x.c.geo).map(({c,s})=>({lat:c.geo[0],lng:c.geo[1],color:s.drop!=null?col(s.drop):'#6a5ae0',r:5,title:`${c.name} ${s.last?fmtS(s.last):''}`,cx:c.id}));
  drawDots(pts,[['#3ddc97','신고가 수준'],['#ffc94d','-1~-10%'],['#ff8a65','-10~-20%'],['#ff4d5e','-20% 넘게']].map(d=>`<span><i style="background:${d[0]}"></i>${d[1]}</span>`).join(''));
  if(pts.length&&window.kakao&&LMAP){ try{ const b=new kakao.maps.LatLngBounds(); pts.forEach(p=>b.extend(new kakao.maps.LatLng(p.lat,p.lng))); LMAP.setBounds(b); }catch(e){} }
},
});
/* ─────────── 청약 경쟁률 (청약홈) ─────────── */
Object.assign(VIEWS,{
async cmpet(){
  let SP=null; try{ SP=await getJSON('/hist/supply.json'); }catch(e){}
  const all=(SP&&SP.cmp)||[];
  if(!all.length){ $('labBody').innerHTML=card('청약 경쟁률','<div class="empty">청약 경쟁률 자료를 받아 오는 중이에요. 매일 새벽에 새로 받아요.</div>'); return; }
  LAB.csort=LAB.csort||'new'; const sd=LAB.sido||'전체';
  const inR=x=>{ const s=(x.r||'').split(' ')[0]; return sd==='전체'||topMatch(s,sd); };
  const list=all.filter(inR); const srt=[...list].sort(LAB.csort==='rate'?(a,b)=>b.rt-a.rt:LAB.csort==='low'?(a,b)=>a.rt-b.rt:(a,b)=>((b.rb||b.pb)>(a.rb||a.pb)?1:-1));
  const f=v=>v>=100?Math.round(v).toLocaleString()+' : 1':v.toFixed(v>=10?1:2)+' : 1'; const col=v=>v>=50?'#b3243a':v>=10?'#e8364a':v>=3?'#ff8a65':v>=1?'#ffc94d':'#2f6fd6';
  const med=a=>{ const b=[...a].sort((x,y)=>x-y); return b.length?b[Math.floor(b.length/2)]:null; };
  const y1=new Date(Date.now()-365*864e5).toISOString().slice(0,10); const yr=list.filter(x=>(x.rb||x.pb)>=y1);
  const under=yr.filter(x=>x.rt<1).length;
  const bySido=SIDO_ORDER.map(s=>{ const l=all.filter(x=>(x.r||'').split(' ')[0]===s&&(x.rb||x.pb)>=y1); const q=l.reduce((a,x)=>a+x.q,0), su=l.reduce((a,x)=>a+x.s,0); return {k:s,v:su?q/su:null,n:l.length}; }).filter(x=>x.v!=null&&x.n>=2).sort((a,b)=>b.v-a.v);
  const chips=`<div class="chips">${['전체','수도권','지방',...SIDO_ORDER.filter(s=>all.some(x=>(x.r||'').split(' ')[0]===s))].map(s=>`<button class="chip ${s===sd?'on':''}" data-sido="${s}">${s}</button>`).join('')}</div>`;
  $('labBody').innerHTML=card(`청약 경쟁률 <small style="color:var(--sub);font-weight:500">${esc(SP.updated||'')} 기준</small>`,
    `<div class="lab-row">${chips}<div class="chips"><button class="chip ${LAB.csort==='new'?'on':''}" data-cs="new">최근 접수 순</button><button class="chip ${LAB.csort==='rate'?'on':''}" data-cs="rate">경쟁률 높은 순</button><button class="chip ${LAB.csort==='low'?'on':''}" data-cs="low">낮은 순</button></div></div>
    <div class="lab-kpis"><div class="lab-kpi"><small>최근 1년 청약 단지</small><b>${yr.length.toLocaleString()}곳</b></div><div class="lab-kpi"><small>경쟁률 중간값</small><b>${med(yr.map(x=>x.rt))!=null?f(med(yr.map(x=>x.rt))):'-'}</b></div><div class="lab-kpi"><small>미달 단지 (1 : 1 아래)</small><b>${under.toLocaleString()}곳</b><small>${yr.length?Math.round(under/yr.length*100):0}%</small></div><div class="lab-kpi"><small>가장 높았던 곳</small><b style="font-size:15px">${yr.length?esc([...yr].sort((a,b)=>b.rt-a.rt)[0].n):'-'}</b><small>${yr.length?f([...yr].sort((a,b)=>b.rt-a.rt)[0].rt):''}</small></div></div>`,
    '청약홈의 아파트 1순위 접수 건수를 일반공급 세대 수로 나눈 값이에요(1순위 접수가 없으면 전체 접수). 특별공급은 빠져 있어요.')+
    `<div class="lab-2">${card('시·도별 평균 경쟁률 (최근 1년)',bySido.length?bars(bySido.map(x=>({k:`${x.k} (${x.n}곳)`,v:x.v,c:col(x.v)})),{fmt:f}):'<div class="empty">자료가 적어요</div>')}
    ${card('단지별 경쟁률',`<div class="lab-tbl" style="max-height:560px;overflow:auto"><table class="tr"><tr><th>단지</th><th>접수 시작</th><th>공급</th><th>접수</th><th>경쟁률</th></tr>${srt.slice(0,150).map(x=>`<tr><td><b>${x.u?`<a href="${esc(x.u)}" target="_blank" rel="noopener" style="color:inherit">${esc(x.n)}</a>`:esc(x.n)}</b><br><small style="color:var(--sub)">${esc(x.r||'')}${x.ty&&x.ty.length?` · 최고 ${esc(x.ty[0].t)} ${f(x.ty[0].r)}`:''}</small></td><td>${esc((x.rb||x.pb||'').slice(2))}</td><td>${x.s.toLocaleString()}</td><td>${x.q.toLocaleString()}</td><td style="font-weight:800;color:${col(x.rt)}">${f(x.rt)}</td></tr>`).join('')}</table></div>`)}</div>`;
  bindSido(); document.querySelectorAll('[data-cs]').forEach(b=>b.onclick=()=>{ LAB.csort=b.dataset.cs; renderLab(); });
},
});
/* ─────────── 6차: 거래량 예측 · 토지거래허가 ─────────── */
Object.assign(VIEWS,{
/* 거래량 예측: ① 신고가 덜 들어온 최근 두 달의 최종 거래량 추정 ② 앞으로 3개월 계절 예측 */
async forecast(){
  let SN=null; try{ SN=await getJSON('/hist/snap.json'); }catch(e){}
  const M=RJ.months; const keys=[...TOPS(k=>RJ.R[k]),...regionKeys()]; const k=keys.includes(LAB.freg)?LAB.freg:(RJ.R['전국']?'전국':'서울'); LAB.freg=k; const R=RJ.R[k];
  const today=new Date(); const L=30; // 신고 기한 30일
  // 신고 완료율: 그 달 계약이 오늘까지 얼마나 신고됐을지 (하루 계약이 고르고, 신고는 계약 뒤 30일 안에 고르게 들어온다고 보고 계산)
  const doneRate=(ym)=>{ const y=+ym.slice(0,4), m=+ym.slice(4)-1; const first=new Date(y,m,1), dim=new Date(y,m+1,0).getDate(); let s=0; for(let d=1;d<=dim;d++){ const t=(today-new Date(y,m,d))/864e5; s+=t<=0?0:Math.min(1,t/L); } return s/dim; };
  const snaps=SN&&SN.snaps?Object.keys(SN.snaps).sort():[]; const lastSnap=snaps.length?SN.snaps[snaps[snaps.length-1]]:null;
  const ym0=ymAdd(0), ym1=ymAdd(-1), ym2=ymAdd(-2);
  const obs=m=>{ if(lastSnap&&lastSnap[k]&&lastSnap[k][m]!=null) return lastSnap[k][m]; const i=M.indexOf(m); return i>=0?R.n[i]:null; };
  // 과거 같은 달의 계절성 + 최근 12개월 수준으로 앞으로 3개월 예측
  const n=R.n, full=n.slice(0,-1); const avg12=full.slice(-12).reduce((a,b)=>a+b,0)/12; const sAvg=R.season.reduce((a,b)=>a+b,0)/12||1;
  const fc=[1,2,3].map(i=>{ const m=ymAdd(i); const mo=+m.slice(4); return [m,Math.round(avg12*(R.season[mo-1]/sAvg))]; });
  const nowRows=[ym2,ym1,ym0].map(m=>{ const o=obs(m), r=doneRate(m); return {m,o,r,est:o!=null&&r>0.05?Math.round(o/r):null}; });
  // 스냅숏으로 그 달 건수가 날마다 늘어난 모습
  const grow=m=>snaps.map(d=>[d.slice(5),SN.snaps[d][k]&&SN.snaps[d][k][m]]).filter(x=>x[1]!=null);
  const hist=M.slice(-25,-1).map((m,j)=>[m,n[n.length-25+j]]);
  $('labBody').innerHTML=card('거래량 예측 · '+esc(k),`<div class="lab-row"><select class="search lab-sel" id="fcReg">${keys.map(x=>`<option ${x===k?'selected':''}>${esc(x)}</option>`).join('')}</select></div>
    <div class="lab-tbl"><table class="tr"><tr><th>계약월</th><th>지금까지 신고</th><th>신고 완료율 (추정)</th><th>최종 예상 거래량</th></tr>${nowRows.map(r=>`<tr><td><b>${ymL(r.m)}</b></td><td>${r.o!=null?r.o.toLocaleString()+'건':'-'}</td><td>${Math.round(r.r*100)}%</td><td><b style="color:var(--accent)">${r.est!=null?r.est.toLocaleString()+'건':'추정하기 일러요'}</b></td></tr>`).join('')}</table></div>
    ${lines([{name:'실제 거래량',pts:hist,color:'#8a909b'},{name:'최근 달 최종 예상',pts:nowRows.filter(r=>r.est!=null).map(r=>[r.m,r.est]),color:'#e8364a',dash:1},{name:'앞으로 3개월 예측',pts:[...(nowRows[2].est!=null?[[nowRows[2].m,nowRows[2].est]]:[]),...fc],color:'#6a5ae0',dash:1}],{xl:ymL,zero:true,legend:true,labels:[...new Set([...hist.map(x=>x[0]),...nowRows.map(r=>r.m),...fc.map(x=>x[0])])]})}`,
    '실거래 신고는 계약 뒤 30일 안에 하므로 최근 두 달은 아직 덜 잡혀요. 신고가 날마다 고르게 들어온다고 보고 최종 거래량을 거꾸로 계산했어요(신고 완료율 20% 아래는 오차가 커요). 앞으로 3개월은 최근 12개월 평균에 해마다 같은 달의 계절성을 곱한 단순 예측이에요.')+
    (snaps.length>1?card('이번 달 신고 건수가 늘어나는 모습 (날마다 찍은 스냅숏)',lines([ym1,ym0].map((m,i)=>({name:ymL(m)+' 계약',pts:grow(m),color:COLORS[i]})).filter(s=>s.pts.length),{legend:true,zero:true}),'매일 새벽 실거래 자료를 받을 때마다 최근 달 건수를 기록해요. 쌓일수록 예측이 정확해져요.'):'')+
    card('앞으로 3개월 예상 거래량',bars(fc.map(([m,v])=>({k:ymL(m),v,c:'#6a5ae0'})),{fmt:v=>v.toLocaleString()+'건'}),'참고용 추정치예요.');
  $('fcReg').onchange=e=>{ LAB.freg=e.target.value; renderLab(); };
},
/* 토지거래허가 현황 */
async landp(){
  const Y=await loadExtra2(); const T=Y.k2&&Y.k2.thp; let P=null; try{ P=await getJSON('/content/policy.json'); }catch(e){}
  let body='';
  if(T&&T.R){ const regs=orderRegs(availRegions(T)); const k=regs.includes(LAB.treg)?LAB.treg:regs[0]; LAB.treg=k; const d=T.R[k]||{}; const items=Object.keys(d);
    const xl=T.prd==='Y'?(p=>p):prdL;
    body+=card(`토지거래허가 현황 · ${esc(k)}`,`<div class="lab-row">${regPick('tpReg',regs,k)}</div>${items.slice(0,6).map((it,i)=>{ const ks=Object.keys(d[it]).sort(); return `<span class="label" style="display:block;margin-top:8px">${esc(it)}</span>`+lines([{name:it,pts:ks.map(p=>[p,d[it][p]]),color:COLORS[i%COLORS.length]}],{xl,fmt:v=>Math.round(v).toLocaleString(),h:150}); }).join('')}`,
      `토지거래허가구역에서 허가를 받은 건수와 면적이에요. 신청이 늘면 그 지역에 사려는 사람이 늘었다는 신호예요. 자료: ${esc(T.table||'')} (단위 ${esc(T.unit||'')})`);
  } else body+=card('토지거래허가 현황','<div class="empty">토지거래허가 통계를 받아 오는 중이에요. 매일 새벽에 새로 받아 와요.</div>');
  if(P) body+=card('지금 토지거래허가구역 (아파트)',`<div class="lab-tbl"><table class="tr"><tr><th>지역</th><th>기간</th><th>지정</th></tr>${P.regions.filter(r=>r.th).map(r=>`<tr><td><b>${esc(r.k)}</b></td><td>${esc(r.th_period||'')}</td><td><small>${esc(r.batch||'')}</small></td></tr>`).join('')}</table></div>`,'이 구역에서 아파트를 사려면 허가를 받고 2년 동안 직접 살아야 해요. 정책·규제지역 탭에서 지도로 볼 수 있어요.');
  $('labBody').innerHTML=body; if($('tpReg')) $('tpReg').onchange=e=>{ LAB.treg=e.target.value; renderLab(); };
},
});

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
  if(!d||!d.s.length){ el.innerHTML='<div id="vxInline" class="mt"></div>'; try{ await vxReport(c,$('vxInline'),true); }catch(e){ el.innerHTML=''; } return; }
  el.innerHTML=`<div class="card mt vx-cta" id="vxGo"><div><b>🏷️ 이 단지, 살 만한 가치가 있을까?</b><small>아래에 입지·적정가·상승력·전세·동네 환경 가치 리포트가 있어요</small></div><span>리포트로 내려가기 ↓</span></div><div class="card mt"><div class="sec-title"><span class="bar"></span>2015년부터 시세 흐름 <span style="color:var(--sub);font-size:13px;font-weight:600">${c.band}㎡ 대표 면적</span><span class="more" id="toCmp">비교에 담기 ›</span></div>
    ${s?`<div class="lab-kpis"><div><span class="label">역대 최고 (월 중위)</span><b>${fmtS(s.peak)}</b><small>${ymL(s.peakYm)}</small></div><div><span class="label">최근 6개월</span><b>${fmtS(s.last)}</b><small>${s.drop!=null?'고점 대비 '+pct(s.drop):''}</small></div><div><span class="label">전세가율</span><b>${s.jr?Math.round(s.jr*100)+'%':'-'}</b><small>${s.jr?'전세 약 '+fmtS(s.last*s.jr):''}</small></div><div><span class="label">평당 (최근 1년)</span><b>${s.ppa?py(s.ppa).toLocaleString()+'만':'-'}</b></div></div>`:''}
    ${lines([{name:'매매 중위가',pts:d.s},...(d.j&&d.j.length?[{name:'전세 중위 보증금',pts:d.j,color:'#3ddc97'}]:[])],{xl:ymL,fmt:fmtS,legend:true})}</div>`;
  if(d.a&&Object.keys(d.a).length>1){
    const ar=Object.entries(d.a).map(([a,sr])=>{ const vs=sr.map(x=>x[1]); const pk=Math.max(...vs); const rec=sr.slice(-6).map(x=>x[1]).sort((x,y)=>x-y); const lv=rec[Math.floor(rec.length/2)]; return {a:+a,sr,pk,pkm:sr[vs.indexOf(pk)][0],lv,lm:sr[sr.length-1][0],n:sr.length}; }).sort((x,y)=>x.a-y.a);
    el.insertAdjacentHTML('beforeend',`<div class="card mt"><div class="sec-title"><span class="bar"></span>평형별 전수 분석</div><div class="lab-tbl"><table class="tr"><tr><th>전용면적</th><th>최근 거래 (중위)</th><th>역대 최고</th><th>고점 대비</th><th>거래한 달</th></tr>${ar.map(x=>`<tr><td><b>${x.a}㎡</b> <small style="color:var(--sub)">약 ${Math.round(x.a*1.33/3.3058)}평형</small></td><td>${fmtS(x.lv)}<br><small style="color:var(--sub)">${ymL(x.lm)}까지</small></td><td>${fmtS(x.pk)}<br><small style="color:var(--sub)">${ymL(x.pkm)}</small></td><td style="font-weight:800;color:${x.lv>=x.pk*0.99?'#14a46c':'#2f6fd6'}">${pct((x.lv/x.pk-1)*100)}</td><td>${x.n}개월</td></tr>`).join('')}</table></div>${lines(ar.map((x,i)=>({name:x.a+'㎡',pts:x.sr,color:COLORS[i%COLORS.length]})),{xl:ymL,fmt:fmtS,legend:true})}<p class="lab-note">이 단지에서 거래된 면적마다 월별 중위 거래가를 따로 모았어요. 거래가 10건 넘는 면적만 보여 줘요.</p></div>`);
  }
  el.insertAdjacentHTML('beforeend','<div id="vxInline" class="mt"></div>');
  $('vxGo').onclick=()=>{ const t=$('vxInline'); if(t) t.scrollIntoView({behavior:'smooth',block:'start'}); };
  try{ await vxReport(c,$('vxInline'),true); }catch(e){ console.warn('가치 리포트',e); }
  $('toCmp').onclick=()=>{ S.cmp=[...(S.cmp||[]).filter(x=>x!==c.id),c.id].slice(-5); save(); LAB.tab='cmp'; go('lab'); };
};
/* ─────────── 오늘의 부동산 생생정보 (매일 바뀌는 공유용 페이지) ─────────── */
window.renderToday=async function(){
  const box=$('today'); if(!box) return;
  const now=new Date(), Y=now.getFullYear(), Mo=now.getMonth()+1, D=now.getDate(), DW='일월화수목금토'[now.getDay()];
  const ymd=`${Y}${String(Mo).padStart(2,'0')}${String(D).padStart(2,'0')}`, link=`${location.origin}/today?d=${ymd}&s=t`;
  let seed=+ymd; const rnd=()=>{ seed=(seed*1103515245+12345)%2147483648; return seed/2147483648; };
  const shuffle=a=>{ const b=[...a]; for(let i=b.length-1;i>0;i--){ const j=Math.floor(rnd()*(i+1)); [b[i],b[j]]=[b[j],b[i]]; } return b; };
  box.innerHTML=`<div class="td-hero"><div class="td-date">${Mo}월 ${D}일 (${DW})</div><h2>오늘의 부동산 생생정보</h2><p>매일 아침 새로 고쳐지는 전국 아파트 시세·거래·청약·입주 소식</p></div><div class="empty" style="padding:40px">오늘의 정보를 모으는 중…</div>`;
  try{ await loadBase(); }catch(e){}
  const X=await loadExtra(); const W=X.rb; const T=[]; const C=[];
  const f2=v=>v==null?'-':(v>=0?'+':'')+v.toFixed(2)+'%';
  const col=v=>v==null?'':v>=0?'up':'down';
  const row=(a,b,c='',cx=null)=>`<div class="td-row"${cx!=null?` data-cx="${cx}"`:''}><span class="a">${a}</span><span class="b ${c}">${b}</span></div>`;
  const addCard=(ic,title,body,note)=>C.push(`<div class="card td-card"><div class="td-h"><span>${ic}</span>${title}</div>${body}${note?`<div class="td-note">${note}</div>`:''}</div>`);

  // ① 주간 아파트값 (한국부동산원)
  if(W&&W.wsale){
    const top=weekSeries(W,'wsale','전국')?'전국':'수도권'; const ws=weekSeries(W,'wsale',top); const wks=ws?Object.keys(ws).sort():[];
    const lw=wks.length?((W.wsale.labels||{})[wks[wks.length-1]]||wks[wks.length-1]):'';
    const heads=['전국','수도권','지방','서울'].filter(k=>weekChg(W,k)!=null).map(k=>({k,v:weekChg(W,k)}));
    const gus=RJ?regionKeys().filter(k=>weekSeries(W,'wsale',k)).map(k=>({k,v:weekChg(W,k)})).filter(x=>x.v!=null).sort((a,b)=>b.v-a.v):[];
    if(heads.length||gus.length){
      addCard('📈',`주간 아파트 매매가 <small>${esc(lw)} 기준</small>`,
        `<div class="td-kpis">${heads.map(x=>`<div><small>${x.k}</small><b class="${col(x.v)}">${f2(x.v)}</b></div>`).join('')}</div>`+
        (gus.length?`<div class="td-sub">이번 주 많이 오른 곳</div>${gus.slice(0,5).map((x,i)=>row(`${i+1}. ${esc(x.k)}`,f2(x.v),'up')).join('')}<div class="td-sub">약했던 곳</div>${gus.slice(-3).reverse().map(x=>row(esc(x.k),f2(x.v),col(x.v))).join('')}`:''),
        '한국부동산원 주간 아파트 매매가격지수');
      T.push(`📈 주간 아파트값(${lw}) ${heads.map(x=>`${x.k} ${f2(x.v)}`).join(' · ')}`);
      if(gus.length) T.push(`🔥 상승 TOP3: ${gus.slice(0,3).map(x=>`${x.k} ${f2(x.v)}`).join(' / ')}`);
    }
  }
  // ② 이번 달 신고가 단지
  if(RJ&&CS){
    const L=CX.map(c=>({c,s:sum(c)})).filter(x=>x.s&&x.s.last&&x.s.peak&&x.c.cnt>=8);
    const maxYm=L.reduce((m,x)=>x.s.lastYm>m?x.s.lastYm:m,'');
    const yms=[...new Set(L.map(x=>x.s.lastYm))].sort().reverse().slice(0,2); const recs=L.filter(x=>yms.includes(x.s.lastYm)&&x.s.drop!=null&&x.s.drop>=-1);
    const pick=shuffle(recs).slice(0,6).sort((a,b)=>b.s.last-a.s.last);
    if(pick.length){
      addCard('🏆',`최근 신고가 단지 <small>${ymL(maxYm)} 거래</small>`,pick.map(({c,s})=>row(`<b>${esc(c.name)}</b><small>${c.sido} ${esc(guOf(c))} · ${c.band}㎡</small>`,fmtS(s.last),'up',c.id)).join(''),
        `최근 6개월 중위 거래가가 2015년 이후 최고 수준인 단지 ${recs.length.toLocaleString()}곳 중 오늘의 ${pick.length}곳 (국토교통부 실거래가)`);
      T.push(`🏆 신고가 단지: ${pick.slice(0,3).map(({c,s})=>`${c.name}(${c.sido} ${guOf(c)}) ${fmtS(s.last)}`).join(' / ')}`);
    }
    // ③ 오늘의 지역: 고점 대비 많이 빠진 단지
    const regs=SIDO_ORDER.filter(sd=>L.filter(x=>x.c.sido===sd&&x.c.cnt>=20&&x.s.drop!=null).length>=5);
    if(regs.length){ const sd=regs[Math.floor(rnd()*regs.length)];
      const dl=L.filter(x=>x.c.sido===sd&&x.c.cnt>=20&&x.s.drop!=null).sort((a,b)=>a.s.drop-b.s.drop).slice(0,5);
      addCard('⛰️',`오늘의 지역 · ${sd} 고점 대비 많이 빠진 단지`,dl.map(({c,s})=>row(`<b>${esc(c.name)}</b><small>${esc(guOf(c))} · 최고 ${fmtS(s.peak)} (${ymL(s.peakYm)})</small>`,`${fmtS(s.last)} <i>${pct(s.drop)}</i>`,'down',c.id)).join(''),'실거래 최고가(2015년~) 대비 최근 6개월 중위 거래가 · 날마다 다른 지역을 보여 드려요');
      T.push(`⛰️ ${sd} 고점 대비 많이 빠진 곳: ${dl.slice(0,2).map(({c,s})=>`${c.name} ${pct(s.drop)}`).join(' / ')}`);
    }
    // ④ 손품 지수 3개월 상승
    const mo=regionKeys().map(k=>({k,v:idxChg(k,3)})).filter(x=>x.v!=null&&RJ.R[x.k].n.slice(-13,-1).reduce((a,b)=>a+b,0)>=60).sort((a,b)=>b.v-a.v);
    if(mo.length) addCard('🚀','최근 3개월 실거래가 많이 오른 지역',mo.slice(0,5).map((x,i)=>row(`${i+1}. ${esc(x.k)}`,pct(x.v),'up')).join(''),'국토교통부 실거래가로 만든 손품 가격지수');
  }
  // ⑤ 청약 일정
  if(X.sp&&X.sp.sch){ const t0=now.toISOString().slice(0,10), t1=new Date(now.getTime()+14*864e5).toISOString().slice(0,10);
    const sc=X.sp.sch.filter(x=>x.rb&&x.rb>=t0&&x.rb<=t1).sort((a,b)=>a.rb<b.rb?-1:1).slice(0,7);
    if(sc.length){ addCard('📝','2주 안에 접수하는 청약',sc.map(x=>row(`<b>${esc(x.n)}</b><small>${esc(x.a||'')}</small>`,`${esc(String(x.rb).slice(5).replace('-','/'))}<small>${(x.h||0).toLocaleString()}세대</small>`)).join(''),'청약홈 분양 공고');
      T.push(`📝 곧 청약: ${sc.slice(0,3).map(x=>`${x.n} ${String(x.rb).slice(5).replace('-','/')}`).join(' / ')}`); } }
  // 최근 청약 경쟁률
  if(X.sp&&X.sp.cmp&&X.sp.cmp.length){ const cc=X.sp.cmp.slice(0,6); const ff=v=>v>=100?Math.round(v).toLocaleString()+' : 1':v.toFixed(v>=10?1:2)+' : 1';
    addCard('🎟️','최근 청약 경쟁률',cc.map(x=>row(`<b>${esc(x.n)}</b><small>${esc(x.r||'')} · ${esc((x.rb||x.pb||'').slice(5).replace('-','/'))} 접수</small>`,ff(x.rt),x.rt>=1?'up':'down')).join(''),'청약홈 1순위 접수 ÷ 일반공급 세대');
    T.push(`🎟️ 청약 경쟁률: ${cc.slice(0,3).map(x=>`${x.n} ${ff(x.rt)}`).join(' / ')}`); }
  // ⑥ 이번 달 입주
  if(X.sp&&X.sp.mv){ const a=ymAdd(0), b=ymAdd(1); const mv=SIDO_ORDER.map(k=>({k,v:sumRange((X.sp.mv[k]||{}),a,b)})).filter(x=>x.v>0).sort((x,y)=>y.v-x.v);
    try{ const SPr=(X.sp&&X.sp.rem)||[]; const td=new Date().toISOString().slice(0,10); const op=SPr.filter(x=>(x.re||x.rb||x.pb)>=td).slice(0,5);
      if(op.length){ addCard('🎯','접수 중·예정 줍줍 (무순위·잔여세대)',op.map(x=>row(`<b>${esc(x.n)}</b><small>${esc(x.a||x.r||'')}</small>`,`${esc(String(x.rb||'').slice(5).replace('-','/'))} 접수`)).join(''),'청약홈 무순위·잔여세대 공고 · 손품협회 분석실 ‘줍줍·무순위’에서 전체 보기');
        T.push(`🎯 줍줍: ${op.slice(0,3).map(x=>`${x.n}(${String(x.rb||'').slice(5).replace('-','/')})`).join(' / ')}`); } }catch(e){}
    if(mv.length){ const tot=mv.reduce((s,x)=>s+x.v,0); addCard('🏗️',`${Mo}월 입주 물량`,`<div class="td-kpis"><div><small>전국</small><b>${tot.toLocaleString()}<i>세대</i></b></div></div>`+mv.slice(0,6).map(x=>row(esc(x.k),x.v.toLocaleString()+'세대')).join(''),'청약홈 입주 예정 (분양 공고 기준)');
      T.push(`🏗️ ${Mo}월 입주 ${tot.toLocaleString()}세대 (${mv.slice(0,3).map(x=>`${x.k} ${x.v.toLocaleString()}`).join(', ')})`); } }
  // ⑦ 미분양
  { const un=SIDO_ORDER.map(k=>{ const U=unsoldOf(X,k); const ks=Object.keys(U).sort(); if(ks.length<2) return null; const a=U[ks[ks.length-1]], b=U[ks[ks.length-2]]; return {k,v:a,d:a-b,m:ks[ks.length-1]}; }).filter(Boolean);
    if(un.length){ const tot=un.reduce((s,x)=>s+x.v,0), dt=un.reduce((s,x)=>s+x.d,0); const up=[...un].sort((a,b)=>b.d-a.d).slice(0,3), dn=[...un].sort((a,b)=>a.d-b.d).slice(0,3);
      addCard('🏚️',`미분양 <small>${ymL(un[0].m)} 기준</small>`,`<div class="td-kpis"><div><small>전국</small><b>${tot.toLocaleString()}<i>호</i></b></div><div><small>전달보다</small><b class="${dt>=0?'up':'down'}">${dt>=0?'+':''}${dt.toLocaleString()}</b></div></div><div class="td-sub">늘어난 곳</div>${up.map(x=>row(esc(x.k),`${x.v.toLocaleString()}호 <i>${x.d>=0?'+':''}${x.d.toLocaleString()}</i>`,'up')).join('')}<div class="td-sub">줄어든 곳</div>${dn.map(x=>row(esc(x.k),`${x.v.toLocaleString()}호 <i>${x.d.toLocaleString()}</i>`,'down')).join('')}`,'국토교통부 미분양 주택 현황 (KOSIS)');
      T.push(`🏚️ 미분양 ${tot.toLocaleString()}호 (전달보다 ${dt>=0?'+':''}${dt.toLocaleString()})`); } }
  // ⑧ 금리·환율
  if(X.ma&&X.ma.series){ const g=(...ids)=>{ for(const id of ids){ const s=X.ma.series.find(x=>x.id===id); if(s&&s.pts.length) return s; } return null; };
    const it=[['한국 기준금리',g('K_RATE','IRSTCB01KRM156N'),'%'],['주담대 금리',g('K_MORT'),'%'],['국고채',g('K_KTB','IRLTLT01KRM156N'),'%'],['원/달러',g('K_FX','DEXKOUS'),'원'],['미국 기준금리',g('FEDFUNDS'),'%']].filter(x=>x[1]);
    if(it.length){ addCard('💹','금리·환율',it.map(([n,s,u])=>{ const p=s.pts[s.pts.length-1]; return row(`${n}<small>${ymL(String(p[0]))}</small>`,(u==='원'?Math.round(p[1]).toLocaleString():(+p[1]).toFixed(2))+u); }).join(''),'한국은행·FRED');
      T.push('💹 '+it.slice(0,3).map(([n,s,u])=>{ const p=s.pts[s.pts.length-1]; return `${n} ${u==='원'?Math.round(p[1]).toLocaleString():(+p[1]).toFixed(2)}${u}`; }).join(' · ')); } }
  // ⑨ 오늘의 단지
  if(CS){ const pool=CX.filter(c=>c.cnt>=15&&sum(c)); if(pool.length){ const c=pool[Math.floor(rnd()*pool.length)], s=sum(c);
    addCard('🏡','오늘의 랜선 임장 단지',`<div class="td-cx" data-cx="${c.id}"><b>${esc(c.name)}</b><small>${esc(c.loc)} · ${c.built}년 · ${c.band}㎡</small><div class="td-kpis"><div><small>최근 6개월</small><b>${fmtS(s.last)}</b></div><div><small>최고가</small><b>${fmtS(s.peak)}</b></div><div><small>고점 대비</small><b class="${col(s.drop)}">${pct(s.drop||0)}</b></div></div><span class="td-go">단지 실거래·영상 보기 ›</span></div>`,'매일 한 곳씩 골라 드려요');
    T.push(`🏡 오늘의 단지: ${c.name}(${c.sido} ${guOf(c)}) 최근 ${fmtS(s.last)}`); } }

  const head=`🏠 [손품협회] ${Mo}/${D}(${DW}) 부동산 생생정보`;
  // 카톡은 글이 길어 '전체보기'로 접히면 링크 미리보기 카드를 안 붙여요 → 핵심 5줄만, 링크는 한 번만
  const short=T.slice(0,5).map(x=>x.length>54?x.slice(0,52)+'…':x);
  const share=`${head}\n${link}\n\n${short.join('\n')}\n\n👆 위 링크에서 오늘 정보 전체 보기`;
  box.innerHTML=`<div class="td-hero"><div class="td-date">${Y}년 ${Mo}월 ${D}일 (${DW})</div><h2>오늘의 부동산 생생정보</h2><p>매일 새로 고쳐지는 전국 아파트 시세·거래·청약·입주 소식이에요. 단톡방에 공유해 보세요.</p>
    <div class="td-btns"><button class="td-share" id="tdKakao">📢 손품협회 부동산 정보공유</button><button class="td-link" id="tdLink">🔗 링크만 복사</button></div><small class="td-tip">PC는 눌러서 복사한 뒤 단톡방에 붙여 넣으세요. 휴대폰은 바로 카카오톡을 고르면 돼요. 글 아래에 <b>링크 미리보기(사진+제목)</b>가 자동으로 붙어요.</small></div>
    <div class="td-grid">${C.join('')||'<div class="card"><div class="empty">오늘 정보를 준비하는 중이에요.</div></div>'}</div>
    <div class="card td-prev"><div class="td-h"><span>💬</span>공유하면 이렇게 보내져요</div><pre>${esc(share)}</pre></div>
    <p class="td-foot">공공데이터(국토교통부·한국부동산원·청약홈·KOSIS·한국은행)로 자동으로 만든 정보예요. 투자 권유가 아닙니다.</p>`;
  const cp=(t,msg)=>{ const done=()=>toast(msg); if(navigator.clipboard&&window.isSecureContext) navigator.clipboard.writeText(t).then(done).catch(()=>{ prompt('아래 내용을 복사하세요',t); }); else prompt('아래 내용을 복사하세요',t); };
  $('tdLink').onclick=()=>{ track('share','today-link'); cp(`${head}\n${link}`,'링크를 복사했어요!'); };
  // 아파트미처럼: 글 + (카톡이 자동으로 붙이는) 링크 미리보기 카드. 글이 짧아야 카톡이 미리보기를 붙여요
  $('tdKakao').onclick=()=>{ track('share','today-kakao');
    if(navigator.share&&matchMedia('(pointer:coarse)').matches){ navigator.share({text:share}).catch(()=>{}); return; }
    cp(share,'복사했어요! 카톡 단톡방 입력창에 붙여 넣고(Ctrl+V) 보내면 아래에 링크 미리보기가 붙어요'); };
};

/* ─────────── 오픈채팅 관심사로 만든 새 화면 (2026-12) ─────────── */
const ym6=m=>{ m=String(m||''); return m.length===4?'20'+m:m; };
const ymBack=n=>{ const d=new Date(); d.setMonth(d.getMonth()-n); return String(d.getFullYear())+String(d.getMonth()+1).padStart(2,'0'); };
const eok=v=>v>=10000?(Math.round(v/100)/100).toLocaleString()+'억':Math.round(v).toLocaleString()+'만';
const won=v=>Math.round(v).toLocaleString()+'원';
function stepBtns(key,opts){ return `<div class="chips">${opts.map(([v,t])=>`<button class="chip ${String(LAB[key])===String(v)?'on':''}" data-set="${key}" data-v="${v}">${t}</button>`).join('')}</div>`; }
function bindSet(){ document.querySelectorAll('[data-set]').forEach(b=>b.onclick=()=>{ const v=b.dataset.v; LAB[b.dataset.set]=isNaN(+v)?v:+v; renderLab(); }); }
function sidoOnly(){ return `<div class="chips">${['전체','수도권','지방',...SIDO_ORDER].map(s=>`<button class="chip ${s===(LAB.sido||'전체')?'on':''}" data-sido="${s}">${s}</button>`).join('')}</div>`; }

/* 집값 신호등: 지역마다 7가지 신호를 모아 오름·내림 기운을 봅니다 */
function signalOf(k,X){
  const R=RJ.R[k]; if(!R||!R.n) return null;
  const n=R.n, L=n.length; if(L<20) return null;
  const vol12=n.slice(-13,-1).reduce((a,b)=>a+b,0); if(vol12<30&&k.includes(' ')) return null;
  const S=[];
  const c3=idxChg(k,3), c12=idxChg(k,12);
  if(c3!=null) S.push({k:'최근 3개월 가격',v:pct(c3),s:c3>0.7?1:c3<-0.7?-1:0,why:c3>0.7?'실거래 지수가 오르는 중':c3<-0.7?'실거래 지수가 내리는 중':'큰 변화 없음'});
  if(c12!=null) S.push({k:'1년 가격',v:pct(c12),s:c12>2?1:c12<-2?-1:0,why:c12>2?'1년 전보다 올라 있음':c12<-2?'1년 전보다 낮음':'1년 전과 비슷'});
  const a=n.slice(L-4,L-1).reduce((x,y)=>x+y,0), b=n.slice(L-16,L-13).reduce((x,y)=>x+y,0);
  if(b>=10){ const r=(a/b-1)*100; S.push({k:'거래량 (1년 전 같은 때 대비)',v:pct(r),s:r>15?1:r<-15?-1:0,why:r>15?'사려는 사람이 늘었음':r<-15?'거래가 식었음':'거래량 비슷'}); }
  const cs=(k.includes(' ')?cxOfReg(k):CX.filter(c=>topMatch(c.sido,k))).map(sum).filter(s=>s&&s.drop!=null&&s.lastYm);
  if(cs.length>=5){ const rec=ymBack(6); const hi=cs.filter(s=>s.drop>=-1&&ym6(s.lastYm)>=rec).length/cs.length*100; S.push({k:'신고가 수준 단지 비중',v:hi.toFixed(0)+'%',s:hi>=20?1:hi<5?-1:0,why:hi>=20?'최고가를 다시 쓰는 단지가 많음':hi<5?'최고가 근처 단지가 드묾':'일부 단지만 최고가 근처'}); }
  if(R.ji&&R.ji.length>4){ const j=R.ji, jl=j.length, jc=j[jl-4]?(j[jl-1]/j[jl-4]-1)*100:null; if(jc!=null) S.push({k:'전세 3개월',v:pct(jc),s:jc>0.7?1:jc<-0.7?-1:0,why:jc>0.7?'전세가 올라 매매를 받쳐 줌':jc<-0.7?'전세가 내려 매매에 부담':'전세 보합'}); }
  if(X&&X.sp){ const mv=supplyOf(X,k).mv; const now=ymBack(0); const ks=Object.keys(mv);
    const fut=ks.filter(m=>m>=now&&m<ymBack(-12)).reduce((s,m)=>s+mv[m],0), past=ks.filter(m=>m<now&&m>=ymBack(36)).reduce((s,m)=>s+mv[m],0)/3;
    if(past>0){ const r=fut/past; S.push({k:'앞으로 1년 입주 물량',v:fut.toLocaleString()+'세대',s:r<0.7?1:r>1.3?-1:0,why:r<0.7?'최근 3년 평균보다 적음 (공급 부담 작음)':r>1.3?'최근 3년 평균보다 많음 (공급 부담)':'평소 수준'}); } }
  if(X){ const U=unsoldOf(X,k); const uk=Object.keys(U||{}).sort(); if(uk.length>=7){ const u1=U[uk[uk.length-1]], u0=U[uk[uk.length-7]]; if(u0>=50){ const r=(u1/u0-1)*100; S.push({k:'미분양 (6개월 전 대비)',v:pct(r),s:r<-15?1:r>15?-1:0,why:r<-15?'미분양이 줄고 있음':r>15?'미분양이 늘고 있음':'미분양 비슷'}); } } }
  if(S.length<4) return null;
  const sc=S.reduce((a,x)=>a+x.s,0);
  const lv=sc>=3?{t:'강한 상승 신호',c:'#e8364a',e:'🔴'}:sc>=1?{t:'오름 기운',c:'#ff8a65',e:'🟠'}:sc<=-2?{t:'약세 신호',c:'#2f6fd6',e:'🔵'}:{t:'보합·눈치보기',c:'#9aa1ad',e:'⚪'};
  return {k,S,sc,lv,c3,vol12};
}
Object.assign(VIEWS,{
async signal(){
  const X=await loadExtra();
  const sd=LAB.sido||'전체';
  let keys=regionKeys().filter(k=>inS(k)); if(sd==='전체') keys=[...SIDO_ORDER.filter(s=>RJ.R[s]),...keys];
  const rows=keys.map(k=>signalOf(k,X)).filter(Boolean).sort((a,b)=>b.sc-a.sc||(b.c3||0)-(a.c3||0));
  if(!LAB.sig||!rows.find(r=>r.k===LAB.sig)) LAB.sig=(rows[0]||{}).k;
  const cur=rows.find(r=>r.k===LAB.sig);
  const cnt=t=>rows.filter(r=>r.lv.t===t).length;
  const dots=r=>r.S.map(x=>`<i title="${esc(x.k)} ${esc(x.v)}" style="display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:2px;background:${x.s>0?'#e8364a':x.s<0?'#2f6fd6':'#c9ced8'}"></i>`).join('');
  $('labBody').innerHTML=card('🚦 우리 동네 집값 신호등 <small style="color:var(--sub);font-weight:500">“오를까, 내릴까?”를 신호 7가지로</small>',
    `<div class="lab-row">${sidoChips()}</div>
    <div class="lab-kpis"><div class="lab-kpi"><small>🔴 강한 상승 신호</small><b>${cnt('강한 상승 신호')}곳</b></div><div class="lab-kpi"><small>🟠 오름 기운</small><b>${cnt('오름 기운')}곳</b></div><div class="lab-kpi"><small>⚪ 보합·눈치보기</small><b>${cnt('보합·눈치보기')}곳</b></div><div class="lab-kpi"><small>🔵 약세 신호</small><b>${cnt('약세 신호')}곳</b></div></div>
    <div class="lab-2"><div>${mapBox(420)}</div><div>${cur?`<div class="card" style="box-shadow:none;border:1.5px solid ${cur.lv.c};margin:0"><div style="font-size:13px;color:var(--sub)">${esc(cur.k)}</div><div style="font-size:24px;font-weight:900;color:${cur.lv.c};margin:2px 0 10px">${cur.lv.e} ${cur.lv.t}</div>
      ${cur.S.map(x=>`<div class="td-row"><span class="a">${x.s>0?'🔺':x.s<0?'🔻':'▫️'} ${esc(x.k)}<small>${esc(x.why)}</small></span><span class="b ${x.s>0?'up':x.s<0?'down':''}">${esc(x.v)}</span></div>`).join('')}
      <div style="display:flex;gap:6px;margin-top:10px;flex-wrap:wrap"><button class="chip" data-golab="region" data-reg="${esc(cur.k)}">지역분석 자세히 ›</button><button class="chip" data-golab="transit">교통 호재 ›</button></div></div>`:'<div class="empty">이 지역은 신호를 계산할 거래가 부족해요.</div>'}</div></div>
    <div class="lab-tbl mt" style="max-height:520px"><table class="tr"><tr><th>지역</th><th>신호</th><th>7가지 신호</th><th>3개월</th><th>1년 거래</th></tr>${rows.slice(0,150).map(r=>`<tr data-sig="${esc(r.k)}" style="cursor:pointer${r.k===LAB.sig?';background:#fff4f5':''}"><td><b>${esc(r.k)}</b></td><td style="color:${r.lv.c};font-weight:800;white-space:nowrap">${r.lv.e} ${r.lv.t}</td><td>${dots(r)}</td><td class="${(r.c3||0)>=0?'up':'down'}">${r.c3!=null?pct(r.c3):'-'}</td><td>${r.vol12.toLocaleString()}건</td></tr>`).join('')||'<tr><td colspan="5" class="empty">자료가 부족해요.</td></tr>'}</table></div>`,
    '실거래 가격지수(3개월·1년), 거래량, 신고가 단지 비중, 전세 흐름, 앞으로 1년 입주 물량, 미분양 변화를 각각 오름(빨강)·내림(파랑)·보통(회색)으로 매겨 더했어요. 지난 자료로 만든 지금의 기운일 뿐 앞날을 맞히는 예측은 아니에요.');
  bindSido();
  document.querySelectorAll('[data-sig]').forEach(t=>t.onclick=()=>{ LAB.sig=t.dataset.sig; renderLab(); });
  document.querySelectorAll('[data-golab]').forEach(b=>b.onclick=()=>{ if(b.dataset.reg) LAB.reg=b.dataset.reg; LAB.tab=b.dataset.golab; renderLab(); });
  const val=Object.fromEntries(rows.filter(r=>r.k.includes(' ')).map(r=>[r.k,r.sc]));
  const colr=v=>v>=3?'#e8364a':v>=1?'#ff8a65':v<=-2?'#2f6fd6':'#c9ced8';
  const ok=await drawPolys(val,colr,v=>(v>0?'+':'')+v,`<span><i style="background:#e8364a"></i>강한 상승</span><span><i style="background:#ff8a65"></i>오름 기운</span><span><i style="background:#c9ced8"></i>보합</span><span><i style="background:#2f6fd6"></i>약세</span>`,k=>{ LAB.sig=k; renderLab(); });
  if(!ok){ const C=regionCenters(); drawDots(rows.filter(r=>C[r.k]).map(r=>({lat:C[r.k][0],lng:C[r.k][1],r:14,color:r.lv.c,label:String(r.sc),title:r.k+' '+r.lv.t,onclick:()=>{ LAB.sig=r.k; renderLab(); }})),''); }
},

async newhigh(){
  const rec=ymBack(LAB.nhm||3);
  const all=CX.filter(c=>inC(c)).map(c=>({c,s:sum(c)})).filter(x=>x.s&&x.s.peak&&x.s.last&&x.c.cnt>=6);
  const hi=all.filter(x=>x.s.drop!=null&&x.s.drop>=-1&&ym6(x.s.lastYm)>=rec);
  LAB.nhs=LAB.nhs||'p';
  const srt=LAB.nhs==='p'?(a,b)=>b.s.last-a.s.last:LAB.nhs==='ppa'?(a,b)=>(b.s.ppa||0)-(a.s.ppa||0):(a,b)=>ym6(b.s.lastYm).localeCompare(ym6(a.s.lastYm))||b.s.last-a.s.last;
  const by={}; all.forEach(x=>{ const k=regOf(x.c); (by[k]=by[k]||{n:0,h:0}).n++; }); hi.forEach(x=>by[regOf(x.c)].h++);
  const rk=Object.entries(by).filter(([,v])=>v.n>=8).map(([k,v])=>({k,v:v.h/v.n*100,h:v.h,n:v.n})).sort((a,b)=>b.v-a.v).slice(0,12);
  $('labBody').innerHTML=card('🏆 신고가 단지 모아 보기',`<div class="lab-row">${sidoChips({dong:1})}${stepBtns('nhm',[[3,'최근 3개월'],[6,'최근 6개월']])}${stepBtns('nhs',[['p','비싼 순'],['ppa','평당가 순'],['new','최근 거래 순']])}</div>
    <div class="lab-kpis"><div class="lab-kpi"><small>신고가 수준 단지</small><b>${hi.length.toLocaleString()}곳</b><small>전체 ${all.length.toLocaleString()}곳 중 ${all.length?(hi.length/all.length*100).toFixed(1):0}%</small></div><div class="lab-kpi"><small>가장 비싼 신고가</small><b style="font-size:15px">${hi.length?esc([...hi].sort((a,b)=>b.s.last-a.s.last)[0].c.name):'-'}</b><small>${hi.length?fmtS([...hi].sort((a,b)=>b.s.last-a.s.last)[0].s.last):''}</small></div></div>
    <div class="lab-2"><div>${mapBox(380)}</div><div><span class="label">신고가 단지 비중이 높은 동네</span>${bars(rk.map((r,i)=>({k:r.k,v:r.v,c:COLORS[i%COLORS.length]})),{fmt:v=>v.toFixed(0)+'%'})}</div></div>
    <div class="lab-tbl mt" style="max-height:560px"><table class="tr"><tr><th>단지</th><th>최근 거래가</th><th>이전 최고가</th><th>거래 달</th><th>평당</th></tr>${[...hi].sort(srt).slice(0,120).map(({c,s})=>cxRow(c,`<td class="up"><b>${fmtS(s.last)}</b></td><td>${fmtS(s.peak)}<br><small style="color:var(--sub)">${ymL(String(s.peakYm))}</small></td><td>${ymL(String(s.lastYm))}</td><td>${s.ppa?py(s.ppa).toLocaleString()+'만':'-'}</td>`)).join('')||'<tr><td colspan="5" class="empty">이 조건의 신고가 단지가 없어요.</td></tr>'}</table></div>`,
    '대표 면적의 최근 6개월 중위 거래가가 2015년 이후 가장 높은 달과 같거나 넘은 단지예요(국토교통부 실거래가). 한 건만 비싸게 팔린 단지는 중위값 기준이라 잘 걸러져요.');
  bindSido(); bindSet();
  drawDots(hi.filter(x=>x.c.geo).map(({c,s})=>({lat:c.geo[0],lng:c.geo[1],color:'#e8364a',r:4,title:`${c.name} ${fmtS(s.last)}`,cx:c.id})),'<span><i style="background:#e8364a"></i>신고가 수준 단지</span>');
},

async buy(){
  const B=LAB.buy=LAB.buy||{cash:3,inc:6000,rate:4.2,yrs:30,ltv:70,cap:6,area:85,houses:1};
  const pay=(L,r,y)=>{ const m=r/1200, n=y*12; return L*m/(1-Math.pow(1+m,-n)); };
  const dsrLoan=(B.inc*10000*0.4/12)/((m=>{ const mm=(B.rate+1.5)/1200, n=B.yrs*12; return mm/(1-Math.pow(1+mm,-n)); })())/10000; // 만원
  let P=0, cost=0; for(let i=0;i<4;i++){ const cashNet=B.cash*10000-cost; P=Math.min(cashNet+dsrLoan,cashNet+B.cap*10000,cashNet/(1-B.ltv/100)); cost=acqCost(P*10000,B.area>85,B.houses,false).total/10000+brokerFee(P*10000).fee*1.1/10000; }
  const loan=Math.max(0,P-(B.cash*10000-cost));
  const list=CX.filter(c=>inC(c)).map(c=>({c,s:sum(c)})).filter(x=>x.s&&x.s.last&&x.s.last<=P&&x.s.last>=P*0.75&&x.c.cnt>=6).sort((a,b)=>(b.s.ppa||0)-(a.s.ppa||0));
  const by={}; list.forEach(x=>{ const k=regOf(x.c); by[k]=(by[k]||0)+1; });
  const inp=(id,lab,v,unit,step)=>`<label class="field" style="display:inline-flex;margin:4px 10px 4px 0"><span>${lab}</span><input type="number" id="${id}" value="${v}" step="${step||'any'}" style="width:90px"><span>${unit}</span></label>`;
  $('labBody').innerHTML=card('🔑 내 돈 + 대출로 살 수 있는 아파트',`<div>${inp('bCash','가진 돈',B.cash,'억',0.1)}${inp('bInc','부부 연소득',B.inc,'만 원',100)}${inp('bRate','대출 금리',B.rate,'%',0.1)}${inp('bYrs','대출 기간',B.yrs,'년',1)}${inp('bLtv','LTV',B.ltv,'%',5)}${inp('bCap','대출 최대 한도',B.cap,'억',0.5)}
    <label class="field" style="display:inline-flex;margin:4px 10px 4px 0"><span>산 뒤 주택 수</span><select id="bH">${[1,2,3,4].map(h=>`<option value="${h}" ${h===B.houses?'selected':''}>${h===4?'4채 이상':h+'채'}</option>`).join('')}</select></label></div>
    <div class="lab-kpis"><div class="lab-kpi"><small>살 수 있는 최고 가격</small><b>${eok(P)}</b></div><div class="lab-kpi"><small>필요 대출</small><b>${eok(loan)}</b><small>월 ${Math.round(pay(loan*10000,B.rate,B.yrs)/10000).toLocaleString()}만 원 (원리금 균등)</small></div><div class="lab-kpi"><small>세금·중개보수 등</small><b>${eok(cost)}</b><small>취득세·지방교육세·복비</small></div><div class="lab-kpi"><small>조건에 맞는 단지</small><b>${list.length.toLocaleString()}곳</b><small>${eok(P*0.75)}~${eok(P)}</small></div></div>
    <div class="lab-row mt">${sidoChips({dong:1})}</div>
    <div class="lab-2"><div><span class="label">이 예산으로 단지가 많은 동네</span>${bars(Object.entries(by).sort((a,b)=>b[1]-a[1]).slice(0,10).map(([k,v],i)=>({k,v,c:COLORS[i%COLORS.length]})),{fmt:v=>v+'곳'})}</div><div>${mapBox(320)}</div></div>
    <div class="lab-tbl mt" style="max-height:520px"><table class="tr"><tr><th>단지 (평당가 높은 순 = 입지 좋은 순)</th><th>최근 거래가</th><th>평당</th><th>고점 대비</th></tr>${list.slice(0,100).map(({c,s})=>cxRow(c,`<td><b>${fmtS(s.last)}</b></td><td>${s.ppa?py(s.ppa).toLocaleString()+'만':'-'}</td><td class="${(s.drop||0)>=0?'up':'down'}">${s.drop!=null?pct(s.drop):'-'}</td>`)).join('')||'<tr><td colspan="4" class="empty">조건에 맞는 단지가 없어요. 지역을 넓혀 보세요.</td></tr>'}</table></div>`,
    '대출은 ① 연소득의 40%로 갚을 수 있는 금액(DSR 40%, 금리에 1.5%p를 더해 계산) ② LTV ③ 대출 최대 한도 중 가장 작은 값으로 잡았어요. 수도권·규제지역은 주택담보대출 한도와 LTV가 따로 정해져 있으니 <b>정책·규제지역</b> 화면과 은행 안내를 꼭 확인하세요. 실제 대출 가능액은 신용·기존 대출·상품마다 달라요.');
  const rd=(id,k)=>{ const e=$(id); if(e) e.onchange=()=>{ B[k]=+e.value||0; renderLab(); }; };
  rd('bCash','cash'); rd('bInc','inc'); rd('bRate','rate'); rd('bYrs','yrs'); rd('bLtv','ltv'); rd('bCap','cap'); rd('bH','houses');
  bindSido();
  drawDots(list.filter(x=>x.c.geo).slice(0,600).map(({c,s})=>({lat:c.geo[0],lng:c.geo[1],color:'#14a46c',r:4,title:`${c.name} ${fmtS(s.last)}`,cx:c.id})),'<span><i style="background:#14a46c"></i>예산 안의 단지</span>');
},

async rebuild(){
  const Y=new Date().getFullYear(); LAB.rbm=LAB.rbm||'30';
  const base=CX.filter(c=>inC(c)&&c.built).map(c=>({c,s:sum(c),age:Y-c.built}));
  const pick=LAB.rbm==='30'?x=>x.age>=30:LAB.rbm==='25'?x=>x.age>=25&&x.age<30:x=>x.age>=35;
  const list=base.filter(pick).filter(x=>x.s&&x.s.last);
  LAB.rbs=LAB.rbs||'ppa';
  const srt=LAB.rbs==='ppa'?(a,b)=>(b.s.ppa||0)-(a.s.ppa||0):LAB.rbs==='old'?(a,b)=>a.c.built-b.c.built:(a,b)=>(b.s.drop||-99)-(a.s.drop||-99);
  const by={}; base.forEach(x=>{ const k=regOf(x.c); (by[k]=by[k]||{n:0,o:0}).n++; if(x.age>=30) by[k].o++; });
  const rk=Object.entries(by).filter(([,v])=>v.n>=10).map(([k,v])=>({k,v:v.o/v.n*100})).sort((a,b)=>b.v-a.v).slice(0,12);
  $('labBody').innerHTML=card('🏗️ 재건축 나이 된 단지 (준공 30년 이상)',`<div class="lab-row">${sidoChips({dong:1})}${stepBtns('rbm',[['30','30년 이상'],['35','35년 이상'],['25','곧 30년 (25~29년)']])}${stepBtns('rbs',[['ppa','평당가 순'],['old','오래된 순'],['hi','고점 회복 순']])}</div>
    <div class="lab-kpis"><div class="lab-kpi"><small>조건에 맞는 단지</small><b>${list.length.toLocaleString()}곳</b></div><div class="lab-kpi"><small>이 지역 전체 단지 중</small><b>${base.length?(base.filter(pick).length/base.length*100).toFixed(0):0}%</b></div></div>
    <div class="lab-2"><div>${mapBox(360)}</div><div><span class="label">30년 넘은 단지 비중이 높은 동네</span>${bars(rk.map((r,i)=>({k:r.k,v:r.v,c:COLORS[i%COLORS.length]})),{fmt:v=>v.toFixed(0)+'%'})}</div></div>
    <div class="lab-tbl mt" style="max-height:560px"><table class="tr"><tr><th>단지</th><th>준공</th><th>최근 거래가</th><th>평당</th><th>고점 대비</th></tr>${[...list].sort(srt).slice(0,150).map(({c,s,age})=>cxRow(c,`<td>${c.built}년<br><small style="color:var(--sub)">${age}년 차</small></td><td><b>${fmtS(s.last)}</b></td><td>${s.ppa?py(s.ppa).toLocaleString()+'만':'-'}</td><td class="${(s.drop||0)>=0?'up':'down'}">${s.drop!=null?pct(s.drop):'-'}</td>`)).join('')||'<tr><td colspan="5" class="empty">조건에 맞는 단지가 없어요.</td></tr>'}</table></div>`,
    '준공 30년은 재건축 안전진단(재건축 진단)을 받을 수 있는 나이일 뿐, 재건축이 정해졌다는 뜻은 아니에요. 용적률·대지지분·조합 진행 상황은 구청·조합 공지로 따로 확인하세요.');
  bindSido(); bindSet();
  drawDots(list.filter(x=>x.c.geo).slice(0,800).map(({c,s,age})=>({lat:c.geo[0],lng:c.geo[1],color:age>=35?'#b3243a':'#ff8a65',r:4,title:`${c.name} ${c.built}년 ${fmtS(s.last)}`,cx:c.id})),'<span><i style="background:#b3243a"></i>35년 이상</span><span><i style="background:#ff8a65"></i>30~34년</span>');
},

async jupjup(){
  let SP=null; try{ SP=await getJSON('/hist/supply.json'); }catch(e){}
  const today=new Date().toISOString().slice(0,10); const sd=LAB.sido||'전체';
  const inR=x=>{ const s=(x.r||'').split(' ')[0]; return sd==='전체'||topMatch(s,sd); };
  const st=x=>!x.rb?['공고','#9aa1ad']:x.rb>today?['접수 예정','#2f6fd6']:(x.re||x.rb)>=today?['접수 중','#e8364a']:['마감','#9aa1ad'];
  const rem=((SP&&SP.rem)||[]).filter(inR);
  const open=rem.filter(x=>(x.re||x.rb||x.pb)>=today), past=rem.filter(x=>(x.re||x.rb||x.pb)<today);
  const m6=new Date(Date.now()-183*864e5).toISOString().slice(0,10);
  const under=((SP&&SP.cmp)||[]).filter(inR).filter(x=>x.rt<1&&(x.rb||x.pb)>=m6).sort((a,b)=>a.rt-b.rt);
  const sch=((SP&&SP.sch)||[]).filter(inR).filter(x=>(x.re||x.rb)>=today).slice(0,30);
  const chips=`<div class="chips">${['전체','수도권','지방',...SIDO_ORDER].map(s=>`<button class="chip ${s===sd?'on':''}" data-sido="${s}">${s}</button>`).join('')}</div>`;
  const tr=x=>{ const [t,c]=st(x); return `<tr><td><b>${esc(x.n)}</b><br><small style="color:var(--sub)">${esc(x.a||x.r||'')}</small></td><td><span style="color:${c};font-weight:800">${t}</span></td><td>${esc((x.rb||'').slice(5).replace('-','/'))}${x.re&&x.re!==x.rb?' ~ '+esc(x.re.slice(5).replace('-','/')):''}</td><td>${x.h?x.h.toLocaleString()+'세대':'-'}</td><td>${x.w?esc(x.w.slice(5).replace('-','/')):'-'}</td><td>${x.u?`<a href="${esc(x.u)}" target="_blank" rel="noopener" style="color:var(--accent);font-weight:700">공고 ›</a>`:''}</td></tr>`; };
  $('labBody').innerHTML=card(`🎯 줍줍(무순위·잔여세대) 모아 보기 <small style="color:var(--sub);font-weight:500">${esc((SP&&SP.updated)||'')} 기준</small>`,
    `<div class="lab-row">${chips}</div>
    <div class="lab-kpis"><div class="lab-kpi"><small>접수 중·예정 줍줍</small><b>${open.length}건</b></div><div class="lab-kpi"><small>최근 6개월 미달 단지</small><b>${under.length}곳</b><small>미계약 물량이 나올 수 있는 곳</small></div><div class="lab-kpi"><small>2주 안 일반 청약</small><b>${sch.length}건</b></div></div>
    <span class="label">접수 중·예정인 무순위·잔여세대</span>
    <div class="lab-tbl"><table class="tr"><tr><th>단지</th><th>상태</th><th>접수</th><th>세대</th><th>발표</th><th></th></tr>${open.map(tr).join('')||`<tr><td colspan="6" class="empty">${(SP&&SP.rem)?'지금 접수 중이거나 예정인 줍줍 공고가 없어요.':'줍줍 공고는 다음 자료 갱신부터 보여요.'}</td></tr>`}</table></div>
    <span class="label mt" style="display:block;margin-top:14px">최근 6개월 청약 미달 단지 (경쟁률 1 : 1 아래)</span>
    <div class="lab-tbl" style="max-height:340px"><table class="tr"><tr><th>단지</th><th>경쟁률</th><th>접수</th><th>공급</th><th></th></tr>${under.slice(0,60).map(x=>`<tr><td><b>${esc(x.n)}</b><br><small style="color:var(--sub)">${esc(x.r||'')}</small></td><td style="color:#2f6fd6;font-weight:800">${x.rt.toFixed(2)} : 1</td><td>${esc((x.rb||x.pb||'').slice(2).replace(/-/g,'.'))}</td><td>${x.s.toLocaleString()}세대</td><td>${x.u?`<a href="${esc(x.u)}" target="_blank" rel="noopener" style="color:var(--accent);font-weight:700">공고 ›</a>`:''}</td></tr>`).join('')||'<tr><td colspan="5" class="empty">최근 미달 단지가 없어요.</td></tr>'}</table></div>
    ${past.length?`<details class="mt"><summary style="cursor:pointer;font-weight:700">지난 줍줍 공고 ${past.length}건 보기</summary><div class="lab-tbl" style="max-height:340px"><table class="tr"><tr><th>단지</th><th>상태</th><th>접수</th><th>세대</th><th>발표</th><th></th></tr>${past.slice(0,80).map(tr).join('')}</table></div></details>`:''}
    <div style="margin-top:12px"><button class="chip" data-golab="cmpet">청약 경쟁률 전체 ›</button> <button class="chip" data-golab="supply">입주·분양 일정 ›</button></div>`,
    '한국부동산원 청약홈의 무순위·잔여세대(사후접수) 공고와 아파트 청약 경쟁률이에요. 무순위는 주택 수·거주지 조건이 공고마다 달라요. 신청 전 꼭 청약홈 공고문을 확인하세요.');
  bindSido(); document.querySelectorAll('[data-golab]').forEach(b=>b.onclick=()=>{ LAB.tab=b.dataset.golab; renderLab(); });
},

async cost(){
  const C=LAB.cost=LAB.cost||{p:8,big:0,h:1,adj:0,tmp:0,dep:3,mon:0};
  const r=acqCost(C.p*1e8,!!C.big,C.h,!!C.adj,!!C.tmp), f=brokerFee(C.p*1e8), rent=brokerFee((C.mon>0&&C.dep*1e8+C.mon*1e6<5e7)?C.dep*1e8+C.mon*7e5:C.dep*1e8+C.mon*1e6,true);
  const inp=(id,lab,v,unit,step)=>`<label class="field" style="display:inline-flex;margin:4px 10px 4px 0"><span>${lab}</span><input type="number" id="${id}" value="${v}" step="${step}" style="width:90px"><span>${unit}</span></label>`;
  const sel=(id,lab,v,opts)=>`<label class="field" style="display:inline-flex;margin:4px 10px 4px 0"><span>${lab}</span><select id="${id}">${opts.map(([a,t])=>`<option value="${a}" ${String(a)===String(v)?'selected':''}>${t}</option>`).join('')}</select></label>`;
  const row=(a,b,strong)=>`<div class="td-row"><span class="a">${a}</span><span class="b" style="${strong?'font-weight:900;color:var(--accent)':''}">${b}</span></div>`;
  $('labBody').innerHTML=card('🧾 집 살 때 드는 돈 계산기 (취득세·중개보수)',
    `<div>${inp('cP','매매가',C.p,'억',0.1)}${sel('cBig','전용면적',C.big,[[0,'85㎡ 이하'],[1,'85㎡ 초과']])}${sel('cH','산 뒤 주택 수',C.h,[[1,'1채'],[2,'2채'],[3,'3채'],[4,'4채 이상']])}${sel('cAdj','조정대상지역',C.adj,[[0,'아님'],[1,'맞음']])}${C.h===2?sel('cTmp','일시적 2주택',C.tmp,[[0,'아님'],[1,'맞음 (기존 집 기한 안에 처분)']]):''}</div>
    <div class="lab-2 mt"><div class="card" style="box-shadow:none;border:1.5px solid var(--line);margin:0"><b>매매할 때</b>
      ${row('취득세 ('+r.rate.toFixed(2)+'%)',won(r.tax))}${row('지방교육세',won(r.edu))}${row('농어촌특별세',won(r.agr))}${row('중개보수 상한 ('+(f.rate*100).toFixed(1)+'%) + 부가세',won(f.fee*1.1))}${row('합계',won(r.total+f.fee*1.1),1)}${row('매매가 대비',((r.total+f.fee*1.1)/(C.p*1e8)*100).toFixed(2)+'%')}</div>
    <div class="card" style="box-shadow:none;border:1.5px solid var(--line);margin:0"><b>전세·월세 중개보수</b><div>${inp('cDep','보증금',C.dep,'억',0.1)}${inp('cMon','월세',C.mon,'만 원',5)}</div>
      ${row('거래금액 환산',won(rent.base))}${row('상한요율 '+(rent.rate*100).toFixed(1)+'%'+(rent.lim?' (한도 '+won(rent.lim)+')':''),won(rent.fee))}${row('부가세 포함',won(rent.fee*1.1),1)}</div></div>`,
    '취득세는 지방세법의 주택 유상취득 세율(6억 이하 1%, 6~9억 구간별, 9억 초과 3%, 다주택 중과 8·12%)로, 중개보수는 공인중개사법 시행규칙의 주택 상한요율로 계산했어요. 생애최초·지방 미분양 감면, 국민주택채권, 법무사 비용은 빠져 있어요. 정확한 세액은 위택스·구청에서 확인하세요. 조정대상지역 여부는 <b>정책·규제지역</b> 화면에서 볼 수 있어요.');
  const rd=(id,k)=>{ const e=$(id); if(e) e.onchange=()=>{ C[k]=+e.value||0; renderLab(); }; };
  rd('cP','p'); rd('cBig','big'); rd('cH','h'); rd('cAdj','adj'); rd('cTmp','tmp'); rd('cDep','dep'); rd('cMon','mon');
},

async transit(){
  const sd=LAB.sido||'전체'; LAB.tst=LAB.tst||'all';
  const T=TRANSIT.filter(x=>sd==='전체'||x.sido.some(s=>topMatch(s,sd))).filter(x=>LAB.tst==='all'||x.st===LAB.tst);
  const SC={run:['운행 중','#14a46c'],build:['공사 중','#e8364a'],plan:['계획·추진','#2f6fd6'],wait:['반영 요구 중','#9aa1ad']};
  const chips=`<div class="chips">${['전체','수도권','지방',...SIDO_ORDER].map(s=>`<button class="chip ${s===sd?'on':''}" data-sido="${s}">${s}</button>`).join('')}</div>`;
  $('labBody').innerHTML=card(`🚆 교통 호재 진행 현황판 <small style="color:var(--sub);font-weight:500">${TRANSIT_AT} 기준</small>`,
    `<div class="lab-row">${chips}${stepBtns('tst',[['all','전체'],['run','운행 중'],['build','공사 중'],['plan','계획·추진'],['wait','반영 요구 중']])}</div>
    <div class="lab-kpis">${Object.entries(SC).map(([k,[t,c]])=>`<div class="lab-kpi"><small style="color:${c}">● ${t}</small><b>${TRANSIT.filter(x=>x.st===k&&(sd==='전체'||x.sido.some(s=>topMatch(s,sd)))).length}개</b></div>`).join('')}</div>
    <div class="tr-list">${T.map(x=>`<div class="card" style="box-shadow:none;border:1.5px solid var(--line);margin:10px 0 0"><div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap"><b style="font-size:16px">${esc(x.n)}</b><span style="color:${SC[x.st][1]};font-weight:800">● ${SC[x.st][0]}</span></div>
      <div style="color:var(--sub);font-size:13px;margin:4px 0 8px">${esc(x.route)}</div>
      <div class="td-row"><span class="a">지금 상황</span><span class="b" style="text-align:right;white-space:normal">${esc(x.now)}</span></div>
      <div class="td-row"><span class="a">개통 목표</span><span class="b">${esc(x.open)}</span></div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px">${x.areas.map(a=>`<button class="chip" data-tsig="${esc(a)}">${esc(a)} 신호등 ›</button>`).join('')}<a href="${esc(x.src)}" target="_blank" rel="noopener" class="chip" style="text-decoration:none">출처: ${esc(x.srcN)} ›</a></div></div>`).join('')||'<div class="empty">이 조건의 노선이 없어요.</div>'}</div>`,
    '언론 보도와 국토교통부·서울시 발표를 모아 손품협회가 정리했어요. 개통 시기는 자주 바뀌니 공식 발표를 함께 확인하세요. 계획 단계 노선은 국가 계획에 반영되지 않을 수도 있어요.');
  bindSido(); bindSet();
  document.querySelectorAll('[data-tsig]').forEach(b=>b.onclick=()=>{ const a=b.dataset.tsig; const k=regionKeys().find(r=>r===a)||regionKeys().find(r=>r.startsWith(a))||a; LAB.sig=k; LAB.sido=a.split(' ')[0]; LAB.gu=''; LAB.tab='signal'; renderLab(); });
},
});

/* 취득세 (주택 유상취득) */
function acqCost(P,big,houses,adj,tmp){
  const e=P/1e8; let rate;
  const heavy=(adj&&houses===2&&!tmp)?8:(adj&&houses>=3)?12:(!adj&&houses===3)?8:(!adj&&houses>=4)?12:0;
  if(heavy) rate=heavy; else rate=e<=6?1:e<=9?Math.round((e*2/3-3)*100)/100:3;
  const tax=P*rate/100;
  const edu=heavy?P*0.004:tax*0.1;
  const agr=big?(heavy===12?P*0.01:heavy===8?P*0.006:P*0.002):0;
  return {rate,tax,edu,agr,total:tax+edu+agr};
}
/* 중개보수 상한 (주택) */
function brokerFee(V,lease){
  let base=V;
  const tb=lease?[[5e7,0.005,2e5],[1e8,0.004,3e5],[6e8,0.003,0],[12e8,0.004,0],[15e8,0.005,0],[Infinity,0.006,0]]:[[5e7,0.006,25e4],[2e8,0.005,8e5],[9e8,0.004,0],[12e8,0.005,0],[15e8,0.006,0],[Infinity,0.007,0]];
  const [,rate,lim]=tb.find(([u])=>base<u); let fee=base*rate; if(lim&&fee>lim) fee=lim; return {base,rate,lim,fee};
}

const TRANSIT_AT='2026년 12월 3일';
const TRANSIT=[
 {n:'GTX-A',route:'파주 운정중앙 ~ 서울역 ~ 삼성 ~ 수서 ~ 성남 ~ 용인 구성 ~ 화성 동탄',st:'run',now:'수서~동탄(2024.3), 운정중앙~서울역(2024.12) 운행 중. 서울역~수서를 잇는 직결 운행은 삼성역 공사 문제로 2027년 상반기로 늦춰짐',open:'직결 2027년 상반기 · 삼성역 정차 2028년',sido:['경기','서울'],areas:['경기 파주시','경기 고양시','서울 강남구','경기 성남시','경기 용인시','경기 화성시'],src:'https://news.sbs.co.kr/english/endPagePrintPopup.do?news_id=N1008828252',srcN:'SBS (2026.11)'},
 {n:'GTX-B',route:'인천 송도(인천대입구) ~ 부천 ~ 여의도 ~ 서울역 ~ 청량리 ~ 남양주 마석',st:'build',now:'2025년 8월 착공, 공사 진행 중',open:'2031년 목표',sido:['인천','경기','서울'],areas:['인천 연수구','경기 부천시','서울 영등포구','서울 동대문구','경기 남양주시'],src:'https://www.molit.go.kr/2026plan/sub5_public.html',srcN:'국토교통부 2026 업무계획'},
 {n:'GTX-C',route:'양주 덕정 ~ 의정부 ~ 창동 ~ 삼성 ~ 양재 ~ 과천 ~ 금정 ~ 수원',st:'plan',now:'2024년 1월 착공식 뒤 공사비 문제로 본공사가 늦어짐. 정부가 공사비 현실화 뒤 신속 착공 추진',open:'2028년 이후 (지연)',sido:['경기','서울'],areas:['경기 양주시','경기 의정부시','서울 도봉구','경기 과천시','경기 수원시'],src:'https://www.molit.go.kr/2026plan/sub5_public.html',srcN:'국토교통부 2026 업무계획'},
 {n:'GTX-D (서부권 광역급행철도)',route:'김포 장기 ~ 인천 검단 ~ 부천종합운동장 (Y자 확장: 사당·삼성 방향 검토)',st:'plan',now:'김포~부천 구간 2025년 7월 예비타당성조사 통과. 부천~삼성 구간은 제5차 국가철도망 계획 반영 검토 중',open:'미정',sido:['경기','인천','서울'],areas:['경기 김포시','인천 서구','경기 부천시'],src:'https://www.hankyung.com/article/2026111083991',srcN:'한국경제 (2026.11)'},
 {n:'GTX-E · GTX-F',route:'E: 인천공항 ~ 김포공항 ~ 연신내 ~ 구리 ~ 남양주 덕소 / F: 수도권 외곽 순환',st:'wait',now:'사업비 부담으로 제5차 국가철도망 계획 반영이 불투명하다는 보도',open:'미정',sido:['인천','서울','경기'],areas:['인천 중구','경기 구리시','경기 남양주시','경기 하남시'],src:'https://www.hankyung.com/article/2026111083991',srcN:'한국경제 (2026.11)'},
 {n:'신안산선',route:'여의도 ~ 구로디지털단지 ~ 광명 ~ 시흥 ~ 안산 / 송산(화성)',st:'build',now:'2025년 광명 터널 붕괴 사고 뒤 공정 재점검으로 개통이 2년가량 늦어짐',open:'2028년 무렵 (지연)',sido:['서울','경기'],areas:['서울 영등포구','경기 광명시','경기 시흥시','경기 안산시','경기 화성시'],src:'https://biz.sbs.co.kr/amp/article/20000275878',srcN:'SBS Biz (2025.12)'},
 {n:'위례선 트램',route:'마천역 ~ 위례신도시 ~ 복정역·남위례역',st:'build',now:'공사는 거의 끝났지만 안전 인증 절차로 2026년 12월 개통이 미뤄짐',open:'2027년 상반기 (일정 발표 예정)',sido:['서울','경기'],areas:['서울 송파구','경기 성남시','경기 하남시'],src:'https://biz.sbs.co.kr/amp/article/20000342611',srcN:'SBS Biz (2026.10)'},
 {n:'위례신사선',route:'위례신도시 ~ 가락시장 ~ 삼성 ~ 청담 ~ 신사',st:'plan',now:'2026년 2월 민자에서 재정사업으로 바꾸는 계획 변경 승인',open:'미정',sido:['서울','경기'],areas:['서울 송파구','서울 강남구','경기 성남시'],src:'https://news.seoul.go.kr/traffic/?p=516245',srcN:'서울시 (2026.2)'},
 {n:'동탄 트램 (동탄 도시철도)',route:'병점역 ~ 동탄역 ~ 동탄2신도시 ~ 오산 (2개 노선 34㎞)',st:'plan',now:'2026년 안 우선 시공분 착공, 2027년 8월 본공사 착공 계획',open:'2028년 말~2029년 초 목표',sido:['경기'],areas:['경기 화성시','경기 오산시'],src:'https://www.sidae.com/article/2026090608104736876',srcN:'시대일보 (2026.9)'},
 {n:'경기남부광역철도',route:'잠실종합운동장 ~ 수서 ~ 판교 ~ 용인 수지 ~ 수원 광교 ~ 화성 봉담 (50.7㎞)',st:'wait',now:'성남·용인·수원·화성시가 제5차 국가철도망 계획 반영을 요구 중 (사전 경제성 1.20)',open:'미정 (국가계획 반영 전)',sido:['서울','경기'],areas:['경기 성남시','경기 용인시','경기 수원시','경기 화성시'],src:'https://pressian.com/pages/articles/2026100117550803799',srcN:'프레시안 (2026.10)'},
];

function sumV(c){ const s=sum(c); if(s&&s.last&&s.ppa) return s; const se=(c.series||[]).slice(-6).map(x=>x.p).filter(v=>v>0).sort((a,b)=>a-b); if(!se.length||!c.band) return null;
  const last=se[Math.floor(se.length/2)]; return {peak:null,peakYm:null,last,lastYm:null,jr:null,ppa:last/c.band,drop:null,lite:true}; }
/* ─────────── 🏷️ 단지 가치 리포트: 사고 싶은 아파트 한 곳을 한 페이지로 ─────────── */
const kmDist=(a,b)=>{ const R=6371, t=x=>x*Math.PI/180; const dLa=t(b[0]-a[0]), dLo=t(b[1]-a[1]); const h=Math.sin(dLa/2)**2+Math.cos(t(a[0]))*Math.cos(t(b[0]))*Math.sin(dLo/2)**2; return 2*R*Math.asin(Math.sqrt(h)); };
const pctRank=(arr,v)=>arr.length?arr.filter(x=>x<=v).length/arr.length*100:null;
const gradeOf=sc=>sc>=85?['S','#b3243a']:sc>=72?['A','#e8364a']:sc>=58?['B','#ff8a65']:sc>=45?['C','#9aa1ad']:['D','#2f6fd6'];
function vxPicker(c){ return `<div class="msq" id="vxBox" style="margin-bottom:12px"><span class="msq-ic">🏷️</span><input id="vxQ" placeholder="가치를 알고 싶은 아파트 이름 (예: 잠실엘스, 송도 더샵)" autocomplete="off" value="${c?esc(c.name):''}"><div class="msq-dd" id="vxDD"></div></div>`; }
function bindVxPicker(){ const q=$('vxQ'), dd=$('vxDD'); if(!q) return; let hits=[];
  const norm=t=>String(t||'').replace(/\s|[()·.,\-]/g,'').toLowerCase();
  const draw=()=>{ const w=norm(q.value); if(!w){ dd.classList.remove('on'); return; } const parts=q.value.trim().split(/\s+/).map(norm).filter(Boolean);
    hits=CX.filter(c=>parts.every(p=>norm(c.name+c.sido+c.loc).includes(p))).sort((a,b)=>(norm(b.name).startsWith(w)-norm(a.name).startsWith(w))||b.cnt-a.cnt).slice(0,10);
    dd.innerHTML=hits.length?hits.map((c,i)=>`<div class="msq-it" data-i="${i}"><b>${esc(c.name)}</b><small>${c.sido} ${esc(c.loc)} · ${c.built}년 · 거래 ${c.cnt}건</small></div>`).join(''):'<div class="msq-no">찾는 단지가 없어요.</div>';
    dd.classList.add('on'); dd.querySelectorAll('.msq-it').forEach(it=>it.onmousedown=e=>{ e.preventDefault(); LAB.vx=hits[+it.dataset.i].id; track('value',hits[+it.dataset.i].name); renderLab(); }); };
  q.addEventListener('input',draw); q.addEventListener('focus',()=>{ q.select(); }); q.addEventListener('blur',()=>setTimeout(()=>dd.classList.remove('on'),150));
  q.addEventListener('keydown',e=>{ if(e.key==='Enter'&&hits[0]){ LAB.vx=hits[0].id; renderLab(); } }); }

async function vxReport(c,box,inline){
  const X=await loadExtra(); const k=regOf(c); const s=sumV(c);
  const d=((await loadCx(k))||{})[c.id]||null;
  if(!s||!s.last){ box.innerHTML=inline?'':card('🏷️ 단지 가치 리포트',vxPicker(c)+'<div class="empty">이 단지는 최근 거래가 적어 가치를 계산하기 어려워요. 다른 단지를 골라 보세요.</div>',''); if(!inline) bindVxPicker(); return; }
  const Y=new Date().getFullYear(), age=Y-c.built;
  // ── 비교 집단
  const withS=x=>({c:x,s:sumV(x)});
  const sidoL=CX.filter(x=>x.sido===c.sido).map(withS).filter(x=>x.s&&x.s.ppa);
  const regL=CX.filter(x=>regOf(x)===k).map(withS).filter(x=>x.s&&x.s.ppa);
  const pSido=pctRank(sidoL.map(x=>x.s.ppa),s.ppa), regRank=regL.filter(x=>x.s.ppa>s.ppa).length+1;
  const leader=[...regL].sort((a,b)=>b.s.ppa-a.s.ppa)[0];
  // 비슷한 단지(같은 시·군·구, 연식 ±7년, 면적 ±15㎡) → 적정가
  let comps=regL.filter(x=>x.c.id!==c.id&&Math.abs(x.c.built-c.built)<=7&&Math.abs(x.c.band-c.band)<=15&&x.c.cnt>=6);
  if(c.geo) comps.forEach(x=>x.km=x.c.geo?kmDist(c.geo,x.c.geo):99); comps.sort((a,b)=>(a.km||0)-(b.km||0)); comps=comps.slice(0,10);
  const med=a=>{ const v=[...a].sort((x,y)=>x-y); return v.length?v[Math.floor(v.length/2)]:null; };
  const medPpa=med(comps.map(x=>x.s.ppa)); const fair=medPpa?s.last*medPpa/s.ppa:null; const prem=medPpa?(s.ppa/medPpa-1)*100:null;
  // 가격 흐름: 단지 vs 지역 (3년)
  const ser=d&&d.s||[]; const ch=(n)=>{ if(ser.length<n+1) return null; const a=ser[ser.length-1-n][1], b=ser[ser.length-1][1]; return a?(b/a-1)*100:null; };
  const c36=ch(36), c12=ch(12), r36=idxChg(k,36), r12=idxChg(k,12);
  const out=c36!=null&&r36!=null?c36-r36:null;
  const sig=(typeof signalOf==='function')?signalOf(k,X):null;
  const P=poiOf(X,k), sup=X&&X.sp?supplyOf(X,k):null;
  const now=new Date(); const ym=n=>{ const t=new Date(now); t.setMonth(t.getMonth()+n); return String(t.getFullYear())+String(t.getMonth()+1).padStart(2,'0'); };
  const fut=sup?Object.entries(sup.mv||{}).filter(([m])=>m>=ym(0)&&m<ym(24)).reduce((a,[,v])=>a+v,0):null;
  const tr=(typeof TRANSIT!=='undefined')?TRANSIT.filter(t=>t.areas.some(a=>k.startsWith(a)||a.startsWith(k))):[];
  const jr=s.jr!=null?s.jr*100:null;
  const cntL=regL.map(x=>x.c.cnt); const pCnt=pctRank(cntL,c.cnt);
  // ── 점수 (100점)
  const F=[];
  F.push({k:'입지 가치',v:pSido,why:`${c.sido} 단지 ${sidoL.length.toLocaleString()}곳 중 평당가 상위 ${Math.max(1,Math.round(100-pSido))}%`});
  F.push({k:'동네 안 위상',v:regL.length?100-(regRank-1)/regL.length*100:50,why:`${k} ${regL.length}곳 중 평당가 ${regRank}위`});
  F.push({k:'상승력',v:out==null?50:Math.max(0,Math.min(100,50+out*2.5)),why:out==null?'비교할 3년 자료가 부족해요':`3년 ${pct(c36)} (동네 ${pct(r36)}) → 동네보다 ${out>=0?'+':''}${out.toFixed(1)}%p`});
  F.push({k:'하방 안정성',v:Math.max(0,Math.min(100,(s.drop!=null?100+s.drop*3:60)*0.6+(jr!=null?Math.min(100,jr*1.4):50)*0.4)),why:`고점 대비 ${s.drop!=null?pct(s.drop):'-'}${jr!=null?` · 전세가율 ${jr.toFixed(0)}%`:''}`});
  F.push({k:'거래 활발 (환금성)',v:pCnt==null?50:pCnt,why:`2015년 이후 거래 ${c.cnt.toLocaleString()}건 · 동네 상위 ${Math.max(1,Math.round(100-(pCnt||50)))}%`});
  F.push({k:'연식·미래가치',v:age<=5?95:age<=10?82:age<=15?66:age<=22?52:age<=29?45:62,why:age>=30?`준공 ${age}년 차 · 재건축 연한 도래`:age>=25?`준공 ${age}년 차 · 곧 재건축 연한`:`준공 ${age}년 차`});
  if(sig) F.push({k:'동네 흐름',v:Math.max(0,Math.min(100,50+sig.sc*12)),why:`집값 신호등 ${sig.lv.e} ${sig.lv.t}`});
  const score=Math.round(F.reduce((a,x)=>a+x.v,0)/F.length); const [gr,gc]=gradeOf(score);
  // ── 장점·주의점
  const good=[], warn=[];
  if(pSido>=80) good.push(`${c.sido}에서 평당가 상위 ${Math.round(100-pSido)}% 안에 드는 입지예요.`);
  if(regRank<=3&&regL.length>=10) good.push(`${k}에서 평당가 ${regRank}위, 동네 대장급이에요.`);
  if(out!=null&&out>=5) good.push(`최근 3년 동네 평균보다 ${out.toFixed(1)}%p 더 올랐어요.`);
  if(out!=null&&out<=-5) warn.push(`최근 3년 동네 평균보다 ${Math.abs(out).toFixed(1)}%p 덜 올랐어요.`);
  if(s.drop!=null&&s.drop>=-1) good.push('최근 거래가가 역대 최고 수준이에요 (신고가권).');
  if(s.drop!=null&&s.drop<=-15) warn.push(`아직 고점보다 ${Math.abs(s.drop).toFixed(0)}% 낮아요. 회복 여력일 수도, 약세일 수도 있어요.`);
  if(prem!=null&&prem<=-8) good.push(`비슷한 주변 단지보다 평당 ${Math.abs(prem).toFixed(0)}% 싸게 거래돼요.`);
  if(prem!=null&&prem>=8) warn.push(`비슷한 주변 단지보다 평당 ${prem.toFixed(0)}% 비싸게 거래돼요. 그만한 이유(브랜드·역세권·학군)가 있는지 확인하세요.`);
  if(jr!=null&&jr>=70) warn.push(`전세가율 ${jr.toFixed(0)}%로 높아요. 갭은 작지만 전세 하락기에 위험할 수 있어요.`);
  if(jr!=null&&jr<45) warn.push(`전세가율 ${jr.toFixed(0)}%로 낮아 실거주 수요보다 기대감이 큰 편이에요.`);
  if(c.cnt<30) warn.push('거래가 적은 단지라 팔 때 시간이 걸릴 수 있어요.');
  if(age>=30) good.push('준공 30년이 넘어 재건축 진단을 받을 수 있는 나이예요.');
  if(tr.length) good.push(`교통 호재: ${tr.map(t=>t.n).join(', ')}`);
  if(sig&&sig.sc>=3) good.push(`동네 집값 신호등이 ${sig.lv.t}이에요.`); if(sig&&sig.sc<=-2) warn.push('동네 집값 신호등이 약세 신호예요.');
  if(fut!=null&&sup){ const past=Object.entries(sup.mv||{}).filter(([m])=>m<ym(0)&&m>=ym(-36)).reduce((a,[,v])=>a+v,0)/1.5; if(past>0&&fut>past*1.3) warn.push(`앞으로 2년 입주 물량 ${fut.toLocaleString()}세대로 평소보다 많아요.`); else if(past>0&&fut<past*0.7) good.push(`앞으로 2년 입주 물량이 평소보다 적어요 (${fut.toLocaleString()}세대).`); }
  if(P&&P.avoid>0) warn.push(`같은 시·군·구에 화장·봉안시설 ${P.avoid}곳이 있어요 (거리는 따로 확인).`);
  // ── 그래프용: 단지 vs 동네 지수(100 기준)
  let chart='';
  if(ser.length>=12&&RJ.R[k]&&RJ.R[k].i){ const M=RJ.months.map(m=>m.slice(2)); const I=RJ.R[k].i; const start=ser[0][0];
    const i0=M.indexOf(start); const base=ser[0][1];
    const a=ser.map(([m,v])=>[m,v/base*100]); const b=i0>=0&&I[i0]?M.slice(i0).map((m,j)=>[m,I[i0+j]/I[i0]*100]).filter(x=>isFinite(x[1])):[];
    chart=lines([{name:c.name,pts:a},{name:`${k} 실거래 지수`,pts:b,color:'#9aa1ad'}],{xl:ymL,fmt:v=>v.toFixed(0),legend:true,h:240}); }
  const bar=(v,col)=>`<div style="height:9px;border-radius:9px;background:#f1f2f5;overflow:hidden"><div style="width:${Math.max(3,Math.min(100,v)).toFixed(0)}%;height:100%;background:${col}"></div></div>`;
  const kv=(a,b,sub)=>`<div class="lab-kpi"><small>${a}</small><b>${b}</b>${sub?`<small>${sub}</small>`:''}</div>`;
  box.innerHTML=card(inline?'🏷️ 이 단지 가치 리포트 <small style="color:var(--sub);font-weight:500">살 만한 가치가 있을까?</small>':'🏷️ 단지 가치 리포트',(inline?'':vxPicker(c))+`
    <div class="vx-head"><div class="vx-grade" style="border-color:${gc};color:${gc}"><b>${gr}</b><span>${score}점</span></div>
      <div><h3 style="margin:0;font-size:22px">${esc(c.name)}</h3><div style="color:var(--sub);margin-top:4px">${c.sido} ${esc(c.loc)} · ${c.built}년 준공(${age}년 차) · 대표 ${c.band}㎡ · 거래 ${c.cnt.toLocaleString()}건</div>
      <div style="margin-top:8px;display:flex;gap:6px;flex-wrap:wrap">${inline?'':`<button class="chip on" data-cx="${c.id}">실거래·영상 상세 ›</button>`}<button class="chip" data-golab="region" data-reg="${esc(k)}">${esc(k)} 지역분석 ›</button><button class="chip" data-golab="signal" data-reg="${esc(k)}">동네 신호등 ›</button></div></div></div>
    <div class="vx-share"><button class="td-share" id="vxShare">📢 손품협회 부동산 정보공유</button><button class="vx-link" id="vxLink">🔗 링크만 복사</button><small>휴대폰은 바로 카카오톡을 고르면 돼요. PC는 눌러서 복사한 뒤 단톡방에 붙여 넣으세요. 글 아래에 <b>링크 미리보기(제목+등급)</b>가 자동으로 붙어요.</small></div>
    <div class="lab-kpis mt">${kv(s.lite?'최근 1년 중위가':'최근 6개월 중위가',fmtS(s.last),`평당 ${py(s.ppa).toLocaleString()}만 원`)}${kv('역대 최고',s.peak?fmtS(s.peak):'-',s.peak?`${ymL(String(s.peakYm))} · 고점 대비 ${s.drop!=null?pct(s.drop):'-'}`:'2015년 시세 자료 준비 중')}${kv('추정 적정가',fair?fmtS(fair):'-',prem!=null?`비슷한 단지보다 ${prem>=0?'+':''}${prem.toFixed(1)}% ${prem>3?'(비싼 편)':prem<-3?'(싼 편)':'(비슷)'}`:'비교 단지 부족')}${kv('전세가율·갭',jr!=null?jr.toFixed(0)+'%':'-',jr!=null?'갭 약 '+fmtS(s.last*(1-s.jr)):'')}</div>
    <div class="lab-2 mt"><div><span class="label">가치 점수 7가지</span>${F.map(x=>`<div style="margin:9px 0"><div style="display:flex;justify-content:space-between;font-size:14px"><b>${x.k}</b><span style="color:${gradeOf(x.v)[1]};font-weight:800">${Math.round(x.v)}점</span></div>${bar(x.v,gradeOf(x.v)[1])}<small style="color:var(--sub)">${x.why}</small></div>`).join('')}</div>
      <div><span class="label">👍 이 단지의 강점</span><ul class="vx-ul">${good.map(t=>`<li>${esc(t)}</li>`).join('')||'<li>눈에 띄는 강점 신호가 아직 없어요.</li>'}</ul>
        <span class="label" style="display:block;margin-top:12px">⚠️ 사기 전에 확인할 점</span><ul class="vx-ul warn">${warn.map(t=>`<li>${esc(t)}</li>`).join('')||'<li>큰 주의 신호는 없어요.</li>'}</ul></div></div>
    ${chart?`<span class="label mt" style="display:block;margin-top:16px">단지 vs 동네 가격 흐름 (처음 = 100)</span>${chart}`:''}
    <div class="lab-kpis mt">${kv('최근 1년',c12!=null?pct(c12):'-',r12!=null?`동네 ${pct(r12)}`:'')}${kv('최근 3년',c36!=null?pct(c36):'-',r36!=null?`동네 ${pct(r36)}`:'')}${kv('동네 대장',leader?esc(leader.c.name):'-',leader?`평당 ${py(leader.s.ppa).toLocaleString()}만`:'')}${kv('동네 순위',`${regRank}위`,`${regL.length}곳 중 (평당가)`)}</div>
    <span class="label" style="display:block;margin-top:16px">비슷한 주변 단지와 비교 <small style="color:var(--sub);font-weight:500">같은 시·군·구 · 연식 ±7년 · 면적 ±15㎡ · 가까운 순</small></span>
    <div class="lab-tbl"><table class="tr"><tr><th>단지</th><th>거리</th><th>최근 거래가</th><th>평당</th><th>고점 대비</th></tr>
      <tr style="background:#fff4f5"><td><b>${esc(c.name)}</b> <small>(이 단지)</small></td><td>-</td><td><b>${fmtS(s.last)}</b></td><td><b>${py(s.ppa).toLocaleString()}만</b></td><td>${s.drop!=null?pct(s.drop):'-'}</td></tr>
      ${comps.map(({c:x,s:t,km})=>cxRow(x,`<td>${km!=null&&km<99?km.toFixed(1)+'km':'-'}</td><td>${fmtS(t.last)}</td><td class="${t.ppa>s.ppa?'up':'down'}">${py(t.ppa).toLocaleString()}만</td><td>${t.drop!=null?pct(t.drop):'-'}</td>`)).join('')||'<tr><td colspan="5" class="empty">조건에 맞는 비교 단지가 없어요.</td></tr>'}</table></div>
    <div class="lab-2 mt">${inline?'':`<div>${mapBox(320)}</div>`}<div><span class="label">동네 환경 (${esc(k)})</span>
      ${P?`<div class="td-row"><span class="a">🏫 학교</span><span class="b">${P.school!=null?P.school+'곳':'-'}</span></div><div class="td-row"><span class="a">📚 학원</span><span class="b">${P.acad!=null?P.acad.toLocaleString()+'곳':'-'}</span></div><div class="td-row"><span class="a">🏥 병원·의원</span><span class="b">${P.clinic!=null?P.clinic.toLocaleString()+'곳':'-'}</span></div><div class="td-row"><span class="a">🏪 상가 업소</span><span class="b">${P.store!=null?P.store.toLocaleString()+'곳':'-'}</span></div><div class="td-row"><span class="a">⚱️ 화장·봉안시설</span><span class="b">${P.avoid!=null?P.avoid+'곳':'-'}</span></div>`:'<div class="empty">동네 시설 자료가 없어요.</div>'}
      <div class="td-row"><span class="a">🏗️ 앞으로 2년 입주</span><span class="b">${fut!=null?fut.toLocaleString()+'세대':'-'}</span></div>
      <div class="td-row"><span class="a">🚆 교통 호재</span><span class="b" style="white-space:normal;text-align:right">${tr.length?tr.map(t=>esc(t.n)).join(', '):'정리된 호재 없음'}</span></div>
      <div class="td-row"><span class="a">🚦 동네 신호등</span><span class="b" style="color:${sig?sig.lv.c:'inherit'}">${sig?sig.lv.e+' '+sig.lv.t:'-'}</span></div></div></div>`,
    '국토교통부 실거래가(2015년~)로 계산했어요. 가치 점수는 입지·동네 위상·상승력·하방 안정성·환금성·연식·동네 흐름을 0~100점으로 매겨 평균 낸 참고 지표이고, 추정 적정가는 비슷한 주변 단지의 평당 중위가로 환산한 값이에요. 층·향·동·리모델링 여부는 반영되지 않으니 현장 임장과 함께 보세요. 투자 권유가 아닙니다.');
  if(!inline) bindVxPicker();
  box.querySelectorAll('[data-golab]').forEach(b=>b.onclick=()=>{ if(b.dataset.reg){ LAB.reg=b.dataset.reg; LAB.sig=b.dataset.reg; LAB.sido=b.dataset.reg.split(' ')[0]; LAB.gu=''; } LAB.tab=b.dataset.golab; if(inline) go('lab'); else renderLab(); });
  { const link=`${location.origin}/vx?id=${c.id}`;
    const share=[`🏷️ ${c.name} 가치 리포트 — ${gr}등급 ${score}점`,link,'',
      `· ${s.lite?'최근 1년':'최근'} 중위가 ${fmtS(s.last)} (평당 ${py(s.ppa).toLocaleString()}만)`,
      fair?`· 추정 적정가 ${fmtS(fair)}${prem!=null?` (비슷한 단지보다 ${prem>=0?'+':''}${prem.toFixed(1)}%)`:''}`:'',
      `· ${k} ${regRank}위 / ${regL.length}곳`,'','👆 위 링크에서 리포트 전체 보기'].filter((x,i,arr)=>x!==''||(arr[i-1]!==''&&i>0)).join('\n');
    const cp=(t,msg)=>{ if(navigator.clipboard&&window.isSecureContext) navigator.clipboard.writeText(t).then(()=>toast(msg)).catch(()=>prompt('아래 내용을 복사하세요',t)); else prompt('아래 내용을 복사하세요',t); };
    const sh=box.querySelector('#vxShare'); if(sh) sh.onclick=()=>{ track('share','vx-kakao');
      if(navigator.share&&matchMedia('(pointer:coarse)').matches){ navigator.share({text:share}).catch(()=>{}); return; }
      cp(share,'복사했어요! 카톡 단톡방 입력창에 붙여 넣고(Ctrl+V) 보내면 아래에 링크 미리보기가 붙어요'); };
    const ln=box.querySelector('#vxLink'); if(ln) ln.onclick=()=>{ track('share','vx-link'); cp(`🏷️ ${c.name} 가치 리포트 — ${gr}등급 ${score}점\n${link}`,'링크를 복사했어요!'); }; }
  if(inline) return;
  const pts=[...comps.filter(x=>x.c.geo).map(({c:x,s:t})=>({lat:x.geo[0],lng:x.geo[1],color:'#9aa1ad',r:6,title:`${x.name} ${fmtS(t.last)}`,cx:x.id}))]; if(c.geo) pts.push({lat:c.geo[0],lng:c.geo[1],color:'#e8364a',r:10,title:`${c.name} ${fmtS(s.last)}`,cx:c.id});
  drawDots(pts,'<span><i style="background:#e8364a"></i>이 단지</span><span><i style="background:#9aa1ad"></i>비교 단지</span>');
}
Object.assign(VIEWS,{
async value(){
  if(window.__VXID!=null){ LAB.vx=window.__VXID; window.__VXID=null; }
  if(LAB.vx==null&&typeof curCx!=='undefined'&&CX[curCx]) LAB.vx=curCx;
  let c=LAB.vx!=null?(CX[LAB.vx]&&CX[LAB.vx].id===LAB.vx?CX[LAB.vx]:CX.find(x=>x.id===LAB.vx)):null;
  if(!c){ $('labBody').innerHTML=card('🏷️ 단지 가치 리포트',vxPicker(null)+`<div class="empty" style="padding:40px 10px">사고 싶은 아파트 이름을 넣으면 <b>입지·가격 위치·적정가·상승력·전세·동네 환경</b>을 한 페이지로 분석해 드려요.</div>
      <div class="hmore">${CX.filter(x=>x.cnt>=40).sort((a,b)=>b.cnt-a.cnt).slice(0,10).map(x=>`<span data-vx="${x.id}">${esc(x.name)}</span>`).join('')}</div>`,'');
    bindVxPicker(); document.querySelectorAll('[data-vx]').forEach(b=>b.onclick=()=>{ LAB.vx=+b.dataset.vx; renderLab(); }); return; }
  await vxReport(c,$('labBody'),false);

},
});


/* 지도용: 단지마다 가치 등급 (리포트와 같은 공식) */
const VXC={}, VXS={}, VXR={}, VXSIG={};
function vxCalc(c,d,X){
  if(VXC[c.id]) return VXC[c.id]; const s=sumV(c); if(!s||!s.last||!s.ppa) return null;
  const k=regOf(c), Y=new Date().getFullYear(), age=Y-c.built;
  if(!VXS[c.sido]) VXS[c.sido]=CX.filter(x=>x.sido===c.sido).map(x=>sumV(x)).filter(t=>t&&t.ppa).map(t=>t.ppa);
  if(!VXR[k]){ const L=cxOfReg(k).map(x=>({x,t:sumV(x)})).filter(o=>o.t&&o.t.ppa); VXR[k]={ppa:L.map(o=>o.t.ppa),cnt:L.map(o=>o.x.cnt)}; }
  const sp=VXS[c.sido], R=VXR[k];
  const pSido=pctRank(sp,s.ppa), regRank=R.ppa.filter(v=>v>s.ppa).length+1, pCnt=pctRank(R.cnt,c.cnt);
  const ser=d&&d.s||[]; const c36=ser.length>=37&&ser[ser.length-37][1]?(ser[ser.length-1][1]/ser[ser.length-37][1]-1)*100:null; const r36=idxChg(k,36);
  const out=c36!=null&&r36!=null?c36-r36:null; const jr=s.jr!=null?s.jr*100:null;
  if(!(k in VXSIG)) VXSIG[k]=(typeof signalOf==='function'&&X)?signalOf(k,X):null; const sig=VXSIG[k];
  const v=[pSido,R.ppa.length?100-(regRank-1)/R.ppa.length*100:50,out==null?50:Math.max(0,Math.min(100,50+out*2.5)),
    Math.max(0,Math.min(100,(s.drop!=null?100+s.drop*3:60)*0.6+(jr!=null?Math.min(100,jr*1.4):50)*0.4)),pCnt==null?50:pCnt,
    age<=5?95:age<=10?82:age<=15?66:age<=22?52:age<=29?45:62];
  if(sig) v.push(Math.max(0,Math.min(100,50+sig.sc*12)));
  const score=Math.round(v.reduce((a,b)=>a+b,0)/v.length); const [gr,gc]=gradeOf(score);
  return VXC[c.id]={score,gr,gc};
}
window.vxGrades=async function(list){
  try{ await loadBase(); }catch(e){ return {}; }
  const X=await loadExtra(); const by={}; list.forEach(c=>{ const k=regOf(c); (by[k]=by[k]||[]).push(c); });
  const out={};
  for(const [k,cs] of Object.entries(by)){ const D=(await loadCx(k))||{}; cs.forEach(c=>{ const r=vxCalc(c,D[c.id],X); if(r) out[c.id]=r; }); }
  return out;
};


/* ── 등급별 아파트: 전국·지역 단지를 가치 점수와 등급으로 한눈에 ── */
let GALL=null, GQ=undefined;
async function gradeFile(){ if(GQ!==undefined) return GQ;
  try{ const g=await getJSON('/hist/grades.json'); if(g&&Array.isArray(g.s)&&g.n<=CX.length){ const o={};
      g.s.forEach((v,i)=>{ if(v>0&&CX[i]){ const [gr,gc]=gradeOf(v); o[i]={score:v,gr,gc}; } }); return GQ=o; } }catch(e){}
  return GQ=null; }
window.vxQuick=gradeFile;
window.vxAll=async function(prog){ if(GALL) return GALL;
  const f=await gradeFile(); if(f&&Object.keys(f).length>CX.length*0.5) return GALL=f;
  await loadBase(); const X=await loadExtra(); const regs=[...new Set(CX.filter(Boolean).map(regOf))]; const o={}; let i=0;
  for(const k of regs){ const D=(await loadCx(k))||{}; cxOfReg(k).forEach(c=>{ const r=vxCalc(c,D[c.id],X); if(r) o[c.id]=r; });
    i++; if(prog) prog(i,regs.length); await new Promise(r=>setTimeout(r,0)); }
  return GALL=o; };
const GR_ORDER=['S','A','B','C','D'], GR_COL={S:'#b3243a',A:'#e8364a',B:'#ff8a65',C:'#9aa1ad',D:'#2f6fd6'};
const GR_RANGE={S:'85점 이상',A:'72~84점',B:'58~71점',C:'45~57점',D:'44점 이하'};
const GBANDS=[['','전체 점수'],['90','90점 이상'],['80','80점대'],['70','70점대'],['60','60점대'],['50','50점대'],['40','40점대'],['0','40점 미만']];
function gradeInit(){ if(LAB.gInit) return; LAB.gInit=1;
  try{ const P=new URLSearchParams(location.search);
    const g=(P.get('g')||'').toUpperCase().split('').filter(x=>GR_ORDER.includes(x)); if(g.length) LAB.gsel=g;
    const b=P.get('b'); if(b!=null&&GBANDS.some(x=>x[0]===b)) LAB.gband=b;
    const sd=P.get('s'); if(sd&&(SIDO_ORDER.includes(sd)||['전체','수도권','지방'].includes(sd))){ LAB.sido=sd; const gu=P.get('gu'); if(gu) LAB.gu=gu; } }catch(e){} }
function inBand(v){ const b=LAB.gband; if(b===''||b==null) return true; const n=+b; return n===0?v<40:n===90?v>=90:v>=n&&v<n+10; }
function gradeLink(){ const q=new URLSearchParams({v:'lab',t:'grade'}); if(LAB.gsel&&LAB.gsel.length&&LAB.gsel.length<5) q.set('g',LAB.gsel.join('')); if(LAB.gband) q.set('b',LAB.gband);
  if(LAB.sido&&LAB.sido!=='전체') q.set('s',LAB.sido); if(LAB.gu) q.set('gu',LAB.gu); return 'https://sonpum.pages.dev/?'+q.toString(); }
Object.assign(VIEWS,{
async grade(){
  gradeInit(); if(window.__GSEL!==undefined){ LAB.gsel=window.__GSEL?[window.__GSEL]:GR_ORDER.slice(); LAB.gband=''; LAB.gn=100; LAB.gq=''; window.__GSEL=undefined; } LAB.dong=''; LAB.gsel=LAB.gsel||['S','A']; if(LAB.gband==null) LAB.gband=''; LAB.gsort=LAB.gsort||'hi'; LAB.gn=LAB.gn||100;
  if(!GALL){ $('labBody').innerHTML=card('🅰️ 등급별 아파트',`<div class="empty" id="gProg">전국 단지 점수를 불러오는 중이에요…</div>`); }
  const G=await window.vxAll((i,n)=>{ const e=$('gProg'); if(e) e.innerHTML=`전국 단지 점수를 계산하는 중이에요… <b>${i}</b> / ${n} 지역<div style="height:6px;background:var(--panel2);border-radius:4px;margin-top:8px"><div style="height:6px;width:${Math.round(i/n*100)}%;background:var(--accent);border-radius:4px"></div></div>`; });
  const scope=CX.filter(c=>c&&inC(c)&&G[c.id]).map(c=>({c,g:G[c.id],s:sumV(c)}));
  const cnt={}; GR_ORDER.forEach(k=>cnt[k]=0); scope.forEach(x=>cnt[x.g.gr]++);
  const q=(LAB.gq||'').replace(/\s/g,'').toLowerCase();
  let list=scope.filter(x=>LAB.gsel.includes(x.g.gr)&&inBand(x.g.score)&&(!q||x.c.name.replace(/\s/g,'').toLowerCase().includes(q)));
  const Y=new Date().getFullYear();
  const srt={hi:(a,b)=>b.g.score-a.g.score||(b.s&&b.s.last||0)-(a.s&&a.s.last||0),lo:(a,b)=>a.g.score-b.g.score,price:(a,b)=>(b.s&&b.s.last||0)-(a.s&&a.s.last||0),cheap:(a,b)=>(a.s&&a.s.last||1e9)-(b.s&&b.s.last||1e9),cnt:(a,b)=>b.c.cnt-a.c.cnt||b.g.score-a.g.score,new:(a,b)=>b.c.built-a.c.built||b.g.score-a.g.score}[LAB.gsort]||((a,b)=>b.g.score-a.g.score);
  list.sort(srt);
  const tot=scope.length||1, area=LAB.gu?`${LAB.sido} ${LAB.gu}`:(LAB.sido==='전체'?'전국':LAB.sido);
  const hist=Array.from({length:10},(_,i)=>scope.filter(x=>Math.min(9,Math.floor(x.g.score/10))===i).length), hmax=Math.max(1,...hist);
  const gBtn=k=>{ const on=LAB.gsel.includes(k); return `<button class="gpick ${on?'on':''}" data-gpick="${k}" style="--gc:${GR_COL[k]}"><span class="gl">${k}</span><span><b>${cnt[k].toLocaleString()}곳</b><small>${GR_RANGE[k]} · ${(cnt[k]/tot*100).toFixed(1)}%</small></span></button>`; };
  const rows=list.slice(0,LAB.gn).map((x,i)=>cxRow(x.c,`<td style="text-align:center;color:var(--sub)">${i+1}</td><td><span class="gbdg" style="background:${x.g.gc}">${x.g.gr}</span> <b>${x.g.score}점</b></td><td>${x.s&&x.s.last?`<b>${fmtS(x.s.last)}</b>${x.s.lite?'<br><small style="color:var(--sub)">최근 1년</small>':''}`:'-'}</td><td>${x.s&&x.s.ppa?py(x.s.ppa).toLocaleString()+'만':'-'}</td><td>${x.c.built?(Y-x.c.built)+'년 차':'-'}</td><td>${x.c.cnt}건</td>`)).join('');
  $('labBody').innerHTML=card('🅰️ 등급별 아파트 한눈에 보기 <small style="color:var(--sub);font-weight:500">전국 아파트를 가치 점수·등급으로 찾기</small>',
    `<div class="lab-row">${sidoChips()}</div>
    <div class="gpicks">${GR_ORDER.map(gBtn).join('')}</div>
    <div class="lab-row" style="margin-top:6px"><span class="lab-subl">점수대</span>${stepBtns('gband',GBANDS)}</div>
    <div class="lab-row"><span class="lab-subl">정렬</span>${stepBtns('gsort',[['hi','점수 높은 순'],['lo','점수 낮은 순'],['price','비싼 순'],['cheap','싼 순'],['cnt','거래 많은 순'],['new','신축 순']])}</div>
    <div class="lab-2 mt"><div>
      <span class="label">${esc(area)} 점수 분포 <small style="color:var(--sub);font-weight:500">(단지 ${scope.length.toLocaleString()}곳)</small></span>
      <div class="ghist">${hist.map((n,i)=>{ const sc=i*10+5, col=gradeOf(i===9?90:sc)[1]; return `<div title="${i*10}~${i===9?100:i*10+9}점 ${n.toLocaleString()}곳"><i style="height:${Math.max(2,n/hmax*100)}%;background:${col}"></i><small>${i*10}</small></div>`; }).join('')}</div>
      <p class="lab-note" style="margin-top:6px">S 85점↑ · A 72~84 · B 58~71 · C 45~57 · D 44↓ — 입지(평당가 위치)·동네 안 위상·3년 상승력·고점 대비·전세가율·거래 활발도·연식·동네 시장 신호를 합친 점수예요.</p>
    </div><div>${mapBox(330)}</div></div>
    <div class="lab-row mt" style="gap:8px;align-items:center"><input id="gQ" class="gq" placeholder="단지 이름으로 거르기" value="${esc(LAB.gq||'')}">
      <b style="font-size:14px">${esc(area)} · ${LAB.gsel.length===5?'모든 등급':LAB.gsel.join('·')+'급'}${LAB.gband?' · '+GBANDS.find(b=>b[0]===LAB.gband)[1]:''} <span style="color:var(--accent)">${list.length.toLocaleString()}곳</span></b>
      <button class="chip" id="gShare" style="margin-left:auto">🔗 이 조건 링크 복사</button></div>
    <div class="lab-tbl mt" style="max-height:640px"><table class="tr"><tr><th>단지</th><th>순위</th><th>등급·점수</th><th>최근 중위가</th><th>평당</th><th>연식</th><th>1년 거래</th></tr>${rows||'<tr><td colspan="7" class="empty">이 조건에 맞는 단지가 없어요. 등급이나 점수대를 넓혀 보세요.</td></tr>'}</table></div>
    ${list.length>LAB.gn?`<div style="text-align:center;margin-top:10px"><button class="chip" id="gMore">${Math.min(100,list.length-LAB.gn)}곳 더 보기 (${LAB.gn.toLocaleString()} / ${list.length.toLocaleString()})</button></div>`:''}`,
    '점수는 국토교통부 실거래가로 계산해요. 2015년부터 시세가 쌓인 단지는 장기 흐름까지, 새로 추가된 단지는 최근 1년 거래로 계산해요. 단지를 누르면 상세 정보와 가치 리포트가 열려요.');
  bindSido(); document.querySelectorAll('[data-set]').forEach(b=>b.onclick=()=>{ LAB[b.dataset.set]=b.dataset.v; LAB.gn=100; renderLab(); });
  document.querySelectorAll('[data-sido],[data-gu]').forEach(b=>{ const f=b.onclick; b.onclick=()=>{ LAB.gn=100; f&&f(); }; });
  document.querySelectorAll('[data-gpick]').forEach(b=>b.onclick=()=>{ const k=b.dataset.gpick; const s=new Set(LAB.gsel); s.has(k)?s.delete(k):s.add(k); LAB.gsel=GR_ORDER.filter(x=>s.has(x)); if(!LAB.gsel.length) LAB.gsel=[k]; LAB.gn=100; renderLab(); });
  const gq=$('gQ'); if(gq){ let t; gq.oninput=()=>{ clearTimeout(t); t=setTimeout(()=>{ LAB.gq=gq.value; LAB.gn=100; const pos=gq.selectionStart; renderLab().then?.(()=>{ const e=$('gQ'); if(e){ e.focus(); try{ e.setSelectionRange(pos,pos); }catch(_){} } }); },350); }; }
  const mb=$('gMore'); if(mb) mb.onclick=()=>{ LAB.gn+=100; renderLab(); };
  const sh=$('gShare'); if(sh) sh.onclick=async()=>{ const u=gradeLink(); try{ if(navigator.share&&/Mobi|Android/i.test(navigator.userAgent)){ await navigator.share({title:'손품협회 등급별 아파트',text:`${area} ${LAB.gsel.join('·')}급 아파트 ${list.length}곳`,url:u}); return; } await navigator.clipboard.writeText(u); toast('링크를 복사했어요'); }catch(e){ prompt('이 링크를 복사하세요',u); } };
  drawDots(list.slice(0,1500).filter(x=>x.c.geo).map(x=>({lat:x.c.geo[0],lng:x.c.geo[1],color:x.g.gc,r:4,title:`${x.c.name} ${x.g.gr}급 ${x.g.score}점`,cx:x.c.id})),
    GR_ORDER.filter(k=>LAB.gsel.includes(k)).map(k=>`<span><i style="background:${GR_COL[k]}"></i>${k}급</span>`).join(''));
}
});


/* ── 분석실 화면마다 카톡·링크 공유 ── */
function labTabInfo(k){ let e='📊', n=k, d=''; try{ if(typeof FEATS!=='undefined') for(const [,l] of FEATS) for(const f of l) if(f[0]===k){ e=f[1]; n=f[2]; d=f[3]; } }catch(_){}
  if(n===k){ for(const [,ts] of BUNDLES) for(const [kk,t] of ts) if(kk===k) n=t.replace(/^\S+\s/,''); } return {e,n,d}; }
function labLink(){ const k=LAB.tab; if(k==='grade'&&typeof gradeLink==='function') return gradeLink().replace('/?v=lab&','/lab?');
  if(k==='value'&&LAB.vx!=null&&CX[LAB.vx]) return location.origin+'/vx?id='+LAB.vx; return location.origin+'/lab?t='+encodeURIComponent(k); }
function labShareBar(){ const el=$('labShare'); if(!el) return; const {e,n,d}=labTabInfo(LAB.tab);
  el.innerHTML=`<div class="lab-share"><div class="ls-t"><b>${e} ${esc(n)}</b>${d?`<small>${esc(d)}</small>`:''}</div><div class="ls-b"><button class="ls-kakao" id="lsKakao">📢 손품협회 부동산 정보공유</button><button class="ls-link" id="lsLink">🔗 링크 복사</button></div></div>`;
  const cp=(t,msg)=>{ if(navigator.clipboard&&window.isSecureContext) navigator.clipboard.writeText(t).then(()=>toast(msg)).catch(()=>prompt('아래 내용을 복사하세요',t)); else prompt('아래 내용을 복사하세요',t); };
  $('lsKakao').onclick=()=>{ const {e,n,d}=labTabInfo(LAB.tab); const link=labLink(); track('share','lab-'+LAB.tab);
    const txt=`${e} [손품협회] ${n}${d?' — '+d:''}\n${link}\n\n📊 국토교통부 실거래가·공공데이터로 만든 무료 분석\n👆 위 링크에서 바로 보기`;
    if(navigator.share&&matchMedia('(pointer:coarse)').matches){ navigator.share({text:txt}).catch(()=>{}); return; }
    cp(txt,'복사했어요! 카톡 단톡방 입력창에 붙여 넣고(Ctrl+V) 보내면 아래에 링크 미리보기가 붙어요'); };
  $('lsLink').onclick=()=>{ const {e,n}=labTabInfo(LAB.tab); track('share','lab-link-'+LAB.tab); cp(`${e} [손품협회] ${n}\n${labLink()}`,'링크를 복사했어요!'); }; }

// index.html 이 먼저 화면을 열었으면 여기서 이어 그립니다
if(typeof cur!=='undefined'){ if(cur==='lab') renderLab(); if(cur==='today') renderToday(); if(cur==='detail'&&typeof curCx!=='undefined'&&CX[curCx]) window.labDetail(CX[curCx]); }
})();
