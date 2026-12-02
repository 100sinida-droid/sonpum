"""손품협회 추가 경제·수요 지표(hist/kosis2.json) — KOSIS 국가통계포털

  - hai   : 주택구입부담지수 (한국주택금융공사, 분기, 시·도)
  - loan  : 지역별 가계대출 잔액 (한국은행, 월, 시·도)
  - m2    : 통화량 M2 (한국은행, 월, 전국)
  - frgn  : 시·군·구 외국인 주민 수 (행정안전부, 연)
  - thp   : 토지거래허가 현황 (허가·불허가 건수·면적)
  - emp   : 시·군·구 사업체 종사자 수 (통계청 전국사업체조사, 연) — 일자리(직장) 지도

통계표 번호를 미리 알 수 없어 이름으로 찾고, 찾은 후보와 분류 예시를 로그에 남깁니다.
실행: KOSIS_KEY=인증키 python build_kosis2.py
"""
import datetime as dt
import json
import os
import re
import sys
import time
from collections import defaultdict

import build_kosis as K

OUT = "hist/kosis2.json"


def find(words, must, avoid=(), orgs=None, prefer=()):
    cands, seen = [], set()
    for w in words:
        res = K.get(f"{K.BASE}/statisticsSearch.do", {"method": "getList", "searchNm": w, "resultCount": "50"})
        if isinstance(res, dict):
            print("  검색 오류:", res, flush=True)
            continue
        for t in res:
            nm = t.get("TBL_NM", "")
            if t["TBL_ID"] in seen or not all(m in nm for m in must) or any(a in nm for a in avoid):
                continue
            if orgs and str(t.get("ORG_ID")) not in orgs:
                continue
            seen.add(t["TBL_ID"])
            cands.append(t)
    cands.sort(key=lambda t: (-sum(p in t["TBL_NM"] for p in prefer), len(t["TBL_NM"])))
    for t in cands[:10]:
        print(f"  후보: {t.get('ORG_ID')} {t['TBL_ID']} {t['TBL_NM']} ({t.get('STRT_PRD_DE')}~{t.get('END_PRD_DE')}) {t.get('PRD_SE', '')}", flush=True)
    return cands


def fetch_any(t, years, prds=("M", "Q", "Y")):
    """월·분기·연 중 되는 주기로 받습니다."""
    end = dt.date.today()
    for prd in prds:
        if prd == "M":
            rows = K.fetch_table(str(t["ORG_ID"]), t["TBL_ID"], f"{end.year - years}01", end.strftime("%Y%m"), prd="M")
        elif prd == "Q":
            rows = fetch_q(str(t["ORG_ID"]), t["TBL_ID"], end.year - years, end.year)
        else:
            rows = K.fetch_table(str(t["ORG_ID"]), t["TBL_ID"], f"{end.year - years}", f"{end.year}", prd="Y")
        if rows:
            return rows, prd
    return [], None


def fetch_q(org, tbl, y0, y1):
    for n in range(1, 6):
        res = K._call(org, tbl, n, f"{y0}01", f"{y1}04", "Q")
        if isinstance(res, list) and res:
            return res
        if isinstance(res, dict) and str(res.get("err")) == "31":
            out = []
            for y in range(y0, y1 + 1):
                r = K._call(org, tbl, n, f"{y}01", f"{y}04", "Q")
                if isinstance(r, list):
                    out += r
            return out
    return []


def national(rows, ncls=3):
    """지역 구분이 없는 표(통화량 등): 분류 이름을 항목으로 써서 '전국'에 모읍니다."""
    out = defaultdict(dict)
    for r in rows:
        nms = [r.get(f"C{i}_NM", "").strip() for i in range(1, ncls + 1)]
        itm = " · ".join([n for n in nms if n] or [r.get("ITM_NM", "").strip()])
        try:
            out[itm][r["PRD_DE"]] = float(str(r.get("DT", "")).replace(",", ""))
        except ValueError:
            continue
    return {"전국": {i: dict(sorted(s.items())) for i, s in out.items()}} if out else {}


