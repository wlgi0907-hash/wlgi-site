# 점검 도구 변경 기록

- 2026-12-14 처음 만듦: 링크·그림 존재, 사이트맵, CNAME, 큰 파일, 비공개 claude.ai 링크, 외포리 물때 만료, 브라우저(JS 오류·404·가로 넘침), PC·휴대폰 화면 사진, 누적 issues.json.
- 2026-12-14 밤: 바깥 흐름 판정을 손 점검에서 코드로(check_feeds.py, rules.json weather_stale_h·news_stale_h). 기록장 서버 판단 바로잡음(LEARNINGS).
- 2026-12-15 밤: 같은 날 다시 돌려도 횟수가 부풀지 않게, 브라우저 없이 돌린 날은 브라우저 문제를 '해결됨'으로 잘못 닫지 않게 고침(check_site.py). 바깥 흐름 문제도 issues.json에 며칠째인지 누적(check_feeds.py). 예약 작업 상태는 실제로 읽었을 때만 표시.
- 2026-12-18 밤: 아침 보고 규칙 — 변화 없는 날은 두세 줄로(NIGHTLY.md). 5일 연속 같은 내용이 길게 반복돼서.
- 2027-01-01: 날씨·소식 카드 모의 점검 추가(rsi/mock_feed.json으로 script.google.com 응답을 흉내 내 PC·폰에서 카드가 그려지는지, 넘치는지 확인). 계기: main ae0f20f 날씨 카드 변경.
