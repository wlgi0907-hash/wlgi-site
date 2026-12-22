# 배운 점 (점검이 쌓아 가는 지식)

- 이 클라우드는 wlgi.co.kr·script.google.com에 직접 못 나간다. 그래서 저장소 main(=라이브) + 로컬 서버 + 헤드리스 Chrome으로 점검한다. GitHub Pages 배포가 실패하면 저장소는 멀쩡해도 사이트가 옛 판일 수 있다 → `gh api repos/wlgi0907-hash/wlgi-site/commits/main/check-runs` 로 build·deploy 결과(success)를 본다(pages/builds API는 이 환경에서 막힘).
- 영상(mp4)은 Range 요청이 돼야 재생된다. check_site.py의 RangeHandler가 그것.
- Playwright 요소 스크린샷은 resize를 일으켜 캔버스 크기 버그를 가린다 → page.screenshot(clip) 사용.
- claude.ai/artifact/Qf4… 링크는 주인만 열린다(방문자에겐 안 열림). 「전체 화면 탐조 모드」·바닥글 「실시간 탐조」 링크 — 12-12부터 Brent 결정 대기.
- img/WLGI_올릴파일_1210_모니터링사진_재생버튼/ 는 업로드용으로 만든 사본 폴더가 저장소에 남은 것. 그 안 index.html은 mapdata/를 못 찾는다(방문자가 들어올 일은 거의 없음).
- 외포리 물때(OEPO)는 index.html 안에 있다. 2027-03-31까지. 끝나기 45일 전부터 경고.
- 날씨 루틴은 api.met.no가 이 환경 허용 목록에 없으면 실패한다(프로젝트 설정 → 허용 도메인).
- 회원 기록장: 12-14 확인 — 방문 탭이 12-09~12-13 매일 쌓임 → Apps Script 서버는 돌고 있음(12-07·08만 빠짐). 관찰 기록만 11-28 이후 0건 = 서버 고장보다 기록하는 사람이 없는 것일 가능성.
- 날씨 카드: 12-14 저녁 17:21 이후 갱신 안 됨(루틴은 매시 '성공'). 저녁 공백은 weather-routine 메모와 같은 현상 — MET 차단 + AccuWeather 저녁 시간 부족.
- 12-15: 날씨 카드가 14:21 이후 멈춤(이틀 연속, 오후부터 끊김). 저녁만의 문제가 아님 → 아침 보고에서 Brent에게 허용 도메인(api.met.no) 추가를 다시 권함.
- 12-16: 날씨 카드 19:21 갱신(2.5시간 전, 비) → 정상 범위. 끊김이 날마다 다르다(간헐적).
- 12-17: 날씨 출처가 MET Norway로 돌아옴(21:21, 12시간 예보) → api.met.no 차단이 풀린 듯. 며칠 더 MET면 저녁 공백 문제는 해결로 본다.
- 12-18: MET 이틀째 정상(21:21). 저녁 공백 해결로 본다.
- 첫 화면 3D는 그날(KST) 첫 방문만 나오고 재방문은 사진(localStorage wlgiArtDay). 헤드리스는 매번 첫 방문.
- 날씨 루틴은 12-17부터 새 작업(실행마다 새 세션, 매시 21분)으로 바뀜. 옛 작업은 꺼짐. 점검은 시트 B2 updatedAt만 보면 됨.
