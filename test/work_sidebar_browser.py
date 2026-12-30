"""The sidebar of Projects in the real App page, with made-up projects: python test/work_sidebar_browser.py [folder for pictures]

PAGE is the address of the App (default http://localhost:1420), CHANNEL the browser (default msedge). The script answers for the
Engine itself; every other address, port 8000 included, is blocked and counted.
"""
import os
import re
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
sys.dont_write_bytecode = True
from store_browser import PAGE, setup_routes
import library_page_browser as library

PROJECTS = {"shop": ("Rose bakery shop", {"modes": ["code", "tasks"], "favorite": True, "workspaceId": "ws-1"}), "learn": ("Physics course", {"modes": ["study"]}), "plain": ("Garden notes", {})}
FILES = {"shop": ("index.html", "notes.md"), "learn": ("Week 1.md", "waves.pdf", "secret.bin"), "plain": ("beds.csv",)}


class Engine(library.Engine):
    """The made-up Engine of the Library check with three projects (two still hold the modes an older App saved), one collection, and `keeps`: whether it keeps artifacts"""

    def __init__(self):
        super().__init__()
        self.keeps = True
        self.items[0]["pinned"] = True
        self.groups = [{"id": "ws-1", "name": "Office", "icon": "Briefcase", "createdAt": 1, "usedAt": 1}]
        self.app = {key: dict(app) for key, (_, app) in PROJECTS.items()}

    def one(self, key):
        folder = f"{library.ROOT}/{key}"
        return {"id": key, "name": PROJECTS[key][0], "kind": "dedicated", "revision": 1, "folder": folder, "work_dir": folder, "created": library.stamp(900), "updated": library.stamp(2),
                **({"opened": library.stamp(1)} if key != "plain" else {}), "app": self.app[key]}

    def reply(self, method, params):
        if method == "rpc.discover" and not self.keeps:
            return {"methods": []}
        if method == "projects.list":
            return {"root": library.ROOT, "projects": [self.one(key) for key in PROJECTS]}
        if method == "projects.groups":
            return {"groups": self.groups}
        if method == "projects.set_groups":
            self.groups = params["groups"]
            return {"saved": True}
        if method in ("projects.open", "projects.get"):
            return self.one(params["id"])
        if method == "projects.update":
            self.app[params["id"]] = params["app"]
            return self.one(params["id"])
        if method == "fs.list":
            key = params.get("path", "").replace("\\", "/").rstrip("/").split("/")[-1]
            return {"truncated": False, "skipped": 0, "items": [{"path": name, "name": name, "is_folder": False, "size": 90, "modified": library.stamp(4)} for name in FILES.get(key, ())]}
        return super().reply(method, params)


def run():
    shots = Path(sys.argv[1] if len(sys.argv) > 1 else Path(__file__).resolve().parents[1] / ".agent" / "work-sidebar-proof").resolve()
    shots.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as runtime:
        browser = runtime.chromium.launch(channel=os.environ.get("CHANNEL", "msedge"))
        expect.set_options(timeout=20000)
        # A short run: python test/work_sidebar_browser.py <folder> 390 dark collections
        for width in ([int(sys.argv[2])] if len(sys.argv) > 2 else (1440, 390)):
            for theme in ([sys.argv[3]] if len(sys.argv) > 3 else ("dark", "light")):
                for part in ([sys.argv[4]] if len(sys.argv) > 4 else ("sidebar", "study", "collections")):
                    try:
                        check(browser, shots, width, theme, part)
                    except Exception:
                        for context in browser.contexts:
                            context.pages[0].screenshot(path=str(shots / "failed.png"))
                        raise
        browser.close()


