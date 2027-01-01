#!/usr/bin/env python3
"""WLGI 홈페이지(wlgi.co.kr) 밤 점검.

사용: python3 rsi/check_site.py --site <wlgi-site 저장소> [--no-browser] [--date YYYY-MM-DD]
결과: rsi/reports/<날짜>.md, rsi/reports/<날짜>.json, rsi/issues.json(누적 상태), rsi/reports/shots/<날짜>/*.png
라이브 사이트는 바꾸지 않는다. 저장소 파일을 읽고, 로컬 서버 + 헤드리스 Chrome으로 화면을 연다.
"""
import argparse, unicodedata, datetime as dt, functools, html.parser, http.server, json, os, re, socketserver, sys, threading, urllib.parse
from pathlib import Path

HERE = Path(__file__).resolve().parent
KST = dt.timezone(dt.timedelta(hours=9))


class Issue(dict):
    def __init__(self, id, level, title, detail="", where=""):
        super().__init__(id=id, level=level, title=title, detail=detail, where=where)


class Refs(html.parser.HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.refs, self.title, self.meta, self.lang, self._in_title = [], "", {}, "", False

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "html":
            self.lang = a.get("lang", "")
        if tag == "title":
            self._in_title = True
        if tag == "meta" and a.get("name"):
            self.meta[a["name"].lower()] = a.get("content", "")
        for k in ("href", "src", "poster"):
            if a.get(k) and not (tag == "a" and k == "href" and a.get(k, "").startswith("#")):
                self.refs.append((tag, k, a[k].strip()))
        if a.get("srcset"):
            for part in a["srcset"].split(","):
                if part.strip():
                    self.refs.append((tag, "srcset", part.strip().split()[0]))

    def handle_endtag(self, tag):
        if tag == "title":
            self._in_title = False

    def handle_data(self, d):
        if self._in_title:
            self.title += d


def resolve(site, page, ref, host):
    """저장소 안의 대상 파일 경로를 돌려준다. 외부 주소면 None."""
    u = urllib.parse.urlsplit(ref)
    if u.scheme in ("http", "https"):
        if u.netloc.lower() not in (host, "www." + host):
            return None
        path = u.path
    elif u.scheme or ref.startswith("//"):
        return None
    else:
        path = u.path
    path = urllib.parse.unquote(path)
    if not path:
        return None
    base = site if path.startswith("/") else (site / page).parent
    t = (base / path.lstrip("/")).resolve() if path.startswith("/") else (base / path).resolve()
    if path.endswith("/") or t.is_dir():
        t = t / "index.html"
    return t


def static_checks(site, rules):
    issues, pages = [], []
    skip = set(rules["skip_dirs"])
    ign = [re.compile(p) for p in rules["ignore_link_patterns"]]
    priv = [re.compile(p) for p in rules["private_link_patterns"]]
    for p in sorted(site.rglob("*.html")):
        rel = p.relative_to(site)
        if rel.parts[0] in skip:
            continue
        pages.append(str(rel))
        txt = p.read_text("utf-8", errors="replace")
        r = Refs()
        try:
            r.feed(txt)
        except Exception as e:  # 깨진 HTML
            issues.append(Issue(f"parse:{rel}", "warn", "HTML을 읽다 오류", str(e), str(rel)))
        if not r.title.strip():
            issues.append(Issue(f"notitle:{rel}", "info", "페이지 제목(<title>) 없음", "", str(rel)))
        if "viewport" not in r.meta:
            issues.append(Issue(f"noviewport:{rel}", "info", "휴대폰 화면 설정(meta viewport) 없음", "", str(rel)))
        missing = {}
        for tag, attr, ref in r.refs:
            if any(x.search(ref) for x in ign):
                continue
            if any(x.search(ref) for x in priv):
                issues.append(Issue(f"private:{rel}:{ref}", "warn", "방문자가 열 수 없는 claude.ai 비공개 링크", ref, str(rel)))
                continue
            t = resolve(site, rel, ref, rules["site_host"])
            if t is None:
                continue
            if not t.exists() and not (t.with_suffix(".html")).exists():
                missing[ref] = tag
        for ref, tag in missing.items():
            issues.append(Issue(f"missing:{rel}:{ref}", "error", "없는 파일을 가리키는 링크·그림", f"<{tag}> {ref}", str(rel)))
    # sitemap
    sm = site / "sitemap.xml"
    if sm.exists():
        for loc in re.findall(r"<loc>(.*?)</loc>", sm.read_text("utf-8")):
            t = resolve(site, Path("index.html"), loc, rules["site_host"])
            if t and not t.exists():
                issues.append(Issue(f"sitemap:{loc}", "warn", "사이트맵에 있는데 파일이 없음", loc, "sitemap.xml"))
    else:
        issues.append(Issue("sitemap:none", "info", "sitemap.xml 없음"))
    if not (site / "CNAME").exists() or rules["site_host"] not in (site / "CNAME").read_text():
        issues.append(Issue("cname", "error", "CNAME 파일이 없거나 도메인이 다름", "", "CNAME"))
    # 큰 파일
    lim = rules["big_file_mb"] * 1024 * 1024
    for f in site.rglob("*"):
        if f.is_file() and f.relative_to(site).parts[0] not in skip and f.stat().st_size > lim:
            issues.append(Issue(f"big:{f.relative_to(site)}", "info", f"{rules['big_file_mb']}MB 넘는 파일(휴대폰에서 느림)",
                                f"{f.stat().st_size/1048576:.1f}MB", str(f.relative_to(site))))
    return pages, issues


def data_checks(site, rules, today):
    issues = []
    idx = (site / "index.html").read_text("utf-8", errors="replace")
    # 외포리 물때 자료가 언제까지 있는가
    m = re.search(r"OEPO\s*=\s*\{", idx)
    dates = re.findall(r'"(20\d\d-\d\d-\d\d)"\s*:', idx[m.start():m.start() + 400000]) if m else []
    if not dates:
        issues.append(Issue("tide:none", "warn", "외포리 물때(OEPO) 자료를 찾지 못함", "", "index.html"))
    else:
        last = max(dates)
        left = (dt.date.fromisoformat(last) - today).days
        if left < rules["tide_warn_days"]:
            issues.append(Issue("tide:expiring", "warn" if left >= 0 else "error",
                                f"외포리 물때 자료가 {last}에 끝남 ({left}일 남음)", "조류 지도·프로그램 카드가 근사값으로 바뀜", "index.html"))
    return issues


class RangeHandler(http.server.SimpleHTTPRequestHandler):
    """영상 재생에 필요한 Range 요청을 지원하는 정적 서버."""
    def log_message(self, *a):
        pass

    def send_head(self):
        rng = self.headers.get("Range")
        path = self.translate_path(self.path)
        if not rng or not os.path.isfile(path):
            return super().send_head()
        size = os.path.getsize(path)
        m = re.match(r"bytes=(\d*)-(\d*)", rng)
        start = int(m.group(1) or 0)
        end = int(m.group(2)) if m.group(2) else size - 1
        end = min(end, size - 1)
        f = open(path, "rb")
        f.seek(start)
        self.send_response(206)
        self.send_header("Content-Type", self.guess_type(path))
        self.send_header("Content-Range", f"bytes {start}-{end}/{size}")
        self.send_header("Content-Length", str(end - start + 1))
        self.send_header("Accept-Ranges", "bytes")
        self.end_headers()
        self._remaining = end - start + 1
        return f

    def copyfile(self, src, dst):
        n = getattr(self, "_remaining", None)
        if n is None:
            return super().copyfile(src, dst)
        while n > 0:
            b = src.read(min(65536, n))
            if not b:
                break
            dst.write(b)
            n -= len(b)


def browser_checks(site, pages, rules, shotdir):
    from playwright.sync_api import sync_playwright
    issues = []
    socketserver.TCPServer.allow_reuse_address = True
    srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(RangeHandler, directory=str(site)))
    port = srv.server_address[1]
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    base = f"http://127.0.0.1:{port}/"
    ign = rules["browser_ignore_console"]
    exe = next((c for c in [os.environ.get("CHROME"), "/usr/bin/google-chrome",
                            "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"] if c and os.path.exists(c)), None)
    with sync_playwright() as pw:
        b = pw.chromium.launch(executable_path=exe, args=["--no-sandbox", "--use-gl=swiftshader", "--enable-unsafe-swiftshader"])
        for page_rel in pages:
            ctx = b.new_context(viewport={"width": 1440, "height": 900})
            pg = ctx.new_page()
            errs, bad = [], []
            pg.route("**/*", lambda r: r.continue_() if r.request.url.startswith(base) else r.abort())
            pg.on("pageerror", lambda e: errs.append("JS 오류: " + str(e)[:200]))
            pg.on("console", lambda m: m.type == "error" and not any(x in m.text for x in ign) and errs.append("콘솔: " + m.text[:200]))
            pg.on("response", lambda r: r.url.startswith(base) and r.status >= 400 and bad.append(f"{r.status} {unicodedata.normalize('NFC', urllib.parse.unquote(r.url[len(base)-1:]))}"))
            url = base + urllib.parse.quote(page_rel)
            try:
                pg.goto(url, wait_until="load", timeout=30000)
                pg.wait_for_timeout(rules["browser_wait_ms"])
            except Exception as e:
                issues.append(Issue(f"load:{page_rel}", "error", "페이지가 열리지 않음", str(e)[:200], page_rel))
            for e in sorted(set(errs)):
                issues.append(Issue(f"js:{page_rel}:{e[:80]}", "warn", "브라우저 오류", e, page_rel))
            for r in sorted(set(bad)):
                issues.append(Issue(f"http:{page_rel}:{r}", "error", "불러오지 못한 파일", r, page_rel))
            ctx.close()
        # 날씨·소식 카드: Apps Script 응답을 흉내 내어 실제로 그려지는지 본다(이 환경은 script.google.com에 못 나감)
        issues += feed_card_check(b, base, rules)
        # 화면 사진: PC·휴대폰
        shotdir.mkdir(parents=True, exist_ok=True)
        for name, (w, h) in rules["viewports"].items():
            for page_rel in rules["screenshot_pages"]:
                if not (site / page_rel).exists():
                    continue
                ctx = b.new_context(viewport={"width": w, "height": h}, is_mobile=(name == "phone"), has_touch=(name == "phone"))
                pg = ctx.new_page()
                pg.route("**/*", lambda r: r.continue_() if r.request.url.startswith(base) else r.abort())
                try:
                    pg.goto(base + urllib.parse.quote(page_rel), wait_until="load", timeout=30000)
                    pg.wait_for_timeout(rules["browser_wait_ms"])
                    overflow = pg.evaluate("document.documentElement.scrollWidth - window.innerWidth")
                    if overflow > 4:
                        issues.append(Issue(f"overflow:{name}:{page_rel}", "warn", f"{name} 화면에서 가로로 넘침 ({overflow}px)", "", page_rel))
                    pg.screenshot(path=str(shotdir / f"{name}_{page_rel.replace('/', '_')}.png"))
                except Exception as e:
                    issues.append(Issue(f"shot:{name}:{page_rel}", "info", "화면 사진 실패", str(e)[:150], page_rel))
                ctx.close()
        b.close()
    srv.shutdown()
    return issues


