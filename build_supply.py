"""손품협회 입주·분양 데이터(hist/supply.json) 만들기

한국부동산원 청약홈 분양정보 조회 서비스(공공데이터포털)에서
전국 아파트 분양 공고를 모아
  - 월별 입주 예정 세대수 (시·도, 시·군·구)
  - 월별 분양 공고 세대수
  - 앞으로 입주할 단지 목록, 다가오는 청약 일정
을 만듭니다.

실행: DATA_GO_KR_KEY=인증키 python build_supply.py
"""
import datetime as dt
import json
import os
import re
import sys
import time
from collections import defaultdict

import requests

from regions import CAPITAL, FULL_ALIASES, GWANGJU_GU, group_of

KEY = os.environ.get("DATA_GO_KR_KEY", "").strip()
URL = "https://api.odcloud.kr/api/ApplyhomeInfoDetailSvc/v1/getAPTLttotPblancDetail"
# 청약홈 공급지역 이름 (광주·전남 통합 뒤 이름이 바뀌었을 수 있어 둘 다 물어봅니다)
AREAS = [("서울", "서울"), ("경기", "경기"), ("인천", "인천"), ("부산", "부산"), ("대구", "대구"), ("광주", "광주"),
         ("대전", "대전"), ("울산", "울산"), ("세종", "세종"), ("강원", "강원"), ("충북", "충북"), ("충남", "충남"),
         ("전북", "전북"), ("전남", "전남"), ("전남광주", "광주"), ("경북", "경북"), ("경남", "경남"), ("제주", "제주")]


def sido_of(addr, fallback):
    w = (addr or "").split()
    if not w:
        return fallback
    t = w[0]
    if t.startswith("전남광주") or t == "전남광주통합특별시":
        return "광주" if len(w) > 1 and w[1] in GWANGJU_GU else "전남"
    if t in FULL_ALIASES:
        return FULL_ALIASES[t]
    for full, sh in FULL_ALIASES.items():  # '서울시', '경기' 처럼 줄여 쓴 주소
        if t == sh or (len(t) >= 2 and full.startswith(t)):
            return sh
    return fallback
FROM = "2019-01-01"
OUT = "hist/supply.json"


def fetch(area):
    rows, page = [], 1
    while True:
        params = {
            "page": page, "perPage": 500, "serviceKey": KEY,
            "cond[SUBSCRPT_AREA_CODE_NM::EQ]": area,
            "cond[RCRIT_PBLANC_DE::GTE]": FROM,
        }
        for attempt in range(5):
            try:
                r = requests.get(URL, params=params, timeout=60)
                r.raise_for_status()
                j = r.json()
                break
            except Exception as e:  # noqa: BLE001
                print(f"  {area} {page}쪽 재시도 {attempt + 1}/5: {e}", flush=True)
                time.sleep(10)
        else:
            raise RuntimeError(f"{area} 분양정보를 받지 못했습니다")
        data = j.get("data") or []
        rows += data
        total = j.get("matchCount") or j.get("totalCount") or 0
        if not data or len(rows) >= total:
            break
        page += 1
    print(f"분양 공고 {area}: {len(rows)}건", flush=True)
    return rows


CURL = "https://api.odcloud.kr/api/ApplyhomeInfoCmpetRtSvc/v1/getAPTLttotPblancCmpet"


def competition(year0):
    """청약홈 APT 청약 경쟁률: 주택관리번호별로 1순위 접수 건수와 공급 세대를 모읍니다."""
    by = {}
    page = 1
    while page <= 400:
        params = {"page": page, "perPage": 1000, "serviceKey": KEY, "cond[HOUSE_MANAGE_NO::GTE]": f"{year0}000000"}
        j = None
        for attempt in range(4):
            try:
                r = requests.get(CURL, params=params, timeout=60)
                r.raise_for_status()
                j = r.json()
                break
            except Exception as e:  # noqa: BLE001
                print(f"  경쟁률 {page}쪽 재시도 {attempt + 1}/4: {str(e)[:120]}", flush=True)
                time.sleep(8)
        if j is None:
            break
        data = j.get("data") or []
        if page == 1:
            print(f"  경쟁률 전체 {j.get('matchCount')}행 · 예시 {data[:1]}", flush=True)
        for r in data:
            no = str(r.get("HOUSE_MANAGE_NO") or "")
            ty = str(r.get("HOUSE_TY") or "").strip()
            d = by.setdefault(no, {})
            t = d.setdefault(ty, {"s": 0, "q1": 0, "q": 0})
            def num(v):
                try:
                    return int(float(str(v).replace(",", "")))
                except ValueError:
                    return 0
            t["s"] = max(t["s"], num(r.get("SUPLY_HSHLDCO")))
            n = num(r.get("REQ_CNT"))
            t["q"] += n
            if str(r.get("SUBSCRPT_RANK_CODE") or "").strip() in ("1", "01"):
                t["q1"] += n
        if not data or page * 1000 >= (j.get("matchCount") or 0):
            break
        page += 1
    print(f"  경쟁률 단지 {len(by)}곳", flush=True)
    return by


