'use strict';

// =========================================================================
// 13. STORAGE, FORMATS ("OUROBOROS" WITH GRANULAR POINTS SPECS), & DECKS
// =========================================================================
function buildInitialDeckslots() {
  return [{
    id: `ecg_slot_1_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: 'ECG deck #1',
    isPublic: false,
    shareId: '',
    primaryOrientations: [],
    secondaryOrientations: [],
    cards: []
  }];
}

function getUserDeckStorageKey(uid) {
  return `${STORAGE_DECKS_KEY}_${uid}`;
}

function loadDeckStateFromStorage(storageKey) {
  state.deckFolders = [];
  state.deckVaultFolderFilter = 'all';
  try {
    const rawDecks = localStorage.getItem(storageKey);
    if (rawDecks) {
      const parsed = JSON.parse(rawDecks);
      state.deckFolders = normalizeDeckFolders(parsed.deckFolders);
      if (Array.isArray(parsed.decks) && parsed.decks.length > 0) {
        state.decks = parsed.decks
          .map(normalizeDeck)
          .map(deck => normalizeDeckFolderMemberships(deck, state.deckFolders));
        state.activeDeckId = parsed.activeDeckId && state.decks.some(deck => deck.id === parsed.activeDeckId)
          ? parsed.activeDeckId
          : state.decks[0].id;
        return;
      }
    }
  } catch (error) {
    console.warn('Could not load local deck cache:', error);
  }

  state.decks = buildInitialDeckslots();
  state.activeDeckId = state.decks[0].id;
}

function normalizeFormat(format) {
  if (format?.id !== 'ouroboros') return format;
  const migratedFormat = migrateOuroborosManualPointValues(format);
  return {
    ...migratedFormat,
    description: migratedFormat.description?.replace('2520-point Archive', '25200-point Archive'),
    pointCap: 25200,
    unlimitedPoints: false,
    copySurcharges: { copy1: 0, copy2: 0, copy3: 0, copy4Plus: 0 },
    hardMaxCopies: 0,
    minDeckSize: 50,
    maxDeckSize: 0,
    crossGameTaxThreshold: 0,
    crossGameTaxPerExtraGame: 0
  };
}

function buildDefaultFormats() {
  return [
    {
      id: 'ouroboros',
      name: 'Ouroboros',
      isCoreProtected: true,
      description: 'The foundational Eclectica Card Game format: a 25200-point Archive with a 25200-Record Mainboard minimum.',
      pointCap: 25200,
      unlimitedPoints: false,
      copySurcharges: { copy1: 0, copy2: 0, copy3: 0, copy4Plus: 0 },
      hardMaxCopies: 0,
      crossGameTaxThreshold: 0,
      crossGameTaxPerExtraGame: 0,
      banPolicy: 'gamebreakers_only',
      mediumPolicy: 'all',
      eraStartYear: 1993,
      eraEndYear: 2030,
      firstPrintingsOnly: false,
      minDeckSize: 50,
      maxDeckSize: 0,
      startingLifeFormula: '30 Life',
      cardPointOverrides: {},
      manualPointScaleVersion: OUROBOROS_MANUAL_POINT_SCALE_VERSION,
      cardPointEntries: {},
      manualBannedCards: [],
      customBannedCards: [...PROPER_GAMEBREAKERS]
    },
    {
      id: 'kryptik-constructed',
      name: 'Kryptik Constructed',
      isCoreProtected: true,
      description: 'Kryptik deck rules: 60-card minimum Mainboard, up to 3 copies of a card unless the card says otherwise, and a 15-card Sideboard.',
      pointCap: 0,
      unlimitedPoints: true,
      copySurcharges: { copy1: 0, copy2: 0, copy3: 0, copy4Plus: 0 },
      hardMaxCopies: 3,
      crossGameTaxThreshold: 0,
      crossGameTaxPerExtraGame: 0,
      banPolicy: 'none',
      mediumPolicy: 'all',
      eraStartYear: 1993,
      eraEndYear: 2030,
      firstPrintingsOnly: false,
      minDeckSize: 60,
      maxDeckSize: 0,
      maxSideboardSize: 15,
      allowedGames: ['KRY'],
      startingLifeFormula: '',
      cardPointOverrides: {},
      manualBannedCards: [],
      customBannedCards: []
    }
  ];
}

function withBuiltInFormats(formats) {
  const missing = buildDefaultFormats().filter(builtIn => !formats.some(format => format.id === builtIn.id));
  return [...formats, ...missing];
}

function saveLocalCacheOnly() {
  try {
    const deckStorageKey = state.currentUser
      ? getUserDeckStorageKey(state.currentUser.uid)
      : STORAGE_DECKS_KEY;
    localStorage.setItem(deckStorageKey, JSON.stringify({
      activeDeckId: state.activeDeckId,
      decks: state.decks,
      deckFolders: state.deckFolders
    }));
    localStorage.setItem(STORAGE_FORMATS_KEY, JSON.stringify({ activeFormatId: state.activeFormatId, formats: state.formats }));
    localStorage.setItem(STORAGE_CUSTOM_CARDS_KEY, JSON.stringify(state.customCardPool));
    localStorage.setItem(STORAGE_CUSTOM_CARD_VERSIONS_KEY, JSON.stringify(state.customCardVersions));
    localStorage.setItem(STORAGE_PREFERRED_VERSIONS_KEY, JSON.stringify(state.preferredVersions));
    localStorage.setItem(STORAGE_ORIENTATION_METRON_KEY, JSON.stringify(state.orientationMetronSettings));
    localStorage.setItem(STORAGE_RECORD_POINT_CONFIG_KEY, JSON.stringify(state.recordPointConfig));
    localStorage.setItem(STORAGE_BOOKMARKS_KEY, JSON.stringify(state.bookmarkedCards));
  } catch (e) { console.warn(e); }
}

function saveAllStateToStorage() {
  saveLocalCacheOnly();
  scheduleCloudSync();
}

function loadAllStateFromStorage() {
  try {
    const rawPref = localStorage.getItem(STORAGE_PREFERRED_VERSIONS_KEY);
    if (rawPref) state.preferredVersions = JSON.parse(rawPref) || {};

    const rawOrientationMetron = localStorage.getItem(STORAGE_ORIENTATION_METRON_KEY);
    if (rawOrientationMetron) {
      const parsed = JSON.parse(rawOrientationMetron);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) state.orientationMetronSettings = parsed;
    }

    const rawRecordPointConfig = localStorage.getItem(STORAGE_RECORD_POINT_CONFIG_KEY);
    if (rawRecordPointConfig) {
      state.recordPointConfig = normalizeRecordPointConfig(JSON.parse(rawRecordPointConfig));
    }

    const rawBookmarks = localStorage.getItem(STORAGE_BOOKMARKS_KEY);
    if (rawBookmarks) state.bookmarkedCards = JSON.parse(rawBookmarks) || [];

    const rawCustom = localStorage.getItem(STORAGE_CUSTOM_CARDS_KEY);
    if (rawCustom) state.customCardPool = JSON.parse(rawCustom) || [];

    const rawCustomVersions = localStorage.getItem(STORAGE_CUSTOM_CARD_VERSIONS_KEY);
    if (rawCustomVersions) {
      const parsed = JSON.parse(rawCustomVersions);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) state.customCardVersions = parsed;
    }

    loadDeckStateFromStorage(STORAGE_DECKS_KEY);

    const rawFormats = localStorage.getItem(STORAGE_FORMATS_KEY);
    if (rawFormats) {
      const parsedF = JSON.parse(rawFormats);
      if (Array.isArray(parsedF.formats) && parsedF.formats.length > 0) {
        state.formats = parsedF.formats.map(normalizeFormat);
        state.activeFormatId = parsedF.activeFormatId || 'ouroboros';
      }
    }
  } catch (e) { console.warn(e); }

  if (state.decks.length === 0) {
    state.decks = buildInitialDeckslots();
    state.activeDeckId = state.decks[0].id;
  }
  if (state.formats.length === 0 || !state.formats.some(f => f.id === 'ouroboros')) {
    state.formats = buildDefaultFormats();
    state.activeFormatId = 'ouroboros';
  }
  state.formats = withBuiltInFormats(state.formats);
  state.selectedFormatEditorId = state.activeFormatId;
  saveLocalCacheOnly();
}

function getActiveDeck() {
  if (state.sharedViewData) {
    return {
      id: state.sharedViewData.shareId,
      name: `${state.sharedViewData.deckName} (Read-Only Shared View)`,
      cards: state.sharedViewData.cards,
      primaryOrientations: state.sharedViewData.primaryOrientations || [],
      secondaryOrientations: state.sharedViewData.secondaryOrientations || [],
      isReadOnlyShared: true
    };
  }
  return state.decks.find(d => d.id === state.activeDeckId) || state.decks[0] || null;
}

function getActiveFormat() {
  if (state.sharedViewData && state.sharedViewData.formatSnapshot) {
    return state.sharedViewData.formatSnapshot;
  }
  return state.formats.find(f => f.id === state.activeFormatId) || state.formats;
}

function getArchiveCards(deck) {
  return (deck?.cards || []).filter(card => ARCHIVE_ZONE_IDS.has(getCardZone(card)));
}

function getArchiveCardCount(deck) {
  return getArchiveCards(deck).reduce((total, card) => total + Math.max(0, Math.ceil(Number(card.quantity) || 0)), 0);
}

function computeSingleCardEntryPoints(card, format, archiveCardCount = getArchiveCardCount(getActiveDeck()), basePointsOverride = null) {
  if (format.id === 'ouroboros') {
    const basePoints = basePointsOverride ?? resolveCardPointsValue(card, format);
    const recordValue = resolveCardRecordValue(card);
    const count = Math.max(1, Number(archiveCardCount) || 0);
    if (basePoints <= 0 || !recordValue) return 0;
    let total = 0;
    for (let copyNumber = 1; copyNumber <= Math.max(0, Math.ceil(Number(card.quantity) || 0)); copyNumber++) {
      total += Math.ceil(basePoints * copyNumber * recordValue / count);
    }
    return total;
  }

  const unitBase = Number(format.cardPointOverrides?.[card.id]) || 0;
  let total = unitBase * card.quantity;
  const cs = format.copySurcharges || { copy1: 0, copy2: 5, copy3: 15, copy4Plus: 30 };
  if (card.quantity >= 1) total += Number(cs.copy1) || 0;
  if (card.quantity >= 2) total += Number(cs.copy2) || 0;
  if (card.quantity >= 3) total += Number(cs.copy3) || 0;
  if (card.quantity >= 4) total += (card.quantity - 3) * (Number(cs.copy4Plus) || 0);
  return total;
}

function scaleCardsToCount(cards, targetCount) {
  const currentCount = cards.reduce((total, card) => total + Math.max(0, Math.ceil(Number(card.quantity) || 0)), 0);
  if (currentCount <= 0 || targetCount <= 0) return [];

  const scaledCards = cards.map((card, index) => {
    const quantity = Math.max(0, Math.ceil(Number(card.quantity) || 0));
    const exactQuantity = quantity * targetCount / currentCount;
    const scaledQuantity = Math.floor(exactQuantity);
    return {
      card: { ...card, quantity: scaledQuantity },
      quantity: scaledQuantity,
      remainder: exactQuantity - scaledQuantity,
      index
    };
  });
  let remaining = targetCount - scaledCards.reduce((total, entry) => total + entry.quantity, 0);
  scaledCards
    .slice()
    .sort((a, b) => b.remainder - a.remainder || a.index - b.index)
    .slice(0, remaining)
    .forEach(entry => {
      scaledCards[entry.index].card.quantity += 1;
    });

  return scaledCards.flatMap(entry =>
    expandProjectedCardCopies(cards[entry.index], entry.card.quantity)
  );
}

function expandProjectedCardCopies(card, targetQuantity) {
  const existingQuantity = Math.min(
    targetQuantity,
    Math.max(0, Math.ceil(Number(card.quantity) || 0))
  );
  const projected = existingQuantity > 0 ? [{ ...card, quantity: existingQuantity }] : [];
  for (let i = existingQuantity; i < targetQuantity; i++) {
    projected.push({ ...card, quantity: 1 });
  }
  return projected;
}

function getMainboardRecordCount(cards) {
  let records = 0;
  for (const card of cards) {
    const recordValue = resolveCardRecordValue(card);
    if (!recordValue) return null;
    records += recordValue * Math.max(0, Math.ceil(Number(card.quantity) || 0));
  }
  return records;
}

function getProjectedArchivePoints(deck, format, mainboardCards, basePointsOverride = null) {
  const otherArchiveCards = getArchiveCards(deck).filter(card => getCardZone(card) !== 'main');
  const archiveCards = [...otherArchiveCards, ...mainboardCards];
  const archiveCardCount = getArchiveCardCount({ cards: archiveCards });
  return archiveCards.reduce(
    (total, card) => total + computeSingleCardEntryPoints(card, format, archiveCardCount, basePointsOverride),
    0
  );
}

function getOuroborosPointsProjections(deck, format) {
  const mainboardCards = getDeckZoneCards(deck, 'main');
  const hundredCardMainboard = scaleCardsToCount(mainboardCards, 100);
  const hundredCardRecords = getMainboardRecordCount(hundredCardMainboard);
  const requiredRecords = 25200;
  const hundredCardScaleFactor = hundredCardRecords > 0
    ? Math.max(1, requiredRecords / hundredCardRecords)
    : 0;
  const proportionalAdditions = hundredCardScaleFactor > 0
    ? hundredCardMainboard.reduce((total, card) => total +
      Math.max(0, Math.ceil(card.quantity * hundredCardScaleFactor) - card.quantity), 0)
    : null;
  const hundredCardPoints = hundredCardRecords === null
    ? 'Records not configured'
    : hundredCardRecords < requiredRecords
      ? `Not feasible (${hundredCardRecords} / ${requiredRecords} Records; ${proportionalAdditions === null
        ? 'cannot scale'
        : `+${proportionalAdditions} proportional cards needed`})`
      : `${getProjectedArchivePoints(deck, format, hundredCardMainboard)} / ${requiredRecords}`;

  const currentRecords = getMainboardRecordCount(mainboardCards);
  let proportionalPoints = 'Records not configured';
  let onePointPoints = 'Records not configured';
  if (currentRecords !== null && currentRecords > 0) {
    const scaleFactor = Math.max(1, requiredRecords / currentRecords);
    const proportionalMainboard = mainboardCards.flatMap(card =>
      expandProjectedCardCopies(card, Math.ceil(Math.max(0, Number(card.quantity) || 0) * scaleFactor))
    );
    proportionalPoints = `${getProjectedArchivePoints(deck, format, proportionalMainboard)} / ${requiredRecords}`;
    onePointPoints = `${getProjectedArchivePoints(deck, format, proportionalMainboard, 1)} / ${requiredRecords}`;
  } else if (currentRecords === 0) {
    proportionalPoints = onePointPoints = 'Cannot reach 25,200 Records';
  }

  return { hundredCardPoints, proportionalPoints, onePointPoints };
}

function getCardFormatViolations(card, format, deck = getActiveDeck()) {
  const violations = [];

  // A card's own printed copy limit (0 = unlimited) replaces the format cap.
  const copyLimit = format.hardMaxCopies > 0 ? card.copyLimit ?? format.hardMaxCopies : 0;
  if (copyLimit > 0 && card.quantity > copyLimit) {
    violations.push(`Copy Cap Breach: "${card.name}" has ${card.quantity} copies (max ${copyLimit}).`);
  }
  if (format.allowedGames?.length > 0 && !format.allowedGames.includes(card.sourceGame)) {
    violations.push(`Game Restriction Breach: "${card.name}" [${card.sourceGame}] is not allowed in ${format.name}.`);
  }

  const lowerName = (card.name || '').toLowerCase();
  if ((format.manualBannedCards || []).some(entry => entry.id === card.id)) {
    violations.push(`Manual Banlist Breach: "${card.name}" is banned in ${format.name}.`);
  }
  if (format.banPolicy === 'gamebreakers_only') {
    const banList = Array.isArray(format.customBannedCards) ? format.customBannedCards : PROPER_GAMEBREAKERS;
    if (banList.some(b => lowerName.includes(b.toLowerCase()))) {
      violations.push(`Gamebreaker Banlist Breach: "${card.name}" is restricted in ${format.name}.`);
    }
  }

  const gMeta = getBadgeStyleForGame(card.sourceGame);
  const isDigital = card.isDigitalOnly || gMeta.isDigitalOnly;
  if (format.mediumPolicy === 'tabletop_only' && isDigital) {
    violations.push(`Tabletop-Exclusive Breach: "${card.name}" [${card.sourceGame}] is digital-only.`);
  }
  if (format.mediumPolicy === 'digital_only' && !isDigital) {
    violations.push(`Digital-Exclusive Breach: "${card.name}" [${card.sourceGame}] is physical tabletop.`);
  }

  const activeVer = getActiveVersion(card, getPreferredVersionIdx(card, deck));
  const yr = format.firstPrintingsOnly ? (card.originalYear || 2000) : (activeVer.year || card.originalYear || 2000);
  if (format.eraStartYear && yr < Number(format.eraStartYear)) {
    violations.push(`Era Start Breach: "${card.name}" (${yr}) < ${format.eraStartYear}.`);
  }
  if (format.eraEndYear && yr > Number(format.eraEndYear)) {
    violations.push(`Era End Breach: "${card.name}" (${yr}) > ${format.eraEndYear}.`);
  }
  if (format.firstPrintingsOnly && getPreferredVersionIdx(card, deck) > 0) {
    violations.push(`First-Printing-Only Breach: "${card.name}" must use its 1st printed edition.`);
  }

  if (typeof canIncludeInArchive === 'function' && deck) {
    const inc = canIncludeInArchive(card, deck, format);
    if (inc && !inc.included && inc.reason) {
      violations.push(`Archive Inclusion Breach: ${inc.reason}`);
    }
  }

  return violations;
}

function evaluateDeckAgainstFormat(deck, format) {
  const formatCards = getDeckZoneCards(deck, 'main');
  const archiveCards = format.id === 'ouroboros' ? getArchiveCards(deck) : formatCards;
  let totalPoints = 0;
  const violations = [];
  const warnings = [];
  const breakdown = [];
  const totalCards = formatCards.reduce((s, c) => s + Math.ceil(Number(c.quantity) || 0), 0);
  const archiveCardCount = getArchiveCardCount(deck);

  if (totalCards > 0 && format.minDeckSize && totalCards < format.minDeckSize) {
    violations.push(`Deck size (${totalCards}) is below minimum (${format.minDeckSize}).`);
  }
  if (format.maxDeckSize > 0 && totalCards > format.maxDeckSize) {
    violations.push(`Deck size (${totalCards}) exceeds maximum (${format.maxDeckSize}).`);
  }
  if (format.maxSideboardSize > 0) {
    const sideboardCards = getDeckZoneCards(deck, 'sideboard')
      .reduce((s, c) => s + Math.ceil(Number(c.quantity) || 0), 0);
    if (sideboardCards > format.maxSideboardSize) {
      violations.push(`Sideboard size (${sideboardCards}) exceeds maximum (${format.maxSideboardSize}).`);
    }
  }

  if (format.id === 'ouroboros') {
    if (totalCards < 50 && Number(format.minDeckSize || 0) < 50) {
      violations.push(`Mainboard size (${totalCards}) is below the 50-card minimum.`);
    }
    let mainboardRecords = 0;
    const unvaluedRecordCards = [];
    formatCards.forEach(card => {
      const recordValue = resolveCardRecordValue(card);
      if (!recordValue) {
        unvaluedRecordCards.push(card.name);
        return;
      }
      mainboardRecords += recordValue * Math.max(0, Math.ceil(Number(card.quantity) || 0));
    });
    if (unvaluedRecordCards.length > 0) {
      violations.push(`Record value is not configured for: ${unvaluedRecordCards.join(', ')}.`);
    }
    if (mainboardRecords < 25200) {
      violations.push(`Mainboard Records (${mainboardRecords}) are below the 25200 minimum.`);
    }
    if (archiveCardCount > 150) {
      warnings.push(`Archive size (${archiveCardCount}) exceeds 150 cards and may be cumbersome.`);
    }
  }

  const distinctGames = new Set(archiveCards
    .filter(card => !(getCardZone(card) === 'commandZone' &&
      card.nativeCornerboardEligible))
    .map(card => card.sourceGame));
  const thresh = Number(format.crossGameTaxThreshold) || 0;
  const perExtra = Number(format.crossGameTaxPerExtraGame) || 0;
  if (format.id !== 'ouroboros' && thresh > 0 && perExtra > 0 && distinctGames.size > thresh) {
    const tax = (distinctGames.size - thresh) * perExtra;
    totalPoints += tax;
    breakdown.push(`Cross-Universe Diversity Tax (${distinctGames.size} games > ${thresh}): +${tax} pts`);
  }

  for (const card of formatCards) violations.push(...getCardFormatViolations(card, format, deck));

  for (const card of archiveCards) {
    const pts = computeSingleCardEntryPoints(card, format, archiveCardCount);
    totalPoints += pts;
    if (pts > 0) breakdown.push(`${card.name} (×${card.quantity}): ${pts} pts`);
  }

  const pointCap = format.id === 'ouroboros' ? 25200 : Number(format.pointCap) || 0;
  if ((format.id === 'ouroboros' || !format.unlimitedPoints) && totalPoints > pointCap) {
    violations.unshift(`Points Budget Exceeded: ${totalPoints} / ${pointCap} pts used.`);
  }

  return {
    totalPoints,
    pointCap,
    unlimitedPoints: format.id === 'ouroboros' ? false : Boolean(format.unlimitedPoints),
    violations,
    warnings,
    breakdown,
    isLegal: violations.length === 0
  };
}

// =========================================================================
// DECK ROLES (PRIMARY / SECONDARY) & 7 INDEPENDENT DECK-DETAIL METRICS
// =========================================================================
function setDeckOrientationRole(deck, orientationKey, role) {
  if (!deck || deck.isReadOnlyShared || state.sharedViewData) return;
  if (!Array.isArray(deck.primaryOrientations)) deck.primaryOrientations = [];
  if (!Array.isArray(deck.secondaryOrientations)) deck.secondaryOrientations = [];

  deck.primaryOrientations = deck.primaryOrientations.filter(k => k !== orientationKey);
  deck.secondaryOrientations = deck.secondaryOrientations.filter(k => k !== orientationKey);

  if (role === 'primary') {
    deck.primaryOrientations.push(orientationKey);
  } else if (role === 'secondary') {
    deck.secondaryOrientations.push(orientationKey);
  }

  saveAllStateToStorage();
  syncAllViews();
}

const STORAGE_ORIENTATION_CLIPBOARD_KEY = 'ecg_orientation_palette_clipboard';

function copyOrientationPalette(primary, secondary = []) {
  if (!primary.length && !secondary.length) {
    showToast('There are no orientations to copy.', 'error');
    return;
  }
  localStorage.setItem(STORAGE_ORIENTATION_CLIPBOARD_KEY, JSON.stringify({ primary, secondary }));
  showToast(`Copied ${primary.length + secondary.length} orientation(s)`, 'success');
}

function readOrientationPalette() {
  let saved = null;
  try {
    saved = JSON.parse(localStorage.getItem(STORAGE_ORIENTATION_CLIPBOARD_KEY));
  } catch (error) {
    console.warn('The copied orientation palette could not be read:', error);
  }
  const palette = {
    primary: normalizeOrientationSelectionList(saved?.primary),
    secondary: normalizeOrientationSelectionList(saved?.secondary)
  };
  if (!palette.primary.length && !palette.secondary.length) {
    showToast('Copy a palette first.', 'error');
    return null;
  }
  return palette;
}

function pasteOrientationPaletteIntoDeck(deck) {
  if (!deck || deck.isReadOnlyShared || state.sharedViewData) return;
  const palette = readOrientationPalette();
  if (!palette) return;
  const all = [...new Set([...palette.primary, ...palette.secondary])];
  // A tester palette has no roles, so keys already secondary in this deck stay secondary.
  const secondary = new Set(palette.secondary.length ? palette.secondary : deck.secondaryOrientations || []);
  deck.primaryOrientations = all.filter(key => !secondary.has(key));
  deck.secondaryOrientations = all.filter(key => secondary.has(key));
  saveAllStateToStorage();
  syncAllViews();
  showToast('Pasted palette into this deck', 'success');
}

function renderDeckOrientationRolesAndMetrics(deck, format) {
  const container = document.getElementById('deckOrientationMetricsPanel');
  if (!container || !deck) return;
  if (typeof computeDeckDetailMetrics !== 'function' || typeof ORIENTATION_CATALOG === 'undefined') {
    container.innerHTML = '';
    return;
  }

  const selected = getDeckSelectedOrientations(deck);
  const metrics = computeDeckDetailMetrics(deck, format);
  const isReadOnly = Boolean(deck.isReadOnlyShared || state.sharedViewData);

  const fmtList = list => list && list.length > 0
    ? list.map(k => `<span class="px-1.5 py-0.5 rounded bg-abyss-900 border border-abyss-700 font-mono text-[10px]">${escapeXml(formatOrientationShortLabel(k))}</span>`).join(' ')
    : '<span class="text-slate-400 italic text-[10px]">None</span>';

  const fmtProportions = (total, byOri) => {
    const entries = Object.entries(byOri || {});
    if (total === 0) return '<span class="text-slate-400 italic text-[10px]">0 matching producers in Mainboard</span>';
    if (entries.length === 0) return `<span class="text-slate-300 font-mono text-[10px]">${total} producer(s), 0 selected orientations</span>`;
    return entries.map(([key, item]) => {
      const pct = total > 0 ? Math.round((item.count / total) * 100) : 0;
      return `<span class="px-1.5 py-0.5 rounded bg-abyss-900 border border-abyss-700 font-mono text-[10px]">${escapeXml(formatOrientationShortLabel(key))}: <strong>${item.count}/${total} (${pct}%)</strong></span>`;
    }).join(' ');
  };

  container.innerHTML = `
    <div class="space-y-3">
      <div class="flex flex-wrap items-center justify-between gap-2 border-b border-abyss-800 pb-2">
        <div>
          <h4 class="text-xs font-bold uppercase tracking-wider text-starlight-300">Deck Roles: Primary &amp; Secondary Orientations</h4>
          <p class="text-[11px] text-slate-300">User-arbitrated across any game. Does not alter underlying metron/set rules.</p>
        </div>
        <div class="flex items-center gap-1.5">
          <button id="deckPaletteCopyBtn" type="button" class="px-2.5 py-1 rounded-lg border border-abyss-600 text-[11px] text-slate-200 hover:bg-abyss-800 cursor-pointer">Copy palette</button>
          ${isReadOnly ? '' : '<button id="deckPalettePasteBtn" type="button" class="px-2.5 py-1 rounded-lg border border-abyss-600 text-[11px] text-slate-200 hover:bg-abyss-800 cursor-pointer">Paste palette</button>'}
        </div>
        ${isReadOnly ? '' : `
          <div class="flex flex-wrap items-center gap-1.5">
            <select id="deckRoleOriSelect" class="rounded-lg px-2 py-1 text-xs border border-abyss-600 max-w-[210px]">
              ${ORIENTATION_CATALOG.map(o => `<option value="${escapeXml(o.key)}">${escapeXml(o.gameId)}: ${escapeXml(o.name)}</option>`).join('')}
            </select>
            <button id="deckRoleSetPrimaryBtn" type="button" class="px-2.5 py-1 rounded-lg bg-starlight-300 hover:bg-starlight-200 text-abyss-950 font-bold text-[11px] cursor-pointer">+ Primary</button>
            <button id="deckRoleSetSecondaryBtn" type="button" class="px-2.5 py-1 rounded-lg bg-sky-500 hover:bg-sky-400 text-abyss-950 font-bold text-[11px] cursor-pointer">+ Secondary</button>
          </div>
        `}
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs">
        <div class="bg-abyss-900 border border-abyss-700 rounded-lg p-2">
          <div class="text-[10px] font-bold uppercase tracking-wider text-starlight-300 mb-1">Primary Orientations (${selected.primary.length})</div>
          <div class="flex flex-wrap gap-1">
            ${selected.primary.length > 0
              ? selected.primary.map(k => `
                  <span class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-starlight-300/15 border border-starlight-300/50 text-starlight-200 font-mono text-[10px]">
                    ${escapeXml(formatOrientationShortLabel(k))}
                    ${isReadOnly ? '' : `<button type="button" data-clear-ori-role="${escapeXml(k)}" class="hover:text-rose-300 cursor-pointer">×</button>`}
                  </span>
                `).join('')
              : '<span class="text-slate-400 italic text-[10px]">None designated</span>'}
          </div>
        </div>
        <div class="bg-abyss-900 border border-abyss-700 rounded-lg p-2">
          <div class="text-[10px] font-bold uppercase tracking-wider text-sky-300 mb-1">Secondary Orientations (${selected.secondary.length})</div>
          <div class="flex flex-wrap gap-1">
            ${selected.secondary.length > 0
              ? selected.secondary.map(k => `
                  <span class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-sky-500/15 border border-sky-400/50 text-sky-200 font-mono text-[10px]">
                    ${escapeXml(formatOrientationShortLabel(k))}
                    ${isReadOnly ? '' : `<button type="button" data-clear-ori-role="${escapeXml(k)}" class="hover:text-rose-300 cursor-pointer">×</button>`}
                  </span>
                `).join('')
              : '<span class="text-slate-400 italic text-[10px]">None designated</span>'}
          </div>
        </div>
      </div>

      <div class="border-t border-abyss-800 pt-2">
        <div class="text-[10px] font-bold uppercase tracking-wider text-purple-300 mb-2">7 Independent Deck-Detail Metrics</div>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-2 text-[11px]">
          <div class="bg-abyss-900 border border-abyss-800 rounded-lg p-2 space-y-1">
            <div class="font-semibold text-rose-200">1. Unselected Orientations w/ Costed Abilities (Archive)</div>
            <div class="flex flex-wrap gap-1">${fmtList(metrics.unselectedWithCostedAbilities)}</div>
          </div>
          <div class="bg-abyss-900 border border-abyss-800 rounded-lg p-2 space-y-1">
            <div class="font-semibold text-sky-200">2. Selected Isometronic Requirements Available (Archive)</div>
            <div class="flex flex-wrap gap-1">${fmtList(metrics.selectedIsometronicAvailable)}</div>
          </div>
          <div class="bg-abyss-900 border border-abyss-800 rounded-lg p-2 space-y-1 md:col-span-2">
            <div class="font-semibold text-amber-200">3. Selected Ambimetronic Requirements Met (Permitted vs +2 Tax)</div>
            <div class="flex flex-wrap gap-1">
              ${metrics.selectedAmbimetronicMet && metrics.selectedAmbimetronicMet.length > 0
                ? metrics.selectedAmbimetronicMet.map(item => `
                    <span class="px-1.5 py-0.5 rounded border font-mono text-[10px] ${item.met ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-200' : 'bg-amber-950/60 border-amber-500/40 text-amber-200'}">
                      ${escapeXml(formatOrientationShortLabel(item.key))}: ${item.met ? 'Met ✓' : `Unpermitted (+${item.surchargePerCard} Tax)`}
                    </span>
                  `).join('')
                : '<span class="text-slate-400 italic text-[10px]">No selected ambimetronic orientations</span>'}
            </div>
          </div>
          <div class="bg-abyss-900 border border-abyss-800 rounded-lg p-2 space-y-1">
            <div class="font-semibold text-emerald-200">4. ALL Metron Producers in Mainboard (${metrics.allMetronProducers.total})</div>
            <div class="flex flex-wrap gap-1">${fmtProportions(metrics.allMetronProducers.total, metrics.allMetronProducers.byOrientation)}</div>
          </div>
          <div class="bg-abyss-900 border border-abyss-800 rounded-lg p-2 space-y-1">
            <div class="font-semibold text-emerald-200">5. Terrain Metron Producers in Mainboard (${metrics.terrainMetronProducers.total})</div>
            <div class="flex flex-wrap gap-1">${fmtProportions(metrics.terrainMetronProducers.total, metrics.terrainMetronProducers.byOrientation)}</div>
          </div>
          <div class="bg-abyss-900 border border-abyss-800 rounded-lg p-2 space-y-1">
            <div class="font-semibold text-emerald-200">6. Temporary Metron Producers in Mainboard (${metrics.temporaryMetronProducers.total})</div>
            <div class="flex flex-wrap gap-1">${fmtProportions(metrics.temporaryMetronProducers.total, metrics.temporaryMetronProducers.byOrientation)}</div>
          </div>
          <div class="bg-abyss-900 border border-abyss-800 rounded-lg p-2 space-y-1">
            <div class="font-semibold text-emerald-200">7. Permanent Non-Terrain Metron Producers in Mainboard (${metrics.permanentNonTerrainProducers.total})</div>
            <div class="flex flex-wrap gap-1">${fmtProportions(metrics.permanentNonTerrainProducers.total, metrics.permanentNonTerrainProducers.byOrientation)}</div>
          </div>
        </div>
      </div>
    </div>
  `;

  const copyBtn = document.getElementById('deckPaletteCopyBtn');
  if (copyBtn) copyBtn.onclick = () => copyOrientationPalette(selected.primary, selected.secondary);
  const pasteBtn = document.getElementById('deckPalettePasteBtn');
  if (pasteBtn) pasteBtn.onclick = () => pasteOrientationPaletteIntoDeck(deck);

  if (!isReadOnly) {
    const oriSelect = document.getElementById('deckRoleOriSelect');
    const primBtn = document.getElementById('deckRoleSetPrimaryBtn');
    const secBtn = document.getElementById('deckRoleSetSecondaryBtn');
    if (primBtn && oriSelect) {
      primBtn.onclick = () => setDeckOrientationRole(deck, oriSelect.value, 'primary');
    }
    if (secBtn && oriSelect) {
      secBtn.onclick = () => setDeckOrientationRole(deck, oriSelect.value, 'secondary');
    }
    container.querySelectorAll('[data-clear-ori-role]').forEach(btn => {
      btn.addEventListener('click', () => setDeckOrientationRole(deck, btn.dataset.clearOriRole, 'none'));
    });
  }
}

function renderFormatPointsList(fmt) {
  const container = document.getElementById('formatPointsListContainer');
  if (!container) return;

  const knownCards = [
    ...state.searchResults,
    ...state.bookmarkedCards,
    ...state.customCardPool,
    ...state.decks.flatMap(deck => deck.cards || []),
    ...Object.values(state.apiCaches).filter(Array.isArray).flat()
  ];
  const cardById = new Map(knownCards.filter(card => card?.id).map(card => [card.id, card]));
  const entries = Object.entries(fmt.cardPointOverrides || {}).map(([id, value]) => {
    const metadata = fmt.cardPointEntries?.[id] || {};
    const card = cardById.get(id);
    return {
      id,
      name: card?.name || metadata.name || id,
      sourceGame: card?.sourceGame || metadata.sourceGame || '—',
      points: Number(value) || 0,
      card
    };
  });
  const sortBy = state.formatPointsSortBy || 'alpha_asc';
  entries.sort((a, b) => {
    if (sortBy === 'game') return a.sourceGame.localeCompare(b.sourceGame) || a.name.localeCompare(b.name);
    if (sortBy === 'points_asc') return a.points - b.points || a.name.localeCompare(b.name);
    if (sortBy === 'points_desc') return b.points - a.points || a.name.localeCompare(b.name);
    return a.name.localeCompare(b.name);
  });

  container.innerHTML = `
    <div class="flex flex-wrap items-baseline justify-between gap-2 mb-3">
      <div>
        <h3 class="font-display text-lg font-bold text-starlight-100">${escapeXml(fmt.name)} Complete Points List</h3>
        <p class="text-xs text-slate-300">Only cards with explicit manual point assignments are listed. Rarity is not used to calculate points.</p>
      </div>
      <div class="flex items-center gap-2">
        <label for="formatPointsSortSelect" class="text-xs text-slate-300">Sort by</label>
        <select id="formatPointsSortSelect" class="rounded-lg px-2 py-1 text-xs border border-abyss-600 cursor-pointer">
          <option value="alpha_asc" ${sortBy === 'alpha_asc' ? 'selected' : ''}>Alphabetical</option>
          <option value="game" ${sortBy === 'game' ? 'selected' : ''}>Source Game</option>
          <option value="points_desc" ${sortBy === 'points_desc' ? 'selected' : ''}>Points (High to Low)</option>
          <option value="points_asc" ${sortBy === 'points_asc' ? 'selected' : ''}>Points (Low to High)</option>
        </select>
        <span class="text-xs font-mono text-purple-200">${entries.length} manually pointed card${entries.length === 1 ? '' : 's'}</span>
      </div>
    </div>
    ${entries.length
      ? `<div class="overflow-x-auto"><table class="w-full text-left text-xs"><thead class="text-[10px] uppercase tracking-wider text-slate-400 border-b border-abyss-700"><tr><th class="py-2 pr-3">Card Name</th><th class="py-2 pr-3">Source Game</th><th class="py-2 text-right">Points</th></tr></thead><tbody>${entries.map(entry =>
        `<tr class="border-b border-abyss-800/80"><td class="py-2 pr-3 text-starlight-100">${entry.card
          ? `<button type="button" data-point-card="${escapeXml(entry.id)}" class="text-left hover:text-starlight-300 underline decoration-dotted underline-offset-2">${escapeXml(entry.name)}</button>`
          : `<span title="${escapeXml(entry.id)}">${escapeXml(entry.name)}</span>`}</td><td class="py-2 pr-3 text-slate-300">${escapeXml(entry.sourceGame)}</td><td class="py-2 text-right font-mono font-bold text-purple-200">${entry.points}</td></tr>`
      ).join('')}</tbody></table></div>`
      : '<p class="text-sm text-slate-400 py-3">No cards have manual point assignments yet.</p>'}
  `;

  container.querySelector('#formatPointsSortSelect').onchange = event => {
    state.formatPointsSortBy = event.target.value;
    renderFormatPointsList(fmt);
  };
  container.querySelectorAll('[data-point-card]').forEach(button => {
    button.onclick = () => {
      const card = cardById.get(button.dataset.pointCard);
      if (card) openCardInspector(card);
    };
  });
}

function renderFormatsStudio() {
  const listContainer = document.getElementById('formatsListContainer');
  const editorContainer = document.getElementById('formatEditorContainer');
  const directoryView = document.getElementById('formatsDirectoryView');
  const detailView = document.getElementById('formatDetailView');
  const settingsContainer = document.getElementById('adminOrientationMetronSettings');
  const recordPointSettingsContainer = document.getElementById('adminRecordPointSettings');
  if (!listContainer || !editorContainer || !directoryView || !detailView) return;

  listContainer.innerHTML = state.formats.map(fmt => {
    const isSelected = fmt.id === state.selectedFormatEditorId;
    const isActive = fmt.id === state.activeFormatId;
    return `
      <button type="button" data-open-format-page="${escapeXml(fmt.id)}" class="text-left w-full p-4 rounded-2xl border transition cursor-pointer ${
        isSelected ? 'bg-abyss-900 border-purple-400 ring-1 ring-purple-400/40 shadow-lg' : 'bg-abyss-900/70 border-abyss-700 hover:border-abyss-600'
      }">
        <div class="flex items-center justify-between gap-2 mb-1">
          <div class="flex items-center gap-2">
            <h3 class="font-display text-base font-bold text-starlight-50">${escapeXml(fmt.name)}</h3>
            ${fmt.isCoreProtected ? '<span class="px-2 py-0.5 rounded bg-starlight-300/20 text-starlight-300 font-mono text-[10px] font-bold">CORE</span>' : ''}
          </div>
          ${isActive ? '<span class="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-mono text-[10px] font-bold">ACTIVE</span>' : ''}
        </div>
        <p class="text-xs text-slate-300 line-clamp-2">${escapeXml(fmt.description || '')}</p>
        <div class="mt-2 flex items-center justify-between text-[11px] font-mono text-starlight-200">
          <span>Cap: ${fmt.unlimitedPoints ? '∞' : fmt.pointCap + ' pts'}</span>
          <span>Max Copies: ${fmt.hardMaxCopies || '∞'}</span>
        </div>
      </button>
    `;
  }).join('');

  listContainer.querySelectorAll('[data-open-format-page]').forEach(el => {
    el.addEventListener('click', () => {
      state.selectedFormatEditorId = el.dataset.openFormatPage;
      state.formatPageOpen = true;
      renderFormatsStudio();
    });
  });

  const detailOpen = state.formatPageOpen && state.formats.some(f => f.id === state.selectedFormatEditorId);
  directoryView.classList.toggle('hidden', detailOpen);
  detailView.classList.toggle('hidden', !detailOpen);
  if (settingsContainer) settingsContainer.classList.toggle('hidden', !isAdministrator());
  if (recordPointSettingsContainer) recordPointSettingsContainer.classList.toggle('hidden', !isAdministrator());
  if (isAdministrator()) {
    state.recordPointConfig = normalizeRecordPointConfig(state.recordPointConfig);
    const adminGamesEl = document.getElementById('adminRecordPointGames');
    if (adminGamesEl) {
      adminGamesEl.innerHTML = ALL_SUPPORTED_GAMES
        .filter(game => game.id !== 'CUSTOM')
        .map(game => {
          const config = state.recordPointConfig;
          const recordValue = Object.prototype.hasOwnProperty.call(config.gameRecordValues, game.id)
            ? config.gameRecordValues[game.id]
            : DEFAULT_GAME_RECORD_VALUES[game.id];
          const pointValue = Object.prototype.hasOwnProperty.call(config.gamePointValues, game.id)
            ? config.gamePointValues[game.id]
            : 0;
          return `<div class="grid grid-cols-[1fr_5.5rem_5.5rem] items-center gap-2 rounded-lg bg-abyss-950 border border-abyss-700 p-2">
            <span class="inline-flex items-center gap-1.5 text-xs font-semibold text-starlight-100" title="${escapeXml(game.fullName)}">${renderGameLogo(game.id, 'h-4 w-4')}${escapeXml(game.label)}</span>
            <label class="text-[9px] text-slate-400">Record
              <input type="number" min="1" data-game-record-value="${game.id}" value="${recordValue ?? ''}" aria-label="${escapeXml(game.label)} Record value" class="mt-1 w-full bg-abyss-900 border border-abyss-600 rounded px-1.5 py-1 text-xs font-mono text-starlight-100" />
            </label>
            <label class="text-[9px] text-slate-400">Points
              <input type="number" min="0" data-game-points-value="${game.id}" value="${pointValue}" aria-label="${escapeXml(game.label)} Points value" class="mt-1 w-full bg-abyss-900 border border-abyss-600 rounded px-1.5 py-1 text-xs font-mono text-starlight-100" />
            </label>
          </div>`;
        }).join('');
    }
    const saveRpBtn = document.getElementById('saveRecordPointSettingsBtn');
    if (saveRpBtn) {
      saveRpBtn.onclick = async () => {
        const nextConfig = normalizeRecordPointConfig(state.recordPointConfig);
        const invalidGame = ALL_SUPPORTED_GAMES.filter(game => game.id !== 'CUSTOM').find(game => {
          const recordInput = document.querySelector(`[data-game-record-value="${game.id}"]`);
          const pointsInput = document.querySelector(`[data-game-points-value="${game.id}"]`);
          const record = recordInput?.value.trim() || '';
          const points = pointsInput?.value.trim() || '';
          return (record && (!Number.isFinite(Number(record)) || Number(record) <= 0)) ||
            (points && (!Number.isFinite(Number(points)) || Number(points) < 0));
        });
        if (invalidGame) {
          showToast(`Enter a positive Record value and a non-negative Points value for ${invalidGame.label}.`, 'error');
          return;
        }
        ALL_SUPPORTED_GAMES.filter(game => game.id !== 'CUSTOM').forEach(game => {
          const recordInput = document.querySelector(`[data-game-record-value="${game.id}"]`);
          const pointsInput = document.querySelector(`[data-game-points-value="${game.id}"]`);
          const record = recordInput?.value.trim() || '';
          if (record) nextConfig.gameRecordValues[game.id] = Math.ceil(Number(record));
          else delete nextConfig.gameRecordValues[game.id];
          const points = pointsInput?.value.trim() || '';
          if (points) nextConfig.gamePointValues[game.id] = Math.ceil(Number(points));
          else delete nextConfig.gamePointValues[game.id];
        });
        try {
          await publishRecordPointConfig(nextConfig);
          state.recordPointConfig = nextConfig;
          saveAllStateToStorage();
          syncAllViews();
          showToast('Game Record and Points defaults saved.', 'success');
        } catch (error) {
          showToast(`Could not publish game Record and Points defaults: ${error.message}`, 'error');
        }
      };
    }
    const settingsJson = document.getElementById('adminOrientationMetronJson');
    const saveOmBtn = document.getElementById('saveOrientationMetronBtn');
    if (settingsJson) {
      settingsJson.value = JSON.stringify(state.orientationMetronSettings || {}, null, 2);
    }
    if (saveOmBtn && settingsJson) {
      saveOmBtn.onclick = async () => {
        let parsed;
        try {
          parsed = JSON.parse(settingsJson.value);
          if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
            throw new Error('The configuration root must be a JSON object.');
          }
        } catch (error) {
          showToast(`Invalid configuration JSON: ${error.message}`, 'error');
          return;
        }
        try {
          await publishOrientationMetronSettings(parsed);
          state.orientationMetronSettings = parsed;
          saveAllStateToStorage();
          showToast('Orientation and metron configuration saved.', 'success');
        } catch (error) {
          showToast(`Could not publish orientation/metron configuration: ${error.message}`, 'error');
        }
      };
    }
  }

  const backBtn = document.getElementById('formatsBackBtn');
  if (backBtn) {
    backBtn.onclick = () => {
      state.formatPageOpen = false;
      renderFormatsStudio();
    };
  }

  const fmt = state.formats.find(f => f.id === state.selectedFormatEditorId) || state.formats;
  if (!fmt || !detailOpen) return;
  const cs = fmt.copySurcharges || { copy1: 0, copy2: 5, copy3: 15, copy4Plus: 30 };
  const canEditFormat = fmt.id !== 'ouroboros' || isAdministrator();

  editorContainer.innerHTML = `
    <div class="flex flex-wrap items-center justify-between gap-3 border-b border-abyss-700 pb-4">
      <div>
        <span class="text-xs font-mono uppercase tracking-wider text-purple-300 font-bold">
          ${fmt.isCoreProtected ? `${escapeXml(fmt.name)} Core Format (Permanent · Direct Spec Controls)` : 'Custom Format Spec Controls'}
        </span>
        <h3 class="font-display text-xl font-bold text-starlight-50 mt-0.5">${escapeXml(fmt.name)}</h3>
      </div>

      <div class="flex items-center gap-2">
        <button id="fmtActivateBtn" type="button" class="px-3.5 py-2 rounded-xl ${fmt.id === state.activeFormatId ? 'bg-emerald-600/25 border border-emerald-400/50 text-emerald-200' : 'bg-starlight-300 hover:bg-starlight-200 text-abyss-950 font-bold'} text-xs transition cursor-pointer">
          ${fmt.id === state.activeFormatId ? '✓ Active Format' : 'Activate Format'}
        </button>
        <button id="fmtCloneBtn" type="button" class="px-3 py-2 rounded-xl bg-abyss-800 hover:bg-abyss-700 text-starlight-100 text-xs font-semibold cursor-pointer">Clone</button>
        <button id="fmtDeleteBtn" type="button" ${fmt.isCoreProtected ? 'disabled' : ''} class="px-3 py-2 rounded-xl ${fmt.isCoreProtected ? 'bg-abyss-950 text-slate-600 border border-abyss-800 cursor-not-allowed' : 'bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/40 text-rose-200 cursor-pointer'} text-xs font-semibold">
          ${fmt.isCoreProtected ? 'Locked' : 'Delete'}
        </button>
      </div>
    </div>

    <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
      <div>
        <label class="block text-[11px] font-semibold text-starlight-200 mb-1">Format Name</label>
        <input id="fmtNameInput" type="text" value="${escapeXml(fmt.name)}" class="w-full bg-abyss-950 border border-abyss-600 rounded-xl px-3 py-2 text-xs text-starlight-50" />
      </div>
      <div>
        <label class="block text-[11px] font-semibold text-starlight-200 mb-1">Starting Life / Opening Hand Spec</label>
        <input id="fmtLifeInput" type="text" value="${escapeXml(fmt.startingLifeFormula ?? '30 Life')}" class="w-full bg-abyss-950 border border-abyss-600 rounded-xl px-3 py-2 text-xs text-starlight-50" />
      </div>
      <div class="md:col-span-2">
        <label class="block text-[11px] font-semibold text-starlight-200 mb-1">Format-Principle Summary</label>
        <input id="fmtDescInput" type="text" value="${escapeXml(fmt.description || '')}" class="w-full bg-abyss-950 border border-abyss-600 rounded-xl px-3 py-2 text-xs text-starlight-50" />
      </div>
    </div>

    <div class="bg-abyss-950 border border-abyss-700 rounded-xl p-4 space-y-3">
      <h4 class="text-xs font-bold uppercase tracking-wider text-starlight-300">1. Points-Principle Budget</h4>
      <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div>
          <label class="block text-[10px] text-starlight-200 mb-1">Total Point Cap</label>
          <input id="fmtPointCapInput" type="number" min="0" max="${fmt.id === 'ouroboros' ? 25200 : 9999}" value="${fmt.id === 'ouroboros' ? 25200 : fmt.pointCap}" ${fmt.unlimitedPoints || fmt.id === 'ouroboros' ? 'disabled' : ''} class="w-full bg-abyss-900 border border-abyss-600 rounded-lg px-2 py-1.5 text-xs font-mono text-starlight-300" />
          <label class="inline-flex items-center gap-1 mt-1 text-[10px] text-slate-300 cursor-pointer">
            <input id="fmtUnlimitedCheck" type="checkbox" ${fmt.unlimitedPoints ? 'checked' : ''} ${fmt.id === 'ouroboros' ? 'disabled' : ''} class="accent-starlight-300" />
            <span>Unlimited</span>
          </label>
        </div>
        <div>
          <label class="block text-[10px] text-starlight-200 mb-1">Cross-Game Tax Start</label>
          <input id="fmtCrossThreshInput" type="number" min="0" max="20" value="${fmt.crossGameTaxThreshold ?? 4}" ${fmt.id === 'ouroboros' ? 'disabled' : ''} class="w-full bg-abyss-900 border border-abyss-600 rounded-lg px-2 py-1.5 text-xs font-mono text-starlight-50" />
        </div>
        <div>
          <label class="block text-[10px] text-starlight-200 mb-1">Pts / Extra Game</label>
          <input id="fmtCrossTaxInput" type="number" min="0" max="100" value="${fmt.crossGameTaxPerExtraGame ?? 2}" ${fmt.id === 'ouroboros' ? 'disabled' : ''} class="w-full bg-abyss-900 border border-abyss-600 rounded-lg px-2 py-1.5 text-xs font-mono text-starlight-50" />
        </div>
      </div>

      <p class="text-[11px] text-slate-400">Unassigned cards have a Points value of 0. Ouroboros uses the assigned Points value, Record value, and total Archive size; rarity does not affect points.</p>
    </div>

    <div class="bg-abyss-950 border border-abyss-700 rounded-xl p-4 space-y-3">
      <h4 class="text-xs font-bold uppercase tracking-wider text-sky-300">2. Copy Limits &amp; Custom Format Surcharges</h4>
      <div class="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
        <div>
          <label class="block text-[10px] text-starlight-200 mb-1">Hard Max Copies (0 = none)</label>
          <input id="fmtHardMaxInput" type="number" min="0" max="999" value="${fmt.id === 'ouroboros' ? 0 : fmt.hardMaxCopies ?? 0}" ${fmt.id === 'ouroboros' ? 'disabled' : ''} class="w-full bg-abyss-900 border border-abyss-600 rounded-lg px-2 py-1.5 text-xs font-mono text-starlight-300" />
        </div>
        <div>
          <label class="block text-[10px] text-starlight-200 mb-1">1st Copy Offset</label>
          <input id="fmtCopy1Input" type="number" min="0" value="${cs.copy1 ?? 0}" class="w-full bg-abyss-900 border border-abyss-600 rounded-lg px-2 py-1.5 text-xs font-mono text-starlight-50" />
        </div>
        <div>
          <label class="block text-[10px] text-starlight-200 mb-1">2nd Copy Surcharge</label>
          <input id="fmtCopy2Input" type="number" min="0" value="${cs.copy2 ?? 5}" class="w-full bg-abyss-900 border border-abyss-600 rounded-lg px-2 py-1.5 text-xs font-mono text-starlight-50" />
        </div>
        <div>
          <label class="block text-[10px] text-starlight-200 mb-1">3rd Copy Surcharge</label>
          <input id="fmtCopy3Input" type="number" min="0" value="${cs.copy3 ?? 15}" class="w-full bg-abyss-900 border border-abyss-600 rounded-lg px-2 py-1.5 text-xs font-mono text-starlight-50" />
        </div>
        <div>
          <label class="block text-[10px] text-starlight-200 mb-1">4th+ Copy (Each)</label>
          <input id="fmtCopy4Input" type="number" min="0" value="${cs.copy4Plus ?? 30}" class="w-full bg-abyss-900 border border-abyss-600 rounded-lg px-2 py-1.5 text-xs font-mono text-starlight-50" />
        </div>
      </div>
    </div>

    <div class="bg-abyss-950 border border-abyss-700 rounded-xl p-4 space-y-3">
      <h4 class="text-xs font-bold uppercase tracking-wider text-purple-300">3. Banlist, Tabletop/Digital, Deck Size &amp; Era Specs</h4>
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label class="block text-[10px] text-starlight-200 mb-1">Banlist Policy</label>
          <select id="fmtBanPolicySelect" class="w-full rounded-lg px-2 py-1.5 text-xs border border-abyss-600">
            <option value="gamebreakers_only" ${fmt.banPolicy === 'gamebreakers_only' ? 'selected' : ''}>No Banned Cards Except Proper Gamebreakers</option>
            <option value="none" ${fmt.banPolicy === 'none' ? 'selected' : ''}>No Banlist (Unrestricted)</option>
          </select>
        </div>
        <div>
          <label class="block text-[10px] text-starlight-200 mb-1">Medium Constraint</label>
          <select id="fmtMediumSelect" class="w-full rounded-lg px-2 py-1.5 text-xs border border-abyss-600">
            <option value="all" ${fmt.mediumPolicy === 'all' ? 'selected' : ''}>All Games (Tabletop + Digital)</option>
            <option value="tabletop_only" ${fmt.mediumPolicy === 'tabletop_only' ? 'selected' : ''}>Tabletop-Exclusive Only</option>
            <option value="digital_only" ${fmt.mediumPolicy === 'digital_only' ? 'selected' : ''}>Digital-Exclusive Only</option>
          </select>
        </div>
        <div>
          <label class="block text-[10px] text-starlight-200 mb-1">Deck Size (Min – Max)</label>
          <div class="flex items-center gap-1">
            <input id="fmtMinDeckInput" type="number" min="${fmt.id === 'ouroboros' ? 50 : 1}" value="${fmt.id === 'ouroboros' ? Math.max(50, fmt.minDeckSize ?? 50) : fmt.minDeckSize ?? 40}" ${fmt.id === 'ouroboros' ? 'disabled' : ''} class="w-full bg-abyss-900 border border-abyss-600 rounded-lg px-2 py-1.5 text-xs font-mono text-center text-starlight-50" />
            <input id="fmtMaxDeckInput" type="number" min="0" value="${fmt.id === 'ouroboros' ? 0 : fmt.maxDeckSize ?? 100}" ${fmt.id === 'ouroboros' ? 'disabled' : ''} class="w-full bg-abyss-900 border border-abyss-600 rounded-lg px-2 py-1.5 text-xs font-mono text-center text-starlight-50" />
          </div>
        </div>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
        <div>
          <label class="block text-[10px] text-starlight-200 mb-1">Era Start Year</label>
          <input id="fmtEraStartInput" type="number" min="1990" max="2030" value="${fmt.eraStartYear ?? 1993}" class="w-full bg-abyss-900 border border-abyss-600 rounded-lg px-2 py-1.5 text-xs font-mono text-starlight-50" />
        </div>
        <div>
          <label class="block text-[10px] text-starlight-200 mb-1">Era End Year</label>
          <input id="fmtEraEndInput" type="number" min="1990" max="2030" value="${fmt.eraEndYear ?? 2030}" class="w-full bg-abyss-900 border border-abyss-600 rounded-lg px-2 py-1.5 text-xs font-mono text-starlight-50" />
        </div>
        <div class="flex items-end pb-1">
          <label class="inline-flex items-center gap-2 text-xs text-starlight-100 cursor-pointer">
            <input id="fmtFirstPrintCheck" type="checkbox" ${fmt.firstPrintingsOnly ? 'checked' : ''} class="accent-starlight-300" />
            <span>Require 1st Printed Versions Only</span>
          </label>
        </div>
      </div>

      <div>
        <label class="block text-[10px] text-starlight-200 mb-1">Proper Gamebreakers / Banned List (Comma-separated)</label>
        <input id="fmtGamebreakersInput" type="text" value="${escapeXml((fmt.customBannedCards || PROPER_GAMEBREAKERS).join(', '))}" class="w-full bg-abyss-900 border border-abyss-600 rounded-lg px-2.5 py-1.5 text-xs font-mono text-rose-200" />
      </div>
      <div>
        <label class="block text-[10px] text-rose-200 mb-1">Manually Banned Cards</label>
        <div id="fmtManualBansList" class="space-y-1.5 text-xs"></div>
      </div>
    </div>

    <div class="flex justify-end">
      <button id="saveFormatRulesBtn" type="button" class="px-5 py-2.5 rounded-xl bg-gradient-to-r from-starlight-300 to-amber-500 hover:from-starlight-200 hover:to-amber-400 text-abyss-950 font-bold text-xs shadow transition cursor-pointer">
        Save ${escapeXml(fmt.name)} Specs
      </button>
    </div>
  `;

  if (!canEditFormat) {
    editorContainer.querySelectorAll('input, select, button[data-remove-format-ban]').forEach(control => { control.disabled = true; });
    const saveButton = document.getElementById('saveFormatRulesBtn');
    saveButton.disabled = true;
    saveButton.textContent = 'Administrator access required';
    editorContainer.insertAdjacentHTML('afterbegin', '<div class="rounded-xl border border-amber-400/40 bg-amber-950/30 px-3 py-2 text-xs text-amber-200">Ouroboros rules can only be edited by an administrator.</div>');
  }

  if (!canAssignCardValues(fmt)) document.getElementById('fmtGamebreakersInput').disabled = true;

  renderFormatPointsList(fmt);

  const manualBans = Array.isArray(fmt.manualBannedCards) ? fmt.manualBannedCards : [];
  const manualBansList = document.getElementById('fmtManualBansList');
  manualBansList.innerHTML = manualBans.length
    ? manualBans.map(entry => `<div class="flex items-center justify-between gap-2 rounded-lg bg-rose-950/30 border border-rose-500/20 px-2.5 py-1.5"><span class="text-rose-100">${escapeXml(entry.name || entry.id)} <span class="text-slate-400">[${escapeXml(entry.sourceGame || '')}]</span></span><button type="button" data-remove-format-ban="${escapeXml(entry.id)}" class="px-2 py-0.5 rounded bg-rose-500/20 text-rose-200 hover:bg-rose-500/40 cursor-pointer">Unban</button></div>`).join('')
    : '<span class="text-slate-400">No manually banned cards.</span>';
  manualBansList.querySelectorAll('[data-remove-format-ban]').forEach(button => {
    button.addEventListener('click', async () => {
      if (!isAdministrator()) return showToast('Only administrators can change manual card bans.', 'error');
      const previousBans = [...manualBans];
      fmt.manualBannedCards = manualBans.filter(entry => entry.id !== button.dataset.removeFormatBan);
      try {
        await publishSharedFormat(fmt);
        saveAllStateToStorage();
        syncAllViews();
      } catch (error) {
        fmt.manualBannedCards = previousBans;
        showToast(`Could not publish card unban: ${error.message}`, 'error');
      }
    });
  });

  document.getElementById('fmtActivateBtn').addEventListener('click', () => {
    state.activeFormatId = fmt.id;
    saveAllStateToStorage();
    syncAllViews();
    showToast(`Active format set to "${fmt.name}"`, 'gold');
  });

  document.getElementById('fmtCloneBtn').addEventListener('click', () => {
    const cloned = JSON.parse(JSON.stringify(fmt));
    cloned.id = 'fmt_' + Date.now();
    cloned.name = `${fmt.name} (Copy)`;
    cloned.isCoreProtected = false;
    state.formats.push(cloned);
    state.selectedFormatEditorId = cloned.id;
    saveAllStateToStorage();
    syncAllViews();
  });

  const delBtn = document.getElementById('fmtDeleteBtn');
  if (delBtn && !fmt.isCoreProtected) {
    delBtn.addEventListener('click', () => {
      state.formats = state.formats.filter(f => f.id !== fmt.id);
      if (state.activeFormatId === fmt.id) state.activeFormatId = 'ouroboros';
      state.selectedFormatEditorId = 'ouroboros';
      saveAllStateToStorage();
      syncAllViews();
    });
  }

  document.getElementById('saveFormatRulesBtn').addEventListener('click', async () => {
    if (fmt.id === 'ouroboros' && !isAdministrator()) {
      showToast('Only administrators can edit Ouroboros.', 'error');
      return;
    }
    const previousFormat = JSON.parse(JSON.stringify(fmt));
    const n = document.getElementById('fmtNameInput').value.trim();
    if (n) fmt.name = n;
    fmt.description = document.getElementById('fmtDescInput').value.trim();
    fmt.startingLifeFormula = document.getElementById('fmtLifeInput').value.trim();
    fmt.pointCap = fmt.id === 'ouroboros' ? 25200 : Number(document.getElementById('fmtPointCapInput').value) || 0;
    fmt.unlimitedPoints = fmt.id === 'ouroboros' ? false : document.getElementById('fmtUnlimitedCheck').checked;
    delete fmt.baseCardPoints;
    delete fmt.raritySurcharges;
    fmt.crossGameTaxThreshold = fmt.id === 'ouroboros' ? 0 : Number(document.getElementById('fmtCrossThreshInput').value) || 0;
    fmt.crossGameTaxPerExtraGame = fmt.id === 'ouroboros' ? 0 : Number(document.getElementById('fmtCrossTaxInput').value) || 0;
    fmt.hardMaxCopies = fmt.id === 'ouroboros' ? 0 : Number(document.getElementById('fmtHardMaxInput').value) || 0;
    fmt.copySurcharges = {
      copy1: Number(document.getElementById('fmtCopy1Input').value) || 0,
      copy2: Number(document.getElementById('fmtCopy2Input').value) || 0,
      copy3: Number(document.getElementById('fmtCopy3Input').value) || 0,
      copy4Plus: Number(document.getElementById('fmtCopy4Input').value) || 0
    };
    fmt.banPolicy = document.getElementById('fmtBanPolicySelect').value;
    fmt.mediumPolicy = document.getElementById('fmtMediumSelect').value;
    fmt.minDeckSize = fmt.id === 'ouroboros' ? 50 : Number(document.getElementById('fmtMinDeckInput').value) || 0;
    fmt.maxDeckSize = fmt.id === 'ouroboros' ? 0 : Number(document.getElementById('fmtMaxDeckInput').value) || 0;
    fmt.eraStartYear = Number(document.getElementById('fmtEraStartInput').value) || 1993;
    fmt.eraEndYear = Number(document.getElementById('fmtEraEndInput').value) || 2030;
    fmt.firstPrintingsOnly = document.getElementById('fmtFirstPrintCheck').checked;
    if (canAssignCardValues(fmt)) {
      fmt.customBannedCards = document.getElementById('fmtGamebreakersInput').value.split(',').map(s => s.trim()).filter(Boolean);
    }

    if (fmt.id === 'ouroboros') {
      try {
        await publishSharedFormat(fmt);
      } catch (error) {
        Object.assign(fmt, previousFormat);
        syncAllViews();
        console.error('Ouroboros shared update failed:', error);
        showToast(`Could not update shared Ouroboros rules: ${error.message}`, 'error');
        return;
      }
    }
    saveAllStateToStorage();
    syncAllViews();
    showToast(`Saved specs for "${fmt.name}"`, 'success');
  });
}

// =========================================================================
// 14. DECK MUTATIONS, CUSTOM TAGS, ALPHABETICAL SORTING, & SAMPLE HAND
// =========================================================================
function addCardToDeck(cardObj, qty = 1, deckZone = state.activeDeckZone) {
  if (state.sharedViewData) {
    showToast('Exit Shared View or Clone this deck first to edit.', 'info');
    return;
  }
  const deck = getActiveDeck();
  if (!deck) {
    showToast('No active deck is selected.', 'error');
    return;
  }

  const quantity = Math.max(1, Math.ceil(Number(qty) || 1));
  const prefIdx = Number.isInteger(cardObj.searchVersionIdx)
    ? cardObj.searchVersionIdx
    : getPreferredVersionIdx(cardObj, deck);
  const existing = deck.cards.find(c => c.id === cardObj.id && getCardZone(c) === deckZone);
  if (existing) {
    existing.quantity = Math.max(1, Number(existing.quantity) || 1) + quantity;
    const preferenceKey = getVersionPreferenceKey(cardObj.versions?.[prefIdx]);
    if (preferenceKey) {
      ensurePreferredVersionAvailable(existing, cardObj, preferenceKey);
      existing.selectedVersionIdx = existing.versions.findIndex(version => getVersionPreferenceKey(version) === preferenceKey);
    }
  } else {
    deck.cards.push({
      ...JSON.parse(JSON.stringify(cardObj)),
      selectedVersionIdx: prefIdx,
      tags: Array.isArray(cardObj.tags) ? [...cardObj.tags] : [],
      quantity,
      deckZone
    });
  }
  saveAllStateToStorage();
  syncAllViews();
}

function updateCardQuantity(cardId, delta) {
  if (state.sharedViewData) return;
  const deck = getActiveDeck();
  if (!deck) return;
  const idx = deck.cards.findIndex(c => c.id === cardId && getCardZone(c) === state.activeDeckZone);
  if (idx === -1) return;
  deck.cards[idx].quantity = Math.max(1, Number(deck.cards[idx].quantity) || 1) + delta;
  if (deck.cards[idx].quantity <= 0) {
    const [removed] = deck.cards.splice(idx, 1);
    removeDeckFeatureCard(deck, getFeaturedCardKey(removed));
  }
  saveAllStateToStorage();
  syncAllViews();
}

function removeCardCompletely(cardId) {
  if (state.sharedViewData) return;
  const deck = getActiveDeck();
  if (!deck) return;
  deck.cards = deck.cards.filter(c => c.id !== cardId || getCardZone(c) !== state.activeDeckZone);
  removeDeckFeatureCard(deck, `${state.activeDeckZone}::${cardId}`);
  saveAllStateToStorage();
  syncAllViews();
}

function removeOneCardFromZone(cardId, zoneId) {
  if (state.sharedViewData) return;
  const deck = getActiveDeck();
  if (!deck) return;
  const index = deck.cards.findIndex(entry => entry.id === cardId && getCardZone(entry) === zoneId);
  if (index === -1) return;
  if (deck.cards[index].quantity > 1) {
    deck.cards[index].quantity--;
  } else {
    deck.cards.splice(index, 1);
    removeDeckFeatureCard(deck, `${zoneId}::${cardId}`);
  }
  saveAllStateToStorage();
  syncAllViews();
}

function moveDeckCardToZone(cardId, sourceZone, targetZone) {
  if (state.sharedViewData) {
    showToast('Exit Shared View or Clone this deck first to edit.', 'info');
    return false;
  }
  if (!DECK_ZONES.some(zone => zone.id === targetZone)) {
    showToast('Select a valid board / deck zone.', 'error');
    return false;
  }
  if (sourceZone === targetZone) return true;

  const deck = getActiveDeck();
  if (!deck) {
    showToast('No active deck is selected.', 'error');
    return false;
  }
  const sourceIndex = deck.cards.findIndex(card => card.id === cardId && getCardZone(card) === sourceZone);
  if (sourceIndex === -1) {
    showToast('This card is no longer in the selected board / deck zone.', 'error');
    return false;
  }

  const source = deck.cards[sourceIndex];
  const target = deck.cards.find(card => card.id === cardId && getCardZone(card) === targetZone);
  const sourceFeatureKey = `${sourceZone}::${cardId}`;
  const targetFeatureKey = `${targetZone}::${cardId}`;

  if (target) {
    target.quantity = Math.max(1, Number(target.quantity) || 1) + Math.max(1, Number(source.quantity) || 1);
    const mergedTags = Array.isArray(target.tags) ? [...target.tags] : [];
    for (const tag of Array.isArray(source.tags) ? source.tags : []) {
      if (!mergedTags.some(existingTag => existingTag.toLowerCase() === tag.toLowerCase())) {
        mergedTags.push(tag);
      }
    }
    if (mergedTags.length > 0) target.tags = mergedTags;
    deck.cards.splice(sourceIndex, 1);
  } else {
    source.deckZone = targetZone;
  }

  if (deck.exemplarFeatureId === sourceFeatureKey) deck.exemplarFeatureId = targetFeatureKey;
  deck.sampleFeatureCardIds = [...new Set(
    (deck.sampleFeatureCardIds || []).map(key => key === sourceFeatureKey ? targetFeatureKey : key)
  )].slice(0, 16);

  state.activeDeckZone = targetZone;
  saveAllStateToStorage();
  syncAllViews();
  return true;
}

function addTagToDeckCard(cardId, rawTag) {
  if (state.sharedViewData) return;
  const tag = rawTag.trim();
  if (!tag) return;
  const card = getDeckZoneCards(getActiveDeck()).find(c => c.id === cardId);
  if (!card) return;
  if (!Array.isArray(card.tags)) card.tags = [];
  if (!card.tags.some(t => t.toLowerCase() === tag.toLowerCase())) {
    card.tags.push(tag);
    saveAllStateToStorage();
    syncAllViews();
  }
}

function applyTagToVisibleDeckCards(tag, visibleCards) {
  if (state.sharedViewData) return;
  const currentDeck = getActiveDeck();
  if (!currentDeck) return;
  const normalizedTag = String(tag || '').trim();
  if (!normalizedTag) return;
  let changed = false;
  visibleCards.forEach(visibleCard => {
    const card = getDeckZoneCards(currentDeck).find(entry => entry.id === visibleCard.id);
    if (!card) return;
    if (!Array.isArray(card.tags)) card.tags = [];
    if (!card.tags.some(existing => existing.toLowerCase() === normalizedTag.toLowerCase())) {
      card.tags.push(normalizedTag);
      changed = true;
    }
  });
  if (changed) {
    saveAllStateToStorage();
    syncAllViews();
    showToast(`Applied #${normalizedTag} to ${visibleCards.length} visible card(s).`, 'success');
  }
}

