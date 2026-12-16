'use strict';
const {
  initializeApp,
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  sendPasswordResetEmail,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  getFirestore,
  doc,
  getDoc,
  setDoc,
  deleteDoc,
  deleteField,
  serverTimestamp
} = window.__ecgFirebaseImports;

/**
 * =========================================================================
 * 0. FIREBASE INITIALIZATION
 * =========================================================================
 */
const firebaseConfig = {
  apiKey: "AIzaSyCrSdi3JRIgLc_JBmgFPdkQlIKHEAXgt78",
  authDomain: "eclectica-676ae.firebaseapp.com",
  projectId: "eclectica-676ae",
  storageBucket: "eclectica-676ae.firebasestorage.app",
  messagingSenderId: "801771551924",
  appId: "1:801771551924:web:17fa28cf0a060263816be1"
};

const firebaseApp = initializeApp(firebaseConfig);
const auth = getAuth(firebaseApp);
const db = getFirestore(firebaseApp);
const googleProvider = new GoogleAuthProvider();

const STORAGE_DECKS_KEY = 'ecg_multiverse_decks_v5';
const CLOUD_STATE_ENCODING = 'gzip-base64-v1';
const OUROBOROS_MANUAL_POINT_SCALE_VERSION = 2;
const STORAGE_FORMATS_KEY = 'ecg_multiverse_formats_v5';
const STORAGE_ORIENTATION_METRON_KEY = 'ecg_orientation_metron_settings_v1';
const STORAGE_RECORD_POINT_CONFIG_KEY = 'ecg_record_point_config_v1';
const STORAGE_THEME_KEY = 'ecg_theme_preference_v1';
const STORAGE_CUSTOM_CARDS_KEY = 'ecg_custom_cards_v5';
const STORAGE_CUSTOM_CARD_VERSIONS_KEY = 'ecg_custom_card_versions_v1';
const STORAGE_PREFERRED_VERSIONS_KEY = 'eclectica_preferred_versions_v5';
const STORAGE_BOOKMARKS_KEY = 'eclectica_bookmarked_cards_v1';
const IDB_NAME = 'eclectica_card_db_cache_v3';
const IDB_STORE = 'datasets';
const IDB_DATASET_ENCODING_VERSION = 'utf8_v1:';
const ADMIN_EMAILS = new Set(['envjacobs@gmail.com']);
const DECK_ZONES = [
  { id: 'main', label: 'Mainboard' },
  { id: 'sideboard', label: 'Sideboard' },
  { id: 'extraDeck', label: 'Extraboard' },
  { id: 'commandZone', label: 'Cornerboard' },
  { id: 'maybeboard', label: 'Maybeboard (outside Archive)' }
];
const ARCHIVE_ZONE_IDS = new Set(['main', 'sideboard', 'extraDeck', 'commandZone']);
const DEFAULT_GAME_RECORD_VALUES = {
  MTG: 420, YGO: 630, PKM: 420, HS: 840, SWU: 504, CHAOTIC: null,
  GWENT: 1008, LOR: 420, ANR: 630, FAB: 630, AHC: 840, LOTR: 504, MC: 630, CONQUEST: 504, WARPFORGE: 840
};

function createDefaultRecordPointConfig() {
  return {
    gameRecordValues: {},
    cardRecordValues: {},
    gamePointValues: {},
    cardPointValues: {}
  };
}

function normalizeRecordPointConfig(config) {
  const source = config && typeof config === 'object' && !Array.isArray(config) ? config : {};
  const normalized = createDefaultRecordPointConfig();
  ['gameRecordValues', 'cardRecordValues', 'gamePointValues', 'cardPointValues'].forEach(key => {
    const values = source[key];
    if (values && typeof values === 'object' && !Array.isArray(values)) {
      normalized[key] = Object.fromEntries(Object.entries(values).filter(([, value]) => {
        const number = Number(value);
        return Number.isFinite(number) && number >= 0;
      }).map(([id, value]) => [id, Math.ceil(Number(value))]));
    }
  });
  return normalized;
}

function migrateOuroborosManualPointValues(format) {
  if (Number(format.manualPointScaleVersion) >= OUROBOROS_MANUAL_POINT_SCALE_VERSION) return format;
  const cardPointOverrides = Object.fromEntries(
    Object.entries(format.cardPointOverrides || {}).map(([cardId, value]) => {
      const points = Number(value);
      const scaledPoints = points * 10;
      return [cardId, Number.isFinite(scaledPoints) ? scaledPoints : value];
    })
  );
  return {
    ...format,
    cardPointOverrides,
    manualPointScaleVersion: OUROBOROS_MANUAL_POINT_SCALE_VERSION
  };
}

function readThemePreference() {
  try {
    return localStorage.getItem(STORAGE_THEME_KEY) === 'light' ? 'light' : 'dark';
  } catch (error) {
    return 'dark';
  }
}

function resolveCardRecordValue(card) {
  if (!card) return null;
  const config = state.recordPointConfig || createDefaultRecordPointConfig();
  if (Object.prototype.hasOwnProperty.call(config.cardRecordValues || {}, card.id)) {
    const value = Number(config.cardRecordValues[card.id]);
    return Number.isFinite(value) && value > 0 ? Math.ceil(value) : null;
  }
  const game = String(card.sourceGame || 'CUSTOM').toUpperCase();
  const value = Object.prototype.hasOwnProperty.call(config.gameRecordValues || {}, game)
    ? config.gameRecordValues[game]
    : DEFAULT_GAME_RECORD_VALUES[game];
  const numericValue = Number(value);
  return Number.isFinite(numericValue) && numericValue > 0 ? Math.ceil(numericValue) : null;
}

function resolveCardPointsValue(card, format = getActiveFormat()) {
  if (!card) return 0;
  const config = state.recordPointConfig || createDefaultRecordPointConfig();
  if (Object.prototype.hasOwnProperty.call(config.cardPointValues || {}, card.id)) {
    const value = Number(config.cardPointValues[card.id]);
    return Number.isFinite(value) && value >= 0 ? Math.ceil(value) : 0;
  }
  if (format?.id === 'ouroboros' && Object.prototype.hasOwnProperty.call(format.cardPointOverrides || {}, card.id)) {
    const value = Number(format.cardPointOverrides[card.id]);
    return Number.isFinite(value) && value >= 0 ? Math.ceil(value) : 0;
  }
  const game = String(card.sourceGame || 'CUSTOM').toUpperCase();
  if (Object.prototype.hasOwnProperty.call(config.gamePointValues || {}, game)) {
    const value = Number(config.gamePointValues[game]);
    return Number.isFinite(value) && value >= 0 ? Math.ceil(value) : 0;
  }
  return 0;
}

function isAdministrator() {
  return Boolean(state.currentUser?.email && ADMIN_EMAILS.has(state.currentUser.email.toLowerCase()));
}

async function publishSharedFormat(format) {
  if (format.id !== 'ouroboros') return;
  if (!isAdministrator() || !state.currentUser) {
    throw new Error('Sign in as an administrator to publish Ouroboros rules.');
  }
  await setDoc(doc(db, 'sharedFormats', 'ouroboros'), {
    format: JSON.parse(JSON.stringify(format)),
    updatedBy: state.currentUser.uid,
    updatedAt: serverTimestamp()
  }, { merge: true });
}

async function publishOrientationMetronSettings(settings) {
  if (!isAdministrator() || !state.currentUser) {
    throw new Error('Sign in as an administrator to publish this configuration.');
  }
  await setDoc(doc(db, 'sharedFormats', 'ouroboros'), {
    orientationMetronSettings: JSON.parse(JSON.stringify(settings)),
    updatedBy: state.currentUser.uid,
    updatedAt: serverTimestamp()
  }, { merge: true });
}

async function publishRecordPointConfig(config) {
  if (!isAdministrator() || !state.currentUser) {
    throw new Error('Sign in as an administrator to publish Record and Points defaults.');
  }
  await setDoc(doc(db, 'sharedFormats', 'ouroboros'), {
    recordPointConfig: JSON.parse(JSON.stringify(config)),
    updatedBy: state.currentUser.uid,
    updatedAt: serverTimestamp()
  }, { merge: true });
}

function getCardZone(card) {
  return DECK_ZONES.some(zone => zone.id === card.deckZone) ? card.deckZone : 'main';
}

function getDeckZoneCards(deck, zone = state.activeDeckZone) {
  return (deck?.cards || []).filter(card => getCardZone(card) === zone);
}

function normalizeOrientationTokenList(list) {
  if (!Array.isArray(list)) return [];
  return Array.from(new Set(list.map(item => String(item || '').trim()).filter(Boolean)));
}

function normalizeDeck(deck) {
  const { folderId: legacyFolderId, ...deckData } = deck;
  const cards = (Array.isArray(deck.cards) ? deck.cards : []).map(card => ({
    ...card,
    quantity: Math.max(1, Math.ceil(Number(card.quantity) || 1)),
    deckZone: getCardZone(card)
  }));
  const validFeatureKeys = new Set(cards.map(getFeaturedCardKey));
  const exemplarFeatureId = validFeatureKeys.has(deck.exemplarFeatureId) ? deck.exemplarFeatureId : null;
  const savedSampleFeatureIds = Array.isArray(deck.sampleFeatureCardIds)
    ? deck.sampleFeatureCardIds
    : (Array.isArray(deck.featuredCardIds) ? deck.featuredCardIds : []);
  const primaryOrientations = normalizeOrientationTokenList(deck.primaryOrientations);
  const primarySet = new Set(primaryOrientations);
  const secondaryOrientations = normalizeOrientationTokenList(deck.secondaryOrientations)
    .filter(token => !primarySet.has(token));
  return {
    ...deckData,
    cards,
    folderIds: Array.from(new Set(
      Array.isArray(deck.folderIds)
        ? deck.folderIds.filter(id => typeof id === 'string')
        : (typeof legacyFolderId === 'string' && legacyFolderId ? [legacyFolderId] : [])
    )),
    primaryOrientations,
    secondaryOrientations,
    exemplarFeatureId,
    sampleFeatureCardIds: savedSampleFeatureIds
      .filter(key => key !== exemplarFeatureId && validFeatureKeys.has(key))
      .slice(0, 16),
    featuredCardIds: undefined
  };
}

function normalizeDeckFolder(folder) {
  if (!folder || typeof folder.id !== 'string' || typeof folder.name !== 'string') return null;
  const id = folder.id.trim();
  const name = folder.name.trim();
  return id && name ? { id, name } : null;
}

function normalizeDeckFolders(folders) {
  if (!Array.isArray(folders)) return [];
  const foldersById = new Map();
  folders.forEach(folder => {
    const normalized = normalizeDeckFolder(folder);
    if (normalized) foldersById.set(normalized.id, normalized);
  });
  return Array.from(foldersById.values());
}

function normalizeDeckFolderMemberships(deck, folders) {
  const validFolderIds = new Set(folders.map(folder => folder.id));
  deck.folderIds = deck.folderIds.filter(id => validFolderIds.has(id));
  return deck;
}

function getFeaturedCardKey(card) {
  return `${getCardZone(card)}::${card.id}`;
}

function getDeckFeatureCard(deck, key) {
  return deck.cards.find(card => getFeaturedCardKey(card) === key);
}

function getDeckSampleFeatureCards(deck) {
  return (deck.sampleFeatureCardIds || []).map(key => getDeckFeatureCard(deck, key)).filter(Boolean);
}

function removeDeckFeatureCard(deck, key) {
  if (deck.exemplarFeatureId === key) deck.exemplarFeatureId = null;
  deck.sampleFeatureCardIds = (deck.sampleFeatureCardIds || []).filter(featureKey => featureKey !== key);
}

function toggleDeckExemplarFeature(deck, card) {
  const key = getFeaturedCardKey(card);
  deck.exemplarFeatureId = deck.exemplarFeatureId === key ? null : key;
  deck.sampleFeatureCardIds = (deck.sampleFeatureCardIds || []).filter(featureKey => featureKey !== key);
}

function toggleDeckSampleFeature(deck, card) {
  const key = getFeaturedCardKey(card);
  const sampleFeatureCardIds = deck.sampleFeatureCardIds || [];
  if (sampleFeatureCardIds.includes(key)) {
    deck.sampleFeatureCardIds = sampleFeatureCardIds.filter(featureKey => featureKey !== key);
    return true;
  }
  if (sampleFeatureCardIds.length >= 16) {
    showToast('A deck can have up to 16 sample-feature cards.', 'error');
    return false;
  }
  deck.exemplarFeatureId = deck.exemplarFeatureId === key ? null : deck.exemplarFeatureId;
  deck.sampleFeatureCardIds = [...sampleFeatureCardIds, key];
  return true;
}

