"""손품협회 부동산원 추가 지표(hist/reb2.json) — R-ONE Open API

  - jsd  : (주) 아파트 전세수급동향  (100 넘으면 공급 부족)
  - conv : (월) 전월세전환율
  - tact : (월) 매매거래지수 / 거래활발지수
  - outl : (월) 가격 전망지수
통계표는 이름으로 찾고, 매주 최근 시점부터 이어 받습니다.
실행: REB_KEY=인증키 python build_reb2.py
"""
import datetime as dt
import json
import os
import sys
import time

import build_reb as B

OUT = "hist/reb2.json"
B.BUDGET = 100 * 60


def main():
    if not B.KEY:
        print("REB_KEY 가 없어 건너뜁니다.")
        return
    B.START = time.time()
    tables = B.all_rows("SttsApiTbl.do")
    print(f"R-ONE 통계표 {len(tables)}개", flush=True)
    prev = json.load(open(OUT, encoding="utf-8")) if os.path.exists(OUT) else {}
    out = {"updated": dt.date.today().isoformat(), "source": "한국부동산원 R-ONE 부동산통계정보"}
    for k in ("jsd", "conv", "tact", "outl"):
        if prev.get(k):
            out[k] = prev[k]
    have = lambda k: {t for d in (prev.get(k) or {}).get("R", {}).values() for s in d.values() for t in s}
    jobs = [
        ("conv", [t for t in tables if t.get("DTACYCLE_CD") == "MM"], ["전월세전환율"], ("단독", "연립", "다세대", "오피스텔"), "MM", 4),
        ("tact", [t for t in tables if t.get("DTACYCLE_CD") == "MM"], ["매매거래지수"], ("단독", "연립"), "MM", 4),
        ("outl", [t for t in tables if t.get("DTACYCLE_CD") == "MM"], ["전망지수"], ("단독", "연립"), "MM", 4),
        ("jsd", [t for t in tables if t.get("DTACYCLE_CD") == "WK"], ["전세수급"], (), "WK", 2),
    ]
    for key, pool, must, avoid, cyc, years in jobs:
        print(f"{key} 찾는 중… {must}", flush=True)
        cands = B.find_tables(pool, must, avoid=avoid)
        if not cands and key == "tact":
            cands = B.find_tables(pool, ["거래활발"])
        for t in cands[:3]:
            try:
                d, labels = B.series(t["STATBL_ID"], cyc, years, have=have(key))
            except Exception as e:  # noqa: BLE001
                print("  실패:", e, flush=True)
                continue
            if d:
                out[key] = B.merge(prev.get(key), d, labels)
                out[key]["table"] = t.get("STATBL_NM")
                save(out)
                break
    save(out)
    print("저장:", {k: len(v.get("R", {})) for k, v in out.items() if isinstance(v, dict)}, flush=True)


def save(out):
    os.makedirs("hist", exist_ok=True)
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, separators=(",", ":"))


if __name__ == "__main__":
    main()
