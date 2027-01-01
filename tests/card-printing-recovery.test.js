'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function loadApp(overrides = {}) {
  const firebase = {
    initializeApp: () => ({}),
    getAuth: () => ({}),
    getFirestore: () => ({}),
    GoogleAuthProvider: function () {},
    doc: () => ({}),
    getDoc: async () => ({ exists: () => false }),
    setDoc: async () => {},
    deleteField: () => null,
    serverTimestamp: () => null
  };
  const context = { console, __ecgFirebaseImports: firebase, ...overrides };
  context.window = context;
  vm.createContext(context);
  for (const file of ['app-01-core-and-data.js', 'app-02-card-rendering.js']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', file), 'utf8'), context, { filename: file });
  }
  return context;
}

function loadSearch(app) {
  for (const file of ['app-03-homepage-and-pages.js', 'app-04-search-and-datasets.js']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', file), 'utf8'), app, { filename: file });
  }
}

const versions = [
  { label: 'Original', imageUrl: 'https://example.test/original.png' },
  { label: 'Second', imageUrl: 'https://example.test/second.png' },
  { label: 'Third', imageUrl: 'https://example.test/third.png' },
  { label: 'Fourth', imageUrl: 'https://example.test/fourth.png' }
];

test('repairs nested saved versions and preserves the selected printing', () => {
  const app = loadApp();
  for (const selectedIndex of [0, 1]) {
    const saved = { cards: [{ id: 'card', versions: [versions, versions[2]], selectedVersionIdx: selectedIndex }] };
    const card = app.normalizeDeck(saved).cards[0];
    assert.equal(card.versions.length, 4);
    assert.equal(card.versions[card.selectedVersionIdx].imageUrl, versions[selectedIndex === 0 ? 0 : 2].imageUrl);
    assert.ok(Array.isArray(saved.cards[0].versions[0]));
  }
});

test('adding a missing preferred printing keeps versions as card objects', () => {
  const app = loadApp();
  const target = { versions: [versions[0]] };
  const source = { versions };
  app.ensurePreferredVersionAvailable(target, source, app.getVersionPreferenceKey(versions[1]));
  assert.equal(target.versions.length, 2);
  assert.equal(app.getActiveVersion(target, 0).imageUrl, versions[0].imageUrl);
  assert.equal(app.getActiveVersion(target, 1).imageUrl, versions[1].imageUrl);
});

test('failed Hearthstone renders do not substitute a different printing', async () => {
  const app = loadApp();
  const url = id => `https://art.hearthstonejson.com/v1/render/latest/enUS/512x/${id}.png`;
  const card = {
    name: 'Test', sourceGame: 'HS',
    versions: [{ label: 'Original', imageUrl: url('EX1_001') }, { label: 'Core', imageUrl: url('CORE_EX1_001') }]
  };
  const html = app.renderCardVisualHtml(card);
  assert.match(html, /data-alternative-images="\[\]"/);
  assert.doesNotMatch(html, /CORE_EX1_001/);
  assert.match(html, /onerror="window\.handleCardImageError\(this\);"/);
  const customHtml = app.renderCardVisualHtml({ ...card, versions: [{ label: 'Custom', imageUrl: 'https://example.test/custom.png' }, ...card.versions] });
  assert.match(customHtml, /data-alternative-images="\[\]"/);
  const malformedHtml = app.renderCardVisualHtml({ ...card, versions: [{ label: 'Invalid', imageUrl: url('%bad') }] });
  assert.doesNotMatch(malformedHtml, /data-hearthstone-printings=/);

  let notice;
  const parent = {
    querySelector: () => notice || null,
    appendChild: element => { notice = element; }
  };
  app.document = { createElement: () => ({ dataset: {}, setAttribute: () => {} }) };
  app.console = { warn: () => {} };
  const img = {
    src: url('EX1_001'), parentElement: parent,
    dataset: { imageGame: 'HS', alternativeImages: '[]', fallbackImage: 'data:image/svg+xml,test' },
    classList: { remove: () => {} }, style: {}
  };
  await app.handleCardImageError(img);
  assert.equal(img.src, 'data:image/svg+xml,test');
  assert.equal(notice.textContent, 'Image unavailable');
  assert.equal(img.onerror, null);
});