def regional(rows, ncls=3):
    """행마다 지역 이름(전국·시도·시군구)과 항목 이름을 붙입니다."""
    regs = K.regions_in_order(rows, ncls)
    out = defaultdict(lambda: defaultdict(dict))
    for r, reg in zip(rows, regs):
        nms = [r.get(f"C{i}_NM", "").strip() for i in range(1, ncls + 1)]
        if not reg:
            if any(n in ("전국", "계", "합계", "전체") for n in nms):
                reg = "전국"
            else:
                continue
        others = [n for n in nms if n and n not in K.SIDO and (not re.search(r"[시군구]$", n) or n.endswith("인구")) and n not in ("전국", "계", "합계", "전체")]
        itm = " · ".join([r.get("ITM_NM", "").strip()] + others[:1]).strip(" ·")
        try:
            v = float(str(r.get("DT", "")).replace(",", ""))
        except ValueError:
            continue
        out[reg][itm][r["PRD_DE"]] = v
    return {k: {i: dict(sorted(s.items())) for i, s in d.items()} for k, d in out.items()}


def sample(rows):
    print("  분류 예시:", [(r.get("C1_NM"), r.get("C2_NM"), r.get("C3_NM"), r.get("ITM_NM"), r.get("UNIT_NM"), r.get("PRD_DE")) for r in rows[:12]], flush=True)


def build(name, words, must, avoid=(), orgs=None, prefer=(), years=10, prds=("M", "Q", "Y"), min_regions=1, tables=(), recent=False):
    print(f"{name} 찾는 중…", flush=True)
    cands = [{"ORG_ID": o, "TBL_ID": t, "TBL_NM": n} for o, t, n in tables]
    found = find(words, must, avoid, orgs, prefer) if words else []
    if recent:  # 최근 3년 안에 갱신된 표만
        y = dt.date.today().year - 3
        found = [t for t in found if str(t.get("END_PRD_DE") or "")[:4].isdigit() and int(str(t["END_PRD_DE"])[:4]) >= y]
    for t in cands + found[:8 if recent else 5]:
        try:
            rows, prd = fetch_any(t, years, prds)
        except Exception as e:  # noqa: BLE001
            print("  실패:", t["TBL_ID"], e, flush=True)
            continue
        if not rows:
            continue
        sample(rows)
        R = regional(rows)
        if not R and min_regions <= 1:
            R = national(rows)
        print(f"  {t['TBL_ID']} {t['TBL_NM']}: {len(rows)}행, 지역 {len(R)}곳, 주기 {prd}", flush=True)
        if len(R) >= min_regions:
            return {"table": t["TBL_NM"], "id": t["TBL_ID"], "org": t.get("ORG_ID"), "prd": prd, "unit": rows[0].get("UNIT_NM", ""), "R": R}
    return None

EMP_TABLES = [("118", "DT_118N_SAUPM75"), ("118", "DT_118N_SAUPM78"), ("118", "DT_118N_SAUPN75"), ("118", "DT_118N_SAUPN78")]
TOTAL_RE = re.compile(r"^(전체|계|합계|총계|소계|전산업|전 산업|전규모|전체규모|규모계|산업계)")


def emp_direct(years=4):
    """고용노동부 사업체노동실태현황(시군구별 8개시·9개도) 표에서 산업·규모 '전체'만 골라 시·군·구 종사자 수를 받습니다."""
    end = dt.date.today().year
    rows = []
    for org, tbl in EMP_TABLES:
        meta = K.get(f"{K.BASE}/statisticsData.do", {"method": "getMeta", "type": "ITM", "orgId": org, "tblId": tbl})
        if not isinstance(meta, list) or not meta:
            print(f"  {tbl} 메타 없음: {str(meta)[:160]}", flush=True)
            continue
        objs = {}
        for m in meta:
            oid = str(m.get("OBJ_ID") or "")
            objs.setdefault(oid, {"sn": int(m.get("OBJ_ID_SN") or 99), "nm": m.get("OBJ_NM"), "it": []})["it"].append(m)
        dims = sorted([(v["sn"], k, v) for k, v in objs.items() if k.upper() not in ("ITEM", "ITM")], key=lambda x: x[0])
        items = next((v["it"] for k, v in objs.items() if k.upper() in ("ITEM", "ITM")), [])
        print(f"  {tbl} 분류: {[(k, v['nm'], len(v['it'])) for _, k, v in dims]} · 항목 {[(i.get('ITM_ID'), i.get('ITM_NM')) for i in items][:8]}", flush=True)
        if not dims:
            continue
        prm = {"method": "getList", "orgId": org, "tblId": tbl, "prdSe": "Y"}
        itm = [i for i in items if "종사자" in str(i.get("ITM_NM")) and not re.search(r"남|여", str(i.get("ITM_NM")))] or items
        prm["itmId"] = "+".join(str(i["ITM_ID"]) for i in itm[:3]) + "+" if itm else "ALL"
        prm["objL1"] = "ALL"
        for n, (_, oid, v) in enumerate(dims[1:], start=2):
            tot = next((i for i in v["it"] if TOTAL_RE.match(str(i.get("ITM_NM") or "").strip())), None) or next((i for i in v["it"] if not i.get("UP_ITM_ID")), v["it"][0])
            prm[f"objL{n}"] = str(tot["ITM_ID"])
        got = []
        for y in range(end - years, end + 1):
            res = K.get(f"{K.BASE}/Param/statisticsParameterData.do", {**prm, "startPrdDe": str(y), "endPrdDe": str(y)})
            if isinstance(res, list):
                got += res
            elif str((res or {}).get("err")) != "30":
                print(f"  {tbl} {y}: {str(res)[:160]}", flush=True)
            time.sleep(0.3)
        print(f"  {tbl}: {len(got)}행", flush=True)
        if got:
            sample(got)
        rows += got
    if not rows:
        return None
    R = regional(rows)
    print(f"  사업체노동실태현황 종사자: 지역 {len(R)}곳", flush=True)
    if len(R) < 100:
        return None
    return {"table": "시군구별 사업체수 및 종사자수 (고용노동부 사업체노동실태현황)", "id": "+".join(t for _, t in EMP_TABLES), "org": "118", "prd": "Y", "unit": "명", "R": R}


