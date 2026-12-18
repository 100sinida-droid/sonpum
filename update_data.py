"""손품협회 data.js 매일 갱신 스크립트 (전국)

국토교통부 실거래가 공개시스템(rt.molit.go.kr)에서 전국 16개 시·도 아파트 매매
최근 1년치 CSV를 받아
  1) data.js 에 이미 있는 단지의 거래건수·대표면적·월별 중위가·최근 거래·준공연도·도로명을 새로 계산하고
  2) 수도권 밖 거래 많은 단지를 TARGET_LOCAL 곳까지 새로 넣습니다.
     새 단지의 좌표는 OpenStreetMap Nominatim 으로 법정동 위치를 찾아 geo/dong.json 에 모아 둡니다.
     (1초에 1번만 묻고, 한 번 찾은 동은 다시 묻지 않습니다.)
기존 단지 번호(0~4999)는 바꾸지 않습니다. 새 단지는 항상 뒤에 붙습니다.

실행: pip install requests
      python update_data.py
"""
import datetime as dt
import hashlib
import json
import os
import re
import statistics
import sys
import time
from collections import Counter, defaultdict

import requests

from regions import CAPITAL, SIDO, SHORT2OSM, split_sgg

BASE = "https://rt.molit.go.kr"
DATA_JS = "data.js"
GEO_CACHE = "geo/dong.json"
EXACT_GEO = "geo/cx.json"
TARGET_LOCAL = 7000          # 수도권 밖 단지 목표 수
MIN_TRADES = 4               # 새로 넣을 지방 단지의 최근 1년 최소 거래 수
MIN_TRADES_CAP = 2           # 새로 넣을 수도권 단지의 최근 1년 최소 거래 수
LUXURY = 150000              # 이 값(만 원) 이상 거래가 있으면 1건만 있어도 넣습니다 (나인원한남·한남더힐 같은 고가 단지)
GEOCODE_BUDGET = 40 * 60     # 한 번 실행에서 좌표 찾기에 쓸 최대 시간(초)
UA = "sonpum.pages.dev data builder (github.com/100sinida-droid/sonpum)"


def fetch_csv(sess, code, name, frm, to):
    data = [
        ("srhThingNo", "A"), ("srhDelngSecd", "1"), ("srhAddrGbn", "1"), ("srhLfstsSecd", "1"),
        ("sidoNm", name), ("sggNm", "전체"), ("emdNm", "전체"), ("loadNm", ""), ("areaNm", "전체"),
        ("hsmpNm", ""), ("hsmpNm", ""), ("hsmpNm", ""), ("mobileAt", ""),
        ("srhFromDt", frm), ("srhToDt", to), ("srhNewRonSecd", ""), ("srhSidoCd", code),
        ("srhSggCd", ""), ("srhEmdCd", ""), ("srhRoadNm", ""), ("srhLoadCd", ""), ("srhHsmpCd", ""),
        ("srhArea", ""), ("srhFromAmount", ""), ("srhToAmount", ""),
    ]
    last = None
    for attempt in range(4):
        try:
            r = sess.post(f"{BASE}/pt/xls/ptXlsCSVDown.do", data=data, timeout=(20, 300))
            r.raise_for_status()
            for enc in ("euc-kr", "cp949", "utf-8"):
                try:
                    text = r.content.decode(enc)
                except UnicodeDecodeError:
                    continue
                if "시군구" in text:
                    if not text.rstrip().endswith('"'):
                        raise RuntimeError("응답이 중간에 끊김")
                    return text
            if "다운로드 횟수" in r.content.decode("utf-8", "replace"):
                raise RuntimeError("국토부 일일 다운로드 한도에 걸림")
            raise RuntimeError("CSV 형식을 읽지 못함")
        except Exception as e:  # noqa: BLE001
            last = e
            print(f"  {name} 재시도 {attempt + 1}/4: {e}", flush=True)
            time.sleep(15 * (attempt + 1))
    raise RuntimeError(f"{name} 자료를 받지 못했습니다: {last}")


def parse(text):
    rows = []
    for line in text.splitlines():
        line = line.strip()
        if re.match(r'^"\d+","', line):
            c = line[1:-1].split('","')
            if len(c) >= 18 and c[16] == "-" and c[11] != "-" and c[5]:
                rows.append(c)
    return rows


