"""What is on screen in the first 600 ms after a click on Library or Projects, in the real App page: python test/library_open_browser.py [folder for pictures]

PAGE is the address of the App (default http://localhost:1420), CHANNEL the browser (default msedge). The script answers for the
Engine itself; every other address, port 8000 included, is blocked and counted.
"""
import json
import os
import re
import sys
import time
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
sys.dont_write_bytecode = True
from library_page_browser import Engine
from store_browser import PAGE, setup_routes

FROM = ("New Chat", "Open Workspace", "Projects", "Agents", "Cluaiz Store", "Profile", "Settings")
# Every drawn frame: what the page is called, what says it is loading, the code workspace, and how many cards or projects there are
RECORD = """name => { const seen = window.seen = []; const button = document.querySelector(`button[aria-label='${name}']`); const start = performance.now(); button.click();
    const look = () => { const at = performance.now() - start, shown = one => one.getClientRects().length > 0, all = query => [...document.querySelectorAll(query)].filter(shown);
        seen.push({ at: Math.round(at), title: all('header').map(one => one.innerText.trim().split('\\n')[0]).join('|'), busy: all('[aria-busy=true],[role=status]').map(one => one.getAttribute('aria-label') || one.innerText.trim()).filter(Boolean),
            workspace: all("[aria-label='Close workspace']").length, panel: all('[data-sidebar-surface]').length, search: all('input').map(one => one.placeholder).filter(Boolean), cards: all('[data-asset-name]').length, drawn: all('[data-asset-preview]').filter(one => one.querySelector('img, [data-card-words], [data-card-rows], iframe')).length, projects: document.body.innerText.includes('Rose bakery shop') });
        if (at < 600) requestAnimationFrame(look); else window.done = true; };
    window.done = false; requestAnimationFrame(look); }"""