def main():
    if not K.KEY:
        print("KOSIS_KEY 가 없어 건너뜁니다.")
        return
    old = json.load(open(OUT, encoding="utf-8")) if os.path.exists(OUT) else {}
    out = {"updated": dt.date.today().isoformat(), "source": "KOSIS 국가통계포털 (한국주택금융공사, 한국은행, 행정안전부, 통계청)"}
    jobs = {
        "hai": dict(words=["주택구입부담지수", "주택구입부담지수 지역별"], must=["구입부담"], prefer=("지역",), years=12, prds=("Q", "M", "Y"), min_regions=5),
        "loan": dict(words=["지역별 가계대출", "예금취급기관 가계대출 지역별", "가계대출 지역"], must=["가계", "대출"], prefer=("지역",), years=10, prds=("M", "Q"), min_regions=5),
        "m2": dict(words=["통화 및 유동성 M2", "M2 광의통화", "광의통화"], must=["M2"], avoid=("구성",), years=12, prds=("M",)),
        "thp": dict(words=["토지거래허가 현황", "토지거래허가", "토지거래 허가 현황"], must=["토지거래"], prefer=("허가", "현황"), years=10, prds=("M", "Y")),
        "frgn": dict(words=["외국인주민 현황 시군구", "지방자치단체 외국인주민 현황", "시군구별 외국인주민"], must=["외국인"], prefer=("시군구", "지방자치단체"), years=8, prds=("Y",), min_regions=50),
        "emp": dict(words=["시군구별 산업별 사업체수 종사자수", "시군구별 사업체수 및 종사자수", "시군구 산업대분류별 사업체수 종사자수", "전국사업체조사 시군구", "시도 산업 사업체구분별 사업체수 종사자수"], must=["종사자"], avoid=("성별", "규모별", "조직형태", "대표자", "연령", "농림어업", "외국인", "제품별", "읍면", "창설", "제조업"), prefer=("시군구", "시·군·구"), years=3, prds=("Y",), min_regions=100, recent=True, tables=[("101", t, "전국사업체조사 시군구") for t in ("DT_1K52C03", "DT_1K52C01", "DT_1K52C02", "DT_1K52D01", "DT_1K52D03")]),
    }
    only = sys.argv[1:]
    for key, job in jobs.items():
        if only and key not in only:
            out[key] = old.get(key)
            continue
        try:
            got = None
            if key == "emp":
                try:
                    got = emp_direct()
                except Exception as e:  # noqa: BLE001
                    print("  emp(고용노동부) 실패:", e, flush=True)
            got = got or build(key, **job)
        except Exception as e:  # noqa: BLE001
            print(f"  {key} 실패: {e}", flush=True)
            got = None
        out[key] = got or old.get(key)
    os.makedirs("hist", exist_ok=True)
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
    print("저장:", {k: (len(v.get("R", {})) if isinstance(v, dict) and "R" in v else None) for k, v in out.items() if k not in ("updated", "source")}, flush=True)


if __name__ == "__main__":
    main()