test('preferred printing is available on newly loaded cards without leaking archive overrides', () => {
  const app = loadApp();
  vm.runInContext('saveAllStateToStorage = () => {};', app);
  const card = { name: 'Test', sourceGame: 'HS', versions: [...versions] };
  const key = app.getCardPreferenceKey(card);
  app.state.decks = [{ cards: [{ ...card, versions: [...versions] }], deckPreferredVersions: { [key]: app.getVersionPreferenceKey(versions[0]) } }];
  app.setPreferredVersionForCard(card, 2);
  const freshlyLoaded = { name: 'Test', sourceGame: 'HS', versions: [versions[0]] };
  assert.equal(app.getActiveVersion(freshlyLoaded).imageUrl, versions[2].imageUrl);
  assert.equal(app.getActiveVersion(freshlyLoaded, app.getPreferredVersionIdx(freshlyLoaded, app.state.decks[0])).imageUrl, versions[0].imageUrl);
  assert.equal(app.state.decks[0].cards[0].selectedVersionIdx, undefined);
  assert.equal(app.state.preferredVersions[key].imageUrl, versions[2].imageUrl);
});

test('legacy printing keys recover a saved printing from an archive', () => {
  const app = loadApp();
  const card = { name: 'Test', sourceGame: 'HS', versions: [versions[0]] };
  const key = app.getCardPreferenceKey(card);
  app.state.preferredVersions[key] = app.getVersionPreferenceKey(versions[2]);
  app.state.decks = [{ cards: [{ ...card, versions: [versions[0], versions[2]] }] }];
  assert.equal(app.getActiveVersion(card).imageUrl, versions[2].imageUrl);
});

test('archive-specific printing survives when the loaded card lacks that version', () => {
  const app = loadApp();
  vm.runInContext('saveAllStateToStorage = () => {}; getActiveDeck = () => state.decks[0];', app);
  const card = { name: 'Test', sourceGame: 'HS', versions: [...versions] };
  app.state.decks = [{ cards: [] }];
  app.setDeckSpecificPreferredVersion(card, 2);
  const fresh = { name: 'Test', sourceGame: 'HS', versions: [versions[0]] };
  assert.equal(app.getActiveVersion(fresh, app.getPreferredVersionIdx(fresh, app.state.decks[0])).imageUrl, versions[2].imageUrl);
  assert.equal(app.getActiveVersion({ ...card, versions: [...versions] }).imageUrl, versions[0].imageUrl);
});

test('ordinary searches use the global printing while set searches show the requested printing', async () => {
  const app = loadApp();
  loadSearch(app);
  const card = {
    id: 'hs_test', name: 'Test', sourceGame: 'HS',
    versions: [
      { label: 'Original', setInfo: 'Legacy', imageUrl: 'https://example.test/legacy.png' },
      { label: 'Core', setInfo: 'Core', imageUrl: 'https://example.test/core.png' }
    ]
  };
  app.testPool = [card];
  vm.runInContext('getCleanHearthstonePool = async () => testPool;', app);
  app.state.preferredVersions[app.getCardPreferenceKey(card)] = card.versions[1];
  const [normal] = await app.querySingleGameSource('HS', app.parseUnifiedSearchQuery('Test'), 'Test');
  assert.equal(app.getActiveVersion(normal).imageUrl, card.versions[1].imageUrl);
  assert.equal(normal.searchVersionIdx, undefined);
  const [specific] = await app.querySingleGameSource('HS', app.parseUnifiedSearchQuery('Test set:legacy'), 'Test set:legacy');
  assert.equal(specific.versions[specific.searchVersionIdx].imageUrl, card.versions[0].imageUrl);
});

