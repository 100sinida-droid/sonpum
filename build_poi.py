"""손품협회 생활 인프라(hist/poi.json) — 학교·학원·병원·상가 수 (시·군·구별)

  - school : 전국초중등학교위치표준데이터 (공공데이터포털 표준데이터)
  - store  : 소상공인시장진흥공단 상가(상권)정보 — 교육(학원), 보건의료(병원·의원), 전체 업소 수
둘 다 공공데이터포털에서 「활용신청」을 해야 받을 수 있어요(인증키는 DATA_GO_KR_KEY 그대로).
일주일에 한 번(일요일) 또는 자료가 없을 때만 새로 받습니다.

실행: DATA_GO_KR_KEY=인증키 python build_poi.py [--force]
"""
import datetime as dt
import json
import os
import sys
import time
from collections import defaultdict

import requests

from regions import split_sgg, region_of

KEY = os.environ.get("DATA_GO_KR_KEY", "").strip()
OUT = "hist/poi.json"


def get(url, params, tries=4, timeout=60):
    for a in range(tries):
        try:
            r = requests.get(url, params={**params, "serviceKey": KEY}, timeout=timeout)
            if r.status_code != 200:
                raise RuntimeError(f"HTTP {r.status_code}: {r.text[:200]}")
            try:
                return r.json()
            except ValueError:
                raise RuntimeError(f"JSON 아님: {r.text[:200]}")
        except Exception as e:  # noqa: BLE001
            print(f"  재시도 {a + 1}/{tries}: {e}", flush=True)
            if a + 1 < tries:
                time.sleep(5 * (a + 1))
    raise RuntimeError("받지 못했습니다")


def reg_from(addr):
    """'서울특별시 강남구 …' 같은 주소에서 '서울 강남구'."""
    if not addr:
        return None
    w = addr.split()
    # 시·군·구 다음 낱말까지만 써도 충분
    return region_of(" ".join(w[:4]))


def schools():
    url = "http://api.data.go.kr/openapi/tn_pubr_public_elesch_mskul_lc_api"
    out = defaultdict(lambda: defaultdict(int))
    page, total = 1, None
    while True:
        js = get(url, {"pageNo": page, "numOfRows": 1000, "type": "json"})
        body = (js.get("response") or {}).get("body") or js.get("body") or {}
        items = body.get("items") or []
        if isinstance(items, dict):
            items = items.get("item") or []
        total = total or int(body.get("totalCount") or 0)
        if page == 1:
            print(f"  학교 전체 {total}곳 · 예시 {items[:1]}", flush=True)
            if not total:
                raise RuntimeError(f"학교 자료가 비어 있어요: {str(js)[:300]}")
        for it in items:
            if str(it.get("operSttus", "운영")).strip() not in ("운영", ""):
                continue
            reg = reg_from(it.get("rdnmadr") or it.get("lnmadr"))
            lvl = it.get("schoolSe") or it.get("schulKndNm") or "기타"
            if reg:
                out[reg][lvl] += 1
                out[reg.split()[0]][lvl] += 1
        if not items or page * 1000 >= total:
            break
        page += 1
        time.sleep(0.3)
    return {k: dict(v) for k, v in out.items()}


SBASE = "https://apis.data.go.kr/B553077/api/open/sdsc2"
SGG_CD = {}


def store_codes():
    js = get(f"{SBASE}/largeUpjongList", {"type": "json"})
    items = ((js.get("body") or {}).get("items")) or []
    print("  상가 업종 대분류:", [(i.get("indsLclsCd"), i.get("indsLclsNm")) for i in items], flush=True)
    return {i.get("indsLclsNm"): i.get("indsLclsCd") for i in items}


