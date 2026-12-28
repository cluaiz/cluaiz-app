"""CSV, TSV, Excel and PDF files in the Library, in the real App page: python test/library_files_browser.py [folder for pictures]

`--make <folder>` only writes the Excel file that library_files.test.ts reads. PAGE is the address of the App, CHANNEL the browser. The script answers
for the Engine itself; every other address, port 8000 included, is blocked and counted. Needs openpyxl and reportlab.
"""
import base64
import datetime
import io
import os
import re
import sys
from pathlib import Path
from openpyxl import Workbook
from openpyxl.styles import numbers
from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright, expect
from reportlab.lib.pagesizes import A4, landscape
from reportlab.lib.pdfencrypt import StandardEncryption
from reportlab.lib.utils import ImageReader
from reportlab.pdfgen import canvas
sys.dont_write_bytecode = True
from library_page_browser import Engine, item, stamp
from store_browser import PAGE, setup_routes

ROWS = 20_000


def workbook():
    book = Workbook()
    orders = book.active
    orders.title = "Orders"
    orders.append(["Order", "Customer", "Day", "Paid", "Share"])
    for at in range(1, 301):
        orders.append([at, {1: "Asha <Rao> & Co", 2: "line 1\nline 2"}.get(at, f"Customer {at * 37 % 301}"), datetime.date(2026, 12, 1) + datetime.timedelta(days=at - 1), at % 2 == 1, 0.25 * at])
        orders.cell(at + 1, 5).number_format = numbers.FORMAT_PERCENTAGE
    prices = book.create_sheet("Prices & more")
    for place, value in {"A3": "What", "C3": "Price", "A4": "Van", "C4": 300, "A6": "Box", "C6": 4.5}.items():
        prices[place] = value
    book.create_sheet("Empty")
    book.create_sheet("Secret").sheet_state = "hidden"
    out = io.BytesIO()
    book.save(out)
    return out.getvalue()


def pdf(pages=12, password=None):
    out = io.BytesIO()
    page = canvas.Canvas(out, pagesize=A4, encrypt=StandardEncryption(password) if password else None)
    scan = Image.new("1", (600, 200), 1)
    ImageDraw.Draw(scan).rectangle((20, 20, 580, 180), fill=0)
    for at in range(1, pages + 1):
        size = landscape(A4) if at == 3 else A4
        page.setPageSize(size)
        page.setFont("Helvetica-Bold", 40)
        page.drawString(60, size[1] - 90, f"Page {at} of the report")
        page.setFont("Times-Roman", 14)
        page.drawString(60, size[1] - 130, "The move takes three weeks and starts in January.")
        page.linkURL("https://bad.example.com/pdf", (60, size[1] - 140, 400, size[1] - 110))
        page.setFillColorRGB(0.1, 0.5, 0.3)
        page.rect(60, 100, 300, 160, fill=1)
        page.setFillColorRGB(0, 0, 0)
        if at == 2:
            page.drawImage(ImageReader(scan), 60, 400, 300, 100)
        page.showPage()
    page.save()
    return out.getvalue()


BIG = "Id,Name,Price,Note\n" + "".join(f'{at},"Item, {at * 7919 % 977}",{at * 7919 % 100_003 / 100},"said ""yes"""\n' for at in range(ROWS))
ODD = 'name,note,price\n"Rao, Asha","line 1\nline 2",30\nBo,"say ""hi""",4\nshort\nlong,x,5,6,7\n"open,1\nlast,2'
FILES = [("Orders of 2026", "table", "csv", BIG), ("Odd rows", "table", "csv", ODD), ("Tabs", "table", "tsv", "a, b\tc\n1\t2"), ("Nothing in it", "table", "csv", ""),
         ("Old letters", "file", "csv", "Ort;Preis\nK\u00f6ln;3,50\n".encode("cp1252")), ("Shop", "table", "xlsx", workbook()), ("Broken sheet", "table", "xlsx", b"PK no sheet"),
         ("Report", "document", "pdf", pdf()), ("Broken report", "file", "pdf", b"%PDF-1.4 nothing"), ("Locked report", "file", "pdf", pdf(1, "secret")), ("Talk", "slides", "pptx", b"PK"),
         ("Wide", "table", "csv", ",".join(f"c{at}" for at in range(1000)) + "\n" + ",".join("1" * 1000) + "\n")]


