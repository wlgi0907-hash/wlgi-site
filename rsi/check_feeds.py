#!/usr/bin/env python3
"""바깥 흐름(시트·예약 작업·배포) 점검. 커넥터로 읽은 값을 feeds.json에 담아 넘기면 판정해 보고서에 덧붙인다.

feeds.json 예:
{"now": "2026-12-14T21:50",
 "weather_updatedAt": "2026-12-14T17:21", "weather_source": "AccuWeather",
 "news_snapshotAt": "2026-12-14T17:57",
 "visit_last_date": "2026-12-13", "visit_missing": ["2026-12-07"],
 "record_last": "2026-11-28 7:31",
 "deploy": {"build": "success", "deploy": "success"},
 "triggers": {"WLGI 강화 남단 날씨 갱신": "SUCCEEDED"}}
사용: python3 rsi/check_feeds.py feeds.json  → rsi/reports/<날짜>.md·latest.md 끝에 「바깥 흐름」 절 추가
"""
import datetime as dt, json, sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
def T(s):
    """'2026-12-14T17:21', '2026-11-28 7:31', '2026-12-13' 모두 받음."""
    s = s.strip().replace("T", " ")
    d, _, t = s.partition(" ")
    hh, _, mm = (t or "0:0").partition(":")
    return dt.datetime.fromisoformat(d) + dt.timedelta(hours=int(hh or 0), minutes=int(mm[:2] or 0))


def judge(f, rules):
    now = T(f["now"])
    out = []
    def age(key):
        return (now - T(f[key])).total_seconds() / 3600 if f.get(key) else None
    h = age("weather_updatedAt")
    lim = rules.get("weather_stale_h", 3)
    out.append(("🟠" if h is None or h > lim else "✅",
                f"날씨 카드: {f.get('weather_updatedAt','없음')} 갱신 ({f.get('weather_source','?')}, {h:.1f}시간 전)" if h is not None else "날씨 카드: 갱신 시각 없음"))
    h = age("news_snapshotAt")
    out.append(("🟠" if h is None or h > rules.get("news_stale_h", 12) else "✅",
                f"소식 스냅숏: {f.get('news_snapshotAt','없음')} ({h:.1f}시간 전)" if h is not None else "소식 스냅숏: 없음"))
    if f.get("visit_last_date"):
        gap = (now.date() - dt.date.fromisoformat(f["visit_last_date"])).days
        miss = f.get("visit_missing") or []
        out.append(("🟠" if gap > 1 or miss else "✅",
                    f"기록장 서버(방문 집계): 마지막 {f['visit_last_date']}" + (f", 빠진 날 {', '.join(miss)}" if miss else "")))
    if f.get("record_last"):
        days = (now - T(f["record_last"])).days
        out.append(("⚪", f"회원 관찰 기록: 마지막 접수 {f['record_last']} ({days}일 전)"))
    d = f.get("deploy") or {}
    if d:
        ok = all(v == "success" for v in d.values())
        out.append(("✅" if ok else "🔴", "GitHub Pages 배포: " + ", ".join(f"{k} {v}" for k, v in d.items())))
    bad = {k: v for k, v in (f.get("triggers") or {}).items() if v != "SUCCEEDED"}
    if f.get("triggers"):
        out.append(("🟠" if bad else "✅", "예약 작업: " + ("모두 정상 실행" if not bad else ", ".join(f"{k} {v}" for k, v in bad.items()))))
    return out


def track(lines, day):
    """주의·오류 줄을 issues.json에 feed:<항목> 으로 누적(며칠째인지 보이게)."""
    path = HERE / "issues.json"
    state = json.loads(path.read_text("utf-8")) if path.exists() else {}
    seen = set()
    for i, (mark, text) in enumerate(lines):
        key = "feed:" + text.split(":")[0]
        if mark in ("🟠", "🔴"):
            s = state.get(key)
            if s and s.get("status") == "open":
                if s.get("last_seen") != day:
                    s["count"] = s.get("count", 1) + 1
                s.update(last_seen=day, detail=text)
            else:
                state[key] = dict(id=key, level="error" if mark == "🔴" else "warn", title=text.split(":")[0],
                                  detail=text, where="바깥 흐름", first_seen=day, last_seen=day, count=1, status="open")
            seen.add(key)
            lines[i] = (mark, text + f" — {state[key]['count']}일째" if state[key]["count"] > 1 else text)
    for k, s in state.items():
        if k.startswith("feed:") and k not in seen and s.get("status") == "open":
            s.update(status="resolved", resolved_on=day)
    path.write_text(json.dumps(state, ensure_ascii=False, indent=1, sort_keys=True), "utf-8")


def main():
    f = json.loads(Path(sys.argv[1]).read_text("utf-8"))
    rules = json.loads((HERE / "rules.json").read_text("utf-8"))
    lines = judge(f, rules)
    track(lines, f["now"][:10])
    sec = "\n## 바깥 흐름 (시트·배포·예약 작업)\n\n" + "\n".join(f"- {m} {t}" for m, t in lines) + "\n"
    day = f["now"][:10]
    for p in (HERE / "reports" / f"{day}.md", HERE / "reports" / "latest.md"):
        if p.exists():
            s = p.read_text("utf-8").split("\n## 바깥 흐름")[0].rstrip("\n") + "\n"
            p.write_text(s + sec, "utf-8")
    (HERE / "reports" / f"{day}.feeds.json").write_text(json.dumps(f, ensure_ascii=False, indent=1), "utf-8")
    print(sec)


if __name__ == "__main__":
    main()
