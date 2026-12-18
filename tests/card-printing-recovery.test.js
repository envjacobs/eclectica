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
    GoogleAuthProvider: function () {},
    doc: () => ({}),
    getDoc: async () => ({ exists: () => false }),
    setDoc: async () => {},
    deleteField: () => null,
    serverTimestamp: () => null
  };
  const context = { console, __ecgFirebaseImports: firebase };
  context.window = context;
  vm.createContext(context);
  for (const file of ['app-01-core-and-data.js', 'app-02-card-rendering.js']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', file), 'utf8'), context, { filename: file });
  }
  return context;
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

test('failed Hearthstone renders try labeled alternative printings before a placeholder', async () => {
  const app = loadApp();
  const url = id => `https://art.hearthstonejson.com/v1/render/latest/enUS/512x/${id}.png`;
  const card = {
    name: 'Test', sourceGame: 'HS',
    versions: [{ label: 'Original', imageUrl: url('EX1_001') }, { label: 'Core', imageUrl: url('CORE_EX1_001') }]
  };
  const html = app.renderCardVisualHtml(card);
  assert.match(html, /data-alternative-images=".*CORE_EX1_001\.png/);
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
  app.document = { createElement: () => ({ dataset: {}, remove: () => { notice = null; } }) };
  app.console = { warn: () => {} };
  const img = {
    src: url('EX1_001'), parentElement: parent,
    dataset: { alternativeImages: JSON.stringify([{ url: url('CORE_EX1_001'), label: 'Core', alternate: true }]), fallbackImage: 'data:image/svg+xml,test' },
    classList: { remove: () => {} }, style: {}
  };
  await app.handleCardImageError(img);
  assert.equal(img.src, url('CORE_EX1_001'));
  assert.equal(notice.textContent, 'Alternative printing: Core');
  assert.match(img.title, /Selected image unavailable/);
  await app.handleCardImageError(img);
  assert.equal(img.src, 'data:image/svg+xml,test');
  assert.equal(notice, null);
  assert.equal(img.onerror, null);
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