test('MTG original lookup retains a saved printing instead of resetting search results', async () => {
  const app = loadApp();
  loadSearch(app);
  const card = { name: 'Test', sourceGame: 'MTG', oracleId: 'oracle', versions: [versions[0]] };
  app.state.preferredVersions[app.getCardPreferenceKey(card)] = versions[2];
  app.testScryfallResponse = { data: [{
    id: 'original', name: 'Test', set: 'aaa', set_name: 'Original', collector_number: '1',
    released_at: '1993-01-01', image_uris: { normal: versions[0].imageUrl }
  }] };
  vm.runInContext('fetchScryfallJson = async () => testScryfallResponse;', app);
  await app.ensureOriginalSearchPrinting(card);
  assert.equal(app.getActiveVersion(card).imageUrl, versions[2].imageUrl);
  assert.equal(card.searchVersionIdx, undefined);
});

test('Hearthstone rendered images fill more of the card tile', () => {
  const app = loadApp();
  app.URL = URL;
  app.location = { href: 'https://example.test/' };
  const img = {
    src: 'https://art.hearthstonejson.com/v1/render/latest/enUS/512x/CS2_029.png',
    naturalWidth: 512, naturalHeight: 776, dataset: {}, style: {},
    parentElement: { clientWidth: 300, clientHeight: 420 },
    classList: { contains: () => false, remove: () => {} }
  };
  app.fitCardImageToAlpha(img);
  assert.ok(parseFloat(img.style.height) > 500);
  assert.ok(parseFloat(img.style.top) < -30);
  assert.equal(img.dataset.alphaFit, 'true');
  img.dataset.hearthstoneCrop = 'spell';
  app.fitCardImageToAlpha(img);
  const spellHeight = parseFloat(img.style.height);
  assert.ok(spellHeight > 525);
  img.parentElement.clientWidth = 150;
  img.parentElement.clientHeight = 210;
  app.applyAlphaFitBounds(img);
  assert.equal(parseFloat(img.style.height), spellHeight / 2);
  const html = app.renderCardVisualHtml({
    name: 'Fireball', sourceGame: 'HS', typeLine: 'Mage Spell', rarity: 'legendary',
    versions: [{ imageUrl: img.src }]
  });
  assert.match(html, /data-hearthstone-crop="spell-legendary"/);
  // The Blizzard fallback image must be cropped too, without a CORS probe.
  img.src = `https://d15f34w2p8l1cc.cloudfront.net/hearthstone/${'a'.repeat(64)}.png`;
  for (const [width, height] of [[404, 558], [375, 518]]) {
    img.naturalWidth = width;
    img.naturalHeight = height;
    img.style = {};
    app.fitCardImageToAlpha(img);
    assert.ok(parseFloat(img.style.height) > 228);
    assert.ok(parseFloat(img.style.top) < -10);
  }
});

test('cached image bounds continue fitting after each new tile is resized', () => {
  const observed = [];
  let resize;
  const app = loadApp({ ResizeObserver: class {
    constructor(callback) { resize = callback; }
    observe(host) { observed.push(host); }
  } });
  app.URL = URL;
  app.location = { href: 'https://example.test/' };
  const src = 'https://example.test/image.png';
  app.alphaFitBoundsCache.set(src, { x: 10, y: 10, width: 80, height: 100 });
  const makeImage = () => {
    const img = {
      src, naturalWidth: 100, naturalHeight: 120, dataset: {}, style: {},
      classList: { contains: () => false, remove: () => {} }
    };
    img.parentElement = { clientWidth: 80, clientHeight: 100, querySelector: () => img };
    return img;
  };
  const first = makeImage();
  const second = makeImage();
  app.fitCardImageToAlpha(first);
  app.fitCardImageToAlpha(second);
  assert.equal(observed.length, 2);
  second.parentElement.clientWidth = 160;
  second.parentElement.clientHeight = 200;
  resize([{ target: second.parentElement }]);
  assert.equal(second.style.height, '240px');
});

