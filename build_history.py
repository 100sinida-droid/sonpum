"""손품협회 장기 분석 데이터(hist/) 만들기

국토교통부 실거래가 공개시스템에서 전국 16개 시·도 아파트
  - 매매: 2015년부터 지금까지
  - 전월세: 최근 3년 남짓
CSV를 해마다 나눠 받아 분석 화면용 파일을 만듭니다.

  hist/regions.json   시·군·구와 시·도별 월간 거래량, ㎡당 중위가, 가격지수,
                      년식·평형별 분기 흐름, 전세가율, 거래 성수기
  hist/cxsum.json     5,000개 단지 요약 (최고가, 최근가, 전세가율, ㎡당 가격)
  hist/cx/<지역>.json 단지별 대표면적 월별 매매·전세 중위가 (2015~)

실행: pip install requests
      python build_history.py            # 전체 다시 만들기
"""
import glob
import gzip
import datetime as dt
import json
import os
import re
import statistics
import sys
import time
from collections import defaultdict

from array import array

import requests

from regions import CAPITAL, ORDER, SIDO, group_of, region_of, split_sgg

BASE = "https://rt.molit.go.kr"
START_YEAR = 2015
RENT_YEARS = 3
OUT = "hist"


# ── 내려받기 ─────────────────────────────────────────────
CACHE = ".rawcache"
NEW_FILES = [0]


class LimitHit(Exception):
    pass


def refresh(sess):
    for attempt in range(5):
        try:
            sess.get(f"{BASE}/pt/xls/xls.do?mobileAt=", timeout=60)
            return
        except Exception as e:  # noqa: BLE001
            print(f"  국토부 사이트 연결 재시도 {attempt + 1}/5: {e}", flush=True)
            time.sleep(30)


def fetch_csv(sess, code, name, frm, to, kind):
    """국토부 CSV 한 덩어리. 서버가 가끔 자료를 덜 보내므로 두 번 받아 건수가 같을 때만 믿습니다.
    지난 달 자료는 .rawcache 에 저장해 두고 다시 받지 않습니다."""
    old = dt.date.fromisoformat(to) < dt.date.today() - dt.timedelta(days=120)
    if old:
        cf = os.path.join(CACHE, f"v3_{kind}_{code}_{frm}_{to}.csv.gz")
    else:  # 최근 자료는 같은 날 다시 실행할 때만 재사용합니다
        cf = os.path.join(CACHE, f"v3d_{dt.date.today().isoformat()}_{kind}_{code}_{frm}_{to}.csv.gz")
    if os.path.exists(cf):
        with gzip.open(cf, "rt", encoding="utf-8") as f:
            return f.read()
    cnt = lambda t: t.count('\n"')
    texts = {}
    seen = []
    best = None
    for _ in range(5):
        t = _download(sess, code, name, frm, to, kind)
        c = cnt(t)
        seen.append(c)
        texts.setdefault(c, t)
        if seen.count(c) >= 2:  # 같은 건수가 두 번 나오면 그걸 믿습니다
            best = t
            break
    if best is None:
        best = texts[max(texts)]
        print(f"  {name} {frm}~{to} 건수가 매번 달라요 {seen} → 가장 많은 {cnt(best)}건 사용", flush=True)
    elif len(set(seen)) > 1:
        print(f"  {name} {frm}~{to} 건수 확인 {seen} → {cnt(best)}건 사용", flush=True)
    os.makedirs(CACHE, exist_ok=True)
    with gzip.open(cf, "wt", encoding="utf-8") as f:
        f.write(best)
    NEW_FILES[0] += 1
    return best


