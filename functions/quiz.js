// /quiz — 오늘의 집값 퀴즈. 날짜마다 문제 5개가 바뀌고(누구에게나 같은 문제), 카톡에 공유하면 미리보기에 그날 퀴즈가 뜹니다.
// 정답은 실거래 최근 월 중위가. 서버에서 문제를 그리고, 고르는 동작만 작은 스크립트로 처리합니다.
import { loadData, esc, won, lastP, gu, todayKST, md, page, crumbLd } from '../ssr/common.js';

// 날짜로 정해지는 난수 (그날은 누구에게나 같은 문제)
function rng(seed) { let x = seed >>> 0 || 1; return () => { x ^= x << 13; x >>>= 0; x ^= x >> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; }; }

export async function onRequest({ request, env }) {
  const url = new URL(request.url), origin = url.origin;
  const today = todayKST();
  const qd = url.searchParams.get('d') || '';
  const day = /^\d{4}-\d{2}-\d{2}$/.test(qd) && qd <= today ? qd : today;
  const { cx, up } = await loadData(env, request);
  const pool = cx.filter((c) => c.cnt >= 30 && lastP(c) > 0 && c.band >= 59 && c.band <= 85);
  const R = rng(+day.replace(/-/g, ''));
  const pick = () => pool[Math.floor(R() * pool.length)];
  const Qs = [];
  let guard = 0;
  while (Qs.length < 5 && guard++ < 500) {
    const a = pick(), b = pick();
    if (!a || !b || a.id === b.id) continue;
    const pa = lastP(a), pb = lastP(b), diff = Math.abs(pa - pb) / Math.max(pa, pb);
    if (diff < 0.08 || diff > 0.45) continue; // 너무 쉽거나 너무 비슷한 문제는 빼기
    if (Qs.some((q) => [q.a.id, q.b.id].includes(a.id) || [q.a.id, q.b.id].includes(b.id))) continue;
    Qs.push({ a, b });
  }
  const card = (c, qi, side) => `<button class="opt" data-q="${qi}" data-s="${side}" style="flex:1;min-width:220px;text-align:left;font:inherit;background:#fff;border:2px solid #e5e5ea;border-radius:14px;padding:14px;cursor:pointer">
<b style="font-size:17px">${esc(c.name)}</b><br><span class="sub">${esc(c.sido)} ${esc(gu(c))} · ${c.built}년 준공 · 전용 ${c.band}㎡ 안팎</span><br><span class="ans" style="display:none;font-weight:800;color:#e8364a">${won(lastP(c))}</span> <a class="ans" style="display:none" href="/apt/${c.id}">단지 보기 ›</a></button>`;
  const qs = Qs.map((q, i) => `<div class="box" data-qi="${i}" data-ans="${lastP(q.a) > lastP(q.b) ? 'a' : 'b'}"><b>Q${i + 1}. 어느 아파트가 더 비쌀까요?</b><div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:10px">${card(q.a, i, 'a')}${card(q.b, i, 'b')}</div><p class="res" style="margin:8px 0 0"></p></div>`).join('');
  const mdx = md(day);
  const body = `<h1>📝 ${mdx} 오늘의 집값 퀴즈</h1><p class="sub">두 아파트 중 최근 거래가(대표 면적 월 중위가)가 더 높은 쪽을 고르세요. 문제는 매일 바뀌고, 오늘은 누구에게나 같은 문제예요. 국토교통부 실거래가 ${esc(up)} 기준.</p>
${qs}
<div class="box" id="score" style="display:none;text-align:center"><b style="font-size:20px" id="scoreT"></b><p class="sub" id="scoreS"></p><button id="share" class="cta" style="border:0;cursor:pointer;font:inherit;font-weight:700">결과 복사해서 공유하기</button></div>
<p class="sub">더 많은 놀이는 <a href="/go?v=play">부동산 놀이터</a>(집값 맞히기·단지 월드컵·어디가 더 비쌀까)에서 할 수 있어요. 내일 새 문제가 올라와요.</p>`;
  const script = `<script>(function(){var n=${Qs.length},done=0,ok=0,marks=[];document.querySelectorAll('.opt').forEach(function(b){b.addEventListener('click',function(){var q=b.dataset.q,box=document.querySelector('[data-qi="'+q+'"]');if(box.dataset.done)return;box.dataset.done=1;var right=box.dataset.ans===b.dataset.s;done++;if(right)ok++;marks[+q]=right?'🟩':'🟥';
box.querySelectorAll('.ans').forEach(function(e){e.style.display='inline'});box.querySelectorAll('.opt').forEach(function(o){o.style.borderColor=o.dataset.s===box.dataset.ans?'#14a46c':'#e5e5ea'});box.querySelector('.res').textContent=right?'정답이에요!':'아쉬워요, 반대쪽이 더 비싸요.';
if(done===n){var s=document.getElementById('score');s.style.display='block';document.getElementById('scoreT').textContent=n+'문제 중 '+ok+'개 정답 '+marks.join('');document.getElementById('scoreS').textContent=ok===n?'집값 고수시네요!':ok>=n-1?'거의 다 맞혔어요.':'내일 다시 도전해 보세요.'}})});
document.getElementById('share').addEventListener('click',function(){var t='📝 ${mdx} 손품협회 집값 퀴즈 '+ok+'/'+n+' '+marks.join('')+'\\n'+location.origin+'/quiz?d=${day}';(navigator.clipboard?navigator.clipboard.writeText(t):Promise.reject()).then(function(){alert('복사했어요. 단톡방에 붙여 넣어 보세요!')}).catch(function(){prompt('아래 글을 복사하세요',t)})})})();</script>`;
  return new Response(page({ title: `📝 ${mdx} 오늘의 집값 퀴즈 — 5문제 다 맞힐 수 있을까? | 손품협회`, desc: `두 아파트 중 어디가 더 비쌀까? 실거래가로 만든 오늘의 퀴즈 ${Qs.length}문제. 매일 새 문제, 회원가입 없이 무료.`, canonical: origin + '/quiz', body, script,
    ld: crumbLd(origin, [['오늘의 집값 퀴즈', '/quiz']]) }), { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=600' } });
}