function openCardCacheDb() {
  return new Promise((resolve) => {
    if (!window.indexedDB) return resolve(null);
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(IDB_STORE)) {
          req.result.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch (e) {
      resolve(null);
    }
  });
}

async function readUtf8ResponseText(response) {
  return new TextDecoder('utf-8', { fatal: true }).decode(await response.arrayBuffer());
}

async function readUtf8ResponseJson(response) {
  return JSON.parse(await readUtf8ResponseText(response));
}

async function idbGetDataset(key) {
  const idb = await openCardCacheDb();
  if (!idb) return null;
  return new Promise((resolve) => {
    try {
      const tx = idb.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(`${IDB_DATASET_ENCODING_VERSION}${key}`);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    } catch (e) {
      resolve(null);
    }
  });
}

async function idbSetDataset(key, value) {
  const idb = await openCardCacheDb();
  if (!idb) return;
  try {
    const tx = idb.transaction(IDB_STORE, 'readwrite');
    tx.objectStore(IDB_STORE).put(value, `${IDB_DATASET_ENCODING_VERSION}${key}`);
  } catch (e) {
    console.warn('IndexedDB cache write skipped:', e);
  }
}

async function copyTextSafely(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch (e) { /* fallback below */ }
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  try { document.execCommand('copy'); } catch (e) {}
  document.body.removeChild(ta);
  return true;
}

// =========================================================================
// 1. ALL 15 COMPLETE-DATABASE SUPPORTED GAMES + CUSTOM POOL
// =========================================================================
const getGameLogoUrl = domain => `https://www.google.com/s2/favicons?domain_url=https://${domain}&sz=64`;
const ALL_SUPPORTED_GAMES = [
  { id: 'MTG', label: 'MTG', fullName: 'Magic: the Gathering', badgeStyle: 'background:#4f46e5;color:#ffffff;border-color:#a5b4fc;', pillStyle: 'background:rgba(79,70,229,0.22);color:#c7d2fe;border-color:rgba(129,140,248,0.45);', accentHex: '#6366f1', isDigitalOnly: false, logoUrl: getGameLogoUrl('magic.wizards.com') },
  { id: 'YGO', label: 'YGO', fullName: 'Yu-Gi-Oh!', badgeStyle: 'background:#d97706;color:#ffffff;border-color:#fcd34d;', pillStyle: 'background:rgba(217,119,6,0.22);color:#fde68a;border-color:rgba(251,191,36,0.45);', accentHex: '#d97706', isDigitalOnly: false, logoUrl: getGameLogoUrl('yugioh.com') },
  { id: 'PKM', label: 'PKM', fullName: 'Pokémon TCG', badgeStyle: 'background:#e11d48;color:#ffffff;border-color:#fda4af;', pillStyle: 'background:rgba(225,29,72,0.22);color:#fecdd3;border-color:rgba(251,113,133,0.45);', accentHex: '#e11d48', isDigitalOnly: false, logoUrl: getGameLogoUrl('pokemon.com') },
  { id: 'HS', label: 'HS', fullName: 'Hearthstone', badgeStyle: 'background:#0284c7;color:#ffffff;border-color:#7dd3fc;', pillStyle: 'background:rgba(2,132,199,0.22);color:#bae6fd;border-color:rgba(56,189,248,0.45);', accentHex: '#0284c7', isDigitalOnly: true, logoUrl: getGameLogoUrl('hearthstone.blizzard.com') },
  { id: 'SWU', label: 'SWU', fullName: 'Star Wars: Unlimited', badgeStyle: 'background:#b91c1c;color:#ffffff;border-color:#fca5a5;', pillStyle: 'background:rgba(185,28,28,0.22);color:#fecaca;border-color:rgba(248,113,113,0.45);', accentHex: '#dc2626', isDigitalOnly: false, logoUrl: getGameLogoUrl('starwarsunlimited.com') },
  { id: 'CHAOTIC', label: 'Chaotic', fullName: 'Chaotic TCG', badgeStyle: 'background:#ea580c;color:#ffffff;border-color:#fdba74;', pillStyle: 'background:rgba(234,88,12,0.22);color:#fed7aa;border-color:rgba(251,146,60,0.45);', accentHex: '#ea580c', isDigitalOnly: false, logoUrl: getGameLogoUrl('chaoticgame.com') },
  { id: 'GWENT', label: 'GWENT', fullName: 'GWENT (The Witcher 3 / Tabletop)', badgeStyle: 'background:#0d9488;color:#ffffff;border-color:#5eead4;', pillStyle: 'background:rgba(13,148,136,0.22);color:#99f6e4;border-color:rgba(45,212,191,0.45);', accentHex: '#0d9488', isDigitalOnly: false, logoUrl: getGameLogoUrl('playgwent.com') },
  { id: 'LOR', label: 'Lorcana', fullName: 'Disney Lorcana', badgeStyle: 'background:#9333ea;color:#ffffff;border-color:#d8b4fe;', pillStyle: 'background:rgba(147,51,234,0.22);color:#e9d5ff;border-color:rgba(192,132,252,0.45);', accentHex: '#9333ea', isDigitalOnly: false, logoUrl: getGameLogoUrl('lorcana.com') },
  { id: 'ANR', label: 'Netrunner', fullName: 'Android: Netrunner', badgeStyle: 'background:#059669;color:#ffffff;border-color:#6ee7b7;', pillStyle: 'background:rgba(5,150,105,0.22);color:#a7f3d0;border-color:rgba(52,211,153,0.45);', accentHex: '#059669', isDigitalOnly: false, logoUrl: getGameLogoUrl('nullsignal.games') },
  { id: 'FAB', label: 'FaB', fullName: 'Flesh and Blood', badgeStyle: 'background:#b45309;color:#ffffff;border-color:#fcd34d;', pillStyle: 'background:rgba(180,83,9,0.22);color:#fde68a;border-color:rgba(245,158,11,0.45);', accentHex: '#b45309', isDigitalOnly: false, logoUrl: getGameLogoUrl('fabtcg.com') },
  { id: 'AHC', label: 'Arkham', fullName: 'Arkham Horror LCG', badgeStyle: 'background:#4d7c0f;color:#ffffff;border-color:#bef264;', pillStyle: 'background:rgba(77,124,15,0.22);color:#d9f99d;border-color:rgba(163,230,53,0.45);', accentHex: '#4d7c0f', isDigitalOnly: false, logoUrl: getGameLogoUrl('arkhamdb.com') },
  { id: 'LOTR', label: 'LOTR LCG', fullName: 'Lord of the Rings LCG', badgeStyle: 'background:#a16207;color:#ffffff;border-color:#fde047;', pillStyle: 'background:rgba(161,98,7,0.22);color:#fef08a;border-color:rgba(250,204,21,0.45);', accentHex: '#a16207', isDigitalOnly: false, logoUrl: getGameLogoUrl('ringsdb.com') },
  { id: 'MC', label: 'Marvel', fullName: 'Marvel Champions LCG', badgeStyle: 'background:#be123c;color:#ffffff;border-color:#fda4af;', pillStyle: 'background:rgba(190,18,60,0.22);color:#fecdd3;border-color:rgba(251,113,133,0.45);', accentHex: '#be123c', isDigitalOnly: false, logoUrl: getGameLogoUrl('marvel.com') },
  { id: 'CONQUEST', label: 'CONQUEST', fullName: 'Warhammer 40,000: Conquest', badgeStyle: 'background:#7f1d1d;color:#ffffff;border-color:#fca5a5;', pillStyle: 'background:rgba(127,29,29,0.24);color:#fecaca;border-color:rgba(248,113,113,0.45);', accentHex: '#991b1b', isDigitalOnly: false, logoUrl: 'https://raw.githubusercontent.com/C-C-Coalback/Conquest-LCG-Site/main/media/images/favicon.png', startingDeckSize: 50 },
  { id: 'WARPFORGE', label: 'WARPFORGE', fullName: 'Warhammer 40,000: Warpforge', badgeStyle: 'background:#7c2d12;color:#ffffff;border-color:#fdba74;', pillStyle: 'background:rgba(124,45,18,0.24);color:#fed7aa;border-color:rgba(251,146,60,0.45);', accentHex: '#c2410c', isDigitalOnly: true, logoUrl: 'https://cdn.cloudflare.steamstatic.com/steam/apps/1985170/logo.png', startingDeckSize: 30 },
  { id: 'CUSTOM', label: 'Custom', fullName: 'Custom Card Pool', badgeStyle: 'background:#fde047;color:#040812;border-color:#fef9c3;', pillStyle: 'background:rgba(253,224,71,0.22);color:#fef08a;border-color:rgba(253,224,71,0.45);', accentHex: '#fde047', isDigitalOnly: false }
];
const SUPPORTED_GAME_COUNT = ALL_SUPPORTED_GAMES.filter(game => game.id !== 'CUSTOM').length;
const HOME_FAN_CARD_COUNT = Math.max(0, SUPPORTED_GAME_COUNT - 1);

