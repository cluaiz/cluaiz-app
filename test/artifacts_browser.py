"""Artifacts and the Library in the real App page, against a real Engine with a home of its own.

python test/artifacts_browser.py <cluaiz.exe> <folder for pictures> [old]
PAGE is the address of the App (default http://localhost:1420). The Engine runs on ENGINE_PORT (default 8011) and is stopped at the end. The answers
are written here, so no model is needed. Every address but the page and that Engine is blocked. `old`: an Engine without artifacts.
"""
import base64, json, os, re, struct, subprocess, sys, tempfile, time, urllib.request, zlib
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

EXE, SHOTS, OLD = Path(sys.argv[1]).resolve(), Path(sys.argv[2]).resolve(), "old" in sys.argv[3:]
PAGE, PORT = os.environ.get("PAGE", "http://localhost:1420"), os.environ.get("ENGINE_PORT", "8011")
assert PORT != "8000", "port 8000 is the Engine of the user"
ENGINE = f"http://127.0.0.1:{PORT}"
SHOTS.mkdir(parents=True, exist_ok=True)
HOME = Path(tempfile.mkdtemp(prefix="artifacts-home-"))
env = {**os.environ, "CLUAIZ_HOME": str(HOME), "CLUAIZ_HOST": "127.0.0.1", "CLUAIZ_PORT": PORT, "CLUAIZ_NONINTERACTIVE": "1"}
log = open(HOME / "engine.log", "w")
engine = subprocess.Popen([str(EXE), "serve"], cwd=HOME, env=env, stdout=log, stderr=log, creationflags=0x08000000 if os.name == "nt" else 0)


def png(red, green, blue, size=64):
    rows = b"".join(b"\0" + bytes([red, green, blue]) * size for _ in range(size))
    part = lambda name, data: struct.pack(">I", len(data)) + name + data + struct.pack(">I", zlib.crc32(name + data))
    return b"\x89PNG\r\n\x1a\n" + part(b"IHDR", struct.pack(">IIBBBBB", size, size, 8, 2, 0, 0, 0)) + part(b"IDAT", zlib.compress(rows)) + part(b"IEND", b"")


def web_page(title, note):
    rows = "\n".join(f"<tr><td>Item {at}</td><td>{at * 120}</td></tr>" for at in range(1, 13))
    return f"<!doctype html>\n<html><head><title>{title}</title><style>body{{font:16px sans-serif;margin:32px}}td{{padding:6px 24px 6px 0}}</style></head><body>\n<h1>{title}</h1>\n<p id=\"note\">{note}</p>\n<table>\n{rows}\n</table>\n</body></html>"


def document(title):
    return f"# {title}\n\n" + "\n".join(f"- Point {at} of the plan" for at in range(1, 18))


fence = lambda language, text: f"```{language}\n{text}\n```"
passed = []


def check(name, fine, seen=""):
    print(("PASS " if fine else "FAIL ") + name + (f" | {seen}" if seen != "" else ""), flush=True)
    passed.append(bool(fine))


