"""손품협회 입주·분양 데이터(hist/supply.json) 만들기

한국부동산원 청약홈 분양정보 조회 서비스(공공데이터포털)에서
서울·경기·인천 아파트 분양 공고를 모아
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

KEY = os.environ.get("DATA_GO_KR_KEY", "").strip()
URL = "https://api.odcloud.kr/api/ApplyhomeInfoDetailSvc/v1/getAPTLttotPblancDetail"
AREAS = [("서울", "서울"), ("경기", "경기"), ("인천", "인천")]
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


def main():
    if not KEY:
        print("DATA_GO_KR_KEY 가 없어 입주·분양 데이터를 건너뜁니다.")
        return
    KNOWN.update(known_regions())
    today = dt.date.today()
    this_ym = today.strftime("%Y%m")
    mv = defaultdict(lambda: defaultdict(int))     # 지역 -> 입주예정월 -> 세대
    pb = defaultdict(lambda: defaultdict(int))     # 지역 -> 공고월 -> 세대
    upcoming, schedule = [], []
    seen = set()
    for area, short in AREAS:
        for r in fetch(area):
            key = r.get("HOUSE_MANAGE_NO"), r.get("PBLANC_NO")
            if key in seen:
                continue
            seen.add(key)
            n = int(r.get("TOT_SUPLY_HSHLDCO") or 0)
            if n <= 0:
                continue
            gu = gu_of(r.get("HSSPLY_ADRES"), short)
            regs = [short, "수도권"] + ([gu] if gu else [])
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
            if m and m >= this_ym:
                upcoming.append(item)
            if item["re"] and item["re"] >= (today - dt.timedelta(days=14)).isoformat():
                schedule.append(item)
    upcoming.sort(key=lambda x: (x["mv"], -x["h"]))
    schedule.sort(key=lambda x: x["rb"] or x["pb"])
    out = {
        "updated": today.isoformat(),
        "source": "한국부동산원 청약홈 분양정보 조회 서비스(공공데이터포털)",
        "mv": {k: dict(sorted(v.items())) for k, v in mv.items()},
        "pb": {k: dict(sorted(v.items())) for k, v in pb.items()},
        "up": upcoming,
        "sch": schedule,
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
