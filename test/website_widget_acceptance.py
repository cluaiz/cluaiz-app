"""Chrome check for the website launcher and the local Browse installation."""
import json
import re
import socket
import subprocess
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.request import ProxyHandler, build_opener

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
FIXTURE = ROOT / "test/fixtures/website-widget-package"
VERSION = json.loads((FIXTURE / "package.json").read_text(encoding="utf-8"))["version"]
PACKAGE = FIXTURE / "artifacts" / f"cluaiz-website-widget-test-{VERSION}.tgz"
LAUNCHER = ROOT / "src/features/website-widget/website-launcher.js"
APP = "http://127.0.0.1:1421"
WEBSITE = "http://127.0.0.1:1433"
NAME = "Website Chat Widget Test"


def website_html(embed, config):
    config_text = json.dumps(config["widgetConfig"]).replace("<", "\\u003c")
    return f"""<!doctype html>
<meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>Widget test site</title>
<style>
body {{ margin: 0; background: #f5efe5; color: #243a33; font: 16px system-ui; }}
main {{ max-width: 760px; margin: 12vh auto; padding: 2rem; }}
h1 {{ font: 3rem Georgia; }}
</style>
<script>
document.addEventListener('DOMContentLoaded', () =>
    window.dispatchEvent(new CustomEvent('cluaiz-config-update', {{ detail: {config_text} }})));
</script>
{embed}
<main><h1>Cedar Books</h1><p>Website chat launcher test</p></main>
"""