def stores():
    codes = store_codes()
    want = {k: v for k, v in codes.items() if any(w in (k or "") for w in ("교육", "보건", "의료"))}
    out = defaultdict(lambda: defaultdict(int))
    for name, code in want.items():
        page, total = 1, None
        while True:
            js = get(f"{SBASE}/storeListInUpjong", {"divId": "indsLclsCd", "key": code, "numOfRows": 1000, "pageNo": page, "type": "json"})
            body = js.get("body") or {}
            items = body.get("items") or []
            total = total or int(body.get("totalCount") or 0)
            if page == 1:
                print(f"  {name}: {total}곳", flush=True)
            for it in items:
                reg = region_of(f"{it.get('ctprvnNm', '')} {it.get('signguNm', '')}")
                if not reg:
                    continue
                if it.get("signguCd"):
                    SGG_CD[str(it["signguCd"])] = reg
                mid = it.get("indsMclsNm") or ""
                key = "학원" if "학원" in mid or "학원" in (it.get("indsSclsNm") or "") else ("병원·의원" if any(w in mid for w in ("의원", "병원")) else name)
                for k in (reg, reg.split()[0]):
                    out[k][key] += 1
            if not items or page * 1000 >= total:
                break
            page += 1
            time.sleep(0.2)
    # 시·군·구별 전체 업소 수와 음식점·소매 수: 한 건만 물어보고 전체 건수(totalCount)만 읽습니다
    lcls = {"전체": None}
    for nm, cd in codes.items():
        if nm and ("음식" in nm or nm == "소매"):
            lcls[nm] = cd
    print(f"  시·군·구 코드 {len(SGG_CD)}개 · 업소 수 집계 {list(lcls)}", flush=True)
    fails, t0 = 0, time.time()
    try:  # 지난번에 '전체' 업소 수를 못 받은 지역부터 셉니다 (몇 번 돌면 전국이 채워져요)
        _old = (json.load(open(OUT, encoding="utf-8")).get("store") or {})
    except Exception:  # noqa: BLE001
        _old = {}
    order = sorted(SGG_CD.items(), key=lambda kv: (("전체" in (_old.get(kv[1]) or {})), kv[0]))
    print(f"  업소 수 아직 없는 지역 {sum(1 for _, r in order if '전체' not in (_old.get(r) or {}))}곳부터", flush=True)
    for cd, reg in order:
        if fails >= 25 or time.time() - t0 > 40 * 60:
            print(f"  업소 수 집계 중단 (연속 실패 {fails}번 또는 40분 넘음)", flush=True)
            break
        for nm, lc in lcls.items():
            prm = {"divId": "signguCd", "key": cd, "numOfRows": 1, "pageNo": 1, "type": "json"}
            if lc:
                prm["indsLclsCd"] = lc
            try:
                time.sleep(0.5)
                js = get(f"{SBASE}/storeListInDong", prm, tries=2, timeout=25)
                n = int((js.get("body") or {}).get("totalCount") or 0)
                fails = 0
            except Exception as e:  # noqa: BLE001
                fails += 1
                print(f"  {reg} {nm} 건수 실패: {e}", flush=True)
                continue
            key = "전체" if nm == "전체" else ("음식점" if "음식" in nm else nm)
            for k in (reg, reg.split()[0]):
                out[k][key] += n
            time.sleep(0.12)
    return {k: dict(v) for k, v in out.items()}


