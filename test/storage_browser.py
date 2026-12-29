"""Settings > Storage in the real App, against a made-up Engine.

python test/storage_browser.py [folder for pictures] [part of a case name]
PAGE is the address of the App (default http://localhost:1420), CHANNEL the browser (default msedge). The script answers for the
Engine itself; every other address, port 8000 included, is blocked.
"""
import os
import re
import sys
from pathlib import Path
from playwright.sync_api import expect, sync_playwright

PAGE = os.environ.get("PAGE", "http://localhost:1420")
ENGINE = "http://127.0.0.1:8023"
OUT = Path(sys.argv[1]) if len(sys.argv) > 1 else None
ONLY = sys.argv[2] if len(sys.argv) > 2 else ""
GB, MB = 1024 ** 3, 1024 ** 2


class Engine:
    """`gone`: answered as an older Engine does. `bin`: whether there is a bin. `count_after`: calls until counted."""

    def __init__(self, mode="bin", gone=(), bin=True, count_after=0, free=3.5 * GB, stores=None, default=None, broken=()):
        self.mode, self.gone, self.bin, self.count_after, self.free, self.broken = mode, gone, bin, count_after, free, set(broken)
        self.config = {"stores": stores or {}, "default": default or {}, "projects": {}, "sessions": {}}
        self.items = {"models": [("minicpm-v-4.7-35b:Q6_K", "MiniCPM-V 4.7 35B", 27.4 * GB), ("lfm2-8b:Q4_K_M", "LFM2 8B", 4.7 * GB)], "downloads": [("bonsai-9b", "Bonsai 9B", 1.5 * GB)], "chats": [("s1", "A very long chat title that goes on and on " * 3, 90 * MB)]}
        self.sent = []

    def usage(self, p):
        if self.count_after > 0:
            self.count_after -= 1
            return {"disk": None, "used_bytes": 0, "counted_at": None, "counting": True, "kinds": []}
        kinds = [{"kind": k, "bytes": sum(b for *_, b in v), "count": len(v)} for k, v in self.items.items()] + [{"kind": "engine", "bytes": 1.3 * GB, "count": None}, {"kind": "tools", "bytes": 0, "count": 0}, {"kind": "later", "bytes": 5, "count": 1}]
        answer = {"disk": {"name": "C:", "total_bytes": 474.7 * GB, "free_bytes": self.free}, "used_bytes": sum(k["bytes"] for k in kinds), "counted_at": "2026-12-29T10:00:00Z", "counting": False, "kinds": kinds}
        return {**answer, "largest": [{"id": i, "name": n, "bytes": b} for i, n, b in self.items.get(p["kind"], [])]} if "kind" in p else answer

    def call(self, method, p):
        self.sent.append((method, p))
        fail = lambda code, text: {"error": {"code": code, "message": text}}
        if method in self.broken:
            return fail(-32010, "The disk could not be read")
        if method in self.gone:
            return fail(-32601, f"No method {method}")
        if method in ("config.get", "config.set") and p["section"] == "delete":
            if "delete" in self.gone:
                return fail(-32602, "Unknown section")
            self.mode = p.get("patch", {}).get("mode", self.mode)
            return {"result": {"delete": {"mode": self.mode}}}
        if method in ("models.delete", "models.discard"):
            kind = "models" if method == "models.delete" else "downloads"
            if p.get("mode") == "bin" and not self.bin:
                return {"error": {"code": -32005, "message": "No bin takes this folder", "data": {"type": "no_bin"}}}
            name = p.get("model")
            self.items[kind] = [i for i in self.items[kind] if i[0] != name]
            return {"result": {"model": name, "dir": "C:/x", "removed": "C:/x", **({"went": p.get("mode")} if "delete" not in self.gone else {})}}
        if method == "storage.set_rule":
            self.config["default"] = p["rule"]
        return {"result": {
            "users.me": lambda: {"user": {"id": "u_owner", "name": "Owner"}, "working_org": "org_u_owner", "orgs": [{"id": "org_u_owner", "name": "Owner", "role": "owner", "personal": True}]},
            "models.list": lambda: [{"id": i, "name": n, "format": "gguf", "size": b} for i, n, b in self.items["models"]], "projects.list": lambda: {"projects": []}, "sessions.list": lambda: {"sessions": [], "next": None}, "rpc.discover": lambda: {"methods": []}, "orgs.list": lambda: {"orgs": []},
            "storage.usage": lambda: self.usage(p), "storage.session_config": lambda: self.config, "storage.status": lambda: {"file_count": 2, "total_size_bytes": 3 * MB},
            "storage.sync_status": lambda: {"replicas": [], "outboxes": {}}, "config.get": lambda: {p["section"]: {}}, "system.backup": lambda: {"path": "C:/b.zip"},
        }.get(method, lambda: {})()}

    def answer(self, route):
        request = route.request
        if not request.url.startswith(ENGINE):
            return route.abort()
        cors = {"Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*", "Access-Control-Allow-Methods": "*"}
        if request.method == "OPTIONS":
            return route.fulfill(status=204, headers=cors)
        if not request.url.endswith("/v1/cep"):
            return route.fulfill(json={"status": "ok", "chat_queued": 0}, headers=cors)
        body = request.post_data_json
        return route.fulfill(json={"jsonrpc": "2.0", "id": body["id"], **self.call(body["method"], body.get("params", {}))}, headers=cors)

    def asked(self, method):
        return [p for m, p in self.sent if m == method]


