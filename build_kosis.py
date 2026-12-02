"""손품협회 미분양·인구이동 데이터(hist/kosis.json) 만들기 — KOSIS 공유서비스

  - 미분양주택현황 (국토교통부): 시·도, 시·군·구별 월별 미분양 / 준공 후 미분양
  - 인구이동 (국가데이터처): 시·도, 시·군·구별 월별 전입·전출·순이동

통계표 번호가 바뀌어도 동작하도록 KOSIS 통합검색으로 표를 찾은 뒤 자료를 받습니다.
실행: KOSIS_KEY=인증키 python build_kosis.py
"""
import datetime as dt
import json
import os
import re
import sys
import time
from collections import defaultdict

import requests

KEY = os.environ.get("KOSIS_KEY", "").strip()
BASE = "https://kosis.kr/openapi"
SIDO = {"서울특별시": "서울", "경기도": "경기", "인천광역시": "인천", "서울": "서울", "경기": "경기", "인천": "인천"}
OUT = "hist/kosis.json"


def get(url, params):
    params = {**params, "apiKey": KEY, "format": "json", "jsonVD": "Y"}
    for attempt in range(5):
        try:
            r = requests.get(url, params=params, timeout=90)
            r.raise_for_status()
            txt = r.text.strip()
            # KOSIS 는 가끔 따옴표 없는 키로 된 JSON 을 줍니다
            try:
                return json.loads(txt)
            except json.JSONDecodeError:
                return json.loads(re.sub(r"([{,])\s*([A-Za-z_][A-Za-z0-9_]*)\s*:", r'\1"\2":', txt))
        except Exception as e:  # noqa: BLE001
            print(f"  KOSIS 재시도 {attempt + 1}/5: {e}", flush=True)
            time.sleep(8)
    raise RuntimeError("KOSIS 응답을 받지 못했습니다")


def find_table(words, org, must, prefer=()):
    """통합검색으로 통계표를 찾습니다. must 의 낱말이 모두 들어간 표 중 월별 자료가 있는 것을 고릅니다."""
    cands = []
    for w in words:
        res = get(f"{BASE}/statisticsSearch.do", {"method": "getList", "searchNm": w, "resultCount": "50"})
        if isinstance(res, dict):
            print("  검색 오류:", res, flush=True)
            continue
        for t in res:
            nm = t.get("TBL_NM", "")
            if str(t.get("ORG_ID")) == org and all(m in nm for m in must):
                cands.append(t)
    seen, uniq = set(), []
    for t in cands:
        if t["TBL_ID"] not in seen:
            seen.add(t["TBL_ID"])
            uniq.append(t)
    uniq.sort(key=lambda t: (-sum(p in t["TBL_NM"] for p in prefer), len(t["TBL_NM"])))
    for t in uniq[:8]:
        print(f"  후보: {t['ORG_ID']} {t['TBL_ID']} {t['TBL_NM']} ({t.get('STRT_PRD_DE')}~{t.get('END_PRD_DE')})", flush=True)
    return uniq


def fetch_table(org, tbl, start, end):
    rows = []
    y = int(start[:4])
    while y <= int(end[:4]):
        a, b = f"{y}01", min(f"{y}12", end)
        res = get(f"{BASE}/Param/statisticsParameterData.do", {
            "method": "getList", "orgId": org, "tblId": tbl, "itmId": "ALL", "objL1": "ALL", "objL2": "ALL",
            "objL3": "ALL", "prdSe": "M", "startPrdDe": a, "endPrdDe": b,
        })
        if isinstance(res, dict):
            print(f"  {tbl} {y}: {res}", flush=True)
            if y < int(end[:4]):
                y += 1
                continue
            break
        rows += res
        y += 1
        time.sleep(0.4)
    return rows


def region_name(names):
    """분류 이름들(C1_NM, C2_NM…)에서 '서울 강남구' 같은 지역 이름을 만듭니다."""
    names = [n.strip() for n in names if n and n.strip()]
    sido = next((SIDO[n] for n in names if n in SIDO), None)
    if not sido:
        return None
    gu = [n for n in names if n not in SIDO and re.search(r"[시군구]$", n) and n not in ("계", "합계", "전국")]
    return sido + (" " + " ".join(gu[:2]) if gu else "")


