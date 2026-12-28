"""The Library as in the desktop window: python test/library_desktop_browser.py [folder for pictures]

The page finds the commands of the desktop App (`engine_native_*`), as `nativeFetch.ts` calls them, and gets the answers an Engine really gave
(fixtures/artifacts_engine_answers.json): items of folders without `artifact.json`, so without a chat, a message or a project. Some requests are refused
first, as the App does when 32 are open. PAGE is the address of the App. Every other address, port 8000 included, is blocked.
"""
import json
import os
import re
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
sys.dont_write_bytecode = True
from library_page_browser import Engine
from store_browser import PAGE

REAL = json.loads((Path(__file__).parent / "fixtures" / "artifacts_engine_answers.json").read_text(encoding="utf-8"))
WINDOW = """if (window === top) { let last = 0; const open = new Map(), bytes = new TextEncoder();
    const commands = { boot_cluaiz_engine: () => 'ready', get_session_token: () => 'test',
        engine_native_start: async ({ request }) => { const answer = await window.engineAnswer(request.path, new TextDecoder().decode(new Uint8Array(request.body)));
            if (answer === null) throw 'Native request limit reached; close or cancel an existing response.';
            const id = `r${++last}`; open.set(id, bytes.encode(answer)); return id; },
        engine_native_head: () => ({ status: 200, headers: [['content-type', 'application/json']] }),
        engine_native_read: ({ id }) => { const rest = open.get(id); open.set(id, rest.slice(65536)); return rest.length ? { data: [...rest.slice(0, 65536)], done: false } : { data: [], done: true }; },
        engine_native_cancel: ({ id }) => open.delete(id),
        'plugin:opener|reveal_item_in_dir': ({ paths }) => { (window.shownInFolder ??= []).push(...paths); return null; } };
    window.__TAURI_EVENT_PLUGIN_INTERNALS__ = { unregisterListener() {} };
    window.__TAURI_INTERNALS__ = { metadata: { currentWindow: { label: 'main' }, currentWebview: { label: 'main', windowLabel: 'main' } }, transformCallback: () => ++last, unregisterCallback() {},
        convertFileSrc: path => path, invoke: async (name, given) => commands[name] ? commands[name](given) : null };
    localStorage.setItem('cluaiz-theme-storage', JSON.stringify({ state: { theme: 'dark' }, version: 5 })); }"""