class Check:
    def __init__(self, page, engine, name):
        self.page, self.engine, self.name = page, engine, name
        page.goto(f"{PAGE}/settings?tab=storage", wait_until="commit")
        self.box = page.get_by_role("dialog", name="Settings")
        self.ready()

    def ready(self):
        if self.page.viewport_size["width"] < 768:  # A phone shows the menu of Settings first
            self.box.get_by_role("tab", name=re.compile("^Storage")).click(timeout=30000)
        expect(self.box.get_by_role("tab", name="Local storage")).to_be_visible(timeout=30000)

    def tab(self, name):
        self.box.get_by_role("tab", name=name).click()

    def button(self, name, **more):
        return self.page.get_by_role("button", name=name, **more)

    def open(self, kind):
        self.box.get_by_role("button", name=re.compile("^" + kind)).click()

    def says(self, text):
        expect(self.page.get_by_text(text).first).to_be_visible()

    def shot(self, tag=""):
        if OUT:
            OUT.mkdir(parents=True, exist_ok=True)
            self.page.wait_for_timeout(400)
            self.page.screenshot(path=OUT / f"{self.name}{tag}.png")

    def fits(self):
        wide = self.page.evaluate("[...document.querySelectorAll('[aria-label=Settings] *')].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.right > innerWidth + 1 && !e.closest('[role=tablist]') }).length")
        assert not wide, f"{wide} parts are wider than the window"


def bin_(c):
    c.says("used by Cluaiz on disk C, which holds 474.7 GB")
    c.says("Only 3.5 GB is free. Unfinished downloads take 1.5 GB.")
    c.open("Models")
    c.says("MiniCPM-V 4.7 35B")
    c.shot()
    c.button("Delete LFM2 8B").click()
    c.says(re.compile("Move LFM2 8B to the (Recycle Bin|Trash)"))
    c.shot("-question")
    assert not c.engine.asked("models.delete"), "Deleted before the answer"
    c.button(re.compile("^Move to")).click()
    c.says(re.compile("LFM2 8B was moved to the (Recycle Bin|Trash)"))
    expect(c.button("Delete LFM2 8B")).to_have_count(0)
    assert c.engine.asked("models.delete")[-1]["mode"] == "bin", "The choice was not sent"
    # A partial download has no bin, and its question says so
    c.button("Show them").click()
    c.button("Delete Bonsai 9B").click()
    c.says("It cannot be put back.")
    assert not c.engine.asked("models.discard"), "Deleted before the answer"
    expect(c.button(re.compile("^Move to"))).to_have_count(0)
    c.button("Delete permanently", exact=True).click()
    c.says("Bonsai 9B was deleted permanently.")
    expect(c.box.get_by_text("Unfinished downloads take")).to_have_count(0)


