"""Settings > Theme in the real App: a background and a brand colour, each chosen alone.

python test/theme_colours_browser.py [folder for pictures]
PAGE is the address of the App (default http://localhost:1420), CHANNEL the browser (default msedge). The script answers for the
Engine itself; every other address, port 8000 included, is blocked.
"""
import json
import os
import re
import sys
from pathlib import Path
from playwright.sync_api import expect, sync_playwright
sys.dont_write_bytecode = True
from store_browser import PAGE, setup_routes

STAMP = "2026-12-28T09:00:00.000Z"
CODE = "Here is the function you asked for.\n\n```js\n// adds a list of numbers\nconst sum = list => list.reduce((a, b) => a + b, 0);\nconsole.log('total', sum([2, 40]));\n```\n\nIt returns `42` for this list."
CHAT = {"id": "s1", "title": "Sum of a list", "created": STAMP, "updated": STAMP, "message_count": 2, "last_seq": 2, "messages": [
    {"id": "m1", "sender": "user", "text": "Write a function that adds a list of numbers", "time": "09:00", "date": 1798448400000},
    {"id": "m2", "sender": "assistant", "text": CODE, "time": "09:00", "date": 1798448401000}]}
VARIABLES = ["--bg-primary", "--bg-secondary", "--bg-tertiary", "--border-color", "--accent-color", "--text-primary", "--text-secondary", "--text-muted"]
# What the browser paints for each variable, as #rrggbb: a mixed colour is only text until something is painted with it
READ = """names => { const probe = document.createElement('i'), brush = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true });
    document.documentElement.append(probe);
    const found = Object.fromEntries(names.map(name => { probe.style.color = `var(${name})`; brush.fillStyle = getComputedStyle(probe).color; brush.fillRect(0, 0, 1, 1);
        return [name, '#' + [...brush.getImageData(0, 0, 1, 1).data].slice(0, 3).map(part => part.toString(16).padStart(2, '0')).join('')]; }));
    probe.remove(); return found; }"""

RGB = "hex => `rgb(${[1, 3, 5].map(at => parseInt(hex.slice(at, at + 2), 16)).join(', ')})`"
FILLED = "hex => { const rgb = (" + RGB + ")(hex); return [...document.querySelectorAll('button')].filter(one => one.offsetParent && getComputedStyle(one).backgroundColor === rgb).length; }"


class Engine:
    """One chat, and nothing else"""

    def answer(self, route):
        cors = {"Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*"}
        if route.request.method == "OPTIONS":
            return route.fulfill(status=204, headers=cors)
        if not route.request.url.endswith("/v1/cep"):
            return route.fulfill(json={"status": "ok"}, headers=cors)
        body = route.request.post_data_json
        known = {"sessions.list": {"sessions": [{k: v for k, v in CHAT.items() if k != "messages"}], "total": 1, "next": None}, "sessions.header": {k: v for k, v in CHAT.items() if k != "messages"}, "sessions.messages": {"messages": CHAT["messages"], "total": 2},
                 "models.list": [], "tools.list": [], "providers.list": {}}
        found = {"result": known[body["method"]]} if body["method"] in known else {"error": {"code": -32601, "message": "not in this test"}}
        return route.fulfill(json={"jsonrpc": "2.0", "id": body.get("id"), **found}, headers=cors)


def light(colour):
    parts = [int(colour[at:at + 2], 16) / 255 for at in (1, 3, 5)]
    return sum(share * (part / 12.92 if part <= 0.04045 else ((part + 0.055) / 1.055) ** 2.4) for share, part in zip((0.2126, 0.7152, 0.0722), parts))


def contrast(a, b):
    low, high = sorted((light(a), light(b)))
    return (high + 0.05) / (low + 0.05)


def tinted(background, accent):
    """The background of a ready dot as painted: the default tint mixes in 0.15 x 10% of its accent"""
    return "#" + "".join(f"{round(int(background[at:at + 2], 16) * 0.985 + int(accent[at:at + 2], 16) * 0.015):02x}" for at in (1, 3, 5))


