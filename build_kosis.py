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
from regions import FULL_ALIASES, GWANGJU_GU, ORDER

SIDO = dict(FULL_ALIASES)
SIDO.update({s: s for s in ORDER})
SIDO.update({"전남광주통합특별시": "광주전남", "전남광주": "광주전남", "광주전남": "광주전남"})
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


def _call(org, tbl, nlev, a, b, prd="M"):
    params = {"method": "getList", "orgId": org, "tblId": tbl, "itmId": "ALL", "prdSe": prd,
              "startPrdDe": a, "endPrdDe": b}
    for k in range(1, nlev + 1):
        params[f"objL{k}"] = "ALL"
    return get(f"{BASE}/Param/statisticsParameterData.do", params)


def _months(a, b):
    out, y, m = [], int(a[:4]), int(a[4:])
    while f"{y}{m:02d}" <= b:
        out.append(f"{y}{m:02d}")
        m += 1
        if m > 12:
            y, m = y + 1, 1
    return out


def fetch_table(org, tbl, start, end, prd="M"):
    """분류 단계 수를 알아낸 뒤, 4만 셀 제한에 걸리면 기간을 반으로 나눠 받습니다."""
    probe = None
    plist = _months(start, end) if prd == "M" else [str(y) for y in range(int(start[:4]), int(end[:4]) + 1)]
    for m in reversed(plist[-24:][::3] + plist[-6:]):
        for n in range(1, 7):
            res = _call(org, tbl, n, m, m, prd)
            if isinstance(res, list) and res:
                probe = n
                break
            if isinstance(res, dict) and str(res.get("err")) == "31":
                probe = n
                break
        if probe:
            break
    if not probe:
        print(f"  {tbl}: 분류 단계를 찾지 못했어요", flush=True)
        return []
    print(f"  {tbl}: 분류 {probe}단계", flush=True)
    rows = []

    def grab(ms):
        res = _call(org, tbl, probe, ms[0], ms[-1], prd)
        if isinstance(res, list):
            rows.extend(res)
        elif str(res.get("err")) == "31" and len(ms) > 1:
            h = len(ms) // 2
            grab(ms[:h])
            grab(ms[h:])
        elif str(res.get("err")) != "30":  # 30: 자료 없음
            print(f"  {tbl} {ms[0]}~{ms[-1]}: {res}", flush=True)
        time.sleep(0.3)

    for k in range(0, len(plist), 12):
        grab(plist[k:k + 12])
    return rows


OTHER_SIDO = {"전국", "수도권", "지방", "비수도권", "5대광역시", "기타지방", "광역시", "도지역"}


def _fix(reg):
    """'광주전남 서구' → '광주 서구', '광주전남 여수시' → '전남 여수시', 세종은 '세종 세종시'."""
    if not reg:
        return reg
    sd, _, rest = reg.partition(" ")
    if sd == "광주전남":
        if not rest:
            return None
        return ("광주 " if rest.split()[0] in GWANGJU_GU else "전남 ") + rest
    if sd == "세종" and rest and not rest.startswith("세종시"):
        return None
    return reg


def regions_in_order(rows, ncls):
    """한 분류 안에 시·도와 그 아래 시·군·구가 차례로 나오는 표를 위해,
    행 순서를 따라 '현재 시·도'와 '현재 시'를 기억하며 지역 이름을 붙입니다."""
    cur, city = {}, {}
    out = []
    for r in rows:
        nms = [r.get(f"C{i}_NM", "").strip() for i in range(1, ncls + 1)]
        prd = r.get("PRD_DE")
        reg = None
        sd = next((SIDO[n] for n in nms if n in SIDO), None)
        gu = next((n for n in nms if n not in SIDO and re.search(r"[시군구]$", n) and not n.endswith("인구") and n not in ("계", "합계")), None)
        if sd and not gu:
            cur[prd], city[prd] = sd, None
            reg = sd
        elif not sd and any(n in OTHER_SIDO for n in nms):
            cur[prd], city[prd] = None, None
        else:
            if sd and cur.get(prd) != sd:
                cur[prd], city[prd] = sd, None
            if gu and cur.get(prd):
                if gu.endswith("구") and city.get(prd):
                    reg = f"{cur[prd]} {city[prd]} {gu}"
                else:
                    reg = f"{cur[prd]} {gu}"
                    city[prd] = gu if gu.endswith("시") else None
        out.append(_fix(reg))
    return out