def serve_website(html):
    assets = {
        "/": ("text/html; charset=utf-8", html.encode("utf-8")),
        "/widget.js": ("text/javascript; charset=utf-8", LAUNCHER.read_bytes()),
    }

    class Handler(BaseHTTPRequestHandler):
        def do_GET(self):
            asset = assets.get(self.path)
            if not asset:
                self.send_error(404)
                return
            kind, body = asset
            self.send_response(200)
            self.send_header("Content-Type", kind)
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)

        def log_message(self, *_args):
            pass

    server = ThreadingHTTPServer(("127.0.0.1", 1433), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    return server


def wait_for_app(process):
    opener = build_opener(ProxyHandler({}))
    end = time.monotonic() + 55
    while time.monotonic() < end:
        if process.poll() is not None:
            raise RuntimeError("Vite exited. Check the acceptance log.")
        try:
            with opener.open(APP + "/app-store", timeout=2):
                return
        except OSError:
            time.sleep(0.25)
    raise RuntimeError("Vite did not respond at the isolated App port.")


def guest_frame(page):
    return page.frame_locator(f'iframe[title="{NAME}"]').frame_locator('iframe[title="Extension content"]')


def install_and_configure(page):
    page.goto(APP + "/app-store", wait_until="commit")
    with page.expect_file_chooser(timeout=120000) as chooser:
        page.get_by_role("button", name="Choose package").click(timeout=120000)
    chooser.value.set_files(str(PACKAGE))
    expect(page.get_by_label("Package review")).to_contain_text(NAME)
    page.get_by_role("button", name="Approve installation").click()
    expect(page.get_by_text(f"{NAME} {VERSION} installed.")).to_be_visible(timeout=15000)
    print("Browse: the App accepted the package and listed it as installed.", flush=True)
    apps = page.get_by_role("navigation", name="Apps destinations")
    expect(apps.get_by_role("button", name=NAME)).to_be_visible()
    page.get_by_role("button", name="Disable", exact=True).click()
    expect(apps.get_by_role("button", name=re.compile(NAME))).to_be_disabled()
    page.get_by_role("button", name="Enable", exact=True).click()
    expect(apps.get_by_role("button", name=NAME)).to_be_enabled()
    apps.get_by_role("button", name=NAME).click()
    guest = guest_frame(page)
    expect(guest.get_by_role("heading", name=NAME)).to_be_visible(timeout=30000)
    print("Apps sidebar: installed package appeared and opened its workspace.", flush=True)
    heading = guest.get_by_role("heading", name=NAME)
    assert heading.evaluate("node => getComputedStyle(node).color") != "rgb(0, 0, 0)"
    guest.get_by_role("button", name="Customize", exact=True).click()
    cards = guest.locator(".website-widget-designer .grid").first
    assert len(cards.evaluate("node => getComputedStyle(node).gridTemplateColumns.split(' ')")) >= 2
    page.screenshot(path=PACKAGE.parent / "customize-widget.png")
    guest.get_by_role("button", name="Edit configuration").click()
    guest.get_by_role("button", name="Position", exact=True).click()
    guest.get_by_role("button", name=re.compile("Top Left")).click()
    guest.get_by_role("button", name="Save changes").click()
    expect(guest.get_by_role("button", name="Edit configuration")).to_be_visible()
    guest.get_by_role("button", name="Install", exact=True).click()
    guest.get_by_label("Organization ID").fill("org_website_test")
    guest.get_by_role("button", name="Save organization ID").click()
    guest.get_by_label("Hosted widget script URL").fill(WEBSITE + "/widget.js")
    guest.get_by_role("button", name="Save URL").click()
    expect(guest.get_by_text("Script URL saved.")).to_be_visible()
    page.reload(wait_until="domcontentloaded", timeout=120000)
    guest.get_by_role("button", name="Install", exact=True).click(timeout=120000)
    expect(guest.get_by_label("Organization ID")).to_have_value("org_website_test")
    embed = guest.locator("pre").first.inner_text()
    assert WEBSITE + "/widget.js" in embed and 'data-org-id="org_website_test"' in embed
    guest.get_by_text("Show configuration JSON").click()
    config = json.loads(guest.locator("pre").last.inner_text())
    assert config["widgetConfig"]["position"]["horizontal"] == "left"
    assert config["widgetConfig"]["position"]["vertical"] == "top"
    print("Browse: approved and opened the .tgz; Position and Install settings persisted after reload.", flush=True)
    return embed, config


def main():
    if not PACKAGE.is_file():
        raise FileNotFoundError("Build and pack the Website Chat Widget Test before running this check.")
    with socket.socket() as available:
        available.bind(("127.0.0.1", 1421))
    preview = PACKAGE.parent / "app-preview"
    if not (preview / "index.html").is_file():
        raise FileNotFoundError("Build the Vite App into artifacts/app-preview before running this check.")
    with (PACKAGE.parent / "acceptance-vite.log").open("w", encoding="utf-8") as log:
        vite = subprocess.Popen(["node", str(ROOT / "node_modules/vite/bin/vite.js"), "preview",
                                 "--outDir", str(preview), "--host", "127.0.0.1",
                                 "--port", "1421", "--strictPort"], cwd=ROOT / "app", stdout=log, stderr=subprocess.STDOUT)
        try:
            wait_for_app(vite)
            with sync_playwright() as pw:
                browser = pw.chromium.launch(channel="chrome", headless=True)
                context = browser.new_context(viewport={"width": 1280, "height": 800})
                context.add_init_script("""if (window.top === window)
                    localStorage.setItem('cluaiz_connection_fallback',
                    JSON.stringify({ protocol:'http',host:'127.0.0.1',port:8011 }));""")
                context.route(re.compile(r"^https?://(?!127[.]0[.]0[.]1:(?:1421|1433)(?:/|$))"), lambda route: route.abort())
                app_page = context.new_page()
                try:
                    embed, config = install_and_configure(app_page)
                except Exception:
                    app_page.screenshot(path=PACKAGE.parent / "install-failure.png", timeout=10000)
                    raise
                app_page.screenshot(path=PACKAGE.parent / "installed-widget.png")
                site = serve_website(website_html(embed, config))
                try:
                    page = context.new_page()
                    page.goto(WEBSITE, wait_until="domcontentloaded")
                    launcher = page.locator("#cluaiz-launcher")
                    expect(launcher).to_be_visible()
                    expect(launcher).to_have_css("left", "20px")
                    expect(launcher).to_have_css("top", "20px")
                    page.screenshot(path=PACKAGE.parent / "dummy-website.png")
                    launcher.click()
                    popup = page.locator("#cluaiz-iframe")
                    expect(popup).to_have_class(re.compile(r"\bcluaiz-visible\b"))
                    expect(popup).to_have_attribute("src", re.compile(r"/embed/chat[?].*orgId=org_website_test"))
                    print("Website port 1433: original launcher used the saved Top Left setting and opened its chat iframe.", flush=True)
                finally:
                    site.shutdown()
                    site.server_close()
                browser.close()
        finally:
            vite.terminate()
            try:
                vite.wait(timeout=10)
            except subprocess.TimeoutExpired:
                vite.kill()
                vite.wait()


if __name__ == "__main__":
    main()
