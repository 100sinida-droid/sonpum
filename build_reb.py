"""손품협회 주간 지수·외지인 거래(hist/reb.json) 만들기 — 한국부동산원 R-ONE Open API

  - 주간 아파트 매매·전세 가격지수 (전국주택가격동향조사)
  - 매입자거주지별 아파트 매매거래 (외지인 거래)

통계표 번호는 R-ONE 목록에서 이름으로 찾습니다.
실행: REB_KEY=인증키 python build_reb.py
"""
import datetime as dt
import json
import os
import re
import sys
import time
from collections import defaultdict

import requests

KEY = os.environ.get("REB_KEY", "").strip()
BASE = "https://www.reb.or.kr/r-one/openapi"
OUT = "hist/reb.json"
SIDO = {"서울": "서울", "서울특별시": "서울", "경기": "경기", "경기도": "경기", "인천": "인천", "인천광역시": "인천"}


def call(svc, **params):
    params = {"KEY": KEY, "Type": "json", **params}
    for attempt in range(5):
        try:
            r = requests.get(f"{BASE}/{svc}", params=params, timeout=90)
            r.raise_for_status()
            j = r.json()
            body = j.get(svc.replace(".do", ""))
            if body is None:
                return j, []
            head = body[0].get("head", [{}])
            total = next((h.get("list_total_count") for h in head if "list_total_count" in h), 0)
            rows = body[1].get("row", []) if len(body) > 1 else []
            return total, rows
        except Exception as e:  # noqa: BLE001
            print(f"  R-ONE {svc} 재시도 {attempt + 1}/5: {e}", flush=True)
            time.sleep(8)
    raise RuntimeError(f"R-ONE {svc} 응답 없음")


def all_rows(svc, **params):
    out, page = [], 1
    while True:
        total, rows = call(svc, pIndex=page, pSize=300, **params)
        if not isinstance(total, int):
            print("  응답:", str(total)[:300], flush=True)
            return out
        out += rows
        if not rows or len(out) >= total:
            return out
        page += 1
        time.sleep(0.3)


def find_tables(tables, must, avoid=()):
    hit = [t for t in tables if all(m in t.get("STATBL_NM", "") for m in must) and not any(a in t.get("STATBL_NM", "") for a in avoid)]
    for t in hit[:10]:
        print(f"  후보: {t.get('STATBL_ID')} {t.get('STATBL_NM')} {t.get('DTACYCLE_CD', '')}", flush=True)
    return hit


def region(full):
    """'서울>강남구', '수도권>서울>강남구' 같은 이름을 '서울 강남구'로."""
    parts = [p.strip() for p in re.split(r"[>/]", full or "") if p.strip()]
    sd = next((SIDO[p] for p in parts if p in SIDO), None)
    if not sd:
        return "수도권" if parts and parts[-1] == "수도권" else None
    i = next(k for k, p in enumerate(parts) if p in SIDO)
    rest = [p for p in parts[i + 1:] if re.search(r"[시군구]$", p) and not p.endswith("권")]
    return sd + (" " + " ".join(rest[:2]) if rest else "")


def series(tbl, cyc, start, item_pat=None):
    rows = all_rows("SttsApiTblData.do", STATBL_ID=tbl, DTACYCLE_CD=cyc, START_WRTTIME=start)
    if rows:
        print(f"  {tbl}: {len(rows)}행 · 예시 {rows[0]}", flush=True)
    data = defaultdict(lambda: defaultdict(dict))
    items = set()
    for r in rows:
        reg = region(r.get("CLS_FULLNM") or r.get("CLS_NM"))
        if not reg:
            continue
        itm = r.get("ITM_NM", "")
        items.add(itm)
        if item_pat and not re.search(item_pat, itm):
            continue
        t = str(r.get("WRTTIME_IDTFR_ID") or r.get("WRTTIME_DESC"))
        try:
            data[reg][itm][t] = float(str(r.get("DTA_VAL", "")).replace(",", ""))
        except ValueError:
            pass
    print(f"  {tbl} 항목: {sorted(items)[:20]}", flush=True)
    labels = {}
    for r in rows:
        labels[str(r.get("WRTTIME_IDTFR_ID") or r.get("WRTTIME_DESC"))] = r.get("WRTTIME_DESC", "")
    return {reg: {k: dict(sorted(v.items())) for k, v in d.items()} for reg, d in data.items()}, labels


def main():
    if not KEY:
        print("REB_KEY 가 없어 R-ONE 데이터를 건너뜁니다.")
        return
    tables = all_rows("SttsApiTbl.do")
    print(f"R-ONE 통계표 {len(tables)}개", flush=True)
    if tables:
        print("  예시:", tables[0], flush=True)
    out = {"updated": dt.date.today().isoformat(), "source": "한국부동산원 R-ONE 부동산통계정보"}
    y = dt.date.today().year

    print("주간 아파트 매매가격지수 찾는 중…", flush=True)
    wk = [t for t in tables if t.get("DTACYCLE_CD") == "WK"]
    print("  주간 통계표:", [(t["STATBL_ID"], t["STATBL_NM"]) for t in wk][:40], flush=True)
    for key, must in (("wsale", ["아파트", "매매가격지수"]), ("wjeon", ["아파트", "전세가격지수"])):
        cands = find_tables(wk, must, avoid=("규모", "연령", "변동률", "중위", "평균"))
        for t in cands[:3]:
            try:
                d, labels = series(t["STATBL_ID"], "WK", str(y - 2))
            except Exception as e:  # noqa: BLE001
                print("  실패:", e, flush=True)
                continue
            if d:
                out[key] = {"table": t.get("STATBL_NM"), "R": d, "labels": labels}
                break

    print("매입자거주지별 아파트 매매거래 찾는 중…", flush=True)
    cands = find_tables(tables, ["매입자거주지별", "아파트"]) or find_tables(tables, ["매입자거주지"])
    for t in cands[:3]:
        try:
            d, labels = series(t["STATBL_ID"], t.get("DTACYCLE_CD") or "MM", str(y - 6))
        except Exception as e:  # noqa: BLE001
            print("  실패:", e, flush=True)
            continue
        if d:
            out["buyer"] = {"table": t.get("STATBL_NM"), "R": d, "labels": labels}
            break

    if len(out) <= 2:
        print("R-ONE 에서 받은 자료가 없어요.")
        sys.exit(1)
    os.makedirs("hist", exist_ok=True)
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
    print("저장:", {k: len(v.get("R", {})) for k, v in out.items() if isinstance(v, dict)}, flush=True)


if __name__ == "__main__":
    main()