def build_unsold(start, end):
    ts = find_table(["미분양주택현황", "시군구별 미분양현황", "미분양현황"], "116", ["미분양"], prefer=("시군구", "시·군·구", "규모별"))
    for t in ts:
        rows = fetch_table("116", t["TBL_ID"], start, end)
        if not rows:
            continue
        print(f"  사용: {t['TBL_ID']} {t['TBL_NM']} {len(rows)}행 · 예시 {rows[0]}", flush=True)
        data = defaultdict(lambda: defaultdict(float))
        for r in rows:
            nms = [r.get(f"C{i}_NM", "") for i in range(1, 5)]
            if any(n and ("공공" in n or "민간" in n) for n in nms):
                continue  # 부문별 세부 행은 빼고 합계만
            if any(n and re.search(r"(초과|이하|미만|이상|㎡)", n) for n in nms):
                continue  # 규모별 세부 행 제외
            reg = region_name(nms)
            if not reg:
                continue
            itm = r.get("ITM_NM", "")
            key = "after" if "준공" in itm else "all"
            try:
                v = float(str(r.get("DT", "")).replace(",", ""))
            except ValueError:
                continue
            data[f"{reg}|{key}"][r["PRD_DE"]] = max(data[f"{reg}|{key}"][r["PRD_DE"]], v)
        if data:
            out = defaultdict(dict)
            for k, v in data.items():
                reg, key = k.split("|")
                out[reg][key] = {m: int(x) for m, x in sorted(v.items())}
            return {"table": t["TBL_NM"], "id": t["TBL_ID"], "R": out}
    return None


def build_migration(start, end):
    ts = find_table(["시군구별 이동자수", "시도별 이동자수", "인구이동"], "101", ["이동자수"], prefer=("시군구", "전입", "전출"))
    for t in ts:
        rows = fetch_table("101", t["TBL_ID"], start, end)
        if not rows:
            continue
        print(f"  사용: {t['TBL_ID']} {t['TBL_NM']} {len(rows)}행 · 예시 {rows[0]}", flush=True)
        data = defaultdict(lambda: defaultdict(dict))
        for r in rows:
            nms = [r.get(f"C{i}_NM", "") for i in range(1, 4)]
            if any(n and ("남자" == n or "여자" == n) for n in nms):
                continue
            reg = region_name(nms)
            if not reg:
                continue
            itm = r.get("ITM_NM", "")
            key = "in" if "총전입" in itm else "out" if "총전출" in itm else "net" if "순이동" in itm else None
            if not key:
                continue
            try:
                data[reg][r["PRD_DE"]][key] = int(float(str(r.get("DT", "")).replace(",", "")))
            except ValueError:
                pass
        if data:
            return {"table": t["TBL_NM"], "id": t["TBL_ID"],
                    "R": {reg: {m: v for m, v in sorted(ms.items())} for reg, ms in data.items()}}
    return None


def main():
    if not KEY:
        print("KOSIS_KEY 가 없어 미분양·인구이동 데이터를 건너뜁니다.")
        return
    end = dt.date.today().strftime("%Y%m")
    print("미분양 통계표 찾는 중…", flush=True)
    unsold = build_unsold("201501", end)
    print("인구이동 통계표 찾는 중…", flush=True)
    migr = build_migration("201501", end)
    old = {}
    if os.path.exists(OUT):
        old = json.load(open(OUT, encoding="utf-8"))
    out = {"updated": dt.date.today().isoformat(), "source": "KOSIS 국가통계포털 (국토교통부 미분양주택현황, 국가데이터처 국내인구이동통계)",
           "unsold": unsold or old.get("unsold"), "migr": migr or old.get("migr")}
    os.makedirs("hist", exist_ok=True)
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
    print(f"미분양 지역 {len((unsold or {}).get('R', {}))}곳, 인구이동 지역 {len((migr or {}).get('R', {}))}곳 → {OUT}")
    if not unsold and not migr:
        sys.exit(1)


if __name__ == "__main__":
    main()
