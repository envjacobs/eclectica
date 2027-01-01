'use strict';
// 10. UNIFIED SCRYFALL & SWUDB SEARCH SYNTAX PARSER ACROSS ALL GAMES
// =========================================================================
function parseUnifiedSearchQuery(rawQuery) {
  const clauses = [];
  const tokens = [];
  const regex = /(-?[a-zA-Z]+(?:<=|>=|=|<|>|:)"[^"]+"|-?[a-zA-Z]+(?:<=|>=|=|<|>|:)[^\s]+|"[^"]+"|\S+)/g;
  let match;
  while ((match = regex.exec(rawQuery)) !== null) {
    tokens.push(match[0]);
  }

  for (const tok of tokens) {
    if (tok.toUpperCase() === 'OR') {
      clauses.push({ op: 'OR' });
      continue;
    }
    const negated = tok.startsWith('-');
    const body = negated ? tok.slice(1) : tok;

    const opMatch = body.match(/^([a-zA-Z]+)(<=|>=|=|<|>|:)(.+)$/);
    if (opMatch) {
      const field = opMatch[1].toLowerCase();
      const comparator = opMatch[2];
      const val = opMatch[3].replace(/^"|"$/g, '').toLowerCase();
      clauses.push({ op: 'FILTER', negated, field, comparator, val });
    } else {
      const plain = body.replace(/^"|"$/g, '').toLowerCase();
      if (plain) clauses.push({ op: 'NAME', negated, val: plain });
    }
  }
  return clauses;
}

function compareNumeric(actual, comparator, targetStr) {
  const target = Number(targetStr);
  if (isNaN(target) || actual === null || actual === undefined) return false;
  if (comparator === '=' || comparator === ':') return actual === target;
  if (comparator === '<') return actual < target;
  if (comparator === '<=') return actual <= target;
  if (comparator === '>') return actual > target;
  if (comparator === '>=') return actual >= target;
  return false;
}

function evaluateSingleClause(card, c) {
  if (c.op === 'NAME') {
    const hay = `${card.name} ${card.typeLine} ${card.rulesText}`.toLowerCase();
    return hay.includes(c.val);
  }
  const f = c.field;
  if (f === 'o' || f === 'oracle' || f === 'text') {
    return (card.rulesText || '').toLowerCase().includes(c.val);
  }
  if (f === 't' || f === 'type' || f === 'trait') {
    return `${card.typeLine || ''} ${card.category || ''}`.toLowerCase().includes(c.val);
  }
  if (f === 'c' || f === 'color' || f === 'a' || f === 'aspect' || f === 'faction') {
    return `${card.colorText || ''} ${card.typeLine || ''}`.toLowerCase().includes(c.val);
  }
  if (f === 'g' || f === 'game') {
    const gCode = (card.sourceGame || '').toLowerCase();
    const gMeta = getBadgeStyleForGame(card.sourceGame);
    return gCode === c.val || gMeta.label.toLowerCase() === c.val;
  }
  if (f === 's' || f === 'e' || f === 'set') {
    return (card.versions || []).some(v => (v.setInfo || '').toLowerCase().includes(c.val));
  }
  if (f === 'r' || f === 'rarity') {
    return (card.rarity || '').toLowerCase().includes(c.val);
  }
  if (f === 'cmc' || f === 'cost' || f === 'mv' || f === 'lv') {
    return compareNumeric(card.numericCost ?? 0, c.comparator, c.val);
  }
  if (f === 'pow' || f === 'atk' || f === 'power' || f === 'might') {
    return compareNumeric(card.atkNum, c.comparator, c.val);
  }
  if (f === 'tou' || f === 'hp' || f === 'def' || f === 'health') {
    return compareNumeric(card.defNum, c.comparator, c.val);
  }
  if (f === 'year' || f === 'y') {
    return compareNumeric(card.originalYear || 2000, c.comparator, c.val);
  }
  if (f === 'is') {
    if (c.val === 'firstprint') return (card.selectedVersionIdx || 0) === 0;
    if (c.val === 'legendary' || c.val === 'leader' || c.val === 'commander') {
      return `${card.typeLine} ${card.rarity} ${card.category}`.toLowerCase().includes('legendary') || card.category === 'Hero / Leader';
    }
    if (c.val === 'unit' || c.val === 'creature' || c.val === 'minion') return card.category === 'Creature / Entity';
    if (c.val === 'spell' || c.val === 'event') return card.category === 'Spell / Action';
  }
  return true;
}

function cardMatchesUnifiedSyntax(card, clauses) {
  if (!clauses || clauses.length === 0) return true;
  const groups = [[]];
  for (const c of clauses) {
    if (c.op === 'OR') groups.push([]);
    else groups[groups.length - 1].push(c);
  }

  return groups.some(group => {
    if (group.length === 0) return true;
    return group.every(c => {
      const res = evaluateSingleClause(card, c);
      return c.negated ? !res : res;
    });
  });
}

const RAW_CARD_NAME_CACHE_GAME_BY_KEY = Object.freeze({
  ygo: 'YGO',
  hs: 'HS',
  anr: 'ANR',
  arkham: 'AHC',
  lotr: 'LOTR',
  mc: 'MC'
});

function tokenizeCardName(value) {
  return String(value || '').toLowerCase().match(/[\p{L}\p{N}]+/gu) || [];
}

function createParasiticCardMatcher(cardNames) {
  const root = new Map();
  const singleWordNames = new Set();
  const seenNames = new Set();

  cardNames.forEach(cardName => {
    const words = tokenizeCardName(cardName);
    const canonicalName = words.join(' ');
    if (!canonicalName || seenNames.has(canonicalName)) return;
    seenNames.add(canonicalName);
    if (words.length === 1) {
      singleWordNames.add(canonicalName);
      return;
    }

    let node = root;
    words.forEach(word => {
      if (!node.has(word)) node.set(word, new Map());
      node = node.get(word);
    });
    node.set(null, canonicalName);
  });

  return card => {
    const selfName = tokenizeCardName(card.name).join(' ');
    const rulesText = String(card.rulesText || '');
    const words = tokenizeCardName(rulesText);
    for (let start = 0; start < words.length; start++) {
      let node = root;
      let longestMatchedName = '';
      for (let cursor = start; cursor < words.length; cursor++) {
        node = node.get(words[cursor]);
        if (!node) break;
        const matchedName = node.get(null);
        if (matchedName) longestMatchedName = matchedName;
      }
      if (longestMatchedName && longestMatchedName !== selfName) return true;
    }

    const quotedNamePattern = /"([^"]+)"|“([^”]+)”|‘([^’]+)’|(?:^|[^\p{L}\p{N}])'([^']+)'(?=$|[^\p{L}\p{N}])/gu;
    let quotedName;
    while ((quotedName = quotedNamePattern.exec(rulesText)) !== null) {
      const wordsInQuote = tokenizeCardName(quotedName[1] || quotedName[2] || quotedName[3] || quotedName[4]);
      const canonicalName = wordsInQuote.join(' ');
      if (wordsInQuote.length === 1 && canonicalName !== selfName && singleWordNames.has(canonicalName)) {
        return true;
      }
    }
    return false;
  };
}

function buildParasiticCardMatchers(settledResults) {
  const namesByGame = new Map();
  const addCard = (card, fallbackGameId = '', forceFallbackGame = false) => {
    if (!card || typeof card.name !== 'string') return;
    const gameId = forceFallbackGame ? fallbackGameId : card.sourceGame || fallbackGameId;
    const name = card.name.trim();
    if (!gameId || !name) return;
    if (!namesByGame.has(gameId)) namesByGame.set(gameId, new Set());
    namesByGame.get(gameId).add(name);
  };
  const addCards = (cards, fallbackGameId = '', forceFallbackGame = false) => {
    if (Array.isArray(cards)) cards.forEach(card => addCard(card, fallbackGameId, forceFallbackGame));
  };

  addCards(state.searchResults);
  addCards(state.bookmarkedCards);
  addCards(state.customCardPool, 'CUSTOM', true);
  state.decks.forEach(deck => addCards(deck.cards));
  Object.entries(state.apiCaches).forEach(([cacheKey, cards]) => {
    addCards(cards, RAW_CARD_NAME_CACHE_GAME_BY_KEY[cacheKey] || '');
  });
  settledResults.forEach(result => {
    if (result.status === 'fulfilled') addCards(result.value.list);
  });

  return new Map(Array.from(namesByGame, ([gameId, names]) => [
    gameId,
    createParasiticCardMatcher(names)
  ]));
}

// =========================================================================
// 11. FULL DATABASE FETCHERS + INDEXEDDB PERSISTENT CACHE (STRICTLY ISOLATED)
// =========================================================================
async function fetchCachedJson(cacheKey, url) {
  if (state.apiCaches[cacheKey]) return state.apiCaches[cacheKey];
  const fromIdb = await idbGetDataset(`raw_${cacheKey}`);
  if (Array.isArray(fromIdb) && fromIdb.length > 0) {
    state.apiCaches[cacheKey] = fromIdb;
    return fromIdb;
  }
  const res = await fetch(url);
  if (!res.ok) return [];
  const data = await readUtf8ResponseJson(res);
  const arr = Array.isArray(data)
    ? data
    : (Array.isArray(data.data) ? data.data : (Array.isArray(data.cards) ? data.cards : Object.values(data.response || {})));
  const cleanArr = Array.isArray(arr) ? arr : [];
  if (cleanArr.length > 0) {
    state.apiCaches[cacheKey] = cleanArr;
    idbSetDataset(`raw_${cacheKey}`, cleanArr);
  }
  return cleanArr;
}

