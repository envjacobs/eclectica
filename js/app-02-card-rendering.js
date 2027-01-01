'use strict';

// =========================================================================
// 7. UTILITIES, STICKY VERSION PREFERENCE, & SVG CARD FRAME RENDERER
// =========================================================================
function showToast(message, type = 'info') {
  const container = document.getElementById('toastContainer');
  if (!container) return;
  const toast = document.createElement('div');
  const colors = {
    info: 'bg-abyss-850 border-abyss-600 text-starlight-50',
    success: 'bg-abyss-850 border-emerald-500/60 text-emerald-300',
    error: 'bg-abyss-850 border-rose-500/60 text-rose-300',
    gold: 'bg-abyss-850 border-starlight-300/60 text-starlight-200'
  };
  toast.className = `pointer-events-auto px-4 py-2.5 rounded-xl border shadow-xl text-xs font-medium flex items-center gap-2 transition-all duration-300 ${colors[type] || colors.info}`;
  toast.textContent = message;
  container.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(8px)';
    setTimeout(() => toast.remove(), 300);
  }, 3000);
}

function escapeXml(unsafe) {
  return String(unsafe || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function getBadgeStyleForGame(gameCode) {
  const upper = (gameCode || 'CUSTOM').toUpperCase();
  const found = ALL_SUPPORTED_GAMES.find(g => g.id === upper);
  if (found) return found;
  return {
    id: upper,
    label: upper,
    fullName: upper,
    badgeStyle: 'background:#059669;color:#ffffff;border-color:#6ee7b7;',
    pillStyle: 'background:rgba(5,150,105,0.22);color:#a7f3d0;border-color:rgba(52,211,153,0.45);',
    accentHex: '#10b981',
    isDigitalOnly: false,
    logoUrl: ''
  };
}

function renderGameLogo(gameCode, classes = 'h-3 w-3') {
  const game = getBadgeStyleForGame(gameCode);
  return game.logoUrl
    ? `<img src="${escapeXml(game.logoUrl)}" alt="" aria-hidden="true" class="${classes} shrink-0 rounded-sm bg-white/90 p-px object-contain" onerror="this.remove()" />`
    : '';
}

function renderGameBadge(gameCode, classes = '') {
  const game = getBadgeStyleForGame(gameCode);
  const logo = renderGameLogo(game.id);
  return `<span title="${escapeXml(game.fullName)}" style="${game.badgeStyle}" class="${classes} inline-flex items-center gap-1 border">${logo}${escapeXml(gameCode)}</span>`;
}

function getStartingDeckFractionPercent(gameCode, cardCount = 1) {
  const startingDeckSize = Number(ALL_SUPPORTED_GAMES.find(game => game.id === gameCode)?.startingDeckSize);
  const count = Number(cardCount);
  return Number.isFinite(startingDeckSize) && startingDeckSize > 0 && Number.isFinite(count)
    ? (count / startingDeckSize) * 100
    : null;
}

function formatOrientationShortLabel(key) {
  const str = String(key || '');
  const sep = str.indexOf('::');
  if (sep < 0) return str;
  const gameId = str.slice(0, sep);
  const name = str.slice(sep + 2);
  return `${gameId}: ${name}`;
}

function buildCardMetametronicHudHtml(card, deck = null) {
  if (!card || typeof extractCardMetametronicProfile !== 'function') return '';
  const profile = extractCardMetametronicProfile(card);
  const gestalt = typeof createEffectGestalt === 'function' ? createEffectGestalt(card) : null;
  const activeDeck = deck || (typeof getActiveDeck === 'function' ? getActiveDeck() : null);
  const selected = typeof getDeckSelectedOrientations === 'function' && activeDeck
    ? getDeckSelectedOrientations(activeDeck)
    : { primary: [], secondary: [], all: [] };
  const access = typeof evaluateOrientationUnionAccessibility === 'function' && selected.all.length > 0
    ? evaluateOrientationUnionAccessibility(selected.all)
    : null;
  const accessibleSet = new Set((access?.accessible || []).map(o => o.key));

  const renderChipList = (keys, emptyText, toneClass) => {
    if (!Array.isArray(keys) || keys.length === 0) {
      return `<span class="text-[10px] text-slate-400 italic">${escapeXml(emptyText)}</span>`;
    }
    return keys.map(k => {
      const covered = selected.all.length > 0 ? accessibleSet.has(k) : null;
      const statusSuffix = covered === null ? '' : (covered ? ' ✓' : ' ✕');
      return `<span class="inline-flex items-center px-1.5 py-0.5 rounded border text-[10px] font-mono ${toneClass}">${escapeXml(formatOrientationShortLabel(k))}${statusSuffix}</span>`;
    }).join(' ');
  };

  let taxHtml = '';
  if (card.sourceGame === 'SWU' && profile.ambimetronic.length > 0 && selected.all.length > 0) {
    const unpermitted = profile.ambimetronic.filter(k => !accessibleSet.has(k));
    if (unpermitted.length > 0) {
      taxHtml = `<div class="text-[10px] font-mono text-amber-300 mt-1">Native Aspect Surcharge: +${unpermitted.length * 2} Metrons (${unpermitted.length} unpermitted)</div>`;
    }
  }

  return `
    <div class="space-y-1.5 text-xs">
      <div class="flex flex-wrap items-center gap-1">
        <span class="text-[10px] font-bold uppercase tracking-wider text-sky-300 w-28 shrink-0">Isometronic:</span>
        <div class="flex flex-wrap gap-1">${renderChipList(profile.isometronic, 'None (unparticularized or 0)', 'bg-sky-950/60 border-sky-500/40 text-sky-200')}</div>
      </div>
      <div class="flex flex-wrap items-center gap-1">
        <span class="text-[10px] font-bold uppercase tracking-wider text-purple-300 w-28 shrink-0">Nonisometronic:</span>
        <div class="flex flex-wrap gap-1">${renderChipList(profile.nonisometronic, 'None (open permission)', 'bg-purple-950/60 border-purple-500/40 text-purple-200')}</div>
      </div>
      ${profile.ambimetronic.length > 0 ? `
        <div class="flex flex-wrap items-center gap-1">
          <span class="text-[10px] font-bold uppercase tracking-wider text-amber-300 w-28 shrink-0">Ambimetronic:</span>
          <div class="flex flex-wrap gap-1">${renderChipList(profile.ambimetronic, 'None', 'bg-amber-950/60 border-amber-500/40 text-amber-200')}</div>
        </div>
      ` : ''}
      ${taxHtml}
      ${gestalt ? `<div class="text-[10px] font-mono text-slate-400">Effect-Gestalt Bundle: ${gestalt.gestalts.length} immutable clause(s)</div>` : ''}
    </div>
  `;
}

function buildCardAccessibilityBadgeHtml(card) {
  if (!card || typeof extractCardMetametronicProfile !== 'function') return '';
  const profile = extractCardMetametronicProfile(card);
  const parts = [];
  if (profile.isometronic.length > 0) parts.push(`ISO:${profile.isometronic.length}`);
  if (profile.nonisometronic.length > 0) parts.push(`NON:${profile.nonisometronic.length}`);
  if (profile.ambimetronic.length > 0) parts.push(`AMB:${profile.ambimetronic.length}`);
  if (parts.length === 0) return '';
  return `<span class="px-1.5 py-0.5 rounded bg-abyss-950/90 border border-sky-400/50 text-sky-200 font-mono text-[9px] font-bold shadow" title="Metametronic Requirements (${parts.join(' · ')})">${escapeXml(parts.join('·'))}</span>`;
}

function getCardPreferenceKey(card) {
  if (!card) return 'CUSTOM::unknown';
  return `${(card.sourceGame || 'CUSTOM').toUpperCase()}::${(card.name || '').trim().toLowerCase()}`;
}

function getPreferredVersionIdx(card, deckOverride = null) {
  if (!card) return 0;
  const targetDeck = deckOverride;
  const key = getCardPreferenceKey(card);
  const saved = state.preferredVersions?.[key];
  const storedKey = typeof saved === 'string' ? saved : getVersionPreferenceKey(saved);
  let savedVersion = saved && typeof saved === 'object' ? saved : null;
  if (!savedVersion && storedKey && !(card.versions || []).some(version => getVersionPreferenceKey(version) === storedKey)) {
    const savedCards = [
      ...state.decks.flatMap(deck => deck.cards || []),
      ...state.bookmarkedCards,
      ...state.customCardPool,
      ...state.searchResults,
      ...state.homeCollageCards
    ];
    savedVersion = savedCards
      .filter(candidate => getCardPreferenceKey(candidate) === key)
      .flatMap(candidate => candidate.versions || [])
      .find(version => getVersionPreferenceKey(version) === storedKey);
  }
  if (savedVersion) {
    if (!Array.isArray(card.versions)) card.versions = [];
    if (!card.versions.some(version => getVersionPreferenceKey(version) === getVersionPreferenceKey(savedVersion))) {
      card.versions.push({ ...savedVersion });
    }
  }
  const deckVersion = targetDeck?.deckPreferredVersions?.[key];
  if (deckVersion && typeof deckVersion === 'object') {
    if (!Array.isArray(card.versions)) card.versions = [];
    if (!card.versions.some(version => getVersionPreferenceKey(version) === getVersionPreferenceKey(deckVersion))) {
      card.versions.push({ ...deckVersion });
    }
  }
  const versions = Array.isArray(card.versions) ? card.versions : [];
  const maxIdx = Math.max(0, versions.length - 1);
  const resolveIndex = stored => {
    if (typeof stored === 'string' || (stored && typeof stored === 'object')) {
      const preferenceKey = typeof stored === 'string' ? stored : getVersionPreferenceKey(stored);
      const found = versions.findIndex(version => getVersionPreferenceKey(version) === preferenceKey);
      return found >= 0 ? found : 0;
    }
    return Math.min(maxIdx, Math.max(0, Number(stored) || 0));
  };

  if (targetDeck && targetDeck.deckPreferredVersions && targetDeck.deckPreferredVersions[key] !== undefined) {
    return resolveIndex(targetDeck.deckPreferredVersions[key]);
  }

  if (saved !== undefined && saved !== null) {
    return resolveIndex(saved);
  }
  return Math.min(maxIdx, Math.max(0, Number(card.selectedVersionIdx) || 0));
}

function getVersionPreferenceKey(version) {
  if (!version) return '';
  const key = version.id || (version.setInfo || version.label
    ? `${version.setInfo || ''}::${version.label || ''}`
    : version.imageUrl);
  return String(key || '');
}

function applyCustomVersionsToCard(card) {
  if (!card) return card;
  const customVersions = state.customCardVersions?.[getCardPreferenceKey(card)];
  if (!Array.isArray(customVersions) || customVersions.length === 0) return card;
  if (!Array.isArray(card.versions) || card.versions.length === 0) {
    card.versions = [{
      label: `1st: Original Printing (${card.originalYear || ''})`,
      year: card.originalYear,
      imageUrl: card.imageUrl || ''
    }];
  }
  customVersions.forEach(version => {
    if (version && version.id && !card.versions.some(existing => existing.id === version.id)) {
      card.versions.push({ ...version });
    }
  });
  return card;
}

async function optimizeCustomVersionImage(file) {
  if (!file || !file.type.startsWith('image/')) {
    throw new Error('Choose a valid image file.');
  }
  if (file.size > 20 * 1024 * 1024) {
    throw new Error('Choose an image smaller than 20 MB.');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const image = new Image();
    await new Promise((resolve, reject) => {
      image.onload = resolve;
      image.onerror = () => reject(new Error('The selected image could not be opened.'));
      image.src = objectUrl;
    });
    const scale = Math.min(1, 1200 / image.naturalWidth, 1680 / image.naturalHeight);
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Image optimization is unavailable in this browser.');
    context.drawImage(image, 0, 0, canvas.width, canvas.height);

    let imageUrl = canvas.toDataURL('image/webp', 0.82);
    if (!imageUrl.startsWith('data:image/webp')) {
      imageUrl = canvas.toDataURL('image/jpeg', 0.82);
    }
    if (imageUrl.length > 900000) {
      throw new Error('The optimized image is still too large. Choose a smaller image.');
    }
    return imageUrl;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

function ensurePreferredVersionAvailable(targetCard, sourceCard, preferenceKey) {
  const sourceVersion = (sourceCard?.versions || []).find(version => getVersionPreferenceKey(version) === preferenceKey);
  if (!sourceVersion || !targetCard) return;
  if (!Array.isArray(targetCard.versions)) targetCard.versions = [];
  if (targetCard.versions.some(version => getVersionPreferenceKey(version) === preferenceKey)) return;
  if (targetCard.versions.length === 0 && sourceCard.versions[0] !== sourceVersion) {
    targetCard.versions.push(sourceCard.versions[0]);
  }
  targetCard.versions.push(sourceVersion);
}

function setDeckSpecificPreferredVersion(card, versionIdx) {
  if (state.sharedViewData || !card) return;
  const deck = getActiveDeck();
  if (!deck) return;
  const idx = Math.max(0, Number(versionIdx) || 0);
  const key = getCardPreferenceKey(card);
  const version = card.versions?.[idx];
  if (!version) return;
  const preferenceKey = getVersionPreferenceKey(version);
  if (!deck.deckPreferredVersions) deck.deckPreferredVersions = {};
  deck.deckPreferredVersions[key] = { ...version };

  (deck.cards || []).forEach(dc => {
    if (getCardPreferenceKey(dc) === key) {
      ensurePreferredVersionAvailable(dc, card, preferenceKey);
      dc.selectedVersionIdx = getPreferredVersionIdx(dc, deck);
    }
  });

  saveAllStateToStorage();
}

function clearDeckSpecificPreferredVersion(card) {
  if (state.sharedViewData || !card) return;
  const deck = getActiveDeck();
  if (!deck || !deck.deckPreferredVersions) return;
  const key = getCardPreferenceKey(card);
  delete deck.deckPreferredVersions[key];
  (deck.cards || []).forEach(dc => {
    if (getCardPreferenceKey(dc) === key) {
      dc.selectedVersionIdx = getPreferredVersionIdx(dc, { deckPreferredVersions: {} });
    }
  });
  saveAllStateToStorage();
}

function setPreferredVersionForCard(card, versionIdx) {
  if (!card) return;
  const idx = Math.max(0, Number(versionIdx) || 0);
  card.selectedVersionIdx = idx;
  const key = getCardPreferenceKey(card);
  const version = card.versions?.[idx];
  if (!version) return;
  state.preferredVersions[key] = { ...version };
  const preferenceKey = getVersionPreferenceKey(version);

  state.decks.forEach(deck => {
    const hasDeckOverride = deck.deckPreferredVersions && deck.deckPreferredVersions[key] !== undefined;
    (deck.cards || []).forEach(dc => {
      if (getCardPreferenceKey(dc) === key) {
        ensurePreferredVersionAvailable(dc, card, preferenceKey);
        if (!hasDeckOverride) {
          dc.selectedVersionIdx = getPreferredVersionIdx(dc, deck);
        }
      }
    });
  });
  state.searchResults.forEach(sc => {
    if (getCardPreferenceKey(sc) === key) {
      ensurePreferredVersionAvailable(sc, card, preferenceKey);
      sc.selectedVersionIdx = getPreferredVersionIdx(sc);
      if (!sc._searchPrintingSpecified) delete sc.searchVersionIdx;
    }
  });

  saveAllStateToStorage();
}

function isCardBookmarked(card) {
  if (!card) return false;
  const key = getCardPreferenceKey(card);
  return state.bookmarkedCards.some(b => getCardPreferenceKey(b) === key || b.id === card.id);
}

function toggleCardBookmark(card) {
  if (!card) return false;
  const key = getCardPreferenceKey(card);
  const existingIdx = state.bookmarkedCards.findIndex(b => getCardPreferenceKey(b) === key || b.id === card.id);
  if (existingIdx !== -1) {
    state.bookmarkedCards.splice(existingIdx, 1);
    saveAllStateToStorage();
    renderBookmarksView();
    return false;
  } else {
    const bookmark = JSON.parse(JSON.stringify(card));
    delete bookmark.searchVersionIdx;
    delete bookmark._searchPrintingSpecified;
    state.bookmarkedCards.unshift(bookmark);
    saveAllStateToStorage();
    renderBookmarksView();
    return true;
  }
}

function getActiveVersion(card, explicitVersionIdx = null) {
  if (!card) {
    return { label: '1st: Original Printing', setInfo: 'Original Printing', year: 2000, imageUrl: '' };
  }
  if (Array.isArray(card.versions) && card.versions.length > 0) {
    const idx = explicitVersionIdx === null
      ? getPreferredVersionIdx(card)
      : Math.min(card.versions.length - 1, Math.max(0, explicitVersionIdx));
    return card.versions[idx] || card.versions[0];
  }
  return {
    label: `1st: ${card.setInfo || 'Original Printing'}`,
    setInfo: card.setInfo || 'Original Printing',
    year: card.originalYear || 2000,
    imageUrl: card.imageUrl || ''
  };
}

function buildGeneratedCardSvg(card, activeVer, includeCardArt = false) {
  const game = (card?.sourceGame || 'CUSTOM').toUpperCase();
  const accent = getBadgeStyleForGame(game).accentHex || '#fde047';
  const name = escapeXml(card?.name || 'Unnamed Card');
  const typeLine = escapeXml(card?.typeLine || card?.category || 'Universal Card');
  const rawStats = includeCardArt
    ? card?.typeCode === 'Stratagem'
      ? [`E ${card.numericCost ?? 0}`, card.rarity].filter(Boolean).join(' · ')
      : [
        `E ${card?.numericCost ?? 0}`,
        `M ${card?.meleeAttack ?? card?.atkNum ?? '-'}`,
        `R ${card?.rangedAttack ?? '-'}`,
        `HP ${card?.defNum ?? '-'}`,
        `ARM ${card?.armour ?? '-'}`
      ].join(' · ')
    : card?.statsText || `Cost ${card?.numericCost ?? 0}`;
  const stats = escapeXml(rawStats);
  const verText = escapeXml(activeVer?.setInfo || '1st Printing');
  const artImageUrl = includeCardArt ? card?.artImageUrl || activeVer?.artImageUrl || activeVer?.imageUrl || '' : '';
  const rawRules = String(card?.rulesText || 'No rules text.');

  const words = rawRules.split(/\s+/);
  const lines = [];
  let cur = '';
  for (const w of words) {
    if ((cur + ' ' + w).trim().length > 34) {
      lines.push(cur.trim());
      cur = w;
    } else {
      cur += ' ' + w;
    }
    if (lines.length >= 6) break;
  }
  if (cur.trim() && lines.length < 6) lines.push(cur.trim());

  const textSpans = lines.map((line, i) => `<tspan x="24" dy="${i === 0 ? 0 : 16}">${escapeXml(line)}</tspan>`).join('');
  const uid = escapeXml(String(card?.id || Math.random()).replace(/[^a-zA-Z0-9]/g, ''));

  return `
    <svg viewBox="0 0 300 420" class="w-full h-full block select-none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="bg-${uid}" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#0f1933"/>
          <stop offset="100%" stop-color="#060b19"/>
        </linearGradient>
        <linearGradient id="art-${uid}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="${accent}" stop-opacity="0.58"/>
          <stop offset="100%" stop-color="#0a1124" stop-opacity="0.96"/>
        </linearGradient>
        <clipPath id="art-clip-${uid}">
          <rect x="14" y="56" width="272" height="172" rx="10"/>
        </clipPath>
      </defs>
      <rect x="2" y="2" width="296" height="416" rx="16" fill="url(#bg-${uid})" stroke="${accent}" stroke-width="4"/>
      <rect x="14" y="14" width="272" height="34" rx="8" fill="#060b19" stroke="${accent}" stroke-opacity="0.6"/>
      <text x="24" y="36" fill="#fefce8" font-family="Inter, sans-serif" font-size="13" font-weight="700">${name.slice(0, 21)}</text>
      <rect x="214" y="19" width="66" height="24" rx="6" fill="${accent}"/>
      <text x="247" y="35" text-anchor="middle" fill="#ffffff" font-family="JetBrains Mono, monospace" font-size="10" font-weight="700">${escapeXml(game.slice(0, 8))}</text>

      <rect x="14" y="56" width="272" height="172" rx="10" fill="url(#art-${uid})" stroke="#243766"/>
      <polygon points="150,78 196,142 150,206 104,142" fill="none" stroke="${accent}" stroke-opacity="0.7" stroke-width="2.5"/>
      <circle cx="150" cy="142" r="46" fill="none" stroke="${accent}" stroke-opacity="0.5" stroke-width="2" stroke-dasharray="6 4"/>
      <text x="150" y="140" text-anchor="middle" fill="#fefce8" font-family="Cinzel, serif" font-size="14" font-weight="700">${escapeXml(game)}</text>
      <text x="150" y="158" text-anchor="middle" fill="#fef9c3" font-family="JetBrains Mono, monospace" font-size="9.5" opacity="0.9">${verText.slice(0, 28)}</text>
      ${artImageUrl ? `<image href="${escapeXml(artImageUrl)}" x="14" y="56" width="272" height="172" preserveAspectRatio="xMidYMid meet" clip-path="url(#art-clip-${uid})"/>` : ''}

      <rect x="14" y="236" width="272" height="28" rx="7" fill="#0a1124" stroke="#243766"/>
      <text x="24" y="${includeCardArt ? 249 : 254}" fill="#fef9c3" font-family="Inter, sans-serif" font-size="${includeCardArt ? 9.5 : 11}" font-weight="600">${typeLine.slice(0, 35)}</text>
      ${includeCardArt ? `<text x="24" y="261" fill="#cbd5e1" font-family="Inter, sans-serif" font-size="8.5">${escapeXml([card?.faction, card?.army].filter(Boolean).join(' · ') || 'Neutral')}</text>` : ''}

      <rect x="14" y="272" width="272" height="106" rx="8" fill="#060b19" stroke="#18264a"/>
      <text x="24" y="293" fill="#f8fafc" font-family="Inter, sans-serif" font-size="11.5">${textSpans}</text>

      <rect x="14" y="385" width="272" height="23" rx="7" fill="#0f1933" stroke="${accent}" stroke-opacity="0.65"/>
      <text x="150" y="400" text-anchor="middle" fill="#fde047" font-family="JetBrains Mono, monospace" font-size="${includeCardArt ? 9 : 10.5}" font-weight="700">${stats.slice(0, includeCardArt ? 46 : 34)}</text>
    </svg>
  `;
}

// Visible [left, top, right, bottom] fractions of hearthstonejson renders, measured per
// card kind. The host sends no CORS header, so these cannot be probed in the browser.
const HEARTHSTONE_CROPS = {
  minion: [0.037, 0.084, 0.918, 0.894],
  'minion-legendary': [0.039, 0.048, 0.934, 0.893],
  spell: [0.061, 0.098, 0.896, 0.879],
  'spell-legendary': [0.061, 0.088, 0.996, 0.879],
  weapon: [0.070, 0.095, 0.936, 0.887],
  'weapon-legendary': [0.070, 0.057, 0.936, 0.887],
  hero: [0.070, 0.090, 0.951, 0.940],
  location: [0.055, 0.021, 0.955, 0.888]
};

// Same measurements for the Blizzard-hosted fallback images, which are padded
// differently at each of the two widths that host serves and also lack CORS.
const HEARTHSTONE_BLIZZARD_CROPS = {
  404: {
    minion: [0.040, 0.061, 0.886, 0.918],
    'minion-legendary': [0.040, 0.022, 0.906, 0.918],
    spell: [0.057, 0.073, 0.869, 0.905],
    'spell-legendary': [0.062, 0.066, 0.963, 0.905],
    weapon: [0.040, 0.073, 0.906, 0.910],
    'weapon-legendary': [0.069, 0.032, 0.906, 0.910],
    hero: [0.025, 0, 0.975, 1],
    location: [0.025, 0, 0.975, 1]
  },
  375: {
    minion: [0, 0.050, 0.920, 0.986],
    'minion-legendary': [0, 0.023, 0.936, 0.986],
    spell: [0.024, 0.069, 0.896, 0.977],
    'spell-legendary': [0.024, 0.069, 1, 0.977],
    hero: [0.016, 0, 0.965, 1]
  }
};

function getHearthstoneCrop(hostname, width, key) {
  let crops = null;
  if (hostname === 'art.hearthstonejson.com') crops = HEARTHSTONE_CROPS;
  if (hostname === 'd15f34w2p8l1cc.cloudfront.net') {
    crops = { ...HEARTHSTONE_BLIZZARD_CROPS[404], ...(width === 375 && HEARTHSTONE_BLIZZARD_CROPS[375]) };
  }
  return crops && (crops[key] || crops.minion);
}

function getHearthstoneCropKey(card) {
  const type = String(card?.typeLine || '').split('—')[0].match(/\b(spell|weapon|hero|location)\b/i)?.[1].toLowerCase() || 'minion';
  const legendaryKey = `${type}-legendary`;
  return String(card?.rarity || '').toLowerCase() === 'legendary' && HEARTHSTONE_CROPS[legendaryKey]
    ? legendaryKey
    : type;
}

const alphaFitBoundsCache = new Map();
const observedAlphaFitHosts = new WeakSet();
let alphaFitFallbackLogged = false;

function reportAlphaFitFallback(src, error) {
  if (alphaFitFallbackLogged) return;
  alphaFitFallbackLogged = true;
  console.warn('Card alpha-bound fitting is unavailable for this image; retaining contain sizing.', src, error || '');
}

const alphaFitResizeObserver = typeof ResizeObserver !== 'undefined'
  ? new ResizeObserver(entries => entries.forEach(entry => {
      const img = entry.target.querySelector('img[data-alpha-fit]');
      if (img) applyAlphaFitBounds(img);
    }))
  : null;

function observeAlphaFitHost(img) {
  const host = img.parentElement;
  if (host && alphaFitResizeObserver && !observedAlphaFitHosts.has(host)) {
    alphaFitResizeObserver.observe(host);
    observedAlphaFitHosts.add(host);
  }
}

function applyAlphaFitBounds(img) {
  if (!img?.naturalWidth || !img?.naturalHeight) return;
  const bounds = img._alphaFitBounds;
  const host = img.parentElement;
  if (!bounds || !host) return;
  const hostWidth = host.clientWidth;
  const hostHeight = host.clientHeight;
  if (!hostWidth || !hostHeight) return;

  const rotated = img.classList.contains('horizontal-card-rotated');
  const scale = rotated
    ? Math.min(hostWidth / bounds.height, hostHeight / bounds.width)
    : Math.min(hostWidth / bounds.width, hostHeight / bounds.height);
  const fittedWidth = img.naturalWidth * scale;
  const fittedHeight = img.naturalHeight * scale;
  img.style.position = 'absolute';
  img.style.maxWidth = 'none';
  img.style.maxHeight = 'none';
  img.style.width = `${fittedWidth}px`;
  img.style.height = `${fittedHeight}px`;
  if (rotated) {
    const contentCenterX = bounds.x + bounds.width / 2;
    const contentCenterY = bounds.y + bounds.height / 2;
    const rotatedOffsetX = (contentCenterY - img.naturalHeight / 2) * scale;
    const rotatedOffsetY = -(contentCenterX - img.naturalWidth / 2) * scale;
    img.style.left = `${hostWidth / 2 - rotatedOffsetX - fittedWidth / 2}px`;
    img.style.top = `${hostHeight / 2 - rotatedOffsetY - fittedHeight / 2}px`;
    img.style.transform = 'rotate(90deg)';
    img.style.transformOrigin = 'center center';
  } else {
    img.style.left = `${(hostWidth - bounds.width * scale) / 2 - bounds.x * scale}px`;
    img.style.top = `${(hostHeight - bounds.height * scale) / 2 - bounds.y * scale}px`;
    img.style.transform = '';
    img.style.transformOrigin = '';
  }
  img.classList.remove('object-contain');
}

function fitCardImageToAlpha(img) {
  if (!img?.naturalWidth || !img.naturalHeight) return;
  const src = img.currentSrc || img.src;
  if (!src || src.startsWith('data:image/svg+xml')) {
    img.classList.add('object-contain');
    return;
  }
  try {
    const crop = getHearthstoneCrop(new URL(src, window.location.href).hostname, img.naturalWidth, img.dataset.hearthstoneCrop);
    if (crop) {
      const [left, top, right, bottom] = crop;
      img._alphaFitBounds = {
        x: img.naturalWidth * left,
        y: img.naturalHeight * top,
        width: img.naturalWidth * (right - left),
        height: img.naturalHeight * (bottom - top)
      };
      img.dataset.alphaFit = 'true';
      applyAlphaFitBounds(img);
      observeAlphaFitHost(img);
      return;
    }
  } catch (e) {
    img.classList.add('object-contain');
    return;
  }
  const cachedBounds = alphaFitBoundsCache.get(src);
  if (cachedBounds) {
    img._alphaFitBounds = cachedBounds;
    img.dataset.alphaFit = 'true';
    applyAlphaFitBounds(img);
    observeAlphaFitHost(img);
    return;
  }
  if (alphaFitBoundsCache.has(src) || img.dataset.alphaFitPending === 'true') return;

  img.dataset.alphaFit = 'true';
  img.dataset.alphaFitPending = 'true';
  const probe = new Image();
  probe.crossOrigin = 'anonymous';
  probe.onload = () => {
    if ((img.currentSrc || img.src) !== src) return;
    try {
      const ratio = Math.min(1, 320 / Math.max(probe.naturalWidth, probe.naturalHeight));
      const width = Math.max(1, Math.round(probe.naturalWidth * ratio));
      const height = Math.max(1, Math.round(probe.naturalHeight * ratio));
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext('2d', { willReadFrequently: true });
      context.drawImage(probe, 0, 0, width, height);
      const pixels = context.getImageData(0, 0, width, height).data;
      let minX = width, minY = height, maxX = -1, maxY = -1;
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          if (pixels[(y * width + x) * 4 + 3] > 8) {
            minX = Math.min(minX, x);
            minY = Math.min(minY, y);
            maxX = Math.max(maxX, x);
            maxY = Math.max(maxY, y);
          }
        }
      }
      const bounds = maxX >= minX && maxY >= minY
        ? {
            x: minX / ratio,
            y: minY / ratio,
            width: (maxX - minX + 1) / ratio,
            height: (maxY - minY + 1) / ratio
          }
        : { x: 0, y: 0, width: probe.naturalWidth, height: probe.naturalHeight };
      alphaFitBoundsCache.set(src, bounds);
      img._alphaFitBounds = bounds;
      img.dataset.alphaFitPending = 'false';
      applyAlphaFitBounds(img);
    } catch (error) {
      alphaFitBoundsCache.set(src, null);
      img.dataset.alphaFitPending = 'false';
      img.classList.add('object-contain');
      reportAlphaFitFallback(src, error);
    }
  };
  probe.onerror = () => {
    if ((img.currentSrc || img.src) !== src) return;
    alphaFitBoundsCache.set(src, null);
    img.dataset.alphaFitPending = 'false';
    img.classList.add('object-contain');
    reportAlphaFitFallback(src, new Error('The image could not be loaded for alpha-bound detection.'));
  };
  probe.src = src;

  observeAlphaFitHost(img);
}
window.fitCardImageToAlpha = fitCardImageToAlpha;

async function handleCardImageError(img) {
  const failedUrl = img.src;
  let alternatives = JSON.parse(img.dataset.alternativeImages || '[]');
  if (img.dataset.hearthstonePrintings && !img.dataset.hearthstoneLookupAttempted) {
    img.dataset.hearthstoneLookupAttempted = 'true';
    try {
      const printings = JSON.parse(img.dataset.hearthstonePrintings);
      const official = await window.getHearthstoneOfficialImageCandidates(printings);
      alternatives = [...official, ...alternatives];
    } catch (error) {
      console.warn('Hearthstone alternate image lookup failed:', error);
    }
  }
  const next = alternatives.shift();
  if (next) {
    img.dataset.alternativeImages = JSON.stringify(alternatives);
    if (next.alternate) {
      let notice = img.parentElement.querySelector('[data-alternative-printing]');
      if (!notice) {
        notice = document.createElement('span');
        notice.dataset.alternativePrinting = 'true';
        notice.className = 'absolute bottom-0 inset-x-0 z-10 bg-abyss-950 text-amber-200 text-center text-[10px]';
        img.parentElement.appendChild(notice);
      }
      notice.textContent = `Alternative printing: ${next.label}`;
      img.title = `Selected image unavailable; showing ${next.label}`;
    }
    console.warn('Card image unavailable; trying another image:', failedUrl, next.url);
    img.style.cssText = '';
    img._alphaFitBounds = null;
    img.dataset.alphaFitPending = '';
    img.src = next.url;
    return;
  }
  console.warn('Card image unavailable:', failedUrl);
  img.onerror = null;
  img.parentElement.querySelector('[data-alternative-printing]')?.remove();
  img.classList.remove('horizontal-card-rotated');
  img.style.cssText = '';
  img._alphaFitBounds = null;
  img.dataset.alphaFit = '';
  img.dataset.alphaFitPending = '';
  img.src = img.dataset.fallbackImage;
  if (img.dataset.imageGame === 'HS' || img.dataset.imageGame === 'CONQUEST') {
    const notice = document.createElement('span');
    notice.className = 'absolute bottom-0 inset-x-0 z-10 bg-abyss-950 text-amber-200 text-center text-[10px]';
    notice.textContent = 'Image unavailable';
    notice.setAttribute('role', 'status');
    img.parentElement.appendChild(notice);
    img.title = 'Card image unavailable; showing a generated placeholder.';
  }
}
window.handleCardImageError = handleCardImageError;

function handleWarpforgeImageError(img) {
  const fallbackUrl = img.dataset.fallbackSrc;
  if (fallbackUrl && img.getAttribute('src') !== fallbackUrl) {
    img.dataset.fallbackSrc = '';
    img.src = fallbackUrl;
    return;
  }
  img.style.display = 'none';
  const placeholder = img.parentElement?.querySelector('[data-warpforge-art-fallback]');
  if (placeholder) placeholder.style.display = 'flex';
}
window.handleWarpforgeImageError = handleWarpforgeImageError;

const WARPFORGE_CARD_LAYOUTS = {
  Aeldari: {
    textTop: '51.8%', stratagemTextTop: '61%', textLeft: '8%', textRight: '6.5%',
    melee: { left: '2.2%', bottom: '8.5%', width: '15%' },
    ranged: { left: '14.2%', bottom: '1.6%', width: '15%' },
    health: { right: '2.5%', bottom: '4%', width: '20%' },
    armour: { right: '2.5%', bottom: '13.2%', width: '15%' },
    typeBottom: '7.6%', rarityLeft: '44.5%'
  },
  'Chaos Space Marines': {
    textTop: '55.2%', stratagemTextTop: '58.6%', textLeft: '8%', textRight: '13%',
    melee: { left: '1.5%', bottom: '9.1%', width: '15%' },
    ranged: { left: '13.2%', bottom: '2.2%', width: '14%' },
    health: { right: '7.5%', bottom: '4.1%', width: '20.5%' },
    armour: { right: '2.5%', bottom: '13.8%', width: '15%' },
    typeBottom: '7.9%', rarityLeft: '41.5%'
  },
  Tyranids: {
    textTop: '54.8%', stratagemTextTop: '59.2%', textLeft: '5%', textRight: '8.5%',
    melee: { left: '2%', bottom: '8.2%', width: '15%' },
    ranged: { left: '14%', bottom: '1.1%', width: '15%' },
    health: { right: '3.5%', bottom: '3%', width: '20%' },
    armour: { right: '2.5%', bottom: '13.7%', width: '15%' },
    typeBottom: '7.2%', rarityLeft: '43.8%'
  },
  Necrons: {
    textTop: '53%', stratagemTextTop: '60.3%', textLeft: '6.5%', textRight: '6.5%',
    melee: { left: '2%', bottom: '8.3%', width: '15%' },
    ranged: { left: '19.2%', bottom: '1.1%', width: '15%' },
    health: { right: '3%', bottom: '3%', width: '20%' },
    armour: { right: '2.5%', bottom: '13.2%', width: '15%' },
    typeBottom: '7.3%', rarityLeft: '44.5%'
  },
  Orks: {
    textTop: '57.5%', stratagemTextTop: '60.9%', textLeft: '7%', textRight: '9.5%',
    melee: { left: '2%', bottom: '8.2%', width: '14%' },
    ranged: { left: '14%', bottom: '1%', width: '14%' },
    health: { right: '5%', bottom: '2.9%', width: '20%' },
    armour: { right: '2.5%', bottom: '13.1%', width: '15%' },
    typeBottom: '6.9%', rarityLeft: '43%'
  },
  'Space Marines': {
    textTop: '57.9%', stratagemTextTop: '62.1%', textLeft: '10%', textRight: '8.5%',
    melee: { left: '1.7%', bottom: '8.2%', width: '15%' },
    ranged: { left: '14.2%', bottom: '1.1%', width: '15%' },
    health: { right: '3%', bottom: '3.3%', width: '20%' },
    armour: { right: '2.5%', bottom: '13.2%', width: '15%' },
    typeBottom: '7.2%', rarityLeft: '44.5%'
  },
  Tau: {
    textTop: '48.6%', stratagemTextTop: '59.8%', textLeft: '11%', textRight: '11%',
    melee: { left: '5.7%', bottom: '8.4%', width: '14.3%' },
    ranged: { left: '16.5%', bottom: '1.1%', width: '14.3%' },
    health: { right: '6%', bottom: '3.4%', width: '19%' },
    armour: { right: '2.5%', bottom: '13.2%', width: '14.3%' },
    typeBottom: '7.5%', rarityLeft: '44.8%'
  },
  Sororitas: {
    textTop: '46.3%', stratagemTextTop: '58.7%', textLeft: '11%', textRight: '11%',
    melee: { left: '5.7%', bottom: '8.4%', width: '14.3%' },
    ranged: { left: '16.5%', bottom: '1.1%', width: '14.3%' },
    health: { right: '7%', bottom: '3.4%', width: '19%' },
    armour: { right: '2.5%', bottom: '13.2%', width: '14.3%' },
    typeBottom: '7.5%', rarityLeft: '44.5%'
  }
};

function renderWarpforgeInlineText(value) {
  return escapeXml(String(value || '')).replace(/\{([a-z0-9_-]+)\}/gi, (token, traitName) => {
    const iconName = traitName.toLowerCase();
    const iconUrl = `https://warpforge-deck.com/img/traits/trait_icon_${encodeURIComponent(iconName)}.png`;
    return `<img src="${iconUrl}" alt="${escapeXml(iconName)}" draggable="false" referrerpolicy="no-referrer" onerror="this.style.display='none'" style="display:inline-block;width:1.1em;height:1.1em;object-fit:contain;vertical-align:-0.2em">`;
  });
}

function getWarpforgeRulesText(card) {
  const titleCase = value => String(value || '').replace(/^./, letter => letter.toUpperCase());
  const expandTokens = value => String(value || '').replace(/\{([a-z0-9_-]+)\}/gi, (token, name) => titleCase(name));
  const traitLines = (card.traitDetails || [])
    .filter(trait => trait?.name)
    .map(trait => {
      const label = [titleCase(trait.name), trait.value].filter(Boolean).join(' ');
      return trait.text ? `${label}: ${expandTokens(trait.text)}` : label;
    });
  const description = /^(No rules text available\.|Warhammer 40,000: Warpforge card\.)$/.test(card.rulesText || '')
    ? ''
    : expandTokens(card.rulesText);
  return [...traitLines, description].filter(Boolean).join('\n') || 'No rules text available.';
}

function buildWarpforgeCardHtml(card, activeVer) {
  const artImageUrl = card.artImageUrl || activeVer?.artImageUrl || activeVer?.imageUrl || '';
  const fallbackImageUrl = card.artFallbackImageUrl || '';
  const frameUrl = card.officialCardFrameUrl || '';
  const rarityIconUrl = card.rarityId
    ? `https://warpforge-deck.com/img/rarity/${card.rarityId}.png`
    : '';
  const name = escapeXml(card.name || 'Unnamed Card');
  const rules = card.rulesText === 'No rules text available.' ? '' : String(card.rulesText || '');
  const cost = Number(card.numericCost);
  const showCost = card.hasPrintedCost !== false && Number.isFinite(cost) && cost >= 0;
  const isStratagem = card.typeCode === 'Stratagem';
  const layout = WARPFORGE_CARD_LAYOUTS[card.faction] || WARPFORGE_CARD_LAYOUTS['Space Marines'];
  const textTop = isStratagem ? layout.stratagemTextTop : layout.textTop;
  const textMaxHeight = `${Math.max(12, 89 - Number.parseFloat(textTop))}%`;
  const traitDetails = Array.isArray(card.traitDetails) ? card.traitDetails : [];
  const traitRows = traitDetails.map(trait => {
    const traitName = String(trait.name || '').trim();
    if (!traitName) return '';
    const iconUrl = `https://warpforge-deck.com/img/traits/trait_icon_${encodeURIComponent(traitName.toLowerCase())}.png`;
    const label = `${traitName.charAt(0).toUpperCase()}${traitName.slice(1)}${trait.value ? ` ${trait.value}` : ''}`;
    const traitText = trait.text ? `<span>${renderWarpforgeInlineText(trait.text)}</span>` : '';
    return `<span style="display:inline-flex;align-items:center;justify-content:center;gap:0.15em;max-width:100%;"><img src="${iconUrl}" alt="" draggable="false" referrerpolicy="no-referrer" onerror="this.style.display='none'" style="width:1.5em;height:1.5em;object-fit:contain;flex:0 0 auto"><span>${renderWarpforgeInlineText(label)}${traitText ? `<br>${traitText}` : ''}</span></span>`;
  }).filter(Boolean).join('');
  const unitType = card.unitType || (isStratagem ? card.spellType || 'Stratagem' : '');
  const showMelee = !isStratagem && card.meleeAttack !== null && card.meleeAttack !== undefined;
  const showRanged = !isStratagem && card.rangedAttack !== null && card.rangedAttack !== undefined;
  const showHealth = !isStratagem && card.defNum !== null && card.defNum !== undefined;
  const showArmour = !isStratagem && Number(card.armour) > 0;
  const fallbackAttr = fallbackImageUrl ? `data-fallback-src="${escapeXml(fallbackImageUrl)}"` : '';
  const statHtml = (value, position) => `<div class="absolute z-20 font-bold text-white" style="left:${position.left || 'auto'};right:${position.right || 'auto'};bottom:${position.bottom};width:${position.width};text-align:center;line-height:1.2;font-size:5cqw;text-shadow:1px 1px 2px #000,-1px -1px 2px #000">${escapeXml(String(value))}</div>`;
  const armourHtml = showArmour
    ? `<div class="absolute z-20 flex items-center justify-center font-bold text-white" style="right:${layout.armour.right};bottom:${layout.armour.bottom};width:${layout.armour.width};aspect-ratio:1;text-align:center;font-size:4.3cqw;text-shadow:1px 1px 2px #000"><img src="https://warpforge-deck.com/img/ui/pedestal_icon_armor.png" alt="" draggable="false" referrerpolicy="no-referrer" onerror="this.style.display='none'" class="absolute inset-0 h-full w-full object-contain"><span class="relative z-10">${escapeXml(String(card.armour))}</span></div>`
    : '';
  const baseArtHtml = fallbackImageUrl && fallbackImageUrl !== artImageUrl
    ? `<img src="${escapeXml(fallbackImageUrl)}" alt="" draggable="false" referrerpolicy="no-referrer" loading="lazy" onerror="this.style.display='none'" class="absolute inset-0 z-[6] h-full w-full object-cover"/>`
    : '';
  const costHtml = showCost
    ? `<div class="absolute right-0 top-[18%] z-20 flex aspect-square w-[19%] items-center justify-center font-bold text-white" style="font-size:6.5cqw;line-height:1;text-shadow:1px 1px 2px #000"><img src="https://warpforge-deck.com/img/ui/mana_cost.png" alt="" draggable="false" referrerpolicy="no-referrer" onerror="this.style.display='none'" class="absolute inset-0 h-full w-full object-contain"><span class="relative z-10">${escapeXml(String(cost))}</span></div>`
    : '';
  const rarityHtml = rarityIconUrl
    ? `<img src="${rarityIconUrl}" alt="${escapeXml(card.rarity || '')}" draggable="false" referrerpolicy="no-referrer" loading="lazy" onerror="this.style.display='none'" class="absolute z-20 h-[7%] object-contain" style="left:${layout.rarityLeft};bottom:0">`
    : '';

  return `
    <div class="relative w-full h-full overflow-hidden select-none bg-[#100c0c] text-white" style="container-type:inline-size" aria-label="${name}">
      <div class="absolute inset-0 bg-gradient-to-br from-slate-800 via-[#171522] to-black"></div>
      <div data-warpforge-art-fallback class="absolute inset-x-[12%] top-[35%] z-[6] hidden items-center justify-center text-center text-xs text-slate-300/80">Artwork unavailable<br>${escapeXml(card.army || card.faction || 'Warpforge')}</div>
      ${baseArtHtml}
      ${artImageUrl ? `<img src="${escapeXml(artImageUrl)}" ${fallbackAttr} alt="${name}" draggable="false" referrerpolicy="no-referrer" loading="lazy" onerror="window.handleWarpforgeImageError(this)" class="absolute inset-0 z-[7] h-full w-full object-cover" style="transform:scale(1.12)"/>` : ''}
      ${frameUrl ? `<img src="${escapeXml(frameUrl)}" alt="" draggable="false" referrerpolicy="no-referrer" loading="lazy" onerror="this.style.display='none'" class="absolute inset-0 w-full h-full object-fill z-10"/>` : ''}
      <div class="absolute inset-x-0 z-20 overflow-hidden text-center text-white" style="top:${textTop};max-height:${textMaxHeight}">
        <div style="padding-left:${layout.textLeft};padding-right:${layout.textRight};font-size:4.2cqw;line-height:1.15;text-shadow:1px 1px 2px #000,-1px -1px 2px #000">
          <div class="font-serif font-bold" style="font-size:6cqw;line-height:1.05">${name}</div>
          ${traitRows ? `<div class="flex flex-wrap justify-center" style="gap:0.15em 0.35em;margin-top:0.25em;font-size:4cqw;line-height:1.1">${traitRows}</div>` : ''}
          ${rules ? `<div style="margin-top:0.45em;font-size:4cqw;line-height:1.2">${renderWarpforgeInlineText(rules).replace(/\n/g, '<br>')}</div>` : ''}
        </div>
      </div>
      ${costHtml}
      ${showMelee ? statHtml(card.meleeAttack, layout.melee) : ''}
      ${showRanged ? statHtml(card.rangedAttack, layout.ranged) : ''}
      ${showHealth ? statHtml(card.defNum, layout.health) : ''}
      ${armourHtml}
      ${unitType ? `<div class="absolute z-20 w-full text-center font-bold text-[#df874d]" style="bottom:${layout.typeBottom};font-size:3.5cqw;line-height:1;text-shadow:1px 1px 1px #000">${escapeXml(unitType)}</div>` : ''}
      ${rarityHtml}
      ${!artImageUrl ? `<div class="absolute inset-x-[12%] top-[42%] z-20 text-center text-xs text-slate-200">Artwork unavailable</div>` : ''}
      <div class="absolute inset-x-0 bottom-0 z-30 h-[2px] bg-black/70"></div>
    </div>
  `;
}

function resolveCardImageUrl(card, imageUrl) {
  if (card.sourceGame === 'CONQUEST' &&
      (/^https:\/\/raw\.githubusercontent\.com\/C-C-Coalback\/Conquest-LCG-Site\/main\/staticfiles\/images\/CardImages\//i.test(imageUrl) ||
       (!imageUrl && card.typeCode === 'Planet'))) {
    return getConquestCardImageUrl(card.name, card.typeCode);
  }
  return imageUrl;
}

function renderCardVisualHtml(card, extraClasses = '', explicitVersionIdx = null, faceIdx = 0) {
  if (!card) return `<div class="w-full h-full ${extraClasses}">${buildGeneratedCardSvg({ name: 'Unknown Card' }, {})}</div>`;
  const ver = getActiveVersion(card, explicitVersionIdx);
  const face = ver.faces?.[faceIdx] || card.faces?.[faceIdx];
  const imgUrl = resolveCardImageUrl(card, ver.faces?.[faceIdx]?.imageUrl || face?.imageUrl || ver.imageUrl || card.imageUrl || '');
  const faceCard = face
    ? { ...card, name: face.name || card.name, rulesText: face.rulesText || card.rulesText, typeLine: face.typeLine || card.typeLine, statsText: face.statsText || card.statsText }
    : card;
  if (card.sourceGame === 'WARPFORGE') {
    const warpforgeFace = faceCard.rulesText === 'Warhammer 40,000: Warpforge card.'
      ? { ...faceCard, rulesText: 'No rules text available.' }
      : faceCard;
    return `<div class="w-full h-full ${extraClasses}">${buildWarpforgeCardHtml(warpforgeFace, ver)}</div>`;
  }
  if (!imgUrl) {
    return `<div class="w-full h-full ${extraClasses}">${buildGeneratedCardSvg(faceCard, ver)}</div>`;
  }
  const fallbackSvgEncoded = encodeURIComponent(buildGeneratedCardSvg(faceCard, ver)).replace(/'/g, '%27');
  const hearthstoneRender = /^https:\/\/art\.hearthstonejson\.com\/v1\/render\/latest\/enUS\/512x\/[a-z0-9_]+\.png$/i;
  const alternativeImages = [];
  const hearthstonePrintings = hearthstoneRender.test(imgUrl) && card.sourceGame === 'HS'
    ? [{ url: imgUrl, label: ver.label, alternate: false }].map(printing => ({
        id: printing.url.slice(printing.url.lastIndexOf('/') + 1, -4),
        label: printing.label || 'Hearthstone',
        alternate: printing.alternate
      }))
    : [];
  return `
    <div class="relative w-full h-full overflow-hidden bg-transparent">
      <img
        src="${escapeXml(imgUrl)}"
        alt="${escapeXml(faceCard.name)}"
        draggable="false"
        referrerpolicy="no-referrer"
        loading="lazy"
        data-image-game="${escapeXml(card.sourceGame || '')}"
        ${card.sourceGame === 'HS' ? `data-hearthstone-crop="${getHearthstoneCropKey(card)}"` : ''}
        data-alternative-images="${escapeXml(JSON.stringify(alternativeImages))}"
        ${hearthstonePrintings.length ? `data-hearthstone-printings="${escapeXml(JSON.stringify(hearthstonePrintings))}"` : ''}
        data-fallback-image="data:image/svg+xml;charset=utf-8,${fallbackSvgEncoded}"
        onload="this.classList.toggle('horizontal-card-rotated', this.naturalWidth > this.naturalHeight); window.fitCardImageToAlpha(this);"
        onerror="window.handleCardImageError(this);"
        class="w-full h-full object-contain ${extraClasses}"
      />
    </div>
  `;
}

Object.assign(window, {
  showToast,
  escapeXml,
  getBadgeStyleForGame,
  renderGameLogo,
  renderGameBadge,
  getStartingDeckFractionPercent,
  formatOrientationShortLabel,
  buildCardMetametronicHudHtml,
  buildCardAccessibilityBadgeHtml,
  resolveCardImageUrl,
  getCardPreferenceKey,
  getPreferredVersionIdx,
  getVersionPreferenceKey,
  applyCustomVersionsToCard,
  optimizeCustomVersionImage,
  ensurePreferredVersionAvailable,
  setDeckSpecificPreferredVersion,
  clearDeckSpecificPreferredVersion,
  setPreferredVersionForCard,
  isCardBookmarked,
  toggleCardBookmark,
  getActiveVersion,
  buildGeneratedCardSvg,
  alphaFitBoundsCache,
  observedAlphaFitHosts,
  alphaFitFallbackLogged,
  reportAlphaFitFallback,
  alphaFitResizeObserver,
  applyAlphaFitBounds,
  fitCardImageToAlpha,
  handleWarpforgeImageError,
  WARPFORGE_CARD_LAYOUTS,
  renderWarpforgeInlineText,
  getWarpforgeRulesText,
  buildWarpforgeCardHtml,
  renderCardVisualHtml
});
