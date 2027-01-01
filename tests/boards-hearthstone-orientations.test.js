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

test('Hearthstone fallback maps exact printing IDs to verified English image hashes', async () => {
  const app = loadApp();
  const hash = 'a'.repeat(64);
  let fetches = 0;
  app.testCards = [{ id: 'CS2_029', dbfId: 315 }, { id: 'CORE_CS2_029', dbfId: 69501 }, { id: 'INVALID', dbfId: 7 }];
  app.testImages = { 315: { img: hash }, 69501: { img: 'not-a-hash' }, 7: { img: '../invalid' } };
  app.recordImageFetch = () => { fetches += 1; };
  vm.runInContext('fetchCachedJson = async () => testCards; fetchWithCorsMirrorFallback = async () => { recordImageFetch(); return testImages; };', app);
  const printings = [
    { id: 'CS2_029', label: 'Original', alternate: false },
    { id: 'CORE_CS2_029', label: 'Core', alternate: true }
  ];
  const [first, second] = await Promise.all([
    app.getHearthstoneOfficialImageCandidates(printings),
    app.getHearthstoneOfficialImageCandidates(printings)
  ]);
  assert.equal(fetches, 1);
  assert.equal(first.length, 1);
  assert.equal(first[0].url, `https://d15f34w2p8l1cc.cloudfront.net/hearthstone/${hash}.png`);
  assert.equal(first[0].alternate, false);
  assert.equal(second[0].url, first[0].url);
});

test('a failed Hearthstone image catalog lookup reports the error and can be retried', async () => {
  const app = loadApp();
  app.testCards = [{ id: 'CS2_029', dbfId: 315 }];
  app.testImages = null;
  vm.runInContext('fetchCachedJson = async () => testCards; fetchWithCorsMirrorFallback = async () => testImages;', app);
  const printings = [{ id: 'CS2_029', label: 'Original', alternate: false }];
  await assert.rejects(app.getHearthstoneOfficialImageCandidates(printings), /image catalog could not be loaded/);
  app.testImages = { 315: { img: 'a'.repeat(64) } };
  const candidates = await app.getHearthstoneOfficialImageCandidates(printings);
  assert.equal(candidates.length, 1);
});