async function fetchWithCorsMirrorFallback(urls) {
  for (const u of urls) {
    try {
      const res = await fetch(u);
      if (!res.ok) continue;
      const text = await readUtf8ResponseText(res);
      if (!text || text.trim().startsWith('<')) continue;
      let parsed = JSON.parse(text);
      // Unwrap allorigins /get wrapper if present
      if (parsed && typeof parsed.contents === 'string') {
        if (parsed.contents.trim().startsWith('<')) continue;
        parsed = JSON.parse(parsed.contents);
      }
      if (parsed) return parsed;
    } catch (e) { /* try next mirror */ }
  }
  return null;
}

function parseCsvRecords(csvText) {
  const records = [];
  let record = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < csvText.length; i++) {
    const char = csvText[i];
    if (inQuotes) {
      if (char === '"' && csvText[i + 1] === '"') {
        field += '"';
        i++;
      } else if (char === '"') {
        inQuotes = false;
      } else {
        field += char;
      }
    } else if (char === '"' && field.length === 0) {
      inQuotes = true;
    } else if (char === ',') {
      record.push(field);
      field = '';
    } else if (char === '\n') {
      record.push(field);
      records.push(record);
      record = [];
      field = '';
    } else if (char === '\r') {
      if (csvText[i + 1] !== '\n') {
        record.push(field);
        records.push(record);
        record = [];
        field = '';
      }
    } else {
      field += char;
    }
  }

  if (field.length > 0 || record.length > 0) {
    record.push(field);
    records.push(record);
  }

  const nonEmptyRecords = records.filter(row => row.some(value => value.trim() !== ''));
  const headers = nonEmptyRecords.shift();
  if (!headers) return [];
  return nonEmptyRecords.map(row => headers.reduce((entry, header, index) => {
    const key = header.replace(/^\uFEFF/, '').trim().toLowerCase().replace(/[\s_-]+/g, '');
    entry[key] = row[index] || '';
    return entry;
  }, {}));
}

async function fetchCsvWithFallback(urls) {
  const errors = [];
  for (const url of urls) {
    try {
      const response = await fetch(url);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const text = await readUtf8ResponseText(response);
      if (text.trim() && !text.trim().startsWith('<')) return text;
      throw new Error('response was not CSV text');
    } catch (error) {
      errors.push(`${url}: ${error.message}`);
    }
  }
  throw new Error(`Could not load Chaotic card data. ${errors.join('; ')}`);
}

async function getCleanHearthstonePool() {
  if (state.apiCaches.hs_norm) return state.apiCaches.hs_norm;
  const rawAll = await fetchCachedJson('hs', 'https://api.hearthstonejson.com/v1/latest/enUS/cards.collectible.json');
  if (!Array.isArray(rawAll)) throw new TypeError('Hearthstone cards response must be an array.');
  const groupedByName = new Map();
  for (const c of rawAll) {
    if (!c || typeof c !== 'object' || !c.id || !c.name) continue;
    // Playable HERO cards have a positive mana cost; portraits do not.
    if ((c.type === 'HERO' && (!Number.isFinite(c.cost) || c.cost <= 0)) || c.type === 'HERO_SKIN' || c.type === 'HERO_POWER' || c.type === 'ENCHANTMENT') continue;
    if (c.set === 'HERO_SKINS' || c.set === 'BATTLEGROUNDS' || c.set === 'MERCENARIES' || c.set === 'TAVERN_BRAWL') continue;
    if (c.collectible === false) continue;
    const normKey = c.name.trim().toLowerCase();
    if (!groupedByName.has(normKey)) {
      groupedByName.set(normKey, []);
    }
    groupedByName.get(normKey).push(c);
  }
  const normalized = Array.from(groupedByName.values()).map(normalizeHearthstoneGroup);
  state.apiCaches.hs_norm = normalized;
  return normalized;
}

let hearthstoneOfficialImageIndexPromise = null;

async function getHearthstoneOfficialImageIndex() {
  if (!hearthstoneOfficialImageIndexPromise) {
    hearthstoneOfficialImageIndexPromise = (async () => {
      const [cards, images] = await Promise.all([
        fetchCachedJson('hs', 'https://api.hearthstonejson.com/v1/latest/enUS/cards.collectible.json'),
        fetchWithCorsMirrorFallback([
          'https://raw.githubusercontent.com/WCIchigo/hsguru-data/main/cards_en.json',
          'https://cdn.jsdelivr.net/gh/WCIchigo/hsguru-data@main/cards_en.json'
        ])
      ]);
      if (!Array.isArray(cards) || !cards.length || !images || Array.isArray(images) || typeof images !== 'object') {
        throw new Error('The Hearthstone card image catalog could not be loaded.');
      }
      const index = new Map();
      cards.forEach(card => {
        const hash = images[String(card.dbfId)]?.img;
        if (typeof card.id === 'string' && typeof hash === 'string' && /^[a-f0-9]{64}$/i.test(hash)) {
          index.set(card.id, `https://d15f34w2p8l1cc.cloudfront.net/hearthstone/${hash}.png`);
        }
      });
      if (!index.size) throw new Error('The Hearthstone card image catalog contained no usable images.');
      return index;
    })().catch(error => {
      hearthstoneOfficialImageIndexPromise = null;
      throw error;
    });
  }
  return hearthstoneOfficialImageIndexPromise;
}

async function getHearthstoneOfficialImageCandidates(printings) {
  const index = await getHearthstoneOfficialImageIndex();
  return printings.flatMap(printing => {
    const url = index.get(printing.id);
    return url ? [{ url, label: printing.label, alternate: printing.alternate }] : [];
  });
}

// Full Multi-Set Pokémon TCG Pool via CORS-open GitHub JSON repository (PokemonTCG/pokemon-tcg-data)
async function getCompletePokemonPool(nameFilter = '') {
  if (!state.apiCaches.pkmSetIndex) {
    const setsIndex = await fetchWithCorsMirrorFallback([
      'https://raw.githubusercontent.com/PokemonTCG/pokemon-tcg-data/master/sets/en.json',
      'https://cdn.jsdelivr.net/gh/PokemonTCG/pokemon-tcg-data@master/sets/en.json'
    ]);
    if (Array.isArray(setsIndex) && setsIndex.length > 0) {
      state.apiCaches.pkmSetIndex = setsIndex;
    }
  }

  if (state.apiCaches.pkm && state.apiCaches.pkm.length > 0 && !nameFilter) return state.apiCaches.pkm;
  const fromIdb = await idbGetDataset('norm_pkm_v5');
  if (Array.isArray(fromIdb) && fromIdb.length > 1000 && !nameFilter) {
    state.apiCaches.pkm = fromIdb;
    return fromIdb;
  }

  const defaultSetIds = [
    'base1', 'base2', 'base3', 'base4', 'base5', 'gym1', 'gym2',
    'neo1', 'neo2', 'neo3', 'neo4', 'ecard1', 'ex1', 'ex3', 'ex8',
    'dp1', 'pl1', 'hgss1', 'bw1', 'bw11', 'xy1', 'xy7', 'xy12',
    'sm1', 'sm9', 'sm12', 'swsh1', 'swsh4', 'swsh7', 'swsh12pt5',
    'sv1', 'sv2', 'sv3pt5', 'sv4pt5', 'sv6', 'sv8'
  ];
  const allSetMeta = Array.isArray(state.apiCaches.pkmSetIndex) ? state.apiCaches.pkmSetIndex : [];
  const setMap = new Map(allSetMeta.map(s => [s.id, s]));

  const targetIds = nameFilter && allSetMeta.length > 0
    ? allSetMeta.map(s => s.id)
    : defaultSetIds;

  const settled = await Promise.allSettled(
    targetIds.map(async (sid) => {
      const cachedSet = state.apiCaches[`pkm_set_${sid}`];
      if (cachedSet) return cachedSet;
      const rawArr = await fetchWithCorsMirrorFallback([
        `https://raw.githubusercontent.com/PokemonTCG/pokemon-tcg-data/master/cards/en/${sid}.json`,
        `https://cdn.jsdelivr.net/gh/PokemonTCG/pokemon-tcg-data@master/cards/en/${sid}.json`
      ]);
      if (!Array.isArray(rawArr)) return [];
      const meta = setMap.get(sid) || { id: sid, name: sid.toUpperCase(), releaseDate: '2000-01-01' };
      const norm = rawArr.map(r => normalizePokemonCard({
        ...r,
        set: r.set || meta
      }));
      state.apiCaches[`pkm_set_${sid}`] = norm;
      return norm;
    })
  );

  const combined = settled.filter(r => r.status === 'fulfilled').flatMap(r => r.value);
  if (combined.length > 0) {
    state.apiCaches.pkm = combined;
    if (!nameFilter) idbSetDataset('norm_pkm_v5', combined);
    return combined;
  }
  return [];
}

// Same-named Pokémon cards are one card; every set release is a selectable printing that keeps its own stats and text.
function getPokemonCardId(name) {
  return `pkm_name_${encodeURIComponent(String(name || '').trim().toLowerCase()).replace(/'/g, '%27')}`;
}

