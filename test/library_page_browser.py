"""The Library and the Artifacts of a project in the real App page, with made-up items: python test/library_page_browser.py [folder for pictures]

PAGE is the address of the App (default http://localhost:1420), CHANNEL the browser (default msedge). The script answers for the
Engine itself; every other address, port 8000 included, is blocked and counted.
"""
import base64
import datetime
import io
import os
import re
import sys
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright, expect
sys.dont_write_bytecode = True
from store_browser import PAGE, setup_routes
from store_preview_browser import png

ROOT = "/home/workspace"
NOW = datetime.datetime.now(datetime.timezone.utc)
stamp = lambda hours: (NOW - datetime.timedelta(hours=hours)).isoformat().replace("+00:00", "Z")
OUT = "https://bad.example.com/"
SITE = """<!doctype html><html><head><title>Rose bakery</title><style>
body{margin:0;font:18px sans-serif;background:#fff7ef;color:#3b2417}header{display:flex;gap:24px;padding:24px 48px;background:#7a2e2e;color:#fff}
.hero{padding:80px 48px}.hero h1{font-size:64px;margin:0 0 16px}.row{display:grid;grid-template-columns:repeat(3,1fr);gap:24px;padding:0 48px}.row div{background:#fff;border-radius:16px;padding:32px;box-shadow:0 2px 12px #0002}
.go{background:#c2543c;color:#fff;border:0;border-radius:999px;padding:14px 28px;font-size:18px}</style></head><body><header><b>Rose bakery</b><span>Bread</span><span>Cakes</span><span>Visit</span></header>
<section class="hero"><h1>Fresh bread, every morning</h1><p>Order until eight, pick it up at noon.</p><button class="go">See the menu</button></section>
<section class="row"><div><h3>Sourdough</h3>Baked for 40 minutes</div><div><h3>Rye</h3>Dark and dense</div><div><h3>Rolls</h3>Twelve in a bag</div></section></body></html>"""
APP = "<!doctype html><title>Unit converter</title><body><h1>Unit converter</h1><div id=app></div><script>document.getElementById('app').textContent='ran'</script>"
EMPTY = "<!doctype html><title>Snake game</title><canvas id=c></canvas><script>1</script>"
# Everything here must stay asleep: nothing may run, load, connect, open or leave the card
HOSTILE = f"""<!doctype html><html><head><title>Bad page</title><base href="{OUT}"><meta http-equiv="refresh" content="0;url={OUT}refresh"><link rel="stylesheet" href="{OUT}a.css"><link rel="prerender" href="{OUT}pre"><link rel="preconnect" href="{OUT}">
<script>parent.postMessage('ran','*');top.document.title='ran';fetch('{OUT}fetch')</script><script type="speculationrules">{{"prerender":[{{"urls":["{OUT}spec"]}}]}}</script>
<style>@import url({OUT}import.css);@font-face{{font-family:x;src:url({OUT}font)}}body{{background:url({OUT}bg.png);font-family:x}}</style></head>
<body onload="parent.document.title='ran'"><h1 onclick="alert(1)">Bad page stays asleep</h1><p>Its words are shown, and nothing else of it happens on this card or in the App.</p>
<img src="{OUT}img.png" srcset="{OUT}set.png 2x" onerror="parent.document.title='ran'"><iframe src="{OUT}frame"></iframe><iframe srcdoc="<script>top.document.title='ran'</script>"></iframe>
<object data="{OUT}object"></object><embed src="{OUT}embed"><video src="{OUT}video" poster="{OUT}poster" autoplay></video><audio src="{OUT}audio" autoplay></audio>
<svg><script>parent.document.title='ran'</script><image href="{OUT}image"/><use href="{OUT}use#a"/><foreignObject><img src="{OUT}foreign"></foreignObject></svg>
<form action="{OUT}form"><input autofocus onfocus="parent.document.title='ran'"><input type=image src="{OUT}input"></form><a href="{OUT}link" ping="{OUT}ping">Go</a>
<math><mtext><table><mglyph><style><!--</style><img title="--&gt;&lt;img src={OUT}mxss onerror=parent.document.title='ran'&gt;">
<template><link rel=preconnect href="{OUT}"></template><noscript><p title="</noscript><link rel=prerender href={OUT}no>"></noscript></body></html>"""
BAD_SVG = f"""<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 400 240" onload="parent.document.title='ran'"><script>parent.document.title='ran';fetch('{OUT}svg')</script>
<style>@import url({OUT}svg.css);</style><image xlink:href="{OUT}svg.png" width="40" height="40"/><rect width="400" height="240" fill="#1f3a5f"/><circle cx="200" cy="120" r="80" fill="#f2b33d"/><foreignObject width="10" height="10"><iframe xmlns="http://www.w3.org/1999/xhtml" src="{OUT}svgframe"/></foreignObject></svg>"""
LOGO = '<svg viewBox="0 0 400 240"><rect width="400" height="240" fill="#e8f1ec"/><circle cx="150" cy="120" r="60" fill="#1c7c54"/><rect x="190" y="60" width="120" height="120" rx="20" fill="#73c69b"/></svg>'
PLAN = "# Office move\n\nThe move takes **three weeks** and starts in January.\n\n## Before the move\n\n- Measure every room\n- Label the boxes\n- [Book the van](https://bad.example.com/van)\n\n## Costs\n\n| What | Price |\n|---|---|\n| Van | 300 |\n\n1. Pay the deposit\n2. Tell the bank\n"
LONG = "A very long name that somebody gave to the quarterly report about every shop in the north of the country, with notes_and_a_word_that_never_breaks_anywhere_in_it"
KINDS = [("Rose bakery", "page", "html", SITE), ("Office move", "document", "md", PLAN), ("Harbour at night", "picture", "png", png(640, 400, (30, 90, 160))), ("Logo with a leaf", "drawing", "svg", LOGO),
         ("Unit converter", "page", "html", APP), ("Prices of March", "table", "csv", "name,price\nVan,300"), ("Bad page", "page", "html", HOSTILE), ("Bad drawing", "drawing", "svg", BAD_SVG),
         ("Snake game", "page", "html", EMPTY), (LONG, "document", "md", "Only one line."), ("Talk for Monday", "slides", "pptx", b"PK"), ("Broken picture", "picture", "png", b"no picture")]