def region_name(names):
    """분류 이름들(C1_NM, C2_NM…)에서 '서울 강남구' 같은 지역 이름을 만듭니다."""
    names = [n.strip() for n in names if n and n.strip()]
    sido = next((SIDO[n] for n in names if n in SIDO), None)
    if not sido:
        return None
    gu = [n for n in names if n not in SIDO and re.search(r"[시군구]$", n) and n not in ("계", "합계", "전국")]
    return _fix(sido + (" " + " ".join(gu[:2]) if gu else ""))


def build_unsold(start, end):
    rows = fetch_table("116", "DT_MLTM_2082", start, end)
    print(f"  시·군·구별 미분양현황: {len(rows)}행", flush=True)
    print("  분류 예시:", [(r.get("C1_NM"), r.get("C2_NM"), r.get("ITM_NM")) for r in rows[:40]], flush=True)
    if not rows:
        return None
    regs = regions_in_order(rows, 3)
    data = defaultdict(lambda: {"all": {}})
    for r, reg in zip(rows, regs):
        if not reg:
            continue
        nms = [r.get(f"C{i}_NM", "") for i in range(1, 4)]
        if any(n and ("공공" in n or "민간" in n) for n in nms):
            continue
        try:
            v = int(float(str(r.get("DT", "")).replace(",", "")))
        except ValueError:
            continue
        d = data[reg]["all"]
        d[r["PRD_DE"]] = max(d.get(r["PRD_DE"], 0), v)
    return {"table": "시·군·구별 미분양현황(국토교통부)", "R": {r: {k: dict(sorted(v.items())) for k, v in d.items()} for r, d in data.items()}}


def build_migration(start, end):
    tbl = "DT_1B26001_A01"
    rows = fetch_table("101", tbl, start, end)
    print(f"  시군구별 이동자수: {len(rows)}행" + (f" · 예시 {rows[0]}" if rows else ""), flush=True)
    print("  분류 예시:", [(r.get("C1_NM"), r.get("C2_NM"), r.get("ITM_NM")) for r in rows[:30]], flush=True)
    data = defaultdict(lambda: defaultdict(dict))
    items = set()
    for r, reg in zip(rows, regions_in_order(rows, 3)):
        if not reg:
            continue
        itm = r.get("ITM_NM", "")
        items.add(itm)
        t = itm.replace(" ", "")
        key = ("in" if t.startswith("총전입") or t.startswith("전입자") or t == "전입" else
               "out" if t.startswith("총전출") or t.startswith("전출자") or t == "전출" else
               "net" if t.startswith("순이동") and "률" not in t else None)
        if not key:
            continue
        try:
            data[reg][r["PRD_DE"]][key] = int(float(str(r.get("DT", "")).replace(",", "")))
        except ValueError:
            pass
    print(f"  항목: {sorted(items)}", flush=True)
    for reg in data:
        for m, v in data[reg].items():
            if "net" not in v and "in" in v and "out" in v:
                v["net"] = v["in"] - v["out"]
    if not data:
        return None
    return {"table": "시군구별 이동자수", "id": tbl, "R": {reg: dict(sorted(ms.items())) for reg, ms in data.items()}}


def build_population(end):
    y, m = int(end[:4]), int(end[4:])
    start = f"{y - 2}{m:02d}"
    rows = fetch_table("101", "DT_1B040A3", start, end)
    print(f"  주민등록인구: {len(rows)}행", flush=True)
    print("  분류 예시:", [(r.get("C1_NM"), r.get("C2_NM"), r.get("ITM_NM")) for r in rows[:12]], flush=True)
    data = defaultdict(dict)
    for r, reg in zip(rows, regions_in_order(rows, 3)):
        if not reg:
            continue
        itm = r.get("ITM_NM", "").replace(" ", "")
        if not (itm.startswith("총인구") or itm == "총인구수"):
            continue
        nms = [r.get(f"C{i}_NM", "") for i in range(1, 4)]
        if any(n in ("남자", "여자") for n in nms):
            continue
        try:
            data[reg][r["PRD_DE"]] = int(float(str(r.get("DT", "")).replace(",", "")))
        except ValueError:
            pass
    return {reg: dict(sorted(v.items())) for reg, v in data.items()} or None


