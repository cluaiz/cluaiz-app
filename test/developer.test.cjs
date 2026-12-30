const { test } = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./cepHarness.cjs');

const jsx = (type, props) => ({ type, props: props ?? {} });
const nodes = tree => !tree || typeof tree !== 'object' ? [] : Array.isArray(tree) ? tree.flatMap(nodes) : [tree, ...nodes(tree.props?.children)];
const parts = names => Object.fromEntries(names.map(name => [name, name]));

/** The real router, address rules and `openDeveloper` on an address bar of the test's own */
function app(address) {
  const kept = new Map(), events = [];
  const localStorage = { getItem: key => kept.get(key) ?? null, setItem: (key, value) => void kept.set(key, value) };
  let url = new URL(address, 'http://localhost:1420');
  const write = (_state, _title, next) => { url = new URL(next, url); };
  const window = { get location() { return url; }, history: { pushState: write, replaceState: write }, dispatchEvent: event => events.push(event.type) };
  const layout = { activeView: '', activeExtension: null, settingsOpen: false, setActiveView: view => { layout.activeView = view; } };
  const store = { useLayoutStore: { getState: () => layout } };
  const globals = { window, localStorage, URL, URLSearchParams, Event, CustomEvent, document: { dispatchEvent: event => events.push(event.type) } };
  const place = load('src/features/developer/developerPlace.ts', {}, globals), storePlace = load('src/features/store/storePlace.ts', {}, globals);
  const router = load('src/core/router.ts', { './releaseFeatures': { releaseFeatures: { automation: true } }, '../store/ui/useLayoutStore': store,
    '../extensions/routes': { extensionPath: () => '/extensions', parseExtensionPath: () => null }, '../features/developer/developerPlace': place, '../features/store/storePlace': storePlace }, globals);
  const { openDeveloper } = load('src/features/developer/openDeveloper.ts', { '../../store/ui/useLayoutStore': store, '../store/storePlace': storePlace, './developerPlace': place }, globals);
  return { ...router, ...place, openDeveloper, layout, events, at: () => url.pathname + url.search + url.hash, go: next => { url = new URL(next, url); } };
}

test('every old address of the APIs and of App Studio opens its side of Developer', () => {
  for (const [old, side, now] of [
    ['/apis', 'apis', '/apis'],
    ['/apis?endpoint=%2Fv1%2Fcep&method=POST&tab=docs', 'apis', '/apis?endpoint=%2Fv1%2Fcep&method=POST&tab=docs'],
    ['/app-studio', 'sdk', '/app-studio'],
    ['/app-studio?panel=app&app=chat.send', 'sdk', '/app-studio?panel=app&app=chat.send'],
    ['/app-studio?component=button', 'sdk', '/app-studio?component=button'],
    ['/toolkit?section=components', 'sdk', '/app-studio?panel=sdk'],
    ['/#/components', 'sdk', '/app-studio?panel=sdk'],
  ]) {
    const page = app(old), { view } = page.parseCurrentRoute();
    assert.equal(page.developerSideOf(view), side, old);
    page.pushViewRoute(view, true);
    assert.equal(page.at(), now, old);
  }
});

test('the switch keeps the place of each side, and Developer opens the side that was left', () => {
  const page = app('/');
  page.openDeveloper();
  assert.deepEqual([page.at(), page.layout.activeView], ['/apis', 'apis']);
  page.go('/apis?endpoint=%2Fhealth&method=GET');
  page.openDeveloper('sdk');
  assert.deepEqual([page.at(), page.layout.activeView], ['/app-studio', 'app-studio']);
  page.go('/app-studio?component=button');
  page.openDeveloper('apis');
  assert.equal(page.at(), '/apis?endpoint=%2Fhealth&method=GET');
  page.openDeveloper('sdk');
  page.pushViewRoute('library');
  assert.equal(page.at(), '/library', 'nothing of the SDK stays in another address');
  page.openDeveloper();
  assert.equal(page.at(), '/app-studio?component=button');
  page.openDeveloper();
  assert.equal(page.at(), '/app-studio?component=button', 'the button of the open page keeps the place');
  assert.ok(page.events.includes('cluaiz:store-url'), 'the page and its list hear of the new address');
});

test('the rail: Developer stands above Settings, nothing is called Apps or APIs, and an open app lights its own icon, not the Store', () => {
  const rail = activeView => {
    const names = ['CircleUserRound', 'Code2', 'Folder', 'FolderGit2', 'Image', 'Plus', 'Search', 'Settings', 'Store', 'Workflow'];
    const react = { useState: first => [first, () => {}] }; react.default = react;
    const { SidebarIconRail } = load('src/components/layout/SidebarIconRail.tsx', { react, 'react/jsx-runtime': { jsx, jsxs: jsx, Fragment: 'Fragment' },
      '../../store/ui/useLayoutStore': { useLayoutStore: () => ({ activeView, settingsOpen: false }) }, '../../store/workspace/useProjectStore': { CODE_WORKSPACE_ENABLED: true }, '../../features/browser': {}, '../../features/notebook/openProjectIde': { openCode() {} },
      '../../core/router': {}, '../../core/releaseFeatures': { releaseFeatures: { automation: true } }, '@cluaiz/ui/icon': parts(names), '@cluaiz/ui/feedback': parts(['Tooltip']), '../ui/CluaizLogo': parts(['CluaizLogo']),
      '../../features/settings/components/AppUpdateNotice': parts(['AppUpdateNotice']), '../../features/library/searchEvent': {}, '../../features/developer/developerPlace': load('src/features/developer/developerPlace.ts', {}), '../../features/developer/openDeveloper': {},
      '../../features/store/openStore': {}, './RailApps': parts(['RailApps']), './SidebarButtons': parts(['DockIconButton', 'ExpandSidebarButton']) });
    return nodes(SidebarIconRail({})).filter(item => item.type === 'DockIconButton').map(item => item.props);
  };
  const buttons = rail('chat').map(button => button.tooltip);
  assert.deepEqual(buttons.slice(-3), ['Cluaiz Store', 'Developer', 'Settings']);
  assert.ok(!buttons.includes('Apps') && !buttons.includes('APIs') && !buttons.includes('Profile'));
  const lit = view => rail(view).filter(button => button.isActive).map(button => button.tooltip);
  assert.deepEqual([lit('apis'), lit('app-studio'), lit('extensions'), lit('app-store')], [['Developer'], ['Developer'], [], ['Cluaiz Store']]);
});
