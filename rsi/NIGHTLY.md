# 밤 점검 절차 (매일 저녁, 한국 시간)

이 문서가 밤 점검의 "두뇌"다. 점검하는 Claude는 이 절차를 따르고, 더 나은 방법을 찾으면 **이 문서·check_site.py·rules.json을 직접 고쳐** `rsi` 브랜치에 커밋하고 CHANGELOG.md에 한 줄 남긴다. (스스로 개선)

## 0. 준비
```
git clone --depth 1 https://github.com/wlgi0907-hash/wlgi-site /home/user/wlgi-site   # 있으면 git -C … pull --ff-only
git clone --depth 1 -b rsi https://github.com/wlgi0907-hash/wlgi-site /home/user/rsi-work  # 있으면 pull
pip install -q playwright   # 브라우저는 /usr/bin/google-chrome 사용(다운로드 불필요)
```

## 1. 저장소 점검 (자동)
`python3 /home/user/rsi-work/rsi/check_site.py --site /home/user/wlgi-site`
→ reports/<날짜>.md·json, issues.json(누적: 처음 본 날, 횟수, 해결 여부), 화면 사진 reports/shots/<날짜>/.
화면 사진(PC·휴대폰 첫 화면)은 직접 눈으로 본다: 깨진 그림, 겹친 글자, 빈 칸.

## 2. 바깥 흐름 점검 (Google Sheets 커넥터로 읽기만)
시트 1aSZaKNwDlyMNCX2P7mECJbTDM_Y1TEaAEmS_fJ_d3JM
- `공개!B2` 날씨 JSON의 updatedAt — 6시간보다 오래되면 주의 (날씨 루틴 멈춤).
- `공개!B3` 소식 JSON의 snapshotAt — 하루보다 오래되면 주의.
- `방문` 탭 마지막 날짜 — 어제 날짜가 없으면 기록장 서버(Apps Script)가 안 돈 것.
- `관찰기록` 탭 마지막 기록 날짜(개인정보는 보고에 쓰지 않음).
- 프로젝트 예약 작업(list_triggers)의 last_run 상태.
- GitHub Pages 배포: `gh api repos/wlgi0907-hash/wlgi-site/commits/main/check-runs` 의 build·deploy가 success인지.
읽은 값을 feeds.json(형식은 check_feeds.py 맨 위 설명)에 담아 `python3 rsi/check_feeds.py feeds.json` → 판정해서 보고서 끝 「바깥 흐름」 절에 붙인다. (12-14부터 자동)
- 날씨 루틴은 '전달 성공'이어도 시트가 안 바뀔 수 있다 → 예약 작업 상태보다 B2 updatedAt을 믿는다.

## 3. 스스로 개선
- 오탐(문제가 아닌데 잡힘) → rules.json에 무시 규칙 추가.
- 사람이 찾은 문제인데 점검이 못 잡았음, 또는 새 유형 → check_site.py에 검사 추가, 어젯밤 판으로 다시 돌려 확인.
- 배운 점은 LEARNINGS.md에.
- 이 모든 변경은 `rsi` 브랜치에만 커밋(라이브 사이트 무관). 커밋 메시지는 한국어.

## 4. 고칠 거리 (승인 필요)
- 라이브 사이트(main)를 바꾸는 수정은 **절대 바로 main에 올리지 않는다.** `rsi-fix/<날짜>-<짧은이름>` 브랜치에 고친 커밋을 만들어 두고, 아침 보고에 "승인하면 반영" 으로 올린다.
- Brent가 「반영해」 하면 그때 main에 합친다.
- 같은 문제가 이미 issues.json에 `waiting_brent: true` 로 표시돼 있으면 다시 제안하지 않고 "대기 중" 한 줄로만.

## 5. 저장
- `rsi` 브랜치에 reports·issues.json·고친 도구를 커밋·푸시.
- /mnt/project-files/rsi/latest.md 와 /mnt/project-files/rsi/shots/ 에 최신 보고와 화면 사진 복사(아침 보고용).

## 아침 보고 형식 (한국어, 80단어 안팎)
새로 생김·해결됨이 0이고 바깥 흐름도 모두 ✅이면 두세 줄로 줄인다("변화 없음, 모두 정상" + 대기 중 수정 한 줄). 같은 내용을 매일 길게 반복하지 않는다.
첫 줄: "밤 점검 결과: 오류 N · 주의 N (새로 N, 해결 N)". 그다음 새로 생긴 것·해결된 것·승인 기다리는 수정. 변함없는 오래된 문제는 한 줄로 묶는다. 보고서 파일 첨부.
