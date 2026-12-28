"""Chrome checks for App key security against an isolated Engine build."""
import json
import os
import re
import socket
import subprocess
import sys
from pathlib import Path
from tempfile import TemporaryDirectory
from time import monotonic, sleep
from urllib.error import HTTPError
from urllib.request import ProxyHandler, Request, build_opener

from playwright.sync_api import expect, sync_playwright

APP_ROOT = Path(__file__).resolve().parents[1]
APP = "http://127.0.0.1:1421"
ENGINE = "http://127.0.0.1:8011"
OPENER = build_opener(ProxyHandler({}))


def wait_for(process, url):
    deadline = monotonic() + 45
    while monotonic() < deadline and process.poll() is None:
        try:
            with OPENER.open(url, timeout=2):
                return
        except OSError:
            sleep(0.25)
    raise RuntimeError(f"Test server did not respond: {url}")


def cep(method, params, token):
    payload = {"jsonrpc": "2.0", "id": 1, "method": method, "params": params}
    request = Request(ENGINE + "/v1/cep", data=json.dumps(payload).encode(),
                      headers={"Content-Type": "application/json", "Authorization": f"Bearer {token}"})
    try:
        with OPENER.open(request, timeout=10) as response:
            return response.status, json.load(response)
    except HTTPError as error:
        return error.code, json.load(error)


def check_runtime_settings(page, owner):
    cases = [
        ("engine", "serving", "queue_timeout_seconds", 15),
        ("engine", "ops", "usage_max_days", 30),
        ("vector", "embeddings", "sources.note.enabled", False),
    ]
    for tab, section, field, target in cases:
        page.goto(APP + f"/settings?tab={tab}", wait_until="commit")
        control = page.locator(f'[name="{field}"]')
        form = page.locator("form").filter(has=control)
        if isinstance(target, bool):
            value = control.input_value(timeout=15000)
            target = value != "true"
            control.select_option(str(target).lower())
        else:
            value = control.input_value(timeout=15000)
            target = target if int(value) != target else target + 1
            control.fill(str(target))
        form.get_by_role("button", name="Save settings", exact=True).click()
        expect(page.get_by_text("Settings saved.", exact=True)).to_be_visible()
        status, reply = cep("config.get", {"section": section}, owner)
        result = reply.get("result", {}).get(section, {})
        for key in field.split("."):
            result = result[key]
        assert status == 200 and result == target
    print("Chrome: saved serving, operations and embedding settings and read all three changes from the Engine.", flush=True)


def check_chrome(owner):
    connection = {"protocol": "http", "host": "127.0.0.1", "port": 8011}
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel="chrome", headless=True)
        context = browser.new_context()
        context.add_init_script(f"""if (window.top === window) {{
            localStorage.setItem('cluaiz_connection_fallback', {json.dumps(json.dumps(connection))});
            localStorage.setItem('cluaiz_api_token', {json.dumps(owner)});
        }}""")
        context.route(re.compile(r"^https?://(?!127[.]0[.]0[.]1:(?:1421|8011)(?:/|$))"), lambda route: route.abort())
        page = context.new_page()
        page.goto(APP + "/profile", wait_until="commit")
        page.get_by_label("API key name").fill("browser_check", timeout=25000)
        page.get_by_text("Expiry and access limits", exact=True).click()
        page.locator('select[name="expiry"]').select_option("30")
        page.locator('select[name="sources"]').select_option("loopback")
        page.get_by_label("read", exact=True).press("Space")
        page.get_by_label("CEP method groups").fill("models")
        page.get_by_role("button", name="Add request limit").click()
        page.get_by_label("Requests for limit 1").fill("1")
        page.get_by_label("Seconds for limit 1").fill("3600")
        page.get_by_role("button", name="Create API key", exact=True).click()
        token = page.get_by_label("New API key").input_value()
        assert token
        expect(page.get_by_text("u_token_browser_check", exact=True)).to_be_visible()
        page.keyboard.press("Escape")
        page.get_by_role("button", name="Show key", exact=True).click()
        assert page.get_by_label("API key", exact=True).input_value() == token
        page.keyboard.press("Escape")
        status, _ = cep("models.list", {}, token)
        assert status == 200
        status, result = cep("models.list", {}, token)
        assert status == 429 and result.get("code") == "rate_limited"
        print("Chrome: API key creation, expiry, plain reveal and CEP rate limit (200, 429).", flush=True)

        page.goto(APP + "/settings?tab=security", wait_until="commit")
        page.locator('select[name="key_storage"]').select_option("hash", timeout=25000)
        page.get_by_role("button", name="Save API key policy").click()
        page.get_by_role("button", name="Hash keys", exact=True).click()
        expect(page.get_by_text("permission.json.bak", exact=False)).to_be_visible()
        log = page.get_by_role("heading", name="API access log")
        expect(log).to_be_visible()
        page.get_by_label("Key name", exact=True).fill("browser_check")
        page.get_by_role("button", name="Filter access log").click()
        expect(page.get_by_role("cell", name="rate limited", exact=True).first).to_be_visible()
        page.get_by_role("button", name="Manage API keys").click()
        expect(page.get_by_text("browser_check", exact=False).first).to_be_visible(timeout=15000)
        expect(page.get_by_role("button", name="Show key", exact=True)).to_have_count(0)
        page.get_by_role("button", name="Replace", exact=True).click()
        page.get_by_role("button", name="Replace key", exact=True).click()
        assert page.get_by_label("New API key").input_value() != token
        page.keyboard.press("Escape")
        page.get_by_role("button", name=re.compile("^Notifications")).first.click()
        expect(page.get_by_role("heading", name="Engine security alerts")).to_be_visible()
        page.get_by_role("button", name="Mark all security alerts as read").click()
        expect(page.get_by_role("button", name="Mark all security alerts as read")).to_have_count(0)
        print("Chrome: hash migration backup path, access log filter, hidden reveal, rotation and alert read state.", flush=True)
        check_runtime_settings(page, owner)
        browser.close()


def main(binary, preview):
    for port in (1421, 8011):
        with socket.socket() as available:
            available.bind(("127.0.0.1", port))
    with TemporaryDirectory(prefix="cluaiz-app-key-check-") as folder:
        home = Path(folder)
        env = {**os.environ, "CLUAIZ_HOME": folder, "CLUAIZ_PORT": "8011", "CLUAIZ_HOST": "127.0.0.1"}
        processes = []
        try:
            processes.append(subprocess.Popen([str(binary), "serve"], env=env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL))
            wait_for(processes[-1], ENGINE + "/health")
            owner = (home / "session.token").read_text(encoding="utf-8").strip()
            status, result = cep("security.alerts", {}, owner)
            if status != 200 or "result" not in result:
                raise RuntimeError("The test Engine does not expose the key security contract.")
            processes.append(subprocess.Popen(["node", str(APP_ROOT / "node_modules/vite/bin/vite.js"), "preview",
                                               "--outDir", str(preview), "--host", "127.0.0.1", "--port", "1421", "--strictPort"],
                                              cwd=APP_ROOT / "app", stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL))
            wait_for(processes[-1], APP + "/profile")
            check_chrome(owner)
        finally:
            for process in reversed(processes):
                process.terminate()
                process.wait(timeout=15)


if __name__ == "__main__":
    main(*(Path(value).resolve(strict=True) for value in sys.argv[1:]))
