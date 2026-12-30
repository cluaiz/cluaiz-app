"""The Cluaiz Store in the real App page, with made-up models and a made-up Engine: nothing is downloaded or installed.

python test/store_browser.py [folder for pictures]
PAGE is the address of the App (default http://localhost:1420), CHANNEL the browser (default chrome). The script answers for the
Engine itself; every other address, port 8000 included, is blocked.
"""
import json
import os
import re
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

PAGE = os.environ.get("PAGE", "http://localhost:1420")
ENGINE = "http://127.0.0.1:8023"
MOCK_MODELS = [
    {
        "id": "fam-alpha",
        "name": "Alpha",
        "provider": "AlphaLabs",
        "description": "Fast general chat family for local runs.",
        "logo": "",
        "architecture": "alpha",
        "created_at": "2026-10-01T00:00:00Z",
        "models": [
            {
                "id": "alpha-small",
                "name": "Alpha Small 2B",
                "hf_repo": "alphalabs/alpha-small-gguf",
                "description": "Small fast test model.",
                "task": ["chat", "coding"],
                "runtime_status": "supported",
                "parameters": "2B",
                "context_window": "8K",
                "created_at": "2026-10-01T00:00:00Z",
                "downloads": 5000,
                "discovery_status": "ready",
                "package_selector": {"allowed_quants": ["Q4_K_M"]},
                "package_variants": [
                    {
                        "id": "v-alpha-q4",
                        "quantTag": "Q4_K_M",
                        "format": "gguf",
                        "sizeBytes": 1200000000,
                        "primaryFile": "alpha-small-Q4_K_M.gguf",
                        "packageStatus": "ready",
                    }
                ],
            },
            {
                "id": "alpha-large",
                "name": "Alpha Large 8B",
                "hf_repo": "alphalabs/alpha-large-gguf",
                "description": "Larger uninstalled test model.",
                "task": ["chat"],
                "runtime_status": "supported",
                "parameters": "8B",
                "context_window": "16K",
                "created_at": "2026-10-02T00:00:00Z",
                "downloads": 4000,
                "discovery_status": "ready",
                "package_selector": {"allowed_quants": ["Q4_K_M"]},
                "package_variants": [
                    {
                        "id": "v-alpha-l-q4",
                        "quantTag": "Q4_K_M",
                        "format": "gguf",
                        "sizeBytes": 4800000000,
                        "primaryFile": "alpha-large-Q4_K_M.gguf",
                        "packageStatus": "ready",
                    }
                ],
            },
        ],
    },
    {
        "id": "fam-beta",
        "name": "Beta Vision",
        "provider": "BetaOrg",
        "description": "Vision family for image understanding.",
        "logo": "",
        "architecture": "beta",
        "created_at": "2026-10-05T00:00:00Z",
        "models": [
            {
                "id": "beta-vis-3b",
                "name": "Beta Vision 3B",
                "hf_repo": "betaorg/beta-vision-3b-onnx",
                "description": "ONNX vision model.",
                "task": ["vision"],
                "runtime_status": "supported",
                "parameters": "3B",
                "context_window": "4K",
                "created_at": "2026-10-05T00:00:00Z",
                "downloads": 1200,
                "discovery_status": "ready",
                "package_selector": {"allowed_quants": ["INT4"]},
                "package_variants": [
                    {
                        "id": "v-beta-int4",
                        "quantTag": "INT4",
                        "format": "onnx",
                        "sizeBytes": 1600000000,
                        "primaryFile": "beta-vis-3b-int4.onnx",
                        "packageStatus": "ready",
                    }
                ],
            }
        ],
    },
]

MOCK_INSTALLED = [
    {
        "id": "alpha-small-q4",
        "name": "Alpha Small 2B",
        "huggingface_repo": "alphalabs/alpha-small-gguf",
        "format": "gguf",
        "supported_tasks": ["chat", "coding"],
    }
]
OWN_MODEL = {"id": "my-own-7b", "name": "My Own 7B", "huggingface_repo": "somebody/my-own-7b", "format": "gguf", "supported_tasks": ["chat"]}


