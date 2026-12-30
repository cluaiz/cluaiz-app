"""The Artifacts page in the real App page, with made-up items: python test/artifacts_page_browser.py [folder for pictures] [part ...]

Parts: list, origin, sizes, open (default: all). As library_page_browser.py the script answers for the Engine itself; every other address,
port 8000 included, is blocked and counted.
"""
import os
import re
import sys
import time
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
sys.dont_write_bytecode = True
from library_page_browser import Engine, ROOT, stamp
from store_browser import PAGE, setup_routes

GONE = {"code": -32004, "message": "No such session", "data": {"type": "session_not_found"}}
LINES = "# Office move\n\n" + "\n\n".join(f"## Week {at}\n\nMeasure every room and label the boxes, then tell the bank and pay the deposit." for at in range(1, 30))


class Made(Engine):
    """Says also where an item lies and what an unknown session was"""
    away = False
    # A list: the contents that are asked for wait in it until `release`, so the page can be looked at meanwhile
    held = None
    mode = "bin"

    def fill(self, count, sent=True):
        super().fill(count, sent)
        for at, one in enumerate(self.items):
            if at % 12 == 5:
                one.update(session_id="gone")
            if at % 12 == 7:
                one.update(session_id="auto")
            if at % 12 == 10:
                one.update(session_id=None, message_id=None)

    def path(self, one):
        return f"{ROOT}/{'shop/' if one['project_id'] else ''}artifacts/{re.sub('[^A-Za-z0-9]+', '-', one['title'])[:40]}/{one['id']}.{one['extension']}"

    def reply(self, method, params):
        if method == "artifacts.get":
            found = self.content_of(params)
            return found if self.away else {**found, "path": self.path(found["artifact"])}
        if method == "sessions.header" and params["session_id"] == "auto":
            return {"id": "auto", "title": "Weekly prices", "kind": "automation", "last_seq": 1}
        if method == "config.get" and params.get("section") == "delete":
            return {"delete": {"mode": self.mode}}
        if method == "artifacts.list":
            assert "trash" not in params, "the Engine refuses a parameter it does not know"
        if method == "artifacts.delete":
            self.items = [one for one in self.items if one["id"] != params["id"]]
            return {"id": params["id"], "went": params["mode"]}
        return super().reply(method, params)

    def answer(self, route):
        body = route.request.post_data_json if route.request.method == "POST" and route.request.url.endswith("/v1/cep") else {}
        if (body or {}).get("method") == "sessions.header" and body["params"]["session_id"] == "gone":
            return route.fulfill(json={"jsonrpc": "2.0", "id": body["id"], "error": GONE}, headers={"Access-Control-Allow-Origin": "*"})
        if self.held is not None and (body or {}).get("method") == "artifacts.get" and body["params"].get("content") is not False:
            return self.held.append(route)
        return super().answer(route)

    def release(self):
        held, self.held = self.held, None
        for route in held:
            super().answer(route)