// =========================================================================
// 2. ORIENTATION PARTICULARITIES, METRONS, & ACCESSIBILITY ENGINE
// =========================================================================
const GAME_ORIENTATION_PARTICULARITIES = {
  MTG: {
    gameId: 'MTG',
    title: 'Magic: The Gathering',
    orientations: ['White', 'Blue', 'Black', 'Red', 'Green', 'Colorless'],
    particularizesMetrons: true,
    hasNonisometronicInclusion: false,
    hasIsometronicPayment: true,
    hasAmbimetronicTaxes: false,
    nonisometronicRule: 'Open deckbuilding in Ouroboros (color identity applies only if a format/effect specifies it).',
    isometronicRule: 'Particularized Mana (WUBRG + Colorless); colored pips require matching or encapsulating metrons.',
    ambimetronicRule: 'None by default.',
    notes: 'Lands are Terrain metron-producers; mana rocks/dorks are permanent non-Terrain producers; rituals/Treasures are temporary producers.'
  },
  YGO: {
    gameId: 'YGO',
    title: 'Yu-Gi-Oh!',
    orientations: ['DARK', 'LIGHT', 'EARTH', 'WATER', 'FIRE', 'WIND', 'DIVINE'],
    particularizesMetrons: false,
    hasNonisometronicInclusion: false,
    hasIsometronicPayment: false,
    hasAmbimetronicTaxes: false,
    nonisometronicRule: 'Open deckbuilding globally; archetype/summon locks exist only on specific card text.',
    isometronicRule: 'Non-metron economy; no metron-payment requirements.',
    ambimetronicRule: 'None.',
    notes: 'Orientations derive from Attributes (DARK, LIGHT, EARTH, WATER, FIRE, WIND, DIVINE) and Types.'
  },
  PKM: {
    gameId: 'PKM',
    title: 'Pokémon TCG',
    orientations: ['Grass', 'Fire', 'Water', 'Lightning', 'Psychic', 'Fighting', 'Darkness', 'Metal', 'Fairy', 'Dragon', 'Colorless'],
    particularizesMetrons: true,
    hasNonisometronicInclusion: false,
    hasIsometronicPayment: true,
    hasAmbimetronicTaxes: false,
    nonisometronicRule: 'Open deckbuilding globally.',
    isometronicRule: 'Particularized Energy metrons; attack costs require matching Energy types or Colorless.',
    ambimetronicRule: 'None.',
    notes: 'Basic/Special Energy cards function as metron-producers.'
  },
  HS: {
    gameId: 'HS',
    title: 'Hearthstone',
    orientations: ['Death Knight', 'Demon Hunter', 'Druid', 'Hunter', 'Mage', 'Paladin', 'Priest', 'Rogue', 'Shaman', 'Warlock', 'Warrior', 'Neutral'],
    particularizesMetrons: false,
    hasNonisometronicInclusion: true,
    hasIsometronicPayment: false,
    hasAmbimetronicTaxes: false,
    nonisometronicRule: 'Hard-nonisometronic Hero Class (+ Death Knight Rune axes) Archive inclusion lock.',
    isometronicRule: 'Unparticularized Mana Crystals; any valid metrons can pay costs once included.',
    ambimetronicRule: 'None.',
    notes: 'Unparticularized metron-producers from HS can pay particularized costs if Archive orientations encapsulate them.'
  },
  SWU: {
    gameId: 'SWU',
    title: 'Star Wars: Unlimited',
    orientations: ['Heroism', 'Villainy', 'Vigilance', 'Command', 'Aggression', 'Cunning', 'Neutral'],
    particularizesMetrons: false,
    hasNonisometronicInclusion: false,
    hasIsometronicPayment: false,
    hasAmbimetronicTaxes: true,
    nonisometronicRule: 'Soft/ambimetronic Leader + Base Aspect matching; cards outside selected Aspects remain includable.',
    isometronicRule: 'Unparticularized Resource metrons.',
    ambimetronicRule: 'Ambimetronic Aspect Penalty: +2 metrons per unpermitted Aspect on a card.',
    notes: 'Dualistic Aspects (Heroism, Villainy) and Non-Dualistic Aspects (Vigilance, Command, Aggression, Cunning).'
  },
  CHAOTIC: {
    gameId: 'CHAOTIC',
    title: 'Chaotic TCG',
    orientations: ['OverWorld', 'UnderWorld', 'Mipedian', 'Danian', 'Fire', 'Air', 'Earth', 'Water', 'Generic'],
    particularizesMetrons: true,
    hasNonisometronicInclusion: true,
    hasIsometronicPayment: true,
    hasAmbimetronicTaxes: false,
    nonisometronicRule: 'Tribe-loyalty rules (mixed Tribes penalize/disable Loyal abilities).',
    isometronicRule: 'Element-gated Attack checks and Tribe-matched Mugic counter costs.',
    ambimetronicRule: 'None.',
    notes: 'Record value is TBHL (To-be-handled later). Mugic counters and Elemental stats govern ability access.'
  },
  GWENT: {
    gameId: 'GWENT',
    title: 'Gwent',
    orientations: ['Northern Realms', 'Nilfgaard', 'Monsters', 'Scoia\'tael', 'Skellige', 'Syndicate', 'Neutral'],
    particularizesMetrons: false,
    hasNonisometronicInclusion: true,
    hasIsometronicPayment: false,
    hasAmbimetronicTaxes: false,
    nonisometronicRule: 'Hard-nonisometronic Faction Archive lock (1 Faction + Neutral) with Provision budget.',
    isometronicRule: 'Syndicate Coins/Profit/Hoard act as faction-specific resource economy; otherwise non-metron.',
    ambimetronicRule: 'None.',
    notes: 'Factions define strict inclusion boundaries.'
  },
  LOR: {
    gameId: 'LOR',
    title: 'Disney Lorcana',
    orientations: ['Amber', 'Amethyst', 'Emerald', 'Ruby', 'Sapphire', 'Steel'],
    particularizesMetrons: false,
    hasNonisometronicInclusion: true,
    hasIsometronicPayment: false,
    hasAmbimetronicTaxes: false,
    nonisometronicRule: 'Hard-nonisometronic 2-Ink maximum Archive inclusion restriction.',
    isometronicRule: 'Unparticularized Inkwell metrons.',
    ambimetronicRule: 'None.',
    notes: 'Inkable cards function as Inkwell Terrain/permanent metron-producers.'
  },
  ANR: {
    gameId: 'ANR',
    title: 'Android: Netrunner',
    orientations: ['Haas-Bioroid', 'Jinteki', 'NBN', 'Weyland Consortium', 'Anarch', 'Criminal', 'Shaper', 'Neutral'],
    particularizesMetrons: false,
    hasNonisometronicInclusion: true,
    hasIsometronicPayment: false,
    hasAmbimetronicTaxes: true,
    nonisometronicRule: 'Hard-nonisometronic Identity Faction lock (Corp vs. Runner) with Influence budget for cross-faction splashing.',
    isometronicRule: 'Unparticularized Credits.',
    ambimetronicRule: 'Influence pips act as Archive-level splash cost.',
    notes: 'Strict asymmetric Corp/Runner separation.'
  },
  FAB: {
    gameId: 'FAB',
    title: 'Flesh and Blood',
    orientations: ['Warrior', 'Brute', 'Guardian', 'Ninja', 'Mechanologist', 'Ranger', 'Runeblade', 'Wizard', 'Illusionist', 'Assassin', 'Merchant', 'Bard', 'Shapeshifter', 'Adjudicator', 'Light', 'Shadow', 'Earth', 'Ice', 'Lightning', 'Draconic', 'Royal', 'Mystic', 'Generic'],
    particularizesMetrons: true,
    hasNonisometronicInclusion: true,
    hasIsometronicPayment: true,
    hasAmbimetronicTaxes: false,
    nonisometronicRule: 'Hard-nonisometronic Hero Class and Talent Archive lock.',
    isometronicRule: '3-color Pitch (Red=1, Yellow=2, Blue=3) metron segmentation.',
    ambimetronicRule: 'None.',
    notes: 'Class + Talent govern inclusion; Pitch values provide temporary metrons.'
  },
  AHC: {
    gameId: 'AHC',
    title: 'Arkham Horror LCG',
    orientations: ['Guardian', 'Seeker', 'Rogue', 'Mystic', 'Survivor', 'Neutral'],
    particularizesMetrons: false,
    hasNonisometronicInclusion: true,
    hasIsometronicPayment: false,
    hasAmbimetronicTaxes: false,
    nonisometronicRule: 'Hard-nonisometronic Investigator deckbuilding rules (primary class + secondary/trait/level allowances).',
    isometronicRule: 'Unparticularized Resources.',
    ambimetronicRule: 'None.',
    notes: 'Investigator identity determines permitted Classes.'
  },
  LOTR: {
    gameId: 'LOTR',
    title: 'Lord of the Rings LCG',
    orientations: ['Leadership', 'Tactics', 'Spirit', 'Lore', 'Neutral', 'Baggins', 'Fellowship'],
    particularizesMetrons: true,
    hasNonisometronicInclusion: false,
    hasIsometronicPayment: true,
    hasAmbimetronicTaxes: false,
    nonisometronicRule: 'Open inclusion across Spheres.',
    isometronicRule: 'Isometronic Hero-Sphere gating: in-game resource payment requires a Hero matching the card\'s Sphere.',
    ambimetronicRule: 'None.',
    notes: 'Heroes act as particularized permanent non-Terrain metron-producers.'
  },
  MC: {
    gameId: 'MC',
    title: 'Marvel Champions LCG',
    orientations: ['Aggression', 'Justice', 'Leadership', 'Protection', 'Basic'],
    particularizesMetrons: false,
    hasNonisometronicInclusion: true,
    hasIsometronicPayment: false,
    hasAmbimetronicTaxes: false,
    nonisometronicRule: 'Hard-nonisometronic Hero Identity + 1 Aspect Archive restriction.',
    isometronicRule: 'Unparticularized card-discard resource metrons (Physical, Mental, Energy, Wild icons).',
    ambimetronicRule: 'None.',
    notes: 'Hero signature cards are locked to their Hero.'
  },
  CONQUEST: {
    gameId: 'CONQUEST',
    title: 'Warhammer 40,000: Conquest',
    orientations: ['Space Marines', 'Astra Militarum', 'Orks', 'Chaos', 'Dark Eldar', 'Eldar', 'Tau', 'Tyranids', 'Necrons', 'Neutral'],
    particularizesMetrons: false,
    hasNonisometronicInclusion: true,
    hasIsometronicPayment: false,
    hasAmbimetronicTaxes: false,
    nonisometronicRule: 'Hard-nonisometronic Warlord Faction + Allied Wheel adjacency restriction (Tyranids/Necrons cannot ally).',
    isometronicRule: 'Unparticularized Resources.',
    ambimetronicRule: 'None.',
    notes: 'Warlords live natively in the Cornerboard.'
  },
  WARPFORGE: {
    gameId: 'WARPFORGE',
    title: 'Warhammer 40,000: Warpforge',
    orientations: ['Ultramarines', 'Goff Orks', 'Black Legion', 'Saim-Hann Eldar', 'Hive Fleet Leviathan', 'Sautekh Dynasty', 'T\'au Empire', 'Adepta Sororitas', 'Astra Militarum', 'Genestealer Cults'],
    particularizesMetrons: false,
    hasNonisometronicInclusion: true,
    hasIsometronicPayment: false,
    hasAmbimetronicTaxes: false,
    nonisometronicRule: 'Hard-nonisometronic Warlord Faction lock.',
    isometronicRule: 'Unparticularized Energy metrons.',
    ambimetronicRule: 'None.',
    notes: 'Warlords live natively in the Cornerboard.'
  }
};

function createDefaultOrientationMetronSettings() {
  return {
    encapsulations: {},
    crossTypeTransferenceRules: [],
    games: JSON.parse(JSON.stringify(GAME_ORIENTATION_PARTICULARITIES))
  };
}

function getEffectiveOrientationMetronSettings() {
  const defaults = createDefaultOrientationMetronSettings();
  const custom = state.orientationMetronSettings;
  if (!custom || typeof custom !== 'object' || Array.isArray(custom)) return defaults;
  return {
    encapsulations: custom.encapsulations && typeof custom.encapsulations === 'object' ? custom.encapsulations : defaults.encapsulations,
    crossTypeTransferenceRules: Array.isArray(custom.crossTypeTransferenceRules) ? custom.crossTypeTransferenceRules : defaults.crossTypeTransferenceRules,
    games: {
      ...defaults.games,
      ...(custom.games && typeof custom.games === 'object' ? custom.games : {})
    }
  };
}

function makeOrientationToken(gameId, orientationName) {
  return `${String(gameId || 'CUSTOM').toUpperCase()}::${String(orientationName || '').trim()}`;
}

function parseOrientationToken(token) {
  const raw = String(token || '');
  const sep = raw.indexOf('::');
  if (sep < 0) return { gameId: 'CUSTOM', name: raw, token: raw };
  return {
    gameId: raw.slice(0, sep),
    name: raw.slice(sep + 2),
    token: raw
  };
}

function getAllSupportedOrientations() {
  const settings = getEffectiveOrientationMetronSettings();
  const list = [];
  Object.entries(settings.games).forEach(([gameId, spec]) => {
    (spec.orientations || []).forEach(name => {
      list.push({
        token: makeOrientationToken(gameId, name),
        gameId,
        gameTitle: spec.title || gameId,
        name
      });
    });
  });
  return list;
}

function inferCardOrientationsForGame(card) {
  const gameId = String(card?.sourceGame || 'CUSTOM').toUpperCase();
  const spec = getEffectiveOrientationMetronSettings().games[gameId];
  if (!spec || !Array.isArray(spec.orientations)) return [];
  const haystack = `${card.colorText || ''} ${card.typeLine || ''} ${card.faction || ''} ${card.army || ''} ${card.statsText || ''}`.toLowerCase();
  const matched = [];
  spec.orientations.forEach(ori => {
    const lowerOri = ori.toLowerCase();
    if (lowerOri === 'neutral' || lowerOri === 'generic' || lowerOri === 'basic' || lowerOri === 'colorless') return;
    if (haystack.includes(lowerOri)) matched.push(makeOrientationToken(gameId, ori));
  });
  if (gameId === 'MTG') {
    const costMatch = String(card.statsText || '').match(/\{([WUBRGC])\}/g) || [];
    const symMap = { W: 'White', U: 'Blue', B: 'Black', R: 'Red', G: 'Green', C: 'Colorless' };
    costMatch.forEach(sym => {
      const code = sym.replace(/[{}]/g, '');
      if (symMap[code]) matched.push(makeOrientationToken('MTG', symMap[code]));
    });
  }
  return Array.from(new Set(matched));
}

function classifyMetronProducer(card) {
  const rules = String(card?.rulesText || '').toLowerCase();
  const typeLine = String(card?.typeLine || '').toLowerCase();
  const category = String(card?.category || '');
  const gameId = String(card?.sourceGame || 'CUSTOM').toUpperCase();

  const isTerrain = category === 'Land / Location' ||
    /\b(land|basic|planet|location)\b/i.test(typeLine) ||
    (gameId === 'SWU' && /\bbase\b/i.test(typeLine));

  const producesManaOrResource =
    isTerrain ||
    /\badd\s+(\{[wubrgc0-9]+\}|one mana|mana|energy|resource|credit|coin)/i.test(rules) ||
    /\bgain\s+\d+\s+(mana|crystal|resource|credit|coin)/i.test(rules) ||
    /\b(treasure|lotus|ritual|mana crystal|inkwell|provide.*energy)\b/i.test(`${card?.name || ''} ${rules}`) ||
    (gameId === 'FAB' && /\b(red|yellow|blue)\b/i.test(card?.colorText || '')) ||
    (gameId === 'LOTR' && /\bhero\b/i.test(typeLine));

  if (!producesManaOrResource) {
    return { isProducer: false, kind: null, producedOrientations: [] };
  }

  let kind = 'permanentNonTerrain';
  if (isTerrain) {
    kind = 'terrain';
  } else if (
    category === 'Spell / Action' ||
    category === 'Reaction / Trap' ||
    /\b(instant|sorcery|event|stratagem|spell|until end of turn|sacrifice.*add|treasure)\b/i.test(`${typeLine} ${rules}`) ||
    gameId === 'FAB'
  ) {
    kind = 'temporary';
  }

  let producedOrientations = inferCardOrientationsForGame(card);
  if (producedOrientations.length === 0 && /\bany color\b|\bany type\b|\bany aspect\b/i.test(rules)) {
    producedOrientations = ['ANY_ORIENTATION'];
  }
  return { isProducer: true, kind, producedOrientations };
}