function groupPokemonPrintings(printings) {
  const releaseDate = card => card.versions?.[0]?.setInfo?.match(/\((\d{4}\/\d{2}\/\d{2})\)/)?.[1] || String(card.originalYear || '');
  const grouped = new Map();
  [...printings].sort((a, b) => releaseDate(a).localeCompare(releaseDate(b))).forEach(printing => {
    const id = getPokemonCardId(printing.name);
    if (!grouped.has(id)) grouped.set(id, []);
    grouped.get(id).push(printing);
  });

  const aliasToCanonical = new Map();
  const cards = Array.from(grouped, ([id, group]) => {
    const versions = group.map((printing, idx) => {
      aliasToCanonical.set(printing.id, id);
      const version = printing.versions[0];
      return {
        ...version,
        id: getVersionPreferenceKey(version),
        label: version.label.replace(/^1st: /, idx === 0 ? '1st: ' : `#${idx + 1}: `),
        faces: [{
          id: 'front',
          label: 'Front',
          name: printing.name,
          imageUrl: version.imageUrl,
          typeLine: printing.typeLine,
          statsText: printing.statsText,
          rulesText: printing.rulesText
        }]
      };
    });
    return { ...group[0], id, versions, selectedVersionIdx: 0 };
  });

  migratePokemonCards(aliasToCanonical, new Map(cards.map(card => [card.id, card])));
  cards.forEach(card => { card.selectedVersionIdx = getPreferredVersionIdx(card); });
  return cards;
}

// Moves decks, points and printing choices saved against a single printing onto the merged card.
function migratePokemonCards(aliasToCanonical, cardsById) {
  const keyFor = card => getCardPreferenceKey({ sourceGame: 'PKM', name: card.name });
  let changed = false;
  aliasToCanonical.forEach((canonicalId, oldId) => {
    const oldKey = `PKM::${oldId}`;
    const newKey = keyFor(cardsById.get(canonicalId));
    [state.preferredVersions, state.customCardVersions, ...state.decks.map(deck => deck.deckPreferredVersions)]
      .forEach(store => {
        if (!store || store[oldKey] === undefined) return;
        if (store[newKey] === undefined) store[newKey] = store[oldKey];
        delete store[oldKey];
        changed = true;
      });
  });

  // Saved copies may hold printings that are absent from this pool.
  [...state.decks.flatMap(deck => deck.cards || []), ...state.bookmarkedCards].forEach(entry => {
    const card = cardsById.get(aliasToCanonical.get(entry.id));
    if (!card) return;
    (entry.versions || []).forEach(version => {
      const id = getVersionPreferenceKey(version);
      if (!card.versions.some(existing => getVersionPreferenceKey(existing) === id)) card.versions.push({ ...version, id });
    });
  });

  migrateSwuCardIds(aliasToCanonical, cardsById);
  if (changed) saveAllStateToStorage();
}

function queryPokemonPrintings(printings, clauses) {
  const matches = printings.filter(card => cardMatchesUnifiedSyntax(card, clauses));
  const matchedVersions = new Set(matches.map(card => getVersionPreferenceKey(card.versions[0])));
  const names = new Set(matches.map(card => getPokemonCardId(card.name)));
  return groupPokemonPrintings(printings.filter(card => names.has(getPokemonCardId(card.name)))).map(card => {
    if (!matchedVersions.has(getVersionPreferenceKey(card.versions[card.selectedVersionIdx]))) {
      card._matchedVersionIdx = card.versions.findIndex(version => matchedVersions.has(getVersionPreferenceKey(version)));
    }
    return card;
  });
}

function extractSwuCards(payload) {
  const candidates = [
    Array.isArray(payload) ? payload : null,
    payload?.data,
    payload?.cards,
    payload?.results,
    payload?.data?.cards,
    payload?.data?.results,
    payload?.response?.cards,
    payload?.response?.data
  ];
  return candidates.find(Array.isArray) || [];
}

function extractSwuFeed(payload) {
  if (!Array.isArray(payload?.cards) || !Array.isArray(payload?.sets) || !Array.isArray(payload?.variants)) return null;
  if (!payload.cards.length || payload.cards.some(card => !card.id || !card.set || card.n == null || !card.name)) return null;
  const rarityNames = { C: 'Common', U: 'Uncommon', R: 'Rare', L: 'Legendary', S: 'Special' };
  const artUrl = art => art ? `https://cdn.swu-db.com/images/cards/${art}` : '';
  const cardsById = new Map(payload.cards.map(card => [card.id, card]));
  if (payload.variants.some(variant =>
    !cardsById.has(variant.base) || String(variant.id || '').lastIndexOf('-') < 1 || !variant.number
  )) return null;
  const convert = (card, set, number, variant, art, backArt) => ({
    Set: set,
    Number: String(number),
    Name: card.name,
    Subtitle: card.sub,
    Type: card.type,
    Aspects: card.aspects,
    Traits: card.traits,
    Cost: card.cost,
    Power: card.power,
    HP: card.hp,
    FrontText: card.text,
    BackText: card.backText,
    DoubleSided: Boolean(card.backArt),
    Rarity: rarityNames[card.rarity] || card.rarity,
    VariantType: variant,
    FrontArt: artUrl(art),
    BackArt: artUrl(backArt)
  });
  const cards = payload.cards.map(card => convert(card, card.set, card.n, 'Normal', card.art, card.backArt));
  payload.variants.forEach(variant => {
    const base = cardsById.get(variant.base);
    const separator = String(variant.id || '').lastIndexOf('-');
    const set = variant.id.slice(0, separator);
    const number = String(variant.number);
    const artNumber = number.replace(/F$/i, '').padStart(3, '0');
    cards.push(convert(base, set, number, variant.label, `${set}/${artNumber}.png`,
      base.backArt ? `${set}/${artNumber}-b.png` : ''));
  });
  const dates = new Map(payload.sets.filter(set => set.code && set.released).map(set => [set.code, set.released]));
  return { cards, dates };
}

async function fetchSwuCatalog() {
  const directUrl = 'https://api.swu-db.com/cards/search?q=*';
  const urls = [
    directUrl,
    `https://corsproxy.io/?${encodeURIComponent(directUrl)}`,
    `https://api.allorigins.win/get?url=${encodeURIComponent(directUrl)}`,
    `https://api.codetabs.com/v1/proxy?quest=${encodeURIComponent(directUrl)}`
  ];
  const emptyResponses = [];

  for (const url of urls) {
    const payload = await fetchWithCorsMirrorFallback([url]);
    const cards = extractSwuCards(payload).filter(card =>
      (card.Set || card.set) && (card.Number || card.number) && (card.Name || card.name)
    );
    if (cards.length > 0) return cards;
    emptyResponses.push(url);
  }

  const sets = await fetchWithCorsMirrorFallback(['https://api.swu-db.com/sets']);
  if (Array.isArray(sets) && sets.length > 0) {
    const cards = [];
    const failedSets = [];
    const batchSize = 6;

    for (let i = 0; i < sets.length; i += batchSize) {
      const batch = sets.slice(i, i + batchSize);
      const settled = await Promise.allSettled(batch.map(async set => {
        const setId = set.setId || set.Set || set.id;
        if (!setId) throw new Error('SWU set entry has no set ID.');
        const payload = await fetchWithCorsMirrorFallback([
          `https://api.swu-db.com/cards/${encodeURIComponent(setId)}`
        ]);
        const setCards = extractSwuCards(payload).filter(card =>
          (card.Set || card.set) && (card.Number || card.number) && (card.Name || card.name)
        );
        if (setCards.length === 0) throw new Error(`SWU set ${setId} returned no cards.`);
        return setCards;
      }));

      settled.forEach((result, index) => {
        if (result.status === 'fulfilled') cards.push(...result.value);
        else failedSets.push(batch[index].setId || batch[index].Set || batch[index].id || 'unknown');
      });
    }

    if (failedSets.length === 0 && cards.length > 0) return cards;
    throw new Error(`SWU full-catalog endpoints returned no cards (${emptyResponses.length} checked), and the set-by-set fallback failed for ${failedSets.length} of ${sets.length} sets.`);
  }

  throw new Error(`SWU API returned no cards from its full-catalog endpoint (${emptyResponses.length} endpoints checked).`);
}

async function fetchSwuSetReleaseDates() {
  const baseUrl = 'https://api.swu-db.com/sets';
  const sets = await fetchWithCorsMirrorFallback([
    baseUrl,
    `https://corsproxy.io/?${encodeURIComponent(baseUrl)}`,
    `https://api.allorigins.win/get?url=${encodeURIComponent(baseUrl)}`,
    `https://api.codetabs.com/v1/proxy?quest=${encodeURIComponent(baseUrl)}`
  ]);
  if (!Array.isArray(sets)) {
    console.warn('SWU set release dates could not be loaded; printings will be ordered by set code.');
    return new Map();
  }

  const dates = new Map();
  sets.forEach(set => {
    if (!set.setId || !set.releaseDate) return;
    const date = new Date(set.releaseDate);
    if (!Number.isNaN(date.getTime())) dates.set(set.setId, date.toISOString().slice(0, 10));
  });
  sets.forEach(set => {
    if (set.setId && !dates.has(set.setId) && set.parentSetId && dates.has(set.parentSetId)) {
      dates.set(set.setId, dates.get(set.parentSetId));
    }
  });
  return dates;
}

