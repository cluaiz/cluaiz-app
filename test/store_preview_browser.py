"""Package previews in the real Store page, with pictures drawn here and a made-up YouTube: python test/store_preview_browser.py [folder for pictures]

PAGE is the address of the App (default http://localhost:1420), CHANNEL the browser (default msedge). Every address that is not answered here is blocked.
"""
import os
import re
import struct
import sys
import zlib
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
sys.dont_write_bytecode = True
from store_browser import PAGE, Engine, setup_routes

HOST = "https://pictures.example.com/"
VIDEO = "https://youtu.be/abcdefghijk?si=track"
CORS = {"Access-Control-Allow-Origin": "*"}


def png(width, height, colour):
    """A synthetic picture: a frame, a head and a few lines"""
    rows = bytearray()
    for y in range(height):
        rows.append(0)
        for x in range(width):
            edge = x < 8 or y < 8 or x >= width - 8 or y >= height - 8
            line = 40 < y and (y // 24) % 2 and 40 < x < width * (0.5 + (y // 24 % 5) / 12)
            rows += bytes(colour if edge or y < 40 else (70, 74, 84) if line else (232, 234, 240))
    part = lambda name, data: struct.pack(">I", len(data)) + name + data + struct.pack(">I", zlib.crc32(name + data))
    return b"\x89PNG\r\n\x1a\n" + part(b"IHDR", struct.pack(">IIBBBBB", width, height, 8, 2, 0, 0, 0)) + part(b"IDAT", zlib.compress(bytes(rows))) + part(b"IEND", b"")


PICTURES = {"a.png": png(800, 450, (90, 70, 200)), "wide.png": png(1200, 200, (20, 140, 130)), "tall.png": png(240, 900, (200, 110, 30)), "b.png": png(800, 450, (40, 110, 210)), "pixel.png": png(1, 1, (0, 0, 0))}
picture = lambda name, alt="": {"url": HOST + name, "alt": alt or f"The picture {name}"}
LONG = "A report with its sources, opened beside the chat that asked for it, with the list of pages it read and the notes a person added by hand"
PREVIEWS = {
    "full": {"images": [picture("a.png", LONG), picture("wide.png"), picture("tall.png"), picture("dead.png"), picture("b.png")], "video": VIDEO},
    "plain": None,
    "dead": {"images": [picture("dead.png"), picture("pixel.png")]},
    "hostile": {"images": [{"url": "javascript:document.title='bad'//a.png", "alt": "x"}, {"url": "data:image/png;base64,AAAA", "alt": "x"}, {"url": HOST + "a.png?who=me", "alt": "x"}, {"url": "https://192.168.1.1/a.png", "alt": "x"}], "video": "https://vimeo.com/1"},
    "film": {"video": VIDEO},
    "late": {"images": [picture("a.png"), picture("dead.png"), picture("wide.png"), picture("b.png")]},
    "single": {"images": [picture("tall.png")]},
}
manifest = lambda name: {"id": name, "hub_type": "skill", "name": f"Skill {name}", "description": "Made for this test.", "latest_version": "1.0.0", "author": "Cluaiz", **({"preview": PREVIEWS[name]} if PREVIEWS[name] else {})}
REGISTRY = {"registry.json": {"routing": {"skills": "skills/family.json"}}, "skills/family.json": {"category": "skills", "items": {name: f"{name}/package.json" for name in PREVIEWS}}, **{f"skills/{name}/package.json": manifest(name) for name in PREVIEWS}}


def run():
    shots = Path(sys.argv[1] if len(sys.argv) > 1 else Path(__file__).resolve().parents[1] / ".agent" / "store-preview-proof").resolve()
    shots.mkdir(parents=True, exist_ok=True)
    outside, asked, youtube, errors = [], [], [], []
    with sync_playwright() as runtime:
        browser = runtime.chromium.launch(channel=os.environ.get("CHANNEL", "msedge"))
        context = browser.new_context(viewport={"width": 1440, "height": 940}, has_touch=True)
        setup_routes(context, Engine(), outside)
        # The dev server says nothing to this page: a file saved meanwhile would load it again in the middle of a check
        context.route_web_socket(re.compile(r"^ws" + re.escape(PAGE[4:]) + "/"), lambda socket: None)

        def published(route):
            name = route.request.url.split("/cluaiz-tools/main/")[1].split("?")[0]
            return route.fulfill(json=REGISTRY[name], headers=CORS) if name in REGISTRY else route.abort()

        def drawn(route):
            asked.append((route.request.url, route.request.headers.get("referer")))
            name = route.request.url[len(HOST):]
            return route.fulfill(body=PICTURES[name], content_type="image/png") if name in PICTURES else route.fulfill(status=404)

        def video(route):
            youtube.append((route.request.url, route.request.headers.get("referer")))
            return route.fulfill(body="<body style='background:#111;color:#fff;font:20px sans-serif'>The made-up player</body>", content_type="text/html")

        context.route("**/cluaiz-tools/main/**", published)
        context.route(HOST + "**", drawn)
        context.route(re.compile(r"^https://([\w.-]+\.)?(youtube|youtube-nocookie|ytimg|google)\.com/"), video)
        context.add_init_script("""if (!localStorage.getItem('cluaiz_connection_fallback')) {
            localStorage.setItem('cluaiz_connection_fallback', JSON.stringify({ protocol: 'http', host: '127.0.0.1', port: 8023 }));
            localStorage.setItem('cluaiz-theme-storage', JSON.stringify({ state: { theme: 'dark' }, version: 5 })); }""")
        page = context.new_page()
        page.set_default_timeout(15000)
        page.on("pageerror", lambda error: errors.append(str(error)))
        store, strip, viewer = page.locator(".cl-store"), page.get_by_role("region", name="Preview"), page.get_by_role("dialog")
        shot = lambda name: page.screenshot(path=str(shots / f"{name}.png"))
        passed = lambda text: print("PASS:", text, flush=True)
        current = viewer.locator(".store-viewer-slide:not([inert])")

        def visit(name):
            page.goto(PAGE + f"/app-store?store=Skills&package={name}", wait_until="commit")
            expect(store.get_by_role("heading", name=f"Skill {name}", exact=True)).to_be_visible(timeout=60000)

        def theme(name, scale=14):
            path = page.evaluate("() => performance.getEntriesByType('resource').map(entry => entry.name).filter(url => url.includes('/store/ui/useThemeStore.ts')).at(-1)")
            page.evaluate("async ([path, name, scale]) => { const settings = (await import(path)).useThemeStore.getState(); settings.setTheme(name); settings.setLocalFontSize(scale); }", [path, name, scale])

        # 1. The row: a video first, the pictures that load, whole whatever their shape; the dead one is gone; YouTube is not asked
        visit("full")
        tiles = strip.get_by_role("button")
        expect(strip.locator("img[data-waiting]")).to_have_count(0)
        expect(tiles).to_have_count(5)
        assert [tile.get_attribute("aria-label") for tile in tiles.all()] == ["Play the video of Skill full, from YouTube", f"Show large: {LONG}", "Show large: The picture wide.png", "Show large: The picture tall.png", "Show large: The picture b.png"]
        assert not youtube and asked and all(referer is None for _, referer in asked), (youtube, asked)
        assert store.evaluate("el => el.scrollWidth <= el.clientWidth + 1")
        shot("page-1440-dark")
        passed("the row of a package, and no word to YouTube")

        # 2. Large: opens at the pressed picture, arrows, Home, End, round the ends, Escape gives the focus back
        tiles.nth(2).click()
        expect(current.locator("img")).to_have_attribute("alt", "The picture wide.png")
        expect(viewer.get_by_text("3 of 5")).to_be_visible()
        shot("large-wide")
        for key, place in (("ArrowRight", "4 of 5"), ("ArrowRight", "5 of 5"), ("ArrowRight", "1 of 5"), ("ArrowLeft", "5 of 5"), ("Home", "1 of 5"), ("End", "5 of 5")):
            page.keyboard.press(key)
            expect(viewer.get_by_text(place)).to_be_visible()
            page.wait_for_timeout(250)
        page.keyboard.press("ArrowLeft")
        expect(current.locator("img")).to_have_attribute("alt", "The picture tall.png")
        page.wait_for_timeout(400)
        shot("large-tall")
        for _ in range(8):
            page.keyboard.press("Tab")
            assert viewer.evaluate("el => el.contains(document.activeElement)")
        page.keyboard.press("Escape")
        expect(viewer).to_have_count(0)
        expect(tiles.nth(2)).to_be_focused()
        # A dead picture that answers late leaves the row; the one behind it that is shown stays
        waiting = []
        context.route(HOST + "dead.png", lambda route: waiting.append(route))
        visit("late")
        expect(tiles).to_have_count(4)
        tiles.nth(2).click()
        expect(viewer.get_by_text("3 of 4")).to_be_visible()
        page.wait_for_timeout(500)
        for route in waiting:
            route.fulfill(status=404)
        expect(viewer.get_by_text("2 of 3")).to_be_visible()
        expect(current.locator("img")).to_have_attribute("alt", "The picture wide.png")
        page.keyboard.press("ArrowRight")
        expect(current.locator("img")).to_have_attribute("alt", "The picture b.png")
        page.keyboard.press("Escape")
        context.unroute(HOST + "dead.png")
        visit("full")
        assert not youtube, youtube
        passed("the large view with the keyboard")

        # 3. The video: only after a click, without cookies, one id and nothing else of the link; leaving it stops it
        tiles.first.click()
        expect(viewer.frame_locator("iframe").get_by_text("The made-up player")).to_be_visible()
        assert [url for url, _ in youtube] == ["https://www.youtube-nocookie.com/embed/abcdefghijk?autoplay=1&rel=0&playsinline=1"], youtube
        assert youtube[0][1] == PAGE + "/", youtube  # YouTube plays nothing for a page that does not name itself
        page.wait_for_timeout(300)
        shot("video")
        viewer.get_by_role("button", name="Next").click()
        expect(viewer.get_by_text("2 of 5")).to_be_visible()
        expect(viewer.locator("iframe")).to_have_count(0)
        viewer.get_by_role("button", name="Previous").click()
        expect(current.get_by_role("button", name=re.compile("^Play the video"))).to_be_visible()
        assert len(youtube) == 1
        page.keyboard.press("Escape")
        visit("film")
        expect(tiles).to_have_count(1)
        context.set_offline(True)
        tiles.first.click()
        expect(viewer.get_by_text("You are offline.")).to_be_visible()
        expect(viewer.get_by_role("button", name="Next")).to_have_count(0)
        shot("video-offline")
        context.set_offline(False)
        expect(viewer.locator("iframe")).to_have_count(1)
        page.keyboard.press("Escape")
        passed("the video: after a click, stopped when left, offline")

        # 4. Nothing to show leaves the page as it was
        for name in ("plain", "dead", "hostile"):
            visit(name)
            expect(store.get_by_text("Package ID")).to_be_visible()
            expect(strip).to_have_count(0)
        assert not any("who=me" in url or "192.168" in url for url in [url for url, _ in asked] + outside), "a refused address was asked"
        assert page.title() != "bad"
        shot("no-preview")
        passed("no preview, dead pictures, a mark of one pixel, refused addresses")

        # 5. Phone, a larger monospaced font, light
        page.set_viewport_size({"width": 390, "height": 840})
        visit("full")
        theme("light", 18)
        strip.scroll_into_view_if_needed()
        expect(tiles.nth(1).locator("img:not([data-waiting])")).to_be_visible()  # those further along load when they come near
        assert store.evaluate("el => el.scrollWidth <= el.clientWidth + 1")
        shot("page-390-light")
        tiles.nth(1).tap()
        expect(viewer.get_by_text("2 of 5")).to_be_visible()
        page.wait_for_timeout(300)
        shot("large-390")
        box = viewer.locator(".store-viewer-row").bounding_box()
        touch = context.new_cdp_session(page)
        point = lambda x: [{"x": x, "y": box["y"] + box["height"] / 2}]
        touch.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": point(320)})
        for x in range(300, 40, -20):
            touch.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": point(x)})
        touch.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
        expect(viewer.get_by_text("3 of 5")).to_be_visible()
        assert viewer.evaluate("el => el.scrollWidth <= el.clientWidth + 1")
        page.keyboard.press("Escape")
        passed("phone: the row, the large view, a finger")

        # 6. The front page: the package's own picture on its card, its kind's picture when it has none that loads
        for width, look in ((1440, "dark"), (1024, "light"), (390, "dark")):
            page.set_viewport_size({"width": width, "height": 940})
            page.goto(PAGE + "/app-store", wait_until="commit")
            slides = store.get_by_role("region", name="Skills", exact=True).first
            expect(slides.locator(".store-slide").first).to_be_visible(timeout=60000)
            theme(look)
            slides.scroll_into_view_if_needed()
            own = slides.locator(f"img[src^='{HOST}']")
            expect(own.first).to_be_visible()
            page.wait_for_timeout(500)
            for name in ("full", "single"):  # an ordinary and a very tall picture: the card keeps its height
                slides.get_by_role("button", name=f"Show Skill {name}").click()
                expect(slides.locator(".store-slide:not([inert])").get_by_role("article", name=f"Skill {name}")).to_be_visible()
                expect(slides.locator(".store-slide:not([inert]) img:not([data-waiting])")).to_be_visible()
                page.wait_for_timeout(500)
                shot(f"front-{width}-{look}-{name}")
            assert slides.bounding_box()["height"] < 420, slides.bounding_box()
        sources = slides.locator(".store-slide").evaluate_all("nodes => nodes.map(node => [node.querySelector('h2').textContent, node.querySelector('img').src])")
        assert len(sources) == 4 and any(source.startswith(HOST) for _, source in sources), sources
        print("SLIDES:", sources)
        passed("the front page")

        # 7. Less motion: the large view jumps
        page.emulate_media(reduced_motion="reduce")
        page.set_viewport_size({"width": 1440, "height": 940})
        visit("full")
        tiles.nth(1).click()
        page.keyboard.press("ArrowRight")
        page.wait_for_timeout(60)
        assert viewer.locator(".store-viewer-row").evaluate("el => el.scrollLeft === 2 * el.clientWidth")
        passed("less motion")

        assert not errors, errors
        print("ALL_PREVIEW_CHECKS_PASSED=1", flush=True)
        browser.close()


if __name__ == "__main__":
    run()