function removeTagFromDeckCard(cardId, tagToRemove) {
  if (state.sharedViewData) return;
  const card = getDeckZoneCards(getActiveDeck()).find(c => c.id === cardId);
  if (!card || !Array.isArray(card.tags)) return;
  card.tags = card.tags.filter(t => t !== tagToRemove);
  if (state.activeTagFilter === tagToRemove) state.activeTagFilter = '';
  saveAllStateToStorage();
  syncAllViews();
}

function drawSampleOpeningHand(reset = true) {
  const deck = getActiveDeck();
  const mainDeckCards = getDeckZoneCards(deck, 'main');
  if (!deck || mainDeckCards.length === 0) {
    showToast('Add cards to your deckslot first to draw a sample hand!', 'error');
    return;
  }
  const flatPool = [];
  mainDeckCards.forEach(c => {
    for (let i = 0; i < c.quantity; i++) flatPool.push(c);
  });
  const shuffled = shuffleArray(flatPool);
  const targetSize = Math.min(shuffled.length, Math.max(1, Number(document.getElementById('sampleHandSizeInput')?.value) || 7));

  if (reset || state.sampleHandCards.length === 0) {
    state.sampleHandCards = shuffled.slice(0, targetSize);
  } else if (state.sampleHandCards.length < flatPool.length) {
    state.sampleHandCards.push(shuffled[state.sampleHandCards.length]);
  }

  const drawer = document.getElementById('sampleHandDrawer');
  if (drawer) drawer.classList.remove('hidden');
  const metaLabel = document.getElementById('sampleHandMetaLabel');
  if (metaLabel) metaLabel.textContent = `${state.sampleHandCards.length} of ${flatPool.length} cards drawn`;

  const grid = document.getElementById('sampleHandCardsGrid');
  if (!grid) return;
  grid.innerHTML = state.sampleHandCards.map((c, idx) => {
    return `
      <div data-sample-hand-idx="${idx}" title="${escapeXml(c.name)} [${escapeXml(c.sourceGame)}]" class="relative tcg-aspect rounded-xl overflow-hidden bg-transparent border border-abyss-600 hover:border-sky-300 shadow-md cursor-pointer transition hover:scale-105">
        ${renderCardVisualHtml(c, '', getPreferredVersionIdx(c, deck))}
        ${renderGameBadge(c.sourceGame, 'absolute top-1 left-1 z-10 px-1.5 py-0.2 rounded text-[8px] font-mono font-extrabold')}
      </div>
    `;
  }).join('');

  grid.querySelectorAll('[data-sample-hand-idx]').forEach(el => {
    el.addEventListener('click', () => {
      const card = state.sampleHandCards[Number(el.dataset.sampleHandIdx)];
      if (card) openCardInspector(card, getActiveDeck());
    });
  });
}