function migrateSwuCardIds(aliasToCanonical, cardsById) {
  let changed = false;
  const resolveId = id => Array.isArray(id)
    ? id.map(alias => aliasToCanonical.get(alias)).find(Boolean)
    : aliasToCanonical.get(id);
  const remapFeatureKey = key => {
    if (typeof key !== 'string') return key;
    const separator = key.indexOf('::');
    if (separator < 0) return key;
    const zoneId = key.slice(0, separator);
    const cardId = key.slice(separator + 2);
    const canonicalId = aliasToCanonical.get(cardId);
    return canonicalId ? `${zoneId}::${canonicalId}` : key;
  };

  state.decks.forEach(deck => {
    const mergedCards = [];
    (deck.cards || []).forEach(entry => {
      const canonicalId = resolveId(entry.id);
      if (!canonicalId) {
        mergedCards.push(entry);
        return;
      }
      const card = cardsById.get(canonicalId);
      const preferredVersion = getVersionPreferenceKey(entry.versions?.[entry.selectedVersionIdx] || {});
      entry.id = canonicalId;
      entry.versions = card.versions;
      entry.faces = card.faces;
      const selectedIdx = card.versions.findIndex(version => getVersionPreferenceKey(version) === preferredVersion);
      entry.selectedVersionIdx = selectedIdx >= 0 ? selectedIdx : getPreferredVersionIdx(card);
      const duplicate = mergedCards.find(item => item.id === canonicalId && getCardZone(item) === getCardZone(entry));
      if (duplicate) {
        duplicate.quantity = (Number(duplicate.quantity) || 1) + (Number(entry.quantity) || 1);
        duplicate.tags = Array.from(new Set([...(duplicate.tags || []), ...(entry.tags || [])]));
      } else {
        mergedCards.push(entry);
      }
      changed = true;
    });
    if (changed) {
      deck.cards = mergedCards;
      if (deck.exemplarFeatureId) deck.exemplarFeatureId = remapFeatureKey(deck.exemplarFeatureId);
      if (Array.isArray(deck.sampleFeatureCardIds)) {
        deck.sampleFeatureCardIds = [...new Set(deck.sampleFeatureCardIds.map(remapFeatureKey))];
      }
    }
  });

  state.formats.forEach(format => {
    const overrides = format.cardPointOverrides || {};
    const entries = format.cardPointEntries || {};
    aliasToCanonical.forEach((canonicalId, oldId) => {
      if (oldId === canonicalId) return;
      if (Object.prototype.hasOwnProperty.call(overrides, oldId)) {
        if (!Object.prototype.hasOwnProperty.call(overrides, canonicalId)) overrides[canonicalId] = overrides[oldId];
        delete overrides[oldId];
        changed = true;
      }
      if (entries[oldId]) {
        if (!entries[canonicalId]) entries[canonicalId] = entries[oldId];
        delete entries[oldId];
        changed = true;
      }
    });
    format.cardPointOverrides = overrides;
    format.cardPointEntries = entries;
  });

  const bookmarkIds = new Set();
  ['cardRecordValues', 'cardPointValues'].forEach(key => {
    const values = state.recordPointConfig[key] || {};
    aliasToCanonical.forEach((canonicalId, oldId) => {
      if (oldId === canonicalId || !Object.prototype.hasOwnProperty.call(values, oldId)) return;
      if (!Object.prototype.hasOwnProperty.call(values, canonicalId)) values[canonicalId] = values[oldId];
      delete values[oldId];
      changed = true;
    });
    state.recordPointConfig[key] = values;
  });
  state.bookmarkedCards = state.bookmarkedCards.filter(bookmark => {
    const canonicalId = resolveId(bookmark.id);
    if (canonicalId) {
      bookmark.id = canonicalId;
      const card = cardsById.get(canonicalId);
      bookmark.versions = card.versions;
      bookmark.faces = card.faces;
      changed = true;
    }
    if (bookmarkIds.has(bookmark.id)) {
      changed = true;
      return false;
    }
    bookmarkIds.add(bookmark.id);
    return true;
  });
  if (changed) saveAllStateToStorage();
}

function getSwuVersionPriority(version) {
  if (!version.isHyperspace && !version.isFoil) return 0;
  if (version.isHyperspace && !version.isFoil) return 1;
  if (!version.isHyperspace && version.isFoil) return 2;
  return 3;
}

function mergeSwuPrintingVersion(versions, incomingVersion) {
  const variantGroup = incomingVersion.variantGroup || 'standard';
  const existingIndex = versions.findIndex(version =>
    version.setCode === incomingVersion.setCode &&
    (version.variantGroup || 'standard') === variantGroup &&
    Boolean(version.isHyperspace) === Boolean(incomingVersion.isHyperspace)
  );
  if (existingIndex < 0) {
    versions.push(incomingVersion);
    return;
  }
  if (getSwuVersionPriority(incomingVersion) < getSwuVersionPriority(versions[existingIndex])) {
    versions[existingIndex] = incomingVersion;
  }
}

// SWU catalog from the browser-accessible feed, with SWU-DB as a fallback.
async function getCompleteSwuPool() {
  if (state.apiCaches.swu && state.apiCaches.swu.length > 0) return state.apiCaches.swu;
  const fromIdb = await idbGetDataset('norm_swu_live_v18');
  if (Array.isArray(fromIdb) && fromIdb.length > 0) {
    state.apiCaches.swu = fromIdb;
    return fromIdb;
  }

  const feed = extractSwuFeed(await fetchWithCorsMirrorFallback([
    'https://ellismiller.github.io/unlimited-card-feed/swu_catalog.json',
    'https://raw.githubusercontent.com/ellismiller/unlimited-card-feed/main/docs/swu_catalog.json'
  ]));
  if (!feed) console.warn('SWU card feed unavailable or invalid; trying SWU-DB directly.');
  const [rawCards, swuReleaseDates] = feed
    ? [feed.cards, feed.dates]
    : await Promise.all([fetchSwuCatalog(), fetchSwuSetReleaseDates()]);
  const fetched = rawCards.map(normalizeSwuRawCard);
  const grouped = new Map();
  fetched.forEach(card => {
    const existing = grouped.get(card.identityKey);
    if (!existing) {
      grouped.set(card.identityKey, { ...card, legacyIds: [card.id] });
      return;
    }
    if (!existing.legacyIds.includes(card.id)) existing.legacyIds.push(card.id);
    card.versions.forEach(version => mergeSwuPrintingVersion(existing.versions, version));
  });

  const finalSwu = Array.from(grouped.values());
  finalSwu.forEach(card => {
    card.versions.forEach(version => {
      version.releaseDate = swuReleaseDates.get(version.setCode) || '';
      if (version.releaseDate) version.year = Number(version.releaseDate.slice(0, 4));
    });
    card.versions.sort((a, b) =>
      (a.releaseDate || '9999-99-99').localeCompare(b.releaseDate || '9999-99-99') ||
      a.printingId.localeCompare(b.printingId)
    );
    card.originalYear = card.versions[0]?.year || card.originalYear;
    card.faces = card.versions[0]?.faces || card.faces;
    card.imageUrl = card.versions[0]?.imageUrl || card.imageUrl;
    card.legacyIds.sort((a, b) => a.localeCompare(b));
  });

  const referencedIds = new Set([
    ...state.decks.flatMap(deck => (deck.cards || []).flatMap(card => Array.isArray(card.id) ? card.id : [card.id])),
    ...state.bookmarkedCards.flatMap(card => Array.isArray(card.id) ? card.id : [card.id]),
    ...state.formats.flatMap(format => Object.keys(format.cardPointOverrides || {})),
    ...Object.keys(state.recordPointConfig.cardRecordValues || {}),
    ...Object.keys(state.recordPointConfig.cardPointValues || {})
  ]);
  const aliasToCanonical = new Map();
  finalSwu.forEach(card => {
    const canonicalId = card.legacyIds.find(id => referencedIds.has(id)) || card.legacyIds[0];
    card.id = canonicalId;
    card.selectedVersionIdx = getPreferredVersionIdx(card);
    card.legacyIds.forEach(id => aliasToCanonical.set(id, canonicalId));
    delete card.legacyIds;
  });
  const cardsById = new Map(finalSwu.map(card => [card.id, card]));
  migrateSwuCardIds(aliasToCanonical, cardsById);
  state.apiCaches.swu = finalSwu;
  idbSetDataset('norm_swu_live_v18', finalSwu);
  return finalSwu;
}

function normalizeChaoticCard(raw, index) {
  const cardType = raw.cardtype || 'Card';
  const tribe = raw.tribe || '';
  const elements = raw.elements || '';
  const number = raw.id || '';
  const set = raw.set || 'Unknown Set';
  const flavorText = raw.flavor || raw.flavortext || raw.falvor || '';
  const numericValue = value => value !== undefined && value !== null && value !== '' && Number.isFinite(Number(value))
    ? Number(value)
    : null;
  const statLabels = cardType === 'Creature'
    ? [['Courage', raw.courage], ['Power', raw.power], ['Wisdom', raw.wisdom], ['Speed', raw.speed], ['Energy', raw.energy], ['Mugic', raw.mugic]]
    : cardType === 'Attack'
      ? [['BP', raw.bp], ['Base', raw.base], ['Fire', raw.fire], ['Air', raw.air], ['Earth', raw.earth], ['Water', raw.water]]
      : cardType === 'Mugic'
        ? [['Mugic Cost', raw.cost]]
        : cardType === 'Location'
          ? [['Initiative', raw.initiative]]
          : [];
  const statsText = statLabels
    .filter(([, value]) => value !== undefined && value !== null && value !== '')
    .map(([label, value]) => `${label} ${value}`)
    .join(' · ');
  const rulesText = [
    raw.ability && `Ability: ${raw.ability}`,
    raw.brainwashed && `Brainwashed: ${raw.brainwashed}`,
    flavorText && `Flavor: ${flavorText}`
  ].filter(Boolean).join('\n\n');
  const imageUrl = set !== 'Unknown Set' && number
    ? `https://raw.githubusercontent.com/mda9ish/chaotic-api/master/assets/${encodeURIComponent(set)}/${encodeURIComponent(number)}.png`
    : '';
  const card = {
    id: `chaotic_${cardType}_${set}_${number}_${index}`.toLowerCase().replace(/[^a-z0-9_]/g, '_'),
    sourceGame: 'CHAOTIC',
    name: raw.name,
    category: inferEclecticaCategory(`${cardType} ${raw.types || ''}`),
    colorText: [tribe, elements].filter(Boolean).join(' · ') || 'Neutral',
    rarity: raw.rarity || 'Common',
    numericCost: Math.max(0, numericValue(raw.cost) ?? numericValue(raw.bp) ?? 0),
    atkNum: numericValue(cardType === 'Creature' ? raw.power : raw.base),
    defNum: numericValue(cardType === 'Creature' ? raw.energy : null),
    originalYear: 2006,
    isDigitalOnly: false,
    statsText: statsText || cardType,
    typeLine: `${cardType}${raw.types ? ` — ${raw.types}` : ''}`,
    rulesText: rulesText || 'Chaotic TCG card.',
    selectedVersionIdx: 0,
    versions: [{
      label: `1st: ${set} #${number}`,
      setInfo: `Chaotic (${set} #${number})`,
      year: 2006,
      imageUrl
    }]
  };
  card.selectedVersionIdx = getPreferredVersionIdx(card);
  return card;
}

