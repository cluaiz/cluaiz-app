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

test('a family card of the App Store can be opened without a mouse', () => {
  const opened = [], models = ['Alpha', 'Beta'].map(family => ({ id: family, name: family, family, provider: 'P', repo: family, tasks: [], variants: [] }));
  const state = { family: '', selectedModel: null, query: '', providers: [], task: '', format: '', sort: 'popular', view: 'families', setFamily: name => opened.push(name), setView() {} };
  const store = value => Object.assign(select => select ? select(value) : value, { getState: () => value });
  const { ModelCatalogue } = load('src/features/extensions/ModelCatalogue.tsx', {
    react, 'react/jsx-runtime': { jsx, jsxs: jsx, Fragment: 'Fragment' }, '../../api/catalogue/models': api, '../../api/catalogue/public': {}, './catalogueView': view,
    '../../api/engine/models/models.api': {}, '../../api/engine/models/actions': {}, '../../store/engine/useConnectionStore': { useConnectionStore: store({ getBaseUrl: () => '' }) },
    '@cluaiz/ui/button': parts(['Button']), '@cluaiz/ui/layout': parts(['PageBar']), '@cluaiz/ui/display': parts(['Badge', 'Card']), '@cluaiz/ui/feedback': parts(['PageSkeleton']),
    '@cluaiz/ui/select': { Dropdown: 'Dropdown', filterEntries: () => [] }, '@cluaiz/ui/icon': parts(['SlidersHorizontal']), './CatalogueUI': {}, './FamilyModelSliderRow': {}, './ModelPackagePanel': {},
    './useCatalogue': { useCatalogue: () => ({ busy: false, reply: { data: models } }) }, './useCatalogueTask': { useCatalogueTask: () => ({}) }, './familyFilter': { useFamilyFilter: () => ({ matches: () => true }) },
    './modelDownloadStore': { downloadPercent: () => undefined, useModelDownloadStore: store({ setPaused() {} }) }, './modelCatalogueStore': { useModelCatalogueStore: store(state) },
    './toolkitNavigation': { onToolkitHistory() {}, setToolkitParams() {}, toolkitParam: () => '' }, './hardwareRecommendation': {},
  });
  const cards = nodes(ModelCatalogue({ store: { search: '', installed: false } })).filter(item => item.props.className === 'store-family-card');
  assert.deepEqual(cards.map(card => reachable(card).map(button => button.props['aria-label'])), [['Browse family Alpha'], ['Browse family Beta']]);
  cards[1].props.onClick();
  assert.deepEqual(opened, ['Beta']);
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
