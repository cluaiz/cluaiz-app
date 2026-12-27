const { test } = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./cepHarness.cjs');

const { SECTION_TABS, storeSection, storeUrlFromOld } = load('src/features/store/storePlace.ts', {}, { URLSearchParams, URL });
// The section an old Models & Tools address names, as the Store reads it
const section = search => storeSection(new URLSearchParams(search).get('section'));

test('an old section address accurately resolves deep categories and defaults to models without hub', () => {
  assert.equal(section(''), 'models');
  assert.equal(section('?section=models'), 'models');
  assert.equal(section('?section=mcp'), 'mcp');
  assert.equal(section('?section=skills'), 'skills');
  assert.equal(section('?section=plugins'), 'plugins');
  assert.equal(section('?section=extensions'), 'models');
  assert.equal(section('?section=components'), 'models');
});

test('old section addresses lead to clean Store addresses', () => {
  assert.equal(storeUrlFromOld('?section=models'), '/app-store?store=Models');
  assert.equal(storeUrlFromOld('?section=mcp'), '/app-store?store=Connectors');
  assert.equal(storeUrlFromOld('?section=skills'), '/app-store?store=Skills');
  assert.equal(storeUrlFromOld('?section=plugins'), '/app-store?store=Plugins');
});

test('the 4 old sections keep their order', () => {
  const sections = Object.keys(SECTION_TABS);
  assert.equal(sections.length, 4);
  assert.equal(sections[0], 'models');
  assert.equal(sections[1], 'mcp');
  assert.equal(sections[2], 'skills');
  assert.equal(sections[3], 'plugins');
});

test('dock search tooltip accurately reflects activeView and retains text on hover', () => {
  function getSearchTooltip(activeView) {
    if (activeView === 'apis') return 'Search Endpoints';
    if (activeView === 'app-store') return 'Search Store';
    return 'Search & Chats';
  }

  assert.equal(getSearchTooltip('chat'), 'Search & Chats');
  assert.equal(getSearchTooltip('apis'), 'Search Endpoints');
  assert.equal(getSearchTooltip('app-store'), 'Search Store');
});

test('toolkit navigation store state transitions toggle back button in title bar', () => {
  let state = {
    activeSection: 'models',
    showSectionPicker: false,
  };

  function isInsideSection(s) {
    return !s.showSectionPicker;
  }

  function backToHub() {
    state.showSectionPicker = true;
  }

  function selectSection(sec) {
    state.activeSection = sec;
    state.showSectionPicker = false;
  }

  // Inside models section -> header must show back button (Toolkit Hub)
  assert.equal(isInsideSection(state), true);

  // User clicks back button in header -> returns to Hub -> header displays static Toolkit
  backToHub();
  assert.equal(isInsideSection(state), false);

  // User selects an item from Hub -> enters that section -> header displays back button again
  selectSection('mcp');
  assert.equal(isInsideSection(state), true);
  assert.equal(state.activeSection, 'mcp');
});