async function getCompleteChaoticPool() {
  if (state.apiCaches.chaotic && state.apiCaches.chaotic.length > 0) return state.apiCaches.chaotic;
  const fromIdb = await idbGetDataset('norm_chaotic_v2');
  if (Array.isArray(fromIdb) && fromIdb.length > 0) {
    state.apiCaches.chaotic = fromIdb;
    return fromIdb;
  }

  const cardTypes = [
    ['creatures', 'Creature'],
    ['attacks', 'Attack'],
    ['battlegear', 'Battlegear'],
    ['locations', 'Location'],
    ['mugic', 'Mugic']
  ];
  const groups = await Promise.all(cardTypes.map(async ([file, cardType]) => {
    const path = `csv/${file}.csv`;
    const csv = await fetchCsvWithFallback([
      `https://raw.githubusercontent.com/mda9ish/chaotic-api/master/${path}`,
      `https://cdn.jsdelivr.net/gh/mda9ish/chaotic-api@master/${path}`
    ]);
    return parseCsvRecords(csv).map(raw => ({ ...raw, cardtype: cardType }));
  }));
  const cards = groups.flat().map((raw, index) => normalizeChaoticCard(raw, index));
  if (cards.length === 0) {
    throw new Error('Chaotic card source returned no records.');
  }

  state.apiCaches.chaotic = cards;
  idbSetDataset('norm_chaotic_v2', cards);
  return cards;
}

// Witcher 3 Gwent cards from the public gwentcards.github.io catalog.
async function getCompleteGwentPool() {
  if (state.apiCaches.gwent && state.apiCaches.gwent.length > 0) return state.apiCaches.gwent;
  const fromIdb = await idbGetDataset('norm_gwent_witcher3_v1');
  if (Array.isArray(fromIdb) && fromIdb.length > 0) {
    state.apiCaches.gwent = fromIdb;
    return fromIdb;
  }

  const directUrl = 'https://gwentcards.github.io/cards.json';
  const payload = await fetchWithCorsMirrorFallback([
    directUrl,
    `https://corsproxy.io/?${encodeURIComponent(directUrl)}`,
    `https://api.allorigins.win/get?url=${encodeURIComponent(directUrl)}`
  ]);
  const entries = Array.isArray(payload?.cards) ? payload.cards : [];
  if (entries.length === 0) {
    throw new Error('Witcher 3 Gwent API returned no cards.');
  }

  const cards = entries
    .filter(entry => entry && typeof entry.name === 'string' && entry.name.trim())
    .map((entry, index) => {
      const card = normalizeBuiltInDatabaseEntry('GWENT', {
        name: entry.name,
        type: 'Gwent Card',
        color: entry.deck || 'Neutral',
        rarity: 'Common',
        cost: 0,
        year: 2015,
        set: entry.expansion || 'The Witcher 3',
        rules: [entry.type, entry.details].filter(Boolean).join(' — '),
        img: entry.picture
          ? `https://gwentcards.github.io/pictures/${encodeURIComponent(entry.picture)}`
          : ''
      });
      card.id = `gwent_w3_${index}_${entry.name.toLowerCase().replace(/[^a-z0-9]/g, '_')}`;
      return card;
    });
  if (cards.length === 0) {
    throw new Error('Witcher 3 Gwent API returned no valid card records.');
  }

  state.apiCaches.gwent = cards;
  idbSetDataset('norm_gwent_witcher3_v1', cards);
  return cards;
}

// Full Flesh and Blood Card Database via CORS-open GitHub JSON dataset (the-fab-cube/flesh-and-blood-cards)
async function getCompleteFabPool() {
  if (state.apiCaches.fab && state.apiCaches.fab.length > 50) return state.apiCaches.fab;
  const fromIdb = await idbGetDataset('norm_fab_v3');
  if (Array.isArray(fromIdb) && fromIdb.length > 50) {
    state.apiCaches.fab = fromIdb;
    return fromIdb;
  }

  const rawData = await fetchWithCorsMirrorFallback([
    'https://raw.githubusercontent.com/the-fab-cube/flesh-and-blood-cards/develop/json/english/card.json',
    'https://cdn.jsdelivr.net/gh/the-fab-cube/flesh-and-blood-cards@develop/json/english/card.json'
  ]);

  if (Array.isArray(rawData) && rawData.length > 0) {
    const mapped = rawData.map(raw => {
      const printings = Array.isArray(raw.printings) ? raw.printings : [];
      const firstPrint = printings || {};
      const pitchLabel = raw.pitch === '1' ? 'Red' : (raw.pitch === '2' ? 'Yellow' : (raw.pitch === '3' ? 'Blue' : 'Generic'));
      const fullName = raw.pitch ? `${raw.name} (${pitchLabel})` : raw.name;
      const costNum = raw.cost !== undefined && raw.cost !== '' && !isNaN(Number(raw.cost)) ? Number(raw.cost) : 0;
      const pwrNum = raw.power !== undefined && raw.power !== '' && !isNaN(Number(raw.power)) ? Number(raw.power) : null;
      const defNum = raw.defense !== undefined && raw.defense !== '' && !isNaN(Number(raw.defense)) ? Number(raw.defense) : (raw.health ? Number(raw.health) : null);

      const versions = printings.length > 0
        ? printings.map((p, idx) => ({
            label: `${idx === 0 ? '1st: ' : `#${idx + 1}: `}${p.set_id || 'FAB'} (${p.id || ''})`,
            setInfo: `Flesh and Blood (${p.set_id || 'FAB'} #${p.id || ''})`,
            year: 2019,
            imageUrl: p.image_url || ''
          }))
        : [{ label: '1st: Original Printing', setInfo: 'Flesh and Blood', year: 2019, imageUrl: '' }];

      const card = {
        id: `fab_${(raw.unique_id || fullName).toLowerCase().replace(/[^a-z0-9]/g, '_')}`,
        sourceGame: 'FAB',
        name: fullName,
        category: inferEclecticaCategory(raw.type_text || (raw.types || []).join(' ')),
        colorText: `${pitchLabel} ${(raw.classes || []).join(' ')}`.trim(),
        rarity: firstPrint.rarity || 'Common',
        numericCost: Math.max(0, costNum),
        atkNum: pwrNum,
        defNum: defNum,
        originalYear: 2019,
        isDigitalOnly: false,
        statsText: `Cost ${raw.cost ?? 0}${pwrNum !== null ? ` · ATK ${pwrNum}` : ''}${defNum !== null ? ` · DEF ${defNum}` : ''}`,
        typeLine: raw.type_text || (raw.types || []).join(' ') || 'FaB Card',
        rulesText: raw.functional_text_plain || raw.functional_text || 'Flesh and Blood card.',
        selectedVersionIdx: 0,
        versions
      };
      card.selectedVersionIdx = getPreferredVersionIdx(card);
      return card;
    });

    state.apiCaches.fab = mapped;
    idbSetDataset('norm_fab_v3', mapped);
    return mapped;
  }

  return [];
}

