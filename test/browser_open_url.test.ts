import { test } from 'node:test';
import assert from 'node:assert/strict';

// A web link must be seen from wherever it is pressed. The pane that shows it stands only beside the main chat.
const events: string[] = [];
const kept = new Map<string, string>();
Object.assign(globalThis, { localStorage: { getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => void kept.set(key, value), removeItem: (key: string) => void kept.delete(key) } });
const { useBrowserStore } = await import('../src/features/browser/useBrowserStore');
const { useLayoutStore } = await import('../src/store/ui/useLayoutStore');
// After the modules: some of them look for a real document when they load
Object.assign(globalThis, { document: { dispatchEvent: (event: Event) => { events.push(event.type); return true; } } });

const pages = ['chat', 'notebook', 'automation', 'apis', 'toolkit', 'library', 'app-store', 'app-studio', 'extensions', 'profile'] as const;
for (const page of pages) test(`a link pressed on ${page} opens beside the main chat`, () => {
    useBrowserStore.setState({ tabs: [], activeTabId: null, standaloneOpen: false });
    useLayoutStore.setState({ activeView: page, settingsOpen: false, splitPaneWidth: 100 });
    events.length = 0;
    useBrowserStore.getState().openUrl('https://example.com/docs');
    assert.equal(useLayoutStore.getState().activeView, 'chat');
    assert.equal(useBrowserStore.getState().standaloneOpen, true);
    assert.equal(useLayoutStore.getState().splitPaneWidth, 50);
    assert.deepEqual(events, []);
});

test('a link pressed in Settings closes Settings, also when its tab is open already', () => {
    for (let round = 0; round < 2; round++) {
        useLayoutStore.setState({ activeView: 'chat', settingsOpen: true });
        events.length = 0;
        useBrowserStore.getState().openUrl('https://example.com/help');
        assert.deepEqual(events, ['close-settings']);
    }
    assert.equal(useBrowserStore.getState().tabs.filter(tab => tab.url === 'https://example.com/help').length, 1);
});

test('an address that is not a web page changes nothing', () => {
    useLayoutStore.setState({ activeView: 'apis', settingsOpen: true });
    events.length = 0;
    useBrowserStore.getState().openUrl('javascript:alert(1)');
    assert.equal(useLayoutStore.getState().activeView, 'apis');
    assert.deepEqual(events, []);
});