def run():
    shots = Path(sys.argv[1] if len(sys.argv) > 1 else Path(__file__).resolve().parents[1] / ".agent" / "library-open-proof").resolve()
    shots.mkdir(parents=True, exist_ok=True)
    engine, outside, errors, slow = Engine(), [], [], {"by": 0}
    answer = engine.reply

    def reply(method, params):
        if method in ("artifacts.list", "sessions.files", "projects.list"):
            time.sleep(slow["by"])
        if method == "artifacts.get" and params["id"] not in engine.content:
            return None  # it is gone meanwhile
        return answer(method, params)

    engine.reply = reply
    with sync_playwright() as runtime:
        browser = runtime.chromium.launch(channel=os.environ.get("CHANNEL", "msedge"))
        context = browser.new_context(viewport={"width": 1440, "height": 940})
        setup_routes(context, engine, outside)
        context.route_web_socket(re.compile(r"^ws" + re.escape(PAGE[4:]) + "/"), lambda socket: None)
        # A split that was opened beside a chat once is remembered by the App: it must not come along to another page
        context.add_init_script("""if (window === top && !localStorage.getItem('cluaiz_connection_fallback')) {
            localStorage.setItem('cluaiz_connection_fallback', JSON.stringify({ protocol: 'http', host: '127.0.0.1', port: 8023 }));
            localStorage.setItem('cluaiz-layout-storage', JSON.stringify({ state: { splitPaneWidth: 50 }, version: 0 }));
            localStorage.setItem('cluaiz-theme-storage', JSON.stringify({ state: { theme: 'dark' }, version: 5 })); }""")
        page = context.new_page()
        page.set_default_timeout(20000)
        expect.set_options(timeout=20000)
        page.on("pageerror", lambda error: errors.append(str(error)))
        rail = lambda name: page.locator(f"button[aria-label='{name}']").first
        cards = page.locator("[data-asset-name]")

        def opened(name, shot=None):
            page.evaluate(RECORD, name)
            if shot:
                page.wait_for_timeout(120)
                page.screenshot(path=str(shots / f"{shot}.png"))
            page.wait_for_function("window.done", timeout=30000)
            return page.evaluate("window.seen")

        def right(frames, what, mark):
            wrong = [one for one in frames if one["workspace"] or any("workspace" in word.lower() for word in one["busy"]) or not any(mark in word for word in one["search"])]
            assert not wrong, (what, wrong[:2])
            if mark == "Search the Library":
                assert not any(one["panel"] for one in frames), (what, "the panel with the chats is there")

        # 1. The first opening, with an Engine that takes a second: the frame of the page itself
        page.goto(PAGE + "/", wait_until="commit")
        expect(rail("Library")).to_be_visible(timeout=60000)
        page.wait_for_timeout(1500)
        slow["by"] = 1
        frames = opened("Library", "first-opening")
        right(frames, "first opening", "Search the Library")
        expect(cards.first).to_be_visible()
        # What is near the screen fills in by itself
        page.wait_for_function("[...document.querySelectorAll('[data-asset-preview] img')].filter(one => one.complete && one.naturalWidth).length >= 3")
        page.wait_for_timeout(1500)
        filled = page.evaluate("document.querySelectorAll('[data-asset-preview] :is(img, [data-card-words], [data-card-rows])').length")
        page.screenshot(path=str(shots / "first-opening-filled.png"))
        print("PASS: the first opening shows the frame of the Library; loading says", sorted({word for one in frames for word in one["busy"]}), flush=True)

        # 2. From everywhere, still with the slow Engine: the last list is there at once
        for name in FROM:
            rail(name).click()
            page.wait_for_timeout(1200)
            if name == "Open Workspace":
                expect(page.locator("[aria-label='Close workspace']")).to_be_visible()
            slug = name.lower().replace(" ", "-")
            page.screenshot(path=str(shots / f"before-{slug}.png"))
            frames = opened("Library", f"library-from-{slug}")
            right(frames, name, "Search the Library")
            assert frames[0]["cards"] > 0 and frames[0]["drawn"] >= filled, (name, filled, frames[0])
            print(f"PASS: from {name}: {frames[0]['cards']} cards, {frames[0]['drawn']} with their content, in the first frame at {frames[0]['at']} ms, {len(frames)} frames the same page", flush=True)
        for name in ("New Chat", "Library", "Open Workspace"):
            if name == "New Chat":
                rail("Projects").click()
                expect(page.get_by_text("Rose bakery shop").first).to_be_visible()
            rail(name).click()
            page.wait_for_timeout(1200)
            frames = opened("Projects", f"projects-from-{name.lower().replace(' ', '-')}")
            right(frames, name, "Search projects")
            assert frames[0]["projects"], (name, frames[0])
            print(f"PASS: Projects from {name}: its list in the first frame at {frames[0]['at']} ms", flush=True)
        # The Library is the rail and the page; what was chosen for the panel elsewhere stays
        panel, saved = page.locator("[data-sidebar-surface]"), lambda: page.evaluate("JSON.parse(localStorage.getItem('cluaiz-layout-storage')).state.sidebarCollapsed")
        rail("Library").click()
        expect(cards.first).to_be_visible()
        before = saved()
        assert page.locator("main").bounding_box()["x"] < 80, page.locator("main").bounding_box()
        page.keyboard.press("Control+b")
        rail("Search the Library").hover()
        page.wait_for_timeout(700)
        expect(panel).to_have_count(0)
        assert saved() == before and page.get_by_label("Open Sidebar").count() == 0
        named = page.locator("[title='Rose bakery']").first
        named.click()
        expect(page.locator("[data-artifact-item]")).to_be_visible()
        rail("Search the Library").click()
        expect(page.locator("[data-artifact-item]")).to_have_count(0)
        expect(page.get_by_placeholder("Search the Library")).to_be_focused()
        rail("New Chat").click()
        expect(panel).to_be_visible()
        rail("Projects").click()
        expect(panel).to_be_visible()
        rail("Library").click()
        expect(panel).to_have_count(0)
        print("PASS: no panel, drawer or list beside the Library; Chat and Projects have theirs as before", flush=True)
        # A phone opens the page, and Back leads to the chats
        page.set_viewport_size({"width": 390, "height": 844})
        page.goto(PAGE + "/library", wait_until="commit")
        expect(cards.first).to_be_visible(timeout=60000)
        page.screenshot(path=str(shots / "phone.png"))
        page.get_by_role("button", name="Back to Chats").click()
        expect(page.get_by_placeholder("Search chats...")).to_be_visible()
        assert "/library" not in page.url
        rail("Library").click()
        expect(cards.first).to_be_visible()
        print("PASS: a phone opens the page itself, Back leads to the chats", flush=True)
        page.set_viewport_size({"width": 1920, "height": 1080})
        page.evaluate("localStorage.setItem('cluaiz-theme-storage', JSON.stringify({ state: { theme: 'dark', fontFamily: \"Consolas, monospace\", localFontSize: 18 }, version: 5 }))")
        page.goto(PAGE + "/library", wait_until="commit")
        expect(cards.first).to_be_visible(timeout=60000)
        page.wait_for_timeout(2500)
        page.screenshot(path=str(shots / "wide-1920-large-font.png"))
        # 3. What changed meanwhile comes without a loading screen
        rail("New Chat").click()
        engine.fill(3, sent=False)
        rail("Library").click()
        expect(cards).to_have_count(3)
        print("PASS: the list behind is read again and replaces the old one", flush=True)
        assert not errors, errors
        # The App itself asks for the list of tools when a chat opens, and Settings for the public list of models
        assert not [url for url in outside if not url.endswith(("/cluaiz-tools/main/registry.json", "//models.dev/api.json")) and "fonts.googleapis.com" not in url], outside
        browser.close()


if __name__ == "__main__":
    run()
