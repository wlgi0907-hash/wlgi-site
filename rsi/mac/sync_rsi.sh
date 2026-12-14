#!/bin/bash
# 맥미니 ~/RSI 폴더에 홈페이지 모든 소스(main)와 점검 기록(rsi 브랜치)을 받아 두고 매일 갱신.
# 처음 한 번: bash sync_rsi.sh   (git 필요: xcode-select --install)
set -e
RSI="${RSI:-$HOME/RSI}"
REPO=https://github.com/wlgi0907-hash/wlgi-site
mkdir -p "$RSI"
if [ -d "$RSI/wlgi-site/.git" ]; then git -C "$RSI/wlgi-site" pull --ff-only; else git clone "$REPO" "$RSI/wlgi-site"; fi
if [ -d "$RSI/rsi/.git" ]; then git -C "$RSI/rsi" pull --ff-only; else git clone -b rsi "$REPO" "$RSI/rsi"; fi
# 원하면 맥미니에서도 직접 점검: CHECK=1 bash sync_rsi.sh  (python3 -m pip install playwright, Google Chrome 필요)
if [ "$CHECK" = "1" ]; then python3 "$RSI/rsi/rsi/check_site.py" --site "$RSI/wlgi-site"; fi
echo "$(date '+%F %T') RSI 갱신 완료" >> "$RSI/sync.log"
