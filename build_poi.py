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


def get(url, params, tries=4):
    for a in range(tries):
        try:
            r = requests.get(url, params={**params, "serviceKey": KEY}, timeout=60)
            if r.status_code != 200:
                raise RuntimeError(f"HTTP {r.status_code}: {r.text[:200]}")
            try:
                return r.json()
            except ValueError:
                raise RuntimeError(f"JSON 아님: {r.text[:200]}")
        except Exception as e:  # noqa: BLE001
            print(f"  재시도 {a + 1}/{tries}: {e}", flush=True)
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
        body = (js.get("response") or {}).get("body") or {}
        items = body.get("items") or []
        if isinstance(items, dict):
            items = items.get("item") or []
        total = total or int(body.get("totalCount") or 0)
        if page == 1:
            print(f"  학교 전체 {total}곳 · 예시 {items[:1]}", flush=True)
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
                mid = it.get("indsMclsNm") or ""
                key = "학원" if "학원" in mid or "학원" in (it.get("indsSclsNm") or "") else ("병원·의원" if any(w in mid for w in ("의원", "병원")) else name)
                for k in (reg, reg.split()[0]):
                    out[k][key] += 1
            if not items or page * 1000 >= total:
                break
            page += 1
            time.sleep(0.2)
    return {k: dict(v) for k, v in out.items()}


def main():
    if not KEY:
        print("DATA_GO_KR_KEY 가 없어 건너뜁니다.")
        return
    old = json.load(open(OUT, encoding="utf-8")) if os.path.exists(OUT) else {}
    if old.get("school") and old.get("store") and dt.date.today().weekday() != 6 and "--force" not in sys.argv:
        print("이번 주 자료가 있어 건너뜁니다.")
        return
    out = {"updated": dt.date.today().isoformat(), "source": "공공데이터포털 (전국초중등학교위치표준데이터, 소상공인시장진흥공단 상가(상권)정보)"}
    for key, fn in (("school", schools), ("store", stores)):
        try:
            out[key] = fn()
            print(f"{key}: 지역 {len(out[key])}곳", flush=True)
        except Exception as e:  # noqa: BLE001
            print(f"{key} 실패 (활용신청 승인 전이면 정상): {e}", flush=True)
            out[key] = old.get(key)
    os.makedirs("hist", exist_ok=True)
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, separators=(",", ":"))


if __name__ == "__main__":
    main()
