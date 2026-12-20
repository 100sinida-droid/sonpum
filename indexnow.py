"""IndexNow 제출 — 빙·네이버·얀덱스 등 IndexNow 참여 검색엔진에 새로 바뀐 페이지를 알려 줍니다.
매일: 허브 페이지(홈·순위·계산기·청약·지역 페이지 등). FULL=1 이면 사이트맵 전체(단지 페이지 포함).
키 파일은 저장소 루트의 {KEY}.txt 로 배포돼 있어야 합니다."""
import json
import os
import re
import sys
import urllib.error
import urllib.request

SITE = "https://sonpum.pages.dev"
KEY = "1ac57f5757e3d59c966e407e0326fd6e"
FULL = os.environ.get("FULL") == "1"


def site_urls():
    """sitemap.xml.js 와 같은 규칙으로 저장소의 data.js 에서 주소 목록을 만듭니다 (사이트에 접속하지 않음)."""
    from urllib.parse import quote
    src = open("data.js", encoding="utf-8").read()
    lines = re.search(r"complexes:\s*`([\s\S]*?)`", src).group(1).strip().split("\n")
    areas = set()
    for l in lines:
        c = l.split("|")
        g = " ".join(w for w in c[2].split(" ") if re.search(r"[시군구]$", w))
        if g:
            areas.add((c[1] + " " + g).replace(" ", "-"))
    q = lambda t: quote(t, safe="")
    hubs = [f"{SITE}/", f"{SITE}/today", f"{SITE}/apt/", f"{SITE}/weekly", f"{SITE}/quiz", f"{SITE}/rank/", f"{SITE}/calc/", f"{SITE}/cheongyak/"]
    hubs += [f"{SITE}/apt/area/{q(a)}" for a in sorted(areas)]
    sd = ["서울", "경기", "인천", "부산", "대구", "광주", "대전", "울산", "세종", "강원", "충북", "충남", "전북", "전남", "경북", "경남", "제주"]
    for m in ["상승률", "하락률", "거래량", "평당가"]:
        hubs.append(f"{SITE}/rank/{q(m)}")
        hubs += [f"{SITE}/rank/{q(m)}/{q(s)}" for s in sd]
    hubs += [f"{SITE}/calc/{q(c)}" for c in ["취득세-계산기", "중개수수료-계산기", "대출이자-계산기", "평수-계산기"]]
    hubs += [f"{SITE}/cheongyak/{q(c)}" for c in ["일정", "경쟁률", "줍줍", "입주"]]
    return hubs, [f"{SITE}/apt/{i}" for i in range(len(lines))]


def main():
    hubs, apts = site_urls()
    urls = hubs + (apts if FULL else [])
    print(f"제출할 주소 {len(urls):,}개", flush=True)
    ok = True
    for i in range(0, len(urls), 9000):
        body = json.dumps({"host": "sonpum.pages.dev", "key": KEY, "keyLocation": f"{SITE}/{KEY}.txt", "urlList": urls[i:i + 9000]}).encode("utf-8")
        req = urllib.request.Request("https://api.indexnow.org/indexnow", data=body, headers={"Content-Type": "application/json; charset=utf-8"})
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                print(f"  {i // 9000 + 1}번째 묶음: HTTP {r.status}", flush=True)
        except urllib.error.HTTPError as e:
            print(f"  {i // 9000 + 1}번째 묶음 실패: HTTP {e.code} {e.read()[:200]!r}", flush=True)
            ok = ok and e.code in (200, 202)
    if not ok:
        sys.exit(1)


if __name__ == "__main__":
    main()