function extractCardAccessibilityRequirements(card) {
  const gameId = String(card?.sourceGame || 'CUSTOM').toUpperCase();
  const settings = getEffectiveOrientationMetronSettings();
  const spec = settings.games[gameId] || {
    particularizesMetrons: false,
    hasNonisometronicInclusion: false,
    hasIsometronicPayment: false,
    hasAmbimetronicTaxes: false
  };
  const orientations = inferCardOrientationsForGame(card);
  const explicitNoniso = Array.isArray(card?.nonisometronicRequirements) ? card.nonisometronicRequirements : null;
  const explicitIso = Array.isArray(card?.isometronicRequirements) ? card.isometronicRequirements : null;
  const explicitAmbi = Array.isArray(card?.ambimetronicRequirements) ? card.ambimetronicRequirements : null;

  const nonisometronic = explicitNoniso || (spec.hasNonisometronicInclusion ? orientations : []);
  const isometronic = explicitIso || (spec.hasIsometronicPayment ? orientations : []);
  const ambimetronic = explicitAmbi || (spec.hasAmbimetronicTaxes ? orientations : []);
  const producer = classifyMetronProducer(card);

  return {
    gameId,
    nonisometronic,
    isometronic,
    ambimetronic,
    hasCostedAbility: Boolean(
      isometronic.length > 0 ||
      ambimetronic.length > 0 ||
      /\{[WUBRGC]\}\s*:|pay\s+\d+|cost/i.test(String(card?.rulesText || ''))
    ),
    metronProducer: producer,
    allowsCrossTypeTransference: /\b(spend|use|count).*(isometronic|nonisometronic|as though)\b/i.test(String(card?.rulesText || ''))
  };
}

function orientationSatisfiesRequirement(selectedTokens, reqToken, settings) {
  if (selectedTokens.includes(reqToken)) return true;
  const enc = settings.encapsulations || {};
  return selectedTokens.some(sel => Array.isArray(enc[sel]) && enc[sel].includes(reqToken));
}

function evaluateCardInclusionAndPlayability(card, selection = { primary: [], secondary: [] }, settings = getEffectiveOrientationMetronSettings()) {
  const reqs = extractCardAccessibilityRequirements(card);
  const selectedAll = Array.from(new Set([...(selection.primary || []), ...(selection.secondary || [])]));

  // Inclusion (Nonisometronic): Archive must meet all nonisometronic requirements
  const missingNonisometronic = reqs.nonisometronic.filter(req => !orientationSatisfiesRequirement(selectedAll, req, settings));
  const archiveIncludable = missingNonisometronic.length === 0;

  // Ambimetronic (e.g. SWU Aspects): +2 metron tax per unmet requirement
  const unmetAmbimetronic = reqs.ambimetronic.filter(req => !orientationSatisfiesRequirement(selectedAll, req, settings));
  const ambimetronicSurcharge = reqs.gameId === 'SWU' ? unmetAmbimetronic.length * 2 : unmetAmbimetronic.length;

  // Playability / Cost Payment (Both Nonisometronic and Isometronic must be met independently unless explicit transference)
  const missingIsometronic = reqs.isometronic.filter(req => !orientationSatisfiesRequirement(selectedAll, req, settings));
  const currentlyPlayable = archiveIncludable && missingIsometronic.length === 0;

  return {
    ...reqs,
    archiveIncludable,
    currentlyPlayable,
    missingNonisometronic,
    missingIsometronic,
    unmetAmbimetronic,
    ambimetronicSurcharge
  };
}

function evaluateDeckOrientationsAndMetrons(deck, scope = 'archive', overrideSelection = null) {
  const settings = getEffectiveOrientationMetronSettings();
  const primary = normalizeOrientationTokenList(overrideSelection?.primary ?? deck?.primaryOrientations);
  const secondary = normalizeOrientationTokenList(overrideSelection?.secondary ?? deck?.secondaryOrientations)
    .filter(tok => !primary.includes(tok));
  const selectedAll = Array.from(new Set([...primary, ...secondary]));

  const allDeckCards = deck?.cards || [];
  const scopeCards = scope === 'archive'
    ? allDeckCards.filter(card => ARCHIVE_ZONE_IDS.has(getCardZone(card)))
    : allDeckCards.filter(card => getCardZone(card) === scope);

  const mainboardCards = allDeckCards.filter(card => getCardZone(card) === 'main');

  // Readout 1: Unselected orientations with costed abilities in the evaluated scope
  const unselectedCostedSet = new Set();
  // Readout 2 & 3: Selected isometronic & ambimetronic requirements available/met
  const selectedIsoStatus = {};
  const selectedAmbiStatus = {};
  selectedAll.forEach(tok => {
    selectedIsoStatus[tok] = { requiredCount: 0, satisfiedCount: 0 };
    selectedAmbiStatus[tok] = { requiredCount: 0, metCount: 0 };
  });

  const nonIncludableCards = [];
  const unplayableCards = [];

  scopeCards.forEach(card => {
    const qty = Math.max(1, Math.ceil(Number(card.quantity) || 1));
    const evalRes = evaluateCardInclusionAndPlayability(card, { primary, secondary }, settings);
    if (!evalRes.archiveIncludable) nonIncludableCards.push({ card, missing: evalRes.missingNonisometronic });
    if (!evalRes.currentlyPlayable) unplayableCards.push({ card, missingIso: evalRes.missingIsometronic, missingNoniso: evalRes.missingNonisometronic });

    const allCardOris = Array.from(new Set([...evalRes.isometronic, ...evalRes.ambimetronic]));
    if (evalRes.hasCostedAbility) {
      allCardOris.forEach(tok => {
        if (!orientationSatisfiesRequirement(selectedAll, tok, settings)) {
          unselectedCostedSet.add(tok);
        }
      });
    }

    evalRes.isometronic.forEach(req => {
      if (selectedIsoStatus[req]) {
        selectedIsoStatus[req].requiredCount += qty;
        if (orientationSatisfiesRequirement(selectedAll, req, settings)) selectedIsoStatus[req].satisfiedCount += qty;
      }
    });
    evalRes.ambimetronic.forEach(req => {
      if (selectedAmbiStatus[req]) {
        selectedAmbiStatus[req].requiredCount += qty;
        if (orientationSatisfiesRequirement(selectedAll, req, settings)) selectedAmbiStatus[req].metCount += qty;
      }
    });
  });

  // Readouts 4, 5, 6, 7: Proportions of Mainboard metron-producers
  let totalProducers = 0;
  let terrainProducers = 0;
  let temporaryProducers = 0;
  let permNonTerrainProducers = 0;

  const initPropMap = () => Object.fromEntries(selectedAll.map(tok => [tok, 0]));
  const allMatches = initPropMap();
  const terrainMatches = initPropMap();
  const tempMatches = initPropMap();
  const permNonTerrainMatches = initPropMap();

  mainboardCards.forEach(card => {
    const qty = Math.max(1, Math.ceil(Number(card.quantity) || 1));
    const reqs = extractCardAccessibilityRequirements(card);
    if (!reqs.metronProducer.isProducer) return;

    const kind = reqs.metronProducer.kind;
    totalProducers += qty;
    if (kind === 'terrain') terrainProducers += qty;
    else if (kind === 'temporary') temporaryProducers += qty;
    else if (kind === 'permanentNonTerrain') permNonTerrainProducers += qty;

    const produced = reqs.metronProducer.producedOrientations;
    const isAny = produced.includes('ANY_ORIENTATION');

    selectedAll.forEach(selTok => {
      const canProduce = isAny || produced.some(p => orientationSatisfiesRequirement([p], selTok, settings));
      if (!canProduce) return;
      allMatches[selTok] += qty;
      if (kind === 'terrain') terrainMatches[selTok] += qty;
      else if (kind === 'temporary') tempMatches[selTok] += qty;
      else if (kind === 'permanentNonTerrain') permNonTerrainMatches[selTok] += qty;
    });
  });

  const formatProportion = (num, den) => den > 0
    ? { count: num, total: den, ratio: Number((num / den).toFixed(3)), percent: Math.round((num / den) * 100) }
    : { count: 0, total: 0, ratio: 0, percent: 0 };

  return {
    scope,
    primary,
    secondary,
    selectedAll,
    nonIncludableCards,
    unplayableCards,
    readout1_unselectedCosted: Array.from(unselectedCostedSet),
    readout2_selectedIsometronic: selectedIsoStatus,
    readout3_selectedAmbimetronic: selectedAmbiStatus,
    readout4_allProducers: Object.fromEntries(selectedAll.map(t => [t, formatProportion(allMatches[t], totalProducers)])),
    readout5_terrainProducers: Object.fromEntries(selectedAll.map(t => [t, formatProportion(terrainMatches[t], terrainProducers)])),
    readout6_temporaryProducers: Object.fromEntries(selectedAll.map(t => [t, formatProportion(tempMatches[t], temporaryProducers)])),
    readout7_permNonTerrainProducers: Object.fromEntries(selectedAll.map(t => [t, formatProportion(permNonTerrainMatches[t], permNonTerrainProducers)])),
    totals: {
      totalProducers,
      terrainProducers,
      temporaryProducers,
      permNonTerrainProducers
    }
  };
}