def item(at, title, kind, extension, content, project):
    size = len(content if isinstance(content, bytes) else content.encode())
    return {"id": f"a_{at}", "title": title, "type": kind, "extension": extension, "size": size, "version": 1, "project_id": project, "session_id": "s1", "message_id": "m1",
            "created": stamp(at * 7), "updated": stamp(at * 7), "starred": at == 1, "pinned": False, "deleted": None}


class Engine:
    """An Engine with projects, items and sent files, in memory"""

    def __init__(self):
        self.asked, self.now, self.most, self.unknown = [], 0, 0, set()
        self.fill(12)

    def fill(self, count, sent=True):
        self.items, self.content = [], {}
        for at in range(count):
            title, kind, extension, content = KINDS[at % len(KINDS)]
            one = item(at, title if at < len(KINDS) else f"{title} {at}", kind, extension, content, "shop" if at % 4 != 3 else None)
            self.items.append(one)
            self.content[one["id"]] = content
        self.files = [{"session_id": "s1", "message_id": "m1", "name": name, "type": kind, "size": 900, "date": stamp(5), "ref": ref} for name, kind, ref in
                      (("door.png", "image/png", "sha256:door"), ("contract.pdf", "application/pdf", "sha256:pdf"), ("notes.md", "text/markdown", "sha256:notes"))] if sent and count else []

    def blob(self, params):
        data = {"sha256:door": png(300, 700, (180, 80, 60)), "sha256:notes": b"# Notes\n\nCall the baker."}.get(params.get("ref"), b"%PDF-1.4")
        return {"base64": base64.b64encode(data).decode(), "size": len(data)}

    def listed(self, params):
        all = [one for one in self.items if bool(one["deleted"]) == bool(params.get("trash")) and (not params.get("project_id") or one["project_id"] == params["project_id"]) and (not params.get("personal") or not one["project_id"])]
        return {"artifacts": all[:params.get("limit", 50)], "total": len(all), "next": None}

    def content_of(self, params):
        one = next(one for one in self.items if one["id"] == params["id"])
        content = self.content[one["id"]]
        found = {} if params.get("content") is False else {"data_base64": base64.b64encode(content).decode()} if isinstance(content, bytes) else {"text": content}
        return {"artifact": one, "versions": [{"number": 1, "created": one["created"], "size": one["size"], "extension": one["extension"], "session_id": "s1", "message_id": "m1"}], **found}

    def project(self):
        return {"id": "shop", "name": "Rose bakery shop", "kind": "dedicated", "revision": 1, "folder": ROOT + "/shop", "work_dir": ROOT + "/shop", "created": stamp(900), "updated": stamp(2)}

    def reply(self, method, params):
        folder = params.get("path", "")
        known = {
            "rpc.discover": lambda: {"methods": [{"name": name} for name in ("artifacts.list", "artifacts.get")]},
            "projects.list": lambda: {"root": ROOT, "projects": [self.project()]},
            "projects.groups": lambda: {"groups": []}, "projects.open": lambda: self.project(), "projects.get": lambda: self.project(),
            "workspace.get": lambda: {"path": ROOT, "home": "/home", "default": ROOT}, "models.list": lambda: [], "tools.list": lambda: [], "providers.list": lambda: {},
            "artifacts.list": lambda: self.listed(params), "artifacts.get": lambda: self.content_of(params),
            "sessions.files": lambda: {"files": self.files, "total": len(self.files), "next": None, "building": False},
            "sessions.blob": lambda: self.blob(params), "sessions.get_blob": lambda: self.blob(params),
            "sessions.list": lambda: {"sessions": [{"id": "s1", "title": "Bakery plans", "project_id": "shop", "created": stamp(90), "updated": stamp(3), "message_count": 2}], "total": 1, "next": None},
            "fs.list": lambda: {"truncated": False, "skipped": 0, "items": [{"path": name, "name": name, "is_folder": True, "size": 0, "modified": stamp(4)} for name in (("artifacts", "notes") if folder.replace("\\", "/").endswith("/shop") else ())]},
        }
        if method not in known:
            self.unknown.add(method)
            return None
        return known[method]()

    def answer(self, route):
        cors = {"Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*"}
        if route.request.method == "OPTIONS":
            return route.fulfill(status=204, headers=cors)
        if not route.request.url.endswith("/v1/cep"):
            return route.fulfill(json={"status": "ok"}, headers=cors)
        body = route.request.post_data_json
        self.asked.append((body["method"], body.get("params") or {}))
        found = self.reply(*self.asked[-1])
        return route.fulfill(json={"jsonrpc": "2.0", "id": body.get("id"), **({"result": found} if found is not None else {"error": {"code": -32601, "message": "not in this test"}})}, headers=cors)