def _download(sess, code, name, frm, to, kind):
    data = [
        ("srhThingNo", "A"), ("srhDelngSecd", kind), ("srhAddrGbn", "1"), ("srhLfstsSecd", "1"),
        ("sidoNm", name), ("sggNm", "전체"), ("emdNm", "전체"), ("loadNm", ""), ("areaNm", "전체"),
        ("hsmpNm", ""), ("hsmpNm", ""), ("hsmpNm", ""), ("mobileAt", ""),
        ("srhFromDt", frm), ("srhToDt", to), ("srhNewRonSecd", ""), ("srhSidoCd", code),
        ("srhSggCd", ""), ("srhEmdCd", ""), ("srhRoadNm", ""), ("srhLoadCd", ""), ("srhHsmpCd", ""),
        ("srhArea", ""), ("srhFromAmount", ""), ("srhToAmount", ""),
    ]
    waits = [20, 40, 90, 180, 300, 300, 300, 300]
    for attempt, w in enumerate(waits):
        try:
            time.sleep(2)  # 국토부 서버에 부담을 덜 주도록 천천히
            r = sess.post(f"{BASE}/pt/xls/ptXlsCSVDown.do", data=data, timeout=600)
            r.raise_for_status()
            text = None
            for enc in ("euc-kr", "cp949", "utf-8"):
                try:
                    t = r.content.decode(enc)
                except UnicodeDecodeError:
                    continue
                if "시군구" in t:
                    text = t
                    break
            if text is None and "다운로드 횟수" in r.content.decode("utf-8", "replace"):
                raise LimitHit("국토부 일일 다운로드 한도(100건)에 걸렸어요")
            if text is None:
                snip = r.content[:200].decode("utf-8", "replace").replace("\n", " ")
                raise RuntimeError(f"CSV 형식을 읽지 못함 ({len(r.content)}바이트: {snip[:120]})")
            if not text.rstrip().endswith('"'):
                raise RuntimeError("응답이 중간에 끊김")
            return text
        except LimitHit:
            raise
        except Exception as e:  # noqa: BLE001
            print(f"  {name} {frm}~{to} 재시도 {attempt + 1}/{len(waits)}: {e}", flush=True)
            time.sleep(w)
            sess.cookies.clear()
            refresh(sess)
    raise RuntimeError(f"{name} {frm}~{to} 자료를 받지 못했습니다")


def rows_of(text, need):
    """머리글 이름으로 칸을 찾아 dict 목록으로 돌려줍니다."""
    head, out = None, []
    for line in text.splitlines():
        line = line.strip()
        if not line.startswith('"'):
            continue
        cells = line[1:-1].split('","')
        if head is None:
            if "시군구" in cells and "단지명" in cells:
                head = cells
                idx = {}
                for k in need:
                    for i, h in enumerate(head):
                        if h.replace(" ", "").startswith(k):
                            idx[k] = i
                            break
                missing = [k for k in need if k not in idx]
                if missing:
                    raise RuntimeError(f"머리글에 {missing} 없음: {head}")
            continue
        if len(cells) < len(head):
            continue
        out.append({k: cells[i] for k, i in idx.items()})
    if head is None:
        raise RuntimeError("머리글을 찾지 못함")
    return out


def get_rows(sess, code, name, frm, to, kind, need):
    """한 해치를 한 번에 받습니다(국토부 하루 다운로드 100건 제한 때문에 덩어리를 크게).
    끊긴 응답은 fetch_csv 가 두 번 받아 건수를 맞춰 걸러 냅니다."""
    return rows_of(fetch_csv(sess, code, name, frm, to, kind), need)


def num(s):
    try:
        return float(str(s).replace(",", ""))
    except ValueError:
        return None


def age_bucket(age):
    return 0 if age <= 5 else 1 if age <= 15 else 2 if age <= 25 else 3


def size_bucket(a):
    return 0 if a < 60 else 1 if a <= 85 else 2


def med(v):
    return statistics.median(v) if v else None