async function querySingleGameSource(gameId, clauses, rawSearchString, exactFuzzy = false) {
  const explicitNameTok = clauses.find(c => c.op === 'NAME' && !c.negated)?.val || '';
  const strippedPlain = rawSearchString.replace(/-?[a-zA-Z]+(?:<=|>=|=|<|>|:)"[^"]+"/g, '').replace(/-?[a-zA-Z]+(?:<=|>=|=|<|>|:)[^\s]+/g, '').trim();
  const nameToken = explicitNameTok || strippedPlain || '';

  let rawResults = [];

  if (gameId === 'CUSTOM') {
    rawResults = state.customCardPool
      .filter(c => cardMatchesUnifiedSyntax(c, clauses))
      .map(c => ({ ...c, selectedVersionIdx: getPreferredVersionIdx(c) }));
  } else if (gameId === 'SWU') {
    const pool = await getCompleteSwuPool();
    rawResults = pool.filter(c => cardMatchesUnifiedSyntax(c, clauses));
  } else if (gameId === 'CHAOTIC') {
    const pool = await getCompleteChaoticPool();
    rawResults = pool.filter(c => cardMatchesUnifiedSyntax(c, clauses));
  } else if (gameId === 'GWENT') {
    const pool = await getCompleteGwentPool();
    rawResults = pool.filter(c => cardMatchesUnifiedSyntax(c, clauses));
  } else if (gameId === 'FAB') {
    const pool = await getCompleteFabPool();
    rawResults = pool.filter(c => cardMatchesUnifiedSyntax(c, clauses));
  } else if (gameId === 'KRY') {
    const pool = await getCompleteKryptikPool();
    rawResults = pool.filter(c => cardMatchesUnifiedSyntax(c, clauses));
  } else if (gameId === 'CONQUEST') {
    const pool = await getCompleteConquestPool();
    rawResults = pool
      .filter(c => cardMatchesUnifiedSyntax(c, clauses))
      .sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
  } else if (gameId === 'WARPFORGE') {
    const pool = await getCompleteWarpforgePool();
    rawResults = pool
      .filter(c => cardMatchesUnifiedSyntax(c, clauses))
      .sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
  } else {
    try {
      if (gameId === 'MTG') {
        const scryfallQ = rawSearchString.replace(/\bg:[a-zA-Z0-9_]+\b/gi, '').trim() || nameToken || 'year>=1993';
        if (exactFuzzy && nameToken) {
          const data = await fetchScryfallJson(`https://api.scryfall.com/cards/named?fuzzy=${encodeURIComponent(nameToken)}`);
          const normalized = data.object === 'card' ? [normalizeScryfallCard(data)].filter(c => cardMatchesUnifiedSyntax(c, clauses)) : [];
          if (normalized.length > 0) await hydrateScryfallAllPrintings(normalized);
          rawResults = normalized;
        } else {
          // Follow Scryfall pagination until the complete result set has been read.
          let nextUrl = `https://api.scryfall.com/cards/search?q=${encodeURIComponent(scryfallQ)}&order=released&dir=asc&unique=cards`;
          const rawList = [];
          const visitedPages = new Set();
          while (nextUrl) {
            if (visitedPages.has(nextUrl)) {
              throw new Error('Scryfall repeated a pagination URL before completing the search.');
            }
            visitedPages.add(nextUrl);
            const data = await fetchScryfallJson(nextUrl);
            if (Array.isArray(data.data)) rawList.push(...data.data);
            nextUrl = data.has_more && data.next_page ? data.next_page : null;
          }
          rawResults = rawList.map(normalizeScryfallCard).filter(c => cardMatchesUnifiedSyntax(c, clauses));
        }
      } else if (gameId === 'YGO') {
        const allYgo = await fetchCachedJson('ygo', 'https://db.ygoprodeck.com/api/v7/cardinfo.php');
        if (allYgo.length > 0) {
          const sub = exactFuzzy && nameToken
            ? allYgo.filter(r => r.name.toLowerCase().includes(nameToken.toLowerCase()))
            : allYgo;
          rawResults = sub.map(normalizeYugiohCard).filter(c => cardMatchesUnifiedSyntax(c, clauses));
        }
      } else if (gameId === 'PKM') {
        const pool = await getCompletePokemonPool(nameToken);
        if (pool.length > 0) rawResults = queryPokemonPrintings(pool, clauses);
        if (rawResults.length === 0 && nameToken) {
          const qParam = exactFuzzy
            ? `q=name:"${encodeURIComponent(nameToken.replace(/"/g, ''))}"`
            : `q=name:*${encodeURIComponent(nameToken.replace(/"/g, ''))}*`;
          const res = await fetch(`https://api.pokemontcg.io/v2/cards?${qParam}&orderBy=set.releaseDate&pageSize=120`);
          if (res.ok) {
            const data = await readUtf8ResponseJson(res);
            rawResults = queryPokemonPrintings((Array.isArray(data.data) ? data.data : []).map(normalizePokemonCard), clauses);
          }
        }
      } else if (gameId === 'HS') {
        const cleanHs = await getCleanHearthstonePool();
        rawResults = cleanHs.filter(c => cardMatchesUnifiedSyntax(c, clauses));
      } else if (gameId === 'LOR') {
        const queryTerm = nameToken || 'a';
        const res = await fetch(`https://api.lorcast.com/v0/cards/search?q=${encodeURIComponent(queryTerm)}`);
        if (res.ok) {
          const data = await readUtf8ResponseJson(res);
          rawResults = (Array.isArray(data.results) ? data.results : []).map(normalizeLorcanaCard).filter(c => cardMatchesUnifiedSyntax(c, clauses));
        }
      } else if (gameId === 'ANR') {
        const allAnr = await fetchCachedJson('anr', 'https://netrunnerdb.com/api/2.0/public/cards');
        rawResults = allAnr.map(normalizeNetrunnerCard).filter(c => cardMatchesUnifiedSyntax(c, clauses));
      } else if (gameId === 'AHC') {
        const allArkham = await fetchCachedJson('arkham', 'https://arkhamdb.com/api/public/cards/');
        rawResults = allArkham.filter(c => c.imagesrc).map(normalizeArkhamCard).filter(c => cardMatchesUnifiedSyntax(c, clauses));
      } else if (gameId === 'LOTR') {
        const allLotr = await fetchCachedJson('lotr', 'https://ringsdb.com/api/public/cards/');
        rawResults = allLotr.filter(c => c.imagesrc).map(normalizeLotrCard).filter(c => cardMatchesUnifiedSyntax(c, clauses));
      } else if (gameId === 'MC') {
        const allMc = await fetchCachedJson('mc', 'https://marvelcdb.com/api/public/cards/');
        rawResults = allMc.filter(c => c.imagesrc).map(normalizeMarvelCard).filter(c => cardMatchesUnifiedSyntax(c, clauses));
      }
    } catch (e) {
      console.error(`${gameId} card query failed:`, e);
      throw e;
    }
  }

  // Hard invariant: every card returned from querySingleGameSource(gameId) MUST carry sourceGame === gameId
  const setClause = clauses.find(c => c.op === 'FILTER' && !c.negated && ['s', 'e', 'set'].includes(c.field));
  const printingSpecified = Boolean(setClause || (gameId === 'MTG' && /(?:^|\s)-?(?:lang|edition|cn|number|id|art|frame):/i.test(rawSearchString)));
  return rawResults.map(c => {
    const card = {
      ...c,
      sourceGame: gameId,
      _searchPrintingSpecified: printingSpecified,
      _searchExcludesEnglish: gameId === 'MTG' && searchQueryExcludesEnglish(rawSearchString),
      _searchLanguageConstraint: gameId === 'MTG' ? getScryfallLanguageConstraint(rawSearchString) : ''
    };
    if (printingSpecified) {
      const matchingIndex = setClause && gameId !== 'MTG'
        ? (card.versions || []).findIndex(version => (version.setInfo || '').toLowerCase().includes(setClause.val))
        : 0;
      card.searchVersionIdx = Math.max(0, matchingIndex);
    }
    if (c._matchedVersionIdx >= 0) {
      card._searchPrintingSpecified = true;
      card.searchVersionIdx = c._matchedVersionIdx;
      delete card._matchedVersionIdx;
    }
    return card;
  });
}

async function executeMultiverseSearch() {
  const rawQuery = document.getElementById('cardSearchInput').value.trim();
  const clauses = parseUnifiedSearchQuery(rawQuery);
  const excludeParasiticCards = document.getElementById('advExcludeParasiticCards').checked;

  const explicitGameTokens = clauses.filter(c => c.op === 'FILTER' && (c.field === 'g' || c.field === 'game') && !c.negated);
  let targetGames = Array.from(state.selectedSearchGames);
  if (explicitGameTokens.length > 0) {
    targetGames = ALL_SUPPORTED_GAMES
      .filter(g => explicitGameTokens.some(tok => g.id.toLowerCase() === tok.val || g.label.toLowerCase() === tok.val))
      .map(g => g.id);
  }

  if (targetGames.length === 0) {
    showToast('Select at least one active game database!', 'error');
    return;
  }

  const statusMsg = document.getElementById('searchStatusMsg');
  const countsBar = document.getElementById('searchResultCountsBar');
  const loadMoreWrap = document.getElementById('searchLoadMoreWrap');
  const grid = document.getElementById('searchResultsGrid');

  statusMsg.classList.remove('hidden');
  countsBar.classList.add('hidden');
  loadMoreWrap.classList.add('hidden');
  statusMsg.innerHTML = `<span class="inline-block animate-pulse text-starlight-300 font-semibold">Querying ${targetGames.length} card databases. Scryfall limits are buffered; broad MTG searches may take a while...</span>`;
  grid.innerHTML = '';

  const settled = await Promise.allSettled(
    targetGames.map(async (g) => {
      const list = await querySingleGameSource(g, clauses, rawQuery, false);
      return { gameId: g, list: Array.isArray(list) ? list : [] };
    })
  );
  if (excludeParasiticCards) {
    const parasiticMatchers = buildParasiticCardMatchers(settled);
    settled.forEach(result => {
      if (result.status !== 'fulfilled') return;
      result.value.list = result.value.list.filter(card => {
        const isParasitic = parasiticMatchers.get(card.sourceGame);
        return !isParasitic || !isParasitic(card);
      });
    });
  }
  const failedGames = settled
    .map((result, index) => result.status === 'rejected' ? targetGames[index] : null)
    .filter(Boolean);
  const failedDetails = settled
    .map((result, index) => result.status === 'rejected'
      ? `${targetGames[index]}: ${result.reason instanceof Error ? result.reason.message : String(result.reason)}`
      : null)
    .filter(Boolean);

  const gameCounts = [];
  const buckets = [];
  for (const r of settled) {
    if (r.status === 'fulfilled' && r.value.list.length > 0) {
      gameCounts.push({ gameId: r.value.gameId, count: r.value.list.length });
      buckets.push(r.value.list);
    }
  }

  const merged = [];
  const seenIds = new Set();
  const maxLen = buckets.reduce((m, b) => Math.max(m, b.length), 0);

  for (let i = 0; i < maxLen; i++) {
    for (const bucket of buckets) {
      if (bucket[i] && !seenIds.has(bucket[i].id)) {
        seenIds.add(bucket[i].id);
        merged.push(bucket[i]);
      }
    }
  }

  const initialPageCards = merged.slice(0, 30).filter(card =>
    card.sourceGame === 'MTG' && !card._searchExcludesEnglish
  );
  if (initialPageCards.length > 0) {
    statusMsg.innerHTML = '<span class="inline-block animate-pulse text-starlight-300 font-semibold">Finding original printings for the first page...</span>';
    await Promise.all(initialPageCards.map(ensureOriginalSearchPrinting));
  }

  state.searchResults = merged;
  state.searchVisibleCount = 30;

  if (merged.length === 0) {
    statusMsg.textContent = failedGames.length > 0
      ? `Could not load card data. ${failedDetails.join('; ')}`
      : excludeParasiticCards
        ? 'No cards matched your search after excluding cards that name another card.'
        : 'No cards matched your search syntax across the active databases.';
    return;
  }

  statusMsg.classList.add('hidden');
  if (failedGames.length > 0) {
    showToast(`Some card databases could not be loaded: ${failedDetails.join('; ')}`, 'error');
  }
  countsBar.classList.remove('hidden');
  countsBar.innerHTML = `<span class="text-starlight-300 font-bold">${merged.length} Total:</span>` +
    gameCounts.map(gc => {
      const theme = getBadgeStyleForGame(gc.gameId);
      return `<span style="${theme.pillStyle}" class="px-1.5 py-0.2 rounded border font-bold">${escapeXml(gc.gameId)}: ${gc.count}</span>`;
    }).join('');

  renderSearchResults();
}

