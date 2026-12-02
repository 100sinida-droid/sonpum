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
START = time.time()
BUDGET = 125 * 60   # 깃허브 작업 시간 안에 끝내고 저장하려고 여기까지만 받습니다 (나머지는 다음 실행에서 이어 받음)
from regions import FULL_ALIASES, ORDER

SIDO = dict(FULL_ALIASES)
SIDO.update({s: s for s in ORDER})
GROUPS = {"전국": "전국", "수도권": "수도권", "지방": "지방", "지방권": "지방"}


def call(svc, **params):
    params = {"KEY": KEY, "Type": "json", **params}
    for attempt in range(3):
        try:
            r = requests.get(f"{BASE}/{svc}", params=params, timeout=60)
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
            print(f"  R-ONE {svc} 재시도 {attempt + 1}/3: {e}", flush=True)
            time.sleep(5)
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
        return GROUPS.get(parts[-1]) if parts else None
    last = parts[-1]
    if last not in SIDO and not (re.search(r"[시군구]$", last) and not last.endswith("권")):
        return None  # '강북지역', '도심권' 같은 묶음은 건너뜀
    i = next(k for k, p in enumerate(parts) if p in SIDO)
    rest = [p for p in parts[i + 1:] if re.search(r"[시군구]$", p) and not p.endswith("권")]
    return sd + (" " + " ".join(rest[:2]) if rest else "")


def probe(tbl, cyc):
    """작은 요청으로 시점 표기 방식을 알아냅니다."""
    for params in ({}, {"START_WRTTIME": str(dt.date.today().year)}):
        try:
            total, rows = call("SttsApiTblData.do", STATBL_ID=tbl, DTACYCLE_CD=cyc, pIndex=1, pSize=5, **params)
        except Exception as e:  # noqa: BLE001
            print(f"  탐색 실패 {params}: {e}", flush=True)
            continue
        print(f"  탐색 {tbl} {params}: 총 {total}건 · 예시 {rows[:2]}", flush=True)
        if rows:
            return rows
    return []


def periods(cyc, years):
    """한 시점씩 받습니다(기간을 한꺼번에 요청하면 R-ONE 서버가 연결을 끊어요)."""
    t = dt.date.today()
    if cyc == "WK":
        out, d = [], t - dt.timedelta(days=365 * years)
        while d <= t:
            iy, iw, _ = d.isocalendar()
            out.append(f"{iy}{iw:02d}")
            d += dt.timedelta(days=7)
        return sorted(set(out))
    if cyc == "MM":
        return [f"{y}{m:02d}" for y in range(t.year - years + 1, t.year + 1) for m in range(1, 13) if (y, m) <= (t.year, t.month)]
    return [str(y) for y in range(t.year - years, t.year + 1)]


def series(tbl, cyc, years, item_pat=None, have=None):
    """have: 이미 받은 시점 목록. 최근 몇 시점만 다시 받고 나머지는 건너뜁니다."""
    rows = []
    plist = periods(cyc, years)
    have = set(have or [])
    plist = [p for p in plist if p not in have] + [p for p in plist if p in have][-4:]
    print(f"  {tbl}: 받을 시점 {len(plist)}개", flush=True)
    fails = 0
    for p in sorted(set(plist), reverse=True):   # 최근 주부터 받습니다
        if time.time() - START > BUDGET:
            print(f"  {tbl}: 시간이 다 돼서 여기까지 저장하고 나머지는 다음에 받아요", flush=True)
            break
        try:
            got = all_rows("SttsApiTblData.do", STATBL_ID=tbl, DTACYCLE_CD=cyc, WRTTIME_IDTFR_ID=p)
        except Exception as e:  # noqa: BLE001
            print(f"  {tbl} {p} 실패: {e}", flush=True)
            fails += 1
            if fails >= 5 and not rows:
                break
            continue
        rows += got
        time.sleep(0.2)
    if rows:
        print(f"  {tbl}: {len(rows)}행 · 예시 {rows[0]}", flush=True)
    data = defaultdict(lambda: defaultdict(dict))
    items = set()
    labels = {}
    for r in rows:
        reg = region(r.get("CLS_FULLNM") or r.get("CLS_NM"))
        if not reg:
            continue
        itm = r.get("ITM_NM", "")
        items.add(itm)
        if item_pat and not re.search(item_pat, itm):
            continue
        t = str(r.get("WRTTIME_IDTFR_ID") or r.get("WRTTIME_DESC"))
        labels[t] = r.get("WRTTIME_DESC", "")
        try:
            data[reg][itm][t] = float(str(r.get("DTA_VAL", "")).replace(",", ""))
        except ValueError:
            pass
    print(f"  {tbl} 항목: {sorted(items)[:20]} · 지역 {len(data)}곳", flush=True)
    return {reg: {k: dict(sorted(v.items())) for k, v in d.items()} for reg, d in data.items()}, labels


