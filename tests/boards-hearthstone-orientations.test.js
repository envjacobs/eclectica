'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function loadApp() {
  const firebase = {
    initializeApp: () => ({}),
    getAuth: () => ({}),
    getFirestore: () => ({}),
    GoogleAuthProvider: function () {}
  };
  const context = { console, __ecgFirebaseImports: firebase };
  context.window = context;
  vm.createContext(context);
  for (const file of [
    'app-01-core-and-data.js', 'app-02-card-rendering.js',
    'app-03-homepage-and-pages.js', 'app-04-search-and-datasets.js',
    'app-05-storage-and-decks.js'
  ]) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', file), 'utf8'), context, { filename: file });
  }
  vm.runInContext('saveAllStateToStorage = () => {}; syncAllViews = () => {};', context);
  return context;
}

test('playable Hearthstone heroes and multiclass cards survive filtering', async () => {
  const app = loadApp();
  app.testCards = [
    { id: 'hero', name: 'Playable Hero', type: 'HERO', set: 'ICECROWN', cost: 6, collectible: true, cardClass: 'HUNTER' },
    { id: 'portrait', name: 'Portrait', type: 'HERO', set: 'HERO_SKINS', collectible: true },
    { id: 'zero', name: 'Zero Cost Hero', type: 'HERO', set: 'CORE', cost: 0, collectible: true },
    { id: 'null', name: 'Null Cost Hero', type: 'HERO', set: 'CORE', cost: null, collectible: true },
    { id: 'missing', name: 'Missing Cost Hero', type: 'HERO', set: 'CORE', collectible: true },
    { id: 'negative', name: 'Negative Cost Hero', type: 'HERO', set: 'CORE', cost: -1, collectible: true },
    { id: 'power', name: 'Power', type: 'HERO_POWER', set: 'ICECROWN', collectible: true },
    { id: 'multi', name: 'Multiclass', type: 'MINION', set: 'GANGS', cost: 0, collectible: true, cardClass: 'NEUTRAL', classes: ['HUNTER', 'PALADIN', 'WARRIOR'] }
  ];
  vm.runInContext('fetchCachedJson = async () => testCards;', app);
  const cards = await app.getCleanHearthstonePool();
  assert.deepEqual(Array.from(cards, card => card.name), ['Playable Hero', 'Multiclass']);
  assert.equal(cards[0].category, 'Hero / Leader');
  assert.match(cards[0].versions[0].imageUrl, /\/hero\.png$/);
  assert.equal(cards[1].colorText, 'Hunter / Paladin / Warrior');
});

test('board additions and removals are independent and preserve printing identity', () => {
  const app = loadApp();
  const original = { label: 'Original', imageUrl: 'original' };
  const second = { label: 'Second', imageUrl: 'second' };
  const third = { label: 'Third', imageUrl: 'third' };
  const card = { id: 'test', name: 'Test', sourceGame: 'HS', versions: [original, second, third], searchVersionIdx: 2 };
  const deck = { id: 'deck', cards: [{ ...card, versions: [original, second], quantity: 1, deckZone: 'main' }] };
  app.state.decks = [deck];
  app.state.activeDeckId = deck.id;
  app.addCardToDeck(card, 1, 'main');
  app.addCardToDeck(card, 1, 'sideboard');
  assert.equal(deck.cards[0].quantity, 2);
  assert.equal(deck.cards[0].versions[deck.cards[0].selectedVersionIdx].imageUrl, 'third');
  assert.equal(deck.cards[0].versions[1].imageUrl, 'second');
  app.removeOneCardFromZone('test', 'sideboard');
  assert.equal(deck.cards.length, 1);
  assert.equal(deck.cards[0].quantity, 2);
  app.removeOneCardFromZone('test', 'main');
  assert.equal(deck.cards[0].quantity, 1);
  app.state.sharedViewData = { cards: deck.cards, deckName: 'Shared' };
  app.showToast = () => {};
  app.addCardToDeck(card, 1, 'main');
  app.removeOneCardFromZone('test', 'main');
  assert.equal(deck.cards[0].quantity, 1);
});