function renderSearchResults() {
  const grid = document.getElementById('searchResultsGrid');
  const loadMoreWrap = document.getElementById('searchLoadMoreWrap');
  const loadMoreBtn = document.getElementById('searchLoadMoreBtn');
  const visibleCards = state.searchResults.slice(0, state.searchVisibleCount);

  if (state.searchResults.length > state.searchVisibleCount) {
    const remaining = state.searchResults.length - state.searchVisibleCount;
    loadMoreWrap.classList.remove('hidden');
    loadMoreBtn.textContent = `Load More Results (+${Math.min(30, remaining)} of ${remaining} remaining)`;
  } else {
    loadMoreWrap.classList.add('hidden');
  }

  grid.innerHTML = visibleCards.map((card, index) => {
    applyCustomVersionsToCard(card);
    const versions = card.versions || [{ label: '1st: Original Printing' }];
    const activeIdx = Number.isInteger(card.searchVersionIdx)
      ? Math.min(versions.length - 1, Math.max(0, card.searchVersionIdx))
      : getPreferredVersionIdx(card);
    const bookmarked = isCardBookmarked(card);

    return `
      <div class="group relative bg-transparent border border-abyss-700 hover:border-starlight-300/70 rounded-xl overflow-hidden flex flex-col shadow-md transition">
        <div class="relative tcg-aspect w-full bg-transparent overflow-hidden cursor-pointer" data-inspect-search-idx="${index}">
          ${renderCardVisualHtml(card, '', activeIdx)}
          ${renderGameBadge(card.sourceGame, 'absolute top-1.5 left-1.5 z-10 px-2 py-0.5 rounded text-[10px] font-mono font-extrabold uppercase tracking-wider shadow-md')}
          <button type="button" data-bookmark-search-idx="${index}" title="${bookmarked ? 'Remove Bookmark' : 'Bookmark Card (Without Adding to Deck)'}" class="absolute top-1.5 right-1.5 z-10 w-7 h-7 rounded-lg bg-abyss-950/90 hover:bg-abyss-800 border ${bookmarked ? 'border-starlight-300 text-starlight-300' : 'border-abyss-600 text-slate-300'} font-bold text-sm flex items-center justify-center shadow transition cursor-pointer">
            ${bookmarked ? '★' : '☆'}
          </button>
          <div class="absolute inset-0 bg-abyss-950/80 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center gap-2 p-2">
            <button type="button" data-add-search-idx="${index}" class="w-full py-2 px-3 rounded-lg bg-starlight-300 hover:bg-starlight-200 text-abyss-950 font-bold text-xs shadow-lg transition cursor-pointer">
              + Add to Deck
            </button>
            <button type="button" data-inspect-search-idx="${index}" class="w-full py-1.5 px-3 rounded-lg bg-abyss-800 hover:bg-abyss-700 text-starlight-100 font-medium text-xs border border-abyss-600 transition cursor-pointer">
              All Printings (${versions.length}${card.sourceGame === 'MTG' && !card._printsHydrated ? '+' : ''})
            </button>
          </div>
        </div>

        <div class="px-2 pt-1.5 bg-abyss-900">
          <div class="w-full truncate text-[10px] font-mono">${escapeXml(versions[activeIdx]?.label || '')}</div>
          ${card.searchOriginalError ? '<p class="text-[9px] text-amber-300 mt-1">Original printing unavailable; showing the database result.</p>' : ''}
        </div>

        <div class="p-2 flex items-center justify-between gap-1 bg-abyss-900">
          <span class="text-[11px] font-semibold text-starlight-50 truncate" title="${escapeXml(card.name)}">${escapeXml(card.name)}</span>
          <button type="button" data-add-search-idx="${index}" title="Quick Add +1" class="shrink-0 w-6 h-6 rounded-md bg-abyss-800 hover:bg-starlight-300 hover:text-abyss-950 text-starlight-300 font-bold text-xs flex items-center justify-center transition cursor-pointer">
            +
          </button>
        </div>
      </div>
    `;
  }).join('');

  grid.querySelectorAll('[data-bookmark-search-idx]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const card = state.searchResults[Number(btn.dataset.bookmarkSearchIdx)];
      if (card) {
        const added = toggleCardBookmark(card);
        renderSearchResults();
        showToast(added ? `Bookmarked ${card.name}` : `Removed bookmark for ${card.name}`, 'gold');
      }
    });
  });

  grid.querySelectorAll('[data-add-search-idx]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const card = state.searchResults[Number(btn.dataset.addSearchIdx)];
      if (card) {
        addCardToDeck(card, 1);
        showToast(`Added ${card.name} [${card.sourceGame}]`, 'success');
      }
    });
  });

  grid.querySelectorAll('[data-inspect-search-idx]').forEach(el => {
    el.addEventListener('click', () => {
      const card = state.searchResults[Number(el.dataset.inspectSearchIdx)];
      if (card) openCardInspector(card);
    });
  });
}

// =========================================================================
// 12. LIVE RANDOM HOMEPAGE FAN
// =========================================================================
function pickRandomItems(arr, count) {
  if (!Array.isArray(arr) || arr.length === 0) return [];
  const out = [];
  const used = new Set();
  const max = Math.min(count, arr.length);
  let attempts = 0;
  while (out.length < max && attempts < max * 12) {
    attempts++;
    const idx = Math.floor(Math.random() * arr.length);
    if (!used.has(idx)) {
      used.add(idx);
      out.push(arr[idx]);
    }
  }
  return out;
}