def known_regions():
    """data.js 단지 목록에서 실제 시·군·구 이름을 모읍니다."""
    try:
        src = open("data.js", encoding="utf-8").read()
        lines = re.search(r"complexes: `(.*?)`", src, re.S).group(1).strip().split("\n")
    except Exception:  # noqa: BLE001
        return set()
    out = set()
    for line in lines:
        c = line.split("|")
        if len(c) < 3:
            continue
        gu = [x for x in c[2].split() if re.search(r"[시군구]$", x) and not re.search(r"\d가$", x)]
        if gu:
            out.add(c[1] + " " + " ".join(gu))
    return out


KNOWN = set()


def gu_of(addr, sido):
    toks = [re.sub(r"\(.*", "", t) for t in (addr or "").split()[1:6]]
    toks = [t for t in toks if t]
    admin = lambda t: re.search(r"[시군구]$", t) and not t.endswith("지구") and not re.search(r"\d", t)
    for k, t in enumerate(toks):
        if admin(t):
            c1 = f"{sido} {t}"
            if k + 1 < len(toks) and admin(toks[k + 1]) and toks[k + 1].endswith("구"):
                c2 = f"{c1} {toks[k + 1]}"
                if c2 in KNOWN or not KNOWN:
                    return c2
            if c1 in KNOWN:
                return c1
            subs = sorted(r for r in KNOWN if r.startswith(c1 + " "))
            if subs:
                return c1  # 구가 있는 시인데 구를 못 찾은 경우 시 단위로
            if not KNOWN:
                return c1
        if t.endswith("구") and not t.endswith("지구"):  # 고양덕양구 → 고양시 덕양구
            for cut in range(1, len(t) - 1):
                c = f"{sido} {t[:cut]}시 {t[cut:]}"
                if c in KNOWN:
                    return c
    return None


def ym_ok(s):
    s = re.sub(r"\D", "", str(s or ""))
    return s[:6] if len(s) >= 6 and s[:2] == "20" else None


RURL = "https://api.odcloud.kr/api/ApplyhomeInfoDetailSvc/v1/getRemndrLttotPblancDetail"


def remnants(today):
    """무순위·잔여세대(줍줍) 공고: 최근 120일 공고분."""
    since = (today - dt.timedelta(days=120)).isoformat()
    rows, page = [], 1
    while page <= 20:
        j = None
        for attempt in range(3):
            try:
                r = requests.get(RURL, params={"page": page, "perPage": 500, "serviceKey": KEY, "cond[RCRIT_PBLANC_DE::GTE]": since}, timeout=60)
                r.raise_for_status()
                j = r.json()
                break
            except Exception as e:  # noqa: BLE001
                print(f"  무순위 {page}쪽 재시도 {attempt + 1}/3: {e}", flush=True)
                time.sleep(8)
        if j is None:
            break
        data = j.get("data") or []
        if page == 1:
            print(f"  무순위 응답 예시: {data[:1]}", flush=True)
        rows += data
        if not data or len(rows) >= (j.get("matchCount") or j.get("totalCount") or 0):
            break
        page += 1
    out = []
    for r in rows:
        addr = (r.get("HSSPLY_ADRES") or "").strip()
        short = sido_of(addr, "")
        gu = ("세종 세종시" if short == "세종" else gu_of(addr, short)) if short else ""
        out.append({
            "n": (r.get("HOUSE_NM") or "").strip(), "a": addr, "r": gu or short, "h": int(r.get("TOT_SUPLY_HSHLDCO") or 0),
            "pb": (r.get("RCRIT_PBLANC_DE") or "")[:10],
            "rb": (r.get("SUBSCRPT_RCEPT_BGNDE") or r.get("RCEPT_BGNDE") or "")[:10],
            "re": (r.get("SUBSCRPT_RCEPT_ENDDE") or r.get("RCEPT_ENDDE") or "")[:10],
            "w": (r.get("PRZWNER_PRESNATN_DE") or "")[:10], "u": r.get("PBLANC_URL") or "",
            "t": (r.get("HOUSE_SECD_NM") or r.get("HOUSE_DTL_SECD_NM") or "").strip(),
        })
    out.sort(key=lambda x: x["rb"] or x["pb"], reverse=True)
    print(f"무순위·잔여세대 공고 {len(out)}건", flush=True)
    return out


