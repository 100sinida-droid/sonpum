// 손품협회 서버 기능 (Cloudflare Pages Functions + D1)
// 필요 설정: Pages 프로젝트 → 설정 → 바인딩 → D1 데이터베이스, 변수 이름 DB
// 관리자 페이지: 환경 변수(Secret) ADMIN_PASSWORD 를 넣으면 /admin 에서 통계를 볼 수 있어요
// 1:1 문의 메일: 환경 변수(Secret) RESEND_API_KEY(resend.com 키)와 INQUIRY_TO(받을 이메일)를 넣으면
//   문의가 '(손품)문의메일' 제목으로 그 주소에 옵니다. 받는 주소는 사이트·저장소 어디에도 적지 않아요.
//   키가 없어도 문의는 D1에 저장돼 /admin 에서 볼 수 있어요.

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS members (vid TEXT PRIMARY KEY, nick TEXT, first_day TEXT, last_day TEXT)`,
  `CREATE TABLE IF NOT EXISTS visits (day TEXT, vid TEXT, PRIMARY KEY (day, vid))`,
  `CREATE TABLE IF NOT EXISTS posts (id INTEGER PRIMARY KEY AUTOINCREMENT, cat TEXT, nick TEXT, vid TEXT, title TEXT, body TEXT, ip TEXT, created INTEGER, comments INTEGER DEFAULT 0, likes INTEGER DEFAULT 0, views INTEGER DEFAULT 0, hidden INTEGER DEFAULT 0)`,
  `CREATE TABLE IF NOT EXISTS comments (id INTEGER PRIMARY KEY AUTOINCREMENT, post_id INTEGER, nick TEXT, vid TEXT, body TEXT, ip TEXT, created INTEGER, hidden INTEGER DEFAULT 0)`,
  `CREATE TABLE IF NOT EXISTS likes (post_id INTEGER, vid TEXT, PRIMARY KEY (post_id, vid))`,
  `CREATE TABLE IF NOT EXISTS chat (id INTEGER PRIMARY KEY AUTOINCREMENT, room TEXT, nick TEXT, vid TEXT, body TEXT, ip TEXT, created INTEGER, hidden INTEGER DEFAULT 0)`,
  `CREATE TABLE IF NOT EXISTS votes (day TEXT, vid TEXT, choice INTEGER, PRIMARY KEY (day, vid))`,
  `CREATE TABLE IF NOT EXISTS scores (vid TEXT PRIMARY KEY, nick TEXT, xp INTEGER, stamps INTEGER, minutes INTEGER, updated INTEGER)`,
  `CREATE TABLE IF NOT EXISTS events (id INTEGER PRIMARY KEY AUTOINCREMENT, day TEXT, ts INTEGER, vid TEXT, type TEXT, target TEXT, extra TEXT, ref TEXT, device TEXT)`,
  `CREATE TABLE IF NOT EXISTS excluded (k TEXT PRIMARY KEY, kind TEXT, added INTEGER)`,
  `CREATE TABLE IF NOT EXISTS inquiries (id INTEGER PRIMARY KEY AUTOINCREMENT, email TEXT, cat TEXT, body TEXT, page TEXT, ip TEXT, created INTEGER, mailed INTEGER DEFAULT 0, done INTEGER DEFAULT 0)`,
  `CREATE INDEX IF NOT EXISTS idx_events_day ON events (day, type)`,
  `CREATE INDEX IF NOT EXISTS idx_posts_cat ON posts (cat, id)`,
  `CREATE INDEX IF NOT EXISTS idx_chat_room ON chat (room, id)`,
  `CREATE INDEX IF NOT EXISTS idx_comments_post ON comments (post_id, id)`,
];

const CATS = ['공지', '자유', '임장후기', '질문', '시세토론', '청약·분양', '투자분석', '이용후기', '요청·제안'];
const ROOMS = ['전체', '서울', '경기', '인천', '부산·울산·경남', '대구·경북', '대전·세종·충청', '광주·전라', '강원·제주'];

// 오늘의 선택: 날짜마다 하나씩 돌아가며 나옵니다
const POLLS = [
  ['내 집 마련, 언제가 좋을까?', ['지금 당장', '1년 안에', '2~3년 뒤', '집은 안 산다']],
  ['신축 소형 vs 구축 대형, 같은 가격이면?', ['신축 소형', '구축 대형']],
  ['역세권 vs 학군지, 하나만 고른다면?', ['역세권', '학군지']],
  ['내년 우리 동네 아파트값은?', ['오른다', '보합', '내린다']],
  ['전세 vs 월세, 지금 고른다면?', ['전세', '월세', '반전세']],
  ['임장 갈 때 제일 먼저 보는 건?', ['단지 조경', '주변 상권', '역까지 거리', '학교']],
  ['대단지 vs 나홀로 아파트', ['무조건 대단지', '나홀로도 괜찮다']],
  ['고층 vs 저층, 당신의 선택은?', ['20층 이상 고층', '중간층', '1~3층 저층']],
  ['서울 외곽 신축 vs 경기 핵심지 신축', ['서울 외곽', '경기 핵심지']],
  ['청약 vs 매매, 내 집 마련 전략은?', ['청약 존버', '바로 매매', '경매·공매']],
  ['영끌, 어떻게 생각하세요?', ['기회다', '위험하다', '상황에 따라']],
  ['한강뷰에 웃돈 얼마까지?', ['1억 이하', '1~3억', '3억 이상', '굳이?']],
  ['재건축 단지 투자, 해볼 만할까?', ['해볼 만하다', '너무 오래 걸린다']],
  ['직주근접 vs 넓은 평수', ['직주근접', '넓은 평수']],
  ['랜선 임장 vs 발품 임장', ['랜선이 효율적', '무조건 발품', '둘 다']],
];

const BAD = ['시발', '씨발', 'ㅅㅂ', '병신', 'ㅂㅅ', '좆', '개새끼', '느금', '애미', '애비'];

const kstDay = (t = Date.now()) => new Date(t + 9 * 3600e3).toISOString().slice(0, 10);
const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
});
const err = (msg, status = 400) => json({ error: msg }, status);
const clean = (s, max) => String(s || '').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').trim().slice(0, max);
const filter = (s) => BAD.reduce((t, w) => t.split(w).join('♡'.repeat(w.length)), s);

async function ipHash(request) {
  const ip = request.headers.get('cf-connecting-ip') || 'local';
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(ip + 'sonpum'));
  return [...new Uint8Array(buf)].slice(0, 8).map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function sha(t) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

let ready = false;
async function init(db) {
  if (ready) return;
  await db.batch(SCHEMA.map((s) => db.prepare(s)));
  // 라운지 글에 단지 번호(cx) 칸 추가 — 이미 있으면 그냥 넘어갑니다
  try { await db.prepare('ALTER TABLE posts ADD COLUMN cx INTEGER').run(); } catch (e) {}
  try { await db.prepare('CREATE INDEX IF NOT EXISTS idx_posts_cx ON posts (cx, id)').run(); } catch (e) {}
  // 세부 통계용 칸 (세션·지역·브라우저·검색어·머문 시간)
  for (const col of ['ip TEXT', 'sid TEXT', 'region TEXT', 'city TEXT', 'os TEXT', 'browser TEXT', 'kw TEXT', 'dur INTEGER', 'ch TEXT']) {
    try { await db.prepare('ALTER TABLE events ADD COLUMN ' + col).run(); } catch (e) {}
  }
  try { await db.prepare('CREATE INDEX IF NOT EXISTS idx_events_sid ON events (sid)').run(); } catch (e) {}
  try { await db.prepare('CREATE INDEX IF NOT EXISTS idx_events_ts ON events (ts)').run(); } catch (e) {}
  ready = true;
}

// 관리자 본인 기기·인터넷 주소는 통계에서 뺍니다 (관리자 페이지에 들어올 때마다 자동 등록)
let EXCL = null, EXCL_AT = 0;
async function excludedSet(db) {
  if (EXCL && Date.now() - EXCL_AT < 60e3) return EXCL;
  EXCL = new Set((await db.prepare('SELECT k FROM excluded').all()).results.map((r) => r.k));
  EXCL_AT = Date.now();
  return EXCL;
}
async function isExcluded(db, ip, vid) {
  const set = await excludedSet(db);
  return set.has('ip:' + ip) || (!!vid && set.has('vid:' + vid));
}
async function excludeMe(db, ip, vid, now) {
  const st = [db.prepare('INSERT OR IGNORE INTO excluded (k, kind, added) VALUES (?, ?, ?)').bind('ip:' + ip, 'ip', now),
    db.prepare('DELETE FROM events WHERE ip = ?').bind(ip)];
  if (vid) {
    st.push(db.prepare('INSERT OR IGNORE INTO excluded (k, kind, added) VALUES (?, ?, ?)').bind('vid:' + vid, 'vid', now));
    st.push(db.prepare('DELETE FROM events WHERE vid = ?').bind(vid));
    st.push(db.prepare('DELETE FROM visits WHERE vid = ?').bind(vid));
  }
  await db.batch(st);
  EXCL = null;
}
const EXV = `(SELECT substr(k, 5) FROM excluded WHERE kind = 'vid')`;

const REGION_KO = { Seoul: '서울', 'Gyeonggi-do': '경기', Incheon: '인천', Busan: '부산', Daegu: '대구', Gwangju: '광주', Daejeon: '대전', Ulsan: '울산', Sejong: '세종',
  'Gangwon-do': '강원', 'Chungcheongbuk-do': '충북', 'Chungcheongnam-do': '충남', 'Jeollabuk-do': '전북', 'Jeollanam-do': '전남', 'Gyeongsangbuk-do': '경북', 'Gyeongsangnam-do': '경남', 'Jeju-do': '제주',
  'Gangwon State': '강원', 'Jeonbuk State': '전북', 'North Chungcheong': '충북', 'South Chungcheong': '충남', 'North Jeolla': '전북', 'South Jeolla': '전남', 'North Gyeongsang': '경북', 'South Gyeongsang': '경남', Jeju: '제주' };
function geo(request) {
  const cf = request.cf || {};
  if (!cf.country) return { region: '', city: '' };
  if (cf.country !== 'KR') return { region: '해외(' + cf.country + ')', city: '' };
  return { region: REGION_KO[cf.region] || cf.region || '국내', city: clean(cf.city, 30) };
}
function ua(request) {
  const u = request.headers.get('user-agent') || '';
  const os = /iPhone|iPad|iPod/.test(u) ? 'iOS' : /Android/.test(u) ? '안드로이드' : /Windows/.test(u) ? '윈도우' : /Mac OS X/.test(u) ? 'macOS' : /Linux/.test(u) ? '리눅스' : '기타';
  const browser = /NAVER\(|NAVER\//.test(u) ? '네이버앱' : /KAKAOTALK/i.test(u) ? '카카오톡' : /SamsungBrowser/.test(u) ? '삼성인터넷' : /Whale\//.test(u) ? '웨일' : /Edg\//.test(u) ? '엣지'
    : /DaumApps|DaumDevice/.test(u) ? '다음앱' : /CriOS|Chrome\//.test(u) ? '크롬' : /Safari\//.test(u) ? '사파리' : /Firefox\//.test(u) ? '파이어폭스' : '기타';
  const bot = /bot|crawl|spider|slurp|Yeti|Daumoa|preview|HeadlessChrome|Lighthouse/i.test(u);
  return { os, browser, bot };
}

// 유입 채널: '분류|이름' (예: '검색|네이버', 'SNS|인스타그램', '메신저|카카오톡')
const CH_HOST = [
  [/(^|\.)search\.naver\.com$/, '검색|네이버'], [/(^|\.)blog\.naver\.com$/, '블로그·카페|네이버 블로그'], [/(^|\.)cafe\.naver\.com$/, '블로그·카페|네이버 카페'],
  [/(^|\.)(kin|in)\.naver\.com$/, '블로그·카페|네이버 지식iN'], [/(^|\.)land\.naver\.com$/, '포털 기타|네이버 부동산'], [/(^|\.)naver\.(com|me)$/, '포털 기타|네이버'],
  [/(^|\.)search\.daum\.net$/, '검색|다음'], [/(^|\.)cafe\.daum\.net$/, '블로그·카페|다음 카페'], [/(^|\.)tistory\.com$/, '블로그·카페|티스토리'], [/(^|\.)daum\.net$/, '포털 기타|다음'],
  [/(^|\.)open\.kakao\.com$/, '메신저|카카오톡 오픈채팅'], [/(^|\.)story\.kakao\.com$/, 'SNS|카카오스토리'], [/(^|\.)(pf|ch)\.kakao\.com$/, '메신저|카카오 채널'], [/(^|\.)kakao\.com$/, '메신저|카카오'],
  [/(^|\.)gemini\.google\.com$/, 'AI|Gemini'], [/(^|\.)google\.[a-z.]+$|googlequicksearchbox/, '검색|구글'], [/(^|\.)bing\.com$/, '검색|빙'], [/(^|\.)zum\.com$/, '검색|줌'],
  [/(^|\.)yahoo\.[a-z.]+$/, '검색|야후'], [/(^|\.)duckduckgo\.com$/, '검색|덕덕고'], [/(^|\.)ecosia\.org$/, '검색|에코시아'],
  [/(^|\.)(chatgpt\.com|openai\.com)$/, 'AI|ChatGPT'], [/(^|\.)perplexity\.ai$/, 'AI|Perplexity'], [/(^|\.)claude\.ai$/, 'AI|Claude'], [/(^|\.)copilot\.microsoft\.com$/, 'AI|Copilot'],
  [/(^|\.)(youtube\.com|youtu\.be)$/, 'SNS|유튜브'], [/(^|\.)instagram\.com$/, 'SNS|인스타그램'], [/(^|\.)(facebook\.com|fb\.com|fb\.me)$/, 'SNS|페이스북'],
  [/(^|\.)(t\.co|x\.com|twitter\.com)$/, 'SNS|X(트위터)'], [/(^|\.)threads\.(net|com)$/, 'SNS|스레드'], [/(^|\.)band\.us$/, 'SNS|밴드'], [/(^|\.)tiktok\.com$/, 'SNS|틱톡'],
  [/(^|\.)(line\.me|naver\.jp)$/, '메신저|라인'], [/(^|\.)(telegram\.org|t\.me)$/, '메신저|텔레그램'], [/(^|\.)linkedin\.com$/, 'SNS|링크드인'], [/(^|\.)pinterest\.[a-z.]+$/, 'SNS|핀터레스트'],
  [/(^|\.)dcinside\.com$/, '커뮤니티|디시인사이드'], [/(^|\.)fmkorea\.com$/, '커뮤니티|에펨코리아'], [/(^|\.)clien\.net$/, '커뮤니티|클리앙'], [/(^|\.)theqoo\.net$/, '커뮤니티|더쿠'],
  [/(^|\.)ppomppu\.co\.kr$/, '커뮤니티|뽐뿌'], [/(^|\.)ruliweb\.com$/, '커뮤니티|루리웹'], [/(^|\.)82cook\.com$/, '커뮤니티|82쿡'], [/(^|\.)mlbpark\.donga\.com$/, '커뮤니티|엠팍'],
  [/(^|\.)arca\.live$/, '커뮤니티|아카라이브'], [/(^|\.)todayhumor\.co\.kr$/, '커뮤니티|오늘의유머'], [/(^|\.)inven\.co\.kr$/, '커뮤니티|인벤'], [/(^|\.)bobaedream\.co\.kr$/, '커뮤니티|보배드림'],
  [/(^|\.)instiz\.net$/, '커뮤니티|인스티즈'], [/(^|\.)blind\.com$|teamblind/, '커뮤니티|블라인드'], [/(^|\.)reddit\.com$/, '커뮤니티|레딧'], [/(^|\.)brunch\.co\.kr$/, '블로그·카페|브런치'],
  [/(^|\.)(velog\.io|medium\.com|wordpress\.com|blogspot\.com|egloos\.com)$/, '블로그·카페|블로그'], [/(^|\.)hogangnono\.com$/, '부동산 사이트|호갱노노'], [/(^|\.)asil\.kr$/, '부동산 사이트|아실'],
  [/(^|\.)(zigbang\.com|dabangapp\.com|r114\.com|kbland\.kr|realty\.daum\.net|budongsan|sonpum\.com)/, '부동산 사이트|부동산 사이트'],
];
const CH_SRC = { kakao: '메신저|카카오톡', kakaotalk: '메신저|카카오톡', kt: '메신저|카카오톡', naver: '검색|네이버', google: '검색|구글', daum: '검색|다음', instagram: 'SNS|인스타그램', ig: 'SNS|인스타그램',
  facebook: 'SNS|페이스북', fb: 'SNS|페이스북', youtube: 'SNS|유튜브', yt: 'SNS|유튜브', band: 'SNS|밴드', threads: 'SNS|스레드', twitter: 'SNS|X(트위터)', x: 'SNS|X(트위터)', blog: '블로그·카페|블로그', cafe: '블로그·카페|카페' };
function channelOf(ref, src, uaStr) {
  const s = String(src || '').toLowerCase().trim();
  if (s) {
    if (s.startsWith('share')) return '공유 링크|' + ({ share_today: '오늘의 생생정보 공유', share_apt: '단지 공유' }[s] || '손품 공유 링크');
    if (CH_SRC[s]) return CH_SRC[s];
    return '캠페인|' + s.slice(0, 30);
  }
  const h = String(ref || '').toLowerCase().replace(/^www\./, '');
  if (h && h !== '직접 방문') {
    for (const [re, ch] of CH_HOST) if (re.test(h)) return ch;
    return '다른 사이트|' + h.slice(0, 40);
  }
  const u = String(uaStr || '');
  if (/KAKAOTALK/i.test(u)) return '메신저|카카오톡';
  if (/Instagram/i.test(u)) return 'SNS|인스타그램';
  if (/FBAN|FBAV|FB_IAB/i.test(u)) return 'SNS|페이스북';
  if (/Barcelona|Threads/i.test(u)) return 'SNS|스레드';
  if (/NAVER\(inapp|NAVER\//.test(u)) return '포털 기타|네이버 앱';
  if (/DaumApps|DaumDevice/.test(u)) return '포털 기타|다음 앱';
  if (/BAND\//.test(u)) return 'SNS|밴드';
  if (/\bLine\//.test(u)) return '메신저|라인';
  if (/Telegram/i.test(u)) return '메신저|텔레그램';
  if (/musical_ly|TikTok/i.test(u)) return 'SNS|틱톡';
  if (h === '직접 방문' && /브라우저:카카오톡/.test(u)) return '메신저|카카오톡';
  return '직접|주소 입력·즐겨찾기';
}

async function tooFast(db, table, ip, ms) {
  const r = await db.prepare(`SELECT created FROM ${table} WHERE ip = ? ORDER BY id DESC LIMIT 1`).bind(ip).first();
  return r && Date.now() - r.created < ms;
}

export async function onRequest(ctx) {
  const { request, env, params } = ctx;
  const db = env.DB;
  if (!db) return err('D1 데이터베이스(DB)가 연결되지 않았어요', 503);
  await init(db);

  const url = new URL(request.url);
  const path = (params.path || []).join('/');
  const method = request.method;
  const body = method === 'POST' ? await request.json().catch(() => ({})) : {};
  const ip = await ipHash(request);
  const now = Date.now();
  const day = kstDay();
  const adminToken = env.ADMIN_PASSWORD ? await sha(env.ADMIN_PASSWORD + '|sonpum-admin') : null;
  let m0;
  const admin = !!adminToken && (request.headers.get('x-admin') === adminToken);

  // ── 방문·통계
  if (path === 'visit' && method === 'POST') {
    const vid = clean(body.vid, 40), nick = clean(body.nick, 12);
    if (!vid) return err('vid 없음');
    if (await isExcluded(db, ip, vid)) return json({ ok: true, skipped: true });
    await db.batch([
      db.prepare('INSERT OR IGNORE INTO visits (day, vid) VALUES (?, ?)').bind(day, vid),
      db.prepare('INSERT INTO members (vid, nick, first_day, last_day) VALUES (?, ?, ?, ?) ON CONFLICT(vid) DO UPDATE SET nick = excluded.nick, last_day = excluded.last_day').bind(vid, nick || '익명', day, day),
    ]);
    return json({ ok: true });
  }
  if (path === 'stats') {
    const since = now - 5 * 60e3;
    const [m, tm, tv, tp, tc, on] = await db.batch([
      db.prepare(`SELECT COUNT(*) n FROM members WHERE vid NOT IN ${EXV}`),
      db.prepare(`SELECT COUNT(*) n FROM members WHERE first_day = ? AND vid NOT IN ${EXV}`).bind(day),
      db.prepare('SELECT COUNT(*) n FROM visits WHERE day = ?').bind(day),
      db.prepare('SELECT COUNT(*) n FROM posts WHERE hidden = 0'),
      db.prepare('SELECT COUNT(*) n FROM chat WHERE created > ?').bind(now - 24 * 3600e3),
      db.prepare('SELECT COUNT(DISTINCT vid) n FROM chat WHERE created > ?').bind(since),
    ]);
    return json({ members: m.results[0].n, todayMembers: tm.results[0].n, todayVisitors: tv.results[0].n,
      posts: tp.results[0].n, chat24h: tc.results[0].n, chatting: on.results[0].n, day });
  }

  // ── 방문·행동 기록 (관리자 통계용)
  if (path === 'track' && method === 'POST') {
    const type = clean(body.type, 20);
    if (!/^[a-z_]+$/.test(type)) return err('type');
    const vid = clean(body.vid, 40);
    if (await isExcluded(db, ip, vid)) return json({ ok: true, skipped: true });
    const u = ua(request);
    if (u.bot) return json({ ok: true, skipped: true });
    const g = geo(request);
    const dur = Math.min(3 * 3600, Math.max(0, Math.round(Number(body.dur) || 0)));
    const ch = type === 'visit' ? channelOf(clean(body.ref, 80), clean(body.src, 40), request.headers.get('user-agent')) : null;
    await db.prepare('INSERT INTO events (day, ts, vid, type, target, extra, ref, device, ip, sid, region, city, os, browser, kw, dur, ch) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(day, now, vid, type, clean(body.target, 120), clean(body.extra, 80), clean(body.ref, 80), clean(body.device, 10),
        ip, clean(body.sid, 24), g.region, g.city, u.os, u.browser, clean(body.kw, 60), dur, ch).run();
    if (Math.random() < 0.01) await db.prepare('DELETE FROM events WHERE ts < ?').bind(now - 400 * 86400e3).run();
    return json({ ok: true });
  }

  // ── 1:1 문의
  if (path === 'inquiry' && method === 'POST') {
    if (clean(body.website, 50)) return json({ ok: true, mailed: false }); // 자동 등록 방지용 빈칸
    const email = clean(body.email, 120).toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return err('답변 받을 이메일 주소를 정확히 적어 주세요');
    const cat = ['이용 문의', '오류 신고', '기능 제안', '자료 요청', '제휴·광고', '기타'].includes(body.cat) ? body.cat : '기타';
    const text = clean(body.body, 3000);
    if (text.length < 5) return err('문의 내용을 5자 이상 적어 주세요');
    if (await tooFast(db, 'inquiries', ip, 60e3)) return err('잠시 후 다시 보내 주세요 (1분에 한 번)', 429);
    const page = clean(body.page, 200);
    const r = await db.prepare('INSERT INTO inquiries (email, cat, body, page, ip, created) VALUES (?, ?, ?, ?, ?, ?)').bind(email, cat, text, page, ip, now).run();
    let mailed = false;
    if (env.RESEND_API_KEY && env.INQUIRY_TO) {
      const when = new Date(now + 9 * 3600e3).toISOString().replace('T', ' ').slice(0, 16);
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          from: env.INQUIRY_FROM || '손품협회 <onboarding@resend.dev>',
          to: [env.INQUIRY_TO],
          reply_to: email,
          subject: `(손품)문의메일 · ${cat} · ${email}`,
          text: `손품협회 1:1 문의가 왔어요.\n\n유형: ${cat}\n답변 받을 이메일: ${email}\n받은 시각: ${when} (한국 시간)\n보낸 화면: ${page || '-'}\n\n── 문의 내용 ──\n${text}\n\n이 메일에 바로 '답장'하면 문의한 분(${email})에게 답변이 가요.`,
        }),
      }).catch(() => null);
      mailed = !!(res && res.ok);
      if (mailed) await db.prepare('UPDATE inquiries SET mailed = 1 WHERE id = ?').bind(r.meta.last_row_id).run();
    }
    return json({ ok: true, mailed });
  }

  // ── 관리자
  if (path === 'admin/inquiries') {
    if (!admin) return err('권한 없음', 403);
    if (method === 'POST' && body.id) { await db.prepare('UPDATE inquiries SET done = ? WHERE id = ?').bind(body.done ? 1 : 0, Number(body.id)).run(); return json({ ok: true }); }
    const rows = await db.prepare('SELECT id, email, cat, body, page, created, mailed, done FROM inquiries ORDER BY id DESC LIMIT 200').all();
    return json({ items: rows.results, mailOn: !!(env.RESEND_API_KEY && env.INQUIRY_TO) });
  }
  if (path === 'admin/login' && method === 'POST') {
    if (!adminToken) return err('ADMIN_PASSWORD 가 설정되지 않았어요', 503);
    if ((await sha(clean(body.password, 200) + '|sonpum-admin')) !== adminToken) return err('비밀번호가 달라요', 403);
    await excludeMe(db, ip, clean(body.vid, 40), now);
    return json({ token: adminToken });
  }
  if (path === 'admin/exclude' && method === 'POST') {
    if (!admin) return err('권한 없음', 403);
    await excludeMe(db, ip, clean(body.vid, 40), now);
    const n = await db.prepare('SELECT kind, COUNT(*) n FROM excluded GROUP BY kind').all();
    return json({ ok: true, excluded: Object.fromEntries(n.results.map((r) => [r.kind, r.n])) });
  }
  if (path === 'admin/exclude/reset' && method === 'POST') {
    if (!admin) return err('권한 없음', 403);
    await db.prepare('DELETE FROM excluded').run(); EXCL = null;
    return json({ ok: true });
  }
  if (path === 'admin/stats') {
    if (!admin) return err('권한 없음', 403);
    const days = Math.min(365, Math.max(1, Number(url.searchParams.get('days') || 7)));
    const from = kstDay(now - (days - 1) * 86400e3), yday = kstDay(now - 86400e3);
    const q = (sql, ...a) => db.prepare(sql).bind(...a);
    const top = (type, n = 15, col = 'target') => q(`SELECT ${col} k, COUNT(*) n FROM events WHERE day >= ? AND type = ? AND ${col} != '' GROUP BY ${col} ORDER BY n DESC LIMIT ${n}`, from, type);
    const r = await db.batch([
      q(`SELECT COUNT(DISTINCT vid) v, SUM(type IN ('view','page')) pv FROM events WHERE day = ?`, day),
      q(`SELECT COUNT(DISTINCT vid) v, SUM(type IN ('view','page')) pv FROM events WHERE day = ?`, yday),
      q(`SELECT day, COUNT(DISTINCT vid) v, SUM(type IN ('view','page')) pv, SUM(type='play') play, SUM(type='game') game, SUM(type='cx') cx FROM events WHERE day >= ? GROUP BY day ORDER BY day`, from),
      top('cx'), top('play'), top('view'), top('game'), top('search'),
      q(`SELECT ref k, COUNT(DISTINCT vid) n FROM events WHERE day >= ? AND type = 'visit' GROUP BY ref ORDER BY n DESC LIMIT 12`, from),
      q(`SELECT device k, COUNT(DISTINCT vid) n FROM events WHERE day >= ? AND type = 'visit' GROUP BY device ORDER BY n DESC`, from),
      q(`SELECT CAST(((ts / 3600000) + 9) % 24 AS INTEGER) h, COUNT(*) n FROM events WHERE day >= ? AND type IN ('view','page') GROUP BY h ORDER BY h`, from),
      q(`SELECT ts, type, target, extra FROM events ORDER BY id DESC LIMIT 40`),
      q(`SELECT COUNT(*) n FROM members WHERE vid NOT IN ${EXV}`),
      q(`SELECT COUNT(*) n FROM members WHERE first_day >= ? AND vid NOT IN ${EXV}`, from),
      q(`SELECT (SELECT COUNT(*) FROM posts WHERE created >= ? AND vid NOT IN ${EXV}) posts, (SELECT COUNT(*) FROM comments WHERE created >= ? AND vid NOT IN ${EXV}) comments, (SELECT COUNT(*) FROM chat WHERE created >= ? AND vid NOT IN ${EXV}) chat, (SELECT COUNT(*) FROM votes WHERE day >= ? AND vid NOT IN ${EXV}) votes`, Date.parse(from + 'T00:00:00+09:00'), Date.parse(from + 'T00:00:00+09:00'), Date.parse(from + 'T00:00:00+09:00'), from),
      q(`SELECT kind, COUNT(*) n FROM excluded GROUP BY kind`),
      q(`SELECT id, cat, nick, title, created, comments, hidden FROM posts ORDER BY id DESC LIMIT 15`),
      q(`SELECT id, room, nick, body, created, hidden FROM chat ORDER BY id DESC LIMIT 20`),
    ]);
    const t0 = Date.parse(from + 'T00:00:00+09:00');
    const S = `sid IS NOT NULL AND sid != ''`;
    // 예전 방문 기록에 유입 채널 채우기 (주소·브라우저로 다시 분류)
    try {
      const old = (await q(`SELECT DISTINCT ref, browser FROM events WHERE type = 'visit' AND ch IS NULL LIMIT 300`).all()).results;
      if (old.length) await db.batch(old.map((x) => q(`UPDATE events SET ch = ? WHERE type = 'visit' AND ch IS NULL AND ref IS ? AND browser IS ?`,
        channelOf(x.ref, '', x.browser === '카카오톡' ? 'KAKAOTALK' : x.browser === '네이버앱' ? 'NAVER(inapp' : x.browser === '다음앱' ? 'DaumApps' : ''), x.ref, x.browser)));
    } catch (e) {}
    const r3 = await db.batch([
      q(`SELECT ch k, COUNT(DISTINCT vid) n FROM events WHERE day >= ? AND type = 'visit' AND ch IS NOT NULL GROUP BY ch ORDER BY n DESC`, from),
      q(`SELECT ch, kw, COUNT(DISTINCT vid) n, MAX(ts) last FROM events WHERE day >= ? AND type = 'visit' AND kw IS NOT NULL AND kw != '' GROUP BY ch, kw ORDER BY n DESC, last DESC LIMIT 60`, from),
      q(`SELECT ch, ref || extra k, COUNT(DISTINCT vid) n FROM events WHERE day >= ? AND type = 'visit' AND extra IS NOT NULL AND extra != '' AND ch NOT LIKE '검색|%' AND ch NOT LIKE '직접|%' GROUP BY ch, k ORDER BY n DESC LIMIT 30`, from),
      q(`SELECT day, substr(ch, 1, instr(ch, '|') - 1) g, COUNT(DISTINCT vid) n FROM events WHERE day >= ? AND type = 'visit' AND ch IS NOT NULL GROUP BY day, g ORDER BY day`, from),
    ]);
    const r2 = await db.batch([
      // 18 지금 접속 중(5분)
      q(`SELECT COUNT(DISTINCT vid) n FROM events WHERE ts > ?`, now - 5 * 60e3),
      // 19 세션 요약
      q(`SELECT COUNT(*) sessions, SUM(v) views, SUM(CASE WHEN v <= 1 THEN 1 ELSE 0 END) bounce, SUM(d) dur FROM (SELECT sid, SUM(type IN ('view','page')) v, SUM(COALESCE(dur,0)) d FROM events WHERE day >= ? AND ${S} GROUP BY sid)`, from),
      // 20 신규·재방문 방문자
      q(`SELECT SUM(CASE WHEN f >= ? THEN 1 ELSE 0 END) fresh, COUNT(*) total FROM (SELECT vid, MIN(day) f FROM events WHERE vid IN (SELECT DISTINCT vid FROM events WHERE day >= ?) GROUP BY vid)`, from, from),
      // 21 지역(시도) 22 도시
      q(`SELECT region k, COUNT(DISTINCT vid) n FROM events WHERE day >= ? AND region != '' AND region IS NOT NULL GROUP BY region ORDER BY n DESC LIMIT 20`, from),
      q(`SELECT region || ' ' || city k, COUNT(DISTINCT vid) n FROM events WHERE day >= ? AND city != '' AND city IS NOT NULL GROUP BY k ORDER BY n DESC LIMIT 20`, from),
      // 23 운영체제 24 브라우저
      q(`SELECT os k, COUNT(DISTINCT vid) n FROM events WHERE day >= ? AND os IS NOT NULL AND os != '' GROUP BY os ORDER BY n DESC`, from),
      q(`SELECT browser k, COUNT(DISTINCT vid) n FROM events WHERE day >= ? AND browser IS NOT NULL AND browser != '' GROUP BY browser ORDER BY n DESC`, from),
      // 25 검색 유입 키워드
      q(`SELECT kw k, COUNT(*) n FROM events WHERE day >= ? AND type = 'visit' AND kw IS NOT NULL AND kw != '' GROUP BY kw ORDER BY n DESC LIMIT 30`, from),
      // 26 첫 방문 페이지(랜딩)
      q(`SELECT target k, COUNT(*) n FROM events WHERE day >= ? AND type = 'visit' AND target != '' GROUP BY target ORDER BY n DESC LIMIT 20`, from),
      // 27 검색용 페이지(단지·구별) 조회
      q(`SELECT target k, COUNT(*) n FROM events WHERE day >= ? AND type = 'page' GROUP BY target ORDER BY n DESC LIMIT 20`, from),
      // 28 마지막으로 본 화면(이탈)
      q(`SELECT e.target k, COUNT(*) n FROM events e JOIN (SELECT sid, MAX(id) mid FROM events WHERE day >= ? AND ${S} AND type IN ('view','page') GROUP BY sid) l ON e.id = l.mid GROUP BY e.target ORDER BY n DESC LIMIT 15`, from),
      // 29 머문 시간 많은 화면
      q(`SELECT target k, SUM(dur) n FROM events WHERE day >= ? AND type = 'leave' AND dur > 0 GROUP BY target ORDER BY n DESC LIMIT 15`, from),
      // 30 요일×시간
      q(`SELECT CAST(strftime('%w', (ts / 1000) + 9 * 3600, 'unixepoch') AS INTEGER) w, CAST(((ts / 3600000) + 9) % 24 AS INTEGER) h, COUNT(*) n FROM events WHERE day >= ? AND type IN ('view','page') GROUP BY w, h`, from),
      // 31 일별 세션·신규·머문 시간
      q(`SELECT day, COUNT(DISTINCT sid) s, SUM(COALESCE(dur,0)) d FROM events WHERE day >= ? AND ${S} GROUP BY day`, from),
      q(`SELECT f day, COUNT(*) n FROM (SELECT vid, MIN(day) f FROM events GROUP BY vid) WHERE f >= ? GROUP BY f`, from),
      // 33 최근 방문(세션) 40개
      q(`SELECT sid, MIN(ts) t0, MAX(ts) t1, MAX(region) region, MAX(city) city, MAX(device) device, MAX(os) os, MAX(browser) browser, MAX(ref) ref, MAX(kw) kw, MAX(ch) ch, SUM(type IN ('view','page')) v, SUM(COALESCE(dur,0)) d, MAX(nick) nick
         FROM (SELECT e.*, m.nick FROM events e LEFT JOIN members m ON m.vid = e.vid WHERE e.ts >= ? AND ${S.replace(/sid/g, 'e.sid')}) GROUP BY sid ORDER BY t1 DESC LIMIT 40`, t0),
      // 34 단지 페이지에서 쓴 글
      q(`SELECT cx k, COUNT(*) n FROM posts WHERE created >= ? AND cx IS NOT NULL AND hidden = 0 GROUP BY cx ORDER BY n DESC LIMIT 15`, t0),
      // 35 놀이별 시작 수(게임 결과 포함)
      q(`SELECT target || CASE WHEN extra != '' THEN ' · ' || extra ELSE '' END k, COUNT(*) n FROM events WHERE day >= ? AND type = 'out' GROUP BY k ORDER BY n DESC LIMIT 15`, from),
    ]);
    const rr = (i) => r2[i - 18].results;
    const sids = rr(33).map((x) => x.sid);
    let paths = {};
    if (sids.length) {
      const pr = (await db.prepare(`SELECT sid, type, target FROM events WHERE sid IN (${sids.map(() => '?').join(',')}) AND type IN ('visit','view','page','cx','play','game','search','out') ORDER BY id`).bind(...sids).all()).results;
      pr.forEach((x) => { (paths[x.sid] = paths[x.sid] || []).push([x.type, x.target]); });
    }
    const sess = rr(19)[0] || {};
    const dailyS = Object.fromEntries(rr(31).map((x) => [x.day, x])), dailyN = Object.fromEntries(rr(32).map((x) => [x.day, x.n]));
    const rows = (i) => r[i].results;
    return json({
      days, from, today: { ...rows(0)[0] }, yesterday: { ...rows(1)[0] }, daily: rows(2),
      topCx: rows(3), topVideos: rows(4), topViews: rows(5), games: rows(6), searches: rows(7),
      refs: rows(8), devices: rows(9), hours: rows(10), recent: rows(11),
      members: rows(12)[0].n, newMembers: rows(13)[0].n, community: rows(14)[0],
      posts: rows(16), chats: rows(17),
      excluded: Object.fromEntries(rows(15).map((x) => [x.kind, x.n])),
      live: rr(18)[0].n, sessions: { n: sess.sessions || 0, views: sess.views || 0, bounce: sess.bounce || 0, dur: sess.dur || 0 },
      visitors: rr(20)[0] || {}, regions: rr(21), cities: rr(22), oses: rr(23), browsers: rr(24), keywords: rr(25),
      landings: rr(26), pages: rr(27), exits: rr(28), dwell: rr(29), heat: rr(30),
      dailyX: rows(2).map((x) => ({ day: x.day, s: (dailyS[x.day] || {}).s || 0, dur: (dailyS[x.day] || {}).d || 0, fresh: dailyN[x.day] || 0 })),
      sessionsList: rr(33).map((x) => ({ ...x, path: (paths[x.sid] || []).slice(0, 40) })), cxPosts: rr(34), outs: rr(35),
      chans: r3[0].results, chKw: r3[1].results, chPages: r3[2].results, chDaily: r3[3].results,
    });
  }
  m0 = path.match(/^admin\/(posts|chat)\/(\d+)\/(hide|show)$/);
  if (m0 && method === 'POST') {
    if (!admin) return err('권한 없음', 403);
    await db.prepare(`UPDATE ${m0[1]} SET hidden = ? WHERE id = ?`).bind(m0[3] === 'hide' ? 1 : 0, Number(m0[2])).run();
    return json({ ok: true });
  }

  // ── 명예의 전당 (점수는 이용자 브라우저가 보내는 값이라 참고용)
  if (path === 'score' && method === 'POST') {
    const vid = clean(body.vid, 40); if (!vid) return err('vid 없음');
    const xp = Math.min(1e6, Math.max(0, Math.floor(Number(body.xp) || 0)));
    const st = Math.min(5000, Math.max(0, Math.floor(Number(body.stamps) || 0)));
    const mi = Math.min(1e5, Math.max(0, Math.floor(Number(body.minutes) || 0)));
    await db.prepare('INSERT INTO scores (vid, nick, xp, stamps, minutes, updated) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(vid) DO UPDATE SET nick = excluded.nick, xp = excluded.xp, stamps = excluded.stamps, minutes = excluded.minutes, updated = excluded.updated')
      .bind(vid, clean(body.nick, 12) || '익명', xp, st, mi, now).run();
    return json({ ok: true });
  }
  if (path === 'ranking') {
    const by = { xp: 'xp', stamps: 'stamps', minutes: 'minutes' }[url.searchParams.get('by')] || 'xp';
    const rows = (await db.prepare(`SELECT vid, nick, xp, stamps, minutes FROM scores ORDER BY ${by} DESC, updated ASC LIMIT 50`).all()).results;
    const vid = clean(url.searchParams.get('vid'), 40);
    let me = null;
    if (vid) { const mine = await db.prepare('SELECT xp, stamps, minutes FROM scores WHERE vid = ?').bind(vid).first();
      if (mine) { const r = await db.prepare(`SELECT COUNT(*) n FROM scores WHERE ${by} > ?`).bind(mine[by]).first(); me = { rank: r.n + 1, ...mine }; } }
    return json({ rows: rows.map((r) => ({ ...r, me: r.vid === vid, vid: undefined })), me });
  }

  // ── 오늘의 선택
  if (path === 'poll') {
    const idx = Math.floor(Date.parse(day) / 86400e3) % POLLS.length;
    const [q, opts] = POLLS[idx];
    if (method === 'POST') {
      const vid = clean(body.vid, 40), c = Number(body.choice);
      if (!vid || !(c >= 0 && c < opts.length)) return err('잘못된 선택');
      await db.prepare('INSERT OR IGNORE INTO votes (day, vid, choice) VALUES (?, ?, ?)').bind(day, vid, c).run();
    }
    const vid = clean(url.searchParams.get('vid') || body.vid, 40);
    const rows = (await db.prepare('SELECT choice, COUNT(*) n FROM votes WHERE day = ? GROUP BY choice').bind(day).all()).results;
    const mine = vid ? await db.prepare('SELECT choice FROM votes WHERE day = ? AND vid = ?').bind(day, vid).first() : null;
    const counts = opts.map((_, i) => (rows.find((r) => r.choice === i) || { n: 0 }).n);
    return json({ day, question: q, options: opts, counts, mine: mine ? mine.choice : null });
  }

  // ── 라운지 게시판
  if (path === 'posts' && method === 'GET') {
    const cat = url.searchParams.get('cat');
    const page = Math.max(0, Number(url.searchParams.get('page') || 0));
    const cxq = url.searchParams.get('cx');
    if (cxq !== null && /^\d+$/.test(cxq)) {
      const rows = (await db.prepare('SELECT id, cat, nick, title, body, created, comments, likes, views, cx FROM posts WHERE hidden = 0 AND cx = ? ORDER BY id DESC LIMIT 20').bind(Number(cxq)).all()).results;
      return json({ posts: rows.map((r) => ({ ...r, body: r.body.slice(0, 140) })), cats: CATS });
    }
    const q = cat && CATS.includes(cat)
      ? db.prepare('SELECT id, cat, nick, title, created, comments, likes, views, cx FROM posts WHERE hidden = 0 AND cat = ? ORDER BY id DESC LIMIT 20 OFFSET ?').bind(cat, page * 20)
      : db.prepare('SELECT id, cat, nick, title, created, comments, likes, views, cx FROM posts WHERE hidden = 0 ORDER BY id DESC LIMIT 20 OFFSET ?').bind(page * 20);
    return json({ posts: (await q.all()).results, cats: CATS });
  }
  if (path === 'posts' && method === 'POST') {
    const nick = clean(body.nick, 12) || '익명', cat = CATS.includes(body.cat) && (body.cat !== '공지' || admin) ? body.cat : '자유';
    const title = filter(clean(body.title, 60)), text = filter(clean(body.body, 3000));
    if (title.length < 2 || text.length < 2) return err('제목과 내용을 2자 이상 써 주세요');
    if (await tooFast(db, 'posts', ip, 60e3)) return err('글은 1분에 한 번만 쓸 수 있어요', 429);
    const cx = Number.isInteger(body.cx) && body.cx >= 0 && body.cx < 100000 ? body.cx : null;
    const r = await db.prepare('INSERT INTO posts (cat, nick, vid, title, body, ip, created, cx) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(cat, nick, clean(body.vid, 40), title, text, ip, now, cx).run();
    return json({ ok: true, id: r.meta.last_row_id });
  }
  let m = path.match(/^posts\/(\d+)$/);
  if (m && method === 'GET') {
    const id = Number(m[1]);
    await db.prepare('UPDATE posts SET views = views + 1 WHERE id = ?').bind(id).run();
    const post = await db.prepare('SELECT id, cat, nick, title, body, created, comments, likes, views, cx FROM posts WHERE id = ? AND hidden = 0').bind(id).first();
    if (!post) return err('없는 글이에요', 404);
    const comments = (await db.prepare('SELECT id, nick, body, created FROM comments WHERE post_id = ? AND hidden = 0 ORDER BY id').bind(id).all()).results;
    return json({ post, comments });
  }
  if (m && method === 'DELETE') {
    if (!admin) return err('권한 없음', 403);
    await db.prepare('UPDATE posts SET hidden = 1 WHERE id = ?').bind(Number(m[1])).run();
    return json({ ok: true });
  }
  m = path.match(/^posts\/(\d+)\/comments$/);
  if (m && method === 'POST') {
    const id = Number(m[1]), text = filter(clean(body.body, 500));
    if (text.length < 1) return err('댓글을 써 주세요');
    if (await tooFast(db, 'comments', ip, 10e3)) return err('댓글은 10초에 한 번만 쓸 수 있어요', 429);
    await db.batch([
      db.prepare('INSERT INTO comments (post_id, nick, vid, body, ip, created) VALUES (?, ?, ?, ?, ?, ?)').bind(id, clean(body.nick, 12) || '익명', clean(body.vid, 40), text, ip, now),
      db.prepare('UPDATE posts SET comments = comments + 1 WHERE id = ?').bind(id),
    ]);
    return json({ ok: true });
  }
  m = path.match(/^posts\/(\d+)\/like$/);
  if (m && method === 'POST') {
    const id = Number(m[1]), vid = clean(body.vid, 40);
    if (!vid) return err('vid 없음');
    const r = await db.prepare('INSERT OR IGNORE INTO likes (post_id, vid) VALUES (?, ?)').bind(id, vid).run();
    if (r.meta.changes) await db.prepare('UPDATE posts SET likes = likes + 1 WHERE id = ?').bind(id).run();
    return json({ ok: true });
  }

  // ── 실시간 채팅 (짧은 주기로 새 메시지를 가져가는 방식)
  if (path === 'chat' && method === 'GET') {
    const room = ROOMS.includes(url.searchParams.get('room')) ? url.searchParams.get('room') : '전체';
    const after = Number(url.searchParams.get('after') || 0);
    const rows = after
      ? (await db.prepare('SELECT id, nick, vid, body, created FROM chat WHERE room = ? AND hidden = 0 AND id > ? ORDER BY id LIMIT 100').bind(room, after).all()).results
      : (await db.prepare('SELECT * FROM (SELECT id, nick, vid, body, created FROM chat WHERE room = ? AND hidden = 0 ORDER BY id DESC LIMIT 50) ORDER BY id').bind(room).all()).results;
    const on = await db.prepare('SELECT COUNT(DISTINCT vid) n FROM chat WHERE room = ? AND created > ?').bind(room, now - 5 * 60e3).first();
    return json({ messages: rows.map((r) => ({ ...r, vid: (r.vid || '').slice(0, 6) })), rooms: ROOMS, chatting: on.n });
  }
  if (path === 'chat' && method === 'POST') {
    const room = ROOMS.includes(body.room) ? body.room : '전체';
    const text = filter(clean(body.body, 200));
    if (!text) return err('메시지를 써 주세요');
    if (await tooFast(db, 'chat', ip, 2000)) return err('조금 천천히 보내 주세요', 429);
    await db.prepare('INSERT INTO chat (room, nick, vid, body, ip, created) VALUES (?, ?, ?, ?, ?, ?)')
      .bind(room, clean(body.nick, 12) || '익명', clean(body.vid, 40), text, ip, now).run();
    return json({ ok: true });
  }
  m = path.match(/^chat\/(\d+)$/);
  if (m && method === 'DELETE') {
    if (!admin) return err('권한 없음', 403);
    await db.prepare('UPDATE chat SET hidden = 1 WHERE id = ?').bind(Number(m[1])).run();
    return json({ ok: true });
  }

  return err('없는 주소예요', 404);
}