function shuffleArray(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function renderCyclicalCardFan(cards, widthPercent) {
  return cards.map((card, index) => {
    const angle = cards.length > 1 ? -55 + (110 * index) / (cards.length - 1) : 0;
    const radians = angle * Math.PI / 180;
    const left = 50 + Math.sin(radians) * 36;
    const top = 65 - (1 - Math.cos(radians)) * 27;
    return `
      <div
        data-collage-idx="${index}"
        title="${escapeXml(card.name)} [${escapeXml(card.sourceGame)}]"
        style="left:${left}%;top:${top}%;width:${widthPercent}%;transform:translate(-50%,-50%) rotate(${angle}deg);z-index:${index + 1}"
        class="absolute tcg-aspect rounded-lg overflow-hidden bg-transparent border border-abyss-700 hover:border-starlight-300 cursor-pointer shadow-xl hover:scale-105 hover:z-50 transition-all duration-150"
      >
        ${renderCardVisualHtml(card)}
      </div>
    `;
  }).join('');
}

function refreshHomeCollage() {
  const grid = document.getElementById('homeCollageGrid');
  if (!grid || !state.homeCollageCards.length) return;
  grid.innerHTML = renderCyclicalCardFan(state.homeCollageCards, 19);
  grid.querySelectorAll('[data-collage-idx]').forEach(el => {
    el.addEventListener('click', () => {
      const card = state.homeCollageCards[Number(el.dataset.collageIdx)];
      if (card) openCardInspector(card);
    });
  });
}

function renderDeckSlotFan(exemplarCard, sampleCards, deck) {
  const artUrl = exemplarCard
    ? resolveCardImageUrl(exemplarCard, getActiveVersion(exemplarCard, getPreferredVersionIdx(exemplarCard, deck)).artImageUrl ||
      getActiveVersion(exemplarCard, getPreferredVersionIdx(exemplarCard, deck)).imageUrl || '')
    : '';
  const background = exemplarCard?.sourceGame === 'HS' && artUrl
    ? `<div class="absolute inset-0 opacity-70">${renderCardVisualHtml(exemplarCard, '', getPreferredVersionIdx(exemplarCard, deck))}</div>`
    : artUrl
    ? `<img src="${escapeXml(artUrl)}" alt="" class="absolute inset-0 w-full h-full object-cover opacity-70" />`
    : '';
  const fanCards = [];
  if (exemplarCard) {
    fanCards.push(`<div class="absolute left-1/2 top-1/2 w-[26%] tcg-aspect -translate-x-1/2 -translate-y-1/2 rounded-lg overflow-hidden border border-amber-200/70 opacity-35 shadow-xl" style="z-index:1">${renderCardVisualHtml(exemplarCard, '', getPreferredVersionIdx(exemplarCard, deck))}</div>`);
  }
  sampleCards.slice(0, 16).forEach((card, index) => {
    const depth = Math.floor(index / 2) + 1;
    const side = index % 2 === 0 ? -1 : 1;
    const left = 50 + side * (9 + depth * 4.7);
    const angle = side * (depth * 3);
    fanCards.push(`<div title="${escapeXml(card.name)} [${escapeXml(card.sourceGame)}]" class="absolute top-1/2 w-[22%] tcg-aspect rounded-lg overflow-hidden border border-white/70 shadow-xl" style="left:${left}%;transform:translate(-50%,-50%) rotate(${angle}deg);z-index:${depth + 1}">${renderCardVisualHtml(card, '', getPreferredVersionIdx(card, deck))}</div>`);
  });
  return `<div class="absolute inset-0 overflow-hidden rounded-xl">${background}${fanCards.join('')}</div>`;
}

let activeCollageRun = 0;

async function drawLiveRandomCollage() {
  const runId = ++activeCollageRun;
  const spinner = document.getElementById('collageLiveSpinner');
  const statsText = document.getElementById('homeCollageStatsText');
  const fanTitle = document.getElementById('homeFanTitle');
  const grid = document.getElementById('homeCollageGrid');
  state.homeCollageCards = [];
  if (fanTitle) fanTitle.textContent = `${HOME_FAN_CARD_COUNT}-Card Live Random Fan`;
  if (spinner) spinner.classList.remove('hidden');
  if (statsText) statsText.textContent = `Loading ${HOME_FAN_CARD_COUNT} random cards from ${SUPPORTED_GAME_COUNT} supported games...`;
  if (grid) grid.innerHTML = '';

  const randLetter = ['a', 'e', 'i', 'o', 'u', 's', 'r', 'd'][Math.floor(Math.random() * 8)];
  const fetchJson = async (url) => {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`HTTP ${response.status} for ${url}`);
    return readUtf8ResponseJson(response);
  };
  const tasks = [
    ...Array.from({ length: 2 }, (_, index) => ({
      source: `MTG ${index + 1}`,
      timeoutMs: null,
      load: async () => {
        const raw = await fetchScryfallJson('https://api.scryfall.com/cards/random');
        return raw?.object === 'card' ? [normalizeScryfallCard(raw)] : [];
      }
    })),
    { source: 'YGO', load: async () => pickRandomItems(await fetchCachedJson('ygo', 'https://db.ygoprodeck.com/api/v7/cardinfo.php'), 2).map(normalizeYugiohCard) },
    { source: 'PKM', load: async () => pickRandomItems(groupPokemonPrintings(await getCompletePokemonPool()), 2) },
    { source: 'HS', load: async () => pickRandomItems(await getCleanHearthstonePool(), 2) },
    { source: 'SWU', load: async () => pickRandomItems(await getCompleteSwuPool(), 2) },
    { source: 'CHAOTIC', load: async () => pickRandomItems(await getCompleteChaoticPool(), 2) },
    {
      source: 'LOR',
      load: async () => {
        const data = await fetchJson(`https://api.lorcast.com/v0/cards/search?q=${randLetter}`);
        return pickRandomItems((data?.results || []).filter(c => c.image_uris), 2).map(normalizeLorcanaCard);
      }
    },
    { source: 'ANR', load: async () => pickRandomItems((await fetchCachedJson('anr', 'https://netrunnerdb.com/api/2.0/public/cards')).filter(c => c.code), 2).map(normalizeNetrunnerCard) },
    { source: 'AHC', load: async () => pickRandomItems((await fetchCachedJson('arkham', 'https://arkhamdb.com/api/public/cards/')).filter(c => c.imagesrc), 2).map(normalizeArkhamCard) },
    { source: 'LOTR', load: async () => pickRandomItems((await fetchCachedJson('lotr', 'https://ringsdb.com/api/public/cards/')).filter(c => c.imagesrc), 2).map(normalizeLotrCard) },
    { source: 'MC', load: async () => pickRandomItems((await fetchCachedJson('mc', 'https://marvelcdb.com/api/public/cards/')).filter(c => c.imagesrc), 2).map(normalizeMarvelCard) },
    { source: 'FAB', load: async () => pickRandomItems(await getCompleteFabPool(), 2) },
    { source: 'GWENT', load: async () => pickRandomItems(await getCompleteGwentPool(), 2) },
    { source: 'KRY', load: async () => pickRandomItems(await getCompleteKryptikPool(), 2) },
    { source: 'CONQUEST', load: async () => pickRandomItems(await getCompleteConquestPool(), 2) },
    { source: 'WARPFORGE', load: async () => pickRandomItems(await getCompleteWarpforgePool(), 2) }
  ];

  const pool = [];
  const failedSources = [];
  const renderCards = () => {
    if (runId !== activeCollageRun || !grid) return;
    const cardsByGame = new Map();
    pool.forEach(card => {
      if (!cardsByGame.has(card.sourceGame)) cardsByGame.set(card.sourceGame, []);
      cardsByGame.get(card.sourceGame).push(card);
    });
    const onePerGame = Array.from(cardsByGame.values(), gameCards => pickRandomItems(gameCards, 1)[0])
      .filter(Boolean);
    const selectedKeys = new Set(onePerGame.map(card => `${card.sourceGame}::${card.id}`));
    const remainingCards = pool.filter(card => !selectedKeys.has(`${card.sourceGame}::${card.id}`));
    const additionalCount = Math.max(0, HOME_FAN_CARD_COUNT - onePerGame.length);
    const shuffled = shuffleArray([...onePerGame, ...pickRandomItems(remainingCards, additionalCount)])
      .slice(0, HOME_FAN_CARD_COUNT);
    state.homeCollageCards = shuffled;
    refreshHomeCollage();
    if (statsText) {
      const uniqueGames = new Set(shuffled.map(card => card.sourceGame)).size;
      statsText.textContent = `${shuffled.length} cards in fan from ${uniqueGames} supported universes`;
    }
  };

  await Promise.all(tasks.map(async ({ source, load, timeoutMs = 15000 }) => {
    let timeoutId;
    try {
      const loading = load();
      const cards = timeoutMs === null
        ? await loading
        : await Promise.race([
          loading,
          new Promise((_, reject) => {
            timeoutId = setTimeout(() => reject(new Error(`request timed out after ${timeoutMs / 1000} seconds`)), timeoutMs);
          })
        ]);
      if (!Array.isArray(cards)) throw new Error('source returned an invalid card list');
      if (cards.length === 0) failedSources.push(source);
      if (runId === activeCollageRun && cards.length > 0) {
        await Promise.all(cards.filter(card => card.sourceGame === 'MTG').map(ensureOriginalSearchPrinting));
        pool.push(...cards);
        renderCards();
      }
    } catch (error) {
      failedSources.push(source);
      console.error(`${source} collage load failed:`, error);
    } finally {
      clearTimeout(timeoutId);
    }
  }));

  if (runId !== activeCollageRun) return;
  if (spinner) spinner.classList.add('hidden');
  if (pool.length === 0 && grid) {
    grid.innerHTML = '<div class="absolute inset-0 flex items-center justify-center text-center text-xs text-slate-400 px-4">No cards loaded. Check API access and the GWENT data source.</div>';
  }
  const uniqueGames = new Set(state.homeCollageCards.map(card => card.sourceGame)).size;
  const summary = `${state.homeCollageCards.length} cards in fan from ${uniqueGames} supported universes`;
  if (statsText) {
    statsText.textContent = failedSources.length > 0
      ? `${summary} · unavailable: ${[...new Set(failedSources)].join(', ')}`
      : summary;
  }
}

// =========================================================================
Object.assign(window, {
  parseUnifiedSearchQuery,
  compareNumeric,
  evaluateSingleClause,
  cardMatchesUnifiedSyntax,
  fetchCachedJson,
  fetchWithCorsMirrorFallback,
  parseCsvRecords,
  fetchCsvWithFallback,
  getCleanHearthstonePool,
  getHearthstoneOfficialImageCandidates,
  getCompletePokemonPool,
  extractSwuCards,
  fetchSwuCatalog,
  fetchSwuSetReleaseDates,
  migrateSwuCardIds,
  getCompleteSwuPool,
  normalizeChaoticCard,
  getCompleteChaoticPool,
  getCompleteGwentPool,
  getCompleteFabPool,
  querySingleGameSource,
  executeMultiverseSearch,
  renderSearchResults,
  pickRandomItems,
  shuffleArray,
  renderCyclicalCardFan,
  refreshHomeCollage,
  renderDeckSlotFan,
  activeCollageRun,
  drawLiveRandomCollage
});
