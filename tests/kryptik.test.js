'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const database = JSON.parse(fs.readFileSync(path.join(root, 'kryptik', 'cards.json'), 'utf8'));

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
    vm.runInContext(fs.readFileSync(path.join(root, 'js', file), 'utf8'), context, { filename: file });
  }
  return context;
}

test('every Kryptik database entry has its own image and a unique collector number', () => {
  assert.equal(new Set(database.map(card => card.id)).size, database.length);
  assert.equal(new Set(database.map(card => card.image)).size, database.length);
  for (const card of database) {
    assert.ok(fs.existsSync(path.join(root, card.image)), `${card.id} image is missing`);
    assert.ok(card.name && card.typeLine, `${card.id} is missing its name or type`);
    for (const symbol of card.cost) assert.match(symbol, /^(\d+|X|[WKUGOC](\/[WKUGOC])?)$/, card.id);
  }
});

test('Kryptik pool loads in set order with encoded image paths', async () => {
  const app = loadApp();
  app.testCards = [
    { set: 'A', number: 1, name: 'Later', typeLine: 'Spell', cost: ['X', 'W'], pill: ['W'], rarity: 'C', image: 'kryptik/cards/a b.png' },
    { set: 'G', number: 2, name: 'Earlier', typeLine: 'Human Citizen', cost: ['3', 'W/K'], pill: ['W', 'K'], attack: 4, defense: 5, rarity: 'NR', image: 'kryptik/cards/g.png' }
  ];
  vm.runInContext('fetch = async () => ({ ok: true, json: async () => testCards });', app);
  const [first, second] = await app.getCompleteKryptikPool();
  assert.equal(first.name, 'Earlier');
  assert.equal(first.numericCost, 4);
  assert.equal(first.category, 'Creature / Entity');
  assert.equal(first.colorText, 'White / Black');
  assert.equal(first.rarity, 'Noble Rare');
  assert.equal(second.numericCost, 1);
  assert.equal(second.versions[0].imageUrl, 'kryptik/cards/a%20b.png');
});

test('Kryptik Constructed enforces deck, copy, sideboard, and game limits', () => {
  const app = loadApp();
  const format = app.withBuiltInFormats([]).find(entry => entry.id === 'kryptik-constructed');
  const card = (name, quantity, extra = {}) => ({
    id: name, name, quantity, sourceGame: 'KRY', originalYear: 2022, versions: [{ year: 2022 }], ...extra
  });
  const deck = {
    cards: [
      card('Plain', 4),
      card('Doubloon', 12, { copyLimit: 11 }),
      card('Skav', 40, { copyLimit: 0 }),
      card('Side', 16, { copyLimit: 0, deckZone: 'sideboard' }),
      card('Outsider', 1, { sourceGame: 'MTG' })
    ]
  };
  const violations = Array.from(app.evaluateDeckAgainstFormat(deck, format).violations).join('\n');
  assert.match(violations, /below minimum \(60\)/);
  assert.match(violations, /"Plain" has 4 copies \(max 3\)/);
  assert.match(violations, /"Doubloon" has 12 copies \(max 11\)/);
  assert.doesNotMatch(violations, /"Skav"/);
  assert.match(violations, /Sideboard size \(16\) exceeds maximum \(15\)/);
  assert.match(violations, /"Outsider" \[MTG\] is not allowed/);
});

test('only administrators can assign card values outside user-created formats', () => {
  const app = loadApp();
  const state = vm.runInContext('state', app);
  const builtIns = app.withBuiltInFormats([]);
  const [ouroboros, kryptik] = builtIns;
  const own = { ...kryptik, id: 'fmt_1', isCoreProtected: false };
  const forged = { ...kryptik, isCoreProtected: false, cardPointOverrides: { x: 9 }, customBannedCards: ['x'], minDeckSize: 70 };

  assert.equal(app.canAssignCardValues(ouroboros), false);
  assert.equal(app.canAssignCardValues(kryptik), false);
  assert.equal(app.canAssignCardValues(forged), false);
  assert.equal(app.canAssignCardValues(own), true);

  const merged = app.mergeImportedFormats(builtIns, [forged, own]);
  const restored = merged.find(format => format.id === 'kryptik-constructed');
  assert.equal(Object.keys(restored.cardPointOverrides).length, 0);
  assert.equal(restored.customBannedCards.length, 0);
  assert.equal(restored.minDeckSize, 70);
  assert.ok(merged.some(format => format.id === 'fmt_1'));

  state.currentUser = { email: 'envjacobs@gmail.com' };
  assert.equal(app.canAssignCardValues(kryptik), true);
});

test('signature-less soul colours are only compatible with themselves', () => {
  const app = loadApp();
  assert.equal(app.compareOrientationSets(['KRY::White'], 'KRY::White'), 'selfsameset');
  assert.equal(app.compareOrientationSets(['KRY::White'], 'KRY::Black'), 'incomparable');
  const spec = vm.runInContext('SUPPORTED_GAME_ORIENTATION_SPECS', app);
  const otherGame = Object.keys(spec).find(game => game !== 'KRY' && spec[game].orientations.some(o => o.sig));
  const other = `${otherGame}::${spec[otherGame].orientations.find(o => o.sig).name}`;
  assert.equal(app.compareOrientationSets([other], 'KRY::White'), 'incomparable');
});