test('Conquest images use current host and repair cached URLs without replacing custom artwork', () => {
  const app = loadApp();
  const base = 'https://s3.us-east-1.amazonaws.com/images.conquestdb.com/CardImages/';
  assert.equal(app.getConquestCardImageUrl('Iyanden Wraithguard', 'Army'), `${base}Iyanden_Wraithguard.png`);
  assert.equal(app.getConquestCardImageUrl('Gorgul da Slaya', 'Army'), `${base}Gorgul_da_Slaya.png`);
  assert.equal(app.getConquestCardImageUrl('Plannum', 'Planet'), `${base}Plannum.png`);
  assert.equal(app.getConquestCardImageUrl('Dial', 'Dial'), '');
  const old = 'https://raw.githubusercontent.com/C-C-Coalback/Conquest-LCG-Site/main/staticfiles/images/CardImages/Iyanden_Wraithguard.jpg';
  const card = { sourceGame: 'CONQUEST', name: 'Iyanden Wraithguard', typeCode: 'Army', versions: [{ imageUrl: old }] };
  assert.match(app.renderCardVisualHtml(card), /images\.conquestdb\.com\/CardImages\/Iyanden_Wraithguard\.png/);
  const custom = 'https://example.test/custom.png';
  assert.equal(app.resolveCardImageUrl(card, custom), custom);
  assert.match(app.renderCardVisualHtml({ ...card, name: 'Plannum', typeCode: 'Planet', versions: [{ imageUrl: '' }] }), /CardImages\/Plannum\.png/);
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

test('point projections price added cards as distinct at the projected archive size', () => {
  const app = loadApp();
  const format = { id: 'ouroboros', cardPointOverrides: {} };
  const card = { id: 'one', name: 'One', sourceGame: 'MTG', quantity: 1, deckZone: 'main' };
  app.state.recordPointConfig.cardPointValues.one = 1;
  app.testDeck = { cards: [card] };
  app.testFormat = format;
  const result = vm.runInContext('getOuroborosPointsProjections(testDeck, testFormat)', app);
  assert.equal(result.hundredCardPoints, '500 / 25200');
  assert.equal(result.proportionalPoints, '420 / 25200');

  app.state.recordPointConfig.cardPointValues.one = 40;
  const expensive = vm.runInContext('getOuroborosPointsProjections(testDeck, testFormat)', app);
  assert.notEqual(expensive.proportionalPoints, '420 / 25200');
  assert.equal(expensive.onePointPoints, '420 / 25200');
});

test('point projections retain existing copy surcharges and non-mainboard archive cards', () => {
  const app = loadApp();
  app.testFormat = { id: 'ouroboros', cardPointOverrides: {} };
  app.testDeck = { cards: [
    { id: 'a', sourceGame: 'HS', quantity: 2, deckZone: 'main' },
    { id: 'b', sourceGame: 'YGO', quantity: 1, deckZone: 'main' },
    { id: 'side', sourceGame: 'MTG', quantity: 2, deckZone: 'sideboard' },
    { id: 'maybe', sourceGame: 'MTG', quantity: 9, deckZone: 'maybeboard' }
  ] };
  app.state.recordPointConfig.cardPointValues = { a: 10, b: 20, side: 1, maybe: 999 };
  const result = vm.runInContext('getOuroborosPointsProjections(testDeck, testFormat)', app);
  assert.equal(result.hundredCardPoints, '9749 / 25200');
  assert.equal(result.proportionalPoints, '9516 / 25200');
  app.testDeck.cards[0].quantity = 30;
  app.testDeck.cards[1].quantity = 1;
  const actual = vm.runInContext('getProjectedArchivePoints(testDeck, testFormat, getDeckZoneCards(testDeck, "main"))', app);
  const complete = vm.runInContext('getOuroborosPointsProjections(testDeck, testFormat)', app);
  assert.equal(complete.proportionalPoints, `${actual} / 25200`);
});

test('point projections report missing or empty record values', () => {
  const app = loadApp();
  app.testFormat = { id: 'ouroboros' };
  app.testDeck = { cards: [] };
  let result = vm.runInContext('getOuroborosPointsProjections(testDeck, testFormat)', app);
  assert.equal(result.proportionalPoints, 'Cannot reach 25,200 Records');
  app.testDeck.cards.push({ id: 'missing', sourceGame: 'CHAOTIC', quantity: 1, deckZone: 'main' });
  result = vm.runInContext('getOuroborosPointsProjections(testDeck, testFormat)', app);
  assert.equal(result.hundredCardPoints, 'Records not configured');
  assert.equal(result.proportionalPoints, 'Records not configured');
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
  const expected = app.ORIENTATION_CATALOG.filter(orientation => orientation.sig &&
    Object.keys(union).every(axis => rank[union[axis]] >= rank[orientation.sig[axis]])
  ).map(orientation => orientation.key).sort();
  assert.deepEqual(Array.from(result.accessible, orientation => orientation.key).sort(), Array.from(expected));
  assert.ok(selected.every(key => expected.includes(key)));
  assert.equal(app.evaluateOrientationUnionAccessibility([]).accessible.length, 0);
});

test('SWU feed loads searchable cards, printings, dates, and repairs old array IDs', async () => {
  const app = loadApp();
  app.testFeed = {
    sets: [{ code: 'SOR', released: '2024-03-08' }, { code: 'SHD', released: '2024-07-12' }],
    cards: [
      { id: 'SOR-001', set: 'SOR', n: 1, name: 'Leader', sub: 'Title', type: 'Leader', aspects: ['Vigilance'], rarity: 'C', cost: 5, art: 'SOR/001.png', backArt: 'SOR/001-b.png' },
      { id: 'SHD-002', set: 'SHD', n: 2, name: 'Leader', sub: 'Title', type: 'Leader', aspects: ['Vigilance'], rarity: 'C', cost: 5, art: 'SHD/002.png', backArt: 'SHD/002-b.png' }
    ],
    variants: [{ id: 'SOR-253', number: '253', label: 'Showcase', base: 'SOR-001' }]
  };
  app.state.decks = [{ cards: [{ id: ['swu_SHD_002', 'swu_SOR_001'], versions: [], quantity: 1 }] }];
  app.state.bookmarkedCards = [{ id: ['swu_SHD_002', 'swu_SOR_001'] }];
  app.cached = null;
  vm.runInContext(`
    idbGetDataset = async () => null;
    idbSetDataset = (key, value) => { cached = { key, value }; };
    fetchWithCorsMirrorFallback = async () => testFeed;
  `, app);
  const cards = await app.getCompleteSwuPool();
  assert.equal(cards.length, 1);
  const card = cards[0];
  assert.equal(card.id, 'swu_SHD_002');
  assert.equal(card.name, 'Leader, Title');
  assert.equal(card.versions.length, 3);
  assert.equal(card.versions[0].releaseDate, '2024-03-08');
  assert.equal(card.originalYear, 2024);
  assert.equal(card.imageUrl, card.versions[0].imageUrl);
  assert.equal(card.faces.length, 2);
  assert.equal(card.versions.find(version => version.variantGroup === 'showcase').imageUrl, 'https://cdn.swu-db.com/images/cards/SOR/253.png');
  assert.equal(app.state.decks[0].cards[0].id, card.id);
  assert.equal(app.state.bookmarkedCards[0].id, card.id);
  assert.equal(app.cached.key, 'norm_swu_live_v18');
  const results = await app.querySingleGameSource('SWU', app.parseUnifiedSearchQuery('g:swu leader'), 'g:swu leader', false);
  assert.equal(results[0].id, card.id);
});

test('SWU falls back to the original API if the feed is unavailable', async () => {
  const app = loadApp();
  vm.runInContext(`
    idbGetDataset = async () => null;
    idbSetDataset = () => {};
    fetchWithCorsMirrorFallback = async () => null;
    fetchSwuCatalog = async () => [{ Set: 'SOR', Number: '1', Name: 'Test', Type: 'Unit' }];
    fetchSwuSetReleaseDates = async () => new Map([['SOR', '2024-03-08']]);
  `, app);
  const cards = await app.getCompleteSwuPool();
  assert.equal(cards[0].id, 'swu_SOR_001');
  assert.equal(cards[0].versions[0].releaseDate, '2024-03-08');
});

test('same-named Pokémon printings merge into one card and keep saved choices', async () => {
  const app = loadApp();
  app.testRaw = [
    { id: 'base1-58', number: '58', name: 'Pikachu', supertype: 'Pokémon', hp: '40', set: { name: 'Base', releaseDate: '1999/01/09' }, images: { large: 'a.png' } },
    { id: 'xy1-42', number: '42', name: 'Pikachu', supertype: 'Pokémon', hp: '60', set: { name: 'XY', releaseDate: '2014/02/05' }, images: { large: 'b.png' } }
  ];
  vm.runInContext('printings = testRaw.map(normalizePokemonCard); getCompletePokemonPool = async () => printings;', app);
  const saved = JSON.parse(JSON.stringify(app.printings[1]));
  app.state.decks = [{ cards: [{ ...saved, quantity: 2 }, { ...JSON.parse(JSON.stringify(app.printings[0])), quantity: 1 }] }];
  app.state.preferredVersions = { 'PKM::pkm_xy1-42': app.getVersionPreferenceKey(saved.versions[0]) };

  const search = query => app.querySingleGameSource('PKM', app.parseUnifiedSearchQuery(query), query, false);
  const [card, ...others] = await search('pikachu');
  assert.equal(others.length, 0);
  assert.equal(card.versions.length, 2);
  assert.equal(card.versions[card.selectedVersionIdx].faces[0].imageUrl, 'b.png');
  assert.equal(card._searchPrintingSpecified, false);
  assert.equal(app.state.decks[0].cards.length, 1);
  assert.equal(app.state.decks[0].cards[0].quantity, 3);
  assert.equal(app.state.decks[0].cards[0].id, card.id);

  const [base] = await search('s:base');
  assert.equal(base.versions[base.searchVersionIdx].faces[0].imageUrl, 'a.png');
});

test('SWU Hyperspace art is a printing of the card, not a separate card', async () => {
  const app = loadApp();
  app.testFeed = {
    sets: [{ code: 'SOR', released: '2024-03-08' }],
    cards: [{ id: 'SOR-001', set: 'SOR', n: 1, name: 'Leader', sub: 'Title', type: 'Leader', art: 'SOR/001.png' }],
    variants: [
      { id: 'SOR-269', number: '269', label: 'Hyperspace', base: 'SOR-001' },
      { id: 'SOR-535', number: '535', label: 'Hyperspace Foil', base: 'SOR-001' }
    ]
  };
  vm.runInContext('idbGetDataset = async () => null; idbSetDataset = () => {}; fetchWithCorsMirrorFallback = async () => testFeed;', app);
  const cards = await app.getCompleteSwuPool();
  assert.equal(cards.length, 1);
  assert.deepEqual(Array.from(cards[0].versions, version => version.label), ['SOR #001', 'SOR #269 · Hyperspace']);
});

test('deck exports round-trip and names can be grouped by source game', () => {
  const app = loadApp();
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', 'app-06-playtest-and-import.js'), 'utf8'), app);
  const versions = [{ id: 'v1', setInfo: 'First', imageUrl: 'a.png' }, { id: 'v2', setInfo: 'Second', imageUrl: 'b.png' }];
  const deck = {
    id: 'deck_a', name: 'Mixed', cards: [
      { id: 'mtg_1', sourceGame: 'MTG', name: 'Bolt', quantity: 3, deckZone: 'main', versions, selectedVersionIdx: 0 },
      { id: 'pkm_1', sourceGame: 'PKM', name: 'Pikachu', quantity: 1, deckZone: 'maybeboard', versions: [] }
    ]
  };
  app.state.preferredVersions = { 'MTG::bolt': 'v2' };
  app.state.decks = [deck];

  assert.equal(app.buildNamesDecklist(deck), 'Bolt');
  assert.match(app.buildNamesByGameDecklist(deck), /^Magic.*\nBolt$/);

  const text = app.buildDeckTransferText(deck);
  app.state.preferredVersions = {};
  const imported = app.importDeckTransferText(text);
  assert.notEqual(imported.id, deck.id);
  assert.deepEqual(Array.from(imported.cards, card => [card.id, card.quantity]), [['mtg_1', 3], ['pkm_1', 1]]);
  assert.equal(app.getPreferredVersionIdx(imported.cards[0], imported), 1);
});

test('a copied orientation palette can be read back', () => {
  const app = loadApp();
  const store = new Map();
  app.localStorage = { getItem: key => store.get(key) ?? null, setItem: (key, value) => store.set(key, value) };
  vm.runInContext('showToast = () => {};', app);
  const [first, second] = app.ORIENTATION_CATALOG.map(entry => entry.key);
  app.copyOrientationPalette([first], [second]);
  const palette = app.readOrientationPalette();
  assert.deepEqual([Array.from(palette.primary), Array.from(palette.secondary)], [[first], [second]]);
});

test('game database buttons render and toggle the selected game', () => {
  const app = loadApp();
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', 'app-07-ui-and-events.js'), 'utf8'), app);
  const buttons = [];
  const container = {
    set innerHTML(html) {
      this.html = html;
      buttons.length = 0;
      for (const match of html.matchAll(/data-toggle-game="([^"]+)"/g)) {
        const button = { dataset: { toggleGame: match[1] } };
        button.addEventListener = (event, handler) => { button.click = handler; };
        buttons.push(button);
      }
    },
    querySelectorAll: () => buttons
  };
  const count = {};
  app.document = { getElementById: id => ({ gameFilterCheckboxes: container, selectedGameCountLabel: count }[id] || null) };
  app.renderGameFilterCheckboxes();
  const initialCount = app.state.selectedSearchGames.size;
  assert.equal(buttons.length, initialCount);
  assert.match(container.html, /data-toggle-game="SWU"/);
  buttons.find(button => button.dataset.toggleGame === 'SWU').click();
  assert.equal(app.state.selectedSearchGames.has('SWU'), false);
  assert.equal(count.textContent, String(initialCount - 1));
  buttons.find(button => button.dataset.toggleGame === 'SWU').click();
  assert.equal(app.state.selectedSearchGames.has('SWU'), true);
  assert.equal(count.textContent, String(initialCount));
});