BROWSER_KINDS = {"card", "js", "http", "load", "overflow", "shot", "browser"}


def mock_feed():
    """rsi/mock_feed.json(밤 점검이 시트 공개!B2·B3로 갱신)을 읽어 날씨 시각을 지금으로 맞춘다."""
    p = HERE / "mock_feed.json"
    j = json.loads(p.read_text("utf-8")) if p.exists() else {}
    w = j.get("weather") or {"place": "강화 남단(화도면)", "source": "시험", "now": {"t": 1, "feels": -2, "cond": "맑음",
                                "wdir": "북서", "wms": 5, "pop": 0, "hum": 60}, "hourly": [{"h": "22", "t": 0, "cond": "맑음", "wdir": "북서", "wms": 5, "pop": 0}]}
    w["updatedAt"] = dt.datetime.now(KST).strftime("%Y-%m-%dT%H:%M")
    return {"weather": w, "news": j.get("news") or {"items": []}}


CARD_INFO = []


def feed_card_check(b, base, rules):
    issues = []
    body = json.dumps(mock_feed(), ensure_ascii=False)
    for name, (w, h) in rules["viewports"].items():
        ctx = b.new_context(viewport={"width": w, "height": h}, is_mobile=(name == "phone"))
        pg = ctx.new_page()
        errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)[:200]))
        def route(r):
            u = r.request.url
            if u.startswith(base):
                return r.continue_()
            if "script.google.com" in u and "feed=1" in u:
                return r.fulfill(status=200, content_type="application/json", body=body)
            return r.abort()
        pg.route("**/*", route)
        try:
            pg.goto(base, wait_until="load", timeout=30000)
            pg.wait_for_timeout(rules["browser_wait_ms"])
            info = pg.evaluate("""()=>{const t=document.getElementById('dashTide');const wx=t&&t.querySelector('.wx');
              const r=wx?wx.getBoundingClientRect():null;
              return {wx:!!wx, text:wx?wx.innerText.slice(0,200):'', w:r?r.width:0, over:wx?wx.scrollWidth-wx.clientWidth:0,
                      news:document.querySelectorAll('.dnews li').length}}""")
            CARD_INFO.append(f"{name}: 날씨 카드 {'있음' if info['wx'] else '없음'}, 넘침 {info['over']}px, 소식 {info['news']}줄")
            if not info["wx"]:
                issues.append(Issue(f"card:wx:{name}", "error", f"{name} 화면에서 날씨 카드가 안 그려짐", "", "index.html"))
            elif info["over"] > 4:
                issues.append(Issue(f"card:wxover:{name}", "warn", f"{name} 화면에서 날씨 카드 내용이 넘침 ({info['over']}px)", "", "index.html"))
            if mock_feed()["news"]["items"] and info["news"] == 0:
                issues.append(Issue(f"card:news:{name}", "error", f"{name} 화면에서 최신 소식 목록이 안 그려짐", "", "index.html"))
            for e in errs:
                issues.append(Issue(f"card:js:{name}:{e[:60]}", "warn", "날씨·소식 카드 그릴 때 브라우저 오류", e, "index.html"))
        except Exception as e:
            issues.append(Issue(f"card:load:{name}", "info", "날씨·소식 카드 점검 실패", str(e)[:150], "index.html"))
        ctx.close()
    return issues