function renderDeckSelector() {
  const selector = document.getElementById('deckSelector');
  if (!selector) return;
  selector.disabled = Boolean(state.sharedViewData);
  selector.title = state.sharedViewData ? 'Exit the shared deck view to select a deckslot.' : 'Select active deckslot';
  selector.innerHTML = state.decks.map(deck => {
    const count = (deck.cards || []).reduce((sum, c) => sum + (Number(c.quantity) || 1), 0);
    const selected = deck.id === state.activeDeckId ? 'selected' : '';
    return `<option value="${escapeXml(deck.id)}" ${selected}>${escapeXml(deck.name)} (${count})</option>`;
  }).join('');

  const navPill = document.getElementById('navDeckCountPill');
  if (navPill) navPill.textContent = String(state.decks.length);
  const vaultBadge = document.getElementById('vaultCapacityBadge');
  if (vaultBadge) vaultBadge.textContent = `${state.decks.length} Deckslots`;
}

function renderFormatSelectorAndAudit() {
  const activeFmt = getActiveFormat();
  const selector = document.getElementById('activeFormatSelector');
  if (!selector || !activeFmt) return;
  selector.innerHTML = state.formats.map(f =>
    `<option value="${escapeXml(f.id)}" ${f.id === activeFmt.id ? 'selected' : ''}>${escapeXml(f.name)}</option>`
  ).join('');

  const navBadge = document.getElementById('navActiveFormatBadge');
  if (navBadge) navBadge.textContent = activeFmt.name;

  const deck = getActiveDeck();
  const audit = evaluateDeckAgainstFormat(deck, activeFmt);

  const ptsCaption = document.getElementById('formatPointsCaption');
  if (ptsCaption) ptsCaption.textContent = activeFmt.id === 'ouroboros' ? 'Current Archive:' : 'Points:';
  const ptsLabel = document.getElementById('formatPointsUsedLabel');
  if (ptsLabel) {
    ptsLabel.textContent = audit.unlimitedPoints ? `${audit.totalPoints} / ∞` : `${audit.totalPoints} / ${audit.pointCap}`;
    const overBudget = !audit.unlimitedPoints && audit.totalPoints > audit.pointCap;
    ptsLabel.className = overBudget ? 'font-bold text-rose-400' : 'font-bold text-emerald-300';
  }

  const projectionsContainer = document.getElementById('ouroborosPointsProjections');
  if (projectionsContainer) {
    projectionsContainer.classList.toggle('hidden', activeFmt.id !== 'ouroboros');
    if (activeFmt.id === 'ouroboros') {
      const projections = getOuroborosPointsProjections(deck, activeFmt);
      const hEl = document.getElementById('hundredCardPointsLabel');
      const pEl = document.getElementById('proportionalRecordsPointsLabel');
      if (hEl) hEl.textContent = projections.hundredCardPoints;
      if (pEl) pEl.textContent = projections.proportionalPoints;
      const oEl = document.getElementById('onePointRecordsPointsLabel');
      if (oEl) oEl.textContent = projections.onePointPoints;
    }
  }

  const statusDot = document.getElementById('formatStatusDot');
  const statusText = document.getElementById('formatStatusSummaryText');
  if (statusDot && statusText) {
    if (audit.isLegal) {
      statusDot.className = 'w-2 h-2 rounded-full bg-emerald-400';
      statusText.textContent = 'Legal';
      statusText.className = 'text-emerald-300';
    } else {
      statusDot.className = 'w-2 h-2 rounded-full bg-rose-400 animate-pulse';
      statusText.textContent = `${audit.violations.length} Issue(s)`;
      statusText.className = 'text-rose-300';
    }
  }

  const auditList = document.getElementById('formatAuditList');
  if (auditList) {
    if (audit.isLegal && audit.breakdown.length === 0 && audit.warnings.length === 0) {
      auditList.innerHTML = `<div class="text-emerald-300">✓ Deck passes all rules of <strong>${escapeXml(activeFmt.name)}</strong>${activeFmt.startingLifeFormula ? ` (${escapeXml(activeFmt.startingLifeFormula)})` : ''}.</div>`;
    } else {
      const vioHtml = audit.violations.map(v => `<div class="text-rose-300">⚠ ${escapeXml(v)}</div>`).join('');
      const warningHtml = audit.warnings.map(w => `<div class="text-amber-300">ⓘ ${escapeXml(w)}</div>`).join('');
      const ptsHtml = audit.breakdown.map(p => `<div class="text-starlight-200 font-mono text-[11px]">• ${escapeXml(p)}</div>`).join('');
      auditList.innerHTML = vioHtml + warningHtml + ptsHtml;
    }
  }

  renderDeckOrientationRolesAndMetrics(deck, activeFmt);
}

