"""Exercise the installed chat-window-consumer fixture on an isolated, built Vite page."""
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

root = Path(sys.argv[1]).resolve()
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel='chrome', headless=True)
    page = browser.new_page(viewport={'width': 1100, 'height': 750})
    errors = []
    page.on('response', lambda response: errors.append(response.url) if response.status >= 400 else None)
    page.on('pageerror', lambda error: (print(error.stack[:700]), errors.append(str(error))))
    from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
    from functools import partial
    from threading import Thread
    server = ThreadingHTTPServer(('127.0.0.1', 0), partial(SimpleHTTPRequestHandler, directory=str(root)))
    Thread(target=server.serve_forever, daemon=True).start()
    origin = f'http://127.0.0.1:{server.server_port}/'
    assert server.server_port != 8000
    page.route('**/*', lambda route: route.continue_() if route.request.url.startswith(origin) else route.abort())
    page.set_default_navigation_timeout(30000)
    page.set_default_timeout(7000)
    page.goto(origin)
    if errors: raise RuntimeError(errors)
    page.wait_for_function('!!window.session')
    assert page.evaluate("getComputedStyle(document.body).getPropertyValue('--bg-primary').trim().length > 0")
    assert page.locator('#root > div').first.evaluate("e => getComputedStyle(e).display === 'flex'")
    print('PASS installed theme and layout')
    field = page.locator('[contenteditable=true]').first
    def send(text):
        field.fill(text)
        field.press('Enter')
    page.evaluate("""() => {
        session.props.onChatSettingsChange({temperature:0.3});
        session.props.onThinkModeChange('on');
        session.props.onEffortChange('4096');
    }""")
    page.wait_for_function("String(session.props.effort)==='4096'")
    page.locator('input[type=file]').first.set_input_files({'name':'context.txt','mimeType':'text/plain','buffer':b'context words'})
    expect(page.get_by_text('context.txt').first).to_be_visible()
    send('hello')
    page.wait_for_function("session.props.messages[1]?.text.includes('Received hello')")
    first = page.evaluate('state.requests[0]')
    assert 'context words' in first['input']
    assert first['conversation']['temperature'] == 0.3 and first['conversation']['think_mode'] == 'on'
    assert first['conversation']['reasoning_effort'] == 4096
    print('PASS send, streaming, exact budget, settings, text attachment')
    page.keyboard.press('Control+f')
    search = page.get_by_placeholder('Search this chat', exact=False)
    expect(search).to_be_visible()
    search.fill('hello')
    page.keyboard.press('Control+f')
    expect(search).to_be_hidden()
    page.get_by_label('Chat menu', exact=True).click()
    with page.expect_download() as download:
        page.get_by_text('Export as JSON', exact=True).first.click()
    assert 'hello' in download.value.path().read_text(encoding='utf-8')
    print('PASS search opens/closes, JSON download')
    page.evaluate("session.props.onMessageAction('reply',session.props.messages[1],1)")
    page.wait_for_function('!!session.props.replyingTo')
    send('follow up')
    page.wait_for_function('state.requests.length === 2')
    second = page.evaluate('state.requests[1]')
    assert 'context words' in second['conversation']['history'][0]['content']
    assert 'Received hello' in second['input']
    page.evaluate("""() => {
        const p=session.props;
        p.onMessageAction('pin',p.messages[1],1);
        p.onMessageReact('👍',p.messages[1],1);
        p.onMessageAction('bookmark',p.messages[0],0);
    }""")
    page.wait_for_function("session.props.messages[0].bookmarked && session.props.messages[1].pinned && session.props.messages[1].reactions?.length")
    page.evaluate("session.props.onMessageAction('edit',session.props.messages[2],2)")
    expect(field).to_contain_text('follow up')
    send('changed')
    page.wait_for_function("session.props.messages[3]?.text === 'Received changed'")
    assert page.evaluate('session.props.messages.length') == 4
    print('PASS reply, retained attachment context, pin, reaction, bookmark, edit')
    page.evaluate('state.fail=true')
    send('try again')
    page.wait_for_function('session.props.messages[5]?.failed')
    page.evaluate('state.fail=false')
    page.evaluate('session.props.messages[5].onRetry()')
    page.wait_for_function("session.props.messages[5]?.text === 'Received try again'")
    assert page.evaluate('session.props.messages.length') == 6
    send('wait')
    page.wait_for_function('session.props.streaming')
    send('next')
    expect(page.get_by_title('Steer')).to_be_visible()
    page.evaluate('session.props.onStop()')
    page.wait_for_function("state.cancelled===1 && session.props.messages[9]?.text === 'Received next'")
    print('PASS failure, retry without duplication, cancel, queue')
    page.screenshot(path=root.parent/'chat-tested.png')
    page.goto(origin + '?viewer')
    expect(page.get_by_text('Read only', exact=True)).to_be_visible()
    expect(field).to_have_count(0)
    assert not errors, errors
    print('PASS viewer, no page errors')
    browser.close()
    server.shutdown()
