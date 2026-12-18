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

function normalizeOrientationSelectionList(list) {
  if (!Array.isArray(list)) return [];
  const seen = new Set();
  const out = [];
  list.forEach(item => {
    if (typeof item === 'string' && item.trim()) {
      const key = item.trim();
      if (!seen.has(key)) {
        seen.add(key);
        out.push(key);
      }
    } else if (item && typeof item.key === 'string' && item.key.trim()) {
      const key = item.key.trim();
      if (!seen.has(key)) {
        seen.add(key);
        out.push(key);
      }
    }
  });
  return out;
}

function normalizeDeck(deck) {
  const { folderId: legacyFolderId, ...deckData } = deck;
  const cards = (Array.isArray(deck.cards) ? deck.cards : []).map(card => {
    const normalized = {
      ...card,
      quantity: Math.max(1, Math.ceil(Number(card.quantity) || 1)),
      deckZone: getCardZone(card)
    };
    if (Array.isArray(card.versions) && card.versions.some(Array.isArray)) {
      const selected = card.versions[Number(card.selectedVersionIdx) || 0];
      const selectedVersion = Array.isArray(selected) ? selected.flat(Infinity)[0] : selected;
      const seen = new Set();
      normalized.versions = card.versions.flat(Infinity).filter(version => {
        const key = JSON.stringify(version);
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
      const selectedKey = JSON.stringify(selectedVersion);
      normalized.selectedVersionIdx = Math.max(0, normalized.versions.findIndex(version => JSON.stringify(version) === selectedKey));
    }
    return normalized;
  });
  const validFeatureKeys = new Set(cards.map(getFeaturedCardKey));
  const exemplarFeatureId = validFeatureKeys.has(deck.exemplarFeatureId) ? deck.exemplarFeatureId : null;
  const savedSampleFeatureIds = Array.isArray(deck.sampleFeatureCardIds)
    ? deck.sampleFeatureCardIds
    : (Array.isArray(deck.featuredCardIds) ? deck.featuredCardIds : []);
  const primaryOrientations = normalizeOrientationSelectionList(deck.primaryOrientations);
  const primarySet = new Set(primaryOrientations);
  const secondaryOrientations = normalizeOrientationSelectionList(deck.secondaryOrientations)
    .filter(key => !primarySet.has(key));
  return {
    ...deckData,
    cards,
    primaryOrientations,
    secondaryOrientations,
    folderIds: Array.from(new Set(
      Array.isArray(deck.folderIds)
        ? deck.folderIds.filter(id => typeof id === 'string')
        : (typeof legacyFolderId === 'string' && legacyFolderId ? [legacyFolderId] : [])
    )),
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
  { id: 'CONQUEST', label: 'CONQUEST', fullName: 'Warhammer 40,000: Conquest', badgeStyle: 'background:#7f1d1d;color:#ffffff;border-color:#fca5a5;', pillStyle: 'background:rgba(127,29,29,0.24);color:#fecaca;border-color:rgba(248,113,113,0.45);', accentHex: '#991b1b', isDigitalOnly: false, startingDeckSize: 50 },
  { id: 'WARPFORGE', label: 'WARPFORGE', fullName: 'Warhammer 40,000: Warpforge', badgeStyle: 'background:#7c2d12;color:#ffffff;border-color:#fdba74;', pillStyle: 'background:rgba(124,45,18,0.24);color:#fed7aa;border-color:rgba(251,146,60,0.45);', accentHex: '#c2410c', isDigitalOnly: true, logoUrl: 'https://cdn.cloudflare.steamstatic.com/steam/apps/1985170/logo.png', startingDeckSize: 30 },
  { id: 'CUSTOM', label: 'Custom', fullName: 'Custom Card Pool', badgeStyle: 'background:#fde047;color:#040812;border-color:#fef9c3;', pillStyle: 'background:rgba(253,224,71,0.22);color:#fef08a;border-color:rgba(253,224,71,0.45);', accentHex: '#fde047', isDigitalOnly: false }
];
const SUPPORTED_GAME_COUNT = ALL_SUPPORTED_GAMES.filter(game => game.id !== 'CUSTOM').length;
const HOME_FAN_CARD_COUNT = Math.max(0, SUPPORTED_GAME_COUNT - 1);

// =========================================================================
// 2. ORIENTATIONS, EFFECT-GESTALTS, & METRON ARCHITECTURE (ALL 15 GAMES)
// =========================================================================
const EFFECT_GESTALT_AXES = [
  'EG_Combatant_Removal',
  'EG_NonCombatant_Removal',
  'EG_Direct_Damage',
  'EG_Negation_Control',
  'EG_Draw_Selection',
  'EG_Tutoring',
  'EG_Metron_Acceleration',
  'EG_Recursion',
  'EG_Tempo_Displacement',
  'EG_Hand_Archive_Disruption',
  'EG_Tax_Restriction',
  'EG_Stat_Modification',
  'EG_Token_Generation',
  'EG_Vitality_Protection'
];

const NORMALIZED_ORIENTATION_MATRIX_DATA = `
NET_HB|ANR::Haas-Bioroid|01011111011001
NET_JIN|ANR::Jinteki|11110000110000
NET_NBN|ANR::NBN|01001000101000
NET_WEY|ANR::Weyland Consortium|11100110001100
NET_ANA|ANR::Anarch|11000001010100
NET_CRI|ANR::Criminal|00000010100000
NET_SHA|ANR::Shaper|00011110000101
ARK_GRD|AHC::Guardian|11100000001101
ARK_SKR|AHC::Seeker|01001110100100
ARK_ROG|AHC::Rogue|10001010100100
ARK_MYS|AHC::Mystic|11110001111001
ARK_SUR|AHC::Survivor|01010011101101
CHO_OW|CHAOTIC::OverWorld|11011110001101
CHO_UW|CHAOTIC::UnderWorld|11100001010100
CHO_MIP|CHAOTIC::Mipedian|10010000100100
CHO_DAN|CHAOTIC::Danian|01000111001100
FAB_WAR|FAB::Warrior|11000000000100
FAB_BRU|FAB::Brute|10000000000100
FAB_GRD|FAB::Guardian|11000000111101
FAB_NIN|FAB::Ninja|10001000100100
FAB_MEC|FAB::Mechanologist|01000110000110
FAB_RAN|FAB::Ranger|00001100000100
FAB_RUN|FAB::Runeblade|00100100000110
FAB_WIZ|FAB::Wizard|00110000000000
GWN_NR|GWENT::Northern Realms|01001100000111
GWN_NG|GWENT::Nilfgaard|10011100111000
GWN_MO|GWENT::Monsters|11000001000110
GWN_ST|GWENT::Scoia'tael|00110100101110
GWN_SK|GWENT::Skellige|11101001000001
GWN_SY|GWENT::Syndicate|11000010000110
HS_DH|HS::Demon Hunter|00101000000010
HS_DRU|HS::Druid|00000010000110
HS_HUN|HS::Hunter|00100100000100
HS_MAG|HS::Mage|10111000101000
HS_PAL|HS::Paladin|00000100001111
HS_PRI|HS::Priest|10000101001101
HS_ROG|HS::Rogue|00001010110000
HS_SHA|HS::Shaman|00100000100010
HS_WLK|HS::Warlock|11101001010000
HS_WAR|HS::Warrior|11000100000101
LOR_AMB|LOR::Amber|00000101000101
LOR_AMT|LOR::Amethyst|00011001101000
LOR_EME|LOR::Emerald|00010000111000
LOR_RUB|LOR::Ruby|11000000000100
LOR_SAP|LOR::Sapphire|01000110000101
LOR_STL|LOR::Steel|11100000000101
LTR_LED|LOTR::Leadership|00000011000100
LTR_TAC|LOTR::Tactics|10100100001100
LTR_SPI|LOTR::Spirit|01010001100101
LTR_LOR|LOTR::Lore|01001100111001
MTG_W|MTG::White|11000101101111
MTG_U|MTG::Blue|00011100111011
MTG_B|MTG::Black|10101101010110
MTG_R|MTG::Red|11100010000110
MTG_G|MTG::Green|01001111000111
MVC_AGG|MC::Aggression|10100110000100
MVC_JUS|MC::Justice|01011100111100
MVC_LDR|MC::Leadership|01001111000100
MVC_PRO|MC::Protection|00010000101101
POK_GRS|PKM::Grass|10000111000001
POK_FIR|PKM::Fire|10100010000000
POK_WAT|PKM::Water|01101010100001
POK_LGT|PKM::Lightning|00100010100000
POK_PSY|PKM::Psychic|10111011101000
POK_FGT|PKM::Fighting|10000000000100
POK_DRK|PKM::Darkness|11010011011000
POK_MTL|PKM::Metal|00000110001101
SWU_HER|SWU::Heroism|00000100000111
SWU_VIL|SWU::Villainy|10100011010010
SWU_VIG|SWU::Vigilance|11011001001001
SWU_CMD|SWU::Command|00000110000110
SWU_AGG|SWU::Aggression|11100000100100
SWU_CUN|SWU::Cunning|00011000111000
WHC_SM|CONQUEST::Space Marines|11000100000101
WHC_AM|CONQUEST::Astra Militarum|00001010000110
WHC_ORK|CONQUEST::Orks|11100000000110
WHC_CHA|CONQUEST::Chaos|11100001010010
WHC_DE|CONQUEST::Dark Eldar|10010001111000
WHC_ELD|CONQUEST::Eldar|00011010101000
WHC_TAU|CONQUEST::Tau|00100100100101
WHW_UM|WARPFORGE::Ultramarines|11000100001101
WHW_GO|WARPFORGE::Goff Orks|11100000000110
WHW_BL|WARPFORGE::Black Legion|11100001010000
WHW_SH|WARPFORGE::Saim-Hann|00011000100000
WHW_HFL|WARPFORGE::Hive Fleet Leviathan|00000011000110
WHW_SD|WARPFORGE::Sautekh Dynasty|10000011001001
WHW_TE|WARPFORGE::T'au Empire|00111100000010
WHW_AS|WARPFORGE::Adepta Sororitas|00000000001101
YGO_DRK|YGO::DARK|11111101011010
YGO_LGT|YGO::LIGHT|11010101001001
YGO_EAR|YGO::EARTH|11010100011110
YGO_WAT|YGO::WATER|11000100110001
YGO_FIR|YGO::FIRE|11100100000000
YGO_WND|YGO::WIND|11010100100000
`.trim();

const NORMALIZED_ORIENTATION_MATRIX = Object.freeze(
  NORMALIZED_ORIENTATION_MATRIX_DATA.split(/\r?\n/).map(line => {
    const [id, key, vector, ...extra] = line.split('|');
    if (!id || !key || extra.length > 0 || !new RegExp(`^[01]{${EFFECT_GESTALT_AXES.length}}$`).test(vector || '')) {
      throw new Error(`Invalid normalized orientation matrix row: ${line}`);
    }
    const separator = key.indexOf('::');
    if (separator < 1 || separator === key.length - 2) {
      throw new Error(`Invalid normalized orientation matrix key: ${key}`);
    }
    const gameId = key.slice(0, separator);
    const name = key.slice(separator + 2);
    return Object.freeze({
      id,
      key,
      gameId,
      name,
      vector,
      normalizedAxes: Object.freeze(EFFECT_GESTALT_AXES.filter((axis, index) => vector[index] === '1'))
    });
  })
);

if (NORMALIZED_ORIENTATION_MATRIX.length !== 94) {
  throw new Error(`Expected 94 normalized orientation matrix rows; found ${NORMALIZED_ORIENTATION_MATRIX.length}.`);
}

const NORMALIZED_ORIENTATION_MATRIX_BY_GAME_AND_CODE = new Map();
const MATRIX_ORIENTATION_CODE_ALIASES = {
  LOTR: { LED: 'LEA' },
  WARPFORGE: { SH: 'ELD', HFL: 'TYR', SD: 'NEC', TE: 'TAU' }
};
NORMALIZED_ORIENTATION_MATRIX.forEach(row => {
  const code = row.id.slice(row.id.indexOf('_') + 1);
  const canonicalCode = MATRIX_ORIENTATION_CODE_ALIASES[row.gameId]?.[code] || code;
  NORMALIZED_ORIENTATION_MATRIX_BY_GAME_AND_CODE.set(`${row.gameId}::${canonicalCode}`, row);
});

// Each microcosmic orientation carries its <Normalized (N), Deviational (D), Orthogonal (O)>
// signature across the 14 Effect-Gestalt axes derived from ECG Game-Inventory.
function buildMorphSig(nAxes = [], dAxes = []) {
  const sig = {};
  const nSet = new Set(nAxes);
  const dSet = new Set(dAxes);
  EFFECT_GESTALT_AXES.forEach(axis => {
    if (nSet.has(axis)) sig[axis] = 'N';
    else if (dSet.has(axis)) sig[axis] = 'D';
    else sig[axis] = 'O';
  });
  return sig;
}

const SUPPORTED_GAME_ORIENTATION_SPECS = {
  MTG: {
    gameId: 'MTG',
    orientationSystemName: '5 Colors (+ Colorless)',
    usesMetrons: true,
    particularizesMetrons: true,
    hypermetronicMode: 'format_dependent',
    nativeTaxSummary: 'No native surcharge in Ouroboros; Commander-style color identity is format-dependent.',
    particularitiesSummary: '5 Colors (White, Blue, Black, Red, Green) + Colorless. Particularized mana metrons (WUBRG + C).',
    orientations: [
      { name: 'White', code: 'W', sig: buildMorphSig(['EG_Combatant_Removal', 'EG_NonCombatant_Removal', 'EG_Tutoring', 'EG_Tax_Restriction', 'EG_Stat_Modification', 'EG_Token_Generation', 'EG_Vitality_Protection'], ['EG_Direct_Damage', 'EG_Negation_Control', 'EG_Draw_Selection', 'EG_Metron_Acceleration', 'EG_Recursion', 'EG_Tempo_Displacement', 'EG_Hand_Archive_Disruption']) },
      { name: 'Blue', code: 'U', sig: buildMorphSig(['EG_Negation_Control', 'EG_Draw_Selection', 'EG_Tutoring', 'EG_Tempo_Displacement', 'EG_Hand_Archive_Disruption', 'EG_Vitality_Protection'], ['EG_Combatant_Removal', 'EG_NonCombatant_Removal', 'EG_Metron_Acceleration', 'EG_Recursion', 'EG_Tax_Restriction', 'EG_Stat_Modification', 'EG_Token_Generation']) },
      { name: 'Black', code: 'B', sig: buildMorphSig(['EG_Combatant_Removal', 'EG_Tutoring', 'EG_Recursion', 'EG_Hand_Archive_Disruption'], ['EG_NonCombatant_Removal', 'EG_Direct_Damage', 'EG_Negation_Control', 'EG_Draw_Selection', 'EG_Metron_Acceleration', 'EG_Tax_Restriction', 'EG_Stat_Modification', 'EG_Token_Generation', 'EG_Vitality_Protection']) },
      { name: 'Red', code: 'R', sig: buildMorphSig(['EG_Combatant_Removal', 'EG_NonCombatant_Removal', 'EG_Direct_Damage', 'EG_Metron_Acceleration', 'EG_Stat_Modification', 'EG_Token_Generation'], ['EG_Negation_Control', 'EG_Draw_Selection', 'EG_Tutoring', 'EG_Recursion', 'EG_Tempo_Displacement', 'EG_Hand_Archive_Disruption', 'EG_Tax_Restriction', 'EG_Vitality_Protection']) },
      { name: 'Green', code: 'G', sig: buildMorphSig(['EG_NonCombatant_Removal', 'EG_Tutoring', 'EG_Metron_Acceleration', 'EG_Stat_Modification', 'EG_Token_Generation', 'EG_Vitality_Protection'], ['EG_Combatant_Removal', 'EG_Draw_Selection', 'EG_Recursion', 'EG_Tempo_Displacement']) },
      { name: 'Colorless', code: 'C', sig: buildMorphSig(['EG_Metron_Acceleration'], ['EG_Combatant_Removal', 'EG_NonCombatant_Removal', 'EG_Draw_Selection', 'EG_Stat_Modification']) }
    ]
  },
  YGO: {
    gameId: 'YGO',
    orientationSystemName: '6 Attributes (+ DIVINE) × Monster Types',
    usesMetrons: false,
    particularizesMetrons: false,
    hypermetronicMode: 'open',
    nativeTaxSummary: 'Non-metron economy; open deckbuilding globally (archetype/summon locks exist only on card text).',
    particularitiesSummary: 'Attributes (including DIVINE) are orientation identities, not metron accessibilities. Approximate MtG parallels: LIGHT / White, WATER / Blue, DARK / Black, FIRE / Red, EARTH / Green, WIND / Colorless (not generic). Uses Special Summon / Tribute economy instead of metrons.',
    orientations: [
      { name: 'DARK', code: 'DARK', sig: buildMorphSig(['EG_Combatant_Removal', 'EG_NonCombatant_Removal', 'EG_Direct_Damage', 'EG_Negation_Control', 'EG_Draw_Selection', 'EG_Tutoring', 'EG_Recursion', 'EG_Hand_Archive_Disruption', 'EG_Tax_Restriction', 'EG_Token_Generation'], ['EG_Tempo_Displacement', 'EG_Stat_Modification', 'EG_Vitality_Protection']) },
      { name: 'LIGHT', code: 'LIGHT', sig: buildMorphSig(['EG_Combatant_Removal', 'EG_NonCombatant_Removal', 'EG_Negation_Control', 'EG_Tutoring', 'EG_Recursion', 'EG_Tax_Restriction', 'EG_Vitality_Protection'], ['EG_Direct_Damage', 'EG_Draw_Selection', 'EG_Tempo_Displacement', 'EG_Hand_Archive_Disruption', 'EG_Stat_Modification', 'EG_Token_Generation']) },
      { name: 'EARTH', code: 'EARTH', sig: buildMorphSig(['EG_Combatant_Removal', 'EG_NonCombatant_Removal', 'EG_Negation_Control', 'EG_Tutoring', 'EG_Hand_Archive_Disruption', 'EG_Tax_Restriction', 'EG_Stat_Modification', 'EG_Token_Generation'], ['EG_Direct_Damage', 'EG_Recursion', 'EG_Vitality_Protection']) },
      { name: 'WATER', code: 'WATER', sig: buildMorphSig(['EG_Combatant_Removal', 'EG_NonCombatant_Removal', 'EG_Tutoring', 'EG_Tempo_Displacement', 'EG_Hand_Archive_Disruption'], ['EG_Negation_Control', 'EG_Draw_Selection', 'EG_Recursion', 'EG_Tax_Restriction', 'EG_Stat_Modification', 'EG_Token_Generation', 'EG_Vitality_Protection']) },
      { name: 'FIRE', code: 'FIRE', sig: buildMorphSig(['EG_Combatant_Removal', 'EG_NonCombatant_Removal', 'EG_Direct_Damage', 'EG_Tutoring'], ['EG_Negation_Control', 'EG_Recursion', 'EG_Tax_Restriction', 'EG_Stat_Modification', 'EG_Token_Generation']) },
      { name: 'WIND', code: 'WIND', sig: buildMorphSig(['EG_Combatant_Removal', 'EG_NonCombatant_Removal', 'EG_Negation_Control', 'EG_Tutoring', 'EG_Tempo_Displacement'], ['EG_Recursion', 'EG_Hand_Archive_Disruption', 'EG_Tax_Restriction', 'EG_Stat_Modification', 'EG_Token_Generation']) }
    ]
  },
  PKM: {
    gameId: 'PKM',
    orientationSystemName: '11 Energy / Pokémon Types',
    usesMetrons: true,
    particularizesMetrons: true,
    hypermetronicMode: 'open',
    nativeTaxSummary: 'Open deckbuilding; Energy metrons are particularized by type (Colorless costs accept any Energy).',
    particularitiesSummary: 'Grass, Fire, Water, Lightning, Psychic, Fighting, Darkness, Metal, Fairy, Dragon, Colorless.',
    orientations: [
      { name: 'Grass', code: 'G', sig: buildMorphSig(['EG_Combatant_Removal', 'EG_Tutoring', 'EG_Metron_Acceleration', 'EG_Recursion', 'EG_Vitality_Protection'], ['EG_Draw_Selection', 'EG_Tempo_Displacement', 'EG_Tax_Restriction', 'EG_Stat_Modification']) },
      { name: 'Fire', code: 'R', sig: buildMorphSig(['EG_Combatant_Removal', 'EG_Direct_Damage', 'EG_Metron_Acceleration'], ['EG_Recursion', 'EG_Stat_Modification']) },
      { name: 'Water', code: 'W', sig: buildMorphSig(['EG_Combatant_Removal', 'EG_NonCombatant_Removal', 'EG_Draw_Selection', 'EG_Metron_Acceleration', 'EG_Tempo_Displacement', 'EG_Vitality_Protection'], ['EG_Direct_Damage', 'EG_Negation_Control', 'EG_Tutoring', 'EG_Hand_Archive_Disruption', 'EG_Tax_Restriction']) },
      { name: 'Lightning', code: 'L', sig: buildMorphSig(['EG_Combatant_Removal', 'EG_Metron_Acceleration', 'EG_Tempo_Displacement'], ['EG_Direct_Damage', 'EG_Negation_Control', 'EG_Draw_Selection']) },
      { name: 'Psychic', code: 'P', sig: buildMorphSig(['EG_Combatant_Removal', 'EG_Direct_Damage', 'EG_Negation_Control', 'EG_Draw_Selection', 'EG_Metron_Acceleration', 'EG_Recursion', 'EG_Tempo_Displacement', 'EG_Tax_Restriction'], ['EG_Vitality_Protection']) },
      { name: 'Fighting', code: 'F', sig: buildMorphSig(['EG_Combatant_Removal', 'EG_Stat_Modification'], ['EG_NonCombatant_Removal', 'EG_Metron_Acceleration']) },
      { name: 'Darkness', code: 'D', sig: buildMorphSig(['EG_Combatant_Removal', 'EG_NonCombatant_Removal', 'EG_Negation_Control', 'EG_Metron_Acceleration', 'EG_Recursion', 'EG_Hand_Archive_Disruption', 'EG_Tax_Restriction'], ['EG_Direct_Damage', 'EG_Tempo_Displacement']) },
      { name: 'Metal', code: 'M', sig: buildMorphSig(['EG_Combatant_Removal', 'EG_Metron_Acceleration', 'EG_Tax_Restriction', 'EG_Stat_Modification', 'EG_Vitality_Protection'], ['EG_NonCombatant_Removal', 'EG_Tutoring', 'EG_Recursion']) },
      { name: 'Dragon', code: 'N', sig: buildMorphSig(['EG_Combatant_Removal'], ['EG_Direct_Damage', 'EG_Metron_Acceleration']) },
      { name: 'Colorless', code: 'C', sig: buildMorphSig(['EG_Combatant_Removal', 'EG_Draw_Selection', 'EG_Tutoring'], ['EG_Hand_Archive_Disruption', 'EG_Vitality_Protection']) }
    ]
  },
  HS: {
    gameId: 'HS',
    orientationSystemName: '11 Hero Classes (+ Neutral)',
    usesMetrons: true,
    particularizesMetrons: false,
    hypermetronicMode: 'hard',
    nativeTaxSummary: 'Hard-hypermetronic Class restriction in native HS; unparticularized Mana Crystals.',
    particularitiesSummary: 'Death Knight, Demon Hunter, Druid, Hunter, Mage, Paladin, Priest, Rogue, Shaman, Warlock, Warrior, Neutral.',
    orientations: [
      { name: 'Death Knight', code: 'DK', sig: buildMorphSig(['EG_Recursion', 'EG_Token_Generation', 'EG_Vitality_Protection'], ['EG_Combatant_Removal', 'EG_Direct_Damage', 'EG_Tempo_Displacement']) },
      { name: 'Demon Hunter', code: 'DH', sig: buildMorphSig(['EG_Direct_Damage', 'EG_Draw_Selection', 'EG_Token_Generation'], ['EG_Combatant_Removal', 'EG_Tempo_Displacement', 'EG_Hand_Archive_Disruption', 'EG_Tax_Restriction']) },
      { name: 'Druid', code: 'DRU', sig: buildMorphSig(['EG_Metron_Acceleration', 'EG_Stat_Modification', 'EG_Token_Generation', 'EG_Vitality_Protection'], ['EG_Draw_Selection', 'EG_Hand_Archive_Disruption']) },
      { name: 'Hunter', code: 'HUN', sig: buildMorphSig(['EG_Direct_Damage', 'EG_Tutoring', 'EG_Stat_Modification'], ['EG_Negation_Control', 'EG_Token_Generation']) },
      { name: 'Mage', code: 'MAG', sig: buildMorphSig(['EG_Combatant_Removal', 'EG_Direct_Damage', 'EG_Negation_Control', 'EG_Draw_Selection', 'EG_Tempo_Displacement', 'EG_Tax_Restriction'], ['EG_Tutoring', 'EG_Metron_Acceleration']) },
      { name: 'Paladin', code: 'PAL', sig: buildMorphSig(['EG_Tutoring', 'EG_Tax_Restriction', 'EG_Stat_Modification', 'EG_Token_Generation', 'EG_Vitality_Protection'], ['EG_Combatant_Removal', 'EG_Negation_Control', 'EG_Recursion']) },
      { name: 'Priest', code: 'PRI', sig: buildMorphSig(['EG_Combatant_Removal', 'EG_Tutoring', 'EG_Recursion', 'EG_Tax_Restriction', 'EG_Stat_Modification', 'EG_Vitality_Protection'], ['EG_NonCombatant_Removal', 'EG_Draw_Selection', 'EG_Hand_Archive_Disruption']) },
      { name: 'Rogue', code: 'ROG', sig: buildMorphSig(['EG_NonCombatant_Removal', 'EG_Negation_Control', 'EG_Draw_Selection', 'EG_Metron_Acceleration', 'EG_Tempo_Displacement', 'EG_Hand_Archive_Disruption'], ['EG_Combatant_Removal', 'EG_Direct_Damage', 'EG_Tutoring', 'EG_Stat_Modification']) },
      { name: 'Shaman', code: 'SHA', sig: buildMorphSig(['EG_Direct_Damage', 'EG_Tempo_Displacement', 'EG_Token_Generation'], ['EG_Combatant_Removal', 'EG_NonCombatant_Removal', 'EG_Draw_Selection', 'EG_Tutoring', 'EG_Metron_Acceleration', 'EG_Recursion', 'EG_Tax_Restriction', 'EG_Stat_Modification', 'EG_Vitality_Protection']) },
      { name: 'Warlock', code: 'WARL', sig: buildMorphSig(['EG_Combatant_Removal', 'EG_NonCombatant_Removal', 'EG_Direct_Damage', 'EG_Draw_Selection', 'EG_Recursion', 'EG_Hand_Archive_Disruption'], ['EG_Metron_Acceleration', 'EG_Token_Generation', 'EG_Vitality_Protection']) },
      { name: 'Warrior', code: 'WARR', sig: buildMorphSig(['EG_Combatant_Removal', 'EG_NonCombatant_Removal', 'EG_Tutoring', 'EG_Stat_Modification', 'EG_Vitality_Protection'], []) },
      { name: 'Neutral', code: 'NEU', sig: buildMorphSig(['EG_NonCombatant_Removal'], ['EG_Draw_Selection', 'EG_Stat_Modification', 'EG_Vitality_Protection']) }
    ]
  },
  SWU: {
    gameId: 'SWU',
    orientationSystemName: '6 Aspects (Dualistic + Non-Dualistic)',
    usesMetrons: true,
    particularizesMetrons: false,
    hypermetronicMode: 'soft',
    nativeTaxSummary: 'Ambimetronic Aspects: +2 resource penalty per unpermitted Aspect on a card.',
    particularitiesSummary: 'Dualistic: Heroism, Villainy. Non-Dualistic: Vigilance, Command, Aggression, Cunning. Unparticularized resources.',
    orientations: [
      { name: 'Vigilance', code: 'VIG', sig: buildMorphSig(['EG_Combatant_Removal', 'EG_NonCombatant_Removal', 'EG_Negation_Control', 'EG_Draw_Selection', 'EG_Recursion', 'EG_Tax_Restriction', 'EG_Vitality_Protection'], ['EG_Direct_Damage', 'EG_Tutoring', 'EG_Tempo_Displacement', 'EG_Hand_Archive_Disruption', 'EG_Stat_Modification', 'EG_Token_Generation']) },
      { name: 'Command', code: 'CMD', sig: buildMorphSig(['EG_Tutoring', 'EG_Metron_Acceleration', 'EG_Stat_Modification', 'EG_Token_Generation'], ['EG_Combatant_Removal', 'EG_Negation_Control', 'EG_Recursion', 'EG_Tax_Restriction', 'EG_Vitality_Protection']) },
      { name: 'Aggression', code: 'AGG', sig: buildMorphSig(['EG_Combatant_Removal', 'EG_NonCombatant_Removal', 'EG_Direct_Damage', 'EG_Stat_Modification'], ['EG_Draw_Selection', 'EG_Tempo_Displacement', 'EG_Token_Generation']) },
      { name: 'Cunning', code: 'CUN', sig: buildMorphSig(['EG_Negation_Control', 'EG_Draw_Selection', 'EG_Tempo_Displacement', 'EG_Hand_Archive_Disruption', 'EG_Tax_Restriction'], ['EG_Combatant_Removal', 'EG_NonCombatant_Removal', 'EG_Direct_Damage', 'EG_Tutoring', 'EG_Metron_Acceleration', 'EG_Stat_Modification']) },
      { name: 'Heroism', code: 'HER', sig: buildMorphSig(['EG_Tutoring', 'EG_Stat_Modification', 'EG_Token_Generation', 'EG_Vitality_Protection'], ['EG_Draw_Selection', 'EG_Recursion']) },
      { name: 'Villainy', code: 'VIL', sig: buildMorphSig(['EG_Direct_Damage', 'EG_Recursion', 'EG_Hand_Archive_Disruption', 'EG_Token_Generation'], ['EG_Combatant_Removal', 'EG_Metron_Acceleration']) }
    ]
  },
  CHAOTIC: {
    gameId: 'CHAOTIC',
    orientationSystemName: '4 Tribes × 4 Elements',
    usesMetrons: true,
    particularizesMetrons: false,
    hypermetronicMode: 'soft',
    nativeTaxSummary: 'Tribe-loyalty penalties on mixed Tribes; Element-gated Attack/Mugic checks.',
    particularitiesSummary: 'Tribes: OverWorld, UnderWorld, Mipedian, Danian. Elements: Fire, Air, Earth, Water.',
    orientations: [
      { name: 'OverWorld', code: 'OW', sig: buildMorphSig(['EG_Combatant_Removal', 'EG_NonCombatant_Removal', 'EG_Negation_Control', 'EG_Draw_Selection', 'EG_Tutoring', 'EG_Metron_Acceleration', 'EG_Tax_Restriction', 'EG_Stat_Modification', 'EG_Vitality_Protection'], ['EG_Direct_Damage', 'EG_Recursion', 'EG_Tempo_Displacement']) },
      { name: 'UnderWorld', code: 'UW', sig: buildMorphSig(['EG_Combatant_Removal', 'EG_NonCombatant_Removal', 'EG_Direct_Damage', 'EG_Recursion', 'EG_Hand_Archive_Disruption', 'EG_Stat_Modification'], ['EG_Negation_Control', 'EG_Metron_Acceleration', 'EG_Tax_Restriction']) },
      { name: 'Mipedian', code: 'MIP', sig: buildMorphSig(['EG_Combatant_Removal', 'EG_Tempo_Displacement', 'EG_Stat_Modification'], ['EG_NonCombatant_Removal', 'EG_Negation_Control', 'EG_Draw_Selection', 'EG_Tutoring']) },
      { name: 'Danian', code: 'DAN', sig: buildMorphSig(['EG_Tutoring', 'EG_Metron_Acceleration', 'EG_Recursion', 'EG_Tax_Restriction', 'EG_Stat_Modification'], ['EG_Combatant_Removal', 'EG_NonCombatant_Removal', 'EG_Hand_Archive_Disruption', 'EG_Vitality_Protection']) },
      { name: 'Fire', code: 'FIRE', sig: buildMorphSig(['EG_Direct_Damage', 'EG_Stat_Modification'], []) },
      { name: 'Air', code: 'AIR', sig: buildMorphSig(['EG_Tempo_Displacement', 'EG_Stat_Modification'], ['EG_Direct_Damage', 'EG_Draw_Selection']) },
      { name: 'Earth', code: 'EARTH', sig: buildMorphSig(['EG_Stat_Modification'], ['EG_Vitality_Protection']) },
      { name: 'Water', code: 'WATER', sig: buildMorphSig(['EG_Draw_Selection', 'EG_Stat_Modification', 'EG_Vitality_Protection'], ['EG_Direct_Damage', 'EG_Tempo_Displacement']) }
    ]
  },
  GWENT: {
    gameId: 'GWENT',
    orientationSystemName: '6 Factions (+ Neutral)',
    usesMetrons: false,
    particularizesMetrons: false,
    hypermetronicMode: 'hard',
    nativeTaxSummary: 'Hard Faction deck lock (1 Faction + Neutral) with Provision budget; Syndicate uses Coins.',
    particularitiesSummary: 'Northern Realms, Nilfgaard, Monsters, Scoia\'tael, Skellige, Syndicate, Neutral.',
    orientations: [
      { name: 'Northern Realms', code: 'NR', sig: buildMorphSig(['EG_NonCombatant_Removal', 'EG_Direct_Damage', 'EG_Draw_Selection', 'EG_Tutoring', 'EG_Stat_Modification', 'EG_Token_Generation', 'EG_Vitality_Protection'], ['EG_Combatant_Removal', 'EG_Metron_Acceleration']) },
      { name: 'Nilfgaard', code: 'NG', sig: buildMorphSig(['EG_Combatant_Removal', 'EG_NonCombatant_Removal', 'EG_Negation_Control', 'EG_Draw_Selection', 'EG_Tutoring', 'EG_Tempo_Displacement', 'EG_Hand_Archive_Disruption', 'EG_Tax_Restriction'], ['EG_Direct_Damage', 'EG_Recursion', 'EG_Stat_Modification', 'EG_Token_Generation']) },
      { name: 'Monsters', code: 'MO', sig: buildMorphSig(['EG_Combatant_Removal', 'EG_NonCombatant_Removal', 'EG_Recursion', 'EG_Stat_Modification', 'EG_Token_Generation'], ['EG_Tempo_Displacement', 'EG_Vitality_Protection']) },
      { name: 'Scoia\'tael', code: 'ST', sig: buildMorphSig(['EG_NonCombatant_Removal', 'EG_Direct_Damage', 'EG_Negation_Control', 'EG_Tutoring', 'EG_Tempo_Displacement', 'EG_Tax_Restriction', 'EG_Stat_Modification', 'EG_Token_Generation'], ['EG_Combatant_Removal', 'EG_Draw_Selection', 'EG_Vitality_Protection']) },
      { name: 'Skellige', code: 'SK', sig: buildMorphSig(['EG_Combatant_Removal', 'EG_NonCombatant_Removal', 'EG_Direct_Damage', 'EG_Draw_Selection', 'EG_Recursion', 'EG_Vitality_Protection'], ['EG_Tutoring', 'EG_Hand_Archive_Disruption', 'EG_Stat_Modification', 'EG_Token_Generation']) },
      { name: 'Syndicate', code: 'SY', sig: buildMorphSig(['EG_Combatant_Removal', 'EG_NonCombatant_Removal', 'EG_Metron_Acceleration', 'EG_Stat_Modification', 'EG_Token_Generation'], ['EG_Direct_Damage', 'EG_Negation_Control', 'EG_Draw_Selection', 'EG_Tutoring', 'EG_Tax_Restriction']) }
    ]
  },
  LOR: {
    gameId: 'LOR',
    orientationSystemName: '6 Inks',
    usesMetrons: true,
    particularizesMetrons: false,
    hypermetronicMode: 'hard',
    nativeTaxSummary: 'Hard 2-Ink maximum deckbuilding restriction; unparticularized Inkwell metrons.',
    particularitiesSummary: 'Amber, Amethyst, Emerald, Ruby, Sapphire, Steel.',
    orientations: [
      { name: 'Amber', code: 'AMB', sig: buildMorphSig(['EG_Tutoring', 'EG_Recursion', 'EG_Stat_Modification', 'EG_Vitality_Protection'], ['EG_Metron_Acceleration', 'EG_Tax_Restriction']) },
      { name: 'Amethyst', code: 'AME', sig: buildMorphSig(['EG_Negation_Control', 'EG_Draw_Selection', 'EG_Recursion', 'EG_Tempo_Displacement', 'EG_Tax_Restriction'], ['EG_Combatant_Removal', 'EG_Tutoring', 'EG_Stat_Modification', 'EG_Vitality_Protection']) },
      { name: 'Emerald', code: 'EME', sig: buildMorphSig(['EG_Negation_Control', 'EG_Tempo_Displacement', 'EG_Hand_Archive_Disruption', 'EG_Tax_Restriction'], ['EG_Combatant_Removal', 'EG_NonCombatant_Removal', 'EG_Recursion', 'EG_Stat_Modification']) },
      { name: 'Ruby', code: 'RUB', sig: buildMorphSig(['EG_Combatant_Removal', 'EG_NonCombatant_Removal', 'EG_Stat_Modification'], ['EG_Direct_Damage', 'EG_Tempo_Displacement']) },
      { name: 'Sapphire', code: 'SAP', sig: buildMorphSig(['EG_Tutoring', 'EG_Metron_Acceleration', 'EG_Stat_Modification', 'EG_Vitality_Protection'], ['EG_Draw_Selection']) },
      { name: 'Steel', code: 'STL', sig: buildMorphSig(['EG_Combatant_Removal', 'EG_NonCombatant_Removal', 'EG_Direct_Damage', 'EG_Stat_Modification', 'EG_Vitality_Protection'], ['EG_Negation_Control', 'EG_Draw_Selection', 'EG_Hand_Archive_Disruption']) }
    ]
  },
  ANR: {
    gameId: 'ANR',
    orientationSystemName: '7 Factions (+ Mini-Factions)',
    usesMetrons: true,
    particularizesMetrons: false,
    hypermetronicMode: 'hard',
    nativeTaxSummary: 'Hard Identity faction lock with Influence budget for cross-faction splashing.',
    particularitiesSummary: 'Corp: Haas-Bioroid, Jinteki, NBN, Weyland. Runner: Anarch, Criminal, Shaper (+ Mini-factions).',
    orientations: [
      { name: 'Haas-Bioroid', code: 'HB', sig: buildMorphSig(['EG_NonCombatant_Removal', 'EG_Negation_Control', 'EG_Draw_Selection', 'EG_Tutoring', 'EG_Metron_Acceleration', 'EG_Recursion', 'EG_Hand_Archive_Disruption', 'EG_Tax_Restriction', 'EG_Vitality_Protection'], ['EG_Combatant_Removal', 'EG_Direct_Damage', 'EG_Tempo_Displacement', 'EG_Stat_Modification']) },
      { name: 'Jinteki', code: 'JIN', sig: buildMorphSig(['EG_Combatant_Removal', 'EG_NonCombatant_Removal', 'EG_Direct_Damage', 'EG_Negation_Control', 'EG_Tempo_Displacement', 'EG_Hand_Archive_Disruption'], ['EG_Vitality_Protection']) },
      { name: 'NBN', code: 'NBN', sig: buildMorphSig(['EG_NonCombatant_Removal', 'EG_Draw_Selection', 'EG_Tempo_Displacement', 'EG_Tax_Restriction'], ['EG_Negation_Control', 'EG_Tutoring', 'EG_Metron_Acceleration']) },
      { name: 'Weyland Consortium', code: 'WEY', sig: buildMorphSig(['EG_Combatant_Removal', 'EG_NonCombatant_Removal', 'EG_Direct_Damage', 'EG_Tutoring', 'EG_Metron_Acceleration', 'EG_Tax_Restriction', 'EG_Stat_Modification'], ['EG_Hand_Archive_Disruption']) },
      { name: 'Anarch', code: 'ANA', sig: buildMorphSig(['EG_Combatant_Removal', 'EG_NonCombatant_Removal', 'EG_Recursion', 'EG_Hand_Archive_Disruption', 'EG_Stat_Modification'], ['EG_Direct_Damage', 'EG_Draw_Selection', 'EG_Metron_Acceleration']) },
      { name: 'Criminal', code: 'CRI', sig: buildMorphSig(['EG_Metron_Acceleration', 'EG_Tempo_Displacement'], ['EG_NonCombatant_Removal', 'EG_Negation_Control', 'EG_Draw_Selection', 'EG_Tutoring', 'EG_Tax_Restriction', 'EG_Stat_Modification', 'EG_Vitality_Protection']) },
      { name: 'Shaper', code: 'SHA', sig: buildMorphSig(['EG_Negation_Control', 'EG_Draw_Selection', 'EG_Tutoring', 'EG_Metron_Acceleration', 'EG_Stat_Modification', 'EG_Vitality_Protection'], ['EG_Recursion']) }
    ]
  },
  FAB: {
    gameId: 'FAB',
    orientationSystemName: 'Classes + Talents + 3-Color Pitch',
    usesMetrons: true,
    particularizesMetrons: true,
    hypermetronicMode: 'hard',
    nativeTaxSummary: 'Hard Hero Class/Talent lock + 3-color Pitch (Red=1, Yellow=2, Blue=3) metron segmentation.',
    particularitiesSummary: 'Classes (Warrior, Brute, Guardian, Ninja, Mechanologist, Ranger, Runeblade, Wizard, Illusionist, Assassin, Merchant) + Talents (Light, Shadow, Earth, Ice, Lightning).',
    orientations: [
      { name: 'Warrior', code: 'WAR', sig: buildMorphSig(['EG_Combatant_Removal', 'EG_NonCombatant_Removal', 'EG_Stat_Modification'], ['EG_Tutoring']) },
      { name: 'Brute', code: 'BRU', sig: buildMorphSig(['EG_Combatant_Removal', 'EG_Stat_Modification'], ['EG_NonCombatant_Removal']) },
      { name: 'Guardian', code: 'GUA', sig: buildMorphSig(['EG_Combatant_Removal', 'EG_NonCombatant_Removal', 'EG_Tempo_Displacement', 'EG_Hand_Archive_Disruption', 'EG_Tax_Restriction', 'EG_Vitality_Protection'], ['EG_Negation_Control']) },
      { name: 'Ninja', code: 'NIN', sig: buildMorphSig(['EG_Draw_Selection', 'EG_Tempo_Displacement', 'EG_Stat_Modification'], []) },
      { name: 'Mechanologist', code: 'MEC', sig: buildMorphSig(['EG_Tutoring', 'EG_Metron_Acceleration', 'EG_Token_Generation'], ['EG_NonCombatant_Removal', 'EG_Draw_Selection', 'EG_Recursion']) },
      { name: 'Ranger', code: 'RAN', sig: buildMorphSig(['EG_Draw_Selection', 'EG_Tutoring', 'EG_Stat_Modification'], ['EG_Direct_Damage']) },
      { name: 'Runeblade', code: 'RUN', sig: buildMorphSig(['EG_Direct_Damage', 'EG_Tutoring', 'EG_Token_Generation'], ['EG_Combatant_Removal', 'EG_Metron_Acceleration', 'EG_Stat_Modification']) },
      { name: 'Wizard', code: 'WIZ', sig: buildMorphSig(['EG_Direct_Damage', 'EG_Negation_Control'], ['EG_Combatant_Removal', 'EG_Draw_Selection', 'EG_Metron_Acceleration']) },
      { name: 'Illusionist', code: 'ILL', sig: buildMorphSig(['EG_Negation_Control', 'EG_Recursion', 'EG_Token_Generation', 'EG_Vitality_Protection'], ['EG_Tutoring', 'EG_Stat_Modification']) },
      { name: 'Assassin', code: 'ASS', sig: buildMorphSig(['EG_Combatant_Removal', 'EG_NonCombatant_Removal', 'EG_Hand_Archive_Disruption'], ['EG_Tempo_Displacement', 'EG_Tax_Restriction']) },
      { name: 'Light Talent', code: 'LGT', sig: buildMorphSig(['EG_Tax_Restriction', 'EG_Vitality_Protection'], []) },
      { name: 'Shadow Talent', code: 'SHD', sig: buildMorphSig(['EG_Recursion', 'EG_Hand_Archive_Disruption'], ['EG_Direct_Damage']) },
      { name: 'Ice Talent', code: 'ICE', sig: buildMorphSig(['EG_Negation_Control', 'EG_Tempo_Displacement', 'EG_Tax_Restriction'], ['EG_Hand_Archive_Disruption']) }
    ]
  },
  AHC: {
    gameId: 'AHC',
    orientationSystemName: '5 Investigator Classes (+ Neutral)',
    usesMetrons: true,
    particularizesMetrons: false,
    hypermetronicMode: 'hard',
    nativeTaxSummary: 'Hard Investigator class + secondary/level/trait deckbuilding restrictions.',
    particularitiesSummary: 'Guardian, Seeker, Rogue, Mystic, Survivor, Neutral. Unparticularized Resource tokens.',
    orientations: [
      { name: 'Guardian', code: 'GUA', sig: buildMorphSig(['EG_Combatant_Removal', 'EG_NonCombatant_Removal', 'EG_Direct_Damage', 'EG_Tax_Restriction', 'EG_Stat_Modification', 'EG_Vitality_Protection'], ['EG_Tutoring', 'EG_Metron_Acceleration']) },
      { name: 'Seeker', code: 'SEE', sig: buildMorphSig(['EG_Draw_Selection', 'EG_Tutoring', 'EG_Metron_Acceleration', 'EG_Stat_Modification'], ['EG_Combatant_Removal', 'EG_NonCombatant_Removal', 'EG_Direct_Damage', 'EG_Negation_Control', 'EG_Recursion', 'EG_Tempo_Displacement', 'EG_Hand_Archive_Disruption', 'EG_Vitality_Protection']) },
      { name: 'Rogue', code: 'ROG', sig: buildMorphSig(['EG_Combatant_Removal', 'EG_Draw_Selection', 'EG_Metron_Acceleration', 'EG_Tempo_Displacement', 'EG_Stat_Modification'], ['EG_Direct_Damage', 'EG_Tutoring']) },
      { name: 'Mystic', code: 'MYS', sig: buildMorphSig(['EG_Combatant_Removal', 'EG_NonCombatant_Removal', 'EG_Direct_Damage', 'EG_Negation_Control', 'EG_Hand_Archive_Disruption', 'EG_Tax_Restriction', 'EG_Vitality_Protection'], ['EG_Draw_Selection', 'EG_Tutoring', 'EG_Metron_Acceleration', 'EG_Recursion', 'EG_Tempo_Displacement', 'EG_Stat_Modification']) },
      { name: 'Survivor', code: 'SUR', sig: buildMorphSig(['EG_Recursion', 'EG_Tempo_Displacement', 'EG_Stat_Modification'], ['EG_Combatant_Removal', 'EG_NonCombatant_Removal', 'EG_Direct_Damage', 'EG_Negation_Control', 'EG_Draw_Selection', 'EG_Metron_Acceleration', 'EG_Tax_Restriction', 'EG_Vitality_Protection']) }
    ]
  },
  LOTR: {
    gameId: 'LOTR',
    orientationSystemName: '4 Spheres (+ Neutral)',
    usesMetrons: true,
    particularizesMetrons: true,
    hypermetronicMode: 'hero_sphere',
    nativeTaxSummary: 'Particularized by Hero Sphere: in-game payment requires a matching Hero unless smoothed.',
    particularitiesSummary: 'Leadership, Tactics, Spirit, Lore (+ Neutral).',
    orientations: [
      { name: 'Leadership', code: 'LEAD', sig: buildMorphSig(['EG_Metron_Acceleration', 'EG_Recursion', 'EG_Stat_Modification'], ['EG_Combatant_Removal', 'EG_Direct_Damage', 'EG_Draw_Selection', 'EG_Tutoring', 'EG_Vitality_Protection']) },
      { name: 'Tactics', code: 'TAC', sig: buildMorphSig(['EG_Combatant_Removal', 'EG_Direct_Damage', 'EG_Tutoring', 'EG_Tax_Restriction', 'EG_Stat_Modification'], ['EG_NonCombatant_Removal', 'EG_Tempo_Displacement', 'EG_Vitality_Protection']) },
      { name: 'Spirit', code: 'SPI', sig: buildMorphSig(['EG_NonCombatant_Removal', 'EG_Negation_Control', 'EG_Recursion', 'EG_Tempo_Displacement', 'EG_Stat_Modification', 'EG_Vitality_Protection'], ['EG_Draw_Selection', 'EG_Metron_Acceleration', 'EG_Hand_Archive_Disruption', 'EG_Tax_Restriction']) },
      { name: 'Lore', code: 'LOR', sig: buildMorphSig(['EG_NonCombatant_Removal', 'EG_Direct_Damage', 'EG_Draw_Selection', 'EG_Tutoring', 'EG_Tempo_Displacement', 'EG_Hand_Archive_Disruption', 'EG_Tax_Restriction', 'EG_Vitality_Protection'], ['EG_Combatant_Removal', 'EG_Negation_Control', 'EG_Metron_Acceleration', 'EG_Recursion', 'EG_Stat_Modification']) }
    ]
  },
  MC: {
    gameId: 'MC',
    orientationSystemName: '4 Aspects (+ Basic / Hero)',
    usesMetrons: true,
    particularizesMetrons: false,
    hypermetronicMode: 'hard',
    nativeTaxSummary: 'Hard Hero Identity + 1 Aspect deckbuilding restriction; unparticularized card-discard resources.',
    particularitiesSummary: 'Aggression, Justice, Leadership, Protection (+ Basic).',
    orientations: [
      { name: 'Aggression', code: 'AGG', sig: buildMorphSig(['EG_Combatant_Removal', 'EG_Direct_Damage', 'EG_Tutoring', 'EG_Metron_Acceleration', 'EG_Stat_Modification'], ['EG_NonCombatant_Removal', 'EG_Draw_Selection', 'EG_Recursion', 'EG_Tempo_Displacement']) },
      { name: 'Justice', code: 'JUS', sig: buildMorphSig(['EG_NonCombatant_Removal', 'EG_Draw_Selection', 'EG_Tutoring', 'EG_Tempo_Displacement', 'EG_Hand_Archive_Disruption', 'EG_Tax_Restriction', 'EG_Stat_Modification'], ['EG_Combatant_Removal', 'EG_Negation_Control', 'EG_Metron_Acceleration', 'EG_Recursion']) },
      { name: 'Leadership', code: 'LEA', sig: buildMorphSig(['EG_Draw_Selection', 'EG_Tutoring', 'EG_Metron_Acceleration', 'EG_Recursion', 'EG_Stat_Modification'], ['EG_Combatant_Removal', 'EG_NonCombatant_Removal', 'EG_Direct_Damage', 'EG_Negation_Control', 'EG_Tax_Restriction', 'EG_Vitality_Protection']) },
      { name: 'Protection', code: 'PRO', sig: buildMorphSig(['EG_Negation_Control', 'EG_Tempo_Displacement', 'EG_Tax_Restriction', 'EG_Stat_Modification', 'EG_Vitality_Protection'], ['EG_Combatant_Removal', 'EG_NonCombatant_Removal', 'EG_Direct_Damage', 'EG_Draw_Selection', 'EG_Tutoring', 'EG_Metron_Acceleration', 'EG_Recursion', 'EG_Hand_Archive_Disruption']) }
    ]
  },
  CONQUEST: {
    gameId: 'CONQUEST',
    orientationSystemName: '7 Factions (Allied Wheel)',
    usesMetrons: true,
    particularizesMetrons: false,
    hypermetronicMode: 'hard',
    nativeTaxSummary: 'Hard Warlord Faction + Allied Wheel wheel-adjacency restriction.',
    particularitiesSummary: 'Space Marines, Astra Militarum, Orks, Chaos, Dark Eldar, Eldar, Tau (+ Tyranids/Necrons).',
    orientations: [
      { name: 'Space Marines', code: 'SM', sig: buildMorphSig(['EG_Combatant_Removal', 'EG_NonCombatant_Removal', 'EG_Tutoring', 'EG_Stat_Modification', 'EG_Vitality_Protection'], ['EG_Direct_Damage', 'EG_Negation_Control', 'EG_Recursion', 'EG_Tax_Restriction']) },
      { name: 'Astra Militarum', code: 'AM', sig: buildMorphSig(['EG_Draw_Selection', 'EG_Metron_Acceleration', 'EG_Stat_Modification', 'EG_Token_Generation'], ['EG_Combatant_Removal', 'EG_Tutoring', 'EG_Vitality_Protection']) },
      { name: 'Orks', code: 'ORK', sig: buildMorphSig(['EG_Combatant_Removal', 'EG_NonCombatant_Removal', 'EG_Direct_Damage', 'EG_Stat_Modification', 'EG_Token_Generation'], []) },
      { name: 'Chaos', code: 'CHA', sig: buildMorphSig(['EG_Combatant_Removal', 'EG_NonCombatant_Removal', 'EG_Direct_Damage', 'EG_Recursion', 'EG_Hand_Archive_Disruption', 'EG_Token_Generation'], ['EG_Metron_Acceleration', 'EG_Stat_Modification']) },
      { name: 'Dark Eldar', code: 'DE', sig: buildMorphSig(['EG_Combatant_Removal', 'EG_Negation_Control', 'EG_Recursion', 'EG_Tempo_Displacement', 'EG_Hand_Archive_Disruption', 'EG_Tax_Restriction'], ['EG_Draw_Selection', 'EG_Token_Generation']) },
      { name: 'Eldar', code: 'ELD', sig: buildMorphSig(['EG_Negation_Control', 'EG_Draw_Selection', 'EG_Metron_Acceleration', 'EG_Tempo_Displacement', 'EG_Tax_Restriction'], ['EG_Combatant_Removal', 'EG_NonCombatant_Removal', 'EG_Tutoring', 'EG_Hand_Archive_Disruption', 'EG_Stat_Modification', 'EG_Vitality_Protection']) },
      { name: 'Tau', code: 'TAU', sig: buildMorphSig(['EG_Direct_Damage', 'EG_Tutoring', 'EG_Stat_Modification', 'EG_Vitality_Protection'], ['EG_Combatant_Removal', 'EG_NonCombatant_Removal', 'EG_Draw_Selection', 'EG_Metron_Acceleration', 'EG_Tempo_Displacement']) }
    ]
  },
  WARPFORGE: {
    gameId: 'WARPFORGE',
    orientationSystemName: 'Warlord Factions',
    usesMetrons: true,
    particularizesMetrons: false,
    hypermetronicMode: 'hard',
    nativeTaxSummary: 'Hard Warlord Faction lock; unparticularized Energy metrons.',
    particularitiesSummary: 'Ultramarines, Goff Orks, Black Legion, Saim-Hann Eldar, Hive Fleet Leviathan, Sautekh Dynasty, T\'au Empire, Adepta Sororitas, Astra Militarum, Genestealer Cults.',
    orientations: [
      { name: 'Ultramarines', code: 'UM', sig: buildMorphSig(['EG_Combatant_Removal', 'EG_NonCombatant_Removal', 'EG_Tutoring', 'EG_Tax_Restriction', 'EG_Stat_Modification', 'EG_Vitality_Protection'], ['EG_Direct_Damage', 'EG_Negation_Control', 'EG_Draw_Selection']) },
      { name: 'Goff Orks', code: 'ORK', sig: buildMorphSig(['EG_Combatant_Removal', 'EG_NonCombatant_Removal', 'EG_Direct_Damage', 'EG_Stat_Modification', 'EG_Token_Generation'], ['EG_Tempo_Displacement']) },
      { name: 'Black Legion', code: 'BL', sig: buildMorphSig(['EG_Combatant_Removal', 'EG_NonCombatant_Removal', 'EG_Direct_Damage', 'EG_Recursion', 'EG_Hand_Archive_Disruption'], ['EG_Stat_Modification']) },
      { name: 'Saim-Hann Eldar', code: 'ELD', sig: buildMorphSig(['EG_Negation_Control', 'EG_Draw_Selection', 'EG_Tempo_Displacement'], ['EG_Combatant_Removal', 'EG_Direct_Damage', 'EG_Hand_Archive_Disruption']) },
      { name: 'Hive Fleet Leviathan', code: 'TYR', sig: buildMorphSig(['EG_Metron_Acceleration', 'EG_Recursion', 'EG_Stat_Modification', 'EG_Token_Generation'], ['EG_Combatant_Removal']) },
      { name: 'Sautekh Dynasty', code: 'NEC', sig: buildMorphSig(['EG_Combatant_Removal', 'EG_Metron_Acceleration', 'EG_Recursion', 'EG_Tax_Restriction', 'EG_Vitality_Protection'], ['EG_NonCombatant_Removal', 'EG_Draw_Selection', 'EG_Token_Generation']) },
      { name: 'T\'au Empire', code: 'TAU', sig: buildMorphSig(['EG_Direct_Damage', 'EG_Negation_Control', 'EG_Draw_Selection', 'EG_Tutoring', 'EG_Token_Generation'], ['EG_Combatant_Removal', 'EG_NonCombatant_Removal', 'EG_Metron_Acceleration', 'EG_Tax_Restriction', 'EG_Stat_Modification', 'EG_Vitality_Protection']) },
      { name: 'Adepta Sororitas', code: 'AS', sig: buildMorphSig(['EG_Tax_Restriction', 'EG_Stat_Modification', 'EG_Vitality_Protection'], ['EG_Recursion']) },
      { name: 'Astra Militarum', code: 'AM', sig: buildMorphSig(['EG_Metron_Acceleration', 'EG_Token_Generation'], ['EG_Tutoring']) },
      { name: 'Genestealer Cults', code: 'GSC', sig: buildMorphSig(['EG_Draw_Selection', 'EG_Tutoring', 'EG_Tempo_Displacement', 'EG_Hand_Archive_Disruption'], []) }
    ]
  }
};

function getGameMetronicityDefaults(gameId) {
  const game = String(gameId || 'CUSTOM').toUpperCase();
  const spec = SUPPORTED_GAME_ORIENTATION_SPECS[game];
  const usesMetrons = Boolean(spec?.usesMetrons);
  const particularizedMetrons = Boolean(spec?.particularizesMetrons);
  let regime = 'nonmetronic';
  if (usesMetrons) {
    regime = particularizedMetrons ? 'isometronic-particularized' : 'isometronic-unparticularized';
  }
  if (game === 'MTG') regime = 'isometronic-particularized-format-dependent-hypermetronic';
  if (game === 'HS') regime = 'hypermetronic-hard-isometronic-unparticularized';
  if (game === 'SWU') regime = 'ambimetronic-surcharge-isometronic-unparticularized';
  if (game === 'RDI') regime = 'nonmetronic-hypermetronic-hard';
  if (['YGO', 'GWENT'].includes(game)) regime = 'nonmetronic-open';
  if (spec?.hypermetronicMode === 'hard') regime = usesMetrons
    ? `hypermetronic-hard-${particularizedMetrons ? 'isometronic-particularized' : 'isometronic-unparticularized'}`
    : 'nonmetronic-hypermetronic-hard';

  return {
    regime,
    isometronic: [],
    hypermetronic: [],
    ambimetronic: [],
    particularizedMetrons,
    taxes: game === 'SWU' ? [{ requirement: 'aspect', surcharge: 2, unit: 'generic metrons' }] : [],
    gateScope: spec?.hypermetronicMode === 'hard' ? 'both' : (game === 'RDI' ? 'archive_only' : 'play_only'),
    aggregationMode: 'conjunctive',
    effectOverrides: {},
    usesMetrons
  };
}

function normalizeCardMetronicity(card) {
  if (!card) return getGameMetronicityDefaults('CUSTOM');
  const defaults = getGameMetronicityDefaults(card.sourceGame);
  const saved = card.metronicity && typeof card.metronicity === 'object' ? card.metronicity : {};
  const list = key => Array.isArray(saved[key])
    ? saved[key]
    : (Array.isArray(card[key]) ? card[key] : defaults[key]);
  return {
    ...defaults,
    ...saved,
    isometronic: Array.from(new Set((list('isometronic') || []).filter(Boolean))),
    hypermetronic: Array.from(new Set((list('hypermetronic') || []).filter(Boolean))),
    ambimetronic: Array.from(new Set((list('ambimetronic') || []).filter(Boolean))),
    particularizedMetrons: saved.particularizedMetrons === undefined
      ? defaults.particularizedMetrons
      : Boolean(saved.particularizedMetrons),
    taxes: Array.isArray(saved.taxes) ? saved.taxes : defaults.taxes,
    gateScope: saved.gateScope || defaults.gateScope,
    aggregationMode: saved.aggregationMode || defaults.aggregationMode,
    effectOverrides: saved.effectOverrides && typeof saved.effectOverrides === 'object'
      ? saved.effectOverrides
      : {}
  };
}

function getAllCanonicalOrientations() {
  const list = [];
  Object.values(SUPPORTED_GAME_ORIENTATION_SPECS).forEach(spec => {
    spec.orientations.forEach(ori => {
      const key = `${spec.gameId}::${ori.name}`;
      const matrixRow = NORMALIZED_ORIENTATION_MATRIX.find(row => row.key === key) ||
        NORMALIZED_ORIENTATION_MATRIX_BY_GAME_AND_CODE.get(`${spec.gameId}::${ori.code}`);
      const sig = matrixRow
        ? Object.fromEntries(EFFECT_GESTALT_AXES.map((axis, index) => [
          axis,
          ori.sig[axis] === 'D' ? 'D' : matrixRow.vector[index] === '1' ? 'N' : 'O'
        ]))
        : ori.sig;
      list.push({
        key,
        gameId: spec.gameId,
        name: ori.name,
        code: ori.code,
        sig,
        normalizedMatrix: matrixRow?.vector || null,
        normalizedMatrixAxes: matrixRow?.normalizedAxes || [],
        particularizesMetrons: spec.particularizesMetrons,
        usesMetrons: spec.usesMetrons,
        hypermetronicMode: spec.hypermetronicMode
      });
    });
  });
  return list;
}

const CANONICAL_ORIENTATION_BY_KEY = new Map(
  getAllCanonicalOrientations().map(item => [item.key, item])
);
const ORIENTATION_CATALOG = getAllCanonicalOrientations();
const GAME_ORIENTATION_PARTICULARITIES = Object.fromEntries(
  Object.values(SUPPORTED_GAME_ORIENTATION_SPECS).map(spec => [spec.gameId, {
    accessibilitySplit: spec.usesMetrons
      ? `${spec.particularizesMetrons ? 'Particularized' : 'Unparticularized'} metrons; ${spec.hypermetronicMode} identity`
      : 'Non-metron resource system',
    notes: spec.particularitiesSummary || spec.nativeTaxSummary || spec.orientationSystemName
  }])
);

function buildDefaultOrientationMetronSettings() {
  const games = {};
  Object.values(SUPPORTED_GAME_ORIENTATION_SPECS).forEach(spec => {
    const metronicity = getGameMetronicityDefaults(spec.gameId);
    games[spec.gameId] = {
      particularizesMetrons: spec.particularizesMetrons,
      usesMetrons: spec.usesMetrons,
      hypermetronicMode: spec.hypermetronicMode,
      nativeTaxSummary: spec.nativeTaxSummary,
      regime: metronicity.regime,
      isometronic: metronicity.isometronic,
      hypermetronic: metronicity.hypermetronic,
      ambimetronic: metronicity.ambimetronic,
      taxes: metronicity.taxes,
      gateScope: metronicity.gateScope,
      aggregationMode: metronicity.aggregationMode,
      effectOverrides: metronicity.effectOverrides,
      orientations: spec.orientations.map(o => o.name)
    };
  });
  return {
    version: 1,
    ouroborosEnforcesHypermetronicLocks: false,
    allowCrossGameEncapsulation: true,
    games
  };
}

// Effect-Gestalts (immutable theoretical bundles) vs In-Game Effects (mutable/separable in play)
function createEffectGestalt(card, explicitGestalts = null) {
  const rules = String(card?.rulesText || '');
  const inferred = Array.isArray(explicitGestalts) && explicitGestalts.length > 0
    ? explicitGestalts
    : rules.split(/[.\n;]+/).map(s => s.trim()).filter(Boolean);
  return Object.freeze({
    cardId: card?.id || '',
    sourceGame: card?.sourceGame || 'CUSTOM',
    gestalts: Object.freeze([...inferred]),
    immutable: true
  });
}

function deriveInGameEffects(effectGestalt, runtimeMutations = {}) {
  const baseEffects = Array.isArray(effectGestalt?.gestalts) ? [...effectGestalt.gestalts] : [];
  const added = Array.isArray(runtimeMutations.addedEffects) ? runtimeMutations.addedEffects : [];
  const removed = new Set(Array.isArray(runtimeMutations.removedEffects) ? runtimeMutations.removedEffects : []);
  return {
    cardId: effectGestalt?.cardId || '',
    effects: [...baseEffects.filter(e => !removed.has(e)), ...added],
    mutable: true
  };
}

// Arbitrary k-orientation union: \bigcup_{i=1}^{k} O_{X_i}
function computeUnionMorphology(orientationKeys = []) {
  const rank = { O: 0, D: 1, N: 2 };
  const unionSig = {};
  EFFECT_GESTALT_AXES.forEach(axis => { unionSig[axis] = 'O'; });

  const resolved = normalizeOrientationSelectionList(orientationKeys)
    .map(key => CANONICAL_ORIENTATION_BY_KEY.get(key))
    .filter(Boolean);

  resolved.forEach(ori => {
    EFFECT_GESTALT_AXES.forEach(axis => {
      const val = ori.sig?.[axis] || 'O';
      if (rank[val] > rank[unionSig[axis]]) unionSig[axis] = val;
    });
  });

  return {
    keys: resolved.map(r => r.key),
    orientations: resolved,
    sig: unionSig
  };
}

// Asymmetric encapsulation (O_A <=_morph o_1):
// Covering union encapsulates target if for every axis where target is N -> union is N,
// and where target is D -> union is N or D.
function encapsulatesMorphology(coveringSig, targetSig) {
  if (!coveringSig || !targetSig) return false;
  for (const axis of EFFECT_GESTALT_AXES) {
    const t = targetSig[axis] || 'O';
    const c = coveringSig[axis] || 'O';
    if (t === 'N' && c !== 'N') return false;
    if (t === 'D' && c === 'O') return false;
  }
  return true;
}

function compareOrientationSets(unionKeys, targetKey) {
  const union = computeUnionMorphology(unionKeys);
  const target = CANONICAL_ORIENTATION_BY_KEY.get(targetKey);
  if (!target || union.orientations.length === 0) return 'incomparable';

  const unionCoversTarget = encapsulatesMorphology(union.sig, target.sig);
  const targetCoversUnion = encapsulatesMorphology(target.sig, union.sig);

  if (unionCoversTarget && targetCoversUnion) return 'selfsameset';
  if (unionCoversTarget) return 'superset';
  if (targetCoversUnion) return 'subset';
  return 'incomparable';
}

function evaluateOrientationUnionAccessibility(selectedKeys = []) {
  const union = computeUnionMorphology(selectedKeys);
  const all = getAllCanonicalOrientations();
  const accessible = [];
  const subsetOfTarget = [];
  const incomparable = [];

  all.forEach(target => {
    const relation = compareOrientationSets(union.keys, target.key);
    const entry = { ...target, relation };
    if (relation === 'selfsameset' || relation === 'superset') accessible.push(entry);
    else if (relation === 'subset') subsetOfTarget.push(entry);
    else incomparable.push(entry);
  });

  return {
    union,
    accessible,
    subsetOfTarget,
    incomparable
  };
}

function resolveCardOrientationKeys(card) {
  if (!card) return [];
  const game = String(card.sourceGame || 'CUSTOM').toUpperCase();
  const spec = SUPPORTED_GAME_ORIENTATION_SPECS[game];
  if (!spec) return [];
  if (game === 'YGO') {
    const attribute = String(card.colorText || '').trim().split(/\s+/)[0].toUpperCase();
    return spec.orientations.some(ori => ori.name === attribute) ? [`YGO::${attribute}`] : [];
  }
  const hay = `${card.colorText || ''} ${card.typeLine || ''} ${card.faction || ''} ${card.army || ''}`.toLowerCase();
  const matched = [];
  spec.orientations.forEach(ori => {
    const lowerName = ori.name.toLowerCase();
    if (hay.includes(lowerName)) {
      matched.push(`${game}::${ori.name}`);
    }
  });
  return Array.from(new Set(matched));
}

function extractCardMetametronicProfile(card) {
  if (!card) {
    return {
      isometronic: [],
      nonisometronic: [],
      ambimetronic: [],
      costedAbilityOrientations: [],
      isMetronProducer: false,
      producerKind: 'none',
      producibleOrientations: [],
      metronicity: getGameMetronicityDefaults('CUSTOM'),
      ambimetronicDetails: []
    };
  }
  const game = String(card.sourceGame || 'CUSTOM').toUpperCase();
  const spec = SUPPORTED_GAME_ORIENTATION_SPECS[game];
  const cardOrientations = resolveCardOrientationKeys(card);
  const rules = String(card.rulesText || '');
  const lowerRules = rules.toLowerCase();
  const lowerType = String(card.typeLine || '').toLowerCase();
  const metronicity = normalizeCardMetronicity(card);

  const isometronic = [];
  const nonisometronic = [];
  const ambimetronic = [];

  metronicity.isometronic.forEach(key => isometronic.push(key));
  metronicity.hypermetronic.forEach(key => nonisometronic.push(key));
  metronicity.ambimetronic.forEach(key => ambimetronic.push(key));

  if (game === 'MTG') {
    const manaText = String(card.statsText || '');
    const pipMap = { W: 'MTG::White', U: 'MTG::Blue', B: 'MTG::Black', R: 'MTG::Red', G: 'MTG::Green', C: 'MTG::Colorless' };
    Object.entries(pipMap).forEach(([sym, key]) => {
      if (manaText.includes(`{${sym}}`)) isometronic.push(key);
    });
  } else if (game === 'SWU') {
    cardOrientations.forEach(key => ambimetronic.push(key));
  } else if (game === 'PKM' || game === 'LOTR') {
    cardOrientations.forEach(key => isometronic.push(key));
  } else if (game === 'FAB') {
    cardOrientations.forEach(key => nonisometronic.push(key));
    if (/\\(red\\)|\\(yellow\\)|\\(blue\\)/i.test(card.name || '')) {
      isometronic.push(...cardOrientations);
    }
  } else if (spec) {
    if (spec.hypermetronicMode !== 'open') {
      nonisometronic.push(...cardOrientations);
    }
  }

  // Costed abilities in rules text (e.g., "{W}:", "{B}:")
  const costedAbilityOrientations = [];
  if (game === 'MTG') {
    const costLines = rules.split('\n').filter(line => line.includes(':'));
    const pipMap = { W: 'MTG::White', U: 'MTG::Blue', B: 'MTG::Black', R: 'MTG::Red', G: 'MTG::Green', C: 'MTG::Colorless' };
    costLines.forEach(line => {
      const separator = line.indexOf(':');
      const costSide = separator < 0 ? '' : line.slice(0, separator);
      Object.entries(pipMap).forEach(([sym, key]) => {
        if (costSide.includes(`{${sym}}`) && !costedAbilityOrientations.includes(key)) {
          costedAbilityOrientations.push(key);
        }
      });
    });
  }

  // Metron Producer classification for Mainboard metrics #4–#7
  const isTerrain = lowerType.includes('land') || lowerType.includes('location') || lowerType.includes('base') || lowerType.includes('resource') || lowerType.includes('terrain');
  const isTemporary = !isTerrain && (
    lowerType.includes('instant') ||
    lowerType.includes('sorcery') ||
    lowerType.includes('event') ||
    lowerType.includes('action') ||
    /sacrifice\s+[^.:]*:\s*add\b|treasure|ritual/i.test(rules)
  );
  const producesMetrons = Boolean(spec?.usesMetrons) && (isTerrain ||
    /\badd\s+\{[wubrgc]\}|\badd\s+one\s+mana\b|\badd\s+\d*\s*mana\b|\bgain\s+\d*\s*resource|\bcreate\s+[^.]*treasure|\bgenerate\s+\d*\s*(energy|resource|coin)/i.test(lowerRules));

  let producerKind = 'none';
  if (producesMetrons) {
    if (isTerrain) producerKind = 'terrain';
    else if (isTemporary) producerKind = 'temporary';
    else producerKind = 'permanent_non_terrain';
  }

  const producibleOrientations = [];
  if (producesMetrons) {
    if (/mana of any color|any type|any aspect/i.test(lowerRules)) {
      SUPPORTED_GAME_ORIENTATION_SPECS.MTG.orientations.forEach(o => producibleOrientations.push(`MTG::${o.name}`));
    } else {
      cardOrientations.forEach(key => producibleOrientations.push(key));
      if (game === 'MTG') {
        if (/plains/i.test(lowerType) || /\{W\}/.test(rules)) producibleOrientations.push('MTG::White');
        if (/island/i.test(lowerType) || /\{U\}/.test(rules)) producibleOrientations.push('MTG::Blue');
        if (/swamp/i.test(lowerType) || /\{B\}/.test(rules)) producibleOrientations.push('MTG::Black');
        if (/mountain/i.test(lowerType) || /\{R\}/.test(rules)) producibleOrientations.push('MTG::Red');
        if (/forest/i.test(lowerType) || /\{G\}/.test(rules)) producibleOrientations.push('MTG::Green');
      }
    }
  }

  return {
    isometronic: Array.from(new Set(isometronic)),
    nonisometronic: Array.from(new Set(nonisometronic)),
    ambimetronic: Array.from(new Set(ambimetronic)),
    costedAbilityOrientations: Array.from(new Set(costedAbilityOrientations)),
    isMetronProducer: producesMetrons,
    producerKind,
    producibleOrientations: Array.from(new Set(producibleOrientations)),
    metronicity,
    ambimetronicDetails: Array.from(new Set(ambimetronic)).map(key => ({
      key,
      surchargePerCard: 2,
      met: false
    }))
  };
}

function getDeckSelectedOrientations(deck) {
  const primary = normalizeOrientationSelectionList(deck?.primaryOrientations);
  const secondary = normalizeOrientationSelectionList(deck?.secondaryOrientations)
    .filter(k => !primary.includes(k));
  return {
    primary,
    secondary,
    all: [...primary, ...secondary]
  };
}

function evaluateOrientationCombination(selectedKeys = []) {
  const result = evaluateOrientationUnionAccessibility(selectedKeys);
  const unionLabel = result.union.keys.map(formatOrientationShortLabel).join(' ∪ ') || 'Empty union';
  const relations = [...result.accessible, ...result.subsetOfTarget, ...result.incomparable].map(item => ({
    source: unionLabel,
    target: item.key,
    relation: item.relation,
    label: `${unionLabel} ${item.relation} ${formatOrientationShortLabel(item.key)}`
  }));
  return {
    union: result.union,
    accessibleOrientations: result.accessible,
    relations
  };
}

function computeDeckDetailMetrics(deck) {
  const cards = Array.isArray(deck?.cards) ? deck.cards : [];
  const selected = getDeckSelectedOrientations(deck);
  const selectedSet = new Set(selected.all);
  const selectedAccess = evaluateOrientationUnionAccessibility(selected.all);
  const selectedAccessible = new Set(selectedAccess.accessible.map(item => item.key));
  const archiveCards = cards.filter(card => ARCHIVE_ZONE_IDS.has(getCardZone(card)));
  const mainboardCards = cards.filter(card => getCardZone(card) === 'main');
  const archiveProfiles = archiveCards.map(card => ({
    card,
    profile: extractCardMetametronicProfile(card)
  }));
  const unselectedWithCostedAbilities = new Set();
  const archiveIsometronicRequirements = new Set();
  const archiveAmbimetronicRequirements = new Set();

  archiveProfiles.forEach(({ card, profile }) => {
    (profile.costedAbilityOrientations || []).forEach(key => {
      if (!selectedSet.has(key)) unselectedWithCostedAbilities.add(key);
    });
    (Array.isArray(card?.costedAbilityOrientations) ? card.costedAbilityOrientations : []).forEach(key => {
      if (!selectedSet.has(key)) unselectedWithCostedAbilities.add(key);
    });
    profile.isometronic.forEach(key => archiveIsometronicRequirements.add(key));
    profile.ambimetronic.forEach(key => archiveAmbimetronicRequirements.add(key));
  });

  const producerCards = mainboardCards.map(card => ({
    quantity: Math.max(1, Math.ceil(Number(card?.quantity) || 1)),
    profile: extractCardMetametronicProfile(card),
    gameSpec: SUPPORTED_GAME_ORIENTATION_SPECS[String(card?.sourceGame || '').toUpperCase()]
  })).filter(item => item.profile.isMetronProducer);

  const canProduceFor = (producer, targetKey) => {
    if (targetKey.startsWith('YGO::')) return false;
    if (!producer.gameSpec?.particularizesMetrons) return selectedAccessible.has(targetKey);
    return producer.profile.producibleOrientations.some(key =>
      evaluateOrientationUnionAccessibility([key]).accessible.some(item => item.key === targetKey)
    );
  };

  const countProducers = producers => {
    const total = producers.reduce((sum, item) => sum + item.quantity, 0);
    const byOrientation = {};
    selected.all.forEach(key => {
      const count = producers.reduce((sum, producer) =>
        sum + (canProduceFor(producer, key) ? producer.quantity : 0), 0);
      if (count > 0) byOrientation[key] = { count };
    });
    return { total, byOrientation };
  };

  const selectedIsometronicAvailable = Array.from(archiveIsometronicRequirements).filter(key =>
    selectedSet.has(key) &&
    selectedAccessible.has(key) &&
    producerCards.some(producer => canProduceFor(producer, key))
  );
  const selectedAmbimetronicMet = Array.from(archiveAmbimetronicRequirements)
    .filter(key => selectedSet.has(key))
    .map(key => ({
      key,
      met: selectedAccessible.has(key),
      surchargePerCard: selectedAccessible.has(key) ? 0 : 2
    }));

  return {
    unselectedWithCostedAbilities: Array.from(unselectedWithCostedAbilities),
    selectedIsometronicAvailable,
    selectedAmbimetronicMet,
    allMetronProducers: countProducers(producerCards),
    terrainMetronProducers: countProducers(producerCards.filter(item => item.profile.producerKind === 'terrain')),
    temporaryMetronProducers: countProducers(producerCards.filter(item => item.profile.producerKind === 'temporary')),
    permanentNonTerrainProducers: countProducers(producerCards.filter(item => item.profile.producerKind === 'permanent_non_terrain'))
  };
}

// Decoupled Archive inclusion vs. dynamic card playability
function canIncludeInArchive(card, deck, format = getActiveFormat()) {
  const game = String(card?.sourceGame || 'CUSTOM').toUpperCase();
  const spec = SUPPORTED_GAME_ORIENTATION_SPECS[game];
  const profile = extractCardMetametronicProfile(card);
  const explicitEnable = format?.enforceHypermetronicIdentityLock === true ||
    format?.enableHypermetronicInclusionLock === true ||
    format?.hypermetronicInclusionLock === true;
  const explicitDisable = format?.enforceHypermetronicIdentityLock === false ||
    format?.enableHypermetronicInclusionLock === false ||
    format?.hypermetronicInclusionLock === false ||
    format?.disableHypermetronicInclusionLock === true;
  const formatName = String(format?.id || format?.name || '').toLowerCase();
  const nativeHardLock = spec?.hypermetronicMode === 'hard' || game === 'RDI';
  const commanderMode = formatName.includes('commander') || formatName.includes('edh');
  const ouroborosOrCanlander = formatName.includes('ouroboros') || formatName.includes('canlander') || formatName.includes('canadian');
  const mtgCommanderLock = game === 'MTG' && (commanderMode || explicitEnable);
  const enforcesIdentityLock = explicitDisable
    ? false
    : nativeHardLock || mtgCommanderLock || explicitEnable;
  if (!enforcesIdentityLock) {
    return { allowed: true, reasons: [] };
  }
  const { all: selectedKeys } = getDeckSelectedOrientations(deck);
  const deckPermissions = [
    ...selectedKeys,
    ...(Array.isArray(deck?.hypermetronicPermissions) ? deck.hypermetronicPermissions : []),
    ...(Array.isArray(deck?.imperatorOrientations) ? deck.imperatorOrientations : [])
  ];
  if (deckPermissions.length === 0) return { allowed: true, reasons: [] };

  const access = evaluateOrientationUnionAccessibility(deckPermissions);
  const accessibleSet = new Set(access.accessible.map(o => o.key));
  const reasons = [];

  const inclusionRequirements = game === 'MTG'
    ? (profile.metronicity?.hypermetronic || [])
    : (profile.nonisometronic.length > 0
      ? profile.nonisometronic
      : (profile.metronicity?.hypermetronic || []));
  inclusionRequirements.forEach(reqKey => {
    if (!accessibleSet.has(reqKey)) {
      reasons.push(`Hypermetronic permission missing for ${reqKey}.`);
    }
  });
  return { allowed: reasons.length === 0, reasons };
}

function canPlayCardAtTime(card, activeContext = {}) {
  const availableOrientations = normalizeOrientationSelectionList(activeContext.availableOrientations || []);
  const deckPermissions = activeContext.deck
    ? getDeckSelectedOrientations(activeContext.deck).all
    : [];
  const hypermetronicPermissions = normalizeOrientationSelectionList(
    activeContext.hypermetronicPermissions ||
    activeContext.hyperPermissions ||
    (deckPermissions.length ? deckPermissions : availableOrientations)
  );
  const hasUnparticularizedMetronSource = Boolean(
    activeContext.hasUnparticularizedMetronSource ||
    activeContext.unparticularizedMetronSource ||
    activeContext.sourceGame === 'SWU' ||
    activeContext.sourceGame === 'HS'
  );
  const allowTransference = Boolean(activeContext.allowIsometronicNonisometronicTransference);
  const availableMetrons = Number(activeContext.availableMetrons ?? 0);

  const isoAccess = evaluateOrientationUnionAccessibility(availableOrientations.filter(key => !key.startsWith('YGO::')));
  const hyperAccess = evaluateOrientationUnionAccessibility(hypermetronicPermissions);
  const isoAccessibleSet = new Set(isoAccess.accessible.map(o => o.key));
  const hyperAccessibleSet = new Set(hyperAccess.accessible.map(o => o.key));

  const profile = extractCardMetametronicProfile(card);
  const reasons = [];

  // Axiomatic non-transference: nonisometronic checked against hypermetronic permissions
  // unless an explicit card effect permits transference.
  const nonIsoPool = allowTransference
    ? new Set([...hyperAccessibleSet, ...isoAccessibleSet])
    : hyperAccessibleSet;
  profile.nonisometronic.forEach(reqKey => {
    if (!nonIsoPool.has(reqKey)) {
      reasons.push(`Missing nonisometronic permission: ${reqKey}`);
    }
  });

  // Particularized vs. unparticularized metron payment check:
  // Unparticularized sources (e.g., SWU resource) can pay particularized costs when
  // the deck's hypermetronic permissions encapsulate the required orientation.
  const isoRequirements = profile.isometronic;
  const aggregationMode = profile.metronicity?.aggregationMode || 'conjunctive';
  const evaluateIsoRequirement = reqKey => {
    const paidByParticularized = isoAccessibleSet.has(reqKey);
    const paidByUnparticularized = hasUnparticularizedMetronSource && hyperAccessibleSet.has(reqKey);
    const paidByTransference = allowTransference && hyperAccessibleSet.has(reqKey);
    return paidByParticularized || paidByUnparticularized || paidByTransference;
  };
  if (aggregationMode === 'disjunctive') {
    if (isoRequirements.length > 0 && !isoRequirements.some(evaluateIsoRequirement)) {
      reasons.push(`Missing any isometronic metron coverage: ${isoRequirements.join(', ')}`);
    }
  } else {
    isoRequirements.forEach(reqKey => {
      if (!evaluateIsoRequirement(reqKey)) {
        reasons.push(`Missing isometronic metron coverage: ${reqKey}`);
      }
    });
  }

  // Ambimetronic native surcharge (e.g., SWU +2 per unpermitted Aspect)
  let tax = 0;
  const ambiDisabled = activeContext.format?.disableAmbimetronicTaxes === true ||
    activeContext.format?.ambimetronicTaxEnforcement === false;
  if (card?.sourceGame === 'SWU' && !ambiDisabled) {
    const unpermittedAspects = profile.ambimetronic.filter(reqKey => !hyperAccessibleSet.has(reqKey));
    tax = unpermittedAspects.length * 2;
  }

  const baseCost = card?.sourceGame === 'YGO' ? 0 : Math.max(0, Number(card?.numericCost || 0));
  const totalCost = baseCost + tax;
  if (availableMetrons < totalCost) {
    reasons.push(`Insufficient metrons: need ${totalCost} (base ${baseCost}${tax > 0 ? ` + ${tax} tax` : ''}), have ${availableMetrons}.`);
  }

  return {
    playable: reasons.length === 0,
    totalMetronCost: totalCost,
    nativeTax: tax,
    ambimetronicTax: tax,
    ambimetronicStatus: profile.ambimetronic.map(key => ({
      key,
      met: hyperAccessibleSet.has(key),
      surcharge: hyperAccessibleSet.has(key) ? 0 : 2
    })),
    reasons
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
  sharedViewData: null,
  activePage: 'home',
  sidebarMode: 'search',
  selectedSearchGames: new Set(ALL_SUPPORTED_GAMES.map(g => g.id)),
  searchResults: [],
  searchVisibleCount: 30,
  bookmarkedCards: [],
  customCardPool: [],
  customCardVersions: {},
  preferredVersions: {},
  orientationMetronSettings: buildDefaultOrientationMetronSettings(),
  orientationTesterSelected: [],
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
    const compactDecks = JSON.parse(JSON.stringify(state.decks)).map(deck => ({
      ...deck,
      cards: (deck.cards || []).map(c => {
        if (Array.isArray(c.versions) && c.versions.length > 3) {
          const activeIdx = getPreferredVersionIdx(c, deck);
          const firstVer = c.versions[0];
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
        : state.decks?.id;
    }
    if (Array.isArray(data.deckFolders)) {
      state.deckFolders = normalizeDeckFolders(data.deckFolders);
    }
    state.decks = state.decks.map(deck => normalizeDeckFolderMemberships(deck, state.deckFolders));
    if (Array.isArray(data.formats) && data.formats.length > 0) {
      state.formats = data.formats.map(normalizeFormat);
      state.activeFormatId = data.activeFormatId && state.formats.some(f => f.id === data.activeFormatId)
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
    if (data.orientationMetronSettings && typeof data.orientationMetronSettings === 'object' && !Array.isArray(data.orientationMetronSettings) && Object.keys(data.orientationMetronSettings).length > 0) {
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
    if (sharedSettings && typeof sharedSettings === 'object' && !Array.isArray(sharedSettings) && Object.keys(sharedSettings).length > 0) {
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
    primaryOrientations: deck.primaryOrientations || [],
    secondaryOrientations: deck.secondaryOrientations || [],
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
      cards: Array.isArray(data.cards) ? data.cards : [],
      primaryOrientations: Array.isArray(data.primaryOrientations) ? data.primaryOrientations : [],
      secondaryOrientations: Array.isArray(data.secondaryOrientations) ? data.secondaryOrientations : []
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

Object.assign(window, {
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
  serverTimestamp,
  firebaseConfig,
  firebaseApp,
  auth,
  db,
  googleProvider,
  STORAGE_DECKS_KEY,
  CLOUD_STATE_ENCODING,
  OUROBOROS_MANUAL_POINT_SCALE_VERSION,
  STORAGE_FORMATS_KEY,
  STORAGE_ORIENTATION_METRON_KEY,
  STORAGE_RECORD_POINT_CONFIG_KEY,
  STORAGE_THEME_KEY,
  STORAGE_CUSTOM_CARDS_KEY,
  STORAGE_CUSTOM_CARD_VERSIONS_KEY,
  STORAGE_PREFERRED_VERSIONS_KEY,
  STORAGE_BOOKMARKS_KEY,
  IDB_NAME,
  IDB_STORE,
  readUtf8ResponseText,
  readUtf8ResponseJson,
  ADMIN_EMAILS,
  DECK_ZONES,
  ARCHIVE_ZONE_IDS,
  DEFAULT_GAME_RECORD_VALUES,
  createDefaultRecordPointConfig,
  normalizeRecordPointConfig,
  migrateOuroborosManualPointValues,
  readThemePreference,
  resolveCardRecordValue,
  resolveCardPointsValue,
  isAdministrator,
  publishSharedFormat,
  publishOrientationMetronSettings,
  publishRecordPointConfig,
  getCardZone,
  getDeckZoneCards,
  normalizeOrientationSelectionList,
  normalizeDeck,
  normalizeDeckFolder,
  normalizeDeckFolders,
  normalizeDeckFolderMemberships,
  getFeaturedCardKey,
  getDeckFeatureCard,
  getDeckSampleFeatureCards,
  removeDeckFeatureCard,
  toggleDeckExemplarFeature,
  toggleDeckSampleFeature,
  openCardCacheDb,
  idbGetDataset,
  idbSetDataset,
  copyTextSafely,
  getGameLogoUrl,
  ALL_SUPPORTED_GAMES,
  SUPPORTED_GAME_COUNT,
  HOME_FAN_CARD_COUNT,
  EFFECT_GESTALT_AXES,
  NORMALIZED_ORIENTATION_MATRIX,
  SUPPORTED_GAME_ORIENTATION_SPECS,
  ORIENTATION_CATALOG,
  GAME_ORIENTATION_PARTICULARITIES,
  getAllCanonicalOrientations,
  CANONICAL_ORIENTATION_BY_KEY,
  buildDefaultOrientationMetronSettings,
  getGameMetronicityDefaults,
  normalizeCardMetronicity,
  createEffectGestalt,
  deriveInGameEffects,
  computeUnionMorphology,
  encapsulatesMorphology,
  compareOrientationSets,
  evaluateOrientationUnionAccessibility,
  evaluateOrientationCombination,
  resolveCardOrientationKeys,
  extractCardMetametronicProfile,
  getDeckSelectedOrientations,
  computeDeckDetailMetrics,
  canIncludeInArchive,
  canPlayCardAtTime,
  TO_BE_SUPPORTED_SUBCATEGORIES,
  PROPER_GAMEBREAKERS,
  state,
  setCloudSyncIndicator,
  setCloudRecoveryControlsVisible,
  applyTheme,
  encodeCloudState,
  decodeCloudState,
  pushCurrentStateToFirestore,
  downloadCloudProfileBackup,
  restoreLocalStateToCloud,
  scheduleCloudSync,
  applyCloudPayloadToState,
  formatCloudNetworkError,
  getDocWithRetry,
  loadSharedFormatSettings,
  handleUserSignedIn,
  handleUserSignedOut,
  buildShareUrl,
  publishActiveDeckToCloud,
  unpublishActiveDeckFromCloud,
  checkAndLoadSharedDeckFromUrl
});
