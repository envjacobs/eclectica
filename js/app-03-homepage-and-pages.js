'use strict';
// 8. PURE GRAPHICAL VECTOR LOGOS FOR HOMEPAGE PERIMETER
    // =========================================================================
    function buildVectorGameLogoSvg(game, idx) {
      const uid = `logo_${game.tag}_${idx}`;
      const c1 = game.c1 || '#fde047';
      const c2 = game.c2 || '#0f1933';
      const monogram = escapeXml(game.tag.replace(/[^A-Z0-9]/g, '').slice(0, 3));

      const iconPaths = {
        ankh: `<circle cx="36" cy="20" r="7" fill="none" stroke="#fff" stroke-width="2.6"/><path d="M36 27v19M25 33h22" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/>`,
        star: `<polygon points="36,9 42,22 56,23 45,32 48,46 36,38 24,46 27,32 16,23 30,22" fill="none" stroke="#fff" stroke-width="2.2"/>`,
        delta: `<polygon points="36,9 53,45 36,37 19,45" fill="none" stroke="#fff" stroke-width="2.5"/>`,
        ring: `<circle cx="36" cy="28" r="15" fill="none" stroke="#fde047" stroke-width="3.5"/><circle cx="36" cy="28" r="10" fill="none" stroke="#fff" stroke-width="1" stroke-dasharray="3 2"/>`,
        rings5: `<circle cx="36" cy="18" r="7" fill="none" stroke="#fff" stroke-width="2"/><circle cx="24" cy="27" r="7" fill="none" stroke="#fff" stroke-width="2"/><circle cx="48" cy="27" r="7" fill="none" stroke="#fff" stroke-width="2"/><circle cx="28" cy="39" r="7" fill="none" stroke="#fff" stroke-width="2"/><circle cx="44" cy="39" r="7" fill="none" stroke="#fff" stroke-width="2"/>`,
        claw: `<path d="M22 13c4 10 4 20 0 30M36 11c4 12 4 22 0 34M50 13c4 10 4 20 0 30" stroke="#fff" stroke-width="2.8" stroke-linecap="round" fill="none"/>`,
        shield: `<path d="M20 12h32v15c0 11-16 19-16 19S20 38 20 27V12z" fill="none" stroke="#fff" stroke-width="2.5"/>`,
        flame: `<path d="M36 10c7 9 13 15 13 23a13 13 0 01-26 0c0-6 4-11 7-15 0 4 3 6 5 6 0-5 1-10 1-14z" fill="none" stroke="#fff" stroke-width="2.3"/>`,
        hex: `<polygon points="36,9 53,18.5 53,37.5 36,47 19,37.5 19,18.5" fill="none" stroke="#fff" stroke-width="2.5"/>`,
        circuit: `<rect x="20" y="12" width="32" height="32" rx="6" fill="none" stroke="#fff" stroke-width="2.2"/><circle cx="36" cy="28" r="6" fill="none" stroke="#fff" stroke-width="2.2"/><path d="M36 12v10M36 34v10M20 28h10M42 28h10" stroke="#fff" stroke-width="2"/>`,
        bolt: `<polygon points="39,9 22,30 35,30 31,47 50,25 37,25" fill="#fff"/>`,
        crest: `<path d="M18 14l18-5 18 5v16c0 10-18 17-18 17S18 40 18 30V14z" fill="none" stroke="#fff" stroke-width="2.3"/><circle cx="36" cy="27" r="6" fill="#fff"/>`,
        vanguard: `<path d="M17 14l19 31 19-31h-9l-10 17-10-17z" fill="#fff"/>`,
        yin: `<circle cx="36" cy="28" r="16" fill="none" stroke="#fff" stroke-width="2.4"/><path d="M36 12a8 8 0 010 16 8 8 0 000 16" fill="none" stroke="#fff" stroke-width="2.2"/>`,
        helm: `<circle cx="36" cy="28" r="12" fill="none" stroke="#fff" stroke-width="2.5"/><path d="M36 10v36M18 28h36M23 15l26 26M49 15L23 41" stroke="#fff" stroke-width="2" stroke-linecap="round"/>`,
        orb7: `<circle cx="36" cy="28" r="16" fill="none" stroke="#fff" stroke-width="2.4"/><polygon points="36,18 39,25 46,25 40,30 42,37 36,33 30,37 32,30 26,25 33,25" fill="#fff"/>`,
        wing: `<path d="M16 34c6-14 16-20 20-20s14 6 20 20c-8-4-14-4-20 2-6-6-12-6-20-2z" fill="none" stroke="#fff" stroke-width="2.3"/>`,
        crown: `<polygon points="18,39 18,18 27,27 36,14 45,27 54,18 54,39" fill="none" stroke="#fff" stroke-width="2.4" stroke-linejoin="round"/>`,
        mug: `<rect x="22" y="15" width="22" height="27" rx="3" fill="none" stroke="#fff" stroke-width="2.4"/><path d="M44 20h6a4 4 0 014 4v8a4 4 0 01-4 4h-6" fill="none" stroke="#fff" stroke-width="2.4"/>`,
        swords: `<path d="M20 13l32 32M52 13L20 45M18 18l5-5M54 18l-5-5" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/>`
      };

      const chosenSymbol = iconPaths[game.shape] || iconPaths.crest;

      return `
        <svg viewBox="0 0 72 56" class="w-14 h-11 sm:w-16 sm:h-12 block select-none" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id="${uid}" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="${c1}" />
              <stop offset="100%" stop-color="${c2}" />
            </linearGradient>
          </defs>
          <rect x="2" y="2" width="68" height="52" rx="12" fill="url(#${uid})" stroke="#fde047" stroke-opacity="0.55" stroke-width="1.8"/>
          <rect x="5" y="5" width="62" height="46" rx="9" fill="#060b19" fill-opacity="0.38"/>
          ${chosenSymbol}
          <rect x="21" y="41" width="30" height="11" rx="3" fill="#060b19" fill-opacity="0.9" stroke="${c1}" stroke-width="0.9"/>
          <text x="36" y="49" text-anchor="middle" fill="#fefce8" font-family="Cinzel, serif" font-size="7.5" font-weight="900" letter-spacing="0.6">${monogram}</text>
        </svg>
      `;
    }

    function renderHomepagePerimeterLogos() {
      const allUnsupported = TO_BE_SUPPORTED_SUBCATEGORIES.flatMap(sub =>
        sub.games.map(g => ({ ...g, subId: sub.id, subTitle: sub.title }))
      );

      const topSlice = allUnsupported.slice(0, 17);
      const bottomSlice = allUnsupported.slice(17, 34);
      const leftSlice = allUnsupported.slice(34, 52);
      const rightSlice = allUnsupported.slice(52, 70);

      const buildLogoTile = (game, idx) => `
        <button
          type="button"
          data-logo-game-name="${escapeXml(game.name)}"
          title="${escapeXml(game.name)} (${escapeXml(game.era)})"
          class="group relative rounded-xl p-0.5 bg-abyss-900/90 border border-abyss-700 hover:border-starlight-300 shadow-md hover:scale-110 hover:z-20 transition-all duration-150 cursor-pointer flex items-center justify-center"
        >
          ${buildVectorGameLogoSvg(game, idx)}
        </button>
      `;

      document.getElementById('homeLogosTop').innerHTML = topSlice.map((g, i) => buildLogoTile(g, i)).join('');
      document.getElementById('homeLogosBottom').innerHTML = bottomSlice.map((g, i) => buildLogoTile(g, i + 100)).join('');
      document.getElementById('homeLogosLeft').innerHTML = leftSlice.map((g, i) => buildLogoTile(g, i + 200)).join('');
      document.getElementById('homeLogosRight').innerHTML = rightSlice.map((g, i) => buildLogoTile(g, i + 300)).join('');

      document.querySelectorAll('[data-logo-game-name]').forEach(btn => {
        btn.addEventListener('click', () => {
          const name = btn.dataset.logoGameName;
          switchTopPage('roadmap');
          const filterInput = document.getElementById('roadmapFilterInput');
          filterInput.value = name;
          renderRoadmapPage(name);
        });
      });
    }

    // =========================================================================
    // 9. NORMALIZATION ADAPTERS (FIRST-PRINTED DEFAULT + HEARTHSTONE DEDUP)
    // =========================================================================
    function inferEclecticaCategory(rawType = '') {
      const t = String(rawType).toLowerCase();
      if (t.includes('planeswalker') || t.includes('hero') || t.includes('leader') || t.includes('champion') || t.includes('identity')) return 'Hero / Leader';
      if (t.includes('land') || t.includes('location') || t.includes('stadium') || t.includes('resource') || t.includes('energy') || t.includes('base')) return 'Land / Location';
      if (t.includes('trap') || t.includes('instant') || t.includes('secret') || t.includes('reaction') || t.includes('option')) return 'Reaction / Trap';
      if (t.includes('creature') || t.includes('monster') || t.includes('minion') || t.includes('pokémon') || t.includes('pokemon') || t.includes('unit') || t.includes('character') || t.includes('digimon') || t.includes('ally') || t.includes('follower') || t.includes('entity')) return 'Creature / Entity';
      if (t.includes('artifact') || t.includes('enchantment') || t.includes('weapon') || t.includes('item') || t.includes('tool') || t.includes('equipment') || t.includes('asset') || t.includes('attachment') || t.includes('support') || t.includes('upgrade') || t.includes('relic') || t.includes('battlegear')) return 'Permanent / Item';
      return 'Spell / Action';
    }

    const SCRYFALL_REQUEST_INTERVAL_MS = 500;
    const SCRYFALL_RATE_LIMIT_COOLDOWN_MS = 30000;
    const SCRYFALL_COOLDOWN_STORAGE_KEY = 'eclectica_scryfall_cooldown_until';
    const SCRYFALL_NEXT_REQUEST_STORAGE_KEY = 'eclectica_scryfall_next_request_at';
    const SCRYFALL_REQUEST_LOCK_NAME = 'eclectica_scryfall_api_request';
    let scryfallRequestQueue = Promise.resolve();
    let scryfallNextRequestAt = 0;
    let scryfallBlockedUntil = 0;

    function readScryfallCooldownUntil() {
      try {
        return Number(localStorage.getItem(SCRYFALL_COOLDOWN_STORAGE_KEY)) || 0;
      } catch (error) {
        console.warn('Scryfall cooldown could not be read from storage:', error);
        return 0;
      }
    }

    function readScryfallNextRequestAt() {
      try {
        return Number(localStorage.getItem(SCRYFALL_NEXT_REQUEST_STORAGE_KEY)) || 0;
      } catch (error) {
        console.warn('Scryfall request schedule could not be read from storage:', error);
        return 0;
      }
    }

    function fetchScryfallJson(url) {
      const request = scryfallRequestQueue.then(async () => {
        const runRequest = async () => {
          while (true) {
            const now = Date.now();
            scryfallBlockedUntil = Math.max(scryfallBlockedUntil, readScryfallCooldownUntil());
            const nextRequestAt = Math.max(
              scryfallNextRequestAt,
              readScryfallNextRequestAt(),
              scryfallBlockedUntil
            );
            const waitMs = nextRequestAt - now;
            if (waitMs > 0) await new Promise(resolve => setTimeout(resolve, waitMs));

            scryfallNextRequestAt = Date.now() + SCRYFALL_REQUEST_INTERVAL_MS;
            try {
              localStorage.setItem(SCRYFALL_NEXT_REQUEST_STORAGE_KEY, String(scryfallNextRequestAt));
            } catch (error) {
              console.warn('Scryfall request schedule could not be saved to storage:', error);
            }

            const response = await fetch(url, { headers: { Accept: 'application/json' } });
            if (response.status === 429) {
              const retryAfterSeconds = Number(response.headers.get('Retry-After'));
              const cooldownMs = Math.max(
                SCRYFALL_RATE_LIMIT_COOLDOWN_MS,
                Number.isFinite(retryAfterSeconds) && retryAfterSeconds > 0 ? retryAfterSeconds * 1000 : 0
              );
              scryfallBlockedUntil = Date.now() + cooldownMs;
              try {
                localStorage.setItem(SCRYFALL_COOLDOWN_STORAGE_KEY, String(scryfallBlockedUntil));
              } catch (error) {
                console.warn('Scryfall cooldown could not be saved to storage:', error);
              }
              console.warn(`Scryfall rate limit reached; buffering requests for ${Math.ceil(cooldownMs / 1000)} seconds.`);
              continue;
            }
            if (!response.ok) {
              throw new Error(`Scryfall request failed with HTTP ${response.status}.`);
            }
            return readUtf8ResponseJson(response);
          }
        };

        if (navigator.locks && typeof navigator.locks.request === 'function') {
          return navigator.locks.request(SCRYFALL_REQUEST_LOCK_NAME, runRequest);
        }
        return runRequest();
      });

      scryfallRequestQueue = request.catch(() => {});
      return request;
    }

    function normalizeScryfallFaces(rawFaces) {
      if (!Array.isArray(rawFaces) || rawFaces.length < 2) return null;
      return rawFaces.map((face, index) => {
        const stats = [face.mana_cost, face.power && face.toughness ? `${face.power}/${face.toughness}` : '', face.loyalty ? `Loyalty ${face.loyalty}` : '']
          .filter(Boolean)
          .join(' · ');
        return {
          id: face.id || `face_${index}`,
          label: index === 0 ? 'Front' : index === 1 ? 'Back' : `Face ${index + 1}`,
          name: face.name || '',
          imageUrl: face.image_uris?.normal || face.image_uris?.large || face.image_uris?.png || '',
          typeLine: face.type_line || '',
          statsText: stats,
          rulesText: face.oracle_text || 'No rules text.'
        };
      });
    }

    function isUniversesBeyondScryfallPrinting(printing) {
      const setCode = String(printing.set || '').toLowerCase();
      const setName = String(printing.set_name || '').toLowerCase();
      const universesBeyondSetCodes = new Set([
        '40k', 'ltr', 'ltc', 'who', 'pip', 'acr', 'tla', 'fin', 'spm', 'msh', 'tmt', 'bot'
      ]);
      const universesBeyondNames = [
        'universes beyond', 'doctor who', 'the lord of the rings', 'warhammer 40,000',
        'fallout', 'assassin', 'transformers', 'the walking dead', 'stranger things',
        'jurassic world', 'avatar: the last airbender', 'final fantasy', 'marvel',
        'street fighter', 'fortnite', 'tomb raider', 'arcane'
      ];
      return universesBeyondSetCodes.has(setCode) ||
        universesBeyondNames.some(name => setName.includes(name));
    }

    function selectDefaultScryfallPrinting(printings) {
      const ordered = [...printings].sort((a, b) => String(a.released_at || '').localeCompare(String(b.released_at || '')));
      if (ordered.length === 0) return null;
      const nonUniversesBeyond = ordered.filter(printing => !isUniversesBeyondScryfallPrinting(printing));
      const eligible = nonUniversesBeyond.length > 0 ? nonUniversesBeyond : ordered;
      const first = eligible[0];
      if (first.frame !== '1993' && first.frame !== '1997') {
        const oldBorder = eligible.find(printing => printing.frame === '1993' || printing.frame === '1997');
        if (oldBorder) return oldBorder;
      }
      return first;
    }

    function searchQueryExcludesEnglish(query) {
      const languages = [...String(query || '').matchAll(/(-?)lang:([a-z0-9]+)/gi)];
      const positiveLanguages = languages.filter(match => !match[1]).map(match => match[2].toLowerCase());
      if (positiveLanguages.length > 0) return !positiveLanguages.includes('en');
      return languages.some(match => match[1] && match[2].toLowerCase() === 'en');
    }

    function getScryfallLanguageConstraint(query) {
      const languages = [...String(query || '').matchAll(/(-?)lang:([a-z0-9]+)/gi)];
      const positiveLanguages = languages.filter(match => !match[1]);
      if (positiveLanguages.length === 1 && positiveLanguages[0][2].toLowerCase() !== 'en') {
        return `lang:${positiveLanguages[0][2].toLowerCase()}`;
      }
      if (positiveLanguages.length === 0 && languages.some(match => match[1] && match[2].toLowerCase() === 'en')) {
        return '-lang:en';
      }
      return '';
    }

    function normalizeScryfallCard(raw) {
      let imageUrl = '';
      if (raw.image_uris?.normal) imageUrl = raw.image_uris.normal;
      else if (raw.card_faces?.[0]?.image_uris?.normal) imageUrl = raw.card_faces[0].image_uris.normal;
      const faces = normalizeScryfallFaces(raw.card_faces);

      const oracleText = raw.oracle_text
        || (Array.isArray(raw.card_faces) ? raw.card_faces.map(f => `${f.name}: ${f.oracle_text || ''}`).join('\n—\n') : '');

      const colors = raw.colors || raw.color_identity || [];
      const colorMap = { W: 'White', U: 'Blue', B: 'Black', R: 'Red', G: 'Green' };
      const colorStr = colors.length > 0 ? colors.map(c => colorMap[c] || c).join(' ') : 'Colorless';
      const releaseYear = raw.released_at ? Number(raw.released_at.slice(0, 4)) : 1993;

      const statsParts = [];
      if (raw.mana_cost) statsParts.push(raw.mana_cost);
      if (raw.power !== undefined && raw.toughness !== undefined) statsParts.push(`${raw.power}/${raw.toughness}`);

      const card = {
        id: `mtg_${raw.oracle_id || raw.id}`,
        sourceGame: 'MTG',
        oracleId: raw.oracle_id || '',
        name: raw.name,
        category: inferEclecticaCategory(raw.type_line),
        colorText: colorStr,
        rarity: raw.rarity || 'common',
        numericCost: Math.max(0, Math.round(Number(raw.cmc) || 0)),
        atkNum: raw.power !== undefined && !isNaN(Number(raw.power)) ? Number(raw.power) : null,
        defNum: raw.toughness !== undefined && !isNaN(Number(raw.toughness)) ? Number(raw.toughness) : null,
        originalYear: releaseYear,
        isDigitalOnly: Boolean(raw.digital),
        statsText: statsParts.join(' · ') || `MV ${raw.cmc ?? 0}`,
        typeLine: raw.type_line || 'Magic Card',
        rulesText: oracleText || 'No rules text.',
        printsSearchUri: `https://api.scryfall.com/cards/search?order=released&dir=asc&unique=prints&q=${encodeURIComponent(raw.oracle_id ? `oracleid:${raw.oracle_id}` : `!"${raw.name}"`)}`,
        selectedVersionIdx: 0,
        versions: [
          {
            id: `${raw.set || ''}:${raw.collector_number || raw.id}`,
            label: `1st: ${raw.set_name || 'Original'} (${releaseYear}) #${raw.collector_number || ''}`,
            setInfo: `${raw.set_name || 'MTG'} (${(raw.set || '').toUpperCase()})`,
            year: releaseYear,
            imageUrl,
            artImageUrl: raw.image_uris?.art_crop || raw.card_faces?.[0]?.image_uris?.art_crop || '',
            frame: raw.frame || '',
            setCode: raw.set || '',
            language: raw.lang || 'en',
            isUniversesBeyond: isUniversesBeyondScryfallPrinting(raw),
            faces
          }
        ],
        faces
      };
      card.selectedVersionIdx = getPreferredVersionIdx(card);
      return card;
    }

    async function ensureOriginalSearchPrinting(card) {
      if (card.sourceGame !== 'MTG' || card._searchExcludesEnglish || card._searchOriginalResolved) return;
      if (card._searchOriginalPromise) return card._searchOriginalPromise;
      const query = card.oracleId ? `oracleid:${card.oracleId}` : `!"${card.name}"`;
      const url = `https://api.scryfall.com/cards/search?order=released&dir=asc&unique=prints&q=${encodeURIComponent(query)}`;
      card._searchOriginalPromise = (async () => {
        try {
          const data = await fetchScryfallJson(url);
          const printings = Array.isArray(data.data) ? data.data : [];
          const original = selectDefaultScryfallPrinting(printings) || printings[0] || null;
          if (!original) throw new Error('Scryfall returned no printing for this card.');
          const imageUrl = original.image_uris?.normal || original.card_faces?.[0]?.image_uris?.normal || '';
          if (!imageUrl) throw new Error('The original printing has no displayable card image.');
          const year = original.released_at ? Number(original.released_at.slice(0, 4)) : 1993;
          card.versions = [{
            id: `${original.set || ''}:${original.collector_number || original.id}`,
            label: `Default: ${original.set_name || 'Original'} (${year}) #${original.collector_number || ''}`,
            setInfo: `${original.set_name || 'MTG'} (${(original.set || '').toUpperCase()} #${original.collector_number || ''})`,
            year,
            imageUrl,
            artImageUrl: original.image_uris?.art_crop || original.card_faces?.[0]?.image_uris?.art_crop || '',
            frame: original.frame || '',
            setCode: original.set || '',
            language: original.lang || 'en',
            isUniversesBeyond: isUniversesBeyondScryfallPrinting(original),
            faces: normalizeScryfallFaces(original.card_faces)
          }];
          card.faces = normalizeScryfallFaces(original.card_faces) || card.faces;
          card.originalYear = printings[0]?.released_at ? Number(printings[0].released_at.slice(0, 4)) : year;
          card.selectedVersionIdx = 0;
          card.searchVersionIdx = 0;
        } catch (error) {
          card.searchOriginalError = true;
          console.error(`Original Scryfall printing lookup failed for "${card.name}":`, error);
        } finally {
          card._searchOriginalResolved = true;
          card._searchOriginalPromise = null;
        }
      })();
      return card._searchOriginalPromise;
    }

    async function hydrateScryfallAllPrintings(card, onProgress) {
      if (card._printsHydrated) return;
      let nextUrl = card.printsSearchUri || `https://api.scryfall.com/cards/search?order=released&dir=asc&q=!"${encodeURIComponent(card.name)}"&unique=prints`;
      if (card._searchLanguageConstraint) {
        const searchUrl = new URL(nextUrl);
        const searchText = searchUrl.searchParams.get('q') || '';
        searchUrl.searchParams.set('q', `${searchText} ${card._searchLanguageConstraint}`.trim());
        nextUrl = searchUrl.toString();
      }
      const allRawPrints = [];
      let pageGuard = 0;

      try {
        while (nextUrl && pageGuard < 6) {
          pageGuard++;
          const data = await fetchScryfallJson(nextUrl);
          if (Array.isArray(data.data)) allRawPrints.push(...data.data);
          if (onProgress) onProgress(allRawPrints.length);
          nextUrl = data.has_more && data.next_page ? data.next_page : null;
        }

        if (allRawPrints.length === 0) return;
        allRawPrints.sort((a, b) => (a.released_at || '9999-99-99').localeCompare(b.released_at || '9999-99-99'));
        const defaultPrinting = card._searchExcludesEnglish
          ? allRawPrints[0]
          : selectDefaultScryfallPrinting(allRawPrints) || allRawPrints[0];
        const preferenceKey = getCardPreferenceKey(card);
        const activeDeck = getActiveDeck();
        const hasSavedPreference = !card._searchExcludesEnglish && (
          state.preferredVersions[preferenceKey] !== undefined ||
          Boolean(activeDeck?.deckPreferredVersions && activeDeck.deckPreferredVersions[preferenceKey] !== undefined)
        );

        card.versions = allRawPrints.map((p, idx) => {
          const yr = p.released_at ? Number(p.released_at.slice(0, 4)) : 1993;
          const img = p.image_uris?.normal || p.card_faces?.[0]?.image_uris?.normal || '';
          const faces = normalizeScryfallFaces(p.card_faces);
          const isDefault = p.id === defaultPrinting.id;
          const prefix = isDefault ? 'Default: ' : `#${idx + 1}: `;
          return {
            id: `${p.set || ''}:${p.collector_number || p.id}`,
            label: `${prefix}${p.set_name} (${yr}) [${(p.set || '').toUpperCase()} #${p.collector_number}]`,
            setInfo: `${p.set_name} (${(p.set || '').toUpperCase()} #${p.collector_number}) · ${p.released_at || yr}`,
            year: yr,
            imageUrl: img,
            artImageUrl: p.image_uris?.art_crop || p.card_faces?.[0]?.image_uris?.art_crop || '',
            frame: p.frame || '',
            setCode: p.set || '',
            language: p.lang || 'en',
            isUniversesBeyond: isUniversesBeyondScryfallPrinting(p),
            isDefault,
            faces
          };
        });

        card.originalYear = allRawPrints[0].released_at ? Number(allRawPrints[0].released_at.slice(0, 4)) : card.versions[0].year;
        card.selectedVersionIdx = hasSavedPreference
          ? getPreferredVersionIdx(card)
          : Math.max(0, card.versions.findIndex(version => version.isDefault));
        card.searchVersionIdx = card.selectedVersionIdx;
        card._printsHydrated = true;
      } catch (e) {
        console.warn('Scryfall prints pagination warning:', e);
      }
    }

    function normalizeYugiohCard(raw) {
      const levelVal = raw.level ?? raw.rank ?? raw.linkval ?? 0;
      const statsParts = [];
      if (raw.attribute) statsParts.push(raw.attribute);
      if (raw.level !== undefined) statsParts.push(`Lv.${raw.level}`);
      if (raw.rank !== undefined) statsParts.push(`Rk.${raw.rank}`);
      if (raw.atk !== undefined) statsParts.push(`ATK ${raw.atk}`);
      if (raw.def !== undefined && raw.def !== null) statsParts.push(`DEF ${raw.def}`);

      const images = Array.isArray(raw.card_images) ? raw.card_images : [];
      const sets = Array.isArray(raw.card_sets) ? raw.card_sets : [];

      const versions = [];
      if (sets.length > 0) {
        sets.forEach((s, idx) => {
          const imgObj = images[idx % Math.max(1, images.length)] || images[0];
          versions.push({
            label: `${idx === 0 ? '1st: ' : `#${idx + 1}: `}${s.set_name} (${s.set_code})`,
            setInfo: `${s.set_name} (${s.set_code}) · ${s.set_rarity || ''}`,
            year: 2002 + Math.min(22, Math.floor(idx / 2)),
            imageUrl: imgObj?.image_url || `https://images.ygoprodeck.com/images/cards/${raw.id}.jpg`
          });
        });
      } else {
        versions.push({
          label: '1st: Original OCG/TCG Printing',
          setInfo: 'Yu-Gi-Oh! OCG/TCG',
          year: 2002,
          imageUrl: images[0]?.image_url || `https://images.ygoprodeck.com/images/cards/${raw.id}.jpg`
        });
      }

      const card = {
        id: `ygo_${raw.id}`,
        sourceGame: 'YGO',
        name: raw.name,
        category: inferEclecticaCategory(raw.type),
        colorText: `${raw.attribute || ''} ${raw.type || ''}`.trim(),
        rarity: sets[0]?.set_rarity || 'Common',
        numericCost: Math.max(0, Number(levelVal) || 0),
        atkNum: raw.atk !== undefined ? Number(raw.atk) : null,
        defNum: raw.def !== undefined && raw.def !== null ? Number(raw.def) : null,
        originalYear: 2002,
        isDigitalOnly: false,
        statsText: statsParts.join(' · ') || raw.type,
        typeLine: `${raw.race ? raw.race + ' / ' : ''}${raw.type || 'Yu-Gi-Oh! Card'}`,
        rulesText: raw.desc || '',
        selectedVersionIdx: 0,
        versions
      };
      card.selectedVersionIdx = getPreferredVersionIdx(card);
      return card;
    }

    function normalizePokemonCard(raw) {
      const imageUrl = raw.images?.large || raw.images?.small || '';
      const subtypes = Array.isArray(raw.subtypes) ? raw.subtypes.join(' ') : '';
      const types = Array.isArray(raw.types) ? raw.types.join(' ') : '';
      const releaseYear = raw.set?.releaseDate ? Number(raw.set.releaseDate.slice(0, 4)) : 1999;

      let numericCost = 0;
      if (Array.isArray(raw.attacks) && raw.attacks.length > 0) {
        numericCost = Math.max(...raw.attacks.map(a => a.convertedEnergyCost || 0));
      }

      const rulesLines = [];
      if (Array.isArray(raw.abilities)) raw.abilities.forEach(ab => rulesLines.push(`[${ab.type}: ${ab.name}] ${ab.text}`));
      if (Array.isArray(raw.attacks)) {
        raw.attacks.forEach(atk => {
          const costStr = Array.isArray(atk.cost) ? `[${atk.cost.join(',')}]` : '';
          rulesLines.push(`${costStr} ${atk.name}${atk.damage ? ` (${atk.damage})` : ''}: ${atk.text || ''}`);
        });
      }

      const card = {
        id: `pkm_${raw.id || `${raw.set?.id || 'set'}_${raw.number || raw.name}`}`,
        sourceGame: 'PKM',
        name: raw.name,
        category: inferEclecticaCategory(raw.supertype),
        colorText: types || 'Colorless',
        rarity: raw.rarity || 'Common',
        numericCost,
        atkNum: null,
        defNum: raw.hp ? Number(raw.hp) : null,
        originalYear: releaseYear,
        isDigitalOnly: false,
        statsText: `${raw.hp ? `HP ${raw.hp} · ` : ''}${raw.set?.name || 'Pokémon'} #${raw.number || ''}`,
        typeLine: [types, raw.supertype, subtypes].filter(Boolean).join(' · ') || 'Pokémon Card',
        rulesText: rulesLines.join('\n') || 'Standard Pokémon TCG card.',
        selectedVersionIdx: 0,
        versions: [
          {
            label: `1st: ${raw.set?.name || 'Original'} (${releaseYear}) #${raw.number || ''}`,
            setInfo: `${raw.set?.name || 'Pokémon TCG'} #${raw.number || ''} (${raw.set?.releaseDate || releaseYear})`,
            year: releaseYear,
            imageUrl
          }
        ]
      };
      card.selectedVersionIdx = getPreferredVersionIdx(card);
      return card;
    }

    function stripHtmlTags(html) {
      if (!html) return '';
      return String(html).replace(/<br\s*\/?>/gi, '\n').replace(/<\/?[^>]+(>|$)/g, '').replace(/\$(\d+)/g, '$1').replace(/#(\d+)/g, '$1').trim();
    }

    const HS_SET_ORDER = {
      LEGACY: 1, EXPERT1: 2, CORE: 3, NAXX: 4, GVG: 5, BRM: 6, TGT: 7, LOE: 8, OG: 9, KARA: 10, GANGS: 11, UNGORO: 12, ICC: 13, LOOTAPALOOZA: 14
    };

    function normalizeHearthstoneGroup(rawList) {
      rawList.sort((a, b) => (HS_SET_ORDER[a.set] || 50) - (HS_SET_ORDER[b.set] || 50));
      const primary = rawList[0];
      const statsParts = [`${primary.cost ?? 0} Mana`];
      if (primary.attack !== undefined && primary.health !== undefined) statsParts.push(`${primary.attack}/${primary.health}`);
      const cardClass = primary.cardClass ? primary.cardClass.charAt(0) + primary.cardClass.slice(1).toLowerCase() : 'Neutral';
      const cardType = primary.type ? primary.type.charAt(0) + primary.type.slice(1).toLowerCase() : 'Card';

      const versions = rawList.map((item, idx) => ({
        label: `${idx === 0 ? '1st: ' : `#${idx + 1}: `}${item.set || 'Collectible'} (${item.id})`,
        setInfo: `${item.set || 'Hearthstone'} (${item.id})`,
        year: 2014,
        imageUrl: `https://art.hearthstonejson.com/v1/render/latest/enUS/512x/${item.id}.png`
      }));

      const card = {
        id: `hs_${primary.name.toLowerCase().replace(/[^a-z0-9]/g, '_')}`,
        sourceGame: 'HS',
        name: primary.name,
        category: inferEclecticaCategory(primary.type),
        colorText: cardClass,
        rarity: (primary.rarity || 'COMMON').toLowerCase(),
        numericCost: Math.max(0, Number(primary.cost) || 0),
        atkNum: primary.attack !== undefined ? Number(primary.attack) : null,
        defNum: primary.health !== undefined ? Number(primary.health) : null,
        originalYear: 2014,
        isDigitalOnly: true,
        statsText: statsParts.join(' · '),
        typeLine: `${cardClass} ${cardType}${primary.race ? ' — ' + primary.race : ''}`,
        rulesText: stripHtmlTags(primary.text) || 'No card text.',
        selectedVersionIdx: 0,
        versions
      };
      card.selectedVersionIdx = getPreferredVersionIdx(card);
      return card;
    }

    function normalizeSwuVariant(raw) {
      const rawVariant = raw.Variant ?? raw.variant ?? raw.VariantType ?? raw.variantType ?? raw.Finish ?? raw.finish ?? '';
      const variantText = Array.isArray(rawVariant) ? rawVariant.join(' ') : String(rawVariant || '').trim();
      const normalizedVariant = variantText.toLowerCase().replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim();
      const compactVariant = normalizedVariant.replace(/[^a-z0-9]/g, '');
      const flagIsSet = value => value === true || value === 1 || ['true', 'yes', '1'].includes(String(value || '').toLowerCase());
      const isHyperspace = ['h', 'hf'].includes(compactVariant) || compactVariant.includes('hyperspace') ||
        [raw.Hyperspace, raw.hyperspace, raw.IsHyperspace, raw.isHyperspace].some(flagIsSet);
      const isFoil = ['f', 'hf'].includes(compactVariant) ||
        (compactVariant.includes('foil') && !compactVariant.includes('nonfoil')) ||
        [raw.Foil, raw.foil, raw.IsFoil, raw.isFoil].some(flagIsSet);
      const variantLabel = variantText || [
        isHyperspace ? 'Hyperspace' : '',
        isFoil ? 'Foil' : ''
      ].filter(Boolean).join(' ') || 'Standard';
      const variantGroup = normalizedVariant
        .replace(/\bnon[\s-]*foil\b/g, 'standard')
        .replace(/\bhyperspace(?:\s*foil)?\b/g, '')
        .replace(/\b(?:normal|standard)\b/g, '')
        .replace(/\b(?:standard|foil|hf|h|f)\b/g, '')
        .replace(/\s+/g, ' ')
        .trim() || 'standard';

      return { variantLabel, variantGroup, isHyperspace, isFoil };
    }

    function normalizeSwuRawCard(raw) {
      const name = raw.Subtitle ? `${raw.Name}, ${raw.Subtitle}` : (raw.Name || raw.name || 'SWU Card');
      const setCode = (raw.Set || raw.set || 'SOR').toUpperCase();
      const num = String(raw.Number || raw.number || '001').padStart(3, '0');
      const swuVariant = normalizeSwuVariant(raw);
      const resolveArtUrl = art => art && art.startsWith('/') ? `https://cdn.swu-db.com${art}` : art;
      let imageUrl = resolveArtUrl(raw.FrontArt || raw.frontArt || raw.image_url || '');
      if (!imageUrl) {
        imageUrl = `https://cdn.swu-db.com/images/cards/${setCode}/${num}.png`;
      }

      const cost = Number(raw.Cost ?? raw.cost ?? 0);
      const pwr = raw.Power !== undefined ? Number(raw.Power) : null;
      const hp = raw.HP !== undefined ? Number(raw.HP) : null;
      const aspects = Array.isArray(raw.Aspects) ? raw.Aspects.join(' ') : (raw.Aspects || '');
      const traits = Array.isArray(raw.Traits) ? raw.Traits.join(' · ') : '';
      const rawType = raw.Type || 'Unit';
      const frontText = raw.FrontText || raw.frontText || '';
      const backText = raw.BackText || raw.backText || '';
      const doubleSidedFlag = raw.DoubleSided ?? raw.doubleSided;
      const isDoubleSided = Boolean(raw.BackArt || raw.backArt) || doubleSidedFlag === true || doubleSidedFlag === 1 ||
        ['true', '1'].includes(String(doubleSidedFlag).toLowerCase());
      const backUrl = resolveArtUrl(raw.BackArt || raw.backArt || '') ||
        (isDoubleSided ? `https://cdn.swu-db.com/images/cards/${setCode}/${num}-b.png` : '');

      const faces = [{
        id: 'front',
        label: 'Front',
        name,
        imageUrl,
        typeLine: `${rawType}${traits ? ' — ' + traits : ''}`,
        statsText: `${cost} Cost${pwr !== null && hp !== null ? ` · ${pwr}/${hp}` : ''}`,
        rulesText: frontText || 'Star Wars: Unlimited card.'
      }];
      if (isDoubleSided && backUrl) {
        faces.push({
          id: 'back',
          label: 'Back / Deployed',
          name: raw.BackName || raw.backName || name,
          imageUrl: backUrl,
          typeLine: raw.BackType || raw.backType || `${rawType}${traits ? ' — ' + traits : ''}`,
          statsText: raw.BackStats || raw.backStats || '',
          rulesText: backText || 'No back-face rules text.'
        });
      }

      const printingId = `${setCode}:${num}`;
      const legacyVersionId = `Star Wars: Unlimited (${setCode} #${num})::Original: ${setCode} #${num}`;
      const versionId = swuVariant.variantGroup === 'standard'
        ? legacyVersionId
        : `${legacyVersionId}::${swuVariant.variantGroup}`;
      const version = {
        id: versionId,
        printingId,
        setCode,
        variantGroup: swuVariant.variantGroup,
        variantLabel: swuVariant.variantLabel,
        isHyperspace: swuVariant.isHyperspace,
        isFoil: swuVariant.isFoil,
        label: `${setCode} #${num}`,
        setInfo: `Star Wars: Unlimited (${setCode} #${num})`,
        year: Number(raw.ReleaseYear || raw.releaseYear || 2024),
        imageUrl,
        faces
      };
      const identityKey = name.normalize('NFKD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, ' ')
        .trim();
      const card = {
        id: `swu_${setCode}_${num}`,
        identityKey,
        sourceGame: 'SWU',
        name,
        category: inferEclecticaCategory(rawType),
        colorText: aspects || 'Neutral',
        rarity: raw.Rarity || 'Common',
        numericCost: Math.max(0, cost),
        atkNum: pwr,
        defNum: hp,
        originalYear: 2024,
        isDigitalOnly: false,
        statsText: `${cost} Cost${pwr !== null && hp !== null ? ` · ${pwr}/${hp}` : ''}`,
        typeLine: `${rawType}${traits ? ' — ' + traits : ''}`,
        rulesText: frontText || 'Star Wars: Unlimited card.',
        faces,
        selectedVersionIdx: 0,
        versions: [version]
      };
      card.selectedVersionIdx = getPreferredVersionIdx(card);
      return card;
    }

    function normalizeBuiltInDatabaseEntry(gameId, entry) {
      const card = {
        id: `${gameId.toLowerCase()}_${entry.name.toLowerCase().replace(/[^a-z0-9]/g, '_')}`,
        sourceGame: gameId,
        name: entry.name,
        category: inferEclecticaCategory(entry.type),
        colorText: entry.color || 'Neutral',
        rarity: entry.rarity || 'Rare',
        numericCost: Math.max(0, Number(entry.cost) || 0),
        atkNum: entry.atk !== undefined && entry.atk !== null ? Number(entry.atk) : null,
        defNum: entry.hp !== undefined && entry.hp !== null ? Number(entry.hp) : null,
        originalYear: entry.year || 2015,
        isDigitalOnly: getBadgeStyleForGame(gameId).isDigitalOnly,
        statsText: gameId === 'GWENT'
          ? (entry.atk !== null && entry.atk !== undefined ? `Strength ${entry.atk}` : 'Special / Weather')
          : `${entry.cost ?? 0} Cost${entry.atk !== null && entry.hp !== null ? ` · ${entry.atk}/${entry.hp}` : (entry.atk !== null ? ` · ATK ${entry.atk}` : '')}`,
        typeLine: entry.type || `${gameId} Card`,
        rulesText: entry.rules || '',
        selectedVersionIdx: 0,
        versions: [
          {
            label: `1st: ${entry.set || 'Original Printing'} (${entry.year || 2015})`,
            setInfo: entry.set || `${gameId} Original`,
            year: entry.year || 2015,
            imageUrl: entry.img || ''
          }
        ]
      };
      card.selectedVersionIdx = getPreferredVersionIdx(card);
      return card;
    }

    function normalizeLorcanaCard(raw) {
      const imageUrl = raw.image_uris?.digital?.normal || raw.image_uris?.digital?.large || raw.image_uris?.normal || '';
      const name = raw.name + (raw.version ? ` — ${raw.version}` : '');
      const cost = Number(raw.cost ?? 0);
      const str = raw.strength ?? null;
      const will = raw.willpower ?? null;
      const ink = raw.ink || '';
      const type = Array.isArray(raw.type) ? raw.type.join(' ') : (raw.type || 'Character');

      const card = {
        id: `lor_${raw.id || name.toLowerCase().replace(/[^a-z0-9]/g, '_')}`,
        sourceGame: 'LOR',
        name,
        category: inferEclecticaCategory(type),
        colorText: ink || 'Neutral',
        rarity: raw.rarity || 'Common',
        numericCost: Math.max(0, cost),
        atkNum: str !== null ? Number(str) : null,
        defNum: will !== null ? Number(will) : null,
        originalYear: 2023,
        isDigitalOnly: false,
        statsText: `${cost} Ink${str !== null && will !== null ? ` · ${str}/${will}` : ''}`,
        typeLine: `${ink ? ink + ' · ' : ''}${type}`,
        rulesText: raw.text || 'Disney Lorcana card.',
        selectedVersionIdx: 0,
        versions: [{ label: `1st: ${raw.set?.name || 'The First Chapter'} #${raw.collector_number || ''}`, setInfo: raw.set?.name || 'Disney Lorcana', year: 2023, imageUrl }]
      };
      card.selectedVersionIdx = getPreferredVersionIdx(card);
      return card;
    }

    function normalizeDigimonCard(raw) {
      const cardNum = raw.cardnumber || raw.id || '';
      const imageUrl = raw.image_url || (cardNum ? `https://images.digimoncard.io/images/cards/${cardNum}.jpg` : '');
      const cost = Number(raw.play_cost ?? raw.level ?? 0);
      const dp = raw.dp !== undefined && raw.dp !== null ? Number(raw.dp) : null;

      const card = {
        id: `dgm_${cardNum || raw.name.toLowerCase().replace(/[^a-z0-9]/g, '_')}`,
        sourceGame: 'DGM',
        name: raw.name,
        category: inferEclecticaCategory(raw.type || 'Digimon'),
        colorText: raw.color || 'Neutral',
        rarity: raw.rarity || 'Common',
        numericCost: Math.max(0, cost),
        atkNum: dp,
        defNum: dp,
        originalYear: 2020,
        isDigitalOnly: false,
        statsText: `${raw.color || ''} · Cost ${cost}${dp ? ` · ${dp} DP` : ''}`,
        typeLine: `${raw.type || 'Digimon'}${raw.digi_type ? ' — ' + raw.digi_type : ''}`,
        rulesText: raw.maineffect || raw.soureeffect || 'Digimon Card Game entry.',
        selectedVersionIdx: 0,
        versions: [{ label: `1st: ${cardNum} (${raw.set_name || 'Digimon TCG'})`, setInfo: raw.set_name || 'Digimon Card Game', year: 2020, imageUrl }]
      };
      card.selectedVersionIdx = getPreferredVersionIdx(card);
      return card;
    }

    function normalizeNetrunnerCard(raw) {
      const code = raw.code || '01001';
      const imageUrl = `https://card-images.netrunnerdb.com/v2/large/${code}.jpg`;
      const card = {
        id: `anr_${code}`,
        sourceGame: 'ANR',
        name: raw.title,
        category: inferEclecticaCategory(raw.type_code),
        colorText: raw.faction_code || 'Neutral',
        rarity: 'Fixed',
        numericCost: Math.max(0, Number(raw.cost) || 0),
        atkNum: raw.strength !== undefined ? Number(raw.strength) : null,
        defNum: raw.trash_cost !== undefined ? Number(raw.trash_cost) : null,
        originalYear: 2012,
        isDigitalOnly: false,
        statsText: `Cost ${raw.cost ?? 0}${raw.strength !== undefined ? ` · Str ${raw.strength}` : ''}`,
        typeLine: `${raw.faction_code || ''} · ${raw.type_code || 'Card'}${raw.keywords ? ' — ' + raw.keywords : ''}`,
        rulesText: stripHtmlTags(raw.text) || 'Android: Netrunner card.',
        selectedVersionIdx: 0,
        versions: [{ label: `1st: Pack ${raw.pack_code || 'Core'} (#${code})`, setInfo: `Netrunner Pack: ${raw.pack_code || 'Core'}`, year: 2012, imageUrl }]
      };
      card.selectedVersionIdx = getPreferredVersionIdx(card);
      return card;
    }

    function normalizeArkhamCard(raw) {
      const code = raw.code || '01001';
      const imageUrl = raw.imagesrc ? (raw.imagesrc.startsWith('http') ? raw.imagesrc : `https://arkhamdb.com${raw.imagesrc}`) : '';
      const card = {
        id: `ahc_${code}`,
        sourceGame: 'AHC',
        name: raw.name,
        category: inferEclecticaCategory(raw.type_name),
        colorText: raw.faction_name || 'Neutral',
        rarity: 'Fixed',
        numericCost: Math.max(0, Number(raw.cost) || 0),
        atkNum: null,
        defNum: raw.health !== undefined ? Number(raw.health) : null,
        originalYear: 2016,
        isDigitalOnly: false,
        statsText: `${raw.faction_name || ''} · Cost ${raw.cost ?? '-'}`,
        typeLine: `${raw.type_name || 'Card'}${raw.traits ? ' — ' + raw.traits : ''}`,
        rulesText: stripHtmlTags(raw.text) || 'Arkham Horror LCG card.',
        selectedVersionIdx: 0,
        versions: [{ label: `1st: ${raw.pack_name || 'Core Set'} (#${code})`, setInfo: raw.pack_name || 'Arkham Horror LCG', year: 2016, imageUrl }]
      };
      card.selectedVersionIdx = getPreferredVersionIdx(card);
      return card;
    }

    function normalizeLotrCard(raw) {
      const code = raw.code || '01001';
      const imageUrl = raw.imagesrc ? (raw.imagesrc.startsWith('http') ? raw.imagesrc : `https://ringsdb.com${raw.imagesrc}`) : '';
      const card = {
        id: `lotr_${code}`,
        sourceGame: 'LOTR',
        name: raw.name,
        category: inferEclecticaCategory(raw.type_name),
        colorText: raw.sphere_name || 'Neutral',
        rarity: 'Fixed',
        numericCost: Math.max(0, Number(raw.cost) || 0),
        atkNum: raw.attack !== undefined ? Number(raw.attack) : null,
        defNum: raw.defense !== undefined ? Number(raw.defense) : null,
        originalYear: 2011,
        isDigitalOnly: false,
        statsText: `${raw.sphere_name || ''} · Cost ${raw.cost ?? '-'}`,
        typeLine: `${raw.type_name || 'Card'}${raw.traits ? ' — ' + raw.traits : ''}`,
        rulesText: stripHtmlTags(raw.text) || 'Lord of the Rings LCG card.',
        selectedVersionIdx: 0,
        versions: [{ label: `1st: ${raw.pack_name || 'Core Set'} (#${code})`, setInfo: raw.pack_name || 'LOTR LCG', year: 2011, imageUrl }]
      };
      card.selectedVersionIdx = getPreferredVersionIdx(card);
      return card;
    }

    function normalizeMarvelCard(raw) {
      const code = raw.code || '01001';
      const imageUrl = raw.imagesrc ? (raw.imagesrc.startsWith('http') ? raw.imagesrc : `https://marvelcdb.com${raw.imagesrc}`) : '';
      const card = {
        id: `mc_${code}`,
        sourceGame: 'MC',
        name: raw.name,
        category: inferEclecticaCategory(raw.type_name),
        colorText: raw.faction_name || 'Neutral',
        rarity: 'Fixed',
        numericCost: Math.max(0, Number(raw.cost) || 0),
        atkNum: raw.attack !== undefined ? Number(raw.attack) : null,
        defNum: raw.health !== undefined ? Number(raw.health) : null,
        originalYear: 2019,
        isDigitalOnly: false,
        statsText: `${raw.faction_name || ''} · Cost ${raw.cost ?? '-'}`,
        typeLine: `${raw.type_name || 'Card'}${raw.traits ? ' — ' + raw.traits : ''}`,
        rulesText: stripHtmlTags(raw.text) || 'Marvel Champions LCG card.',
        selectedVersionIdx: 0,
        versions: [{ label: `1st: ${raw.pack_name || 'Core Set'} (#${code})`, setInfo: raw.pack_name || 'Marvel Champions', year: 2019, imageUrl }]
      };
      card.selectedVersionIdx = getPreferredVersionIdx(card);
      return card;
    }

    const CONQUEST_JSON_FILES = [
      'champions.json',
      'core.json',
      'deathworld.json',
      'legion_of_death.json',
      'markers_and_planets.json',
      'planet_fall.json',
      'the_great_devourer.json',
      'warlord.json'
    ];

    const CONQUEST_CARD_IMAGE_ALIASES = {
      strakenscunning: "Straken's_Cunning",
      heraldofthewaaagh: 'Herald_of_the_WAAGH!',
      biggaisbetta: 'Bigga_Is_Betta',
      kabalitestrikeforce: 'Kabalite_Strike_Force',
      gorguldaslaya: 'Gorgul_Da_Slaya',
      corruptedclawedfiend: 'Corrupted_Clawed_Fiend',
      repent: 'Repent!',
      hotshotlaspistol: 'Hot-Shot_Laspistol',
      towerofworhship: 'Tower_of_Worship',
      acceptanychallenge: 'Accept_Any_Challenge',
      bloodforthebloodgod: 'Blood_For_The_Blood_God!',
      frontlineardboyz: "Front_Line_'Ard_Boyz",
      subjectox62113: 'Subject_Omega-X62113',
      reclusiantemplars: 'Reclusiam_Templars',
      deathguardinfantry: 'Death_Guard_Infantry',
      launchdasnots: 'Launch_da_Snots',
      ksimyenorbitalcity: "Ksi'm'yen_Orbital_City",
      ancientkeeperofsecrets: 'Ancient_Keeper_of_Secrets'
    };

    function getConquestCardImageUrl(name, type) {
      if (!name || ['Planet', 'Dial', 'Skull', 'Initiative'].includes(type)) return '';
      const imageKey = name.toLowerCase().replace(/[^a-z0-9]/g, '');
      const imageName = CONQUEST_CARD_IMAGE_ALIASES[imageKey] || name.replace(/\s+/g, '_');
      return `https://raw.githubusercontent.com/C-C-Coalback/Conquest-LCG-Site/main/staticfiles/images/CardImages/${encodeURIComponent(imageName).replace(/'/g, '%27')}.jpg`;
    }

    function normalizeConquestCard(raw, index) {
      const readNumber = value => value !== undefined && value !== null && String(value).trim() !== '' && Number.isFinite(Number(value))
        ? Number(value)
        : null;
      const name = String(raw.Name || '').trim();
      const type = String(raw.Type || 'Card').trim();
      const faction = String(raw.Faction || '').trim();
      const traits = Array.isArray(raw.Traits) ? raw.Traits.join('. ') : String(raw.Traits || '').trim();
      const setName = String(raw.Set || raw.Cycle || 'Conquest').trim();
      const cardNumber = String(raw.CardNumber || '').trim();
      const lowerType = type.toLowerCase();
      const rawId = String(raw.OctgnId || `${setName}_${cardNumber || index}`).trim();
      const id = `conquest_${rawId.toLowerCase().replace(/[^a-z0-9_-]/g, '_')}`;
      const squadValue = String(raw.Squad || '').trim();
      const signatureSquadId = squadValue
        ? `conquest_squad_${squadValue.toLowerCase().replace(/[^a-z0-9_-]/g, '_')}`
        : '';
      const imageUrl = getConquestCardImageUrl(name, type);
      const cost = readNumber(raw.Cost);
      const command = readNumber(raw.Command);
      const attack = readNumber(raw.Attack);
      const health = readNumber(raw.Health);
      const shields = readNumber(raw.Shield);
      const bloodiedAttack = readNumber(raw.Alt?.Attack);
      const bloodiedHealth = readNumber(raw.Alt?.Health);
      const stats = [
        `Cost ${cost ?? '-'}`,
        command !== null && `Command ${command}`,
        attack !== null && `ATK ${attack}`,
        health !== null && `HP ${health}`,
        shields !== null && `Shields ${shields}`,
        raw.Alt?.AltType && bloodiedAttack !== null && `Bloodied ATK ${bloodiedAttack}`,
        raw.Alt?.AltType && bloodiedHealth !== null && `Bloodied HP ${bloodiedHealth}`,
        type === 'Planet' && raw.PlanetMaterial && `Material ${raw.PlanetMaterial}`,
        type === 'Planet' && raw.PlanetTech && `Tech ${raw.PlanetTech}`,
        type === 'Planet' && raw.PlanetStrongpoint && `Strongpoint ${raw.PlanetStrongpoint}`
      ].filter(Boolean);
      const rulesText = [
        raw.Text,
        raw.ErrataText && `Errata: ${raw.ErrataText}`,
        raw.Alt?.Text && `${raw.Alt.AltType || 'Alternate'} side: ${raw.Alt.Text}`,
        raw.Flavor && `Flavor: ${raw.Flavor}`
      ].filter(Boolean).join('\n\n');
      const card = {
        id,
        sourceGame: 'CONQUEST',
        name: name || `Conquest Card ${index + 1}`,
        category: lowerType === 'warlord'
          ? 'Hero / Leader'
          : lowerType === 'army' || lowerType === 'synapse'
            ? 'Creature / Entity'
            : lowerType === 'planet'
              ? 'Land / Location'
              : inferEclecticaCategory(type),
        colorText: faction || 'Neutral',
        rarity: 'Fixed',
        numericCost: Math.max(0, cost ?? 0),
        atkNum: attack,
        defNum: health,
        originalYear: 2014,
        isDigitalOnly: false,
        statsText: stats.join(' · ') || type,
        typeLine: `${type}${traits ? ` — ${traits}` : ''}`,
        rulesText: stripHtmlTags(rulesText) || 'Warhammer 40,000: Conquest card.',
        typeCode: type,
        faction,
        traits,
        commandIcons: command,
        shields,
        signatureSquadId,
        signatureWarlordId: '',
        signatureSquadCardIds: [],
        nativeRole: lowerType === 'warlord' ? 'Warlord' : '',
        nativeCornerboardEligible: lowerType === 'warlord',
        startingDeckSize: 50,
        startingDeckFractionPercent: getStartingDeckFractionPercent('CONQUEST'),
        selectedVersionIdx: 0,
        versions: [{
          label: `1st: ${setName}${cardNumber ? ` (#${cardNumber})` : ''}`,
          setInfo: `Warhammer 40,000: Conquest (${setName})`,
          year: 2014,
          imageUrl
        }]
      };
      card.selectedVersionIdx = getPreferredVersionIdx(card);
      return card;
    }

    async function getCompleteConquestPool() {
      if (state.apiCaches.conquest && state.apiCaches.conquest.length > 0) return state.apiCaches.conquest;
      const fromIdb = await idbGetDataset('norm_conquest_v2');
      if (Array.isArray(fromIdb) && fromIdb.length > 0) {
        state.apiCaches.conquest = fromIdb;
        return fromIdb;
      }

      const groups = await Promise.all(CONQUEST_JSON_FILES.map(async file => {
        const path = `fantasy_flight_games/${file}`;
        const encodedPath = path.split('/').map(encodeURIComponent).join('/');
        const cards = await fetchWithCorsMirrorFallback([
          `https://raw.githubusercontent.com/rgmc4/warhammer_40K_conquest_card_data/master/${encodedPath}`,
          `https://cdn.jsdelivr.net/gh/rgmc4/warhammer_40K_conquest_card_data@master/${encodedPath}`
        ]);
        if (!Array.isArray(cards)) {
          throw new Error(`Could not load Conquest card data file "${file}".`);
        }
        return cards;
      }));

      const uniqueCards = new Map();
      groups.flat().forEach((raw, index) => {
        if (!raw || typeof raw !== 'object' || !raw.Name) return;
        const card = normalizeConquestCard(raw, index);
        if (!uniqueCards.has(card.id)) uniqueCards.set(card.id, card);
      });
      const cards = Array.from(uniqueCards.values());
      const squadGroups = new Map();
      cards.forEach(card => {
        if (!card.signatureSquadId) return;
        if (!squadGroups.has(card.signatureSquadId)) squadGroups.set(card.signatureSquadId, []);
        squadGroups.get(card.signatureSquadId).push(card);
      });
      squadGroups.forEach(squadCards => {
        const warlord = squadCards.find(card => card.nativeCornerboardEligible);
        const squadCardIds = squadCards.map(card => card.id);
        squadCards.forEach(card => {
          card.signatureWarlordId = warlord?.id || '';
          card.signatureSquadCardIds = squadCardIds.filter(id => id !== card.id);
        });
      });
      cards.sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
      if (cards.length === 0) {
        throw new Error('Conquest card source returned no valid card records.');
      }

      state.apiCaches.conquest = cards;
      idbSetDataset('norm_conquest_v2', cards);
      return cards;
    }

    function decodeWarpforgeText(value) {
      return new DOMParser()
        .parseFromString(String(value ?? ''), 'text/html')
        .documentElement.textContent.trim();
    }

    function normalizeWarpforgeCard(raw, index) {
      const readNumber = value => value !== undefined && value !== null && String(value).trim() !== '' && Number.isFinite(Number(value))
        ? Number(value)
        : null;
      const rawId = String(raw.id ?? `card-${index + 1}`).trim();
      const name = decodeWarpforgeText(raw.name) || `Warpforge Card ${index + 1}`;
      const sourceImageUrl = String(raw.image || '').trim();
      const faction = decodeWarpforgeText(raw.faction);
      const army = decodeWarpforgeText(raw.army);
      const imageFileName = sourceImageUrl.split(/[/?#]/).pop();
      const imageUrl = sourceImageUrl.startsWith('https://warpforge-deck.com/img/CardImages/') && faction && army && imageFileName
        ? `https://warpforge-deck.com/img/CardImages/${encodeURIComponent(faction)}/${encodeURIComponent(army.replace(/\s+/g, ''))}/${imageFileName}`
        : sourceImageUrl;
      const imageFile = imageFileName.toLowerCase();
      const imageType = imageFile.match(/_(warlord|war|strat|offensive|inf|veh|mon|monster|drone|battlesuit)_/)?.[1] || '';
      const type = imageType === 'war' || imageType === 'warlord'
        ? 'Warlord'
        : imageType === 'strat' || imageType === 'offensive'
          ? 'Stratagem'
          : 'Troop';
      const traitDetails = Array.isArray(raw.traits)
        ? raw.traits.map(trait => ({
          name: decodeWarpforgeText(trait?.name || trait?.trait?.name).toLowerCase(),
          value: decodeWarpforgeText(trait?.value ?? trait?.pivot?.value),
          text: decodeWarpforgeText(trait?.text ?? trait?.pivot?.text)
        })).filter(trait => trait.name)
        : [];
      const traits = traitDetails.map(trait => [trait.name, trait.value, trait.text].filter(Boolean).join(' '));
      const cost = readNumber(raw.cost);
      const meleeAttack = readNumber(raw.melee_attack);
      const rangedAttack = readNumber(raw.range_attack);
      const health = readNumber(raw.max_health);
      const armour = readNumber(raw.armour);
      const rarity = decodeWarpforgeText(raw.rarity) || 'Unknown';
      const description = decodeWarpforgeText(raw.description);
      const rarityId = { Common: 1, Rare: 2, Epic: 3, Legendary: 4, Special: 5 }[rarity] || 5;
      const armyFrameName = army.replace(/\s+/g, '');
      const frameKind = type === 'Stratagem' ? 'stratagem' : 'troop';
      const officialCardFrameUrl = faction && armyFrameName
        ? `https://warpforge-deck.com/img/cardFrame/${encodeURIComponent(faction)}/40k_Cardframe_${frameKind}_${encodeURIComponent(armyFrameName)}_tier1.png`
        : '';
      const officialCardMaskUrl = faction && armyFrameName
        ? `https://warpforge-deck.com/img/cardFrame/${encodeURIComponent(faction)}/40k_Cardframe_${frameKind}_${encodeURIComponent(armyFrameName)}_tier1_mask.png`
        : '';
      const artFallbackImageUrl = imageUrl.replace(/_full(?=\.png(?:\.webp)?(?:[?#]|$))/i, '');
      const unitType = {
        inf: 'Infantry',
        veh: 'Vehicle',
        mon: 'Monster',
        monster: 'Monster',
        drone: 'Drone',
        battlesuit: 'Battlesuit'
      }[imageType] || '';
      const rawSpellType = decodeWarpforgeText(raw.spell_type || raw.spellType || '');
      const spellTrait = traitDetails.find(trait => ['offensive', 'defensive'].includes(trait.name));
      const spellType = imageType === 'offensive'
        ? 'Offensive'
        : /^(offensive|defensive)$/i.test(rawSpellType)
          ? rawSpellType
          : spellTrait?.name
            ? spellTrait.name.charAt(0).toUpperCase() + spellTrait.name.slice(1)
            : '';
      const stats = [
        `Energy ${cost ?? '-'}`,
        meleeAttack !== null && `Melee ${meleeAttack}`,
        rangedAttack !== null && `Ranged ${rangedAttack}`,
        health !== null && `HP ${health}`,
        armour !== null && `Armour ${armour}`
      ].filter(Boolean);

      const card = {
        id: `warpforge_${rawId.toLowerCase().replace(/[^a-z0-9_-]/g, '_')}`,
        sourceGame: 'WARPFORGE',
        name,
        category: type === 'Warlord'
          ? 'Hero / Leader'
          : type === 'Troop'
            ? 'Creature / Entity'
            : 'Spell / Action',
        colorText: [faction, army].filter(Boolean).join(' · ') || 'Neutral',
        rarity,
        rarityId,
        numericCost: Math.max(0, cost ?? 0),
        hasPrintedCost: cost !== null && cost >= 0,
        atkNum: meleeAttack,
        defNum: health,
        originalYear: 2023,
        isDigitalOnly: true,
        statsText: stats.join(' · ') || type,
        typeLine: `${type}${traits.length ? ` — ${traits.join(', ')}` : ''}`,
        rulesText: description || 'No rules text available.',
        typeCode: type,
        artImageUrl: imageUrl,
        artFallbackImageUrl,
        officialCardFrameUrl,
        officialCardMaskUrl,
        faction,
        army,
        traits: traits.join(', '),
        traitDetails,
        unitType,
        spellType,
        meleeAttack,
        rangedAttack,
        armour,
        nativeRole: type === 'Warlord' ? 'Warlord' : '',
        nativeCornerboardEligible: type === 'Warlord',
        startingDeckSize: 30,
        startingDeckFractionPercent: getStartingDeckFractionPercent('WARPFORGE'),
        selectedVersionIdx: 0,
        versions: [{
          label: `1st: Warpforge (${rarity})`,
          setInfo: `Warhammer 40,000: Warpforge (${faction || army || 'All factions'})`,
          year: 2023,
          imageUrl,
          artImageUrl: imageUrl,
          artFallbackImageUrl,
          officialCardFrameUrl,
          officialCardMaskUrl
        }]
      };
      card.selectedVersionIdx = getPreferredVersionIdx(card);
      return card;
    }

    async function getCompleteWarpforgePool() {
      if (state.apiCaches.warpforge && state.apiCaches.warpforge.length > 0) return state.apiCaches.warpforge;
      const fromIdb = await idbGetDataset('norm_warpforge_v4');
      if (Array.isArray(fromIdb) && fromIdb.length > 0) {
        state.apiCaches.warpforge = fromIdb;
        return fromIdb;
      }

      const metadata = await fetchWithCorsMirrorFallback([
        'https://raw.githubusercontent.com/dragogodev/cgs/master/Warpforge/cgs.json',
        'https://cdn.jsdelivr.net/gh/dragogodev/cgs@master/Warpforge/cgs.json'
      ]);
      if (!metadata || typeof metadata.allCardsUrl !== 'string' || typeof metadata.cardDataIdentifier !== 'string') {
        throw new Error('Warpforge metadata did not include a valid card-data URL and identifier.');
      }

      const data = await fetchWithCorsMirrorFallback([
        metadata.allCardsUrl,
        'https://cdn.jsdelivr.net/gh/dragogodev/cgs@master/Warpforge/AllCards.json'
      ]);
      const rawCards = data?.[metadata.cardDataIdentifier];
      if (!Array.isArray(rawCards)) {
        throw new Error('Warpforge card data did not include the expected cards array.');
      }

      const cards = rawCards
        .filter(raw => raw && typeof raw === 'object' && raw.id)
        .map(normalizeWarpforgeCard)
        .sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
      if (cards.length === 0) {
        throw new Error('Warpforge card source returned no valid card records.');
      }

      state.apiCaches.warpforge = cards;
      idbSetDataset('norm_warpforge_v4', cards);
      return cards;
    }

    // =========================================================================

Object.assign(window, {
  buildVectorGameLogoSvg,
  renderHomepagePerimeterLogos,
  inferEclecticaCategory,
  SCRYFALL_REQUEST_INTERVAL_MS,
  SCRYFALL_RATE_LIMIT_COOLDOWN_MS,
  SCRYFALL_COOLDOWN_STORAGE_KEY,
  SCRYFALL_NEXT_REQUEST_STORAGE_KEY,
  SCRYFALL_REQUEST_LOCK_NAME,
  scryfallRequestQueue,
  scryfallNextRequestAt,
  scryfallBlockedUntil,
  readScryfallCooldownUntil,
  readScryfallNextRequestAt,
  fetchScryfallJson,
  normalizeScryfallFaces,
  isUniversesBeyondScryfallPrinting,
  selectDefaultScryfallPrinting,
  searchQueryExcludesEnglish,
  getScryfallLanguageConstraint,
  normalizeScryfallCard,
  ensureOriginalSearchPrinting,
  hydrateScryfallAllPrintings,
  normalizeYugiohCard,
  normalizePokemonCard,
  stripHtmlTags,
  HS_SET_ORDER,
  normalizeHearthstoneGroup,
  normalizeSwuRawCard,
  normalizeBuiltInDatabaseEntry,
  normalizeLorcanaCard,
  normalizeDigimonCard,
  normalizeNetrunnerCard,
  normalizeArkhamCard,
  normalizeLotrCard,
  normalizeMarvelCard,
  CONQUEST_JSON_FILES,
  CONQUEST_CARD_IMAGE_ALIASES,
  getConquestCardImageUrl,
  normalizeConquestCard,
  getCompleteConquestPool,
  decodeWarpforgeText,
  normalizeWarpforgeCard,
  getCompleteWarpforgePool,
});