def for_good(c):
    c.open("Models")
    c.button("Delete LFM2 8B").click()
    c.says("It cannot be put back.")
    c.shot()
    c.button("Cancel").click()
    assert not c.engine.asked("models.delete"), "Cancel deleted it"
    c.button("Delete LFM2 8B").click()
    c.button("Delete permanently", exact=True).click()
    c.says("LFM2 8B was deleted permanently.")
    assert c.engine.asked("models.delete")[-1]["mode"] == "permanent"


def no_bin(c):
    c.open("Models")
    c.button("Delete LFM2 8B").click()
    c.button(re.compile("^Move to")).click()
    c.says(re.compile("The (Recycle Bin|Trash) cannot take it."))
    expect(c.button("Delete LFM2 8B")).to_have_count(1)
    c.button("Delete permanently", exact=True).click()
    c.says("LFM2 8B was deleted permanently.")
    assert [p["mode"] for p in c.engine.asked("models.delete")] == ["bin", "permanent"]


def choose(c):
    expect(c.page.get_by_role("radio")).to_have_count(2)
    c.page.get_by_role("radio", name=re.compile("^Delete permanently")).click()
    expect(c.page.get_by_role("radio", name=re.compile("^Delete permanently"))).to_be_checked()
    assert c.engine.mode == "permanent"


def old(c):
    c.says("in models and temporary media. A newer Engine counts the rest too.")
    expect(c.box.get_by_text("Not counted yet")).to_have_count(1)
    c.says("Not counted yet on this Engine:")
    c.says("Chats")
    c.says("Backups")
    for name in ("Move to", "Delete permanently"):
        expect(c.page.get_by_role("radio", name=re.compile("^" + name))).to_be_disabled()
    c.open("Models")
    c.says("27.4 GB")
    c.shot()
    c.button("Delete LFM2 8B").click()
    c.says("It cannot be put back.")
    assert not c.engine.asked("models.delete"), "Deleted before the answer"
    c.button("Delete permanently", exact=True).click()
    c.says("LFM2 8B was deleted permanently.")
    expect(c.button("Delete LFM2 8B")).to_have_count(0)
    assert "mode" not in c.engine.asked("models.delete")[-1], "An older Engine does not know the choice"
    c.button("Back up now").click()
    c.says("Backup saved to C:/b.zip")


def broken(c):
    c.says("Could not read the used space.")
    c.engine.broken.clear()
    c.button("Retry").first.click()
    c.says("used by Cluaiz")


def counting(c):
    c.says("Counting the files")
    expect(c.page.get_by_text("used by Cluaiz")).to_be_visible(timeout=15000)


def roomy(c):
    c.says("used by Cluaiz")
    expect(c.page.get_by_text("is free.", exact=False).filter(has_text="Only")).to_have_count(0)


def external(c):
    c.tab("External storage")
    c.says("Files stay on this computer.")
    c.shot("-empty")
    c.button("Connect storage").click()
    c.says("Bucket URL")
    c.button("Cancel").click()
    c.engine.config["stores"]["team-files"] = {"kind": "objects", "url": "s3://team-files"}
    c.page.reload(wait_until="commit")
    c.ready()
    c.tab("External storage")
    c.page.get_by_role("radio", name=re.compile("^team-files")).click()
    expect(c.page.get_by_role("radio", name=re.compile("^team-files"))).to_be_checked()
    assert c.engine.config["default"]["assets"] == "team-files"
    c.shot()


def database(c):
    c.tab("Database")
    c.says("office-db")
    expect(c.box.get_by_text("team-files")).to_have_count(0)
    c.button("Use as backup copy").click()
    expect(c.button("Stop backup copy")).to_be_visible()
    c.shot()
    c.button("Connect database").click()
    c.says("MongoDB")
    expect(c.page.get_by_text("S3-compatible storage for files")).to_have_count(0)


def looks(c):
    c.open("Chats")
    for name in ("Local storage", "External storage", "Database"):
        c.tab(name)
        c.page.wait_for_timeout(300)
        c.fits()
        c.shot("-" + name.split()[0].lower())