def run():
    shots = Path(sys.argv[1] if len(sys.argv) > 1 else Path(__file__).resolve().parents[1] / ".agent" / "library-proof").resolve()
    shots.mkdir(parents=True, exist_ok=True)
    engine, outside, errors = Engine(), [], []
    with sync_playwright() as runtime:
        browser = runtime.chromium.launch(channel=os.environ.get("CHANNEL", "msedge"))
        context = browser.new_context(viewport={"width": 1440, "height": 940})
        setup_routes(context, engine, outside)
        # The dev server says nothing to this page: a file saved meanwhile would load it again in the middle of a check
        context.route_web_socket(re.compile(r"^ws" + re.escape(PAGE[4:]) + "/"), lambda socket: None)
        context.add_init_script("""if (window === top && !localStorage.getItem('cluaiz_connection_fallback')) {
            localStorage.setItem('cluaiz_connection_fallback', JSON.stringify({ protocol: 'http', host: '127.0.0.1', port: 8023 }));
            localStorage.setItem('cluaiz-theme-storage', JSON.stringify({ state: { theme: 'dark' }, version: 5 })); }""")
        page = context.new_page()
        page.set_default_timeout(20000)
        expect.set_options(timeout=20000)
        page.on("pageerror", lambda error: errors.append(str(error)))
        passed = lambda text: print("PASS:", text, flush=True)
        shot = lambda name: page.screenshot(path=str(shots / f"{name}.png"))
        named = lambda name: page.locator(f"[title='{name}']")
        tiles = page.locator("[data-work-fixed]")

        def visit(path, ready):
            page.goto(PAGE + path, wait_until="commit")
            expect(ready).to_be_visible(timeout=60000)

        # 1. The tile of a project and of Personal
        visit("/work?workProject=shop", tiles.first)
        expect(tiles).to_have_count(3)
        names = lambda: [name.split(",")[0] for name in page.locator("[data-work-item]").evaluate_all("all => all.map(one => one.getAttribute('aria-label'))")]
        assert names()[:3] == ["artifacts", ".agents", "sources"] and names().count("artifacts") == 1 and "notes" in names(), names()
        tiles.first.hover()
        mine = len([one for one in engine.items if one["project_id"] == "shop"])
        expect(tiles.first).to_contain_text(f"{mine} items")
        shot("project-tile")
        tiles.first.click()
        expect(page.get_by_role("heading", name="Artifacts")).to_be_visible()
        expect(named("Rose bakery")).to_be_visible()
        assert named("Logo with a leaf").count() == 0 and "workArea=artifacts" in page.url
        shot("project-artifacts")
        named("Office move").click()
        expect(page.locator("[data-artifact-item]")).to_be_visible()
        page.reload(wait_until="commit")
        expect(page.locator("[data-artifact-item=a_1]")).to_be_visible(timeout=60000)
        page.locator("[data-artifact-item]").get_by_role("button", name="Back").first.click()
        expect(named("Rose bakery")).to_be_visible()
        page.get_by_role("button", name="Back to Rose bakery shop").click()
        expect(tiles).to_have_count(3)
        visit("/work?workView=personal&workArea=artifacts", named("Logo with a leaf"))
        assert named("Rose bakery").count() == 0
        page.get_by_role("button", name="Back to Personal").click()
        expect(tiles).to_have_count(3)
        shot("personal-tile")
        passed("artifacts is the first tile, says its count, holds only what belongs there, and its address survives a reload")

        # 2. What the cards show
        visit("/library", named("Rose bakery").first)
        card = lambda name: page.locator("div.group, [data-artifact-app]").filter(has=named(name)).first
        preview = lambda name: card(name).locator("[data-asset-preview]")
        frame = lambda name: preview(name).locator("iframe")
        for name in ("Rose bakery", "Bad page"):
            card(name).scroll_into_view_if_needed()
            expect(frame(name)).to_have_count(1)
            assert frame(name).get_attribute("sandbox") == "", "a page on a card has no right at all"
        given = frame("Bad page").get_attribute("srcdoc")
        assert given.startswith("<!doctype html><meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none';"), given[:200]
        left = [word for word in ("<script", "<link", "<iframe", "<object", "<embed", "<video", "<audio", "<base", "<form action", "<template", "<noscript", "refresh", "onload", "onerror", "onclick", "onfocus", " href", "srcset", "<img src", "ping=", "autofocus") if word in given]
        assert not left and "Bad page stays asleep" in given, (left, given)
        for name, kind in (("Harbour at night", "img"), ("Logo with a leaf", "img"), ("Bad drawing", "img"), ("door.png", "img")):
            card(name).scroll_into_view_if_needed()
            expect(preview(name).locator(kind)).to_have_js_property("complete", True)
            assert preview(name).locator(kind).evaluate("one => one.naturalWidth") > 0, name
        expect(preview("Office move").locator("[data-card-words]")).to_contain_text("The move takes three weeks")
        expect(preview("notes.md").locator("[data-card-words]")).to_contain_text("Call the baker.")
        for name, kind in (("Unit converter", "Web page"), ("Snake game", "Web page"), ("contract.pdf", "PDF"), ("Talk for Monday", "Slides"), ("Broken picture", "Picture")):
            card(name).scroll_into_view_if_needed()
            expect(preview(name)).to_have_text(kind)
        card("Prices of March").scroll_into_view_if_needed()
        assert preview("Prices of March").locator("[data-card-rows] tr").evaluate_all("all => all.map(row => [...row.cells].map(cell => cell.innerText))") == [["name", "price"], ["Van", "300"]]
        expect(card("Rose bakery")).to_contain_text("Made by AI")
        expect(card("door.png")).to_contain_text("Sent by you")
        page.wait_for_timeout(1500)
        assert page.title() and "ran" not in page.title() and not outside, (page.title(), outside)
        page.mouse.move(5, 5)
        named("Rose bakery").first.scroll_into_view_if_needed()
        expect(frame("Rose bakery")).to_have_attribute("data-drawn", "true")
        page.wait_for_timeout(500)
        red = Image.open(io.BytesIO(preview("Rose bakery").screenshot())).convert("RGB").getpixel((150, 8))
        assert max(abs(a - b) for a, b in zip(red, (0x7A, 0x2E, 0x2E))) < 12, ("the page is drawn in its own colours", red)
        shot("library-1440-dark")
        passed("cards show the picture, the page, the first lines or the kind; a hostile page and drawing run nothing and load nothing")

        # 3. Tabs, search and what an empty page says
        tab = lambda: [re.sub(r"\s*\d+$", "", one.strip()) for one in page.get_by_role("tab").filter(visible=True).all_inner_texts()]
        cards = page.locator("[data-asset-name]")
        assert tab() == ["All", "Websites and apps", "Documents", "Pictures", "Data"], tab()
        page.get_by_role("tab", name="Websites and apps").click()
        expect(cards).to_have_count(4)
        page.get_by_placeholder("Search the Library").fill("snake")
        expect(cards).to_have_count(1)
        page.get_by_placeholder("Search the Library").fill("zzz")
        expect(page.get_by_text("Nothing matches")).to_be_visible()
        page.get_by_role("button", name="Clear search").last.click()
        expect(cards).to_have_count(4)
        engine.fill(3, sent=False)
        visit("/library", named("Office move").first)
        assert tab() == ["All", "Websites and apps", "Documents", "Pictures"], tab()
        shot("library-3-items")
        engine.fill(0)
        visit("/library", page.get_by_text("Nothing here yet"))
        assert tab() == [], tab()
        shot("library-empty")
        visit("/work?workProject=shop&workArea=artifacts", page.get_by_text("Ask in a chat of Rose bakery shop"))
        shot("project-empty")
        page.get_by_role("button", name="Start a chat").click()
        page.wait_for_url(re.compile("workArea=chats"))
        expect(page.get_by_text("Project files")).to_be_visible()
        # Beside the chat the folder looks as on the project page, opens there, and its menu has no Rename or Delete
        folder = page.locator("[data-work-item][aria-label=artifacts]")
        expect(folder).to_have_attribute("title", re.compile("the AI made"))
        shot("project-files")
        folder.click(button="right")
        expect(page.get_by_text("Open Artifacts")).to_be_visible()
        assert page.get_by_text("Rename", exact=True).count() == 0
        shot("project-files-menu")
        page.get_by_text("Open Artifacts").click()
        page.wait_for_url(re.compile("workArea=artifacts"))
        passed("only tabs with something in them are there, and an empty page says how something gets there and starts a chat in the project")

        # 4. Many items, every width, dark and light
        engine.fill(200)
        engine.asked.clear()
        visit("/library", named("Rose bakery").first)
        page.wait_for_timeout(2500)
        read = {params["id"] for method, params in engine.asked if method == "artifacts.get"}
        assert 0 < len(read) < 40, len(read)
        for _ in range(40):
            cards.last.scroll_into_view_if_needed()
            page.wait_for_timeout(120)
            assert page.locator("[data-asset-preview] iframe").count() <= 16
            if cards.count() == 203:
                break
        expect(cards).to_have_count(203)
        passed(f"of 200 items {len(read)} are read at first, never more than 16 pages are drawn, and all can be reached")
        def open_at(path, width):
            page.goto(PAGE + path, wait_until="commit")
            if width == 390:  # a phone opens the list of a section first
                page.wait_for_function("performance.getEntriesByType('resource').some(one => one.name.includes('/ui/useLayoutStore.ts'))", timeout=60000)
                page.evaluate("""async () => { const path = performance.getEntriesByType('resource').map(one => one.name).filter(url => url.includes('/ui/useLayoutStore.ts')).at(-1);
                    (await import(path)).useLayoutStore.getState().setMobilePane('page'); }""")
            expect(named("Rose bakery").first).to_be_visible(timeout=60000)
            expect(frame("Rose bakery")).to_have_attribute("data-drawn", "true")

        spread = lambda: page.evaluate("""() => { const over = one => one.scrollWidth > one.clientWidth + 1;
            return [over(document.documentElement), [...document.querySelectorAll('[data-asset-name]')].filter(over).length]; }""")
        for theme in ("dark", "light"):
            page.evaluate("theme => localStorage.setItem('cluaiz-theme-storage', JSON.stringify({ state: { theme }, version: 5 }))", theme)
            for width in (390, 1024, 1440):
                page.set_viewport_size({"width": width, "height": 844 if width == 390 else 940})
                for name, path in (("library", "/library"), ("project-artifacts", "/work?workProject=shop&workArea=artifacts")):
                    open_at(path, width)
                    assert spread() == [False, 0], (name, width, spread())
                    page.wait_for_timeout(400)
                    shot(f"{name}-{width}-{theme}")
            open_at("/library", 1440)
            page.get_by_role("button", name="List View").click()
            page.wait_for_timeout(800)
            assert page.get_by_role("table").evaluate("""one => { const edge = page => Math.round(page.getBoundingClientRect().left), head = one.querySelector("th"), box = getComputedStyle(one.parentElement);
                return [box.borderTopWidth, box.backgroundColor, Math.abs(edge(head) + parseFloat(getComputedStyle(head).paddingLeft) - edge(document.querySelector('[role="tab"]'))) < 2]; }""") == ["0px", "rgba(0, 0, 0, 0)", True], "the rows stand on the page without a frame, in line with the tabs"
            shot(f"list-1440-{theme}")
        # The largest size with the widest font, on the narrowest page
        page.evaluate("localStorage.setItem('cluaiz-theme-storage', JSON.stringify({ state: { theme: 'dark', fontFamily: MONO, localFontSize: 18 }, version: 5 }))".replace("MONO", "'JetBrains Mono'"))
        for width in (1024, 390):
            page.set_viewport_size({"width": width, "height": 844 if width == 390 else 940})
            open_at("/library", width)
            assert spread() == [False, 0], (width, spread())
            assert all(one < 60 for one in page.get_by_role("tab").filter(visible=True).evaluate_all("all => all.map(one => one.clientHeight)")), "a tab is one line"
            shot(f"library-{width}-large-font")
        passed("nothing is wider than the page at 390, 1024 and 1440 px, dark and light")
        # The App itself asks for the list of tools when a chat opens, and for the font that is chosen
        strange = [url for url in outside if not url.endswith("/cluaiz-tools/main/registry.json") and not url.startswith("https://fonts.googleapis.com/css2?family=JetBrains+Mono:")]
        assert not strange and not errors, (strange, errors)
        browser.close()


if __name__ == "__main__":
    run()