class Files(Engine):
    def fill(self, count, sent=True):
        self.items = [item(at, title, kind, extension, content, None) for at, (title, kind, extension, content) in enumerate(FILES)]
        self.content = {f"a_{at}": content for at, (_, _, _, content) in enumerate(FILES)}
        self.files = [{"session_id": "s1", "message_id": "m1", "name": name, "type": kind, "size": 900, "date": stamp(900), "ref": ref} for name, kind, ref in
                      (("sent.pdf", "application/pdf", "sha256:pdf"), ("sent.xlsx", "", "sha256:xlsx"), ("sent.csv", "text/csv", "sha256:csv"))]

    def blob(self, params):
        data = {"sha256:pdf": pdf(2), "sha256:xlsx": workbook(), "sha256:csv": ODD.encode()}[params["ref"]]
        return {"base64": base64.b64encode(data).decode(), "size": len(data)}


def run():
    shots = Path(sys.argv[1] if len(sys.argv) > 1 else Path(__file__).resolve().parents[1] / ".agent" / "library-files-proof").resolve()
    shots.mkdir(parents=True, exist_ok=True)
    engine, outside, errors = Files(), [], []
    with sync_playwright() as runtime:
        browser = runtime.chromium.launch(channel=os.environ.get("CHANNEL", "msedge"))
        context = browser.new_context(viewport={"width": 1440, "height": 900})
        setup_routes(context, engine, outside)
        context.route_web_socket(re.compile(r"^ws" + re.escape(PAGE[4:]) + "/"), lambda socket: None)
        context.add_init_script("""if (window === top && !localStorage.getItem('cluaiz_connection_fallback')) {
            localStorage.setItem('cluaiz_connection_fallback', JSON.stringify({ protocol: 'http', host: '127.0.0.1', port: 8023 }));
            localStorage.setItem('cluaiz-theme-storage', JSON.stringify({ state: { theme: 'dark' }, version: 5 })); }""")
        page = context.new_page()
        page.set_default_timeout(30000)
        expect.set_options(timeout=30000)
        page.on("pageerror", lambda error: errors.append(str(error)))
        passed = lambda text: print("PASS:", text, flush=True)
        shot = lambda name: page.screenshot(path=str(shots / f"{name}.png"))
        named = lambda name: page.locator(f"[data-asset-name][title='{name}'], [title='{name}']").first
        shown = page.locator("[data-artifact-item]")
        grid = page.get_by_role("grid")

        def cells(row):
            line = grid.locator(f"[data-row='{row}'] [role=gridcell]")
            expect(line.first).to_be_visible()
            return line.all_inner_texts()

        def library(width=1440):
            page.goto(PAGE + "/library", wait_until="commit")
            if width < 640:  # a phone opens the list of a section first
                page.wait_for_function("performance.getEntriesByType('resource').some(one => one.name.includes('/ui/useLayoutStore.ts'))", timeout=60000)
                page.evaluate("""async () => { const path = performance.getEntriesByType('resource').map(one => one.name).filter(url => url.includes('/ui/useLayoutStore.ts')).at(-1);
                    (await import(path)).useLayoutStore.getState().setMobilePane('page'); }""")
            expect(named("Orders of 2026")).to_be_visible(timeout=60000)

        def open_file(name):
            named(name).scroll_into_view_if_needed()
            named(name).click()
            expect(shown).to_be_visible()

        def back():
            shown.get_by_role("button", name=re.compile("^Back")).first.click()
            expect(shown).to_have_count(0)

        library()
        card = lambda name: page.locator("div.group", has=named(name)).first.locator("[data-asset-preview]")
        expect(card("Odd rows").locator("[data-card-rows] td").nth(5)).to_have_text("Rao, Asha")
        named("Shop").scroll_into_view_if_needed()
        expect(card("Shop")).to_have_text("Table")
        expect(card("Report")).to_have_text("PDF")
        shot("cards")
        passed("the card of a CSV shows the first rows")

        named("Orders of 2026").scroll_into_view_if_needed()
        open_file("Orders of 2026")
        expect(grid.get_by_role("columnheader")).to_have_count(4)
        expect(shown).to_contain_text("20,000 rows")
        assert page.locator("[data-row]").count() < 100, "only the rows on the screen are in the page"
        assert cells(0) == ["0", "Item, 0", "0.0", 'said "yes"'], cells(0)
        shot("csv-dark")
        head = grid.get_by_role("columnheader", name="Price")
        spent = lambda: page.evaluate("""async () => { const head = [...document.querySelectorAll('[role=columnheader]')].find(one => one.innerText.includes('Price')), start = performance.now();
            head.click(); await new Promise(done => requestAnimationFrame(() => setTimeout(done))); return Math.round(performance.now() - start); }""")
        first = spent()
        price = lambda: float(cells(0)[2])
        expect(head).to_have_attribute("aria-sort", "ascending")
        low = price()
        spent()
        expect(head).to_have_attribute("aria-sort", "descending")
        assert low == 0 and price() > 999, (low, price())
        spent()
        assert cells(0)[0] == "0" and head.get_attribute("aria-sort") in (None, "none"), "the third click gives the order of the file"
        page.get_by_label("Search the table").fill("item, 976")
        expect(shown).to_contain_text(re.compile(r"\b\d+ of 20,000 rows"))
        assert cells(0)[1] == "Item, 976"
        page.get_by_label("Search the table").fill("zzz")
        expect(shown).to_contain_text("Nothing matches")
        page.get_by_label("Search the table").fill("")
        expect(page.locator("[data-row='5']")).to_be_visible()
        expect(shown).not_to_contain_text("of 20,000")
        page.wait_for_timeout(300)
        grid.evaluate("one => { one.scrollTop = one.scrollHeight; }")
        expect(page.locator(f"[data-row='{ROWS - 1}']")).to_be_visible()
        back()
        passed(f"a CSV of 20,000 rows is a table that sorts ({first} ms), is searched and scrolls to its end")

        open_file("Odd rows")
        expect(grid.get_by_role("columnheader")).to_have_text(["name", "note", "price", "Column 4", "Column 5"])
        assert [cells(at)[0] for at in range(6)] == ["Rao, Asha", "Bo", "short", "long", "open", "last"], [cells(at) for at in range(6)]
        assert cells(1)[1] == 'say "hi"'
        shot("csv-odd-rows")
        back()
        open_file("Tabs")
        assert cells(0)[:2] == ["1", "2"]
        back()
        open_file("Old letters")
        assert cells(0)[:2] == ["K\u00f6ln", "3,50"], cells(0)
        back()
        open_file("Nothing in it")
        expect(shown).to_contain_text("This table is empty")
        back()
        open_file("Wide")
        expect(shown).to_contain_text("200 of 1,000 columns")
        back()
        passed("quotes, commas and line breaks in quotes, short, long and open rows, tabs, old letters, an empty and a very wide file")

        open_file("Shop")
        sheets = shown.get_by_role("tab")
        expect(sheets).to_have_text(["Orders", "Prices & more", "Empty"])
        assert cells(0) == ["1", "Asha <Rao> & Co", "2026-12-01", "TRUE", "25%"], cells(0)
        shot("excel-dark")
        sheets.nth(1).click()
        expect(shown.locator("[data-sheet='Prices & more']")).to_be_visible()
        assert cells(0) == ["Van", "", "300"], cells(0)
        sheets.nth(2).click()
        expect(shown).to_contain_text("This table is empty")
        back()
        passed("an Excel file shows its sheets as tabs, with days and percent, and no hidden sheet")

        open_file("Report")
        pages = shown.locator("[data-page]")
        expect(pages).to_have_count(12)
        expect(pages.nth(1).locator("canvas")).to_be_visible()
        assert pages.locator("canvas").count() < 6, "only the pages near the screen are drawn"
        drawn = lambda at: Image.open(io.BytesIO(base64.b64decode(pages.nth(at).locator("canvas").evaluate("one => one.toDataURL().split(',')[1]")))).convert("RGB")
        look = drawn(0)
        found = look.getcolors(1 << 24)
        assert any(count > 5000 and abs(colour[1] - 128) < 12 and colour[0] < 60 for count, colour in found), "the green box of the page"
        shot("pdf-dark")
        pages.nth(1).scroll_into_view_if_needed()
        page.wait_for_timeout(600)
        shot("pdf-second-page")
        width = pages.first.bounding_box()["width"]
        shown.get_by_role("button", name="Zoom in").click()
        expect(shown).to_contain_text("125%")
        assert pages.first.bounding_box()["width"] > width * 1.2
        shown.get_by_title("Reset zoom").click()
        pages.nth(11).scroll_into_view_if_needed()
        expect(pages.nth(11).locator("canvas")).to_be_visible()
        shown.locator("[data-pdf-pages]").evaluate("one => { one.scrollTop = one.scrollHeight; }")
        expect(shown).to_contain_text(re.compile(r"1[12] / 12"))
        expect(pages.first.locator("canvas")).to_have_count(0)
        assert (lambda box: box["width"] > box["height"])(pages.nth(2).bounding_box()), "a page on its side stays so"
        back()
        passed("a PDF is its pages, drawn near the screen only, with zoom and the number of the page")

        for name, text in (("Broken sheet", "This file could not be read"), ("Broken report", "This file could not be read"), ("Locked report", "This file is locked with a password"), ("Talk", "There is no preview for this file")):
            open_file(name)
            expect(shown.get_by_role("heading", name=text)).to_be_visible()
            with page.expect_download():
                shown.get_by_role("button", name="Download", exact=True).last.click()
            back()
        open_file("Broken report")
        shot("broken")
        back()
        passed("a file that cannot be read says so in one sentence and offers the file")

        for name, ready in (("sent.csv", "[role=grid]"), ("sent.xlsx", "[role=tab]"), ("sent.pdf", "[data-page] canvas")):
            named(name).scroll_into_view_if_needed()
            named(name).click()
            window = page.get_by_role("dialog")
            expect(window.locator(ready).first).to_be_visible()
            page.wait_for_timeout(400)
            shot(name.replace(".", "-"))
            page.keyboard.press("Escape")
            expect(window).to_have_count(0)
        passed("a file the user sent opens the same way")

        for theme in ("dark", "light"):
            page.evaluate("theme => localStorage.setItem('cluaiz-theme-storage', JSON.stringify({ state: { theme }, version: 5 }))", theme)
            for width in (390, 1440):
                page.set_viewport_size({"width": width, "height": 844 if width == 390 else 900})
                library(width)
                for name, ready in (("Orders of 2026", "[data-row='0']"), ("Shop", "[data-row='0']"), ("Report", "[data-page] canvas"), ("Broken report", "h3")):
                    open_file(name)
                    expect(shown.locator(ready).first).to_be_visible()
                    page.wait_for_timeout(400)
                    assert page.evaluate("document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1"), (name, width)
                    assert page.locator("[data-pdf-pages]").evaluate_all("all => all.every(one => one.scrollWidth <= one.clientWidth + 1)"), (name, width)
                    shot(f"{name.split()[0].lower()}{'-broken' if 'Broken' in name else ''}-{width}-{theme}")
                    back()
        passed("nothing is wider than the page at 390 and 1440 px, dark and light")
        strange = [url for url in outside if not url.endswith("/cluaiz-tools/main/registry.json")]
        assert not strange and not errors, (strange, errors)
        browser.close()


if __name__ == "__main__":
    if sys.argv[1:2] == ["--make"]:
        folder = Path(sys.argv[2])
        folder.mkdir(parents=True, exist_ok=True)
        (folder / "shop.xlsx").write_bytes(workbook())
    else:
        run()