// =========================================================================
// 3. TO-BE-SUPPORTED GAMES CATALOG (INCLUDING BACKBURNERED GAMES)
// =========================================================================
const TO_BE_SUPPORTED_SUBCATEGORIES = [
  {
    id: 'classic_90s_00s',
    title: 'Classic 1990s–2000s Collectible Card Games',
    subtitle: 'Out-of-print golden-era CCGs awaiting unified online REST/JSON card databases',
    games: [
      { tag: 'VTES', name: 'Jyhad / Vampire: The Eternal Struggle', era: '1994 · Wizards / Black Chantry', reason: 'Lacks unified CORS-enabled card image API', c1: '#dc2626', c2: '#18181b', shape: 'ankh' },
      { tag: 'SWCCG', name: 'Star Wars Customizable Card Game (Decipher)', era: '1995 · Decipher', reason: 'Community GEMP dumps require local parsing', c1: '#eab308', c2: '#0f172a', shape: 'star' },
      { tag: 'STCCG', name: 'Star Trek Customizable Card Game', era: '1994 · Decipher', reason: 'No public hosted card art endpoint', c1: '#38bdf8', c2: '#1e3a8a', shape: 'delta' },
      { tag: 'MECCG', name: 'Middle-earth Collectible Card Game', era: '1995 · Iron Crown Enterprises', reason: 'Static fan archives without REST search', c1: '#f59e0b', c2: '#78350f', shape: 'ring' },
      { tag: 'L5R_CCG', name: 'Legend of the Five Rings (AEG CCG)', era: '1995 · Alderac Entertainment', reason: 'Oracle of the Void lacks open JSON API', c1: '#ef4444', c2: '#fef08a', shape: 'rings5' },
      { tag: 'RAGE', name: 'Rage (Werewolf: The Apocalypse)', era: '1995 · White Wolf', reason: 'No public structured card database', c1: '#b91c1c', c2: '#3f3f46', shape: 'claw' },
      { tag: 'OVERPOWER', name: 'OverPower (Marvel / DC / Image)', era: '1995 · Fleer', reason: 'No public online card image API', c1: '#2563eb', c2: '#ef4444', shape: 'shield' },
      { tag: 'SPELLFIRE', name: 'Spellfire: Master the Magic', era: '1994 · TSR', reason: 'No online JSON dataset available', c1: '#a855f7', c2: '#f59e0b', shape: 'flame' },
      { tag: 'BTECH', name: 'BattleTech Collectible Card Game', era: '1996 · Wizards of the Coast', reason: 'No public REST database', c1: '#64748b', c2: '#ea580c', shape: 'hex' },
      { tag: 'ONR', name: 'Netrunner (1996 Classic WOTC)', era: '1996 · Wizards of the Coast', reason: 'Separate from Android: NetrunnerDB', c1: '#10b981', c2: '#064e3b', shape: 'circuit' },
      { tag: 'HPTCG', name: 'Harry Potter Trading Card Game', era: '2001 · Wizards of the Coast', reason: 'Fan spreadsheets only; no live API', c1: '#eab308', c2: '#7f1d1d', shape: 'bolt' },
      { tag: 'DUELM', name: 'Duel Masters / Kaijudo', era: '2002 · WOTC / Takara Tomy', reason: 'Wiki scraping restricted by CORS', c1: '#3b82f6', c2: '#f97316', shape: 'crest' },
      { tag: 'RAWDEAL', name: 'Raw Deal (WWE CCG)', era: '2000 · Comic Images', reason: 'No public online API', c1: '#dc2626', c2: '#facc15', shape: 'belt' },
      { tag: 'LOTR_CCG', name: 'The Lord of the Rings TCG (Decipher)', era: '2001 · Decipher', reason: 'GEMP archive lacks CORS image API', c1: '#d97706', c2: '#1e293b', shape: 'ring' },
      { tag: 'BLEACH', name: 'Bleach TCG', era: '2007 · Score Entertainment', reason: 'No public card database', c1: '#f97316', c2: '#09090b', shape: 'blade' },
      { tag: 'INUYASHA', name: 'Inuyasha Trading Card Game', era: '2004 · Score Entertainment', reason: 'No public card database', c1: '#ef4444', c2: '#f8fafc', shape: 'jewel' },
      { tag: 'ZATCH', name: 'Zatch Bell! The Card Battle', era: '2005 · Bandai', reason: 'No public card database', c1: '#facc15', c2: '#dc2626', shape: 'book' },
      { tag: 'MEGAMAN', name: 'MegaMan NT Warrior TCG', era: '2004 · Decipher', reason: 'No public card database', c1: '#0284c7', c2: '#facc15', shape: 'navi' },
      { tag: 'SHAMAN', name: 'Shaman King TCG', era: '2005 · Upper Deck', reason: 'No public card database', c1: '#14b8a6', c2: '#f59e0b', shape: 'soul' },
      { tag: 'MAGINATION', name: 'Magi-Nation Duel', era: '2000 · Interactive Imagination', reason: 'No public card image API', c1: '#8b5cf6', c2: '#10b981', shape: 'crystal' },
      { tag: 'DUNE_CCG', name: 'Dune: Eye of the Storm CCG', era: '1997 · Last Unicorn Games', reason: 'No public card image API', c1: '#d97706', c2: '#451a03', shape: 'worm' },
      { tag: '7THSEA', name: '7th Sea Collectible Card Game', era: '1999 · Alderac Entertainment', reason: 'No public card image API', c1: '#0ea5e9', c2: '#eab308', shape: 'compass' },
      { tag: 'BABYLON5', name: 'Babylon 5 Collectible Card Game', era: '1997 · Precedence', reason: 'No public card image API', c1: '#6366f1', c2: '#0f172a', shape: 'station' },
      { tag: 'ILLUMINATI', name: 'Illuminati: New World Order (INWO)', era: '1994 · Steve Jackson Games', reason: 'No public card image API', c1: '#22c55e', c2: '#052e16', shape: 'pyramid' }
    ]
  },
  {
    id: 'modern_anime_jp',
    title: 'Modern Anime & Japanese Trading Card Games',
    subtitle: 'Japanese & global anime TCGs queued / on backburner',
    games: [
      { tag: 'DGM', name: 'Digimon Card Game (Backburner)', era: '2020–Present · Bandai', reason: 'On backburner for upcoming database pass', c1: '#0891b2', c2: '#1e3a8a', shape: 'crest' },
      { tag: 'CFV', name: 'Cardfight!! Vanguard', era: '2011–Present · Bushiroad', reason: 'Official decklog lacks open search API', c1: '#2563eb', c2: '#facc15', shape: 'vanguard' },
      { tag: 'WEISS', name: 'Weiß Schwarz', era: '2008–Present · Bushiroad', reason: 'No public unauthenticated CORS API', c1: '#f8fafc', c2: '#1e293b', shape: 'yin' },
      { tag: 'OPTCG', name: 'One Piece Card Game', era: '2022–Present · Bandai', reason: 'Bandai TCG+ blocks browser CORS requests', c1: '#ef4444', c2: '#38bdf8', shape: 'helm' },
      { tag: 'DBSCG', name: 'Dragon Ball Super Card Game', era: '2017–Present · Bandai', reason: 'Bandai portal blocks cross-origin queries', c1: '#f97316', c2: '#facc15', shape: 'orb7' },
      { tag: 'UA', name: 'Union Arena', era: '2023–Present · Bandai', reason: 'No open public JSON endpoint', c1: '#6366f1', c2: '#ec4899', shape: 'arena' },
      { tag: 'BSS', name: 'Battle Spirits / Battle Spirits Saga', era: '2008–Present · Bandai', reason: 'No open public JSON endpoint', c1: '#dc2626', c2: '#3b82f6', shape: 'core' },
      { tag: 'SVE', name: 'Shadowverse: Evolve', era: '2022–Present · Cygames / Bushiroad', reason: 'Physical edition lacks open REST API', c1: '#a855f7', c2: '#38bdf8', shape: 'wing' },
      { tag: 'WIXOSS', name: 'WIXOSS', era: '2014–Present · Takara Tomy', reason: 'No public English/JP JSON API', c1: '#ec4899', c2: '#1e1b4b', shape: 'cross' },
      { tag: 'ZX', name: 'Z/X -Zillions of enemy X-', era: '2012–Present · Broccoli', reason: 'No public JSON API', c1: '#10b981', c2: '#111827', shape: 'zcross' },
      { tag: 'GATERULER', name: 'Gate Ruler', era: '2020–Present · Daiyu', reason: 'No public JSON API', c1: '#f59e0b', c2: '#312e81', shape: 'gate' },
      { tag: 'GRAND', name: 'Grand Archive TCG', era: '2023–Present · Weebs of the Shore', reason: 'Index API CORS integration pending', c1: '#eab308', c2: '#7c2d12', shape: 'tome' },
      { tag: 'HOLOLIVE', name: 'Hololive Official Card Game', era: '2024–Present · Cover Corp', reason: 'No public open API yet', c1: '#38bdf8', c2: '#f472b6', shape: 'prism' },
      { tag: 'GUNDAM', name: 'Gundam Card Game', era: '2025–Present · Bandai', reason: 'Bandai TCG+ closed database', c1: '#ef4444', c2: '#2563eb', shape: 'vfin' },
      { tag: 'CHRONO', name: 'Chrono Clash System', era: '2019–Present · Bandai', reason: 'No public REST endpoint', c1: '#14b8a6', c2: '#0f172a', shape: 'clock' }
    ]
  },
  {
    id: 'modern_western_indie',
    title: 'Modern Western & Indie TCGs / Kickstarters',
    subtitle: 'Contemporary Western and independent TCGs queued / on backburner',
    games: [
      { tag: 'KF', name: 'KeyForge (Backburner)', era: '2018–Present · Ghost Galaxy', reason: 'On backburner for procedural deck database integration', c1: '#db2777', c2: '#312e81', shape: 'crest' },
      { tag: 'SORCERY', name: 'Sorcery: Contested Realm', era: '2023–Present · Erik’s Curiosa', reason: 'Curiosa.io API CORS integration pending', c1: '#d97706', c2: '#1c1917', shape: 'atlas' },
      { tag: 'ALTERED', name: 'Altered TCG', era: '2024–Present · Equinox', reason: 'Official API requires OAuth user tokens', c1: '#06b6d4', c2: '#f59e0b', shape: 'tumult' },
      { tag: 'ALPHACLASH', name: 'Alpha Clash TCG', era: '2023–Present · Rising Empire', reason: 'No public REST card endpoint', c1: '#ef4444', c2: '#18181b', shape: 'alpha' },
      { tag: 'ELESTRALS', name: 'Elestrals', era: '2023–Present · Elestrals LLC', reason: 'No public REST card endpoint', c1: '#22c55e', c2: '#eab308', shape: 'spirit' },
      { tag: 'METAZOO', name: 'MetaZoo: Cryptid Nation', era: '2021–2024 · MetaZoo Games', reason: 'Official database offline', c1: '#16a34a', c2: '#713f12', shape: 'cryptid' },
      { tag: 'KRYPTIK', name: 'Kryptik TCG (Backburner)', era: 'Backburner', reason: 'Awaiting an authorized card catalog and image source', c1: '#7c3aed', c2: '#1e1b4b', shape: 'crest' },
      { tag: 'UVS', name: 'UniVersus / My Hero Academia CCG', era: '2006–Present · UVS Games', reason: 'UVS Ultra blocks browser CORS', c1: '#dc2626', c2: '#2563eb', shape: 'fist' },
      { tag: 'FFTCG', name: 'Final Fantasy Trading Card Game', era: '2011–Present · Square Enix', reason: 'FFDecks/Square Enix lacks CORS headers', c1: '#38bdf8', c2: '#1e3a8a', shape: 'meteor' },
      { tag: 'FOW', name: 'Force of Will', era: '2012–Present · Force of Will Co.', reason: 'No stable public JSON endpoint', c1: '#f43f5e', c2: '#facc15', shape: 'will' },
      { tag: 'WOWTCG', name: 'World of Warcraft Trading Card Game', era: '2006–2013 · Upper Deck / Cryptozoic', reason: 'No live public REST endpoint', c1: '#eab308', c2: '#1d4ed8', shape: 'azeroth' },
      { tag: 'VSSYSTEM', name: 'VS System / VS 2PCG', era: '2004–Present · Upper Deck', reason: 'No live public REST endpoint', c1: '#ef4444', c2: '#facc15', shape: 'vs' },
      { tag: 'SWDESTINY', name: 'Star Wars: Destiny', era: '2016–2020 · Fantasy Flight Games', reason: 'SWDestinyDB blocks browser CORS', c1: '#38bdf8', c2: '#ef4444', shape: 'die' },
      { tag: 'TF_TCG', name: 'Transformers Trading Card Game', era: '2018–2020 · Wizards of the Coast', reason: 'No live public REST endpoint', c1: '#dc2626', c2: '#6366f1', shape: 'bot' }
    ]
  },
  {
    id: 'lcgs_ecgs',
    title: 'Living Card Games (LCGs) & Expandable Card Games',
    subtitle: 'Non-randomized expandable card systems awaiting public JSON APIs',
    games: [
      { tag: 'AGOT', name: 'A Game of Thrones: The Card Game (1st & 2nd Ed)', era: '2008–2020 · Fantasy Flight Games', reason: 'ThronesDB CORS integration queued', c1: '#eab308', c2: '#18181b', shape: 'crown' },
      { tag: 'L5R_LCG', name: 'Legend of the Five Rings: The Card Game (FFG)', era: '2017–2021 · Fantasy Flight Games', reason: 'EmeraldDB CORS integration queued', c1: '#dc2626', c2: '#f59e0b', shape: 'rings5' },
      { tag: 'SW_LCG', name: 'Star Wars: The Card Game (FFG)', era: '2012–2018 · Fantasy Flight Games', reason: 'CardGameDB lacks open JSON API', c1: '#3b82f6', c2: '#111827', shape: 'star' },
      { tag: 'WHI', name: 'Warhammer: Invasion', era: '2009–2013 · Fantasy Flight Games', reason: 'No public CORS JSON endpoint', c1: '#d97706', c2: '#3f3f46', shape: 'hammer' },
      { tag: 'COC_LCG', name: 'Call of Cthulhu: The Card Game', era: '2008–2015 · Fantasy Flight Games', reason: 'No public CORS JSON endpoint', c1: '#10b981', c2: '#064e3b', shape: 'elder' },
      { tag: 'ASHES', name: 'Ashes Reborn: Rise of the Phoenixborn', era: '2015–Present · Plaid Hat Games', reason: 'Ashes.live API integration queued', c1: '#f97316', c2: '#facc15', shape: 'phoenix' },
      { tag: 'VTM_RIVALS', name: 'Vampire: The Masquerade – Rivals', era: '2021–Present · Renegade Game Studios', reason: 'No public REST endpoint', c1: '#be123c', c2: '#1e1b4b', shape: 'ankh' },
      { tag: 'DOOMTOWN', name: 'Doomtown: Reloaded / Weird West', era: '2014–Present · Pine Box Entertainment', reason: 'DtDB CORS integration queued', c1: '#d97706', c2: '#7f1d1d', shape: 'badge' }
    ]
  },
  {
    id: 'digital_video_game',
    title: 'Digital-First & Video Game Card Systems',
    subtitle: 'Digital CCGs and video game card systems queued / on backburner',
    games: [
      { tag: 'LOR_R', name: 'Legends of Runeterra (Backburner)', era: '2020–Present · Riot Games', reason: 'On backburner for upcoming database pass', c1: '#2563eb', c2: '#0f172a', shape: 'shield' },
      { tag: 'SV', name: 'Shadowverse (Backburner)', era: '2016–Present · Cygames', reason: 'On backburner for upcoming database pass', c1: '#c026d3', c2: '#1e1b4b', shape: 'wing' },
      { tag: 'ETN', name: 'Eternal Card Game (Backburner)', era: '2016–Present · Dire Wolf Digital', reason: 'On backburner for upcoming database pass', c1: '#475569', c2: '#0f172a', shape: 'crest' },
      { tag: 'ARTIFACT', name: 'Artifact Classic / Foundry', era: '2018 · Valve', reason: 'Steam CDN card JSON requires proxy', c1: '#dc2626', c2: '#10b981', shape: 'triad' },
      { tag: 'MYTHGARD', name: 'Mythgard', era: '2019 · Rhino Games', reason: 'No public REST endpoint', c1: '#38bdf8', c2: '#f59e0b', shape: 'valkyrie' },
      { tag: 'FAERIA', name: 'Faeria', era: '2016 · Abrakam', reason: 'No public REST endpoint', c1: '#22c55e', c2: '#0ea5e9', shape: 'hex' },
      { tag: 'DUELYST', name: 'Duelyst / Duelyst II', era: '2016–Present · Counterplay / Dream Sloth', reason: 'No public REST endpoint', c1: '#f43f5e', c2: '#6366f1', shape: 'monolith' },
      { tag: 'HEX', name: 'HEX: Shards of Fate', era: '2014–2020 · Cryptozoic', reason: 'Servers & API retired', c1: '#a855f7', c2: '#eab308', shape: 'shard' },
      { tag: 'KARDS', name: 'KARDS: The WWII Card Game', era: '2020–Present · 1939 Games', reason: 'Official card list lacks open CORS JSON', c1: '#64748b', c2: '#dc2626', shape: 'star' },
      { tag: 'TEPPEN', name: 'TEPPEN', era: '2019–Present · GungHo / Capcom', reason: 'No public REST endpoint', c1: '#ef4444', c2: '#facc15', shape: 'core' },
      { tag: 'SNAP', name: 'Marvel Snap', era: '2022–Present · Second Dinner', reason: 'No official public REST endpoint', c1: '#dc2626', c2: '#38bdf8', shape: 'bolt' },
      { tag: 'TESL', name: 'The Elder Scrolls: Legends', era: '2017–2025 · Bethesda', reason: 'No live public REST endpoint', c1: '#d97706', c2: '#1e293b', shape: 'scroll' },
      { tag: 'SLAY', name: 'Slay the Spire Card Pool', era: '2017–Present · Mega Crit', reason: 'Video game roguelike deckbuilder', c1: '#ef4444', c2: '#22c55e', shape: 'spire' },
      { tag: 'INSCRYPT', name: 'Inscryption (Leshy / P03 / Grimora / Magnificus)', era: '2021 · Daniel Mullins', reason: 'Video game card pool', c1: '#f59e0b', c2: '#09090b', shape: 'eye' }
    ]
  },
  {
    id: 'tabletop_character_board',
    title: 'Tabletop Character-Deck, Deckbuilding & Board-Card Games',
    subtitle: 'Self-contained character decks, tabletop deckbuilders, and board-card games',
    games: [
      { tag: 'RDI', name: 'The Red Dragon Inn', era: '2007–Present · SlugFest Games', reason: 'Tabletop box game without online API', c1: '#dc2626', c2: '#f59e0b', shape: 'mug' },
      { tag: 'UNMATCHED', name: 'Unmatched', era: '2019–Present · Restoration Games', reason: 'Unmatched Maker lacks public CORS API', c1: '#f97316', c2: '#18181b', shape: 'swords' },
      { tag: 'EXCEED', name: 'Exceed Fighting System', era: '2016–Present · Level 99 Games', reason: 'No public REST endpoint', c1: '#ef4444', c2: '#3b82f6', shape: 'fist' },
      { tag: 'BATTLECON', name: 'BattleCON', era: '2012–Present · Level 99 Games', reason: 'No public REST endpoint', c1: '#8b5cf6', c2: '#facc15', shape: 'crest' },
      { tag: 'SAKURA', name: 'Sakura Arms', era: '2016–Present · BakaFire Party / Level 99', reason: 'No public REST endpoint', c1: '#f472b6', c2: '#fef08a', shape: 'petal' },
      { tag: 'YOMI', name: 'Yomi (1st & 2nd Edition)', era: '2011–Present · Sirlin Games', reason: 'No public REST endpoint', c1: '#eab308', c2: '#dc2626', shape: 'ace' },
      { tag: 'DOMINION', name: 'Dominion', era: '2008–Present · Rio Grande Games', reason: 'Wiki data lacks unified CORS art API', c1: '#2563eb', c2: '#eab308', shape: 'crown' },
      { tag: 'ASCENSION', name: 'Ascension: Deckbuilding Game', era: '2010–Present · Stone Blade', reason: 'No public REST endpoint', c1: '#6366f1', c2: '#38bdf8', shape: 'rune' },
      { tag: 'STARREALM', name: 'Star Realms / Hero Realms', era: '2014–Present · Wise Wizard Games', reason: 'No public REST endpoint', c1: '#0284c7', c2: '#ef4444', shape: 'station' },
      { tag: 'CLANK', name: 'Clank!: A Deck-Building Adventure', era: '2016–Present · Dire Wolf', reason: 'No public REST endpoint', c1: '#eab308', c2: '#16a34a', shape: 'flame' },
      { tag: 'LEGENDARY', name: 'Legendary: A Marvel Deck Building Game', era: '2012–Present · Upper Deck', reason: 'No public REST endpoint', c1: '#dc2626', c2: '#2563eb', shape: 'shield' },
      { tag: 'SENTINELS', name: 'Sentinels of the Multiverse', era: '2011–Present · Greater Than Games', reason: 'No public REST endpoint', c1: '#eab308', c2: '#dc2626', shape: 'burst' },
      { tag: 'MAGEKNIGHT', name: 'Mage Knight Board Game', era: '2011–Present · WizKids', reason: 'No public REST endpoint', c1: '#7c3aed', c2: '#f59e0b', shape: 'crystal' },
      { tag: 'GLOOM', name: 'Gloomhaven / Frosthaven Action Cards', era: '2017–Present · Cephalofair Games', reason: 'No public REST endpoint', c1: '#d97706', c2: '#1e293b', shape: 'hex' }
    ]
  }
];