function getSortedDeckCards(cards) {
  const activeFmt = getActiveFormat();
  const copy = [...cards];
  copy.sort((a, b) => {
    if (state.deckSortBy === 'alpha_asc') return a.name.localeCompare(b.name);
    if (state.deckSortBy === 'alpha_desc') return b.name.localeCompare(a.name);
    if (state.deckSortBy === 'tag') {
      const tagA = a.tags?.length ? a.tags[0].toLowerCase() : 'zzzz_untagged';
      const tagB = b.tags?.length ? b.tags[0].toLowerCase() : 'zzzz_untagged';
      return tagA.localeCompare(tagB) || a.name.localeCompare(b.name);
    }
    if (state.deckSortBy === 'game') return a.sourceGame.localeCompare(b.sourceGame) || a.name.localeCompare(b.name);
    if (state.deckSortBy === 'cost_asc') return (a.numericCost - b.numericCost) || a.name.localeCompare(b.name);
    if (state.deckSortBy === 'points_desc') {
      return computeSingleCardEntryPoints(b, activeFmt) - computeSingleCardEntryPoints(a, activeFmt) || a.name.localeCompare(b.name);
    }
    return a.name.localeCompare(b.name);
  });
  return copy;
}

function getGridColumnsClass() {
  if (state.cardSize === 1) return 'grid-cols-3 sm:grid-cols-4 md:grid-cols-5 xl:grid-cols-7 2xl:grid-cols-8 gap-3';
  if (state.cardSize === 3) return 'grid-cols-2 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-5';
  if (state.cardSize === 4) return 'grid-cols-1 sm:grid-cols-2 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-6';
  return 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-4';
}