HALF_INSTALLED = "plugin 'math' is installed, but these tools it needs could not be installed: number-reader (404 Not Found)"
SKILLS = ("notes", "plans", "letters")
REGISTRY = {
    "registry.json": {"routing": {"plugins": "plugins/registry.json", "skills": "skills/registry.json"}},
    "skills/registry.json": {"category": "skills", "items": {name: f"{name}/package.json" for name in SKILLS}},
    **{f"skills/{name}/package.json": {"id": name, "hub_type": "skill", "name": name, "description": f"How to write {name}.", "latest_version": "1.0.0", "author": "Cluaiz"} for name in SKILLS},
    "plugins/registry.json": {"category": "plugins", "items": {"math": "math/package.json"}},
    "plugins/math/package.json": {"id": "math", "hub_type": "plugin", "name": "math", "description": "Exact sums.", "latest_version": "1.0.0", "author": "Cluaiz"},
}


class Engine:
    """What the Engine answers; `installed = None` is an Engine that cannot be reached"""

    def __init__(self):
        self.installed = MOCK_INSTALLED
        self.tools = []

    def answer(self, route):
        if self.installed is None:
            return route.abort()
        cors = {"Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*"}
        if route.request.method == "OPTIONS":
            return route.fulfill(status=204, headers=cors)
        if not route.request.url.endswith("/v1/cep"):
            return route.fulfill(json={"status": "ok"}, headers=cors)
        body = route.request.post_data_json
        known = {"models.list": self.installed, "tools.list": self.tools, "providers.list": {}}
        if body["method"] == "tools.install":  # the package is there, a tool it needs is not
            self.tools = [{"id": "math", "name": "math", "category": "plugin", "version": "1.0.0", "enabled": True, "description": "", "functions": []}]
            return route.fulfill(json={"jsonrpc": "2.0", "id": body.get("id"), "error": {"code": -32000, "message": HALF_INSTALLED}}, headers=cors)
        reply = {"result": known[body["method"]]} if body["method"] in known else {"error": {"code": -32601, "message": "not in this test"}}
        return route.fulfill(json={"jsonrpc": "2.0", "id": body.get("id"), **reply}, headers=cors)


def setup_routes(context, engine, outside):
    def handle(route):
        url = route.request.url
        if url.startswith(ENGINE + "/"):
            return engine.answer(route)
        if "/api/v1/registry/models" in url and "/readme" not in url:
            return route.fulfill(json=MOCK_MODELS, headers={"Access-Control-Allow-Origin": "*"})
        outside.append(url)
        return route.abort()

    context.route(re.compile(r"^https?://(?!" + re.escape(PAGE.split("://")[1]) + "/)"), handle)
    # Left without an answer: closing it makes the App connect again and again
    context.route_web_socket(re.compile(r"^wss?://(?!" + re.escape(PAGE.split("://")[1]) + "/)"), lambda socket: None)