const PROPER_GAMEBREAKERS = [
  'shahrazad',
  'victory dragon',
  'chaos emperor dragon',
  'nozdormu',
  'double-header',
  'falling star',
  'chaos orb'
];

// =========================================================================
// 4. APPLICATION STATE (LOCAL + CLOUD SYNC + SHARED VIEW)
// =========================================================================
const state = {
  currentUser: null,
  cloudSyncTimer: null,
  cloudUserStateReady: true,
  lastCloudSyncError: null,
  cloudRecovery: { uid: null, backupAvailable: false, backupDownloaded: false },
  isApplyingCloudSnapshot: false,
  sharedViewData: null, // populated when ?uid=...&deck=... is opened
  activePage: 'home',
  activeInfoTab: 'formats',
  orientationAuditScope: 'archive',
  testerSelection: { primary: [], secondary: [], gameFilter: 'ALL', scope: 'archive' },
  sidebarMode: 'search',
  selectedSearchGames: new Set(ALL_SUPPORTED_GAMES.map(g => g.id)),
  searchResults: [],
  searchVisibleCount: 30,
  bookmarkedCards: [],
  customCardPool: [],
  customCardVersions: {},
  preferredVersions: {},
  orientationMetronSettings: {},
  recordPointConfig: createDefaultRecordPointConfig(),
  theme: readThemePreference(),
  deckVaultFanOrder: {},
  decks: [],
  activeDeckId: null,
  activeDeckZone: 'main',
  formats: [],
  activeFormatId: 'ouroboros',
  selectedFormatEditorId: 'ouroboros',
  formatPointsSortBy: 'alpha_asc',
  formatPageOpen: false,
  viewMode: 'grid',
  deckFolders: [],
  deckVaultFolderFilter: 'all',
  deckSortBy: 'alpha_asc',
  groupBy: 'game',
  activeTagFilter: '',
  cardSize: 2,
  showOverlayBadges: true,
  homeCollageCards: [],
  sampleHandCards: [],
  apiCaches: {
    ygo: null,
    hs: null,
    anr: null,
    arkham: null,
    lotr: null,
    mc: null,
    conquest: null,
    swu: null,
    chaotic: null,
    fab: null,
    gwent: null,
    pkm: null
  },
  playtest: {
    turn: 1,
    life: 30,
    mana: 1,
    library: [],
    hand: [],
    battlefield: [],
    graveyard: [],
    exile: [],
    log: []
  }
};

// =========================================================================
// 5. FIREBASE CLOUD SYNC ENGINE (users/{uid} & publicDecks/{shareId})
// =========================================================================
function setCloudSyncIndicator(status, label, detail = '') {
  const dot = document.getElementById('cloudSyncDot');
  const text = document.getElementById('cloudSyncStatusText');
  if (!dot || !text) return;

  text.textContent = label;
  text.title = detail;
  if (status === 'synced') {
    dot.className = 'w-1.5 h-1.5 rounded-full bg-emerald-400';
    text.className = 'text-emerald-300';
  } else if (status === 'syncing') {
    dot.className = 'w-1.5 h-1.5 rounded-full bg-starlight-300 animate-ping';
    text.className = 'text-starlight-300';
  } else {
    dot.className = 'w-1.5 h-1.5 rounded-full bg-rose-400';
    text.className = 'text-rose-300';
  }
}

function setCloudRecoveryControlsVisible(visible) {
  document.getElementById('cloudRecoveryActions')?.classList.toggle('hidden', !visible);
  if (!visible) document.getElementById('restoreLocalCloudBtn')?.classList.add('hidden');
}

function applyTheme() {
  document.documentElement.dataset.theme = state.theme;
  document.documentElement.classList.toggle('dark', state.theme === 'dark');
  const button = document.getElementById('toggleThemeBtn');
  if (button) {
    button.textContent = state.theme === 'dark' ? 'Light Theme' : 'Dark Theme';
    button.setAttribute('aria-pressed', String(state.theme === 'light'));
  }
}

async function encodeCloudState(data) {
  if (typeof CompressionStream === 'undefined') {
    throw new Error('This browser does not support compressed cloud sync.');
  }
  const source = new Blob([JSON.stringify(data)]).stream();
  const compressedStream = source.pipeThrough(new CompressionStream('gzip'));
  const compressedBytes = new Uint8Array(await new Response(compressedStream).arrayBuffer());
  let binary = '';
  for (let offset = 0; offset < compressedBytes.length; offset += 0x8000) {
    binary += String.fromCharCode(...compressedBytes.subarray(offset, offset + 0x8000));
  }
  return btoa(binary);
}

