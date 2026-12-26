"""Run against isolated Vite on port 8011. Keep port 8000 and external services blocked."""
import json
import re
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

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


def setup_routes(page, blocked_8000, use_mock_catalogue=True):
    def handle_route(route):
        url = route.request.url
        if ":8000" in url:
            blocked_8000.append(url)
            route.abort()
            return
        if use_mock_catalogue and "/api/v1/registry/models" in url and "/readme" not in url:
            route.fulfill(
                status=200,
                content_type="application/json",
                headers={"Access-Control-Allow-Origin": "*"},
                body=json.dumps(MOCK_MODELS),
            )
            return
        if url.startswith("http://127.0.0.1:8011/"):
            route.continue_()
            return
        route.abort()

    page.route(re.compile(r"^https?://"), handle_route)
    page.route_web_socket(re.compile(r"^wss?://(?!127[.]0[.]0[.]1:8011/)"), lambda socket: socket.close())


def run():
    repo_root = Path(__file__).resolve().parents[1]
    out_dir = repo_root / ".agent" / "store-models-proof-2026-12-25"
    out_dir.mkdir(parents=True, exist_ok=True)
    theme_path = (repo_root / "src/store/ui/useThemeStore.ts").as_posix().lstrip("/")
    conn_path = (repo_root / "src/store/engine/useConnectionStore.ts").as_posix().lstrip("/")
    models_api_path = (repo_root / "src/api/engine/models/models.api.ts").as_posix().lstrip("/")

    with sync_playwright() as runtime:
        browser = runtime.chromium.launch(channel="chrome")
        context = browser.new_context(viewport={"width": 1440, "height": 940})
        page = context.new_page()
        blocked_8000 = []
        page_errors = []
        console_errors = []
        setup_routes(page, blocked_8000, use_mock_catalogue=True)
        page.on("pageerror", lambda err: page_errors.append(str(err)))
        page.on("console", lambda msg: console_errors.append(msg.text) if msg.type == "error" else None)
        page.set_default_timeout(15000)

        def apply_theme(theme, scale=14):
            page.evaluate("""async ([path, theme, scale]) => {
                const { useThemeStore } = await import('/@fs/' + path);
                const settings = useThemeStore.getState();
                settings.setTheme(theme);
                settings.setLocalFontSize(scale);
            }""", [theme_path, theme, scale])

        def patch_mock_installed(installed=MOCK_INSTALLED):
            page.evaluate("""async ([connPath, apiPath, installed]) => {
                const { useConnectionStore } = await import('/@fs/' + connPath);
                useConnectionStore.setState({ host: '127.0.0.1', port: 8011, protocol: 'http' });
                const { modelsApi } = await import('/@fs/' + apiPath);
                modelsApi.getInstalled = async () => {
                    if (!installed) throw new Error('The Engine did not answer');
                    return { count: installed.length, installed, models: installed };
                };
            }""", [conn_path, models_api_path, installed])

        def seed_mock_cache():
            page.evaluate("""() => {
                localStorage.removeItem('cluaiz_public_catalogue_v1:https://cluaiz.com/api/v1/registry/models');
            }""")

        page.goto("http://127.0.0.1:8011/", wait_until="commit")
        rail = page.get_by_role("button", name="Cluaiz Store", exact=True)
        expect(rail).to_be_visible(timeout=75000)
        seed_mock_cache()
        patch_mock_installed()

        # 1. Sidebar order + open Store
        store = page.locator(".cl-store")
        rail.click()
        expect(page).to_have_url(re.compile(r"/app-store(?:[?#].*)?$"))
        expect(store).to_be_visible(timeout=75000)
        apps = page.get_by_role("button", name="Apps", exact=True).filter(has=page.locator("svg"))
        assert page.get_by_role("button", name="Models & Tools", exact=True).first.bounding_box()["y"] < rail.bounding_box()["y"] < apps.bounding_box()["y"]
        expect(store.get_by_role("button", name="Open featured Project")).to_be_visible()
        expect(store.get_by_role("article")).to_have_count(3)
        expect(store.get_by_role("button", name="Open Project", exact=True)).to_have_text("Open")
        page.screenshot(path=str(out_dir / "store-1440-dark.png"))
        print("PASS: Store Discover 1440 dark", flush=True)

        # 2. Light theme + font size 17
        apply_theme("jade-light", 17)
        page.wait_for_timeout(300)
        assert store.locator("header .ui-field-label").evaluate("el => el.scrollWidth <= el.clientWidth")
        page.screenshot(path=str(out_dir / "store-1440-light.png"))
        print("PASS: Store Discover 1440 light", flush=True)

        # 3. 400px side-panel tile text overflow check (light + dark)
        store.evaluate("el => el.style.width = '400px'")
        page.wait_for_timeout(150)
        overflow_light = store.locator(".store-tile").evaluate_all(
            "nodes => nodes.map(el => ({ text: el.textContent, sw: el.scrollWidth, cw: el.clientWidth }))"
        )
        assert all(item["sw"] <= item["cw"] + 1 for item in overflow_light), overflow_light
        page.screenshot(path=str(out_dir / "store-400-light.png"))
        apply_theme("dark", 14)
        page.wait_for_timeout(200)
        overflow_dark = store.locator(".store-tile").evaluate_all(
            "nodes => nodes.map(el => ({ text: el.textContent, sw: el.scrollWidth, cw: el.clientWidth }))"
        )
        assert all(item["sw"] <= item["cw"] + 1 for item in overflow_dark), overflow_dark
        page.screenshot(path=str(out_dir / "store-400-dark.png"))
        store.evaluate("el => el.style.removeProperty('width')")
        print("PASS: 400px tiles no overflow (light+dark):", overflow_light, flush=True)

        # 4. Search & empty state
        search = store.get_by_role("searchbox")
        search.fill(" liBRary ")
        expect(store.get_by_role("article")).to_have_count(1)
        search.fill("no-such-app-889")
        expect(store.get_by_role("article")).to_have_count(0)
        expect(store.get_by_text("No bundled apps match your search.")).to_be_visible()
        search.clear()

        # 5. Category tabs
        nav = store.get_by_role("tablist", name="Store categories")
        for name in ("Models", "Plugins", "Skills", "Connectors", "Apps", "Discover"):
            btn = nav.get_by_role("tab", name=name, exact=True)
            btn.click()
            expect(btn).to_have_attribute("aria-selected", "true")

        # 6. Models family cards + working filter dropdown (1440 dark + 400 dark/light)
        nav.get_by_role("tab", name="Models", exact=True).click()
        expect(store.locator(".store-family-card")).to_have_count(2)
        expect(store.locator(".store-family-card", has_text="Beta Vision").get_by_text("1 model", exact=True)).to_be_visible()
        page.screenshot(path=str(out_dir / "models-1440-dark.png"))
        # Filter by provider BetaOrg -> only 1 family card!
        store.get_by_role("button", name="Filters", exact=True).click()
        page.get_by_text("Provider", exact=True).click()
        page.get_by_text("BetaOrg", exact=True).click()
        page.keyboard.press("Escape")
        expect(store.locator(".store-family-card")).to_have_count(1)
        expect(store.locator(".store-family-card h3", has_text="Beta Vision")).to_be_visible()
        store.get_by_role("button", name=re.compile(r"^Filters")).click()
        page.get_by_text("Clear", exact=False).first.click()
        page.keyboard.press("Escape")
        expect(store.locator(".store-family-card")).to_have_count(2)
        # 400px family grid check
        store.evaluate("el => el.style.width = '400px'")
        page.wait_for_timeout(150)
        page.screenshot(path=str(out_dir / "models-400-dark.png"))
        apply_theme("jade-light", 14)
        page.wait_for_timeout(200)
        page.screenshot(path=str(out_dir / "models-400-light.png"))
        store.evaluate("el => el.style.removeProperty('width')")
        apply_theme("dark", 14)
        print("PASS: Models family cards + filters + 400px", flush=True)

        # 7. Open a model page from Discover & RELOAD (Finding 1!)
        page.goto("http://127.0.0.1:8011/app-store?store=Discover&family=Alpha&model=alpha-small", wait_until="commit")
        expect(store).to_be_visible(timeout=75000)
        patch_mock_installed()
        expect(store.get_by_role("heading", name="Alpha Small 2B")).to_be_visible(timeout=15000)
        assert "model=alpha-small" in page.url, page.url
        page.reload(wait_until="commit")
        expect(store).to_be_visible(timeout=75000)
        patch_mock_installed()
        expect(store.get_by_role("heading", name="Alpha Small 2B")).to_be_visible(timeout=15000)
        assert "model=alpha-small" in page.url, page.url
        page.screenshot(path=str(out_dir / "model-detail-after-reload.png"))
        print("PASS: Finding 1 Discover model page survives reload", flush=True)

        # 8. Direct Installed link to an UNINSTALLED model must NOT show it (Finding 2!)
        page.goto("http://127.0.0.1:8011/app-store?store=Installed&family=Alpha&model=alpha-large", wait_until="commit")
        expect(store).to_be_visible(timeout=75000)
        patch_mock_installed()
        page.wait_for_timeout(600)
        assert store.get_by_role("heading", name="Alpha Large 8B").count() == 0, "Uninstalled model leaked on Installed link!"
        # Direct Installed link to an uninstalled model whose ENTIRE family is uninstalled
        page.goto("http://127.0.0.1:8011/app-store?store=Installed&family=Beta%20Vision&model=beta-vis-3b", wait_until="commit")
        expect(store).to_be_visible(timeout=75000)
        patch_mock_installed()
        page.wait_for_timeout(600)
        assert store.get_by_role("heading", name="Beta Vision 3B").count() == 0, "Uninstalled Beta model leaked!"
        print("PASS: Finding 2 Installed link blocks uninstalled models", flush=True)

        # 9. Back button + mobile width 400px Store screenshot
        page.goto("http://127.0.0.1:8011/app-store?store=Models", wait_until="commit")
        expect(store.locator(".store-family-card").first).to_be_visible(timeout=15000)
        store.locator(".store-family-card", has_text="Alpha").click()
        expect(page).to_have_url(re.compile(r"family=Alpha"))
        page.get_by_role("button", name="Back to All Families", exact=True).click()
        expect(store.locator(".store-family-card")).to_have_count(2)
        page.set_viewport_size({"width": 400, "height": 840})
        page.wait_for_timeout(200)
        if not store.is_visible():
            page.get_by_role("button", name="Cluaiz Store", exact=True).click()
        expect(store).to_be_visible()
        nav.get_by_role("tab", name="Discover", exact=True).click()
        expect(store.locator(".store-hero")).to_be_visible()
        assert store.evaluate("el => el.scrollWidth <= el.clientWidth + 1")
        page.screenshot(path=str(out_dir / "store-viewport-400.png"))

        page.set_viewport_size({"width": 1440, "height": 940})

        # 10. The rail's Store button leaves an open family, and the page and the URL say the same
        def open_store(installed):
            page.goto("http://127.0.0.1:8011/", wait_until="commit")
            expect(rail).to_be_visible(timeout=75000)
            patch_mock_installed(installed)
            rail.click()
            expect(store).to_be_visible(timeout=75000)

        open_store(MOCK_INSTALLED)
        nav.get_by_role("tab", name="Models", exact=True).click()
        store.locator(".store-family-card", has_text="Alpha").click()
        expect(page.get_by_role("button", name="Back to All Families", exact=True)).to_be_visible()
        rail.click()
        expect(page).to_have_url(re.compile(r"/app-store[?]store=Models$"))
        expect(store.locator(".store-family-card")).to_have_count(2)
        expect(page.get_by_role("button", name="Back to All Families", exact=True)).to_have_count(0)
        print("PASS: rail button leaves an open family", flush=True)

        # 11. Installed names a model the public list does not have, and only there
        own_model = {"id": "my-own-7b", "name": "My Own 7B", "huggingface_repo": "somebody/my-own-7b", "format": "gguf", "supported_tasks": ["chat"]}
        open_store([own_model])
        store.get_by_role("button", name="Installed", exact=True).click()
        expect(store.get_by_text("My Own 7B", exact=True)).to_be_visible()
        expect(store.get_by_text("No model families match these filters.")).to_have_count(0)
        page.screenshot(path=str(out_dir / "installed-own-model.png"), full_page=True)
        store.get_by_role("searchbox").fill("alpha")
        expect(store.get_by_text("My Own 7B", exact=True)).to_have_count(0)
        print("PASS: Installed names a model outside the public list", flush=True)

        # 12. An Engine that does not answer is said, and is not shown as nothing installed
        open_store(None)
        store.get_by_role("button", name="Installed", exact=True).click()
        expect(store.get_by_text("The Engine did not answer")).to_be_visible()
        expect(store.get_by_text("No model families match these filters.")).to_have_count(0)
        patch_mock_installed()
        store.get_by_role("button", name="Retry Engine connection", exact=True).click()
        expect(store.locator(".store-family-card")).to_have_count(1)
        expect(store.get_by_text("The Engine did not answer")).to_have_count(0)
        print("PASS: Installed says when the Engine does not answer", flush=True)

        print("BLOCKED_8000_COUNT:", len(blocked_8000), flush=True)
        print("PAGE_ERRORS:", page_errors, flush=True)
        print("CONSOLE_ERRORS:", [e for e in console_errors if "ERR_FAILED" not in e and "8000" not in e], flush=True)
        assert not page_errors, page_errors
        print("ALL_STORE_CHECKS_PASSED=1", flush=True)
        browser.close()


if __name__ == "__main__":
    run()