def facilities():
    """기피시설: 보건복지부 전국 화장시설·봉안시설 현황 (시·군·구별 곳 수와 이름)."""
    import re as _re
    out = defaultdict(lambda: {"화장시설": 0, "봉안시설": 0, "list": []})
    ok = 0
    for kind, paths in (("화장시설", ("ODMS_DATA_05_1/callData05_1Api", "ODMS_DATA_05/callData05Api")), ("봉안시설", ("ODMS_DATA_07_1/callData07_1Api", "ODMS_DATA_07/callData07Api"))):
      for path in paths:
        page, got = 1, 0
        while page <= 30:
            try:
                r = requests.get(f"https://apis.data.go.kr/1352000/{path}", params={"serviceKey": KEY, "pageNo": page, "numOfRows": 500, "apiType": "JSON"}, timeout=60)
                txt = r.text
            except Exception as e:  # noqa: BLE001
                print(f"  {kind} 실패: {e}", flush=True)
                break
            items = []
            try:
                js = json.loads(txt)
                body = js.get("body") or (js.get("response") or {}).get("body") or js
                it = body.get("items") or js.get("items") or js.get("data") or []
                if isinstance(it, dict):
                    it = it.get("item") or []
                items = it if isinstance(it, list) else [it]
            except ValueError:
                for blk in _re.findall(r"<item>(.*?)</item>", txt, _re.S):
                    items.append({m[0]: m[1] for m in _re.findall(r"<(\w+)>([^<]*)</\1>", blk)})
            if page == 1:
                print(f"  {kind}: 첫 쪽 {len(items)}곳 · {txt[:160] if not items else items[:1]}", flush=True)
            if not items:
                break
            for it in items:
                sd = it.get("ctpv") or it.get("ctpvNm") or it.get("sido") or it.get("ctprvnNm") or ""
                adr = next((str(it[k]) for k in ("addr", "rdnmadr", "lnmadr", "roadAddr", "address", "adres", "lctn", "fcltAddr") if it.get(k) and str(it[k]) != "null"), "")
                reg = region_of(f"{sd} {it.get('sigungu', '')}".strip()) or reg_from(adr) or region_of(str(it.get("sigungu") or ""))
                if not reg and got == 0 and page == 1:
                    print(f"  {kind} 지역 못 찾음 예시: {dict(list(it.items())[:25])}", flush=True)
                if not reg:
                    continue
                got += 1
                for k in (reg, reg.split()[0]):
                    out[k][kind] += 1
                if len(out[reg]["list"]) < 12:
                    out[reg]["list"].append(f"{kind[:2]}·{str(it.get('fcltNm') or it.get('fcltyNm') or it.get('fcltNmKr') or it.get('instNm') or '').strip()}")
            if len(items) < 500:
                break
            page += 1
        print(f"  {kind} {got}곳", flush=True)
        ok += got
        if got:
            break
    if not ok:
        raise RuntimeError("기피시설 자료를 받지 못했어요")
    return {k: v for k, v in out.items()}


def main():
    if not KEY:
        print("DATA_GO_KR_KEY 가 없어 건너뜁니다.")
        return
    old = json.load(open(OUT, encoding="utf-8")) if os.path.exists(OUT) else {}
    full = old.get("school") and old.get("store") and old.get("avoid") and sum("전체" in v for v in (old.get("store") or {}).values()) >= 0.95 * len(old.get("store") or {1: 1})  # 업소 수가 거의 다 차야 이번 주는 건너뜀
    if full and dt.date.today().weekday() != 6 and "--force" not in sys.argv:
        print("이번 주 자료가 있어 건너뜁니다.")
        return
    out = {"updated": dt.date.today().isoformat(), "source": "공공데이터포털 (전국초중등학교위치표준데이터, 소상공인시장진흥공단 상가(상권)정보, 보건복지부 화장·봉안시설 현황)"}
    for key, fn in (("school", schools), ("store", stores), ("avoid", facilities)):
        try:
            out[key] = fn()
            if not out[key]:
                raise RuntimeError("빈 결과")
            if key == "store" and old.get("store"):  # 이번에 못 센 지역은 지난번 값을 이어 씁니다
                for reg, v in old["store"].items():
                    cur = out[key].setdefault(reg, {})
                    for k2, n2 in v.items():
                        cur.setdefault(k2, n2)
            print(f"{key}: 지역 {len(out[key])}곳", flush=True)
        except Exception as e:  # noqa: BLE001
            print(f"{key} 실패 (활용신청 승인 전이면 정상): {e}", flush=True)
            out[key] = old.get(key)
    os.makedirs("hist", exist_ok=True)
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, separators=(",", ":"))


if __name__ == "__main__":
    main()