def run():
    shots = Path(sys.argv[1] if len(sys.argv) > 1 else Path(__file__).resolve().parents[1] / ".agent" / "artifacts-page-proof").resolve()
    shots.mkdir(parents=True, exist_ok=True)
    parts = sys.argv[2:] or ["list", "origin", "sizes", "open"]
    engine, outside, errors = Made(), [], []
    with sync_playwright() as runtime:
        browser = runtime.chromium.launch(channel=os.environ.get("CHANNEL", "msedge"))
        context = browser.new_context(viewport={"width": 1440, "height": 940})
        setup_routes(context, engine, outside)
        context.route_web_socket(re.compile(r"^ws" + re.escape(PAGE[4:]) + "/"), lambda socket: None)
        context.grant_permissions(["clipboard-read", "clipboard-write"], origin=PAGE)
        context.add_init_script("""if (window === top && !localStorage.getItem('cluaiz_connection_fallback')) {
            localStorage.setItem('cluaiz_connection_fallback', JSON.stringify({ protocol: 'http', host: '127.0.0.1', port: 8023 }));
            localStorage.setItem('cluaiz-theme-storage', JSON.stringify({ state: { theme: 'dark' }, version: 5 })); }""")
        page = context.new_page()
        page.set_default_timeout(20000)
        expect.set_options(timeout=20000)
        page.on("pageerror", lambda error: errors.append(str(error)))
        passed = lambda text: print("PASS:", text, flush=True)
        shot = lambda name: page.screenshot(path=str(shots / f"{name}.png"))
        named = lambda name: page.locator(f"[data-asset-name][title='{name}']")
        apps, files = page.locator("[data-artifact-app]"), page.locator("[data-artifact-file]")
        one = lambda name: page.locator("[data-artifact-app], [data-artifact-file]").filter(has=named(name)).first
        names = lambda of: of.locator("[data-asset-name]").evaluate_all("all => all.map(one => one.title)")

        def menu_of(name):
            # A menu closes when the page under it is scrolled, so the row is brought into view first
            one(name).get_by_role("button", name="More options").scroll_into_view_if_needed()
            page.wait_for_timeout(400)
            one(name).get_by_role("button", name="More options").click()

        theme = lambda name: page.evaluate("theme => localStorage.setItem('cluaiz-theme-storage', JSON.stringify({ state: { theme }, version: 5 }))", name)

        def visit(path, ready):
            # The dev server gives a file that is half saved as it is: such a page never starts, and only then it is loaded again
            half = lambda: [one for one in errors if "does not provide an export" in one or "dynamically imported module" in one]
            for last in (False, False, True):
                page.goto(PAGE + path, wait_until="commit")
                try:
                    return expect(ready).to_be_visible(timeout=60000)
                except AssertionError:
                    shot("failed")
                    print("seen instead:", page.url, page.locator("body").inner_text()[:600], errors, [method for method, _ in engine.asked[-12:]], flush=True)
                    if last or not half():
                        raise
                    errors[:] = [one for one in errors if one not in half()]
                    page.wait_for_timeout(5000)

        ALL = "/work?workView=artifacts"

        def all_of_it(width):
            """The list of everything; a phone shows the sidebar of Projects first, and its line Artifacts leads to the page"""
            line = page.locator("nav[aria-label=Projects] button", has_text="Artifacts")
            visit(ALL, line if width < 640 else named("Rose bakery"))
            if width < 640:
                line.click()
            expect(named("Rose bakery")).to_be_visible()

        if "list" in parts:
            visit(ALL, named("Rose bakery"))
            assert names(apps) == ["Rose bakery", "Unit converter", "Bad page", "Snake game"], names(apps)
            assert len(names(files)) == 8 and page.get_by_text("door.png").count() == 0, "nothing the user sent"
            assert page.get_by_role("tab").count() == 0 and page.get_by_text("Made by AI").count() == 0
            assert page.locator("[data-artifact-group]").evaluate_all("all => all.map(one => one.querySelector('h2').innerText)") == ["Rose bakery shop", "Personal"]
            assert apps.first.bounding_box()["width"] > 380 and apps.first.bounding_box()["y"] < files.first.bounding_box()["y"]
            expect(apps.first.locator("iframe")).to_have_attribute("data-drawn", "true")
            page.wait_for_timeout(1200)
            shot("artifacts-1440-dark")
            files.first.scroll_into_view_if_needed()
            page.get_by_text("Personal", exact=True).last.scroll_into_view_if_needed()
            page.wait_for_timeout(1200)
            shot("artifacts-files-1440-dark")
            search = page.get_by_placeholder("Search artifacts")
            search.fill("snake")
            expect(apps).to_have_count(1)
            expect(files).to_have_count(0)
            search.fill("zzz")
            expect(page.get_by_text("Nothing matches")).to_be_visible()
            page.get_by_role("button", name="Clear search").last.click()
            expect(apps).to_have_count(4)
            passed("websites and apps first and large, the files under them by project, no tabs, nothing the user sent, and the search")
            menu_of("Snake game")
            shot("menu")
            assert page.get_by_role("button", name="Trash", exact=True).count() == 0, "there is no Trash of our own"
            before, window = list(engine.items), page.locator("[role=dialog], [role=alertdialog]")
            for mode, words, button in (("bin", re.compile(r'Move "Snake game" to the (Recycle Bin|Trash)\?'), re.compile("^Move to ")), ("permanent", 'Delete "Snake game" permanently?', "Delete permanently")):
                engine.mode = mode
                page.get_by_text("Delete", exact=True).click()
                expect(window.get_by_text(words)).to_be_visible()
                shot(f"delete-{mode}")
                window.get_by_role("button", name="Cancel").click()
                expect(apps).to_have_count(4)
                assert engine.items == before, "Cancel deletes nothing"
                menu_of("Snake game")
                page.get_by_text("Delete", exact=True).click()
                window.get_by_role("button", name=button).click()
                expect(apps).to_have_count(3)
                assert [params["mode"] for method, params in engine.asked if method == "artifacts.delete"][-1] == mode
                engine.items = list(before)
                visit(ALL, named("Snake game"))
                expect(apps).to_have_count(4)
                menu_of("Snake game")
            page.keyboard.press("Escape")
            passed("every delete asks first, says bin or permanently, and one put back is there again")

        if "origin" in parts:
            visit(ALL, named("Rose bakery"))
            folder = lambda name: one(name).locator("[data-artifact-folder]")
            expect(folder("Rose bakery")).to_contain_text(f"{ROOT}/shop/artifacts/Rose-bakery")
            asked = {params["id"] for method, params in engine.asked if method == "artifacts.get" and params.get("content") is False}
            one("Rose bakery").get_by_role("button", name="Copy path").click()
            expect(page.get_by_text("Path copied")).to_be_visible()
            assert page.evaluate("navigator.clipboard.readText()") == f"{ROOT}/shop/artifacts/Rose-bakery"
            assert page.get_by_role("button", name="Show in folder").count() == 0, "a browser has no folder to show"
            for name, words in (("Prices of March", "Its chat was deleted"), ("Bad drawing", "Automation: Weekly prices"), ("Talk for Monday", "No chat is saved with it")):
                one(name).scroll_into_view_if_needed()
                expect(one(name)).to_contain_text(words)
            shot("origins")
            one("Rose bakery").get_by_role("button", name="Rose bakery shop").click()
            page.wait_for_url(re.compile("workProject=shop"))
            expect(page.locator("[data-work-fixed]").first).to_be_visible()
            page.go_back()
            one("Rose bakery").get_by_role("button", name="Bakery plans").click()
            page.wait_for_url(re.compile("s1"))
            shot("led-to-the-chat")
            visit(ALL, named("Rose bakery"))
            page.locator("h2").get_by_role("button", name="Personal").click()
            page.wait_for_url(re.compile("workView=personal"))
            engine.away = True
            visit(ALL, named("Rose bakery"))
            expect(one("Rose bakery")).to_contain_text("On the computer of the Engine")
            engine.away = False
            assert 0 < len(asked) <= 12, asked
            passed("each item leads to its chat and its project, says what made it without one, and shows and copies its folder")

        if "sizes" in parts:
            spread = lambda: page.evaluate("[...document.querySelectorAll('main, main *')].filter(one => one.scrollWidth > one.clientWidth + 1 && getComputedStyle(one).overflowX === 'auto').length + (document.documentElement.scrollWidth > innerWidth)")
            engine.fill(0)
            visit(ALL, page.get_by_text("No artifacts yet"))
            shot("empty-1440")
            engine.fill(1)
            visit(ALL, named("Rose bakery"))
            page.wait_for_timeout(1000)
            shot("one-1440")
            engine.fill(13)
            for width, height in ((1440, 940), (390, 844)):
                for name in ("light", "dark"):
                    page.set_viewport_size({"width": width, "height": height})
                    theme(name)
                    all_of_it(width)
                    page.wait_for_timeout(1200)
                    shot(f"13-{width}-{name}")
                    files.nth(2).scroll_into_view_if_needed()
                    page.wait_for_timeout(1000)
                    shot(f"13-files-{width}-{name}")
                    assert not spread(), (width, name)
            engine.fill(1000)
            engine.asked.clear()
            page.set_viewport_size({"width": 1440, "height": 940})
            began = time.time()
            visit(ALL, named("Rose bakery"))
            took = time.time() - began
            page.wait_for_timeout(2000)
            assert apps.count() == 12 and files.count() == 40, (apps.count(), files.count())
            assert len([1 for method, _ in engine.asked if method == "artifacts.get"]) < 60
            page.get_by_role("button", name=re.compile("^Show 12 more of")).click()
            expect(apps).to_have_count(24)
            for _ in range(6):
                files.last.scroll_into_view_if_needed()
                page.wait_for_timeout(200)
                assert page.locator("[data-asset-preview] iframe").count() <= 16
            assert files.count() > 80, files.count()
            passed(f"0, 1, 13 and 1,000 items at 1440 and 390 px, dark and light; 1,000 are there {took:.1f} s after the address was opened")

        if "open" in parts:
            engine.fill(12)
            row = lambda title, kind, extension, content: (engine.items.append({**engine.items[0], "id": f"x_{extension}", "title": title, "type": kind, "extension": extension, "size": len(content)}), engine.content.update({f"x_{extension}": content}))
            row("Prices", "table", "tsv", "name\tprice\n" + "\n".join(f"Van {at}\t{at * 3}" for at in range(400)))
            row("Notes", "file", "txt", "\n".join(f"Line {at} of the notes" for at in range(200)))
            row("Report", "file", "pdf", pdf())
            row("Intro", "file", "mp4", video(shots))
            row("Broken", "file", "webm", b"no video at all" * 100)
            engine.content["x_large"] = pdf(6_000_000)
            engine.items.append({**engine.items[0], "id": "x_large", "title": "Large", "type": "document", "extension": "pdf", "size": len(engine.content["x_large"])})
            engine.items[1]["size"], engine.content["a_1"] = len(LINES), LINES
            want = (("a_0", "page"), ("a_1", "document"), ("a_2", "picture"), ("a_3", "picture"), ("x_tsv", "table"), ("x_txt", "text"), ("x_pdf", "pdf"), ("x_mp4", "picture"), ("a_10", "file"))
            place = page.locator("[data-content-skeleton]")
            visit(ALL, named("Rose bakery"))
            expect(one("Intro")).to_contain_text("Video")
            expect(one("Large")).to_contain_text("PDF")
            one("Intro").scroll_into_view_if_needed()
            page.wait_for_timeout(1500)
            shot("cards-of-video-and-pdf")
            for width, height in ((1440, 940), (390, 844)):
                page.set_viewport_size({"width": width, "height": height})
                theme("dark" if width == 1440 else "light")
                all_of_it(width)
                for name, shape in want:
                    engine.held = []
                    page.evaluate("id => { history.pushState({}, '', `/work?workView=artifact:${id}`); dispatchEvent(new PopStateEvent('popstate')); }", name)
                    expect(place).to_have_attribute("data-content-skeleton", shape)
                    expect(place.locator("[aria-hidden=true]").first).to_be_visible()
                    box, bar = place.bounding_box(), page.locator("[data-artifact-item]").bounding_box()
                    assert box["width"] > bar["width"] - 2 and box["height"] > bar["height"] - 44, (name, box, bar)
                    ends = place.evaluate("one => { const at = one.getBoundingClientRect(); return Math.max(...[...one.querySelectorAll('[aria-hidden=true]')].map(part => part.getBoundingClientRect().bottom)) - at.top; }")
                    assert shape == "file" or ends > box["height"] * .9, (name, "it fills the place", ends, box)
                    shot(f"skeleton-{shape}-{name}-{width}")
                    engine.release()
                    expect(place).to_have_count(0)
                    page.wait_for_timeout(500)
                    shot(f"content-{shape}-{name}-{width}")
                    page.evaluate("history.back()")
                    expect(page.locator("[data-artifact-item]")).to_have_count(0)
            page.set_viewport_size({"width": 1440, "height": 940})
            theme("dark")
            show = lambda name: page.evaluate("id => { history.pushState({}, '', `/work?workView=artifact:${id}`); dispatchEvent(new PopStateEvent('popstate')); }", name)
            show("x_mp4")
            film = page.locator("[data-artifact-item] video")
            page.wait_for_function("() => document.querySelector('[data-artifact-item] video')?.readyState >= 2")
            before = film.bounding_box()
            assert film.evaluate("async one => { one.muted = true; await one.play(); one.pause(); one.currentTime = 1.5; await new Promise(done => one.onseeked = done); return [one.videoWidth, one.duration >= 1.9, one.currentTime >= 1.4]; }") == [640, True, True]
            assert film.bounding_box() == before
            shot("video-open")
            show("x_webm")
            expect(page.get_by_text("This video cannot be played here")).to_be_visible()
            began = time.time()
            show("x_large")
            expect(page.locator("[data-pdf-pages='2'] canvas").first).to_be_visible(timeout=30000)
            shot("large-pdf-open")
            passed(f"a video plays and can be moved through, a broken one says so, and a PDF of {len(engine.content['x_large']) / 1e6:.1f} MB has its first page after {time.time() - began:.1f} s")
            engine.held = []
            page.goto(PAGE + "/work?workView=artifact:a_0", wait_until="commit")
            expect(place).to_be_visible(timeout=60000)
            expect(page.locator("[data-artifact-item=a_0]")).to_be_visible()
            expect(place.locator("[aria-hidden=true]").first).to_be_visible()
            page.wait_for_timeout(300)
            shot("skeleton-after-reload")
            engine.release()
            expect(place).to_have_count(0)
            visit(ALL, named("Rose bakery"))
            page.evaluate("""() => { window.flashed = 0; new MutationObserver(() => { if (document.querySelector('[data-content-skeleton] [aria-hidden=true]')) window.flashed++; }).observe(document.body, { childList: true, subtree: true });
                history.pushState({}, '', '/work?workView=artifact:a_1'); dispatchEvent(new PopStateEvent('popstate')); }""")
            expect(page.get_by_text("Week 1", exact=True)).to_be_visible()
            print("skeletons seen with a fast Engine:", page.evaluate("window.flashed"), flush=True)
            passed("an item that opens has a skeleton of its own shape over the whole place, also after a reload")

        strange = [url for url in outside if not url.endswith("/cluaiz-tools/main/registry.json")]
        assert not strange and not errors, (strange, errors)
        browser.close()


def video(folder):
    """Two seconds of a test picture; needs ffmpeg"""
    import subprocess
    made = folder / "intro.mp4"
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "lavfi", "-i", "testsrc=size=640x360:rate=10:duration=2", "-pix_fmt", "yuv420p", "-movflags", "+faststart", str(made)], check=True)
    return made.read_bytes()


def pdf(size=0):
    """`size`: with a picture of noise, so that it has about as many bytes"""
    import io
    from reportlab.pdfgen import canvas
    data = io.BytesIO()
    sheet = canvas.Canvas(data)
    if size:
        from PIL import Image
        from reportlab.lib.utils import ImageReader
        side = int((size / 3) ** .5)
        noise = ImageReader(Image.frombytes("RGB", (side, side), os.urandom(side * side * 3)))
    for number in (1, 2):
        if size:
            sheet.drawImage(noise, 80, 200, 400, 400)
        sheet.drawString(80, 760, f"Page {number} of the report")
        sheet.showPage()
    sheet.save()
    return data.getvalue()


if __name__ == "__main__":
    run()