def won(c):
    return int(c[9].replace(",", ""))


def clean(s):
    return s.replace("|", " ").replace("`", "'")


def summarize(rows):
    bands = Counter(round(float(c[6])) for c in rows)
    band = bands.most_common(1)[0][0]
    months = defaultdict(list)
    for c in rows:
        if abs(float(c[6]) - band) <= 1.5:
            months[c[7]].append(won(c))
    series = ",".join(f"{m[2:]}:{round(statistics.median(v))}" for m, v in sorted(months.items()))
    recent = sorted(rows, key=lambda c: c[7] + c[8].zfill(2), reverse=True)[:6]
    recent_s = ",".join(f"{c[7][2:]}{c[8].zfill(2)}:{float(c[6]):.1f}:{c[11]}:{won(c)}" for c in recent)
    built = Counter(c[14] for c in rows).most_common(1)[0][0]
    roads = Counter(c[15] for c in rows if c[15] and c[15] != "-")
    road = roads.most_common(1)[0][0] if roads else ""
    return len(rows), band, series, recent_s, built, clean(road)


# ── 좌표 ───────────────────────────────────────────────
class Geo:
    def __init__(self):
        self.cache = json.load(open(GEO_CACHE, encoding="utf-8")) if os.path.exists(GEO_CACHE) else {}
        self.sess = requests.Session()
        self.sess.headers["User-Agent"] = UA
        self.sess.headers["Accept-Language"] = "ko"
        self.start = time.time()
        self.last = 0.0
        self.asked = 0

    def _ask(self, q):
        wait = 1.15 - (time.time() - self.last)
        if wait > 0:
            time.sleep(wait)
        self.last = time.time()
        self.asked += 1
        try:
            r = self.sess.get("https://nominatim.openstreetmap.org/search",
                              params={"q": q, "format": "json", "limit": 1, "countrycodes": "kr"}, timeout=30)
            if r.status_code == 429:
                time.sleep(30)
                return None
            js = r.json()
        except Exception as e:  # noqa: BLE001
            print(f"  좌표 오류 {q}: {e}", flush=True)
            return None
        if js:
            lat, lng = float(js[0]["lat"]), float(js[0]["lon"])
            if 33 < lat < 39 and 124 < lng < 132:
                return [round(lat, 5), round(lng, 5)]
        return None

    def budget_left(self):
        return time.time() - self.start < GEOCODE_BUDGET

    def dong(self, short, loc):
        """'부산', '해운대구 우동' → [위도, 경도] 또는 None(시간이 다 됐을 때)."""
        key = f"{short} {loc}"
        if key in self.cache:
            return self.cache[key]
        if not self.budget_left():
            return None
        sido = SHORT2OSM[short]
        words = loc.split()
        tries = [f"{sido} {loc}"]
        if len(words) >= 3:   # '○○군 ○○읍 ○○리' → 읍까지만
            tries.append(f"{sido} {' '.join(words[:-1])}")
        gu = " ".join(w for w in words if re.search(r"[시군구]$", w))
        if gu:
            tries.append(f"{sido} {gu}")
        got = None
        for q in tries:
            got = self._ask(q)
            if got:
                break
        self.cache[key] = got or [0, 0]
        return self.cache[key]

    def save(self):
        os.makedirs(os.path.dirname(GEO_CACHE), exist_ok=True)
        with open(GEO_CACHE, "w", encoding="utf-8") as f:
            json.dump(self.cache, f, ensure_ascii=False, separators=(",", ":"), sort_keys=True)


SNAP = "hist/snap.json"


