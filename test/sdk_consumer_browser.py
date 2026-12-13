"""Browser acceptance for an already built independent SDK consumer; no Engine."""
import json, os, re, signal, socket, subprocess, sys, time
from pathlib import Path
from urllib.request import build_opener, ProxyHandler
from playwright.sync_api import sync_playwright, expect

root = Path(__file__).resolve().parent.parent
receipt = json.loads(Path(sys.argv[1]).read_text())
project, output = Path(receipt['project']), Path(receipt['output'])
node = os.environ.get('SDK_TEST_NODE', 'node')
processes, logs = [], []
def interrupted(_signum, _frame): raise SystemExit('SDK browser test interrupted')
signal.signal(signal.SIGTERM, interrupted)
signal.signal(signal.SIGINT, interrupted)
def launch(args, cwd, label):
    log = (output / (label + '.log')).open('w'); logs.append(log)
    process = subprocess.Popen(args, cwd=cwd, stdout=log, stderr=subprocess.STDOUT,
                               creationflags=subprocess.CREATE_NO_WINDOW if os.name == 'nt' else 0)
    processes.append(process)
    return process
def free_port():
    with socket.socket() as sock:
        sock.bind(('127.0.0.1', 0))
        return sock.getsockname()[1]
def ready(port, process):
    opener = build_opener(ProxyHandler({}))
    for _ in range(200):
        try:
            with opener.open(f'http://127.0.0.1:{port}/', timeout=1): return
        except OSError:
            if process.poll() is not None: raise RuntimeError('Owned test server exited')
            time.sleep(.25)
    raise RuntimeError('Owned test server startup timeout')

try:
    preview_port, app_port = free_port(), free_port()
    while app_port == preview_port: app_port = free_port()
    preview = launch([node, str(project/'node_modules/@cluaiz/extension-sdk/dist/cli.mjs'), 'dev', '--port', str(preview_port)], project, 'preview-server')
    ready(preview_port, preview)
    app = launch([node, str(root/'node_modules/vite/bin/vite.js'), '--host', '127.0.0.1', '--port', str(app_port), '--strictPort'], root/'app', 'app-server')
    ready(app_port, app)
    with sync_playwright() as pw:
        options = {'headless': True}
        if os.environ.get('SDK_BROWSER_CHANNEL'): options['channel'] = os.environ['SDK_BROWSER_CHANNEL']
        browser = pw.chromium.launch(**options)
        context = browser.new_context()
        context.add_init_script("if(window.top===window)localStorage.setItem('cluaiz_connection_fallback',JSON.stringify({protocol:'http',host:'127.0.0.1',port:8011}));")
        allowed = {f'http://127.0.0.1:{port}' for port in (preview_port, app_port)}
        def route_request(route):
            from urllib.parse import urlsplit
            url = urlsplit(route.request.url)
            if f'{url.scheme}://{url.netloc}' in allowed: route.continue_()
            else: route.abort()
        context.route(re.compile(r'^https?://'), route_request)
        page = context.new_page()
        page.goto(f'http://127.0.0.1:{preview_port}/', wait_until='commit')
        expect(page.get_by_text('Cluaiz — UI-only developer preview', exact=True)).to_be_visible(timeout=90000)
        background = page.evaluate("getComputedStyle(document.documentElement).getPropertyValue('--bg-primary')")
        page.locator('button[aria-haspopup="listbox"]').click()
        option = page.get_by_role('option', selected=False).first
        theme = option.inner_text().strip(); option.click()
        expect(page.locator('button[aria-haspopup="listbox"]')).to_contain_text(theme)
        page.wait_for_function("old => getComputedStyle(document.documentElement).getPropertyValue('--bg-primary') !== old", arg=background)
        page.get_by_role('button', name='Count 0', exact=True).click()
        expect(page.get_by_role('button', name='Count 1', exact=True)).to_be_visible()
        page.get_by_role('textbox', name='Draft', exact=True).fill('Independent preview')
        page.screenshot(path=str(output/'preview.png'))
        app_route = os.environ.get('SDK_APP_TEST_ROUTE', '/app-store')
        if app_route not in ('/app-store', '/toolkit?section=extensions'):
            raise RuntimeError('Unsupported App installation test route')
        page.goto(f'http://127.0.0.1:{app_port}'+app_route, wait_until='commit')
        with page.expect_file_chooser(timeout=120000) as chooser:
            page.get_by_role('button', name='Choose package').click(timeout=120000)
        chooser.value.set_files(receipt['artifact'])
        expect(page.get_by_label('Package review')).to_contain_text(receipt['title'])
        page.get_by_role('button', name='Approve installation').click()
        expect(page.get_by_text(receipt['title']+' 0.1.0 installed.')).to_be_visible(timeout=20000)
        if app_route == '/app-store':
            page.get_by_role('navigation', name='Apps destinations').get_by_role('button', name=receipt['title'], exact=True).click()
        else:
            installed = page.get_by_role('region', name='Installed extensions')
            installed.get_by_role('button', name='Open', exact=True).click()
        guest = page.frame_locator('iframe[title="'+receipt['title']+'"]').frame_locator('iframe[title="Extension content"]')
        expect(guest.get_by_text('Host connection: web', exact=True)).to_be_visible(timeout=30000)
        guest.get_by_role('textbox', name='Draft', exact=True).fill('Installed consumer')
        guest.get_by_role('button', name='Count 0', exact=True).click()
        expect(guest.get_by_role('button', name='Count 1', exact=True)).to_be_visible()
        page.screenshot(path=str(output/'installed.png'))
        browser.close()
    (output/'browser-result.json').write_text(json.dumps({'passed': True, 'themeChanged': True,
        'installed': True, 'controlsWorked': True, 'nonAppHttpBlocked': True}))
    print('PASS: preview theme, built package installation and installed App controls; non-App HTTP blocked.')
finally:
    for process in reversed(processes):
        if process.poll() is None:
            if os.name == 'nt': subprocess.run(['taskkill', '/PID', str(process.pid), '/T', '/F'], capture_output=True)
            else: process.terminate()
            try: process.wait(timeout=15)
            except subprocess.TimeoutExpired:
                if os.name == 'nt': process.kill()
                else: process.kill()
                process.wait(timeout=15)
    for log in logs: log.close()