def run():
    shots = Path(sys.argv[1] if len(sys.argv) > 1 else Path(__file__).resolve().parents[1] / ".agent" / "library-desktop-proof").resolve()
    shots.mkdir(parents=True, exist_ok=True)
    engine, asked, errors = Engine(), {}, []
    ids = {one["title"]: one["id"] for one in REAL["artifacts.list"]["artifacts"]}
    lost = {ids["Office move"]}

    def answer(path, body):
        if path != "/v1/cep":
            return json.dumps({"status": "ok"})
        call = json.loads(body)
        method, params = call["method"], call.get("params") or {}
        if method == "artifacts.get":
            asked[params["id"]] = asked.get(params["id"], 0) + 1
            if asked[params["id"]] == 1 or params["id"] in lost:
                return None
            found = REAL[method][params["id"]]
        elif method == "artifacts.list":
            found = {"artifacts": [], "total": 0, "next": None} if params.get("trash") else REAL[method]
        else:
            engine.files = []
            found = engine.reply(method, params)
        return json.dumps({"jsonrpc": "2.0", "id": call["id"], **({"result": found} if found is not None else {"error": {"code": -32601, "message": "not in this test"}})})

    with sync_playwright() as runtime:
        browser = runtime.chromium.launch(channel=os.environ.get("CHANNEL", "msedge"))
        context = browser.new_context(viewport={"width": 1440, "height": 940})
        context.route("**/*", lambda route: route.continue_() if route.request.url.startswith((PAGE, "data:", "blob:")) else route.abort())
        context.route_web_socket(re.compile(".*"), lambda socket: None)
        context.expose_function("engineAnswer", answer)
        context.add_init_script(WINDOW)
        page = context.new_page()
        page.on("pageerror", lambda error: errors.append(str(error)))
        expect.set_options(timeout=40000)
        page.goto(PAGE + "/library", wait_until="commit")
        preview = lambda name: page.locator("div.group", has=page.locator(f"[title='{name}']")).first.locator("[data-asset-preview]")
        expect(preview("Office move").locator("[data-card-reading]")).to_be_visible(timeout=60000)
        page.screenshot(path=str(shots / "reading.png"))
        for name in ("Harbour", "Photo"):
            expect(preview(name).locator("img")).to_have_js_property("complete", True)
            assert preview(name).locator("img").evaluate("one => one.naturalWidth") > 0, name
        expect(preview("Bakery page").locator("iframe")).to_have_attribute("data-drawn", "true")
        expect(preview("Leads").locator("[data-card-rows] td").nth(2)).to_have_text("Rao, Asha")
        expect(preview("Report")).to_have_text("PDF")
        assert ids["Report"] not in asked, "a kind without a preview is not read"
        print("PASS: each kind shows its content, also when the first request was refused", flush=True)
        expect(preview("Office move")).to_contain_text("The preview could not be read")
        page.screenshot(path=str(shots / "after.png"))
        assert asked[ids["Office move"]] >= 4, asked
        lost.clear()
        page.get_by_role("button", name="List View").click()
        page.get_by_role("button", name="Grid View").click()
        expect(preview("Office move").locator("[data-card-words]")).to_contain_text("The move takes three weeks")
        print("PASS: a card that could not be read says so, and reads again when it is drawn again", flush=True)
        # The file is on this computer: it is shown where it is, and nothing offers a second copy
        asked.setdefault(ids["Report"], 1)  # its first request is not refused here; that is checked above
        copies = []
        page.on("download", lambda one: copies.append(one))
        in_folder = lambda: page.evaluate("window.shownInFolder ?? []")
        path_of = lambda name: REAL["artifacts.get"][ids[name]]["path"]
        want = []
        for name in ("Leads", "Office move", "Report"):
            card = page.locator("div.group", has=page.locator(f"[title='{name}']")).first
            card.get_by_role("button", name="options").click()
            expect(page.get_by_text("Download", exact=True)).to_have_count(0)
            page.wait_for_timeout(300)
            page.screenshot(path=str(shots / "menu.png"))
            page.get_by_text("Show in folder", exact=True).click()
            want.append(path_of(name))
            page.wait_for_function("count => (window.shownInFolder ?? []).length === count", arg=len(want))
            expect(page.get_by_role("menuitem")).to_have_count(0)  # the menu has gone
        for name in ("Leads", "Office move"):
            page.locator(f"[title='{name}']").first.click()
            shown = page.locator("[data-artifact-item]")
            expect(shown.get_by_role("button", name=re.compile("^Download"))).to_have_count(0)
            shown.get_by_role("button", name="Show in folder").click()
            want.append(path_of(name))
            page.wait_for_function("count => (window.shownInFolder ?? []).length === count", arg=len(want))
            page.screenshot(path=str(shots / f"open-{name.split()[0].lower()}.png"))
            shown.get_by_role("button", name=re.compile("^Back")).first.click()
        assert in_folder() == want, (in_folder(), want)
        assert not copies, copies
        print("PASS: an item is shown in its folder, from its menu and when it is open, and there is no download", flush=True)
        # The Artifacts page has it on each item, beside the folder as the system writes it
        page.goto(PAGE + "/work?workView=artifacts", wait_until="commit")
        row = page.locator("[data-artifact-file]").filter(has=page.locator("[title='Leads']"))
        expect(row.locator("[data-artifact-folder]")).to_contain_text(path_of("Leads").rsplit("\\", 1)[0], timeout=60000)
        page.wait_for_timeout(1000)
        page.screenshot(path=str(shots / "artifacts.png"))
        row.get_by_role("button", name="Show in folder").click()
        page.wait_for_function("(window.shownInFolder ?? []).length === 1")
        assert in_folder() == [path_of("Leads")], in_folder()
        print("PASS: on the Artifacts page an item says its folder and opens it", flush=True)
        assert not errors, errors
        browser.close()


if __name__ == "__main__":
    run()
