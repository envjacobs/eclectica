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
