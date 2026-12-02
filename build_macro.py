"""손품협회 시장·경제지표 (hist/macro.json)

미국 세인트루이스 연방준비은행 FRED 공개 자료(인증키 없이 CSV 제공)에서
한국 금리·환율·물가·주택가격 지표를 받아 월 단위로 정리합니다.
받지 못한 지표는 건너뜁니다.
FRED가 GitHub 서버에서 막히면(연속 실패) 나머지는 바로 건너뛰고,
한국 지표는 KOSIS(한국은행·통계청 통계표)에서 대신 받습니다.
"""
import csv
import datetime as dt
import io
import json
import os
from collections import defaultdict

import requests

SERIES = [
    # (FRED id, 이름, 단위, 변환, 설명)
    ("IRSTCB01KRM156N", "한국 기준금리", "%", "avg", "한국은행 기준금리(정책금리) 월평균"),
    ("FEDFUNDS", "미국 기준금리", "%", "avg", "미국 연방기금 실효금리 월평균 — 한미 금리차를 볼 때 함께 보세요"),
    ("IRLTLT01KRM156N", "한국 국고채 10년 금리", "%", "avg", "장기 시장금리. 주택담보대출 고정금리가 이 흐름을 많이 따라가요"),
    ("DEXKOUS", "원/달러 환율", "원", "avg", "일별 환율의 월평균"),
    ("KORCPIALLMINMEI", "소비자물가 상승률", "% (전년 같은 달 대비)", "yoy", "소비자물가지수의 1년 전 대비 변화"),
    ("QKRN628BIS", "한국 주택가격지수 (BIS)", "2010=100", "q", "국제결제은행이 모은 한국 전국 주택가격지수(분기, 명목)"),
    ("QKRR628BIS", "한국 실질 주택가격지수 (BIS)", "2010=100", "q", "물가 상승을 뺀 주택가격지수(분기)"),
    ("SPASTT01KRM661N", "한국 주가지수 (OECD)", "2015=100", "avg", "한국 주식시장 주가지수(OECD 집계). 자산시장 분위기를 볼 때 함께 보세요"),
    ("LRHUTTTTKRM156S", "한국 실업률", "%", "avg", "계절조정 실업률"),
    # 글로벌
    ("DGS10", "미국 국채 10년 금리", "%", "avg", "세계 장기금리의 기준. 한국 시장금리도 많이 따라가요"),
    ("CPIAUCSL", "미국 소비자물가 상승률", "% (전년 같은 달 대비)", "yoy", "미국 물가가 잡혀야 금리 인하가 가능해요"),
    ("SP500", "미국 S&P 500 지수", "포인트", "avg", "미국 대표 주가지수 월평균"),
    ("DTWEXBGS", "달러 인덱스 (광의)", "2006=100", "avg", "달러 강세면 원/달러 환율이 오르는 경우가 많아요"),
    ("DCOILWTICO", "국제 유가 (WTI)", "달러/배럴", "avg", "유가는 물가와 금리에 영향을 줘요"),
    ("CSUSHPINSA", "미국 주택가격지수 (케이스-실러)", "2000.1=100", "avg", "미국 전국 주택가격 흐름"),
]
GLOBAL = {"DGS10", "CPIAUCSL", "SP500", "DTWEXBGS", "DCOILWTICO", "CSUSHPINSA", "FEDFUNDS"}
START = "2010-01-01"


def fetch(sid):
    r = requests.get(f"https://fred.stlouisfed.org/graph/fredgraph.csv?id={sid}&cosd={START}", timeout=20,
                     headers={"User-Agent": "Mozilla/5.0 (sonpum macro)"})
    r.raise_for_status()
    rows = list(csv.reader(io.StringIO(r.text)))
    out = []
    for d, v in rows[1:]:
        try:
            out.append((d, float(v)))
        except ValueError:
            continue
    if not out:
        raise RuntimeError("자료 없음")
    return out


def monthly(rows, how):
    g = defaultdict(list)
    for d, v in rows:
        g[d[:4] + d[5:7]].append(v)
    m = {k: sum(v) / len(v) for k, v in sorted(g.items())}
    if how == "yoy":
        out = {}
        for k, v in m.items():
            prev = str(int(k[:4]) - 1) + k[4:]
            if prev in m and m[prev]:
                out[k] = (v / m[prev] - 1) * 100
        m = out
    if how == "q":  # 분기 첫 달 날짜 → 분기 마지막 달로 표시
        m = {k[:4] + f"{int(k[4:]) + 2:02d}": v for k, v in m.items()}
    return [[k, round(v, 2)] for k, v in sorted(m.items())]