test('Warpforge artwork is not hidden by a cross-origin mask or oversized text', () => {
  const app = loadApp();
  const card = {
    name: 'Test troop', sourceGame: 'WARPFORGE', faction: 'Space Marines',
    typeCode: 'Troop', numericCost: 2, rulesText: 'A rule',
    artImageUrl: 'https://example.test/full.png',
    officialCardFrameUrl: 'https://example.test/frame.png',
    officialCardMaskUrl: 'https://example.test/mask.png'
  };
  const html = app.renderCardVisualHtml(card);
  assert.match(html, /src="https:\/\/example\.test\/full\.png"/);
  assert.match(html, /container-type:inline-size/);
  assert.match(html, /font-size:6cqw/);
  assert.doesNotMatch(html, /mask-image|font-size:clamp\([^)]*vw/);
});

test('failed saved Hearthstone images use the matching official printing first', async () => {
  const app = loadApp();
  const oldUrl = 'https://art.hearthstonejson.com/v1/render/latest/enUS/512x/CS2_029.png';
  const officialUrl = `https://d15f34w2p8l1cc.cloudfront.net/hearthstone/${'a'.repeat(64)}.png`;
  const parent = { querySelector: () => null, appendChild: () => assert.fail('Exact printing must not be labeled as an alternative') };
  app.console = { warn: () => {} };
  app.getHearthstoneOfficialImageCandidates = async printings => {
    assert.equal(printings[0].id, 'CS2_029');
    return [{ url: officialUrl, label: 'Original', alternate: false }];
  };
  const img = {
    src: oldUrl, parentElement: parent,
    dataset: {
      hearthstonePrintings: JSON.stringify([{ id: 'CS2_029', label: 'Original', alternate: false }]),
      alternativeImages: '[]', fallbackImage: 'data:image/svg+xml,test'
    },
    classList: { remove: () => {} }, style: {}
  };
  await app.handleCardImageError(img);
  assert.equal(img.src, officialUrl);
  assert.equal(img.title, undefined);
  await app.handleCardImageError(img);
  assert.equal(img.src, 'data:image/svg+xml,test');
});

test('an unavailable game image is visibly identified as a placeholder', async () => {
  const app = loadApp();
  let notice;
  app.console = { warn: () => {} };
  app.document = { createElement: () => ({ setAttribute: () => {} }) };
  const img = {
    src: 'https://example.test/missing.png',
    parentElement: { querySelector: () => null, appendChild: element => { notice = element; } },
    dataset: { imageGame: 'CONQUEST', fallbackImage: 'data:image/svg+xml,test' },
    classList: { remove: () => {} }, style: {}
  };
  await app.handleCardImageError(img);
  assert.equal(img.src, 'data:image/svg+xml,test');
  assert.equal(notice.textContent, 'Image unavailable');
  assert.match(img.title, /generated placeholder/);
});

test('cloud compaction stores the original and selected printing without nesting', async () => {
  const app = loadApp();
  let cloudState;
  app.captureCloudState = value => { cloudState = value; return 'encoded'; };
  vm.runInContext('encodeCloudState = async data => captureCloudState(data); setCloudSyncIndicator = () => {};', app);
  app.state.currentUser = { uid: 'test-user' };
  app.state.cloudUserStateReady = true;
  app.state.decks = [{ id: 'deck', cards: [{ id: 'card', sourceGame: 'HS', name: 'Test', versions, selectedVersionIdx: 2 }] }];
  assert.equal(await app.pushCurrentStateToFirestore(), true);
  const saved = cloudState.decks[0].cards[0];
  assert.equal(saved.versions.length, 2);
  assert.equal(saved.versions[0].imageUrl, versions[0].imageUrl);
  assert.equal(saved.versions[1].imageUrl, versions[2].imageUrl);
  assert.equal(saved.selectedVersionIdx, 1);
  app.state.decks[0].cards[0].selectedVersionIdx = 0;
  assert.equal(await app.pushCurrentStateToFirestore(), true);
  assert.equal(cloudState.decks[0].cards[0].versions.length, 1);
  assert.equal(cloudState.decks[0].cards[0].versions[0].imageUrl, versions[0].imageUrl);
});