test('grouped boards and tag sorting render cards from the selected deck and board', () => {
  const app = loadApp();
  const canvas = { innerHTML: '', querySelectorAll: () => [] };
  app.document = { getElementById: id => id === 'deckCanvas' ? canvas : null };
  vm.runInContext("buildSpoilerCardTile = card => `<article>${card.name}</article>`;", app);
  const card = (name, sourceGame, tags, deckZone) => ({ id: name, name, sourceGame, tags, deckZone, quantity: 1 });
  app.state.decks = [
    { id: 'one', cards: [card('Beta', 'YGO', ['z'], 'main'), card('Alpha', 'HS', ['a'], 'main'), card('Side', 'HS', [], 'sideboard')] },
    { id: 'two', cards: [card('Other', 'HS', [], 'main')] }
  ];
  app.state.activeDeckId = 'one';
  app.state.activeDeckZone = 'main';
  app.state.viewMode = 'stacks';
  app.state.groupBy = 'game';
  app.state.deckSortBy = 'tag';
  app.renderDeckWorkspace();
  assert.ok(canvas.innerHTML.indexOf('HS</h3>') < canvas.innerHTML.indexOf('YGO</h3>'));
  assert.match(canvas.innerHTML, /Alpha/);
  assert.match(canvas.innerHTML, /Beta/);
  assert.doesNotMatch(canvas.innerHTML, /Side|Other/);
  app.state.activeDeckZone = 'sideboard';
  app.renderDeckWorkspace();
  assert.match(canvas.innerHTML, /Side/);
  assert.doesNotMatch(canvas.innerHTML, /Alpha|Beta|Other/);
  app.state.activeDeckId = 'two';
  app.state.activeDeckZone = 'main';
  app.renderDeckWorkspace();
  assert.match(canvas.innerHTML, /Other/);
  assert.doesNotMatch(canvas.innerHTML, /Alpha|Beta|Side/);
});

test('activating a deckslot exits shared view and clears deck-specific transient state', () => {
  const app = loadApp();
  const hidden = [];
  app.document = {
    title: 'Test',
    getElementById: id => ['sharedDeckBanner', 'sampleHandDrawer'].includes(id)
      ? { classList: { add: name => hidden.push(`${id}:${name}`) } }
      : null
  };
  app.location = { pathname: '/eclectica/' };
  let replacement;
  app.history = { replaceState: (...args) => { replacement = args; } };
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', 'app-07-ui-and-events.js'), 'utf8'), app);
  app.state.decks = [{ id: 'one' }, { id: 'two' }];
  app.state.activeDeckId = 'one';
  app.state.sharedViewData = { deckName: 'Shared' };
  app.state.activeTagFilter = 'old';
  app.state.sampleHandCards = [{ name: 'Old' }];
  assert.equal(vm.runInContext("activateDeckslot('two')", app), true);
  assert.equal(app.state.activeDeckId, 'two');
  assert.equal(app.state.sharedViewData, null);
  assert.equal(app.state.activeTagFilter, '');
  assert.equal(app.state.sampleHandCards.length, 0);
  assert.ok(hidden.includes('sharedDeckBanner:hidden'));
  assert.ok(hidden.includes('sampleHandDrawer:hidden'));
  assert.equal(replacement[2], '/eclectica/');
  assert.equal(vm.runInContext("activateDeckslot('missing')", app), false);
  assert.equal(app.state.activeDeckId, 'two');
});

test('orientation palettes report exactly the signatures covered by their union', () => {
  const app = loadApp();
  const selected = ['MTG::White', 'MTG::Blue'];
  const result = app.evaluateOrientationUnionAccessibility(selected);
  const rank = { O: 0, D: 1, N: 2 };
  const union = result.union.sig;
  const expected = app.ORIENTATION_CATALOG.filter(orientation =>
    Object.keys(union).every(axis => rank[union[axis]] >= rank[orientation.sig[axis]])
  ).map(orientation => orientation.key).sort();
  assert.deepEqual(Array.from(result.accessible, orientation => orientation.key).sort(), Array.from(expected));
  assert.ok(selected.every(key => expected.includes(key)));
  assert.equal(app.evaluateOrientationUnionAccessibility([]).accessible.length, 0);
});
