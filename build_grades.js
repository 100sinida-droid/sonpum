/* 손품협회 단지 가치 등급 미리 계산 → hist/grades.json
   사이트(lab.js)의 점수 계산을 그대로 돌려서, 전국 단지 점수를 한 파일에 모아 둡니다.
   그러면 '등급별 아파트' 화면과 임장 지도가 계산 없이 바로 등급을 보여 줄 수 있어요.
   실행: node build_grades.js            (저장소 맨 위 폴더에서) */
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const vm = require('vm');

const ROOT = process.cwd();

function readMaybe(rel) {
  const p = path.join(ROOT, rel);
  if (fs.existsSync(p)) return fs.readFileSync(p, 'utf8');
  if (fs.existsSync(p + '.gz')) return zlib.gunzipSync(fs.readFileSync(p + '.gz')).toString('utf8');
  return null;
}

// 1) data.js 읽어서 사이트와 같은 방식으로 단지 목록(CX) 만들기
const dataSrc = readMaybe('data.js');
if (!dataSrc) { console.error('data.js 가 없어요'); process.exit(1); }
const dctx = { window: {} };
vm.createContext(dctx);
vm.runInContext(dataSrc, dctx);
const D = dctx.window.IMJANG || dctx.IMJANG;
if (!D || !D.complexes) { console.error('data.js 에서 단지 목록을 못 찾았어요'); process.exit(1); }
const CX = D.complexes.trim().split('\n').map((l, i) => { const c = l.split('|');
  return { id: i, name: c[0], sido: c[1], loc: c[2], built: +c[3], road: c[4], cnt: +c[5], band: +c[6],
    series: c[7] ? c[7].split(',').map(x => { const [m, p] = x.split(':'); return { m, p: +p }; }) : [],
    recent: [], geo: c[9] ? [+c[9], +c[10]] : null, exact: c[11] === '1', videos: [] }; });
console.log(`단지 ${CX.length.toLocaleString()}곳`);

// 2) 브라우저 흉내: lab.js 가 쓰는 것만 최소로 채워 둡니다
const noop = () => {};
const fakeEl = new Proxy({}, { get: (t, k) => (k === 'style' || k === 'dataset' ? {} : k === 'querySelectorAll' ? () => [] : noop) });
const document = new Proxy({}, { get: (t, k) => {
  if (k === 'querySelectorAll') return () => [];
  if (k === 'querySelector' || k === 'getElementById') return () => null;
  if (k === 'createElement') return () => fakeEl;
  if (k === 'head' || k === 'body' || k === 'documentElement') return fakeEl;
  return noop; } });
let pending = 0;
function fakeFetch(u) {
  const rel = decodeURIComponent(String(u).split('?')[0]).replace(/^\//, '');
  const txt = rel.endsWith('.gz') ? null : readMaybe(rel);
  pending++;
  return Promise.resolve({
    ok: txt != null, status: txt != null ? 200 : 404,
    headers: { get: () => (txt != null ? 'application/json' : 'text/html') },
    json: async () => JSON.parse(txt), text: async () => txt,
    arrayBuffer: async () => new ArrayBuffer(0),
  }).finally(() => { pending--; });
}
const sandbox = {
  console, Math, Date, JSON, Promise, Object, Array, Set, Map, Number, String, RegExp, Error, isNaN, parseFloat, parseInt,
  encodeURIComponent, decodeURIComponent, URLSearchParams, Intl,
  setTimeout: (f, t) => setTimeout(f, Math.min(t || 0, 10)), clearTimeout, requestIdleCallback: undefined,
  document, location: { search: '', protocol: 'https:', href: 'https://sonpum.pages.dev/', hash: '' },
  navigator: { userAgent: 'node' }, localStorage: { getItem: () => null, setItem: noop, removeItem: noop },
  fetch: fakeFetch, CX, S: {}, save: noop, esc: x => String(x == null ? '' : x), fmt: x => String(x), fmtS: x => String(x),
  $: () => null, openCx: noop, track: noop, toast: noop, go: noop, KAKAO_KEY: '',
};
sandbox.window = sandbox; sandbox.globalThis = sandbox; sandbox.self = sandbox;
vm.createContext(sandbox);
const labSrc = readMaybe('lab.js');
vm.runInContext(labSrc, sandbox, { filename: 'lab.js' });

(async () => {
  const t0 = Date.now();
  if (typeof sandbox.vxGrades !== 'function') { console.error('lab.js 에서 vxGrades 를 못 찾았어요'); process.exit(1); }
  const res = await sandbox.vxGrades(CX);
  const s = CX.map(c => (res[c.id] ? res[c.id].score : 0));
  const done = s.filter(v => v > 0).length;
  const cnt = {}; Object.values(res).forEach(g => { cnt[g.gr] = (cnt[g.gr] || 0) + 1; });
  console.log(`점수 계산 ${done.toLocaleString()}곳 / ${CX.length.toLocaleString()}곳 · ${((Date.now() - t0) / 1000).toFixed(1)}초`, JSON.stringify(cnt));
  if (done < CX.length * 0.5) { console.error('점수가 계산된 단지가 너무 적어 파일을 바꾸지 않았어요'); process.exit(1); }
  const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
  fs.mkdirSync(path.join(ROOT, 'hist'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, 'hist/grades.json'), JSON.stringify({ updated: today, n: CX.length, s }));
  console.log('hist/grades.json 저장 완료');
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
