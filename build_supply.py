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


def gu_of(addr, sido):
    w = (addr or "").split()
    gu = [x for x in w[1:4] if re.search(r"[시군구]$", x) and not re.search(r"\d가$", x)]
    # 경기 수원시 장안구처럼 두 단계까지
    return sido + " " + " ".join(gu[:2]) if gu else None


def ym_ok(s):
    s = re.sub(r"\D", "", str(s or ""))
    return s[:6] if len(s) >= 6 and s[:2] == "20" else None


def main():
    if not KEY:
        print("DATA_GO_KR_KEY 가 없어 입주·분양 데이터를 건너뜁니다.")
        return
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