def save_snapshot(groups, today):
    """신고가 다 들어오기 전인 최근 달의 거래 건수가 날마다 어떻게 늘어나는지 기록해 둡니다(거래량 예측에 씀)."""
    from regions import group_of
    months = sorted({c[7] for rows in groups.values() for c in rows})[-4:]
    cnt = defaultdict(lambda: defaultdict(int))
    for (s, loc, nm), rows in groups.items():
        gu = " ".join(w for w in loc.split() if re.search(r"[시군구]$", w) and not re.search(r"\d가$", w))
        for c in rows:
            m = c[7]
            if m not in months:
                continue
            for k in {s, f"{s} {gu}".strip(), group_of(s), "전국"}:
                cnt[k][m] += 1
    old = json.load(open(SNAP, encoding="utf-8")) if os.path.exists(SNAP) else {"snaps": {}}
    snaps = old.get("snaps", {})
    snaps[today.isoformat()] = {k: dict(v) for k, v in cnt.items()}
    keep = sorted(snaps)[-150:]  # 다섯 달 남짓만 보관
    os.makedirs("hist", exist_ok=True)
    with open(SNAP, "w", encoding="utf-8") as f:
        json.dump({"updated": today.isoformat(), "snaps": {d: snaps[d] for d in keep}}, f, ensure_ascii=False, separators=(",", ":"))
    print(f"  스냅숏 저장: 지역 {len(cnt)}곳, 달 {months}", flush=True)


def jitter(name, pos):
    """같은 동의 단지들이 한 점에 겹치지 않도록 이름으로 정해지는 작은 오프셋을 줍니다."""
    h = hashlib.md5(name.encode("utf-8")).digest()
    dy = (h[0] / 255 - 0.5) * 0.008
    dx = (h[1] / 255 - 0.5) * 0.010
    return round(pos[0] + dy, 5), round(pos[1] + dx, 5)


