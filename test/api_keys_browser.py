"""API keys and the login in the real App page (Settings > Security, Profile), against a made-up Engine that checks keys as the real one does.

python test/api_keys_browser.py [folder for pictures]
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
SESSION = "session-token-of-the-test"
OUT = Path(sys.argv[1]) if len(sys.argv) > 1 else None


class Engine:
    """`keys` by name; `old`: an Engine that shows the keys in its settings and replaces the whole `api_auth`"""

    def __init__(self):
        self.keys, self.required, self.old, self.storage, self.max, self.made = {}, False, False, "plain", 5, 0
        self.sent, self.patches = [], []

    def public(self):
        return [{"name": n, "hint": f"sk-cluaiz-…{k[-4:]}", "stored": "plain" if self.storage == "plain" else "hash", "created_at": "2026-12-28T00:00:00Z",
                 "expires_at": None, "expired": False, "last_used_at": None, "sources": "any", "scopes": [], "groups": [], "rate_limits": None, "limits": []} for n, k in self.keys.items()]

    def directory(self):
        return {"tokens": self.public(), "api_auth_required": self.required, "key_storage": self.storage}

    def auth(self):
        if self.old:
            return {"required": self.required, "tokens": [{"name": n, "token": k} for n, k in self.keys.items()]}
        return {"required": self.required, "tokens": [{"name": n, "hint": f"sk-cluaiz-…{k[-4:]}"} for n, k in self.keys.items()]}

    def settings(self, section):
        return {"engine": {"api_auth": self.auth(), "agent_security_mode": "sandboxed", "lazy_load_model": True, "stream_telemetry": False, "model_header_info": False,
                           "api_port": 8023, "api_host": "0.0.0.0", "active_slots": {}, "security_modes": []},
                "auth": {"max_api_keys": self.max, "key_storage": self.storage, "access_log": "denials", "app_access": True, "alert_bad_keys_per_minute": 10, "alert_expiry_days": 7,
                         "rate_limit": {"enabled": False, "limits": [{"max_requests": 60, "window_seconds": 60}], "failed_auth_per_minute": 20}, "oidc": {"issuer": "", "audience": "", "role_claim": ""}}}.get(section, {})

    def new_key(self):
        self.made += 1
        return f"sk-cluaiz-{self.made:028d}abcd"

    def call(self, method, params, owner):
        ok, no = (lambda value: {"result": value}), (lambda code, kind, text: {"error": {"code": code, "message": text, "data": {"type": kind}}})
        if method == "users.me":
            who = "u_owner" if owner else "u_token_key"
            return ok({"user": {"id": who, "name": "Owner" if owner else "key"}, "working_org": "p", "orgs": [{"id": "p", "name": "Personal", "role": "owner", "personal": True}]})
        if method == "orgs.list":
            return ok({"orgs": [{"id": "p", "name": "Personal", "personal": True, "owner": "u_owner", "members": []}]})
        if method == "security.access":
            return ok({"lines": []})
        if method == "security.summary":
            return ok({"keys": {}, "ips": {}})
        if method == "security.alerts":
            return ok({"alerts": []})
        if method == "config.get":
            section = params.get("section")
            return ok({section: self.settings(section)})
        if method == "config.set":
            patch = params["patch"]
            self.patches.append(patch)
            if "api_auth" in patch:
                if not owner:
                    return no(-32002, "forbidden", "Not allowed: needs owner")
                self.required = patch["api_auth"]["required"]
                if self.old:
                    self.keys = {k["name"]: k["token"] for k in patch["api_auth"].get("tokens", [])}
            self.max = patch.get("max_api_keys", self.max)
            self.storage = patch.get("key_storage", self.storage)
            return ok({params["section"]: self.settings(params["section"]), **({"note": "Backup: permission.json.bak"} if "key_storage" in patch else {})})
        if method.startswith("tokens."):
            if not owner:
                return no(-32002, "forbidden", "Not allowed: needs owner")
            name = params.get("name") or params.get("token")
            if method == "tokens.list":
                return ok(self.directory())
            if method == "tokens.create":
                if name in self.keys:
                    return no(-32602, "invalid_params", "A key with this name exists already")
                self.keys[name] = self.new_key()
                return ok({**self.directory(), "token": self.keys[name], "name": name, "user": f"u_token_{name}"})
            if name not in self.keys:
                return no(-32004, "token_not_found", "Token not found")
            if method == "tokens.show":
                return ok({"name": name, "token": self.keys[name]})
            if method == "tokens.rotate":
                self.keys[name] = self.new_key()
                return ok({**self.directory(), "token": self.keys[name], "name": name})
            del self.keys[name]
            return ok({**self.directory(), "revoked": name})
        return no(-32601, "method_not_found", f"No method {method}")

    def answer(self, route):
        request = route.request
        if not request.url.startswith(ENGINE):
            return route.abort()
        cors = {"Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*", "Access-Control-Allow-Methods": "*"}
        if request.method == "OPTIONS":
            return route.fulfill(status=204, headers=cors)
        bearer = (request.headers.get("authorization") or "").replace("Bearer ", "") or None
        known = bearer == SESSION or bearer in self.keys.values()
        if not request.url.endswith("/health") and ((bearer and not known) or (not bearer and self.required)):
            self.sent.append((bearer, 401))
            return route.fulfill(status=401, json={"code": "unauthorized", "message": "refused"}, headers=cors)
        self.sent.append((bearer, 200))
        if not request.url.endswith("/v1/cep"):
            return route.fulfill(json={"status": "ok"}, headers=cors)
        body = request.post_data_json
        return route.fulfill(json={"jsonrpc": "2.0", "id": body["id"], **self.call(body["method"], body.get("params", {}), bearer in (None, SESSION))}, headers=cors)


def run():
    engine, errors = Engine(), []
    with sync_playwright() as runtime:
        browser = runtime.chromium.launch(channel=os.environ.get("CHANNEL", "msedge"))
        context = browser.new_context(viewport={"width": 1440, "height": 940}, permissions=["clipboard-read", "clipboard-write"])
        home = re.escape(PAGE.split("://")[1])
        context.route(re.compile(r"^https?://(?!" + home + "/)"), engine.answer)
        context.route_web_socket(re.compile(r"^wss?://(?!" + home + "/)"), lambda socket: None)
        context.add_init_script("""if (!localStorage.getItem('cluaiz_connection_fallback')) {
            localStorage.setItem('cluaiz_connection_fallback', JSON.stringify({ protocol: 'http', host: '127.0.0.1', port: 8023 }));
            localStorage.setItem('cluaiz-theme-storage', JSON.stringify({ state: { theme: 'dark' }, version: 5 })); }""")
        page = context.new_page()
        page.set_default_timeout(15000)
        page.set_default_navigation_timeout(60000)
        page.on("pageerror", lambda error: errors.append(str(error)))

        def shot(name):
            if OUT:
                OUT.mkdir(parents=True, exist_ok=True)
                page.screenshot(path=OUT / f"{name}.png")

        def security():
            page.goto(f"{PAGE}/settings/security", wait_until="commit")
            expect(page.get_by_text("Require API Authentication")).to_be_visible(timeout=60000)

        row = lambda name: page.get_by_role("listitem").filter(has_text=name).filter(has=page.get_by_role("button", name="Replace"))
        button = lambda name: page.get_by_role("button", name=name, exact=True)
        # Settings is a dialog too: the newest one is what was just opened
        dialog = page.locator("[role=dialog], [role=alertdialog]").last

        def close_key():
            # Escape goes to the newest dialog that has taken the focus; pressed in the same instant it opens, it is for Settings
            page.wait_for_function("document.activeElement?.closest('[role=dialog]')?.innerText.includes('Copy key')")
            page.keyboard.press("Escape")
            expect(page.get_by_role("button", name="Copy key")).to_have_count(0)
        login = page.locator("div").filter(has_text=re.compile("^Require API Authentication")).get_by_role("switch").first
        token = lambda: page.evaluate("localStorage.getItem('cluaiz_api_token')")
        clipboard = lambda: page.evaluate("navigator.clipboard.readText()")

        security()
        expect(page.get_by_text("0 of 5 API keys used")).to_be_visible()
        expect(page.get_by_text("Rules for all API keys")).to_be_visible()
        shot("1-empty")
        page.get_by_label("API key name").fill("laptop")
        button("Create API key").click()
        expect(dialog.get_by_label("New API key")).to_have_value(engine.keys["laptop"])
        dialog.get_by_role("button", name="Copy key").click()
        expect(dialog.get_by_text("Copied")).to_be_visible()
        assert clipboard() == engine.keys["laptop"] and token() is None, "a new key must not become the App's own"
        close_key()
        expect(page.get_by_text("1 of 5 API keys used")).to_be_visible()
        print("PASS a key is made, shown and copied, and the App keeps its own access")

        row("laptop").get_by_role("button", name="Copy", exact=True).click()
        expect(page.get_by_text("Key laptop copied")).to_be_visible()
        row("laptop").get_by_role("button", name="Show key").click()
        expect(dialog.get_by_label("API key", exact=True)).to_have_value(engine.keys["laptop"])
        close_key()
        page.get_by_label("API key name").fill("laptop")
        button("Create API key").click()
        expect(page.get_by_text("A key with this name exists already")).to_be_visible()
        shot("2-list")
        print("PASS show, copy and a name used twice")

        old = engine.keys["laptop"]
        row("laptop").get_by_role("button", name="Replace").click()
        dialog.get_by_role("button", name="Replace key").click()
        expect(dialog.get_by_label("New API key")).to_have_value(re.compile("0002abcd$"))
        assert engine.keys["laptop"] != old
        close_key()
        print("PASS replace gives a new key")

        page.get_by_label("Maximum API keys").fill("1")
        button("Save rules").click()
        expect(page.get_by_text("All 1 keys are in use")).to_be_visible()
        expect(button("Create API key")).to_be_disabled()
        shot("3-limit")
        page.get_by_label("Maximum API keys").fill("5")
        button("Save rules").click()
        expect(page.get_by_text("1 of 5 API keys used")).to_be_visible()
        print("PASS the limit is the Engine's")

        # Login on in a browser without a key: connect first, a wrong key changes nothing
        login.click()
        expect(page.get_by_text("Connect this browser first")).to_be_visible()
        shot("4-connect-first")
        page.get_by_placeholder("Paste token here...").fill("sk-cluaiz-wrong")
        page.get_by_role("button", name="Connect").last.click()
        expect(page.get_by_text("The Engine does not know this key")).to_be_visible()
        assert token() is None and not engine.required
        page.get_by_placeholder("Paste token here...").fill(f"Bearer {SESSION}")
        page.get_by_role("button", name="Connect").last.click()
        expect(login).to_be_checked()
        assert engine.required and token() == SESSION and list(engine.keys) == ["laptop"], (engine.required, engine.keys)
        assert engine.patches[-1] == {"api_auth": {"required": True}}, engine.patches[-1]
        print("PASS the login goes on alone, after the browser has a working key")

        row("laptop").get_by_role("button", name="Remove").click()
        expect(dialog.get_by_text("It is the last key, and the login stays on")).to_be_visible()
        shot("5-last-key")
        dialog.get_by_role("button", name="Remove key").click()
        expect(page.get_by_text("0 of 5 API keys used")).to_be_visible()
        assert engine.required
        expect(login).to_be_checked()
        print("PASS the last key goes, the login stays, the App keeps working")

        # The Engine started again: the session token is another one, the login is on
        page.evaluate("localStorage.setItem('cluaiz_api_token', 'session-of-before')")
        before = len(engine.sent)
        page.goto(f"{PAGE}/settings/security", wait_until="commit")
        expect(page.get_by_text("This Engine needs a key")).to_be_visible(timeout=60000)
        page.wait_for_timeout(2500)
        wrong = [bearer for bearer, _ in engine.sent[before:] if bearer == "session-of-before"]
        assert token() is None and len(wrong) == 1, (token(), len(wrong))
        print("PASS a key that stopped working is sent once, then a new one is asked for")
        shot("6-needs-key")
        page.get_by_placeholder("Paste token here...").fill(SESSION)
        page.get_by_role("button", name="Connect").last.click()
        expect(login).to_be_checked()

        # Login off, and a revoked key left in the browser
        login.click()
        dialog.get_by_role("button", name="Disable").click()
        expect(login).not_to_be_checked()
        page.evaluate("localStorage.setItem('cluaiz_api_token', 'sk-revoked')")
        security()
        expect(page.get_by_text("0 of 5 API keys used")).to_be_visible()
        assert token() is None
        print("PASS login off: a dead key is dropped and the App goes on")

        # An older Engine replaces the whole api_auth: its keys must survive the switch
        engine.old, engine.keys = True, {"first": "sk-cluaiz-aaaa00001111", "second": "sk-cluaiz-bbbb00002222"}
        page.evaluate(f"localStorage.setItem('cluaiz_api_token', '{SESSION}')")
        security()
        login.click()
        dialog.get_by_role("button", name="Enable").click()
        expect(login).to_be_checked()
        assert list(engine.keys) == ["first", "second"], engine.keys
        engine.old, engine.required = False, False
        print("PASS an older Engine keeps its keys")

        # Hashed keys, and the way there from the Profile page
        security()
        page.get_by_label("Key storage").click()
        page.get_by_text("Shown once, then only a hash").last.click()
        button("Save rules").click()
        dialog.get_by_role("button", name="Hash keys").click()
        expect(row("first").get_by_text("Kept as a hash")).to_be_visible()
        expect(row("first").get_by_role("button", name="Show key")).to_have_count(0)
        shot("7-hashed")
        page.goto(f"{PAGE}/profile", wait_until="commit")
        page.get_by_role("tab", name="Apps", exact=True).click(timeout=60000)
        page.get_by_role("button", name=re.compile("^(Manage keys|Create a key)$")).click()
        expect(page.get_by_role("listitem").filter(has_text="second").get_by_text("cannot be shown again")).to_be_visible()
        expect(button("Copy key second")).to_have_count(0)
        shot("8-profile")
        print("PASS hashed keys, and Profile > Apps opens the list in Settings")

        for width, theme in [(390, "dark"), (1024, "light")]:
            page.set_viewport_size({"width": width, "height": 844})
            page.evaluate(f"localStorage.setItem('cluaiz-theme-storage', JSON.stringify({{ state: {{ theme: '{theme}' }}, version: 5 }}))")
            page.goto(f"{PAGE}/settings/security", wait_until="commit")
            if width < 600:  # A phone shows the list of sections first
                page.get_by_text("Security & Access").first.click(timeout=60000)
            expect(login).to_be_visible(timeout=60000)
            button("Create API key").scroll_into_view_if_needed()
            shot(f"9-{width}")
            page.get_by_label("Wrong keys allowed per minute").scroll_into_view_if_needed()
            shot(f"9-{width}-rules")
        assert not errors, errors
        browser.close()
    print("PASS no page errors")


if __name__ == "__main__":
    run()
