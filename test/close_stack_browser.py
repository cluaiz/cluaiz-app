"""Escape closes only the topmost layer: a menu, a submenu, a date picker or a picker inside a dialog, then the dialog.
Draws the real SDK parts in a page of the running dev App (npm run dev, port 1420). Everything except that address is blocked.
"""
import re
from playwright.sync_api import sync_playwright

BASE = "http://localhost:1420"
DRAW = """async root => {
    const at = path => import('/@fs/' + root + '/' + path), app = document.querySelector('script[type=module][src*=main]');
    const source = await (await fetch(app.src)).text(), dep = name => import(source.match(new RegExp('"([^"]*/' + name + '\\\\.js[^"]*)"'))[1]);
    const React = (await dep('react')).default, { createRoot } = (await dep('react-dom_client')).default, h = React.createElement;
    const { Dialog } = await at('packages/ui/src/overlay/index.ts'), { PickerPopover } = await at('packages/ui/src/overlay/PickerPopover.tsx'), { Dropdown } = await at('packages/ui/src/select/index.ts');
    const { PeriodFilter } = await at('packages/ui/src/table/index.ts'), { ActionListMenu } = await at('packages/ui/src/menu/index.ts');
    function Test() {
        const [open, setOpen] = React.useState(false), [menu, setMenu] = React.useState(false), [period, setPeriod] = React.useState({ kind: 'any' });
        window.openTest = () => setOpen(true);
        return h(Dialog, { open, onClose: () => setOpen(false), title: 'Escape test' }, h('input', { 'aria-label': 'Typed' }),
            h(Dropdown, { 'aria-label': 'Select', defaultValue: 'a', options: ['a', 'b'] }),
            h(Dropdown, { 'aria-label': 'Menu', trigger: 'icon', icon: h('i'), options: [{ value: 'more', label: 'More', items: [{ value: 'x', label: 'Deep' }] }] }),
            h(PeriodFilter, { label: 'Time', value: period, onChange: setPeriod }),
            h(PickerPopover, { trigger: 'Pick', label: 'Picker', children: () => h('button', null, 'Inside') }),
            h('button', { onClick: () => setMenu(true) }, 'Actions'), h(ActionListMenu, { isOpen: menu, x: 20, y: 20, title: 'Act', actions: [{ id: 'a', label: 'Do' }], onAction() {}, onClose: () => setMenu(false) }));
    }
    const box = document.createElement('div');
    document.body.append(box);
    createRoot(box).render(h(Test));
}"""


def main(root):
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        page = browser.new_page()
        page.route(re.compile(r"^https?://"), lambda r: r.continue_() if r.request.url.startswith(BASE + "/") else r.abort())
        page.goto(BASE, wait_until="commit")
        page.wait_for_function("document.querySelector('#root')?.childElementCount > 0", timeout=60000)
        page.wait_for_timeout(1500)
        page.evaluate(DRAW, root)
        dialog = page.get_by_role("dialog", name="Escape test")
        typed = dialog.get_by_label("Typed")
        cases = {
            "Dropdown": ("Select", lambda: page.get_by_role("option", name="b")),
            "DropdownMenu": ("Menu", lambda: page.get_by_role("menuitem", name="More")),
            "submenu": ("Menu", lambda: page.get_by_role("menuitem", name="Deep")),
            "date picker": ("Time: Any time", lambda: page.get_by_role("tab", name="Dates")),
            "picker popover": ("Picker", lambda: page.get_by_role("button", name="Inside")),
            "action menu": ("Actions", lambda: page.get_by_role("menuitem", name="Do")),
        }
        for name, (button, layer) in cases.items():
            page.evaluate("openTest()")
            typed.fill("kept")
            dialog.get_by_role("button", name=button, exact=True).click()
            if name == "submenu":
                page.get_by_role("menuitem", name="More").hover()
            if name == "date picker":
                layer().click()
            layer().wait_for()
            page.keyboard.press("Escape")
            layer().wait_for(state="detached")
            page.wait_for_timeout(300)
            assert dialog.is_visible() and typed.input_value() == "kept", f"{name}: the dialog closed with it"
            page.keyboard.press("Escape")
            dialog.wait_for(state="detached")
            print("ok", name)
        browser.close()


if __name__ == "__main__":
    from pathlib import Path
    main(Path(__file__).resolve().parent.parent.as_posix())