def main():
    src = open(DATA_JS, encoding="utf-8").read()
    m_cx = re.search(r"complexes: `(.*?)`", src, re.S)
    if not m_cx:
        sys.exit("data.js 에서 complexes 를 찾지 못했습니다")
    lines = m_cx.group(1).strip("\n").split("\n")

    today = dt.date.today()
    frm = (today - dt.timedelta(days=365)).isoformat()
    to = today.isoformat()
    sess = requests.Session()
    sess.headers["User-Agent"] = "Mozilla/5.0 (sonpum data updater)"
    for attempt in range(5):
        try:
            sess.get(f"{BASE}/pt/xls/xls.do?mobileAt=", timeout=(20, 60))
            break
        except Exception as e:  # noqa: BLE001
            print(f"  국토부 사이트 연결 재시도 {attempt + 1}/5: {e}", flush=True)
            time.sleep(30)

    groups = defaultdict(list)
    got = {}
    for code, name, short in SIDO:
        try:
            rows = parse(fetch_csv(sess, code, name, frm, to))
        except RuntimeError as e:
            print(f"{short}: 받지 못함 ({e})", flush=True)
            if short in CAPITAL:
                sys.exit("수도권 자료를 받지 못해 data.js 를 바꾸지 않았습니다")
            continue
        got[short] = len(rows)
        print(f"{short}: 유효 거래 {len(rows):,}건", flush=True)
        if short in CAPITAL and len(rows) < 1000:
            sys.exit(f"{short} 거래가 너무 적어 data.js 를 바꾸지 않았습니다")
        for c in rows:
            s, loc = split_sgg(c[1])
            if s:
                groups[(s, loc, clean(c[5]))].append(c)
        time.sleep(3)

    # 0) 거래량 예측용 스냅숏: 오늘까지 신고된 최근 4개월 계약 건수 (시·도, 시·군·구)
    try:
        save_snapshot(groups, today)
    except Exception as e:  # noqa: BLE001
        print("  스냅숏 실패:", e, flush=True)

    # 1) 있는 단지 갱신
    out, hit, have = [], 0, set()
    for line in lines:
        c = line.split("|")
        key = (c[1], c[2], c[0])
        have.add(key)
        rows = groups.get(key)
        if rows:
            cnt, band, series, recent, built, road = summarize(rows)
            c[3], c[4], c[5], c[6], c[7], c[8] = built, road, str(cnt), str(band), series, recent
            hit += 1
        out.append("|".join(c))
    print(f"단지 {len(lines):,}곳 중 {hit:,}곳 갱신", flush=True)
    if hit < len(lines) * 0.75:
        sys.exit("갱신된 단지가 너무 적어 data.js 를 바꾸지 않았습니다")

    # 2) 수도권 밖 단지 새로 넣기
    local_now = sum(1 for k in have if k[0] not in CAPITAL)
    cand = sorted(((len(v), k) for k, v in groups.items()
                   if k[0] not in CAPITAL and k not in have and len(v) >= MIN_TRADES), reverse=True)
    need = max(0, TARGET_LOCAL - local_now)
    print(f"수도권 밖 단지 {local_now:,}곳 → 후보 {len(cand):,}곳 중 {need:,}곳 더 넣기", flush=True)
    geo = Geo()
    added = 0
    for n, key in cand:
        if added >= need:
            break
        s, loc, nm = key
        pos = geo.dong(s, loc)
        if pos is None:
            print("  좌표 찾기 시간이 다 돼서 나머지는 다음 실행에서 넣어요.", flush=True)
            break
        if not pos or pos == [0, 0]:
            continue
        cnt, band, series, recent, built, road = summarize(groups[key])
        lat, lng = jitter(nm, pos)
        out.append("|".join([nm, s, loc, built, road, str(cnt), str(band), series, recent, str(lat), str(lng), "0"]))
        added += 1
    print(f"새 지방 단지 {added:,}곳 추가", flush=True)

    # 3) 수도권에서 아직 없는 단지 넣기 (거래가 적은 고가 단지 포함)
    have |= {tuple(l.split("|")[1:3]) + (l.split("|")[0],) for l in out[len(lines):]}
    cap = sorted(((len(v), max(won(c) for c in v), k) for k, v in groups.items()
                  if k[0] in CAPITAL and k not in have and (len(v) >= MIN_TRADES_CAP or max(won(c) for c in v) >= LUXURY)),
                 key=lambda x: (x[1] >= LUXURY, x[0]), reverse=True)
    print(f"수도권 새 단지 후보 {len(cap):,}곳 (고가 {sum(1 for x in cap if x[1] >= LUXURY):,}곳)", flush=True)
    added_cap = 0
    for n, mx, key in cap:
        s_, loc, nm = key
        pos = geo.dong(s_, loc)
        if pos is None:
            print("  좌표 찾기 시간이 다 돼서 나머지는 다음 실행에서 넣어요.", flush=True)
            break
        if not pos or pos == [0, 0]:
            continue
        cnt, band, series, recent, built, road = summarize(groups[key])
        lat, lng = jitter(nm, pos)
        out.append("|".join([nm, s_, loc, built, road, str(cnt), str(band), series, recent, str(lat), str(lng), "0"]))
        added_cap += 1
    print(f"수도권 새 단지 {added_cap:,}곳 추가", flush=True)
    geo.save()
    print(f"새 단지 {added + added_cap:,}곳 추가 (좌표 질의 {geo.asked:,}번)", flush=True)

    # 4) 카카오 주소 검색으로 찾아 둔 실제 단지 위치(geo/cx.json)로 좌표 바로잡기
    try:
        gx = json.load(open(EXACT_GEO, encoding="utf-8")) if os.path.exists(EXACT_GEO) else {}
    except Exception as e:  # noqa: BLE001
        print("  정확 좌표 파일을 못 읽었어요:", e, flush=True)
        gx = {}
    fixed = 0
    for i, line in enumerate(out):
        c = line.split("|")
        if len(c) < 12 or c[11] == "1":
            continue
        p = gx.get(f"{c[1]}|{c[2]}|{c[0]}")
        if p and len(p) == 2:
            c[9], c[10], c[11] = str(p[0]), str(p[1]), "1"
            out[i] = "|".join(c)
            fixed += 1
    print(f"정확한 위치로 옮긴 단지 {fixed:,}곳 (좌표 파일 {len(gx):,}곳)", flush=True)

    body = "\n".join(out)
    new = src[:m_cx.start(1)] + body + src[m_cx.end(1):]
    new = re.sub(r'updated: "[^"]*"', f'updated: "{to}"', new, count=1)
    new = re.sub(r"계약일 \d{4}-\d{2}-\d{2}~\d{4}-\d{2}-\d{2}", f"계약일 {frm}~{to}", new, count=1)
    new = new.replace("수도권 거래 많은 상위 5,000개 단지", "전국 거래 많은 단지(수도권 5,000곳 + 지방)", 1)
    with open(DATA_JS, "w", encoding="utf-8") as f:
        f.write(new)
    print(f"{DATA_JS} 저장 완료 ({to}) · 전체 {len(out):,}곳", flush=True)


if __name__ == "__main__":
    main()