try:
    for _ in range(300):
        assert engine.poll() is None, "the Engine ended: is the port free?"
        try:
            urllib.request.urlopen(ENGINE + "/health", timeout=1)
            break
        except Exception:
            time.sleep(0.2)
    token_file = HOME / "session.token"
    token = token_file.read_text().strip() if token_file.exists() else ""

    def cep(method, **params):
        request = urllib.request.Request(ENGINE + "/v1/cep", json.dumps(dict(jsonrpc="2.0", id=1, method=method, params=params)).encode(),
                                         {"content-type": "application/json", "authorization": "Bearer " + token})
        reply = json.load(urllib.request.urlopen(request, timeout=30))
        if "error" in reply:
            raise RuntimeError(f"{method}: {reply['error']}")
        return reply["result"]

    project = cep("projects.create", name="Office move")["id"]
    budget = cep("sessions.create", project_id=project)["id"]
    photos = cep("sessions.create")["id"]
    cep("sessions.set_header", session_id=budget, title="Budget for March")
    cep("sessions.set_header", session_id=photos, title="Photos of the office")
    now = int(time.time() * 1000)

    def sent(chat, message, at, text, *files):
        cep("sessions.put_messages", session_id=chat, messages=[{"id": message, "sender": "user", "text": text, "date": now - at * 3_600_000, "attachments": list(files)}])

    def blob(chat, data):
        return cep("sessions.put_blob", session_id=chat, base64=base64.b64encode(data).decode())["ref"]

    red, blue = png(200, 70, 60), png(60, 100, 200)
    sent(photos, "p1", 30, "Our front door", {"name": "door.png", "type": "image/png", "size": len(red), "previewUrl": blob(photos, red)})
    sent(photos, "p2", 29, "And the hall", {"name": "hall.png", "type": "image/png", "size": len(blue), "previewUrl": blob(photos, blue)})
    table = b"month,amount\nMarch,1200\n"
    cep("sessions.put_messages", session_id=budget, messages=[{"id": f"b{at}", "sender": "user" if at % 2 else "assistant", "text": f"Line {at} of the talk about the budget. " * 12, "date": now - 20 * 3_600_000 + at} for at in range(1, 121)])
    sent(budget, "b7", 20, "The numbers " * 12, {"name": "march.csv", "type": "text/csv", "size": len(table), "previewUrl": blob(budget, table)},
         {"name": "inside.txt", "type": "text/plain", "size": 5, "pastedContent": "Hello"})

    answers, asked, bad = [], [], []
    with sync_playwright() as runtime:
        browser = runtime.chromium.launch(channel=os.environ.get("CHANNEL", "msedge"))
        context = browser.new_context(viewport=dict(width=1360, height=860))

        def route(route):
            request = route.request
            if not request.url.startswith((PAGE, ENGINE, "data:", "blob:")):
                return route.abort()
            if request.url.endswith("/chat/completions") and request.method == "POST":
                body = request.post_data_json or {}
                if not body.get("stream"):
                    return route.fulfill(json={"choices": [{"message": {"role": "assistant", "content": "A short title"}, "finish_reason": "stop"}]}, headers={"access-control-allow-origin": "*"})
                text = answers.pop(0) if answers else "Hello."
                events = [{"choices": [{"delta": {"content": text[at:at + 60]}}]} for at in range(0, len(text), 60)] + [{"choices": [{"delta": {}, "finish_reason": "stop"}]}]
                return route.fulfill(body="".join(f"data: {json.dumps(event)}\n\n" for event in events) + "data: [DONE]\n\n",
                                     headers={"content-type": "text/event-stream", "access-control-allow-origin": "*"})
            if request.url.endswith("/v1/cep") and request.method == "POST":
                asked.append((request.post_data_json or {}))
            route.continue_()

        context.route("**/*", route)
        context.route_web_socket(re.compile(r"^wss?://(?!localhost:1420|127[.]0[.]0[.]1:(1420|" + PORT + "))"), lambda socket: socket.close())
        page = context.new_page()
        page.set_default_timeout(15000)
        page.set_default_navigation_timeout(45000)
        expect.set_options(timeout=25000)
        page.on("pageerror", lambda error: bad.append(str(error)))
        page.on("console", lambda message: bad.append(message.text) if message.type == "error" else None)
        methods = lambda: [body.get("method") for body in asked]
        page.goto(PAGE + "/")

        def theme(name):
            page.evaluate("""([token, name, port]) => { localStorage.setItem('cluaiz_api_token', token);
                localStorage.setItem('cluaiz_connection_fallback', JSON.stringify({ protocol: 'http', host: '127.0.0.1', port }));
                localStorage.setItem('cluaiz-theme-storage', JSON.stringify({ state: { theme: name }, version: 5 })); }""", [token, name, int(PORT)])

        def go(path, wait=2500):
            page.goto(PAGE + path)
            page.wait_for_timeout(wait)

        def shot(name):
            page.mouse.move(700, 3)
            page.wait_for_timeout(500)
            page.screenshot(path=str(SHOTS / f"{name}.png"))

        def ask(text, answer):
            answers.append(answer)
            box = page.locator("textarea, [contenteditable=true]").last
            box.click()
            box.fill(text)
            page.keyboard.press("Enter")

        theme("light")
        go("/", 7000)
        bad.clear()
        check("the App is drawn", len(page.locator("body").inner_text()) > 40)
        card = page.locator("[data-chat-artifact]")
        exec(compile((Path(__file__).parent / "fixtures" / ("artifacts_old.py" if OLD else "artifacts_new.py")).read_text(encoding="utf-8"), "steps", "exec"))
        browser.close()
finally:
    engine.terminate()
    engine.wait(20)
    log.close()
print(f"{sum(passed)} of {len(passed)} passed; home {HOME}")
sys.exit(0 if passed and all(passed) else 1)