# FRED에서 못 받을 때 KOSIS에서 대신 받는 한국 지표: (id, 이름, 단위, 변환, 설명, 검색 설정, 항목 패턴, 대신하는 FRED id)
KOSIS_KR = [
    ("K_RATE", "한국 기준금리", "%", "avg", "한국은행 기준금리(KOSIS·한국은행)", dict(words=["기준금리", "한국은행 기준금리"], must=["기준금리"], orgs={"301"}), r"기준금리", "IRSTCB01KRM156N"),
    ("K_KTB", "한국 국고채 금리", "%", "avg", "시장금리(KOSIS·한국은행). 주택담보대출 고정금리가 이 흐름을 많이 따라가요", dict(words=["시장금리", "국고채"], must=["금리"], avoid=("대출", "수신", "예금"), orgs={"301"}), r"국고채.*(10|3)년", "IRLTLT01KRM156N"),
    ("K_MORT", "주택담보대출 금리 (신규)", "%", "avg", "예금은행 가중평균 대출금리 중 주택담보대출(KOSIS·한국은행)", dict(words=["예금은행 대출금리 신규취급액", "예금은행 대출금리"], must=["대출금리"], orgs={"301"}), r"주택담보", None),
    ("K_FX", "원/달러 환율", "원", "avg", "월평균 환율(KOSIS·한국은행)", dict(words=["환율", "대원화 환율", "원화의 대미달러"], must=["환율"], orgs={"301"}), r"미국|달러|USD", "DEXKOUS"),
    ("K_CPI", "소비자물가 상승률", "% (전년 같은 달 대비)", "yoy", "소비자물가지수(KOSIS·통계청)의 1년 전 대비 변화", dict(words=["소비자물가지수"], must=["소비자물가지수"], avoid=("품목", "가중치", "지출목적", "특수분류", "기여"), orgs={"101"}), r"총지수|전국", "KORCPIALLMINMEI"),
]


def kosis_series(have):
    try:
        import build_kosis2 as K2
    except Exception as e:  # noqa: BLE001
        print("KOSIS 모듈을 못 불러왔어요:", e, flush=True)
        return []
    if not K2.K.KEY:
        print("KOSIS_KEY 가 없어 KOSIS 대체 지표를 건너뜁니다", flush=True)
        return []
    import re
    out = []
    for sid, name, unit, how, note, job, pat, fred in KOSIS_KR:
        if (fred and fred in have) or sid in have:
            continue
        try:
            got = K2.build(sid, years=16, prds=("M",), recent=True, **job)
        except Exception as e:  # noqa: BLE001
            print(f"  {name} 실패: {e}", flush=True)
            continue
        if not got:
            continue
        R = got["R"]
        reg = R.get("전국") or next(iter(R.values()))
        keys = [k for k in reg if re.search(pat, k)] or list(reg)
        key = sorted(keys, key=len)[0]
        ser = reg[key]
        rows = [(f"{p[:4]}-{p[4:6]}-01", v) for p, v in sorted(ser.items()) if len(str(p)) == 6]
        if len(rows) < 12:
            continue
        pts = monthly(rows, how)
        out.append({"id": sid, "name": name, "unit": unit, "note": note + f" · {got['table']} / {key}", "pts": pts, "g": "kr"})
        print(f"{name}(KOSIS): {len(pts)}개월, 최근 {pts[-1]} ← {got['table']} / {key}", flush=True)
    return out


ECOS_KEY = os.environ.get("ECOS_KEY", "").strip()
ECOS = [  # (id, 이름, 단위, 통계표, 주기, 항목코드, 설명, 대신하는 FRED id)
    ("K_RATE", "한국 기준금리", "%", "722Y001", "M", "0101000", "한국은행 기준금리(한국은행 ECOS)", "IRSTCB01KRM156N"),
    ("K_KTB", "한국 국고채 3년 금리", "%", "721Y001", "M", "5020000", "국고채 3년 월평균(한국은행 ECOS). 주택담보대출 고정금리가 이 흐름을 많이 따라가요", "IRLTLT01KRM156N"),
    ("K_KTB10", "한국 국고채 10년 금리", "%", "721Y001", "M", "5050000", "국고채 10년 월평균(한국은행 ECOS)", None),
    ("K_FX", "원/달러 환율", "원", "731Y004", "M", "0000001", "원/달러 월평균 매매기준율(한국은행 ECOS)", "DEXKOUS"),
]