def looks_old(c):
    c.says("Not counted yet")
    c.fits()
    c.shot()


THEMES = ("dark", "jade", "ocean", "aubergine", "light", "jade-light", "ocean-light", "aubergine-light")
THEME_DEFAULTS = {
    "dark": ("#000000", "#fafafa", True),
    "jade": ("#080c0b", "#6fa898", True),
    "ocean": ("#080b0d", "#6b98ad", True),
    "aubergine": ("#0b090d", "#9d88b5", True),
    "light": ("#ffffff", "#18181b", False),
    "jade-light": ("#fafcfb", "#0c6b5b", False),
    "ocean-light": ("#fafbfc", "#216a85", False),
    "aubergine-light": ("#fbfafc", "#6b4a8c", False),
}
STORES = lambda: {"office-db": {"kind": "sql", "url": "postgres://x"}, "team-files": {"kind": "objects", "url": "s3://team-files"}}
OLD = {"gone": ("storage.usage", "delete")}
CASES = {"bin": (bin_, {}), "for-good": (for_good, {"mode": "permanent"}), "no-bin": (no_bin, {"bin": False}), "choose": (choose, {}), "old": (old, OLD), "broken": (broken, {"broken": ("storage.usage",)}),
         "counting": (counting, {"count_after": 2}), "roomy": (roomy, {"free": 200 * GB}), "external": (external, {}), "database": (database, {"stores": True}),
         "look-390-dark": (looks, {"stores": True}), "look-1024-light": (looks, {"stores": True}), "look-old-390-dark": (looks_old, OLD),
         **{f"theme-1440-{theme}": (looks, {"stores": True}) for theme in THEMES}}


def viewport_and_theme(name):
    if name.startswith("theme-"):
        parts = name.split("-", 2)
        return int(parts[1]), parts[2]
    if name.startswith("look-"):
        return int(name.split("-")[-2]), name.split("-")[-1]
    return 1440, "light"


def run():
    failed = False
    with sync_playwright() as runtime:
        browser = runtime.chromium.launch(channel=os.environ.get("CHANNEL", "msedge"))
        for name, (check, more) in CASES.items():
            if ONLY not in name:
                continue
            engine, errors = Engine(**{**more, **({"stores": STORES()} if "stores" in more else {})}), []
            width, theme = viewport_and_theme(name)
            context = browser.new_context(viewport={"width": width, "height": 1000})
            home = re.escape(PAGE.split("://")[1])
            context.route(re.compile(r"^https?://(?!" + home + "/)"), engine.answer)
            context.route_web_socket(re.compile(r"^wss?://(?!" + home + "/)"), lambda socket: None)
            bg, accent, is_dark = THEME_DEFAULTS[theme]
            slot = "darkAccent" if is_dark else "lightAccent"
            context.add_init_script(f"""if (window === top) {{ localStorage.setItem('cluaiz_connection_fallback', JSON.stringify({{ protocol: 'http', host: '127.0.0.1', port: 8023 }}));
                localStorage.setItem('cluaiz-theme-storage', JSON.stringify({{ state: {{ theme: '{theme}', {slot}: '{accent}', themeAccents: {{ '{theme}': '{accent}' }}, themeBackgrounds: {{ '{theme}': '{bg}' }} }}, version: 5 }})); }}""")
            page = context.new_page()
            page.set_default_timeout(10000)
            page.on("pageerror", lambda error: errors.append(str(error)))
            try:
                check(Check(page, engine, name))
                assert not errors, errors
                print("PASS", name, flush=True)
            except Exception as problem:
                if OUT:
                    OUT.mkdir(parents=True, exist_ok=True)
                    try:
                        page.screenshot(path=OUT / f"FAIL-{name}.png")
                    except Exception:
                        pass  # The page itself is gone; the reason below says why
                print("FAIL", name, str(problem)[:500], flush=True)
                failed = True
            context.close()
        browser.close()
    return failed


if __name__ == "__main__":
    sys.exit(run())
