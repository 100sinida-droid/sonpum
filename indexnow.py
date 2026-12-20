"""IndexNow 제출 — 빙·네이버·얀덱스 등 IndexNow 참여 검색엔진에 새로 바뀐 페이지를 알려 줍니다.
매일: 허브 페이지(홈·순위·계산기·청약·지역 페이지 등). FULL=1 이면 사이트맵 전체(단지 페이지 포함).
키 파일은 저장소 루트의 {KEY}.txt 로 배포돼 있어야 합니다."""
import json
import os
import re
import sys
import urllib.request

SITE = "https://sonpum.pages.dev"
KEY = "1ac57f5757e3d59c966e407e0326fd6e"
FULL = os.environ.get("FULL") == "1"


def main():
    xml = urllib.request.urlopen(SITE + "/sitemap.xml", timeout=60).read().decode("utf-8")
    urls = re.findall(r"<loc>([^<]+)</loc>", xml)
    if not FULL:
        urls = [u for u in urls if not re.search(r"/apt/\d+$", u)]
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