def check(browser, shots, width, theme, part):
    engine, outside, errors, phone = Engine(), [], [], width < 700
    context = browser.new_context(viewport={"width": width, "height": 900}, has_touch=phone)
    setup_routes(context, engine, outside)
    # The dev server says nothing to this page: a file saved meanwhile would load it again in the middle of a check
    context.route_web_socket(re.compile(r"^ws" + re.escape(PAGE[4:]) + "/"), lambda socket: None)
    context.add_init_script("""if (window === top && !localStorage.getItem('cluaiz_connection_fallback')) {
        localStorage.setItem('cluaiz_connection_fallback', JSON.stringify({ protocol: 'http', host: '127.0.0.1', port: 8023 }));
        localStorage.setItem('cluaiz-theme-storage', JSON.stringify({ state: { theme: '%s' }, version: 5 })); }""" % theme)
    page = context.new_page()
    page.set_default_timeout(20000)
    page.on("pageerror", lambda error: errors.append(str(error)))
    passed = lambda text: print(f"PASS {width} {theme}: {text}", flush=True)
    shot = lambda name: (page.wait_for_timeout(500), page.screenshot(path=str(shots / f"{name}-{width}-{theme}.png")))
    side = page.locator("nav[aria-label=Projects]")
    line = lambda name: side.get_by_role("button", name=re.compile("^" + re.escape(name)))
    card = lambda name: page.get_by_role("heading", name=name)
    names = [name for name, _ in PROJECTS.values()]

    def cards(*wanted):
        for name in names:
            expect(card(name)).to_have_count(1 if name in wanted else 0)

    def visit(path, ready):
        page.goto(PAGE + path, wait_until="commit")
        expect(ready).to_be_visible(timeout=60000)

    def back_to_side():
        """A phone shows the list or the page, never both"""
        if phone and not side.is_visible():
            page.get_by_role("button", name="Back to Projects").click()
        expect(side).to_be_visible()

    def all_cards():
        """The cards as they are after the App was loaded again"""
        visit("/work?workView=all", side if phone else card(names[2]))
        if phone:
            line("All projects").click()
        cards(*names)

    if part == "sidebar":
        # 1. The lines of the sidebar, and where each one leads
        visit("/work", page.locator("nav[aria-label=Projects], h3").first)
        back_to_side()
        if phone:
            # A phone shows this list without the page, and it counts the projects all the same
            expect(line("All projects")).to_contain_text(str(len(names)))
            line("All projects").click()
            cards(*names)
            back_to_side()
        expect(line("Artifacts")).to_be_visible()
        expect(line("Office")).to_be_visible()
        words = side.inner_text()
        assert not re.search(r"\b(modes|code|study)\b", words, re.I), words
        shot("sidebar")
        for name, wanted in (("All projects", names), ("Recently opened", names[:2]), ("Favorites", names[:1]), ("Office", names[:1])):
            back_to_side()
            line(name).click()
            cards(*wanted)
        back_to_side()
        line("Personal").click()
        expect(page.locator("[data-work-fixed]").first).to_be_visible()
        back_to_side()
        line("Artifacts").click()
        expect(page.locator("[title='Office move']").first).to_be_visible()
        back_to_side()
        line("Rose bakery").click()
        expect(page.locator("[data-artifact-item=a_0]")).to_be_visible()
        passed("the sidebar has no list of projects by mode, and each of its lines opens its page")

        # 2. A saved address of a list by mode
        for mode in ("tasks", "code", "study", "artifacts"):
            visit(f"/work?workView=mode:{mode}", card(names[2]) if not phone else page.locator("nav[aria-label=Projects], h3").first)
            back_to_side()
            assert "--bg-tertiary" in line("All projects").get_attribute("class").split("hover:")[0], "All projects is the chosen line"
            if phone:
                line("All projects").click()
            cards(*names)
            if mode == "tasks":
                shot("old-address")
        if not phone:
            visit("/work?workView=mode:study&workProject=learn&workArea=study", page.get_by_role("button", name="All files"))
        passed("an old address of a mode shows all projects" + ("" if phone else ", and one with a project opens the project"))

        # 6. An Engine that keeps no artifacts
        if width == 1440 and theme == "dark":
            engine.keeps = False
            visit("/work", side)
            cards(*names)
            page.wait_for_timeout(1500)
            assert "Artifacts" not in side.inner_text() and "Pinned" not in side.inner_text(), side.inner_text()
            shot("older-engine")
            passed("with an Engine that keeps no artifacts there is no Artifacts line")

    if part == "study":
        # 3. Study is offered by what is in the folder, whatever mode was saved in the project
        study = page.get_by_role("button", name="Study", exact=True)
        for name, offered in ((names[2], False), (names[0], True), (names[1], True)):
            all_cards()
            card(name).click()
            expect(page.get_by_role("button", name="Agent", exact=True)).to_be_visible()
            expect(page.get_by_text({names[0]: "index.html", names[1]: "secret.bin", names[2]: "beds.csv"}[name]).first).to_be_visible()
            expect(study).to_have_count(1 if offered else 0)
        study.click()
        expect(page.get_by_text("Week 1").first).to_be_visible()
        expect(page.get_by_text("secret.bin")).to_have_count(0)
        shot("study-project")
        page.get_by_role("button", name="All files").click()
        expect(page.get_by_text("secret.bin").first).to_be_visible()
        passed("Study is offered for a folder with a note or a PDF, shows those, and All files everything")

        # 5. Open with IDE is there for every project with a folder
        all_cards()
        for name in reversed(names):
            card(name).click(button="right")
            expect(page.get_by_text("Open chat", exact=True)).to_be_visible()
            expect(page.get_by_text("Open with IDE", exact=True)).to_be_visible()
            if name != names[0]:
                page.keyboard.press("Escape")
                expect(page.get_by_text("Open with IDE", exact=True)).to_have_count(0)
        shot("project-menu")
        page.get_by_text("Open with IDE", exact=True).click()
        expect(page).to_have_url(re.compile(re.escape(PAGE) + r"/(\?.*)?$"))
        expect(page.get_by_text("index.html").first).to_be_visible()
        shot("ide")
        passed("every project offers Open chat and Open with IDE, and the IDE shows the files of the project")

    if part == "collections":
        # 4. The badge of a card is its collection, and the menu that changes it
        badge = lambda name: page.locator(".group", has=card(name)).get_by_text(re.compile("^(Project|Office|Research)$"))
        picker = page.get_by_title("Choose a collection")

        def edit(name):
            # The menu button comes with the pointer; a right click opens the same menu
            card(name).click(button="right")
            page.get_by_text("Edit", exact=True).click()
            expect(picker).to_be_visible()

        def save():
            page.get_by_role("button", name="Save", exact=True).click()
            expect(picker).to_have_count(0)

        all_cards()
        for name, shown in zip(names, ("Office", "Project", "Project")):
            expect(badge(name)).to_have_text(shown)
        expect(page.get_by_text(re.compile(r"^\+\d$"))).to_have_count(0)
        edit(names[2])
        picker.click()
        rows = page.locator(".ui-dd-item:not(nav *):visible")  # the collections of the sidebar are drawn as the same rows
        expect(rows).to_have_text(["No collection", "Office", "New collection"])
        shot("card-menu")
        rows.filter(has_text="Office").get_by_role("button", name="Office", exact=True).click()
        expect(picker).to_have_text("Office")
        save()
        all_cards()
        expect(badge(names[2])).to_have_text("Office")
        shot("card-collection")

        edit(names[0])
        picker.click()
        rows.filter(has_text="New collection").click()
        page.get_by_label("Collection name").fill("Research")
        shot("new-collection")
        page.get_by_role("button", name="Create", exact=True).click()
        expect(picker).to_have_text("Research")
        save()
        all_cards()
        expect(badge(names[0])).to_have_text("Research")
        shot("card-new-collection")
        made = next(group["id"] for group in engine.groups if group["name"] == "Research")
        kept = {key: engine.app["shop"].get(key) for key in ("modes", "favorite", "workspaceId")}
        assert kept == {"modes": ["code", "tasks"], "favorite": True, "workspaceId": made}, kept

        edit(names[2])
        picker.click()
        rows.filter(has_text="No collection").click()
        save()
        all_cards()
        expect(badge(names[2])).to_have_text("Project")
        passed("a card offers only collections; one that is chosen, made there or taken away stays after a reload, and nothing else saved is lost")

    assert not errors, errors
    assert not [url for url in outside if ":8000" in url], outside
    context.close()


if __name__ == "__main__":
    run()