def run():
    shots = Path(sys.argv[1] if len(sys.argv) > 1 else Path(__file__).resolve().parents[1] / ".agent" / "store-proof").resolve()
    shots.mkdir(parents=True, exist_ok=True)
    engine, outside, page_errors = Engine(), [], []
    with sync_playwright() as runtime:
        browser = runtime.chromium.launch(channel=os.environ.get("CHANNEL", "chrome"))
        context = browser.new_context(viewport={"width": 1440, "height": 940})
        setup_routes(context, engine, outside)
        context.add_init_script("""performance.setResourceTimingBufferSize(5000); if (!localStorage.getItem('cluaiz_connection_fallback')) {
            localStorage.setItem('cluaiz_connection_fallback', JSON.stringify({ protocol: 'http', host: '127.0.0.1', port: 8023 }));
            localStorage.setItem('cluaiz-theme-storage', JSON.stringify({ state: { theme: 'dark' }, version: 5 })); }""")
        page = context.new_page()
        page.set_default_timeout(15000)
        page.set_default_navigation_timeout(60000)
        page.on("pageerror", lambda error: page_errors.append(str(error)))
        store, rail = page.locator(".cl-store"), page.get_by_role("button", name="Cluaiz Store", exact=True)
        tabs = store.get_by_role("tablist", name="Store categories")
        tab = lambda name: tabs.get_by_role("tab", name=re.compile(rf"^{name}( \d+)?$"))
        families = store.locator(".store-card:not([data-size=row])")  # the rows below a short list are related items
        card = lambda name: store.get_by_role("article", name=name, exact=True)
        shot = lambda name: page.screenshot(path=str(shots / f"{name}.png"))
        passed = lambda text: print("PASS:", text, flush=True)

        def module(name):
            """The module the page itself uses: its address can carry a time stamp after an edit"""
            return page.evaluate("name => performance.getEntriesByType('resource').map(entry => entry.name).filter(url => url.includes(name)).at(-1)", name)

        def apply_theme(theme, scale=14):
            page.evaluate("""async ([path, theme, scale]) => { const settings = (await import(path)).useThemeStore.getState();
                settings.setTheme(theme); settings.setLocalFontSize(scale); }""", [module("/store/ui/useThemeStore.ts"), theme, scale])

        def set_download(download):
            page.evaluate("async ([path, download]) => (await import(path)).useModelDownloadStore.getState().setDownload(download)", [module("/extensions/modelDownloadStore.ts"), download])

        def visit(path):
            page.goto(PAGE + path, wait_until="commit")
            expect(store).to_be_visible(timeout=60000)

        def open_store(installed):
            engine.installed = installed
            page.goto(PAGE + "/", wait_until="commit")
            expect(rail).to_be_visible(timeout=60000)
            expect(page.get_by_role("status", name="Cluaiz is starting")).to_have_count(0, timeout=60000)
            rail.click()
            expect(store).to_be_visible(timeout=60000)

        def fits(selector):
            sizes = store.locator(selector).evaluate_all("nodes => nodes.map(el => ({ text: el.textContent, sw: el.scrollWidth, cw: el.clientWidth }))")
            assert sizes and all(size["sw"] <= size["cw"] + 1 for size in sizes), sizes

        # 1. The rail has one button for all of it, above Developer and Settings; what is built into Cluaiz is not in the Store
        open_store(MOCK_INSTALLED)
        expect(page).to_have_url(re.compile(r"/app-store(?:[?#].*)?$"))
        for gone in ("Models & Tools", "Apps"):
            expect(page.get_by_role("button", name=gone, exact=True)).to_have_count(0)
        heights = [page.get_by_role("button", name=name, exact=True).first.bounding_box()["y"] for name in ("Cluaiz Store", "Developer", "Settings")]
        assert heights == sorted(heights), heights
        for name in ("Project", "Library", "Website Widget"):
            expect(card(name)).to_have_count(0)
        shot("discover-1440-dark")
        passed("rail and front page")

        # 2. Light theme and a font of 17
        apply_theme("jade-light", 17)
        page.wait_for_timeout(300)
        fits("header .store-search")
        shot("discover-1440-light")

        # 3. A panel 400 wide: no card runs out of its box, light and dark
        store.evaluate("el => el.style.width = '400px'")
        page.wait_for_timeout(200)
        fits(".store-card")
        apply_theme("dark", 14)
        page.wait_for_timeout(200)
        fits(".store-card")
        store.evaluate("el => el.style.removeProperty('width')")
        passed("light, large font and 400 px")

        # 4. Search over everything, and nothing found
        search = store.get_by_role("searchbox", name="Search store")
        search.fill(" beta VISion 3B ")
        expect(store.get_by_role("article")).to_have_count(1)
        search.fill("no-such-app-889")
        expect(store.get_by_role("article")).to_have_count(0)
        expect(store.get_by_text('Nothing found for "no-such-app-889"')).to_be_visible()
        search.clear()
        passed("search")

        # 5. Tabs, apps near the end
        assert [text.split("\n")[0].strip() for text in tabs.get_by_role("tab").all_inner_texts()] == ["Discover", "Models", "Plugins", "Skills", "Connectors", "Apps", "Installed"]
        for name in ("Models", "Plugins", "Skills", "Connectors", "Apps", "Installed", "Discover"):
            tab(name).click()
            expect(tab(name)).to_have_attribute("aria-selected", "true")
        passed("tabs")

        # 6. Families, one filter and its removal; on a phone the filters open in a sheet
        tab("Models").click()
        expect(families).to_have_count(2)
        expect(card("Beta Vision").get_by_text("BetaOrg · 1 model", exact=True)).to_be_visible()
        shot("models-1440-dark")
        maker = store.get_by_role("group", name="Maker").get_by_role("button", name=re.compile("BetaOrg"))
        maker.click()
        expect(families).to_have_count(1)
        expect(card("Beta Vision")).to_be_visible()
        maker.click()
        expect(families).to_have_count(2)
        store.evaluate("el => el.style.width = '400px'")
        store.get_by_role("button", name="Filters", exact=True).click()
        page.get_by_role("dialog").get_by_text("BetaOrg", exact=True).click()
        shot("filters-sheet")
        page.get_by_role("button", name="Show 1", exact=True).click()
        expect(families).to_have_count(1)
        store.get_by_role("button", name="Remove filter BetaOrg").click()
        expect(families).to_have_count(2)
        store.evaluate("el => el.style.removeProperty('width')")
        passed("filters, wide and in a sheet")

        # 7. A model page opened from Discover survives a reload
        visit("/app-store?store=Discover&family=Alpha&model=alpha-small")
        for _ in range(2):
            expect(store.get_by_role("heading", name="Alpha Small 2B")).to_be_visible(timeout=30000)
            assert "model=alpha-small" in page.url, page.url
            page.reload(wait_until="commit")
        passed("a model page survives a reload")

        # 8. An Installed address does not show a model that is not installed, alone or with its whole family
        for address, name in (("family=Alpha&model=alpha-large", "Alpha Large 8B"), ("family=Beta%20Vision&model=beta-vis-3b", "Beta Vision 3B")):
            visit("/app-store?store=Installed&" + address)
            page.wait_for_timeout(1500)
            assert store.get_by_role("heading", name=name).count() == 0, f"{name} is not installed and is shown"
        passed("an Installed address hides what is not installed")

        # 9. Back to the list, then a phone
        visit("/app-store?store=Models")
        card("Alpha").get_by_role("button", name="Alpha", exact=True).click()
        expect(page).to_have_url(re.compile(r"family=Alpha"))
        page.get_by_role("button", name="Back to Models", exact=True).click()
        expect(families).to_have_count(2)
        page.set_viewport_size({"width": 400, "height": 840})
        page.wait_for_timeout(300)
        if not store.is_visible():
            rail.click()
        tab("Discover").click()
        expect(store.get_by_role("heading", name="What do you want to do?")).to_be_visible()
        assert store.evaluate("el => el.scrollWidth <= el.clientWidth + 1")
        shot("discover-phone")
        page.set_viewport_size({"width": 1440, "height": 940})
        passed("back, and a phone")

        # 10. The rail's button leaves an open family, and page and address say the same
        open_store(MOCK_INSTALLED)
        tab("Models").click()
        card("Alpha").get_by_role("button", name="Alpha", exact=True).click()
        expect(page.get_by_role("button", name="Back to Models", exact=True)).to_be_visible()
        rail.click()
        expect(page).to_have_url(re.compile(r"/app-store[?]store=Models$"))
        expect(families).to_have_count(2)
        expect(page.get_by_role("button", name="Back to Models", exact=True)).to_have_count(0)
        passed("the rail button leaves an open family")

        # 11. A model no public list has is under Installed, in its tab and in the last one, and only there
        open_store([OWN_MODEL])
        tab("Installed").click()
        expect(store.get_by_text("My Own 7B", exact=True)).to_be_visible()
        shot("installed-own-model")
        tab("Models").click()
        expect(store.get_by_text("My Own 7B", exact=True)).to_have_count(0)
        store.get_by_role("tab", name=re.compile("^Installed 1$")).last.click()
        expect(page).to_have_url(re.compile("view=installed"))
        expect(store.get_by_text("My Own 7B", exact=True)).to_be_visible()
        store.get_by_role("searchbox", name="Search local").fill("alpha")
        expect(store.get_by_text("My Own 7B", exact=True)).to_have_count(0)
        passed("Installed names a model outside the public list")

        # 12. An Engine that does not answer is said, and is not shown as nothing installed
        open_store(None)
        tab("Installed").click()
        expect(store.get_by_text("The Engine did not answer")).to_be_visible()
        expect(store.get_by_text("No model is installed yet")).to_have_count(0)
        expect(tab("Installed")).to_have_text("Installed")
        shot("engine-offline")
        tab("Skills").click()
        store.get_by_role("tablist", name="Skills to discover or yours").get_by_role("tab", name="Installed").click()
        expect(store.get_by_text("What is installed is not known until it does.")).to_be_visible()
        expect(store.get_by_text("No skill is installed yet")).to_have_count(0)
        engine.installed = MOCK_INSTALLED
        store.get_by_role("button", name="Retry Engine connection", exact=True).click()
        tab("Installed").click()
        expect(store.get_by_text("Alpha Small 2B", exact=True)).to_be_visible()
        expect(store.get_by_text("The Engine did not answer")).to_have_count(0)
        passed("an Engine that does not answer")

        # 13. Old addresses, and the Cloud tab of before; a list that cannot be loaded is said
        for old, now in (("/models-and-tools?section=models&family=Alpha", "store=Models&family=Alpha"), ("/toolkit?section=skills&list=installed", "store=Skills&view=installed"),
                         ("/models-and-tools?section=models&place=cloud", "store=Models&place=cloud"), ("/app-store?store=Cloud", "store=(Models&place=c|C)loud")):
            visit(old)
            expect(page).to_have_url(re.compile(now + "$"))
        expect(store.get_by_role("tab", name="Cloud", exact=True)).to_have_attribute("aria-selected", "true")
        expect(store.get_by_text("The provider list could not be loaded.")).to_be_visible()
        store.get_by_role("tab", name="Local", exact=True).click()
        expect(families).to_have_count(2)
        passed("old addresses, Local and Cloud")

        # 14. Keyboard alone: the name of a card, then its main button
        card("Beta Vision").get_by_role("button", name="Beta Vision", exact=True).focus()
        page.keyboard.press("Tab")
        assert page.evaluate("document.activeElement.textContent").strip() == "Download"
        page.keyboard.press("Shift+Tab")
        page.keyboard.press("Enter")
        expect(page).to_have_url(re.compile("family=Beta"))
        page.go_back()
        expect(families).to_have_count(2)
        passed("keyboard and the browser's Back")

        # 15. A running download shows on its card at once, and goes when it ends
        set_download({"target": "betaorg/beta-vision-3b-onnx:INT4", "percent": 42})
        expect(card("Beta Vision").get_by_role("button", name=re.compile("Downloading · 42%"))).to_be_visible()
        shot("downloading")
        set_download(None)
        expect(card("Beta Vision").get_by_role("button", name=re.compile("^Download"))).to_be_enabled()
        passed("a running download, live")

        # 16. What failed is said once, stays in sight where the button was pressed, on every tab, and goes with Dismiss
        def published(route):
            name = route.request.url.split("/cluaiz-tools/main/")[1].split("?")[0]
            return route.fulfill(json=REGISTRY[name], headers={"Access-Control-Allow-Origin": "*"}) if name in REGISTRY else route.abort()

        context.route("**/cluaiz-tools/main/**", published)
        visit("/app-store?store=Models")
        page.set_viewport_size({"width": 1440, "height": 420})
        failed = store.locator(".store-failed").get_by_role("alert")
        button = card("Beta Vision").get_by_role("button", name=re.compile("^Download"))
        expect(button).to_be_enabled()
        store.evaluate("el => el.scrollTo(0, el.scrollHeight)")
        assert store.evaluate("el => el.scrollTop") > 0
        button.click()
        expect(failed).to_have_count(1)
        expect(failed).to_contain_text("Download failed: not in this test")
        expect(failed).to_be_in_viewport(ratio=1)
        shot("failed-scrolled")
        page.set_viewport_size({"width": 1440, "height": 940})
        tab("Plugins").click()
        card("math").get_by_role("button", name=re.compile("^Install")).click()
        expect(failed).to_have_count(2)
        expect(failed.last).to_contain_text(HALF_INSTALLED)
        expect(card("math").get_by_role("button", name=re.compile("^Manage"))).to_be_visible()
        shot("failed-1440")
        card("math").get_by_role("button", name="math", exact=True).click()
        expect(store.get_by_text(HALF_INSTALLED)).to_have_count(1)
        for _ in range(2):
            failed.first.get_by_role("button", name="Dismiss").click()
        expect(failed).to_have_count(0)
        engine.tools = []
        page.set_viewport_size({"width": 400, "height": 840})
        visit("/app-store?store=Plugins")
        card("math").get_by_role("button", name=re.compile("^Install")).click()
        expect(failed).to_contain_text(HALF_INSTALLED)
        expect(failed).to_be_in_viewport(ratio=1)
        assert store.evaluate("el => el.scrollWidth <= el.clientWidth + 1")
        shot("failed-phone")
        passed("what failed is said, once")

        # 17. The cards of the front page share one row. Each slides by itself, waits under the pointer, and a dot leads to its slide; Pause stops all of them
        page.set_viewport_size({"width": 1440, "height": 940})
        open_store([])
        featured = store.get_by_role("region", name="Recommended for you")
        skills = featured.get_by_role("region", name="Skills")
        expect(skills.locator(".store-slide-dot")).to_have_count(3)
        tops = featured.locator("> .store-slides").evaluate_all("nodes => nodes.map(el => Math.round(el.getBoundingClientRect().top))")
        assert len(set(tops)) == 1, tops
        shown = lambda: skills.locator(".store-slide-dot[aria-current]").get_attribute("aria-label")
        first = shown()
        page.wait_for_function("name => document.querySelector('.store-slides[aria-label=Skills] .store-slide-dot[aria-current]').getAttribute('aria-label') !== name", arg=first, timeout=20000)
        page.wait_for_timeout(700)
        shot("slides-second-1440-dark")
        skills.hover()
        held = shown()
        page.wait_for_timeout(9000)
        assert shown() == held, (held, shown())
        skills.get_by_role("button", name=first).click()
        page.wait_for_timeout(900)
        assert shown() == first
        featured.get_by_role("button", name="Pause all").click()
        expect(featured.get_by_role("button", name="Play all")).to_be_visible()
        store.evaluate("el => el.style.width = '400px'")
        page.wait_for_timeout(300)
        fits(".store-card, .store-feature")
        # A narrow page has one card in a row, each as wide as the page
        tops = featured.locator("> .store-slides").evaluate_all("nodes => nodes.map(el => Math.round(el.getBoundingClientRect().top))")
        assert len(set(tops)) == len(tops), tops
        shot("slides-400-dark")
        store.evaluate("el => el.style.removeProperty('width')")
        passed("the cards of the front page")

        assert not page_errors, page_errors
        print("BLOCKED:", sorted({re.sub(r"^(https?://[^/]+).*", r"\1", url) for url in outside}))
        print("ALL_STORE_CHECKS_PASSED=1", flush=True)
        browser.close()


if __name__ == "__main__":
    run()