function buildSpoilerCardTile(card) {
  const badgeVisibility = state.showOverlayBadges ? '' : 'opacity-0 group-hover:opacity-100';
  const activeFmt = getActiveFormat();
  const activeDeck = getActiveDeck();
  const cardPts = computeSingleCardEntryPoints(card, activeFmt);
  const tags = Array.isArray(card.tags) ? card.tags : [];
  const isReadOnly = Boolean(state.sharedViewData);
  const featureKey = getFeaturedCardKey(card);
  const isExemplarFeature = activeDeck?.exemplarFeatureId === featureKey;
  const isSampleFeature = (activeDeck?.sampleFeatureCardIds || []).includes(featureKey);
  const cardFormatViolations = getCardZone(card) === 'main' ? getCardFormatViolations(card, activeFmt, activeDeck) : [];
  const cardFormatViolationText = cardFormatViolations.join(' ');
  const accessBadgeHtml = typeof buildCardAccessibilityBadgeHtml === 'function'
    ? buildCardAccessibilityBadgeHtml(card)
    : '';

  return `
    <div class="group relative rounded-2xl overflow-hidden bg-transparent border border-abyss-700 hover:border-starlight-300 card-foil-shadow select-none flex flex-col">
      <div class="relative tcg-aspect w-full bg-transparent cursor-pointer overflow-hidden" data-inspect-deck-id="${escapeXml(card.id)}" ${cardFormatViolations.length > 0 ? `title="Illegal in ${escapeXml(activeFmt.name)}: ${escapeXml(cardFormatViolationText)}"` : ''}>
        ${renderCardVisualHtml(card, '', getPreferredVersionIdx(card, activeDeck))}
        ${cardFormatViolations.length > 0
          ? `<div class="card-illegal-stripes" role="img" aria-label="Illegal in ${escapeXml(activeFmt.name)}: ${escapeXml(cardFormatViolationText)}"></div>`
          : ''}

        ${renderGameBadge(card.sourceGame, `absolute top-2 left-2 z-10 px-2 py-0.5 rounded-md text-[10px] font-mono font-extrabold uppercase tracking-wider shadow-md transition-opacity ${badgeVisibility}`)}
        ${accessBadgeHtml ? `<div class="absolute bottom-2 left-2 z-10 pointer-events-none transition-opacity ${badgeVisibility}">${accessBadgeHtml}</div>` : ''}

        <div class="absolute top-2 right-2 flex items-center gap-1 transition-opacity ${badgeVisibility}">
          ${cardPts > 0 ? `<span class="px-1.5 py-0.5 rounded-full bg-purple-950/95 border border-purple-400/60 text-purple-200 font-mono text-[10px] font-bold shadow">${cardPts}p</span>` : ''}
          <span class="px-2 py-0.5 rounded-full bg-abyss-950/95 border border-starlight-300/60 text-starlight-300 font-mono text-xs font-extrabold shadow-lg">
            x${card.quantity}
          </span>
          ${isReadOnly ? '' : `
            <button type="button" data-toggle-exemplar-id="${escapeXml(card.id)}" title="${isExemplarFeature ? 'Remove exemplar feature' : 'Use this card as the thumbnail art'}" class="w-6 h-6 rounded-full border border-starlight-300/60 ${isExemplarFeature ? 'bg-starlight-300 text-abyss-950' : 'bg-abyss-950/95 text-starlight-300'} font-bold shadow cursor-pointer">E</button>
            <button type="button" data-toggle-sample-id="${escapeXml(card.id)}" title="${isSampleFeature ? 'Remove sample feature' : 'Add this card to the sample-feature fan'}" class="w-6 h-6 rounded-full border border-sky-300/60 ${isSampleFeature ? 'bg-sky-300 text-abyss-950' : 'bg-abyss-950/95 text-sky-300'} font-bold shadow cursor-pointer">S</button>
          `}
        </div>

        ${tags.length > 0 ? `
          <div class="absolute bottom-9 inset-x-1.5 flex flex-wrap gap-1 pointer-events-auto">
            ${tags.map(t => `<button type="button" data-add-tag-to-list="${escapeXml(t)}" data-tag-source-card="${escapeXml(card.id)}" title="Apply #${escapeXml(t)} to the other visible cards" class="px-1.5 py-0.2 rounded bg-sky-950/90 border border-sky-400/60 text-sky-200 font-mono text-[9px] font-bold shadow cursor-pointer">#${escapeXml(t)}</button>`).join('')}
          </div>
        ` : ''}

        <div class="absolute inset-x-0 bottom-0 p-2 bg-gradient-to-t from-abyss-950 via-abyss-950/95 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex items-center justify-between gap-1">
          ${isReadOnly ? '<span class="text-[10px] text-starlight-200 font-mono">Read-Only</span>' : `
            <div class="flex items-center gap-1">
              <button type="button" data-dec-id="${escapeXml(card.id)}" class="w-7 h-7 rounded-lg bg-abyss-800 hover:bg-rose-600 text-white font-bold text-sm flex items-center justify-center border border-abyss-600 transition cursor-pointer">-</button>
              <button type="button" data-inc-id="${escapeXml(card.id)}" class="w-7 h-7 rounded-lg bg-abyss-800 hover:bg-emerald-600 text-white font-bold text-sm flex items-center justify-center border border-abyss-600 transition cursor-pointer">+</button>
            </div>
          `}
          <button type="button" data-inspect-deck-id="${escapeXml(card.id)}" class="px-2.5 py-1 rounded-lg bg-starlight-300 hover:bg-starlight-200 text-abyss-950 font-bold text-[11px] shadow transition cursor-pointer">
            Inspect
          </button>
        </div>
      </div>
    </div>
  `;
}

