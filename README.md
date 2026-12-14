# WLGI RSI — 홈페이지 밤 점검과 스스로 개선 기록

이 `rsi` 브랜치는 wlgi.co.kr 라이브 사이트(main)와 따로 있어서, 여기 커밋해도 홈페이지는 바뀌지 않습니다.

- `rsi/check_site.py` — 점검 프로그램 (`python3 rsi/check_site.py --site <wlgi-site 폴더>`)
- `rsi/rules.json` — 점검 규칙(점검이 스스로 고쳐 나감)
- `rsi/NIGHTLY.md` — 밤 점검 절차, `rsi/LEARNINGS.md` — 배운 점, `rsi/CHANGELOG.md` — 도구 변경 기록
- `rsi/issues.json` — 문제별 누적 상태, `rsi/reports/` — 날짜별 보고서

## 맥미니 RSI 폴더에 받기
터미널에서 한 번:
```
mkdir -p ~/RSI && cd ~/RSI && git clone -b rsi https://github.com/wlgi0907-hash/wlgi-site rsi && bash rsi/rsi/mac/sync_rsi.sh
```
→ `~/RSI/wlgi-site`(홈페이지 전체 소스)와 `~/RSI/rsi`(점검 기록)가 생깁니다. 매일 자동 갱신은 `rsi/mac/kr.wlgi.rsi.plist` 안내대로 설치.