# ── 본 작업 ─────────────────────────────────────────────
def main():
    # 이번 주에 이미 다 만들었으면 건너뜁니다 (매일 예약 실행은 못 받은 자료를 이어 받는 용도)
    rj = f"{OUT}/regions.json"
    if not os.path.exists(f"{OUT}/pending.txt") and os.path.exists(rj) and "--force" not in sys.argv:
        try:
            meta = json.load(open(rj, encoding="utf-8"))
            fresh = (dt.date.today() - dt.date.fromisoformat(meta["updated"])).days < 6
            n_cx = len(re.search(r"complexes: `(.*?)`", open("data.js", encoding="utf-8").read(), re.S).group(1).strip().split("\n"))
            n_sum = len((json.load(open(f"{OUT}/cxsum.json", encoding="utf-8")).get("c") or {})) if os.path.exists(f"{OUT}/cxsum.json") else 0
            if n_cx > n_sum + 100:
                print(f"data.js 단지 {n_cx:,}곳 > 요약 {n_sum:,}곳 → 새 단지까지 다시 만듭니다", flush=True)
                fresh = False
            if fresh and "전국" in meta.get("R", {}):
                print("이번 주 자료가 이미 있어 건너뜁니다.", flush=True)
                open("skip.flag", "w").write("1")
                return
        except Exception:  # noqa: BLE001
            pass
    for f in glob.glob(os.path.join(CACHE, "v3d_*")):
        if dt.date.today().isoformat() not in f:
            os.remove(f)
    src = open("data.js", encoding="utf-8").read()
    m_cx = re.search(r"complexes: `(.*?)`", src, re.S)
    lines = m_cx.group(1).strip().split("\n")
    cx_key = {}
    cx_band = []
    cx_region = []
    for i, line in enumerate(lines):
        c = line.split("|")
        cx_key[(c[1], c[2], c[0])] = i
        cx_band.append(float(c[6]) if c[6] else 84)
        gu = [x for x in c[2].split() if re.search(r"[시군구]$", x) and not re.search(r"\d가$", x)]
        cx_region.append(c[1] + " " + " ".join(gu))

    today = dt.date.today()
    sess = requests.Session()
    sess.headers["User-Agent"] = "Mozilla/5.0 (sonpum history builder)"
    refresh(sess)

    # 모으는 곳
    reg_n = defaultdict(lambda: defaultdict(int))                     # region -> ym -> 건수
    fa = lambda: array("f")  # noqa: E731  메모리를 아끼려고 4바이트 실수 배열을 씁니다
    reg_p = defaultdict(lambda: defaultdict(fa))                      # region -> ym -> ㎡당 가격
    reg_cx = defaultdict(lambda: defaultdict(lambda: defaultdict(fa)))  # region -> 단지 -> ym -> ㎡당 가격
    reg_age = defaultdict(lambda: defaultdict(lambda: defaultdict(fa)))   # region -> b -> q -> ㎡당
    reg_size = defaultdict(lambda: defaultdict(lambda: defaultdict(fa)))
    reg_agen = defaultdict(lambda: defaultdict(lambda: defaultdict(int)))
    reg_sizen = defaultdict(lambda: defaultdict(lambda: defaultdict(int)))
    cx_sale = defaultdict(lambda: defaultdict(list))                  # id -> ym -> 대표면적 가격
    cx_ppa = defaultdict(list)                                        # id -> (ym, ㎡당) 최근
    cx_jeon = defaultdict(lambda: defaultdict(list))                  # id -> ym -> 대표면적 전세 보증금
    reg_jr = defaultdict(lambda: defaultdict(list))                   # region -> q -> 단지 전세가율
    reg_jcx = defaultdict(lambda: defaultdict(lambda: defaultdict(fa)))  # region -> 단지 -> ym -> ㎡당 전세
    cx_area = defaultdict(lambda: defaultdict(lambda: defaultdict(list)))  # id -> 면적 -> ym -> 가격

    def add_region(keys, fn):
        for k in keys:
            fn(k)

    SALE = ["시군구", "단지명", "전용면적", "계약년월", "계약일", "거래금액", "건축년도", "해제사유발생일"]
    for y in range(START_YEAR, today.year + 1):
        frm = f"{y}-01-01"
        to = min(dt.date(y, 12, 31), today).isoformat()
        for code, name, dl_name in SIDO:
            rows = get_rows(sess, code, name, frm, to, "1", SALE)
            ok = 0
            for r in rows:
                if r["해제사유발생일"] not in ("-", ""):
                    continue
                a, p = num(r["전용면적"]), num(r["거래금액"])
                ym = r["계약년월"]
                if not a or not p or len(ym) != 6:
                    continue
                reg = region_of(r["시군구"])
                if not reg:
                    continue
                short, loc = split_sgg(r["시군구"])
                levels = (reg, short, group_of(short), "전국")
                ok += 1
                ppa = p / a
                q = ym[:4] + "Q" + str((int(ym[4:]) - 1) // 3 + 1)
                built = num(r["건축년도"]) or int(ym[:4])
                ab, sb = age_bucket(int(ym[:4]) - built), size_bucket(a)
                for k in levels:
                    reg_n[k][ym] += 1
                    reg_p[k][ym].append(ppa)
                    reg_age[k][ab][q].append(ppa)
                    reg_agen[k][ab][q] += 1
                    reg_size[k][sb][q].append(ppa)
                    reg_sizen[k][sb][q] += 1
                nm = r["단지명"].replace("|", " ").replace("`", "'")
                ck = (r["시군구"], nm)
                for k in levels:
                    reg_cx[k][ck][ym].append(ppa)
                i = cx_key.get((short, loc, nm))
                if i is not None:
                    if abs(a - cx_band[i]) <= 1.5:
                        cx_sale[i][ym].append(p)
                    cx_area[i][int(round(a))][ym].append(p)
                    cx_ppa[i].append((ym, ppa))
            print(f"매매 {dl_name} {y}: {ok:,}건", flush=True)
            if y < today.year and ok < (1000 if dl_name in CAPITAL else 100):
                sys.exit(f"{dl_name} {y}년 거래가 너무 적어 멈춥니다")
            time.sleep(3)

    RENT = ["시군구", "단지명", "전월세구분", "전용면적", "계약년월", "보증금", "월세"]
    for y in range(today.year - RENT_YEARS, today.year + 1):
        frm = f"{y}-01-01"
        to = min(dt.date(y, 12, 31), today).isoformat()
        for code, name, dl_name in SIDO:
            try:
                rows = get_rows(sess, code, name, frm, to, "2", RENT)
            except RuntimeError as e:
                print(f"전월세 {dl_name} {y}: 건너뜀 ({e})", flush=True)
                continue
            ok = 0
            for r in rows:
                if r["전월세구분"] != "전세" and (num(r["월세"]) or 0) != 0:
                    continue
                a, d = num(r["전용면적"]), num(r["보증금"])
                ym = r["계약년월"]
                if not a or not d or len(ym) != 6:
                    continue
                nm = r["단지명"].replace("|", " ").replace("`", "'")
                ck = (r["시군구"], nm)
                reg = region_of(r["시군구"])
                if not reg:
                    continue
                short, loc = split_sgg(r["시군구"])
                for k in (reg, short, group_of(short), "전국"):
                    reg_jcx[k][ck][ym].append(d / a)
                i = cx_key.get((short, loc, nm))
                if i is not None and abs(a - cx_band[i]) <= 1.5:
                    cx_jeon[i][ym].append(d)
                    ok += 1
            print(f"전세 {dl_name} {y}: 사이트 단지 대표면적 {ok:,}건", flush=True)
            time.sleep(3)

    # ── 공통 월 목록 ──
    months = []
    yy, mm = START_YEAR, 1
    while (yy, mm) <= (today.year, today.month):
        months.append(f"{yy}{mm:02d}")
        mm += 1
        if mm == 13:
            yy, mm = yy + 1, 1
    quarters = sorted({m[:4] + "Q" + str((int(m[4:]) - 1) // 3 + 1) for m in months})

    # ── 단지별 시리즈·요약 ──
    def series(d):
        return [[m[2:], round(med(v))] for m, v in sorted(d.items()) if v]

    os.makedirs(f"{OUT}/cx", exist_ok=True)
    by_region = defaultdict(dict)
    summary = []
    for i in range(len(lines)):
        s = series(cx_sale.get(i, {}))
        j = series(cx_jeon.get(i, {}))
        if s or j:
            by_region[cx_region[i]][i] = {"s": s, "j": j}
            areas = {}
            for ar, dd in sorted(cx_area.get(i, {}).items(), key=lambda x: -sum(len(v) for v in x[1].values())):
                if sum(len(v) for v in dd.values()) >= 10 and len(areas) < 6:
                    areas[str(ar)] = series(dd)
            if len(areas) > 1:
                by_region[cx_region[i]][i]["a"] = areas
        peak = max(s, key=lambda x: x[1]) if s else None
        recent = [p for m, v in sorted(cx_sale.get(i, {}).items())[-6:] for p in v] if s else []
        last_m = s[-1][0] if s else ""
        last_p = round(med(recent)) if recent else 0
        jr = -1
        if j and s:
            js = [p for m, v in sorted(cx_jeon[i].items())[-6:] for p in v]
            if js and last_p:
                jr = round(med(js) / last_p * 1000)
        ppas = [v for m, v in cx_ppa.get(i, []) if m >= months[-12]]
        summary.append([
            peak[1] if peak else 0, peak[0] if peak else "", last_p, last_m, jr, round(med(ppas)) if ppas else 0,
        ])
        if jr > 0:
            for m, v in cx_jeon[i].items():
                q = m[:4] + "Q" + str((int(m[4:]) - 1) // 3 + 1)
                sq = [p for mm2, vv in cx_sale[i].items() if mm2[:4] + "Q" + str((int(mm2[4:]) - 1) // 3 + 1) == q for p in vv]
                if sq:
                    r_ = med(v) / med(sq)
                    if 0.2 < r_ < 1.2:
                        sh = cx_region[i].split()[0]
                        for k in (cx_region[i], sh, group_of(sh), "전국"):
                            reg_jr[k][q].append(r_)

    for reg, d in by_region.items():
        with open(f"{OUT}/cx/{reg.replace(' ', '-')}.json", "w", encoding="utf-8") as f:
            json.dump(d, f, ensure_ascii=False, separators=(",", ":"))

    # ── 지역 지수 (같은 단지끼리 전월 대비 비율의 중앙값을 이어 붙임) ──
    def chain_index(cxs):
        idx, cur = [], 100.0
        last = {}
        for m in months:
            ratios = []
            for ck, d in cxs.items():
                v = d.get(m)
                if not v:
                    continue
                now = med(v)
                if ck in last:
                    pm, pv = last[ck]
                    gap = months.index(m) - months.index(pm)
                    if gap <= 3:
                        ratios.append((now / pv) ** (1 / gap))
                last[ck] = (m, now)
            if len(ratios) >= 8:
                r = med(ratios)
                cur *= max(0.9, min(1.1, r))
            idx.append(cur)
        # 3개월 이동평균으로 다듬기
        sm = [round(sum(idx[max(0, k - 2):k + 1]) / len(idx[max(0, k - 2):k + 1]) * 10) for k in range(len(idx))]
        return sm

    R = {}
    for k in sorted(reg_n):
        n = [reg_n[k].get(m, 0) for m in months]
        p = [round(med(reg_p[k][m])) if reg_p[k].get(m) else 0 for m in months]
        full_years = [y for y in range(START_YEAR, today.year)]
        season = []
        for mo in range(1, 13):
            season.append(round(sum(reg_n[k].get(f"{y}{mo:02d}", 0) for y in full_years) / max(1, len(full_years))))
        R[k] = {
            "n": n, "p": p, "i": chain_index(reg_cx[k]) if k in reg_cx else [],
            "age": [[round(med(reg_age[k][b][q])) if reg_age[k][b].get(q) else 0 for q in quarters] for b in range(4)],
            "agen": [[reg_agen[k][b].get(q, 0) for q in quarters] for b in range(4)],
            "size": [[round(med(reg_size[k][b][q])) if reg_size[k][b].get(q) else 0 for q in quarters] for b in range(3)],
            "sizen": [[reg_sizen[k][b].get(q, 0) for q in quarters] for b in range(3)],
            "jr": {q: round(med(v) * 1000) for q, v in sorted(reg_jr.get(k, {}).items()) if len(v) >= 3},
            "season": season,
            "ji": chain_index(reg_jcx[k]) if k in reg_jcx else [],
        }
        print(f"지역 {k}: {sum(n):,}건", flush=True)

    # ── 선도지수: 지역마다 최근 1년 ㎡당 가격이 가장 높은 단지 50곳만으로 만든 지수 ──
    cut12 = months[-12]
    for k in ["전국", "수도권", "지방"] + ORDER:
        if k not in reg_cx or k not in R:
            continue
        cand = []
        for ck, d in reg_cx[k].items():
            rec = [v for m, vs in d.items() if m >= cut12 for v in vs]
            if len(rec) >= 5:
                cand.append((med(rec), ck))
        top = [ck for _, ck in sorted(cand, reverse=True)[:50]]
        R[k]["li"] = chain_index({ck: reg_cx[k][ck] for ck in top})
        R[k]["lead"] = [f"{ck[0].split()[-1]} {ck[1]}" for ck in top[:10]]

    meta = {"updated": today.isoformat(), "months": months, "quarters": quarters, "R": R}
    with open(f"{OUT}/regions.json", "w", encoding="utf-8") as f:
        json.dump(meta, f, ensure_ascii=False, separators=(",", ":"))
    with open(f"{OUT}/cxsum.json", "w", encoding="utf-8") as f:
        json.dump({"updated": today.isoformat(), "c": summary}, f, ensure_ascii=False, separators=(",", ":"))
    if os.path.exists(f"{OUT}/pending.txt"):
        os.remove(f"{OUT}/pending.txt")
    print("완료", flush=True)


if __name__ == "__main__":
    try:
        main()
    except LimitHit as e:
        print(f"{e} — 이번 실행에서 새로 받아 둔 해 {NEW_FILES[0]}개는 저장했고, 다음 실행에서 이어 받아요.", flush=True)
        with open("incomplete.flag", "w") as f:
            f.write(str(NEW_FILES[0]))
        os.makedirs(OUT, exist_ok=True)
        with open(f"{OUT}/pending.txt", "w", encoding="utf-8") as f:
            f.write(f"{dt.date.today().isoformat()} 전국 원자료를 나눠 받는 중\n")
        sys.exit(0)