async function decodeCloudState(data, uid, onStage = () => {}) {
  if (data.stateDataEncoding !== CLOUD_STATE_ENCODING) return data;
  onStage('checking compressed cloud-state support');
  if (typeof DecompressionStream === 'undefined') {
    throw new Error('This browser does not support compressed cloud sync.');
  }
  let base64;
  if (Number.isSafeInteger(data.stateChunkCount) && data.stateChunkCount > 0) {
    if (!uid) throw new Error('The saved cloud profile is missing its account identifier.');
    const chunks = [];
    for (let index = 0; index < data.stateChunkCount; index++) {
      onStage(`reading cloud-state chunk ${index + 1} of ${data.stateChunkCount}`);
      const chunkId = typeof data.stateChunkVersion === 'string' && data.stateChunkVersion
        ? `chunk_${data.stateChunkVersion}_${index}`
        : `chunk_${index}`;
      const chunkRef = doc(db, 'users', uid, 'cloudStateChunks', chunkId);
      const chunkSnap = await getDocWithRetry(chunkRef);
      if (!chunkSnap.exists() || typeof chunkSnap.data().data !== 'string') {
        throw new Error(`The saved cloud profile is missing chunk ${index + 1} of ${data.stateChunkCount}.`);
      }
      chunks.push(chunkSnap.data().data);
    }
    base64 = chunks.join('');
  } else {
    if (typeof data.stateData !== 'string') {
      throw new Error('The saved cloud profile is missing its compressed state.');
    }
    base64 = data.stateData;
  }
  onStage('decoding compressed cloud-state data');
  const binary = atob(base64);
  const compressedBytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index++) {
    compressedBytes[index] = binary.charCodeAt(index);
  }
  const source = new Blob([compressedBytes]).stream();
  const decompressedStream = source.pipeThrough(new DecompressionStream('gzip'));
  onStage('decompressing cloud-state data');
  const decompressedText = await new Response(decompressedStream).text();
  onStage('parsing cloud-state JSON');
  return JSON.parse(decompressedText);
}

async function downloadCloudProfileBackup(uid) {
  const profileRef = doc(db, 'users', uid);
  const profileSnap = await getDocWithRetry(profileRef);
  if (!profileSnap.exists()) throw new Error('The cloud profile no longer exists.');
  const profile = profileSnap.data();
  const chunks = [];

  if (profile.stateChunkCount !== undefined) {
    if (!Number.isSafeInteger(profile.stateChunkCount) || profile.stateChunkCount < 0) {
      throw new Error('The cloud profile has an invalid chunk count; no backup was created.');
    }
    for (let index = 0; index < profile.stateChunkCount; index++) {
      const chunkId = typeof profile.stateChunkVersion === 'string' && profile.stateChunkVersion
        ? `chunk_${profile.stateChunkVersion}_${index}`
        : `chunk_${index}`;
      const chunkSnap = await getDocWithRetry(doc(db, 'users', uid, 'cloudStateChunks', chunkId));
      if (!chunkSnap.exists() || typeof chunkSnap.data().data !== 'string') {
        throw new Error(`Cloud backup is incomplete: chunk ${index + 1} of ${profile.stateChunkCount} is missing.`);
      }
      chunks.push({ id: chunkId, data: chunkSnap.data().data });
    }
  }

  const backup = {
    format: 'eclectica-cloud-profile-backup-v1',
    exportedAt: new Date().toISOString(),
    uid,
    profile,
    chunks
  };
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `eclectica-cloud-profile-${new Date().toISOString().replace(/[:.]/g, '-')}.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function restoreLocalStateToCloud() {
  const user = state.currentUser;
  const recovery = state.cloudRecovery;
  if (!user || recovery.uid !== user.uid || !recovery.backupDownloaded) return false;
  saveLocalCacheOnly();
  return pushCurrentStateToFirestore(true);
}

async function pushCurrentStateToFirestore(allowUnready = false) {
  const user = state.currentUser;
  if (!user || (!state.cloudUserStateReady && !allowUnready) || state.isApplyingCloudSnapshot) return false;
  setCloudSyncIndicator('syncing', 'Syncing...');

  try {
    const userRef = doc(db, 'users', user.uid);
    // Keep only the original and selected printing when a card has many versions.
    const compactDecks = JSON.parse(JSON.stringify(state.decks)).map(deck => ({
      ...deck,
      cards: (deck.cards || []).map(c => {
        if (Array.isArray(c.versions) && c.versions.length > 3) {
          const activeIdx = getPreferredVersionIdx(c, deck);
          const firstVer = c.versions;
          const chosenVer = c.versions[activeIdx] || firstVer;
          c.versions = activeIdx === 0 ? [firstVer] : [firstVer, chosenVer];
          c.selectedVersionIdx = activeIdx === 0 ? 0 : 1;
          c._printsHydrated = false;
        }
        return c;
      })
    }));

    const cloudState = {
      activeDeckId: state.activeDeckId,
      activeFormatId: state.activeFormatId,
      decks: compactDecks,
      deckFolders: state.deckFolders,
      formats: JSON.parse(JSON.stringify(state.formats)),
      customCardPool: JSON.parse(JSON.stringify(state.customCardPool)),
      customCardVersions: JSON.parse(JSON.stringify(state.customCardVersions)),
      preferredVersions: JSON.parse(JSON.stringify(state.preferredVersions)),
      orientationMetronSettings: JSON.parse(JSON.stringify(state.orientationMetronSettings)),
      recordPointConfig: JSON.parse(JSON.stringify(state.recordPointConfig)),
      bookmarkedCards: JSON.parse(JSON.stringify(state.bookmarkedCards))
    };
    const encodedState = await encodeCloudState(cloudState);
    const CLOUD_CHUNK_SIZE = 700000;
    let stateChunkCount = 0;
    let stateChunkVersion = '';
    if (encodedState.length > CLOUD_CHUNK_SIZE) {
      stateChunkCount = Math.ceil(encodedState.length / CLOUD_CHUNK_SIZE);
      stateChunkVersion = crypto.randomUUID();
      for (let index = 0; index < stateChunkCount; index++) {
        const chunk = encodedState.slice(index * CLOUD_CHUNK_SIZE, (index + 1) * CLOUD_CHUNK_SIZE);
        await setDoc(doc(db, 'users', user.uid, 'cloudStateChunks', `chunk_${stateChunkVersion}_${index}`), { data: chunk });
      }
    }

    let previousChunkCount = 0;
    let previousChunkVersion = '';
    try {
      const existingSnap = await getDoc(userRef);
      if (existingSnap.exists()) {
        const existingData = existingSnap.data();
        const existingCount = existingData.stateChunkCount;
        if (Number.isSafeInteger(existingCount) && existingCount > 0) previousChunkCount = existingCount;
        if (typeof existingData.stateChunkVersion === 'string') previousChunkVersion = existingData.stateChunkVersion;
      }
    } catch (error) {
      console.warn('Could not read previous cloud chunk count:', error);
    }

    const payload = {
      email: user.email || '',
      displayName: user.displayName || '',
      username: user.displayName || user.email?.split('@') || 'Player',
      stateDataEncoding: CLOUD_STATE_ENCODING,
      stateData: stateChunkCount > 0 ? deleteField() : encodedState,
      stateChunkCount: stateChunkCount > 0 ? stateChunkCount : deleteField(),
      stateChunkVersion: stateChunkCount > 0 ? stateChunkVersion : deleteField(),
      activeDeckId: deleteField(),
      activeFormatId: deleteField(),
      decks: deleteField(),
      deckFolders: deleteField(),
      formats: deleteField(),
      customCardPool: deleteField(),
      customCardVersions: deleteField(),
      preferredVersions: deleteField(),
      orientationMetronSettings: deleteField(),
      recordPointConfig: deleteField(),
      bookmarkedCards: deleteField(),
      updatedAt: serverTimestamp()
    };
    if (state.currentUser?.uid !== user.uid || (!state.cloudUserStateReady && !allowUnready)) return false;
    await setDoc(userRef, payload, { merge: true });
    if (previousChunkCount > 0) {
      let profilePointsToNewChunks = false;
      try {
        const currentSnap = await getDocWithRetry(userRef);
        if (currentSnap.exists()) {
          const currentData = currentSnap.data();
          profilePointsToNewChunks = stateChunkCount > 0
            ? currentData.stateChunkVersion === stateChunkVersion &&
              currentData.stateChunkCount === stateChunkCount
            : !Number.isSafeInteger(currentData.stateChunkCount);
        }
      } catch (error) {
        console.warn('Could not verify the current cloud chunk version before cleanup:', error);
      }
      if (profilePointsToNewChunks) {
        for (let index = 0; index < previousChunkCount; index++) {
          try {
            const oldChunkId = previousChunkVersion
              ? `chunk_${previousChunkVersion}_${index}`
              : `chunk_${index}`;
            await deleteDoc(doc(db, 'users', user.uid, 'cloudStateChunks', oldChunkId));
          } catch (error) {
            console.warn(`Could not delete old cloud chunk ${index}:`, error);
          }
        }
      }
    }
    if (state.currentUser?.uid === user.uid) {
      state.cloudUserStateReady = true;
      state.lastCloudSyncError = null;
      setCloudSyncIndicator('synced', 'Synced to Cloud');
      return true;
    }
    return false;
  } catch (err) {
    if (state.currentUser?.uid !== user.uid) return false;
    console.error('Firestore push error:', err);
    const detail = err instanceof Error ? err.message : String(err);
    const code = err && typeof err.code === 'string' ? `${err.code}: ` : '';
    const errorMessage = `${code}${detail}`;
    setCloudSyncIndicator('error', 'Sync Error', errorMessage);
    if (state.lastCloudSyncError !== errorMessage) {
      showToast(`Cloud sync failed: ${errorMessage}`, 'error');
      state.lastCloudSyncError = errorMessage;
    }
    return false;
  }
}

function scheduleCloudSync() {
  if (!state.currentUser || !state.cloudUserStateReady || state.isApplyingCloudSnapshot) return;
  setCloudSyncIndicator('syncing', 'Syncing...');
  if (state.cloudSyncTimer) clearTimeout(state.cloudSyncTimer);
  state.cloudSyncTimer = setTimeout(() => {
    pushCurrentStateToFirestore();
  }, 300);
}

function applyCloudPayloadToState(data) {
  state.isApplyingCloudSnapshot = true;
  try {
    if (Array.isArray(data.decks)) {
      state.decks = data.decks.length > 0 ? data.decks.map(normalizeDeck) : buildInitialDeckslots();
      state.activeDeckId = data.activeDeckId && state.decks.some(d => d.id === data.activeDeckId)
        ? data.activeDeckId
        : state.decks.id;
    }
    if (Array.isArray(data.deckFolders)) {
      state.deckFolders = normalizeDeckFolders(data.deckFolders);
    }
    state.decks = state.decks.map(deck => normalizeDeckFolderMemberships(deck, state.deckFolders));
    if (Array.isArray(data.formats) && data.formats.length > 0) {
      state.formats = data.formats.map(normalizeFormat);
      state.activeFormatId = data.activeFormatId && data.formats.some(f => f.id === data.activeFormatId)
        ? data.activeFormatId
        : 'ouroboros';
      state.selectedFormatEditorId = state.activeFormatId;
    }
    if (Array.isArray(data.customCardPool)) {
      state.customCardPool = data.customCardPool;
    }
    if (data.customCardVersions && typeof data.customCardVersions === 'object' && !Array.isArray(data.customCardVersions)) {
      state.customCardVersions = data.customCardVersions;
    }
    if (Array.isArray(data.bookmarkedCards)) {
      state.bookmarkedCards = data.bookmarkedCards;
    }
    if (data.preferredVersions && typeof data.preferredVersions === 'object') {
      state.preferredVersions = data.preferredVersions;
    }
    if (data.orientationMetronSettings && typeof data.orientationMetronSettings === 'object' && !Array.isArray(data.orientationMetronSettings)) {
      state.orientationMetronSettings = data.orientationMetronSettings;
    }
    if (data.recordPointConfig && typeof data.recordPointConfig === 'object' && !Array.isArray(data.recordPointConfig)) {
      state.recordPointConfig = normalizeRecordPointConfig(data.recordPointConfig);
    }
    saveLocalCacheOnly();
    syncAllViews();
  } finally {
    state.isApplyingCloudSnapshot = false;
  }
}

function formatCloudNetworkError(err, stage = '') {
  const detail = err instanceof Error ? err.message : String(err);
  const code = err && typeof err.code === 'string' ? err.code : '';
  if (stage === 'decompressing cloud-state data') {
    const name = err instanceof Error ? err.name : 'Error';
    return `Saved cloud-state bytes were received, but gzip decompression failed (${name}: ${detail}).`;
  }
  if (
    code === 'unavailable' ||
    code === 'deadline-exceeded' ||
    /failed to fetch|network error|fetch failed|offline/i.test(detail)
  ) {
    return 'Network request failed. Check your internet connection, firewall, VPN, ad blocker, or browser privacy extension, then refresh or sign in again.';
  }
  if (code === 'permission-denied') {
    return 'Firestore denied this account access. Check the Firebase Firestore rules and confirm this account is allowed to read users/{uid}.';
  }
  return detail;
}

async function getDocWithRetry(ref, attempts = 3) {
  let lastError;
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      return await getDoc(ref);
    } catch (error) {
      lastError = error;
      const code = error && typeof error.code === 'string' ? error.code : '';
      const detail = error instanceof Error ? error.message : String(error);
      const retryable = code === 'unavailable' ||
        code === 'deadline-exceeded' ||
        /failed to fetch|network error|fetch failed/i.test(detail);
      if (!retryable || attempt === attempts) throw error;
      await new Promise(resolve => setTimeout(resolve, 500 * attempt));
    }
  }
  throw lastError;
}

async function loadSharedFormatSettings(user) {
  const sharedFormatRef = doc(db, 'sharedFormats', 'ouroboros');
  try {
    const sharedFormatSnap = await getDocWithRetry(sharedFormatRef);
    if (state.currentUser?.uid !== user.uid || !sharedFormatSnap.exists()) return;
    const sharedData = sharedFormatSnap.data();
    const sharedFormat = sharedData.format;
    if (sharedFormat && sharedFormat.id === 'ouroboros') {
      const needsManualPointMigration =
        !(Number(sharedFormat.manualPointScaleVersion) >= OUROBOROS_MANUAL_POINT_SCALE_VERSION);
      const normalizedSharedFormat = normalizeFormat(sharedFormat);
      const formatIdx = state.formats.findIndex(format => format.id === 'ouroboros');
      if (formatIdx === -1) state.formats.unshift(normalizedSharedFormat);
      else state.formats[formatIdx] = normalizedSharedFormat;
      saveLocalCacheOnly();
      syncAllViews();
      if (needsManualPointMigration && isAdministrator()) {
        try {
          await publishSharedFormat(normalizedSharedFormat);
        } catch (error) {
          console.error('Ouroboros manual point migration could not be published:', error);
          showToast(`Could not publish updated Ouroboros point values: ${error.message}`, 'error');
        }
      }
    }
    const sharedSettings = sharedData.orientationMetronSettings;
    if (sharedSettings && typeof sharedSettings === 'object' && !Array.isArray(sharedSettings)) {
      state.orientationMetronSettings = sharedSettings;
      saveLocalCacheOnly();
      syncAllViews();
    }
    if (sharedData.recordPointConfig && typeof sharedData.recordPointConfig === 'object') {
      state.recordPointConfig = normalizeRecordPointConfig(sharedData.recordPointConfig);
      saveLocalCacheOnly();
      syncAllViews();
    }
  } catch (error) {
    if (state.currentUser?.uid !== user.uid) return;
    console.error('Shared Ouroboros format could not be loaded:', error);
    showToast('Ouroboros shared settings are unavailable; check Firestore read rules.', 'error');
  }
}

async function handleUserSignedIn(user) {
  state.currentUser = user;
  state.cloudUserStateReady = false;
  state.lastCloudSyncError = null;
  state.cloudRecovery = { uid: user.uid, backupAvailable: false, backupDownloaded: false };
  setCloudRecoveryControlsVisible(false);
  loadDeckStateFromStorage(getUserDeckStorageKey(user.uid));
  syncAllViews();
  document.getElementById('authSignedOutBar').classList.add('hidden');
  document.getElementById('authSignedInBar').classList.remove('hidden');
  document.getElementById('signOutBtn').classList.toggle('hidden', state.activePage !== 'home');
  const username = (user.displayName || user.email?.split('@') || 'Player').trim();
  setCloudSyncIndicator('syncing', 'Loading Cloud...');
  let cloudLoadStage = 'checking account profile';

  try {
    if (!user.displayName) {
      cloudLoadStage = 'updating Firebase account profile';
      await updateProfile(user, { displayName: username });
    }
    if (state.currentUser?.uid !== user.uid) return;
    state.currentUser = user;
    document.getElementById('authUserLabel').textContent = `${username}${isAdministrator() ? ' · Admin' : ''}`;
    syncAllViews();
    const userRef = doc(db, 'users', user.uid);
    cloudLoadStage = 'reading your Firestore profile document';
    const snap = await getDocWithRetry(userRef);
    if (state.currentUser?.uid !== user.uid) return;
    if (snap.exists()) {
      cloudLoadStage = 'unpacking your saved cloud state';
      const cloudData = await decodeCloudState(snap.data(), user.uid, stage => {
        cloudLoadStage = stage;
      });
      if (state.currentUser?.uid !== user.uid) return;
      applyCloudPayloadToState(cloudData);
    }
    cloudLoadStage = 'loading the shared format';
    await loadSharedFormatSettings(user);
    if (state.currentUser?.uid !== user.uid) return;
    state.cloudUserStateReady = true;
    saveLocalCacheOnly();
    cloudLoadStage = 'starting cloud sync';
    await pushCurrentStateToFirestore();
  } catch (err) {
    if (state.currentUser?.uid !== user.uid) return;
    if (!state.cloudUserStateReady) await loadSharedFormatSettings(user);
    if (state.currentUser?.uid !== user.uid) return;
    console.error(`Cloud profile load failed during ${cloudLoadStage}:`, err);
    const detail = formatCloudNetworkError(err, cloudLoadStage);
    setCloudSyncIndicator('error', 'Cloud Load Error', detail);
    if (cloudLoadStage === 'decompressing cloud-state data') {
      state.cloudRecovery.backupAvailable = true;
      setCloudRecoveryControlsVisible(true);
    }
    showToast(`Cloud load failed while ${cloudLoadStage}: ${detail}`, 'error');
  }
}

function handleUserSignedOut() {
  state.currentUser = null;
  state.cloudUserStateReady = true;
  state.lastCloudSyncError = null;
  state.cloudRecovery = { uid: null, backupAvailable: false, backupDownloaded: false };
  setCloudRecoveryControlsVisible(false);
  if (state.cloudSyncTimer) clearTimeout(state.cloudSyncTimer);
  loadDeckStateFromStorage(STORAGE_DECKS_KEY);
  document.getElementById('authSignedInBar').classList.add('hidden');
  document.getElementById('authSignedOutBar').classList.remove('hidden');
  syncAllViews();
}

// =========================================================================
// 6. PUBLIC SHAREABLE DECKS (?uid=<uid>&deck=<shareId>) & CLONING
// =========================================================================
function buildShareUrl(ownerUid, shareId) {
  const base = `${window.location.origin}${window.location.pathname}`;
  return `${base}?uid=${encodeURIComponent(ownerUid)}&deck=${encodeURIComponent(shareId)}`;
}

async function publishActiveDeckToCloud() {
  if (!state.currentUser) return null;
  const deck = getActiveDeck();
  if (!deck) return null;

  const shareId = deck.shareId || `${state.currentUser.uid.slice(0, 8)}_${deck.id.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  deck.shareId = shareId;
  deck.isPublic = true;

  const activeFmt = getActiveFormat();
  const shareRef = doc(db, 'publicDecks', shareId);
  await setDoc(shareRef, {
    ownerUid: state.currentUser.uid,
    ownerName: state.currentUser.displayName || state.currentUser.email || 'Eclectica Planeswalker',
    deckName: deck.name,
    formatSnapshot: JSON.parse(JSON.stringify(activeFmt)),
    cards: JSON.parse(JSON.stringify(deck.cards)),
    updatedAt: serverTimestamp()
  });

  saveAllStateToStorage();
  return buildShareUrl(state.currentUser.uid, shareId);
}

async function unpublishActiveDeckFromCloud() {
  if (!state.currentUser) return;
  const deck = getActiveDeck();
  if (!deck || !deck.shareId) return;

  try {
    await deleteDoc(doc(db, 'publicDecks', deck.shareId));
  } catch (e) { console.warn(e); }

  deck.isPublic = false;
  saveAllStateToStorage();
}

async function checkAndLoadSharedDeckFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const sharedDeckId = params.get('deck');
  if (!sharedDeckId) return false;

  try {
    const snap = await getDoc(doc(db, 'publicDecks', sharedDeckId));
    if (!snap.exists()) {
      showToast('Shared deck link not found or was made private.', 'error');
      return false;
    }
    const data = snap.data();
    state.sharedViewData = {
      shareId: sharedDeckId,
      ownerUid: data.ownerUid || '',
      ownerName: data.ownerName || 'Eclectica Builder',
      deckName: data.deckName || 'Shared Deck',
      formatSnapshot: data.formatSnapshot || getActiveFormat(),
      cards: Array.isArray(data.cards) ? data.cards : []
    };

    document.getElementById('sharedDeckBanner').classList.remove('hidden');
    document.getElementById('sharedBannerDeckTitle').textContent = state.sharedViewData.deckName;
    const cardTotal = state.sharedViewData.cards.reduce((s, c) => s + (c.quantity || 1), 0);
    document.getElementById('sharedBannerMeta').textContent = `Published by ${state.sharedViewData.ownerName} · ${cardTotal} cards · Format: ${state.sharedViewData.formatSnapshot.name || 'Ouroboros'}`;

    switchTopPage('studio');
    renderDeckWorkspace();
    return true;
  } catch (err) {
    console.error('Failed to load shared deck:', err);
    showToast('Could not load shared deck from cloud.', 'error');
    return false;
  }
}