def run():
    shots = Path(sys.argv[1] if len(sys.argv) > 1 else Path(__file__).resolve().parents[1] / ".agent" / "theme-proof").resolve()
    shots.mkdir(parents=True, exist_ok=True)
    outside, errors = [], []
    with sync_playwright() as runtime:
        browser = runtime.chromium.launch(channel=os.environ.get("CHANNEL", "msedge"))
        context = browser.new_context(viewport={"width": 1440, "height": 940})
        setup_routes(context, Engine(), outside)
        # The dev server says nothing to this page: a file saved meanwhile would load it again in the middle of a check
        context.route_web_socket(re.compile(r"^ws" + re.escape(PAGE[4:]) + "/"), lambda socket: None)
        context.add_init_script("""if (window === top && !localStorage.getItem('cluaiz_connection_fallback'))
            localStorage.setItem('cluaiz_connection_fallback', JSON.stringify({ protocol: 'http', host: '127.0.0.1', port: 8023 }));""")
        page = context.new_page()
        page.set_default_timeout(20000)
        expect.set_options(timeout=20000)
        page.on("pageerror", lambda error: errors.append(str(error)))
        passed = lambda text: print("PASS:", text, flush=True)
        # A theme moves over in half a second
        shot = lambda name: (page.wait_for_timeout(900), page.screenshot(path=str(shots / f"{name}.png")))
        colours = lambda: page.evaluate(READ, VARIABLES)
        without = lambda found, *names: {name: value for name, value in found.items() if name not in names}
        card = lambda name: page.locator("button[aria-pressed]").filter(has=page.locator("[title='Any colour']")).filter(has_text=re.compile(rf"^{name}$"))
        wheel = lambda name: card(name).locator("[title='Any colour']")
        dots = lambda name: card(name).locator("[role=button][title^='#']")
        picker = page.get_by_role("dialog").filter(has=page.get_by_role("tablist", name="Colour to change"))
        saved = lambda: page.evaluate("(JSON.parse(localStorage.getItem('cluaiz-theme-storage')) ?? { state: {} }).state")

        def visit(path="/settings/theme"):
            page.goto(PAGE + path, wait_until="commit")
            if page.viewport_size["width"] < 600:
                # A phone shows the menu of Settings and the list of chats first
                page.get_by_text("Themes, scaling, bubbles & fonts" if "settings" in path else "Sum of a list").first.click(timeout=90000)
            expect(card("Black") if "settings" in path else page.get_by_text("It returns 42 for this list.")).to_be_visible(timeout=90000)

        def choose(name, part, colour):
            if picker.count() == 0:
                wheel(name).click()
            picker.get_by_role("tab", name=part).click()
            field = picker.get_by_label("Hex colour")
            field.fill(colour)
            field.press("Enter")
            expect(field).to_have_value(colour)
            page.wait_for_timeout(100)

        def close():
            page.keyboard.press("Escape")
            expect(picker).to_have_count(0)

        def readable(found, title):
            for surface in VARIABLES[:3]:
                assert contrast(found["--text-primary"], found[surface]) >= 7 and contrast(found["--text-muted"], found[surface]) >= 4.5, (title, surface, found)

        # 1. A ready dot, then only the background, then only the brand
        visit()
        dots("Jade").nth(2).click()
        dot = colours()
        assert dot["--accent-color"] == "#8eb69b", dot
        expect(dots("Jade").nth(2)).to_have_attribute("aria-pressed", "true")
        choose("Jade", "Brand", "#ff7a1a")
        brand = colours()
        assert brand["--accent-color"] == "#ff7a1a" and without(brand, "--accent-color") == without(dot, "--accent-color"), (dot, brand)
        expect(card("Jade").locator("[role=button][title^='#'][aria-pressed=true]")).to_have_count(0)
        expect(wheel("Jade")).to_have_attribute("data-custom", "true")
        passed("from a ready dot, another brand colour moves only the brand; no dot is marked and the wheel shows both halves")
        choose("Jade", "Background", "#1d2b4a")
        own = colours()
        assert own["--bg-primary"] == "#1d2b4a" and own["--accent-color"] == "#ff7a1a", own
        assert all(own[name] != brand[name] for name in VARIABLES if name.startswith("--b")), (brand, own)
        readable(own, "dark blue")
        shot("picker-1440")
        choose("Jade", "Brand", "#22d3ee")
        assert without(colours(), "--accent-color") == without(own, "--accent-color") and colours()["--accent-color"] == "#22d3ee"
        close()
        passed("a chosen background is painted exactly and changes page, sidebar, cards and borders; the brand stays")

        # 2. Saved per theme, through a restart and another theme
        before = colours()
        visit()
        assert colours() == before and saved()["themeBackgrounds"] == {"jade": "#1d2b4a"} and saved()["themeAccents"]["jade"] == "#22d3ee", saved()
        card("White").locator("[title='Any colour']").locator("xpath=ancestor::button").click(position={"x": 40, "y": 40})
        assert colours()["--bg-primary"] != before["--bg-primary"]
        card("Jade").click(position={"x": 40, "y": 40})
        assert colours() == before
        passed("both colours are there after a restart, and after a visit to another theme")

        # 3. The colours on real parts: the chat page in three looks, wide and on a phone
        looks = [("dark", "Jade", "#1d2b4a", "#22d3ee"), ("light", "White", "#f4ecd8", "#b4371f"), ("light-in-dark", "Black", "#e8eef7", "#5b2be0"), ("grey", "Ocean", "#6b7280", "#ffd166")]
        for look, name, background, accent in looks:
            page.set_viewport_size({"width": 1440, "height": 940})
            visit()
            choose(name, "Background", background)
            choose(name, "Brand", accent)
            close()
            found = colours()
            assert (found["--bg-primary"], found["--accent-color"]) == (background, accent), (look, found)
            if look != "grey":
                readable(found, look)
            assert (contrast(found["--text-primary"], "#000000") < 5) == (look in ("light", "light-in-dark")), (look, found["--text-primary"])
            expect(page.get_by_text("Night light", exact=True)).to_have_count(1 if look.startswith("light") else 0)
            chip = page.get_by_role("radio", name="Comfortable")
            assert chip.evaluate("node => getComputedStyle(node).backgroundColor") == page.evaluate(RGB, accent), look
            for width in (1440, 390):
                page.set_viewport_size({"width": width, "height": 940})
                visit()
                page.wait_for_timeout(2500)  # the start screen fades out
                shot(f"{look}-settings-{width}")
                if width == 390:
                    wheel(name).click()
                    shot(f"{look}-picker-{width}")
                    close()
                visit("/?c=s1")
                page.wait_for_timeout(900)
                assert page.evaluate(FILLED, accent) > 0, (look, "no button has the brand colour")
                shot(f"{look}-chat-{width}")
            passed(f"{look}: text can be read, and a selected chip and a button of the chat have the brand colour")

        # 4. What an older App saved: a dot without a background, a free accent without one, and nothing at all
        for state, expected in (({"theme": "ocean", "darkAccent": "#8fb3c4", "themeAccents": {"ocean": "#8fb3c4"}}, tinted("#0a0e11", "#8fb3c4")), ({"theme": "dark", "darkAccent": "#ff0000", "themeAccents": {"dark": "#ff0000"}}, "#120505"), (None, tinted("#000000", "#fafafa"))):
            page.evaluate("state => state ? localStorage.setItem('cluaiz-theme-storage', JSON.stringify({ state, version: 5 })) : localStorage.removeItem('cluaiz-theme-storage')", state)
            visit()
            assert colours()["--bg-primary"] == expected, (state, colours())
        expect(dots("Black").first).to_have_attribute("aria-pressed", "true")
        assert not any(saved().get("themeBackgrounds", {}).values()), saved()
        passed("a theme without a saved background has the one of its dot or the mixed one; without saved settings both colours are gone")
        assert not errors, errors
        browser.close()
    print("ALL PASS")


if __name__ == "__main__":
    run()