function renderDeckWorkspace() {
  const deck = getActiveDeck();
  const canvas = document.getElementById('deckCanvas');
  if (!deck || !canvas) return;

  const titleEl = document.getElementById('activeDeckTitle');
  if (titleEl) titleEl.textContent = deck.name;
  const folderMembership = document.getElementById('activeDeckFolderMembership');
  if (folderMembership) {
    folderMembership.classList.toggle('hidden', deck.isReadOnlyShared || state.deckFolders.length === 0);
    folderMembership.innerHTML = deck.isReadOnlyShared || state.deckFolders.length === 0
      ? ''
      : `<span class="text-[10px] font-semibold uppercase tracking-wider text-starlight-200">Folders:</span>
        ${state.deckFolders.map(folder => `<label class="flex items-center gap-1 text-[11px] text-starlight-100"><input type="checkbox" data-active-deck-folder-id="${escapeXml(folder.id)}" ${(deck.folderIds || []).includes(folder.id) ? 'checked' : ''} class="accent-starlight-300"><span>${escapeXml(folder.name)}</span></label>`).join('')}`;
    folderMembership.querySelectorAll('[data-active-deck-folder-id]').forEach(input => {
      input.addEventListener('change', () => {
        const folderId = input.dataset.activeDeckFolderId;
        deck.folderIds = input.checked
          ? Array.from(new Set([...(deck.folderIds || []), folderId]))
          : (deck.folderIds || []).filter(id => id !== folderId);
        saveAllStateToStorage();
        syncAllViews();
      });
    });
  }
  const activeZone = DECK_ZONES.find(zone => zone.id === state.activeDeckZone) || DECK_ZONES[0];
  state.activeDeckZone = activeZone.id;
  const activeZoneCards = getDeckZoneCards(deck);
  const zoneSelector = document.getElementById('activeDeckZoneSelect');
  if (zoneSelector) zoneSelector.value = activeZone.id;
  const totalCountBadge = document.getElementById('totalCardCountBadge');
  if (totalCountBadge) totalCountBadge.textContent = `${activeZoneCards.reduce((sum, c) => sum + c.quantity, 0)} ${activeZone.label}`;

  const gameCounts = {};
  activeZoneCards.forEach(c => {
    const g = (c.sourceGame || 'CUSTOM').toUpperCase();
    gameCounts[g] = (gameCounts[g] || 0) + c.quantity;
  });
  const pillsEl = document.getElementById('gameBreakdownPills');
  if (pillsEl) {
    pillsEl.innerHTML = Object.entries(gameCounts)
      .sort((a, b) => b - a)
      .map(([game, count]) => {
        const theme = getBadgeStyleForGame(game);
        return `<span style="${theme.pillStyle}" class="px-2 py-0.5 rounded-md border font-mono text-[11px] font-semibold">${count} ${escapeXml(game)}</span>`;
      }).join('');
  }

  const allTagsSet = new Set();
  activeZoneCards.forEach(c => (c.tags || []).forEach(t => allTagsSet.add(t)));
  const tagStrip = document.getElementById('deckTagFilterStrip');
  if (tagStrip) {
    if (allTagsSet.size > 0) {
      tagStrip.classList.remove('hidden');
      tagStrip.innerHTML = `
        <span class="text-sky-300 font-bold mr-1">Filter by Tag:</span>
        <button type="button" data-filter-tag="" class="px-2 py-0.5 rounded-md font-mono cursor-pointer ${state.activeTagFilter === '' ? 'bg-sky-400 text-abyss-950 font-bold' : 'bg-abyss-950 text-slate-300 border border-abyss-700'}">All</button>
        ${Array.from(allTagsSet).sort().map(t => `
          <button type="button" data-filter-tag="${escapeXml(t)}" class="px-2 py-0.5 rounded-md font-mono cursor-pointer ${state.activeTagFilter === t ? 'bg-sky-400 text-abyss-950 font-bold' : 'bg-abyss-950 text-sky-200 border border-sky-500/40'}">#${escapeXml(t)}</button>
        `).join('')}
      `;
      tagStrip.querySelectorAll('[data-filter-tag]').forEach(btn => {
        btn.addEventListener('click', () => {
          state.activeTagFilter = btn.dataset.filterTag;
          renderDeckWorkspace();
        });
      });
    } else {
      tagStrip.classList.add('hidden');
    }
  }

  if (activeZoneCards.length === 0) {
    canvas.innerHTML = `
      <div class="h-full min-h-[380px] flex flex-col items-center justify-center text-center max-w-md mx-auto px-4">
        <h3 class="font-display text-lg font-bold text-starlight-50 mb-1.5">${escapeXml(activeZone.label)} is Empty</h3>
        <p class="text-xs text-slate-300 leading-relaxed">
          Add cards from search or import a decklist. New cards go into the selected slot.
        </p>
      </div>
    `;
    return;
  }

  const filteredCards = state.activeTagFilter
    ? activeZoneCards.filter(c => Array.isArray(c.tags) && c.tags.includes(state.activeTagFilter))
    : activeZoneCards;

  const sortedCards = getSortedDeckCards(filteredCards);

  if (state.viewMode === 'grid') {
    canvas.innerHTML = `<div class="grid ${getGridColumnsClass()}">${sortedCards.map(buildSpoilerCardTile).join('')}</div>`;
  } else if (state.viewMode === 'stacks') {
    const groups = new Map();
    sortedCards.forEach(card => {
      let keys = [card.sourceGame];
      if (state.groupBy === 'tag') {
        keys = (card.tags && card.tags.length > 0) ? card.tags : ['Untagged'];
      } else if (state.groupBy === 'alpha') {
        keys = [(card.name || '#').toUpperCase()];
      } else if (state.groupBy === 'category') {
        keys = [card.category || 'Other'];
      } else if (state.groupBy === 'cost') {
        keys = [`Cost ${card.numericCost ?? 0}`];
      }
      keys.forEach(k => {
        if (!groups.has(k)) groups.set(k, []);
        groups.get(k).push(card);
      });
    });

    const sortedGroupEntries = Array.from(groups.entries()).sort((a, b) => a[0].localeCompare(b[0]));
    canvas.innerHTML = `
      <div class="space-y-6">
        ${sortedGroupEntries.map(([title, gCards]) => `
          <section class="bg-abyss-900/65 border border-abyss-700 rounded-2xl p-4">
            <div class="flex items-center gap-2.5 pb-3 mb-4 border-b border-abyss-700">
              <h3 class="font-display text-base font-bold text-starlight-100">${escapeXml(title)}</h3>
              <span class="px-2 py-0.5 rounded-full bg-abyss-800 text-starlight-300 font-mono text-xs font-semibold">${gCards.reduce((s, c) => s + c.quantity, 0)}</span>
            </div>
            <div class="grid ${getGridColumnsClass()}">${gCards.map(buildSpoilerCardTile).join('')}</div>
          </section>
        `).join('')}
      </div>
    `;
  } else {
    canvas.innerHTML = `
      <div class="bg-abyss-900/90 border border-abyss-700 rounded-2xl overflow-hidden shadow-xl">
        <table class="w-full text-left border-collapse">
          <thead>
            <tr class="border-b border-abyss-700 bg-abyss-950/70 text-[11px] uppercase tracking-wider text-starlight-200">
              <th class="py-3 px-4">Qty</th>
              <th class="py-3 px-3">Game</th>
              <th class="py-3 px-3">Card Name &amp; Selected Version</th>
              <th class="py-3 px-3">Custom Deck Tags</th>
              <th class="py-3 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-abyss-800 text-xs">
            ${sortedCards.map(card => {
              const ver = getActiveVersion(card, getPreferredVersionIdx(card, deck));
              const tags = card.tags || [];
              return `
                <tr class="hover:bg-abyss-850/90 transition">
                  <td class="py-2.5 px-4 font-mono font-bold text-starlight-300">${card.quantity}x</td>
                  <td class="py-2.5 px-3">${renderGameBadge(card.sourceGame, 'px-2 py-0.5 rounded font-mono text-[10px] font-extrabold')}</td>
                  <td class="py-2.5 px-3 cursor-pointer" data-inspect-deck-id="${escapeXml(card.id)}">
                    <div class="font-semibold text-starlight-50 hover:text-starlight-300">${escapeXml(card.name)}</div>
                    <div class="text-[10px] font-mono text-slate-400">${escapeXml(ver.label)}</div>
                  </td>
                  <td class="py-2.5 px-3">
                    <div class="flex flex-wrap items-center gap-1">
                      ${tags.map(t => `
                        <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-sky-500/20 border border-sky-400/40 text-sky-200 font-mono text-[10px]">
                          <button type="button" data-add-tag-to-list="${escapeXml(t)}" data-tag-source-card="${escapeXml(card.id)}" title="Apply #${escapeXml(t)} to the other visible cards" class="cursor-pointer">#${escapeXml(t)}</button>
                          <button type="button" data-del-tag-card="${escapeXml(card.id)}" data-del-tag-val="${escapeXml(t)}" class="hover:text-rose-300 cursor-pointer">×</button>
                        </span>
                      `).join('')}
                      <button type="button" data-quick-tag-card="${escapeXml(card.id)}" class="px-2 py-0.5 rounded bg-abyss-800 hover:bg-sky-500 hover:text-abyss-950 text-sky-300 font-mono text-[10px] cursor-pointer">+ Tag</button>
                    </div>
                  </td>
                  <td class="py-2.5 px-4 text-right">
                    <div class="inline-flex items-center gap-1">
                      <button type="button" data-dec-id="${escapeXml(card.id)}" class="w-6 h-6 rounded bg-abyss-800 hover:bg-rose-600 text-white font-bold cursor-pointer">-</button>
                      <button type="button" data-inc-id="${escapeXml(card.id)}" class="w-6 h-6 rounded bg-abyss-800 hover:bg-emerald-600 text-white font-bold cursor-pointer">+</button>
                    </div>
                  </td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  canvas.querySelectorAll('[data-inc-id]').forEach(btn => {
    btn.addEventListener('click', (e) => { e.stopPropagation(); updateCardQuantity(btn.dataset.incId, 1); });
  });
  canvas.querySelectorAll('[data-dec-id]').forEach(btn => {
    btn.addEventListener('click', (e) => { e.stopPropagation(); updateCardQuantity(btn.dataset.decId, -1); });
  });
  canvas.querySelectorAll('[data-toggle-exemplar-id]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const currentDeck = getActiveDeck();
      if (!currentDeck) return;
      const card = getDeckZoneCards(currentDeck).find(entry => entry.id === btn.dataset.toggleExemplarId);
      if (!card) return;
      toggleDeckExemplarFeature(currentDeck, card);
      saveAllStateToStorage();
      syncAllViews();
    });
  });
  canvas.querySelectorAll('[data-toggle-sample-id]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const currentDeck = getActiveDeck();
      if (!currentDeck) return;
      const card = getDeckZoneCards(currentDeck).find(entry => entry.id === btn.dataset.toggleSampleId);
      if (!card || !toggleDeckSampleFeature(currentDeck, card)) return;
      saveAllStateToStorage();
      syncAllViews();
    });
  });
  canvas.querySelectorAll('[data-inspect-deck-id]').forEach(el => {
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      const card = getDeckZoneCards(getActiveDeck()).find(c => c.id === el.dataset.inspectDeckId);
      if (card) openCardInspector(card, getActiveDeck());
    });
  });
  canvas.querySelectorAll('[data-del-tag-card]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      removeTagFromDeckCard(btn.dataset.delTagCard, btn.dataset.delTagVal);
    });
  });
  canvas.querySelectorAll('[data-quick-tag-card]').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const tag = await showCustomDialog({ title: 'Add Custom Tag to Card', defaultValue: '', confirmText: 'Add Tag' });
      if (tag) addTagToDeckCard(btn.dataset.quickTagCard, tag);
    });
  });
  canvas.querySelectorAll('[data-add-tag-to-list]').forEach(btn => {
    btn.addEventListener('click', event => {
      event.stopPropagation();
      const targets = sortedCards.filter(card => card.id !== btn.dataset.tagSourceCard);
      applyTagToVisibleDeckCards(btn.dataset.addTagToList, targets);
    });
  });
}