def main():
    if not KEY:
        print("DATA_GO_KR_KEY 가 없어 입주·분양 데이터를 건너뜁니다.")
        return
    KNOWN.update(known_regions())
    today = dt.date.today()
    this_ym = today.strftime("%Y%m")
    mv = defaultdict(lambda: defaultdict(int))     # 지역 -> 입주예정월 -> 세대
    pb = defaultdict(lambda: defaultdict(int))     # 지역 -> 공고월 -> 세대
    upcoming, schedule, recent = [], [], {}
    seen = set()
    for area, area_short in AREAS:
        try:
            got = fetch(area)
        except RuntimeError as e:
            print(f"  {area}: {e}", flush=True)
            continue
        for r in got:
            key = r.get("HOUSE_MANAGE_NO"), r.get("PBLANC_NO")
            if key in seen:
                continue
            seen.add(key)
            n = int(r.get("TOT_SUPLY_HSHLDCO") or 0)
            if n <= 0:
                continue
            short = sido_of(r.get("HSSPLY_ADRES"), area_short)
            gu = "세종 세종시" if short == "세종" else gu_of(r.get("HSSPLY_ADRES"), short)
            regs = [short, group_of(short), "전국"] + ([gu] if gu else [])
            m = ym_ok(r.get("MVN_PREARNGE_YM"))
            p = ym_ok(r.get("RCRIT_PBLANC_DE"))
            for k in regs:
                if m:
                    mv[k][m] += n
                if p:
                    pb[k][p] += n
            item = {
                "n": r.get("HOUSE_NM", "").strip(), "a": (r.get("HSSPLY_ADRES") or "").strip(), "r": gu or short,
                "h": n, "mv": m, "pb": (r.get("RCRIT_PBLANC_DE") or "")[:10],
                "rb": (r.get("RCEPT_BGNDE") or "")[:10], "re": (r.get("RCEPT_ENDDE") or "")[:10],
                "w": (r.get("PRZWNER_PRESNATN_DE") or "")[:10], "c": (r.get("CNSTRCT_ENTRPS_NM") or "").strip(),
                "u": r.get("PBLANC_URL") or "", "t": r.get("HOUSE_DTL_SECD_NM") or "",
            }
            if item["pb"] >= (today - dt.timedelta(days=550)).isoformat():
                recent[str(r.get("HOUSE_MANAGE_NO") or "")] = item
            if m and m >= this_ym:
                upcoming.append(item)
            if item["re"] and item["re"] >= (today - dt.timedelta(days=14)).isoformat():
                schedule.append(item)
    upcoming.sort(key=lambda x: (x["mv"], -x["h"]))
    schedule.sort(key=lambda x: x["rb"] or x["pb"])
    cmp = []
    try:
        by = competition(today.year - 2)
        for no, item in recent.items():
            d = by.get(no)
            if not d:
                continue
            sup = sum(t["s"] for t in d.values())
            q1 = sum(t["q1"] for t in d.values())
            q = sum(t["q"] for t in d.values())
            if sup <= 0 or q <= 0:
                continue
            types = sorted(({"t": ty, "s": t["s"], "q": t["q1"] or t["q"], "r": round((t["q1"] or t["q"]) / t["s"], 1)} for ty, t in d.items() if t["s"] > 0), key=lambda x: -x["r"])
            cmp.append({"n": item["n"], "a": item["a"], "r": item["r"], "h": item["h"], "pb": item["pb"], "rb": item["rb"], "u": item["u"],
                        "s": sup, "q": q1 or q, "rt": round((q1 or q) / sup, 2), "ty": types[:6]})
        cmp.sort(key=lambda x: x["rb"] or x["pb"], reverse=True)
        print(f"청약 경쟁률 {len(cmp)}단지", flush=True)
    except Exception as e:  # noqa: BLE001
        print("청약 경쟁률 실패 (활용신청 승인 전이면 정상):", e, flush=True)
    if not cmp and os.path.exists(OUT):
        try:
            cmp = json.load(open(OUT, encoding="utf-8")).get("cmp") or []
        except Exception:  # noqa: BLE001
            cmp = []
    try:
        rem = remnants(today)
    except Exception as e:  # noqa: BLE001
        print("무순위 공고 실패 (활용신청 전이면 정상):", e, flush=True)
        rem = []
    if not rem and os.path.exists(OUT):
        try:
            rem = json.load(open(OUT, encoding="utf-8")).get("rem") or []
        except Exception:  # noqa: BLE001
            rem = []
    out = {
        "updated": today.isoformat(),
        "source": "한국부동산원 청약홈 분양정보·청약접수 경쟁률 조회 서비스(공공데이터포털)",
        "mv": {k: dict(sorted(v.items())) for k, v in mv.items()},
        "pb": {k: dict(sorted(v.items())) for k, v in pb.items()},
        "up": upcoming,
        "sch": schedule,
        "cmp": cmp,
        "rem": rem,
    }
    os.makedirs("hist", exist_ok=True)
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
    print(f"입주 예정 단지 {len(upcoming)}곳, 청약 일정 {len(schedule)}건 → {OUT}")


if __name__ == "__main__":
    try:
        main()
    except Exception as e:  # noqa: BLE001
        print("입주·분양 데이터 실패:", e)
        sys.exit(1)