def merge(old, new, labels):
    out = json.loads(json.dumps(old or {"R": {}, "labels": {}}))
    for reg, d in new.items():
        o = out["R"].setdefault(reg, {})
        for k, v in d.items():
            o.setdefault(k, {}).update(v)
    out.setdefault("labels", {}).update(labels)
    return out


def main():
    if not KEY:
        print("REB_KEY 가 없어 R-ONE 데이터를 건너뜁니다.")
        return
    tables = all_rows("SttsApiTbl.do")
    print(f"R-ONE 통계표 {len(tables)}개", flush=True)
    if tables:
        print("  예시:", tables[0], flush=True)
    prev = json.load(open(OUT, encoding="utf-8")) if os.path.exists(OUT) else {}
    # 전국으로 넓히기 전(수도권만) 자료는 버리고 처음부터 받습니다 — 판 표시 v=2
    for k in ("wsale", "wjeon", "wsd", "buyer"):
        if prev.get(k) and prev[k].get("v") != 2:
            prev[k] = {"R": {}, "labels": {}, "old": prev[k]}
    out = {"updated": dt.date.today().isoformat(), "source": "한국부동산원 R-ONE 부동산통계정보"}
    for k in ("wsale", "wjeon", "wsd", "buyer"):
        if prev.get(k):
            # 새로 받는 동안에도 화면이 비지 않게 예전 자료를 그대로 둡니다
            out[k] = prev[k].get("old") or prev[k]
    # 전국으로 넓히기 전 자료(수도권만)는 처음부터 다시 받습니다
    have = lambda k: {t for d in (prev.get(k) or {}).get("R", {}).values() for s in d.values() for t in s}
    y = dt.date.today().year

    def do_weekly():
        print("주간 아파트 매매가격지수 찾는 중…", flush=True)
        wk = [t for t in tables if t.get("DTACYCLE_CD") == "WK"]
        print("  주간 통계표:", [(t["STATBL_ID"], t["STATBL_NM"]) for t in wk][:40], flush=True)
        for key, must in (("wsale", ["매매가격지수"]), ("wjeon", ["전세가격지수"]), ("wsd", ["매매수급"])):
            cands = find_tables(wk, must, avoid=("규모", "연령", "변동률", "중위", "평균"))
            for t in cands[:3]:
                try:
                    d, labels = series(t["STATBL_ID"], "WK", 2, have=have(key))
                except Exception as e:  # noqa: BLE001
                    print("  실패:", e, flush=True)
                    continue
                if d:
                    out[key] = merge({k2: v2 for k2, v2 in (prev.get(key) or {}).items() if k2 != "old"}, d, labels)
                    out[key]["table"] = t.get("STATBL_NM")
                    out[key]["v"] = 2
                    save(out)
                    break


    def do_buyer():
        print("매입자거주지별 아파트 매매거래 찾는 중…", flush=True)
        cands = find_tables(tables, ["(월) 매입자거주지별 아파트매매"]) or find_tables(tables, ["매입자거주지별", "아파트"])
        for t in cands[:3]:
            try:
                d, labels = series(t["STATBL_ID"], t.get("DTACYCLE_CD") or "MM", 6, have=have("buyer"))
            except Exception as e:  # noqa: BLE001
                print("  실패:", e, flush=True)
                continue
            if d:
                out["buyer"] = merge({k2: v2 for k2, v2 in (prev.get("buyer") or {}).items() if k2 != "old"}, d, labels)
                out["buyer"]["table"] = t.get("STATBL_NM")
                out["buyer"]["v"] = 2
                save(out)
                break


    # 외지인 거래를 아직 못 받았으면 먼저 받습니다 (주간 지수 세 개가 오래 걸려서 뒤로 밀리면 못 받는 일이 생겨서)
    if not (prev.get("buyer") or {}).get("R") and not ((prev.get("buyer") or {}).get("old") or {}).get("R"):
        do_buyer()
        do_weekly()
    else:
        do_weekly()
        do_buyer()

    if len(out) <= 2:
        print("R-ONE 에서 받은 자료가 없어요.")
        sys.exit(1)
    save(out)
    print("저장:", {k: len(v.get("R", {})) for k, v in out.items() if isinstance(v, dict)}, flush=True)


def save(out):
    os.makedirs("hist", exist_ok=True)
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, separators=(",", ":"))


if __name__ == "__main__":
    main()
