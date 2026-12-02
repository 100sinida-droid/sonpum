"""압축본(.gz) 만들기 — 사이트가 처음 접속 때 받는 양을 줄이려고, 큰 자료 파일 옆에 gzip 본을 둡니다.

실행: python make_gz.py data.js "hist/*.json" "hist/cx/*.json"
같은 내용이면 파일을 다시 쓰지 않아 git 변경이 생기지 않습니다.
"""
import glob
import gzip
import os
import sys


def main():
    n = 0
    for pat in sys.argv[1:]:
        for src in sorted(glob.glob(pat)):
            if src.endswith(".gz") or not os.path.isfile(src):
                continue
            raw = open(src, "rb").read()
            data = gzip.compress(raw, compresslevel=9, mtime=0)
            dst = src + ".gz"
            if os.path.exists(dst) and open(dst, "rb").read() == data:
                continue
            with open(dst, "wb") as f:
                f.write(data)
            n += 1
            print(f"{src}: {len(raw):,} → {len(data):,} 바이트", flush=True)
    print(f"압축본 {n}개 갱신")


if __name__ == "__main__":
    main()