function syncAllViews() {
  state.decks.forEach(deck => (deck.cards || []).forEach(applyCustomVersionsToCard));
  state.bookmarkedCards.forEach(applyCustomVersionsToCard);
  state.customCardPool.forEach(applyCustomVersionsToCard);
  state.searchResults.forEach(applyCustomVersionsToCard);
  renderDeckSelector();
  renderFormatSelectorAndAudit();
  renderDeckWorkspace();
  renderDeckVault();
  renderFormatsStudio();
  renderBookmarksView();
  if (state.searchResults.length && document.getElementById('searchResultsGrid')) renderSearchResults();
  refreshHomeCollage();
}

function renderBookmarksView() {
  const badge = document.getElementById('sidebarBookmarkCountBadge');
  const emptyMsg = document.getElementById('bookmarksEmptyMsg');
  const grid = document.getElementById('bookmarksGrid');
  if (!badge || !emptyMsg || !grid) return;

  badge.textContent = String(state.bookmarkedCards.length);
  if (state.bookmarkedCards.length === 0) {
    emptyMsg.classList.remove('hidden');
    grid.innerHTML = '';
    return;
  }

  emptyMsg.classList.add('hidden');
  grid.innerHTML = state.bookmarkedCards.map((card, idx) => {
    return `
      <div class="group relative bg-transparent border border-starlight-300/40 hover:border-starlight-300 rounded-xl overflow-hidden flex flex-col shadow-md transition">
        <div class="relative tcg-aspect w-full bg-transparent overflow-hidden cursor-pointer" data-inspect-bookmark-idx="${idx}">
          ${renderCardVisualHtml(card)}
          ${renderGameBadge(card.sourceGame, 'absolute top-1.5 left-1.5 z-10 px-2 py-0.5 rounded text-[10px] font-mono font-extrabold shadow')}
          <button type="button" data-unbookmark-idx="${idx}" title="Remove Bookmark" class="absolute top-1.5 right-1.5 z-10 w-7 h-7 rounded-lg bg-abyss-950/90 hover:bg-rose-600 border border-starlight-300 text-starlight-300 hover:text-white font-bold text-sm flex items-center justify-center shadow transition cursor-pointer">
            ★
          </button>
          <div class="absolute inset-x-0 bottom-0 p-1.5 bg-abyss-950/90 opacity-0 group-hover:opacity-100 transition flex items-center gap-1">
            <button type="button" data-add-bookmark-idx="${idx}" class="flex-1 py-1 rounded bg-starlight-300 text-abyss-950 font-bold text-[11px] cursor-pointer">+ Add to Deck</button>
          </div>
        </div>
        <div class="p-2 flex items-center justify-between gap-1 bg-abyss-900">
          <span class="text-[11px] font-semibold text-starlight-50 truncate">${escapeXml(card.name)}</span>
          <button type="button" data-add-bookmark-idx="${idx}" title="Add to Active Deck" class="shrink-0 w-6 h-6 rounded-md bg-abyss-800 hover:bg-starlight-300 hover:text-abyss-950 text-starlight-300 font-bold text-xs flex items-center justify-center cursor-pointer">+</button>
        </div>
      </div>
    `;
  }).join('');

  grid.querySelectorAll('[data-inspect-bookmark-idx]').forEach(el => {
    el.addEventListener('click', () => {
      const card = state.bookmarkedCards[Number(el.dataset.inspectBookmarkIdx)];
      if (card) openCardInspector(card);
    });
  });
  grid.querySelectorAll('[data-unbookmark-idx]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const card = state.bookmarkedCards[Number(btn.dataset.unbookmarkIdx)];
      if (card) {
        toggleCardBookmark(card);
        if (state.searchResults.length > 0) renderSearchResults();
        showToast(`Removed bookmark for ${card.name}`, 'info');
      }
    });
  });
  grid.querySelectorAll('[data-add-bookmark-idx]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const card = state.bookmarkedCards[Number(btn.dataset.addBookmarkIdx)];
      if (card) {
        addCardToDeck(card, 1);
        showToast(`Added ${card.name} [${card.sourceGame}] to deck`, 'success');
      }
    });
  });
}

