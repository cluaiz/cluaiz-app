const { test } = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./cepHarness.cjs');

const { SECTION_TABS, storeSection, storeUrlFromOld } = load('src/features/store/storePlace.ts', {}, { URLSearchParams, URL });
// The section an old Models & Tools address names, as the Store reads it
const section = search => storeSection(new URLSearchParams(search).get('section'));

test('an old section address defaults to models when section parameter is absent or unknown', () => {
  assert.equal(section(''), 'models');
  assert.equal(section('?'), 'models');
  assert.equal(section('?section='), 'models');
  assert.equal(section('?section=unknown_value'), 'models');
  assert.equal(section('?other=1'), 'models');
});

test('an old section address accurately parses specific category routes for 1-click drill down', () => {
  assert.equal(section('?section=models'), 'models');
  assert.equal(section('?section=mcp'), 'mcp');
  assert.equal(section('?section=skills'), 'skills');
  assert.equal(section('?section=plugins'), 'plugins');
  assert.equal(section('?section=extensions'), 'models');
  assert.equal(section('?section=components'), 'models');
});

test('all 4 old sections have a tab of the Store', () => {
  const ids = Object.keys(SECTION_TABS);
  assert.equal(ids.join(','), 'models,mcp,skills,plugins');
});

test('each old section address opens its own tab of the Store', () => {
  assert.equal(storeUrlFromOld('?section=models'), '/app-store?store=Models');
  assert.equal(storeUrlFromOld('?section=mcp'), '/app-store?store=Connectors');
  assert.equal(storeUrlFromOld('?section=skills'), '/app-store?store=Skills');
  assert.equal(storeUrlFromOld('?section=plugins'), '/app-store?store=Plugins');
});
