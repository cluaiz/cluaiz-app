const { test } = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./cepHarness.cjs');

// A card or header that opens on a click needs one real button inside: the Tab key reaches it, and its click goes on to the card
const jsx = (type, props) => ({ type, props: props ?? {} });
const api = load('src/api/catalogue/models.ts', { './public': {} });
const view = load('src/features/extensions/catalogueView.ts', { '../../api/catalogue/models': api }, { URL });
const nodes = tree => !tree || typeof tree !== 'object' ? [] : Array.isArray(tree) ? tree.flatMap(nodes) : [tree, ...nodes(tree.props?.children)];
const text = tree => Array.isArray(tree) ? tree.map(text).join('') : tree && typeof tree === 'object' ? text(tree.props?.children) : typeof tree === 'string' ? tree : '';
const reachable = tree => nodes(tree).filter(item => item.type === 'Button' && item.props.tabIndex !== -1);
const react = { useState: first => [typeof first === 'function' ? first() : first, () => {}], useEffect() {}, useRef: current => ({ current }) };
react.default = react;
const parts = names => Object.fromEntries(names.map(name => [name, name]));

test('a card of the Store can be opened without a mouse', () => {
  const opened = [], installed = [], run = item => ({ label: 'Install', hint: undefined, run: () => installed.push(item.name) });
  const { StoreItemCard, StoreGrid } = load('src/features/store/StoreItemCard.tsx', {
    react, 'react/jsx-runtime': { jsx, jsxs: jsx }, '@cluaiz/ui/display': parts(['Badge', 'Card']), '@cluaiz/ui/button': parts(['Button']),
    '@cluaiz/ui/feedback': parts(['PageSkeleton']), '@cluaiz/ui/icon': parts(['CheckCircle2', 'Download', 'Globe', 'KeyRound', 'ShieldCheck']), './StoreIcon': parts(['StoreIcon']), './storeActions': { actionOf: run },
    './storeContext': { useStore: () => ({ data: {}, go() {}, open: item => opened.push(item.name) }) }, './storeSearch': { isInstalled: item => item.state === 'installed' },
    '../extensions/ModelPackagePanel': parts(['DownloadingButton']),
  });
  const drawn = tree => !tree || typeof tree !== 'object' ? tree : Array.isArray(tree) ? tree.map(drawn) : typeof tree.type === 'function' ? drawn(tree.type(tree.props)) : { ...tree, props: { ...tree.props, children: drawn(tree.props?.children) } };
  const items = ['Alpha', 'Beta'].map(name => ({ key: `family:${name}`, kind: 'family', id: name, name, maker: 'P', summary: '', tags: [], icon: {}, state: 'available', place: {} }));
  const grid = StoreGrid({ items, label: 'Families' });
  const cards = nodes(grid).filter(item => item.type === StoreItemCard).map(item => drawn(StoreItemCard(item.props)));
  assert.deepEqual(cards.map(card => reachable(card).map(text)), [['Alpha', 'Install'], ['Beta', 'Install']]);
  const [name, action] = reachable(cards[1]);
  name.props.onClick();
  assert.deepEqual([opened, installed], [['Beta'], []]);
  action.props.onClick();
  assert.deepEqual([opened, installed], [['Beta'], ['Beta']], 'the main button does its work and does not open the page');
});

test('the header of a family row can be opened without a mouse', () => {
  const { FamilyRowHeader } = load('src/features/extensions/FamilyModelSliderRow.tsx', {
    react, 'react/jsx-runtime': { jsx, jsxs: jsx }, 'framer-motion': {}, '@cluaiz/ui/button': parts(['Button']), '@cluaiz/ui/display': parts(['Badge']), '@cluaiz/ui/icon': parts(['Boxes']),
    './CatalogueUI': parts(['CatalogueLogo', 'CatalogueTags']), './catalogueView': view, './ModelSliderCard': {},
  });
  const onOpen = () => {}, header = FamilyRowHeader({ logo: null, name: 'Alpha', count: 2, by: 'P', tags: [], onOpen });
  assert.equal(header.props.onClick, onOpen);
  assert.deepEqual(reachable(header).map(text), ['Alpha']);
});