def ecos_series(have):
    if not ECOS_KEY:
        print("ECOS_KEY 가 없어 한국은행 ECOS 지표를 건너뜁니다", flush=True)
        return []
    out, y0 = [], dt.date.today().year - 16
    for sid, name, unit, stat, cyc, item, note, fred in ECOS:
        if sid in have or (fred and fred in have):
            continue
        url = f"https://ecos.bok.or.kr/api/StatisticSearch/{ECOS_KEY}/json/kr/1/10000/{stat}/{cyc}/{y0}01/{dt.date.today():%Y%m}/{item}"
        try:
            j = requests.get(url, timeout=40).json()
            rows = (j.get("StatisticSearch") or {}).get("row") or []
            if not rows:
                print(f"  {name}(ECOS) 자료 없음: {str(j)[:160]}", flush=True)
                continue
            if stat == "731Y004":  # 같은 항목에 평균·말일 값이 함께 오면 평균만
                avg = [r for r in rows if "평균" in str(r.get("ITEM_NAME2") or "")]
                rows = avg or rows
            pts = [[r["TIME"], round(float(r["DATA_VALUE"]), 2)] for r in rows if r.get("DATA_VALUE") not in (None, "", "-")]
            pts.sort()
            if len(pts) < 12:
                continue
            out.append({"id": sid, "name": name, "unit": unit, "note": note, "pts": pts, "g": "kr"})
            print(f"{name}(ECOS): {len(pts)}개월, 최근 {pts[-1]}", flush=True)
        except Exception as e:  # noqa: BLE001
            print(f"  {name}(ECOS) 실패: {e}", flush=True)
    return out


def fx_frankfurter(have):
    """키 없이 받는 원/달러 환율 (유럽중앙은행 기준환율, frankfurter.app) 월평균."""
    if "K_FX" in have or "DEXKOUS" in have:
        return []
    y0 = dt.date.today().year - 16
    try:
        j = requests.get(f"https://api.frankfurter.app/{y0}-01-01..?from=USD&to=KRW", timeout=60).json()
        rows = [[d, v["KRW"]] for d, v in sorted((j.get("rates") or {}).items()) if v.get("KRW")]
        pts = monthly(rows, "avg")
        if len(pts) < 12:
            return []
        print(f"원/달러 환율(frankfurter): {len(pts)}개월, 최근 {pts[-1]}", flush=True)
        return [{"id": "K_FX", "name": "원/달러 환율", "unit": "원", "note": "월평균 원/달러 환율(유럽중앙은행 기준환율)", "pts": pts, "g": "kr"}]
    except Exception as e:  # noqa: BLE001
        print("  원/달러 환율(frankfurter) 실패:", e, flush=True)
        return []


def main():
    series, fails = [], 0
    for sid, name, unit, how, note in SERIES:
        if fails >= 3 and not series:
            print(f"{name}({sid}) 건너뜀: FRED 연결이 계속 안 돼요", flush=True)
            continue
        try:
            pts = monthly(fetch(sid), how)
            series.append({"id": sid, "name": name, "unit": unit, "note": note, "pts": pts, "g": "global" if sid in GLOBAL else "kr"})
            print(f"{name}: {len(pts)}개월, 최근 {pts[-1]}", flush=True)
        except Exception as e:  # noqa: BLE001
            fails += 1
            print(f"{name}({sid}) 건너뜀: {e}", flush=True)
    series += ecos_series({s["id"] for s in series})
    series += kosis_series({s["id"] for s in series})
    series += fx_frankfurter({s["id"] for s in series})
    if not series:
        print("받은 지표가 없어 macro.json 을 바꾸지 않았습니다")
        return
    os.makedirs("hist", exist_ok=True)
    with open("hist/macro.json", "w", encoding="utf-8") as f:
        json.dump({"updated": dt.date.today().isoformat(), "source": "FRED(미국 세인트루이스 연방준비은행)·OECD·BIS·한국은행 ECOS·KOSIS(통계청)·유럽중앙은행 공개 통계",
                   "series": series}, f, ensure_ascii=False, separators=(",", ":"))


if __name__ == "__main__":
    main()
