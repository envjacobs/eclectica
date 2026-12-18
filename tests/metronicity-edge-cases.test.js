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
    'app-01-core-and-data.js',
    'app-02-card-rendering.js',
    'app-03-homepage-and-pages.js'
  ]) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', file), 'utf8'), context, { filename: file });
  }
  return context;
}

test('SWU off-aspect tax is preserved without blocking inclusion', () => {
  const app = loadApp();
  const card = {
    id: 'swu-card',
    sourceGame: 'SWU',
    name: 'Off Aspect',
    numericCost: 3,
    metronicity: { ...app.getGameMetronicityDefaults('SWU'), ambimetronic: ['SWU::Cunning', 'SWU::Aggression'] }
  };
  const deck = { cards: [], primaryOrientations: ['SWU::Heroism'], secondaryOrientations: [] };
  const included = app.canIncludeInArchive(card, deck, { id: 'ouroboros' });
  const played = app.canPlayCardAtTime(card, {
    deck,
    availableMetrons: 7,
    hypermetronicPermissions: ['SWU::Heroism']
  });
  assert.equal(included.allowed, true);
  assert.equal(played.totalMetronCost, 7);
  assert.equal(played.ambimetronicTax, 4);
  assert.equal(played.ambimetronicStatus.filter(item => !item.met).length, 2);
});

test('Hearthstone off-class cards fail archive inclusion', () => {
  const app = loadApp();
  const card = {
    id: 'arcane-shot',
    sourceGame: 'HS',
    name: 'Arcane Shot',
    numericCost: 1,
    metronicity: { ...app.getGameMetronicityDefaults('HS'), hypermetronic: ['HS::Hunter'] }
  };
  const included = app.canIncludeInArchive(card, { cards: [], primaryOrientations: ['HS::Mage'], secondaryOrientations: [] }, { id: 'ouroboros' });
  assert.equal(included.allowed, false);
});

test('unparticularized metrons pay MtG Red only with encapsulating permission', () => {
  const app = loadApp();
  const shock = {
    id: 'shock',
    sourceGame: 'MTG',
    name: 'Shock',
    numericCost: 1,
    metronicity: { ...app.getGameMetronicityDefaults('MTG'), isometronic: ['MTG::Red'] }
  };
  const covered = app.canPlayCardAtTime(shock, {
    hasUnparticularizedMetronSource: true,
    hypermetronicPermissions: ['MTG::Red'],
    availableMetrons: 1
  });
  const uncovered = app.canPlayCardAtTime(shock, {
    hasUnparticularizedMetronSource: true,
    hypermetronicPermissions: ['SWU::Heroism'],
    availableMetrons: 10
  });
  assert.equal(covered.playable, true);
  assert.equal(uncovered.playable, false);
});

test('Commander blocks MtG color identity while Ouroboros does not', () => {
  const app = loadApp();
  const card = {
    id: 'shock',
    sourceGame: 'MTG',
    name: 'Shock',
    numericCost: 1,
    metronicity: { ...app.getGameMetronicityDefaults('MTG'), hypermetronic: ['MTG::Red'], isometronic: ['MTG::Red'] }
  };
  const deck = { cards: [], primaryOrientations: ['MTG::Blue'], secondaryOrientations: [] };
  assert.equal(app.canIncludeInArchive(card, deck, { id: 'commander' }).allowed, false);
  assert.equal(app.canIncludeInArchive(card, deck, { id: 'ouroboros' }).allowed, true);
  const cannotPlay = app.canPlayCardAtTime(card, { deck, availableOrientations: [], availableMetrons: 0 });
  assert.equal(cannotPlay.playable, false);
});

test('Yu-Gi-Oh! cards have no metron or hypermetronic gates', () => {
  const app = loadApp();
  const card = { id: 'ygo-card', sourceGame: 'YGO', name: 'Test', numericCost: 0, metronicity: app.getGameMetronicityDefaults('YGO') };
  const deck = { cards: [], primaryOrientations: [], secondaryOrientations: [] };
  assert.equal(app.canIncludeInArchive(card, deck, { id: 'ouroboros' }).allowed, true);
  assert.equal(app.canPlayCardAtTime(card, { deck, availableMetrons: 0 }).playable, true);
});