// =========================================================================
Object.assign(window, {
  initializeApp, getAuth, onAuthStateChanged, signInWithEmailAndPassword,
  createUserWithEmailAndPassword, updateProfile, sendPasswordResetEmail,
  GoogleAuthProvider, signInWithPopup, signOut, getFirestore, doc, getDoc,
  setDoc, deleteDoc, deleteField, serverTimestamp, firebaseConfig, firebaseApp,
  auth, db, googleProvider, STORAGE_DECKS_KEY, CLOUD_STATE_ENCODING,
  OUROBOROS_MANUAL_POINT_SCALE_VERSION, STORAGE_FORMATS_KEY,
  STORAGE_ORIENTATION_METRON_KEY, STORAGE_RECORD_POINT_CONFIG_KEY,
  STORAGE_THEME_KEY, STORAGE_CUSTOM_CARDS_KEY, STORAGE_CUSTOM_CARD_VERSIONS_KEY,
  STORAGE_PREFERRED_VERSIONS_KEY, STORAGE_BOOKMARKS_KEY, IDB_NAME, IDB_STORE,
  readUtf8ResponseText, readUtf8ResponseJson, ADMIN_EMAILS, DECK_ZONES,
  ARCHIVE_ZONE_IDS, DEFAULT_GAME_RECORD_VALUES, createDefaultRecordPointConfig,
  normalizeRecordPointConfig, migrateOuroborosManualPointValues,
  readThemePreference, resolveCardRecordValue, resolveCardPointsValue,
  isAdministrator, publishSharedFormat, publishOrientationMetronSettings,
  publishRecordPointConfig, getCardZone, getDeckZoneCards, normalizeDeck,
  normalizeDeckFolder, normalizeDeckFolders, normalizeDeckFolderMemberships,
  getFeaturedCardKey, getDeckFeatureCard, getDeckSampleFeatureCards,
  removeDeckFeatureCard, toggleDeckExemplarFeature, toggleDeckSampleFeature,
  openCardCacheDb, idbGetDataset, idbSetDataset, copyTextSafely,
  getGameLogoUrl, ALL_SUPPORTED_GAMES, SUPPORTED_GAME_COUNT, HOME_FAN_CARD_COUNT,
  GAME_ORIENTATION_PARTICULARITIES, createDefaultOrientationMetronSettings,
  getEffectiveOrientationMetronSettings, makeOrientationToken, parseOrientationToken,
  getAllSupportedOrientations, inferCardOrientationsForGame,
  classifyMetronProducer, extractCardAccessibilityRequirements,
  orientationSatisfiesRequirement, evaluateCardInclusionAndPlayability,
  evaluateDeckOrientationsAndMetrons, TO_BE_SUPPORTED_SUBCATEGORIES,
  PROPER_GAMEBREAKERS, state, setCloudSyncIndicator,
  setCloudRecoveryControlsVisible, applyTheme, encodeCloudState, decodeCloudState,
  pushCurrentStateToFirestore, downloadCloudProfileBackup,
  restoreLocalStateToCloud, scheduleCloudSync, applyCloudPayloadToState,
  formatCloudNetworkError, getDocWithRetry, loadSharedFormatSettings,
  handleUserSignedIn, handleUserSignedOut, buildShareUrl,
  publishActiveDeckToCloud, unpublishActiveDeckFromCloud,
  checkAndLoadSharedDeckFromUrl
});