def update_state(issues, today, no_browser=False):
    path = HERE / "issues.json"
    state = json.loads(path.read_text("utf-8")) if path.exists() else {}
    seen = set()
    for i in issues:
        s = state.get(i["id"])
        if s and s.get("status") != "resolved":
            if s.get("last_seen") != str(today):  # 같은 날 다시 돌려도 횟수는 하루 한 번만
                s["count"] = s.get("count", 1) + 1
            s.update(last_seen=str(today), level=i["level"], detail=i["detail"])
            i["new"] = False
        else:
            state[i["id"]] = dict(i, first_seen=str(today), last_seen=str(today), count=1, status="open",
                                  **({"reopened": True} if s else {}))
            i["new"] = True
        seen.add(i["id"])
    resolved = []
    for k, s in state.items():
        if k not in seen and s.get("status") == "open" and not k.startswith("feed:") \
                and not (no_browser and k.split(":")[0] in BROWSER_KINDS):
            s.update(status="resolved", resolved_on=str(today))
            resolved.append(s)
    path.write_text(json.dumps(state, ensure_ascii=False, indent=1, sort_keys=True), "utf-8")
    return resolved


def report(today, commit, pages, issues, resolved, browser_ok):
    LV = {"error": "🔴 오류", "warn": "🟠 주의", "info": "⚪ 참고"}
    cnt = {k: sum(1 for i in issues if i["level"] == k) for k in LV}
    new = [i for i in issues if i.get("new")]
    out = [f"# WLGI 홈페이지 밤 점검 {today}", "",
           f"- 점검한 판: main `{commit}` · 페이지 {len(pages)}개 · 브라우저 점검 {'함' if browser_ok else '못 함'}",
           f"- 결과: 오류 {cnt['error']} · 주의 {cnt['warn']} · 참고 {cnt['info']} · 새로 생김 {len(new)} · 해결됨 {len(resolved)}"]
    if CARD_INFO:
        out += ["- 날씨·소식 카드(시험 자료로 그려 봄): " + " / ".join(CARD_INFO)]
    out += [""]
    for lv in LV:
        items = [i for i in issues if i["level"] == lv]
        if not items or lv == "info" and len(items) > 30:
            if items:
                out += [f"## {LV[lv]} ({len(items)}건, 목록 생략 — json 참조)", ""]
            continue
        out += [f"## {LV[lv]} ({len(items)}건)", ""]
        groups = {}
        for i in items:
            groups.setdefault(i["title"], []).append(i)
        for title, g in groups.items():
            mark = "🆕 " if any(i.get("new") for i in g) else ""
            if len(g) > 3:  # 같은 문제가 여러 페이지에 있으면 한 줄로
                where = sorted({i["where"] for i in g})
                det = sorted({i["detail"] for i in g})
                out.append(f"- {mark}**{title}** — {len(g)}곳 ({len(where)}개 파일: {', '.join(where[:6])}{' …' if len(where) > 6 else ''})"
                           + (f" · {det[0]}" if len(det) == 1 else ""))
            else:
                for i in g:
                    out.append(f"- {'🆕 ' if i.get('new') else ''}**{title}** — `{i['where']}` {i['detail']}".rstrip())
        out.append("")
    if resolved:
        out += ["## ✅ 어제 있었는데 사라진 문제", ""] + [f"- {s['title']} — `{s.get('where','')}`" for s in resolved] + [""]
    return "\n".join(out)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--site", required=True)
    ap.add_argument("--no-browser", action="store_true")
    ap.add_argument("--date")
    a = ap.parse_args()
    site = Path(a.site).resolve()
    rules = json.loads((HERE / "rules.json").read_text("utf-8"))
    today = dt.date.fromisoformat(a.date) if a.date else dt.datetime.now(KST).date()
    commit = os.popen(f"git -C '{site}' log -1 --format='%h %cd' --date=format:'%m-%d %H:%M'").read().strip()
    pages, issues = static_checks(site, rules)
    issues += data_checks(site, rules, today)
    browser_ok = False
    if not a.no_browser:
        try:
            issues += browser_checks(site, pages, rules, HERE / "reports" / "shots" / str(today))
            browser_ok = True
        except Exception as e:
            issues.append(Issue("browser:fail", "warn", "브라우저 점검을 못 함", str(e)[:200]))
    # 같은 id 중복 제거
    issues = list({i["id"]: i for i in issues}.values())
    resolved = update_state(issues, today, no_browser=not browser_ok)
    rep = HERE / "reports"
    rep.mkdir(exist_ok=True)
    md = report(today, commit, pages, issues, resolved, browser_ok)
    (rep / f"{today}.md").write_text(md, "utf-8")
    (rep / f"{today}.json").write_text(json.dumps({"date": str(today), "commit": commit, "pages": pages,
                                                   "issues": issues, "resolved": resolved}, ensure_ascii=False, indent=1), "utf-8")
    (rep / "latest.md").write_text(md, "utf-8")
    print(md)


if __name__ == "__main__":
    main()