Object.assign(window, {
  buildInitialDeckslots,
  getUserDeckStorageKey,
  loadDeckStateFromStorage,
  normalizeFormat,
  buildDefaultFormats,
  withBuiltInFormats,
  saveLocalCacheOnly,
  saveAllStateToStorage,
  loadAllStateFromStorage,
  getActiveDeck,
  getActiveFormat,
  getArchiveCards,
  getArchiveCardCount,
  computeSingleCardEntryPoints,
  getCardFormatViolations,
  evaluateDeckAgainstFormat,
  setDeckOrientationRole,
  copyOrientationPalette,
  readOrientationPalette,
  pasteOrientationPaletteIntoDeck,
  renderDeckOrientationRolesAndMetrics,
  renderFormatPointsList,
  renderFormatsStudio,
  addCardToDeck,
  updateCardQuantity,
  removeCardCompletely,
  removeOneCardFromZone,
  moveDeckCardToZone,
  addTagToDeckCard,
  applyTagToVisibleDeckCards,
  removeTagFromDeckCard,
  drawSampleOpeningHand,
  renderDeckSelector,
  renderFormatSelectorAndAudit,
  getSortedDeckCards,
  getGridColumnsClass,
  buildSpoilerCardTile,
  renderDeckWorkspace,
  syncAllViews,
  renderBookmarksView
});