def build_income():
    """국세청 시·군·구별 근로소득(연말정산) 표를 찾습니다. 일용근로 표는 빼고, 시군구가 20곳 넘게 나오는 표만 씁니다."""
    words = ["시군구별 근로소득 연말정산", "근로소득 연말정산 신고현황", "주소지별 근로소득 연말정산",
             "시·군·구별 근로소득", "근로소득 시군구", "종합소득 시군구"]
    ts = [t for t in find_table(words, "133", ["소득"], prefer=("시군구", "시·군·구", "주소지", "연말정산"))
          if "일용" not in t["TBL_NM"] and ("근로" in t["TBL_NM"] or "종합소득" in t["TBL_NM"])]
    for t in ts[:8]:
        try:
            rows = fetch_table("133", t["TBL_ID"], "2015", dt.date.today().strftime("%Y"), prd="Y")
        except Exception as e:  # noqa: BLE001
            print("  표 실패:", t["TBL_ID"], e, flush=True)
            continue
        if not rows:
            continue
        print(f"  소득 시도: {t['TBL_ID']} {t['TBL_NM']} {len(rows)}행", flush=True)
        print("  분류 예시:", [(r.get("C1_NM"), r.get("C2_NM"), r.get("ITM_NM"), r.get("UNIT_NM")) for r in rows[:12]], flush=True)
        data = defaultdict(lambda: defaultdict(dict))
        for r, reg in zip(rows, regions_in_order(rows, 3)):
            if not reg:
                continue
            itm = r.get("ITM_NM", "")
            if r.get("C2_NM") and r.get("C2_NM") not in ("계", "합계", "소계") and not re.search(r"[시군구]$", r.get("C2_NM", "")):
                itm = f"{itm} · {r['C2_NM']}"
            try:
                v = float(str(r.get("DT", "")).replace(",", ""))
            except ValueError:
                continue
            data[reg][itm][r["PRD_DE"]] = v
        gu = [k for k in data if " " in k]
        print(f"  시군구 {len(gu)}곳", flush=True)
        if len(gu) >= 20:
            return {"table": t["TBL_NM"], "unit": rows[0].get("UNIT_NM", ""),
                    "R": {reg: {k: dict(sorted(v.items())) for k, v in d.items()} for reg, d in data.items()}}
    return None


def merge(old, new):
    """예전 자료에 새로 받은 최근 자료를 덮어 합칩니다."""
    if not old:
        return new
    if not new:
        return old
    out = json.loads(json.dumps(old))
    for reg, d in new.get("R", {}).items():
        o = out.setdefault("R", {}).setdefault(reg, {})
        for k, v in d.items():
            if isinstance(v, dict) and isinstance(o.get(k), dict):
                o[k].update(v)
            else:
                o[k] = v
    for k in new:
        if k != "R":
            out[k] = new[k]
    return out


def main():
    if not KEY:
        print("KOSIS_KEY 가 없어 미분양·인구이동 데이터를 건너뜁니다.")
        return
    end = dt.date.today().strftime("%Y%m")
    old = {}
    if os.path.exists(OUT):
        old = json.load(open(OUT, encoding="utf-8"))
    recent = f"{dt.date.today().year - 2}01"
    print("미분양 받는 중…", flush=True)
    unsold = build_unsold(recent if (old.get("unsold") or {}).get("R", {}).get("부산 해운대구") else "201501", end)
    print("인구이동 받는 중…", flush=True)
    migr = build_migration(recent if (old.get("migr") or {}).get("R", {}).get("부산 해운대구") else "201501", end)
    print("인구수 받는 중…", flush=True)
    try:
        pop = build_population(end)
    except Exception as e:  # noqa: BLE001
        print("  인구수 실패:", e, flush=True)
        pop = None
    inc = old.get("inc")
    if not inc or len([k for k in inc.get("R", {}) if " " in k]) < 20 or dt.date.today().weekday() == 6:
        print("소득 통계표 찾는 중…", flush=True)
        try:
            got = build_income()
            if got:
                inc = got
            elif inc and len([k for k in inc.get("R", {}) if " " in k]) < 20:
                inc = None  # 시도만 있는 엉뚱한 표는 버립니다
        except Exception as e:  # noqa: BLE001
            print("  소득 실패:", e, flush=True)
    out = {"updated": dt.date.today().isoformat(),
           "source": "KOSIS 국가통계포털 (국토교통부 미분양주택현황, 국가데이터처 국내인구이동통계·주민등록인구, 국세청 근로소득)",
           "unsold": merge(old.get("unsold"), unsold), "migr": merge(old.get("migr"), migr),
           "pop": pop or old.get("pop"), "inc": inc}
    os.makedirs("hist", exist_ok=True)
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
    print(f"미분양 {len((out['unsold'] or {}).get('R', {}))}곳, 인구이동 {len((out['migr'] or {}).get('R', {}))}곳, "
          f"인구 {len(out['pop'] or {})}곳, 소득 {len((out['inc'] or {}).get('R', {}))}곳 → {OUT}")


if __name__ == "__main__":
    main()
