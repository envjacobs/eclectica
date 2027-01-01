'use strict';

// =========================================================================
// 17. CARD INSPECTOR MODAL, VAULT, INFORMATION PAGE, AUTH MODAL, &amp; EVENTS
// =========================================================================
function ensureInspectorAccessibilityPanel() {
  let box = document.getElementById('inspectorAccessibilityBox');
  if (box) return box;

  const oracleEl = document.getElementById('inspectorOracleText');
  const oracleWrapper = oracleEl?.closest('.bg-abyss-950');
  if (!oracleWrapper || !oracleWrapper.parentElement) return null;

  box = document.createElement('div');
  box.id = 'inspectorAccessibilityBox';
  box.className = 'bg-abyss-950 border border-sky-500/40 rounded-xl p-3 space-y-2';
  box.innerHTML = `
    <div>Card Accessibility &amp; Metron Requirements</div>
    <div></div>
  `;
  oracleWrapper.insertAdjacentElement('afterend', box);
  return box;
}

function renderInspectorAccessibilityDetails(card, activeDeck, activeFmt) {
  const box = ensureInspectorAccessibilityPanel();
  if (!box) return;
  const contentEl = document.getElementById('inspectorAccessibilityContent') || box;

  if (typeof buildCardAccessibilityDetailHtml === 'function') {
    contentEl.innerHTML = buildCardAccessibilityDetailHtml(card, activeDeck, activeFmt);
    return;
  }

  const profile = typeof extractCardMetametronicProfile === 'function'
    ? extractCardMetametronicProfile(card)
    : null;

  const isoList = profile?.isometronic?.length
    ? profile.isometronic.map(req => escapeXml(typeof formatOrientationShortLabel === 'function' ? formatOrientationShortLabel(req) : String(req))).join(', ')
    : 'None (unparticularized / generic)';
  const nonIsoList = profile?.nonisometronic?.length
    ? profile.nonisometronic.map(req => escapeXml(typeof formatOrientationShortLabel === 'function' ? formatOrientationShortLabel(req) : String(req))).join(', ')
    : 'None';
  const ambiList = profile?.ambimetronic?.length
    ? profile.ambimetronic.map(key => `${escapeXml(typeof formatOrientationShortLabel === 'function' ? formatOrientationShortLabel(key) : String(key))}${card?.sourceGame === 'SWU' ? ' (+2 tax if unpermitted)' : ''}`).join(', ')
    : '';

  contentEl.innerHTML = `
    <div><span>Isometronic:</span> ${isoList}</div>
    <div><span>Nonisometronic:</span> ${nonIsoList}</div>
    ${ambiList ? `<div><span>Ambimetronic:</span> ${ambiList}</div>` : ''}
  `;
}

async function openCardInspector(card, deckContext = null) {
  if (!card) return;
  applyCustomVersionsToCard(card);
  const modal = document.getElementById('cardInspectorModal');
  if (!modal) return;
  const theme = getBadgeStyleForGame(card.sourceGame);
  let selectedFaceIdx = 0;

  modal.classList.remove('hidden');
  modal.classList.add('flex');

  const renderModalContents = () => {
    const activeIdx = deckContext
      ? getPreferredVersionIdx(card, deckContext)
      : card._searchPrintingSpecified && Number.isInteger(card.searchVersionIdx)
        ? card.searchVersionIdx
        : getPreferredVersionIdx(card);
    const ver = getActiveVersion(card, activeIdx);
    const versions = card.versions || [ver];
    const activeFaces = ver.faces?.length ? ver.faces : card.faces;
    const faces = Array.isArray(activeFaces) && activeFaces.length ? activeFaces : null;
    const selectedFace = faces?.[Math.min(selectedFaceIdx, faces.length - 1)];

    // Reset gallery status so MTG status messages never bleed onto SWU/YGO/PKM/etc.
    const statusEl = document.getElementById('inspectorGalleryStatus');
    if (statusEl) {
      statusEl.textContent = versions.length > 1
        ? `${versions.length} printings available (click to set default)`
        : '1st / Original printing';
    }

    const badge = document.getElementById('inspectorGameBadge');
    if (badge) {
      badge.textContent = card.sourceGame;
      badge.setAttribute('style', theme.badgeStyle);
      badge.className = 'px-2.5 py-0.5 rounded-md text-xs font-mono font-extrabold uppercase tracking-wider border shadow';
    }

    const setText = (id, text) => {
      const el = document.getElementById(id);
      if (el) el.textContent = text;
    };
    setText('inspectorCardName', selectedFace?.name || card.name);
    setText('inspectorCategory', card.category || 'Universal Card');
    setText('inspectorOriginalYear', String(card.originalYear || ver.year || '—'));
    setText('inspectorStats', selectedFace?.statsText || card.statsText || '—');
    setText('inspectorTypeLine', selectedFace?.typeLine || card.typeLine || '—');
    setText('inspectorSetInfo', ver.setInfo || '');
    setText('inspectorOracleText', card.sourceGame === 'WARPFORGE'
      ? getWarpforgeRulesText(card)
      : selectedFace?.rulesText || card.rulesText || 'No rules text.');

    const activeDeckObj = getActiveDeck();
    const activeFmt = getActiveFormat();
    renderInspectorAccessibilityDetails(card, activeDeckObj, activeFmt);

    const imgContainer = document.getElementById('inspectorImageContainer');
    if (imgContainer) {
      imgContainer.innerHTML = `
        <div class="tcg-aspect w-full">${renderCardVisualHtml(card, '', activeIdx, selectedFaceIdx)}</div>
      `;
    }
    const faceControls = document.getElementById('inspectorCardFaceControls');
    if (faceControls) {
      faceControls.classList.toggle('hidden', !faces || faces.length < 2);
      faceControls.innerHTML = faces && faces.length > 1
      ? faces.map((face, idx) => `
          <button type="button" data-inspector-face="${idx}" aria-pressed="${idx === selectedFaceIdx}" class="rounded-lg border px-2 py-1 text-[10px] ${idx === selectedFaceIdx ? 'border-sky-400 bg-sky-500/20 text-sky-100' : 'border-abyss-600 text-slate-300'}">
            ${escapeXml(face.name || `Face ${idx + 1}`)}
          </button>
        `).join('')
        : '';
      faceControls.querySelectorAll('[data-inspector-face]').forEach(button => {
        button.addEventListener('click', () => {
          selectedFaceIdx = Number(button.dataset.inspectorFace);
          renderModalContents();
        });
      });
    }

    // Bookmark button state inside Card Inspector
    const bmBtn = document.getElementById('inspectorBookmarkBtn');
    const bmIcon = document.getElementById('inspectorBookmarkIcon');
    const bmLabel = document.getElementById('inspectorBookmarkLabel');
    if (bmBtn && bmIcon && bmLabel) {
      const updateBmButton = () => {
        const isBm = isCardBookmarked(card);
        bmIcon.textContent = isBm ? '★' : '☆';
        bmLabel.textContent = isBm ? 'Bookmarked (Click to Remove)' : 'Bookmark Card (Save Without Adding)';
        bmBtn.className = isBm
          ? 'w-full max-w-[290px] py-2 px-3 rounded-xl bg-starlight-300/20 hover:bg-starlight-300/30 border border-starlight-300 text-starlight-200 font-bold text-xs flex items-center justify-center gap-2 transition cursor-pointer'
          : 'w-full max-w-[290px] py-2 px-3 rounded-xl bg-abyss-950 hover:bg-abyss-800 border border-starlight-300/50 text-starlight-200 font-bold text-xs flex items-center justify-center gap-2 transition cursor-pointer';
      };
      updateBmButton();
      bmBtn.onclick = () => {
        const added = toggleCardBookmark(card);
        updateBmButton();
        if (state.searchResults.length > 0) renderSearchResults();
        showToast(added ? `Bookmarked ${card.name}` : `Removed bookmark for ${card.name}`, 'gold');
      };
    }

    // Preferred Version FOR THIS SPECIFIC DECK
    const deckVerBox = document.getElementById('inspectorDeckSpecificVersionBox');
    const deckVerSelect = document.getElementById('inspectorDeckVersionSelect');
    if (deckVerBox && deckVerSelect) {
      if (activeDeckObj && !state.sharedViewData) {
        deckVerBox.classList.remove('hidden');
        const key = getCardPreferenceKey(card);
        const hasDeckOverride = activeDeckObj.deckPreferredVersions && activeDeckObj.deckPreferredVersions[key] !== undefined;
        const deckOverrideIdx = hasDeckOverride ? getPreferredVersionIdx(card, activeDeckObj) : -1;

        const globalIdx = getPreferredVersionIdx(card, { deckPreferredVersions: {} });
        deckVerSelect.innerHTML = `<option value="-1">Use Global Default (${escapeXml(versions[globalIdx]?.label || '1st Printing')})</option>` +
          versions.map((v, idx) =>
            `<option value="${idx}">This Deck Only: ${escapeXml(v.label)}</option>`
          ).join('');
        deckVerSelect.value = String(deckOverrideIdx);

        deckVerSelect.onchange = (e) => {
          const chosen = Number(e.target.value);
          if (chosen === -1) {
            clearDeckSpecificPreferredVersion(card);
            showToast(`Cleared deck-specific override for "${activeDeckObj.name}"`, 'info');
          } else {
            setDeckSpecificPreferredVersion(card, chosen);
            showToast(`Set preferred printing specifically for "${activeDeckObj.name}"`, 'gold');
          }
          syncAllViews();
          renderModalContents();
        };
      } else {
        deckVerBox.classList.add('hidden');
      }
    }

    setText('inspectorVersionCountBadge', `${versions.length} Printing(s)`);
    const verSelect = document.getElementById('inspectorVersionSelect');
    if (verSelect) {
      const globalIdx = getPreferredVersionIdx(card, { deckPreferredVersions: {} });
      verSelect.innerHTML = versions.map((v, idx) =>
        `<option value="${idx}">${escapeXml(v.label)}</option>`
      ).join('');
      verSelect.value = String(globalIdx);

      verSelect.onchange = (e) => {
        setPreferredVersionForCard(card, Number(e.target.value));
        syncAllViews();
        renderModalContents();
        showToast('Saved global default printing for this card', 'gold');
      };
    }

    const galleryEl = document.getElementById('inspectorPrintingsGallery');
    const customVersionForm = document.getElementById('inspectorCustomVersionForm');
    if (customVersionForm) {
      customVersionForm.classList.toggle('hidden', Boolean(state.sharedViewData));
      customVersionForm.onsubmit = async (event) => {
        event.preventDefault();
        const fileInput = document.getElementById('inspectorCustomVersionFile');
        const submitButton = customVersionForm.querySelector('button[type="submit"]');
        const file = fileInput?.files?.[0];
        if (!file) {
          showToast('Choose an image for the custom version.', 'error');
          return;
        }

        if (submitButton) submitButton.disabled = true;
        try {
          const imageUrl = await optimizeCustomVersionImage(file);
          const label = document.getElementById('inspectorCustomVersionLabel')?.value.trim() || '';
          const setInfo = document.getElementById('inspectorCustomVersionSet')?.value.trim() || '';
          const year = Number(document.getElementById('inspectorCustomVersionYear')?.value) || new Date().getFullYear();
          if (!label) {
            showToast('Enter a label for the custom version.', 'error');
            return;
          }

          const version = {
            id: `custom_upload_${Date.now()}`,
            label,
            setInfo: setInfo || 'Custom Upload',
            year,
            imageUrl
          };
          const key = getCardPreferenceKey(card);
          if (!Array.isArray(state.customCardVersions[key])) state.customCardVersions[key] = [];
          state.customCardVersions[key].push(version);
          state.decks.forEach(deck => (deck.cards || []).forEach(deckCard => {
            if (getCardPreferenceKey(deckCard) === key) applyCustomVersionsToCard(deckCard);
          }));
          state.bookmarkedCards.forEach(bookmark => {
            if (getCardPreferenceKey(bookmark) === key) applyCustomVersionsToCard(bookmark);
          });
          state.customCardPool.forEach(customCard => {
            if (getCardPreferenceKey(customCard) === key) applyCustomVersionsToCard(customCard);
          });
          applyCustomVersionsToCard(card);
          const addedVersionIdx = card.versions.findIndex(existing => existing.id === version.id);
          setPreferredVersionForCard(card, addedVersionIdx);
          customVersionForm.reset();
          syncAllViews();
          if (state.searchResults.length > 0) renderSearchResults();
          renderModalContents();
          showToast('Uploaded custom version and saved it to this card.', 'success');
        } catch (error) {
          console.error('Custom card version upload failed:', error);
          showToast(`Could not add custom version: ${error.message}`, 'error');
        } finally {
          if (submitButton) submitButton.disabled = false;
        }
      };
    }
    if (galleryEl) {
      galleryEl.innerHTML = versions.map((v, idx) => {
        const isSelected = idx === activeIdx;
        return `
          <button type="button" data-gallery-ver-idx="${idx}" title="${escapeXml(v.label)}" aria-label="${escapeXml(v.label)}" aria-pressed="${isSelected}" class="relative tcg-aspect rounded-lg overflow-hidden border-2 transition cursor-pointer ${
            isSelected ? 'border-starlight-300 ring-2 ring-starlight-300/60 z-10' : 'border-abyss-700 hover:border-starlight-200 opacity-80 hover:opacity-100'
          }">
            ${renderCardVisualHtml(card, '', idx)}
            <span class="absolute bottom-0 inset-x-0 bg-abyss-950/90 text-[8px] font-mono text-center text-starlight-100 truncate px-0.5">${escapeXml(v.year || '')}</span>
          </button>
        `;
      }).join('');

      galleryEl.querySelectorAll('[data-gallery-ver-idx]').forEach(btn => {
        btn.addEventListener('click', () => {
          setPreferredVersionForCard(card, Number(btn.dataset.galleryVerIdx));
          syncAllViews();
          renderModalContents();
          showToast('Saved preferred printing as default for this card', 'gold');
        });
      });
    }

    const deckZoneBox = document.getElementById('inspectorDeckZoneBox');
    const tagsSection = document.getElementById('inspectorDeckTagsSection');
    const zoneActions = document.getElementById('inspectorDeckZoneActions');
    if (deckZoneBox && tagsSection && zoneActions) {
      if (activeDeckObj && !state.sharedViewData) {
        deckZoneBox.classList.remove('hidden');
        zoneActions.innerHTML = DECK_ZONES.map(zone => {
          const entry = getDeckZoneCards(activeDeckObj, zone.id).find(item => item.id === card.id);
          const quantity = Number(entry?.quantity) || 0;
          return `
            <div class="flex items-center justify-between gap-2 text-xs text-starlight-100">
              <span>${escapeXml(zone.label)} <span class="text-slate-400">(${quantity})</span></span>
              <div class="flex gap-1">
                <button type="button" data-zone-remove="${escapeXml(zone.id)}" ${quantity === 0 ? 'disabled' : ''} aria-label="Remove one from ${escapeXml(zone.label)}" class="w-7 h-7 rounded bg-abyss-800 hover:bg-rose-600 disabled:opacity-40 disabled:cursor-not-allowed">−</button>
                <button type="button" data-zone-add="${escapeXml(zone.id)}" aria-label="Add one to ${escapeXml(zone.label)}" class="w-7 h-7 rounded bg-abyss-800 hover:bg-emerald-600">+</button>
              </div>
            </div>
          `;
        }).join('');
        zoneActions.querySelectorAll('[data-zone-add]').forEach(button => {
          button.onclick = () => {
            addCardToDeck(card, 1, button.dataset.zoneAdd);
            renderModalContents();
          };
        });
        zoneActions.querySelectorAll('[data-zone-remove]').forEach(button => {
          button.onclick = () => {
            removeOneCardFromZone(card.id, button.dataset.zoneRemove);
            renderModalContents();
          };
        });

        const deckEntry = getDeckZoneCards(activeDeckObj).find(entry => entry.id === card.id);
        if (deckEntry) {
          tagsSection.classList.remove('hidden');
          const tags = deckEntry.tags || [];
          const chipsEl = document.getElementById('inspectorTagsChips');
          if (chipsEl) {
            chipsEl.innerHTML = tags.length > 0
              ? tags.map(t => `
                  <span class="inline-flex items-center gap-1 rounded bg-sky-500/20 border border-sky-400/40 px-2 py-0.5 text-xs text-sky-200">
                    #${escapeXml(t)}
                    <button type="button" data-insp-del-tag="${escapeXml(t)}" aria-label="Remove tag ${escapeXml(t)}" class="hover:text-rose-300">×</button>
                  </span>
                `).join('')
              : '<span>No tags assigned to this card yet.</span>';

            chipsEl.querySelectorAll('[data-insp-del-tag]').forEach(btn => {
              btn.addEventListener('click', () => {
                removeTagFromDeckCard(deckEntry.id, btn.dataset.inspDelTag);
                renderModalContents();
              });
            });
          }

          const addTagBtn = document.getElementById('inspectorAddTagBtn');
          if (addTagBtn) {
            addTagBtn.onclick = () => {
              const inp = document.getElementById('inspectorNewTagInput');
              if (inp && inp.value.trim()) {
                addTagToDeckCard(deckEntry.id, inp.value.trim());
                inp.value = '';
                renderModalContents();
              }
            };
          }
        } else {
          tagsSection.classList.add('hidden');
        }
      } else {
        deckZoneBox.classList.add('hidden');
        tagsSection.classList.add('hidden');
      }
    }

    const recordInput = document.getElementById('inspectorRecordInput');
    const globalPointInput = document.getElementById('inspectorGlobalPointInput');
    const saveGlobalValuesBtn = document.getElementById('inspectorSaveGlobalValuesBtn');
    const clearValueOverridesBtn = document.getElementById('inspectorClearValueOverridesBtn');
    if (recordInput && globalPointInput && saveGlobalValuesBtn && clearValueOverridesBtn) {
      recordInput.value = resolveCardRecordValue(card) ?? '';
      globalPointInput.value = resolveCardPointsValue(card, activeFmt);
      const canEditValues = isAdministrator();
      recordInput.disabled = !canEditValues;
      globalPointInput.disabled = !canEditValues;
      saveGlobalValuesBtn.disabled = !canEditValues;
      clearValueOverridesBtn.disabled = !canEditValues;
      document.getElementById('inspectorValuesReadOnlyNotice')?.classList.toggle('hidden', canEditValues);
      saveGlobalValuesBtn.title = canEditValues ? '' : 'Only administrators can change card values.';
      clearValueOverridesBtn.title = canEditValues ? '' : 'Only administrators can change card values.';
      saveGlobalValuesBtn.onclick = async () => {
        if (!isAdministrator()) {
          showToast('Only administrators can change card Record and Points values.', 'error');
          return;
        }
        const recordValue = Number(recordInput.value);
        const pointsValue = Number(globalPointInput.value);
        if (!Number.isFinite(recordValue) || recordValue <= 0 ||
            !Number.isFinite(pointsValue) || pointsValue < 0) {
          showToast('Record value must be positive and Points value must be zero or greater.', 'error');
          return;
        }
        const previousConfig = JSON.parse(JSON.stringify(state.recordPointConfig));
        state.recordPointConfig.cardRecordValues[card.id] = Math.ceil(recordValue);
        state.recordPointConfig.cardPointValues[card.id] = Math.ceil(pointsValue);
        try {
          await publishRecordPointConfig(state.recordPointConfig);
        } catch (error) {
          state.recordPointConfig = previousConfig;
          showToast(`Could not publish card values: ${error.message}`, 'error');
          return;
        }
        saveAllStateToStorage();
        syncAllViews();
        renderModalContents();
        showToast(`Saved Record and Points values for ${card.name}.`, 'success');
      };
      clearValueOverridesBtn.onclick = async () => {
        if (!isAdministrator()) return;
        const previousConfig = JSON.parse(JSON.stringify(state.recordPointConfig));
        delete state.recordPointConfig.cardRecordValues[card.id];
        delete state.recordPointConfig.cardPointValues[card.id];
        try {
          await publishRecordPointConfig(state.recordPointConfig);
        } catch (error) {
          state.recordPointConfig = previousConfig;
          showToast(`Could not clear card value overrides: ${error.message}`, 'error');
          return;
        }
        saveAllStateToStorage();
        syncAllViews();
        renderModalContents();
        showToast(`Using ${card.sourceGame} game defaults for ${card.name}.`, 'success');
      };
    }

    if (activeFmt) {
      setText('inspectorFormatName', activeFmt.name);
      const formatCostBox = document.getElementById('inspectorFormatPointCostBox');
      if (formatCostBox) formatCostBox.classList.toggle('hidden', activeFmt.id === 'ouroboros');
      const pointInput = document.getElementById('inspectorPointInput');
      const savePointBtn = document.getElementById('inspectorSavePointBtn');
      if (pointInput && savePointBtn) {
        const currentPts = activeFmt.cardPointOverrides?.[card.id] !== undefined
          ? activeFmt.cardPointOverrides[card.id]
          : 0;
        pointInput.value = currentPts;
        const canEditPoints = canAssignCardValues(activeFmt);
        pointInput.disabled = !canEditPoints;
        savePointBtn.disabled = !canEditPoints;

        savePointBtn.onclick = async () => {
          if (!canAssignCardValues(activeFmt)) {
            showToast('Only administrators can assign card points in built-in formats.', 'error');
            return;
          }
          const val = Math.max(0, Number(pointInput.value) || 0);
          const previousOverrides = { ...(activeFmt.cardPointOverrides || {}) };
          const previousEntries = { ...(activeFmt.cardPointEntries || {}) };
          if (!activeFmt.cardPointOverrides) activeFmt.cardPointOverrides = {};
          if (!activeFmt.cardPointEntries) activeFmt.cardPointEntries = {};
          activeFmt.cardPointOverrides[card.id] = val;
          activeFmt.cardPointEntries[card.id] = { id: card.id, name: card.name, sourceGame: card.sourceGame };
          try {
            await publishSharedFormat(activeFmt);
          } catch (error) {
            activeFmt.cardPointOverrides = previousOverrides;
            activeFmt.cardPointEntries = previousEntries;
            showToast(`Could not publish card points: ${error.message}`, 'error');
            return;
          }
          saveAllStateToStorage();
          syncAllViews();
          showToast(`Assigned ${val} pts to ${card.name} in ${activeFmt.name}`, 'gold');
        };
      }

      const isManuallyBanned = (activeFmt.manualBannedCards || []).some(entry => entry.id === card.id);
      const banButton = document.getElementById('inspectorBanToggleBtn');
      setText('inspectorBanFormatName', activeFmt.name);
      setText('inspectorBanStatus', isManuallyBanned ? 'This card is manually banned.' : 'This card is not manually banned.');
      if (banButton) {
        banButton.textContent = isManuallyBanned ? 'Unban Card' : 'Ban Card';
        banButton.disabled = !isAdministrator();
        banButton.classList.toggle('opacity-50', !isAdministrator());
        banButton.onclick = async () => {
          if (!isAdministrator()) {
            showToast('Only administrators can change manual card bans.', 'error');
            return;
          }
          const previousBans = [...(activeFmt.manualBannedCards || [])];
          activeFmt.manualBannedCards = isManuallyBanned
            ? previousBans.filter(entry => entry.id !== card.id)
            : [...previousBans, { id: card.id, name: card.name, sourceGame: card.sourceGame }];
          try {
            await publishSharedFormat(activeFmt);
          } catch (error) {
            activeFmt.manualBannedCards = previousBans;
            showToast(`Could not publish card ban: ${error.message}`, 'error');
            return;
          }
          saveAllStateToStorage();
          syncAllViews();
          renderModalContents();
          showToast(isManuallyBanned ? `Unbanned ${card.name}` : `Banned ${card.name}`, 'success');
        };
      }
    }
  };

  renderModalContents();

  if (card.sourceGame === 'MTG' && !card._printsHydrated) {
    const statusEl = document.getElementById('inspectorGalleryStatus');
    if (statusEl) statusEl.textContent = 'Loading all historical printings...';
    await hydrateScryfallAllPrintings(card, (cnt) => {
      if (statusEl) statusEl.textContent = `Loaded ${cnt} printings...`;
    });
    if (statusEl) statusEl.textContent = `All ${card.versions.length} printings loaded (1st → Newest)`;
    renderModalContents();
  }
}

function renderDeckVault() {
  const grid = document.getElementById('deckVaultGrid');
  const folderFilter = document.getElementById('deckVaultFolderFilter');
  if (!grid || !folderFilter) return;

  const validFilters = new Set(['all', 'unfiled', ...state.deckFolders.map(folder => folder.id)]);
  if (!validFilters.has(state.deckVaultFolderFilter)) state.deckVaultFolderFilter = 'all';
  folderFilter.innerHTML = [
    '<option value="all">All folders</option>',
    '<option value="unfiled">Unfiled</option>',
    ...state.deckFolders.map(folder => `<option value="${escapeXml(folder.id)}">${escapeXml(folder.name)}</option>`)
  ].join('');
  folderFilter.value = state.deckVaultFolderFilter;
  const selectedFolder = state.deckFolders.find(folder => folder.id === state.deckVaultFolderFilter);
  const renameFolderBtn = document.getElementById('renameDeckFolderBtn');
  const deleteFolderBtn = document.getElementById('deleteDeckFolderBtn');
  if (renameFolderBtn) renameFolderBtn.disabled = !selectedFolder;
  if (deleteFolderBtn) deleteFolderBtn.disabled = !selectedFolder;

  const visibleDecks = state.decks.filter(deck => {
    const folderIds = Array.isArray(deck.folderIds) ? deck.folderIds : [];
    if (state.deckVaultFolderFilter === 'unfiled') return folderIds.length === 0;
    if (state.deckVaultFolderFilter === 'all') return true;
    return folderIds.includes(state.deckVaultFolderFilter);
  });

  grid.innerHTML = visibleDecks.length ? visibleDecks.map(deck => {
    const idx = state.decks.indexOf(deck);
    const isCurrent = deck.id === state.activeDeckId;
    const deckCards = Array.isArray(deck.cards) ? deck.cards : [];
    const folderIds = Array.isArray(deck.folderIds) ? deck.folderIds : [];
    const totalCards = deckCards.reduce((s, c) => s + (Number(c.quantity) || 1), 0);
    const exemplarCard = getDeckFeatureCard(deck, deck.exemplarFeatureId);
    if (!Array.isArray(state.deckVaultFanOrder[deck.id])) {
      state.deckVaultFanOrder[deck.id] = shuffleArray(deck.sampleFeatureCardIds || []);
    }
    const currentSampleKeys = new Set(deck.sampleFeatureCardIds || []);
    const orderedSampleKeys = state.deckVaultFanOrder[deck.id].filter(key => currentSampleKeys.has(key));
    (deck.sampleFeatureCardIds || []).forEach(key => {
      if (!orderedSampleKeys.includes(key)) orderedSampleKeys.push(key);
    });
    const sampleFeatureCards = orderedSampleKeys.map(key => getDeckFeatureCard(deck, key)).filter(Boolean).slice(0, 16);
    const gameSet = Array.from(new Set(deckCards.map(c => c.sourceGame).filter(Boolean)));

    return `
      <div data-vault-deck-id="${escapeXml(deck.id)}" class="vault-deck-slot min-w-0 bg-abyss-900 border ${isCurrent ? 'border-starlight-300 ring-1 ring-starlight-300/40' : 'border-abyss-700 hover:border-abyss-600'} rounded-2xl p-4 flex flex-col gap-3 shadow-lg transition">
        <div class="min-w-0 flex-1">
          <div class="flex items-center justify-between gap-2 mb-2">
            <div class="flex items-center gap-2">
              <span class="font-mono text-[11px] text-slate-400">SLOT #${idx + 1}</span>
              <button type="button" draggable="true" data-vault-drag-handle="${escapeXml(deck.id)}" title="Drag this handle to reorder decks" aria-label="Drag to reorder deckslots" class="px-2 py-0.5 rounded bg-abyss-800 hover:bg-abyss-700 text-slate-300 cursor-grab active:cursor-grabbing">&#8597;</button>
            </div>
            <div class="flex items-center flex-wrap justify-end gap-1">
              ${deck.isPublic ? '<span class="px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 font-mono text-[10px] font-bold">PUBLIC</span>' : ''}
              ${isCurrent ? '<span class="px-2 py-0.5 rounded-full bg-starlight-300/20 text-starlight-300 font-mono text-[10px] font-bold">ACTIVE</span>' : ''}
            </div>
          </div>
          <h3 class="font-display text-sm font-bold text-starlight-50 break-words">${escapeXml(deck.name)}</h3>
          <fieldset class="mt-3 min-w-0">
            <legend class="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Folders</legend>
            <div class="mt-1 flex flex-wrap gap-x-3 gap-y-1 max-h-24 overflow-y-auto text-xs text-starlight-100">
              ${state.deckFolders.length
                ? state.deckFolders.map(folder => `
                    <label class="inline-flex min-w-0 items-center gap-1.5">
                      <input type="checkbox" data-deck-folder-membership="${escapeXml(deck.id)}" data-folder-id="${escapeXml(folder.id)}" ${folderIds.includes(folder.id) ? 'checked' : ''} />
                      <span class="break-all">${escapeXml(folder.name)}</span>
                    </label>
                  `).join('')
                : '<span class="text-slate-400">No folders created</span>'}
            </div>
          </fieldset>
          <div class="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1">
            <span class="text-xs font-mono font-semibold text-starlight-300">${totalCards} cards</span>
            <span class="text-[10px] font-mono text-amber-200">${exemplarCard ? 'Exemplar set' : 'No exemplar'} · ${sampleFeatureCards.length}/16 samples</span>
            ${gameSet.map(g => `<span class="px-1.5 py-0.5 rounded text-[10px] font-mono bg-abyss-800 text-starlight-100">${escapeXml(g)}</span>`).join('')}
          </div>

          <div class="mt-3 h-28 relative rounded-xl border border-abyss-800 bg-abyss-950 overflow-hidden">
            ${renderDeckSlotFan(exemplarCard, sampleFeatureCards, deck)}
            ${!exemplarCard && sampleFeatureCards.length === 0
              ? `<span class="absolute inset-0 flex items-center justify-center px-2 text-center text-[11px] text-slate-300">${deckCards.length > 0 ? 'Choose an exemplar and sample cards' : 'Empty Deckslot'}</span>`
              : ''}
            ${exemplarCard ? '<span class="absolute bottom-1 left-1 z-30 rounded bg-amber-300/90 px-1.5 py-0.5 text-[8px] font-mono font-bold text-abyss-950">EXEMPLAR</span>' : ''}
          </div>
        </div>

        <div class="flex items-center gap-2 pt-3 border-t border-abyss-800">
          <button type="button" data-open-vault-deck="${escapeXml(deck.id)}" class="flex-1 py-2 px-2.5 rounded-lg bg-starlight-300 hover:bg-starlight-200 text-abyss-950 font-bold text-xs transition cursor-pointer">Open Slot</button>
          <button type="button" data-del-vault-deck="${escapeXml(deck.id)}" class="py-2 px-2.5 rounded-lg bg-abyss-800 hover:bg-rose-600 text-starlight-100 hover:text-white text-xs transition cursor-pointer">Remove</button>
        </div>
      </div>
    `;
  }).join('') : '<div class="col-span-full rounded-xl border border-dashed border-abyss-700 p-8 text-center text-sm text-slate-400">No deckslots in this folder yet.</div>';

  grid.querySelectorAll('[data-vault-drag-handle]').forEach(handle => {
    handle.addEventListener('dragstart', (event) => {
      event.dataTransfer.setData('text/plain', handle.dataset.vaultDragHandle);
      event.dataTransfer.effectAllowed = 'move';
      handle.closest('[data-vault-deck-id]')?.classList.add('opacity-50');
    });
    handle.addEventListener('dragend', () => {
      const slot = handle.closest('[data-vault-deck-id]');
      slot?.classList.remove('opacity-50');
      grid.querySelectorAll('[data-vault-deck-id]').forEach(item => item.classList.remove('border-sky-400'));
    });
  });

  grid.querySelectorAll('[data-vault-deck-id]').forEach(slot => {
    slot.addEventListener('dragover', (event) => {
      event.preventDefault();
      event.dataTransfer.dropEffect = 'move';
      slot.classList.add('border-sky-400');
    });
    slot.addEventListener('dragleave', (event) => {
      if (!slot.contains(event.relatedTarget)) slot.classList.remove('border-sky-400');
    });
    slot.addEventListener('drop', (event) => {
      event.preventDefault();
      slot.classList.remove('border-sky-400');
      const draggedId = event.dataTransfer.getData('text/plain');
      const targetId = slot.dataset.vaultDeckId;
      const draggedIndex = state.decks.findIndex(deck => deck.id === draggedId);
      const targetIndex = state.decks.findIndex(deck => deck.id === targetId);
      if (draggedIndex < 0 || targetIndex < 0 || draggedIndex === targetIndex) return;

      const targetRect = slot.getBoundingClientRect();
      const insertAfter = event.clientY >= targetRect.top + targetRect.height / 2;
      let insertIndex = targetIndex + (insertAfter ? 1 : 0);
      if (draggedIndex < insertIndex) insertIndex -= 1;
      const [draggedDeck] = state.decks.splice(draggedIndex, 1);
      state.decks.splice(insertIndex, 0, draggedDeck);
      saveAllStateToStorage();
      syncAllViews();
      showToast(`Moved "${draggedDeck.name}"`, 'success');
    });
  });

  grid.querySelectorAll('[data-open-vault-deck]').forEach(btn => {
    btn.addEventListener('click', () => {
      if (!activateDeckslot(btn.dataset.openVaultDeck)) return;
      saveAllStateToStorage();
      syncAllViews();
      switchTopPage('studio');
    });
  });

  grid.querySelectorAll('[data-del-vault-deck]').forEach(btn => {
    btn.addEventListener('click', () => {
      if (state.decks.length <= 1) {
        showToast('At least 1 deckslot must remain.', 'error');
        return;
      }
      state.decks = state.decks.filter(d => d.id !== btn.dataset.delVaultDeck);
      if (state.activeDeckId === btn.dataset.delVaultDeck) state.activeDeckId = state.decks[0]?.id;
      saveAllStateToStorage();
      syncAllViews();
    });
  });

  grid.querySelectorAll('[data-deck-folder-membership]').forEach(input => {
    input.addEventListener('change', () => {
      const deck = state.decks.find(item => item.id === input.dataset.deckFolderMembership);
      if (!deck) return;
      if (!Array.isArray(deck.folderIds)) deck.folderIds = [];
      const folderId = input.dataset.folderId;
      deck.folderIds = input.checked
        ? Array.from(new Set([...deck.folderIds, folderId]))
        : deck.folderIds.filter(id => id !== folderId);
      saveAllStateToStorage();
      syncAllViews();
    });
  });
}

function renderRoadmapPage(filterText = '') {
  const container = document.getElementById('roadmapCategoriesContainer');
  const pillsContainer = document.getElementById('roadmapSubcategoryPills');
  if (!container || !pillsContainer) return;
  const query = String(filterText || '').trim().toLowerCase();

  pillsContainer.innerHTML = TO_BE_SUPPORTED_SUBCATEGORIES.map(sub => `
    <a href="#subcat_${escapeXml(sub.id)}" class="rounded-full border border-abyss-600 bg-abyss-800 px-3 py-1 text-xs text-starlight-100 hover:border-starlight-300">
      ${escapeXml(sub.title)} (${sub.games.length})
    </a>
  `).join('');

  container.innerHTML = TO_BE_SUPPORTED_SUBCATEGORIES.map(sub => {
    const subTitleMatches = query && sub.title.toLowerCase().includes(query);
    const filteredGames = subTitleMatches
      ? sub.games
      : sub.games.filter(g => !query || g.name.toLowerCase().includes(query) || g.tag.toLowerCase().includes(query));

    if (filteredGames.length === 0) return '';

    return `
      <section id="subcat_${escapeXml(sub.id)}" class="space-y-3">
        <div class="border-b border-abyss-700 pb-2">
          <div class="flex items-center gap-2">
            <h3 class="font-display font-bold text-starlight-100">${escapeXml(sub.title)}</h3>
            <span class="rounded-full bg-abyss-800 px-2 text-xs text-starlight-200">${filteredGames.length}</span>
          </div>
          <p class="text-xs text-slate-300">${escapeXml(sub.subtitle)}</p>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          ${filteredGames.map((game, gIdx) => `
            <div class="rounded-xl border border-abyss-700 bg-abyss-900 p-3 flex flex-col gap-2">
              <div class="flex items-center gap-3">
                <div class="shrink-0">
                  ${buildVectorGameLogoSvg(game, gIdx + 500)}
                </div>
                <div><div class="font-semibold text-sm text-starlight-100">${escapeXml(game.name)}</div>
                <div class="text-xs text-slate-400">${escapeXml(game.era)}</div>
                <div class="text-[10px] text-slate-400">${escapeXml(game.reason)}</div></div>
              </div>
              <button type="button" data-create-for-game="${escapeXml(game.tag)}" class="mt-auto rounded-lg bg-abyss-800 px-3 py-1.5 text-xs text-starlight-100 hover:bg-abyss-700">Create custom card</button>
            </div>
          `).join('')}
        </div>
      </section>
    `;
  }).join('');

  container.querySelectorAll('[data-create-for-game]').forEach(btn => {
    btn.addEventListener('click', () => {
      const tag = btn.dataset.createForGame;
      switchTopPage('studio');
      setSidebarMode('custom');
      const customGameTag = document.getElementById('customGameTag');
      const customName = document.getElementById('customName');
      if (customGameTag) customGameTag.value = tag;
      if (customName) customName.focus();
    });
  });
}

function renderSupportedGameOrientationsSection() {
  const container = document.getElementById('infoSupportedOrientationsContainer');
  if (!container) return;
  if (typeof ORIENTATION_CATALOG === 'undefined' || typeof GAME_ORIENTATION_PARTICULARITIES === 'undefined') {
    container.innerHTML = '<p>Orientation catalog is not loaded.</p>';
    return;
  }

  const games = ALL_SUPPORTED_GAMES.filter(g => g.id !== 'CUSTOM');
  container.innerHTML = `
    <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
      ${games.map(game => {
        const part = GAME_ORIENTATION_PARTICULARITIES[game.id] || {};
        const oris = ORIENTATION_CATALOG.filter(o => o.gameId === game.id);
        return `
          <div class="rounded-xl border border-abyss-700 bg-abyss-950/60 p-3 space-y-2">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="flex items-center gap-2 font-semibold text-sm text-starlight-100">
                ${renderGameLogo(game.id, 'h-4 w-4')}
                <span>${escapeXml(game.fullName)}</span>
              </div>
              <span class="text-[10px] text-sky-300">${escapeXml(part.accessibilitySplit || 'Standard')}</span>
            </div>
            <p class="text-xs text-slate-300">${escapeXml(part.notes || 'Standard orientation rules.')}</p>
            <div class="flex flex-wrap gap-1">
              ${oris.map(o => `
                <span class="rounded border border-abyss-700 bg-abyss-800 px-1.5 py-1 text-[10px] text-starlight-100" title="${o.normalizedMatrix ? `Normalized 14-axis matrix: ${escapeXml(o.normalizedMatrix)}` : 'No normalized matrix row'}">
                  ${escapeXml(o.name)}
                  ${o.normalizedMatrix ? `<code class="ml-1 font-mono text-[9px] text-slate-400">${escapeXml(o.normalizedMatrix)}</code>` : ''}
                </span>
              `).join('')}
            </div>
          </div>
        `;
      }).join('')}
    </div>
  `;
}

function renderOrientationCombinationTester() {
  const container = document.getElementById('infoOrientationTesterContainer');
  if (!container) return;
  if (typeof ORIENTATION_CATALOG === 'undefined' || typeof evaluateOrientationCombination !== 'function') {
    container.innerHTML = '<p>Orientation tester-observer requires the orientation catalog helpers.</p>';
    return;
  }

  if (!Array.isArray(state.orientationTesterSelected)) {
    state.orientationTesterSelected = [];
  }

  const selectedSet = new Set(state.orientationTesterSelected);
  const result = evaluateOrientationCombination(state.orientationTesterSelected);
  const accessible = Array.isArray(result?.accessibleOrientations) ? result.accessibleOrientations : [];
  const implied = accessible.filter(item => !selectedSet.has(item.key));
  const listScroll = container.querySelector('[data-tester-list]')?.scrollTop || 0;

  container.innerHTML = `
    <div class="space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 class="font-bold text-sm text-starlight-100">Choose a palette (${selectedSet.size} selected)</h4>
          <p class="text-xs text-slate-300">Select orientations from any game. Results use the shared N/D/O morphology model, not format-specific legality.</p>
        </div>
        <div class="flex items-center gap-1.5">
          <button id="testerCopyPaletteBtn" type="button" class="px-2.5 py-1 rounded-lg border border-abyss-600 text-xs text-slate-200 hover:bg-abyss-800">Copy palette</button>
          <button id="testerPastePaletteBtn" type="button" class="px-2.5 py-1 rounded-lg border border-abyss-600 text-xs text-slate-200 hover:bg-abyss-800">Paste palette</button>
          <button id="testerClearSelectionBtn" type="button" class="px-2.5 py-1 rounded-lg border border-abyss-600 text-xs text-slate-200 hover:bg-abyss-800">Clear selection</button>
        </div>
      </div>

      <div data-tester-list class="max-h-80 overflow-y-auto rounded-xl border border-abyss-700 bg-abyss-950 p-3 space-y-3">
        ${ALL_SUPPORTED_GAMES.filter(game => ORIENTATION_CATALOG.some(o => o.gameId === game.id)).map(game => `
          <fieldset>
            <legend class="mb-1 text-xs font-bold text-sky-300">${escapeXml(game.fullName)}</legend>
            <div class="flex flex-wrap gap-1">
              ${ORIENTATION_CATALOG.filter(o => o.gameId === game.id).map(o => `
                <label class="inline-flex items-center gap-1.5 rounded-lg border border-abyss-700 bg-abyss-900 p-2 text-xs text-starlight-100 cursor-pointer">
                  <input type="checkbox" data-tester-ori="${escapeXml(o.key)}" ${selectedSet.has(o.key) ? 'checked' : ''} class="accent-sky-400" />
                  <span>${escapeXml(o.name)}</span>
                </label>
              `).join('')}
            </div>
          </fieldset>
        `).join('')}
      </div>

      <div class="rounded-xl border border-sky-500/40 bg-abyss-950 p-3 space-y-2" aria-live="polite">
        <h4 class="font-bold text-sm text-sky-300">Additionally enabled by this palette (${implied.length})</h4>
        <p class="text-xs text-slate-300">An orientation is enabled when the selected union covers all of its normalized and deviational axes.</p>
        <div class="flex flex-wrap gap-1">
          ${implied.length
            ? implied.map(item => `<span class="rounded border border-sky-500/40 bg-sky-950/50 px-2 py-1 text-xs text-sky-200">${escapeXml(`${item.gameId}: ${item.name}`)}</span>`).join('')
            : `<span class="text-xs text-slate-400">${selectedSet.size ? 'No additional orientations are enabled.' : 'Select one or more orientations above.'}</span>`}
          </div>
        <p class="text-xs text-slate-400">${selectedSet.size ? `${accessible.length} enabled in total, including the selected orientations.` : ''}</p>
      </div>
    </div>
  `;
  const list = container.querySelector('[data-tester-list]');
  if (list) list.scrollTop = listScroll;

  container.querySelectorAll('[data-tester-ori]').forEach(input => {
    input.addEventListener('change', () => {
      const key = input.dataset.testerOri;
      if (input.checked) {
        if (!state.orientationTesterSelected.includes(key)) state.orientationTesterSelected.push(key);
      } else {
        state.orientationTesterSelected = state.orientationTesterSelected.filter(k => k !== key);
      }
      renderOrientationCombinationTester();
      const replacement = Array.from(container.querySelectorAll('[data-tester-ori]'))
        .find(item => item.dataset.testerOri === key);
      if (replacement) replacement.focus({ preventScroll: true });
    });
  });

  const copyBtn = document.getElementById('testerCopyPaletteBtn');
  if (copyBtn) copyBtn.onclick = () => copyOrientationPalette(state.orientationTesterSelected);
  const pasteBtn = document.getElementById('testerPastePaletteBtn');
  if (pasteBtn) {
    pasteBtn.onclick = () => {
      const palette = readOrientationPalette();
      if (!palette) return;
      state.orientationTesterSelected = [...new Set([...palette.primary, ...palette.secondary])];
      renderOrientationCombinationTester();
      document.getElementById('testerPastePaletteBtn')?.focus({ preventScroll: true });
    };
  }

  const clearBtn = document.getElementById('testerClearSelectionBtn');
  if (clearBtn) {
    clearBtn.onclick = () => {
      state.orientationTesterSelected = [];
      renderOrientationCombinationTester();
      document.getElementById('testerClearSelectionBtn')?.focus({ preventScroll: true });
    };
  }
}

function switchTopPage(pageId) {
  const hasInfoPage = Boolean(document.getElementById('pageInformation'));
  const normalizedPage = hasInfoPage && (pageId === 'formats' || pageId === 'roadmap')
    ? 'information'
    : (pageId === 'information' && !hasInfoPage ? 'formats' : pageId);

  const enteringStudio = normalizedPage === 'studio' && state.activePage !== 'studio';
  state.activePage = normalizedPage;
  const signOutButton = document.getElementById('signOutBtn');
  if (signOutButton) signOutButton.classList.toggle('hidden', normalizedPage !== 'home');
  if (normalizedPage === 'vault') state.deckVaultFanOrder = {};

  document.getElementById('pageHome')?.classList.toggle('hidden', normalizedPage !== 'home');
  const pageStudio = document.getElementById('pageStudio');
  if (pageStudio) {
    pageStudio.classList.toggle('hidden', normalizedPage !== 'studio');
    if (normalizedPage === 'studio') pageStudio.classList.add('flex');
    else pageStudio.classList.remove('flex');
    if (enteringStudio) window.scrollTo(0, 0);
  }

  document.getElementById('pagePlaytest')?.classList.toggle('hidden', normalizedPage !== 'playtest');
  if (normalizedPage === 'playtest') initPlaytestFromActiveDeck();

  document.getElementById('pageVault')?.classList.toggle('hidden', normalizedPage !== 'vault');
  if (normalizedPage === 'vault') renderDeckVault();

  if (hasInfoPage) {
    document.getElementById('pageInformation')?.classList.toggle('hidden', normalizedPage !== 'information');
    if (normalizedPage === 'information') {
      renderFormatsStudio();
      renderRoadmapPage(document.getElementById('roadmapFilterInput')?.value || '');
      renderSupportedGameOrientationsSection();
      renderOrientationCombinationTester();
    }
  } else {
    document.getElementById('pageFormats')?.classList.toggle('hidden', normalizedPage !== 'formats');
    document.getElementById('pageRoadmap')?.classList.toggle('hidden', normalizedPage !== 'roadmap');
  }

  document.querySelectorAll('.nav-tab-btn').forEach(btn => {
    const isTarget = btn.dataset.page === normalizedPage;
    btn.className = isTarget
      ? 'nav-tab-btn px-3 py-1.5 rounded-lg text-xs font-bold bg-starlight-300 text-abyss-950 shadow transition cursor-pointer flex items-center gap-1.5'
      : 'nav-tab-btn px-3 py-1.5 rounded-lg text-xs font-semibold text-starlight-100 hover:bg-abyss-800 transition cursor-pointer flex items-center gap-1.5';
  });
}

function setSidebarMode(mode) {
  state.sidebarMode = mode;
  document.getElementById('sidebarSearchSection')?.classList.toggle('hidden', mode !== 'search');
  document.getElementById('sidebarBookmarksSection')?.classList.toggle('hidden', mode !== 'bookmarks');
  document.getElementById('sidebarCustomSection')?.classList.toggle('hidden', mode !== 'custom');

  const searchBtn = document.getElementById('sidebarModeSearchBtn');
  if (searchBtn) {
    searchBtn.className = mode === 'search'
      ? 'py-1.5 px-2 rounded-lg text-xs font-bold bg-starlight-300 text-abyss-950 shadow transition cursor-pointer'
      : 'py-1.5 px-2 rounded-lg text-xs font-semibold text-starlight-100 hover:bg-abyss-800 transition cursor-pointer';
  }

  const bookmarksBtn = document.getElementById('sidebarModeBookmarksBtn');
  if (bookmarksBtn) {
    bookmarksBtn.className = mode === 'bookmarks'
      ? 'py-1.5 px-2 rounded-lg text-xs font-bold bg-starlight-300 text-abyss-950 shadow transition cursor-pointer flex items-center justify-center gap-1'
      : 'py-1.5 px-2 rounded-lg text-xs font-semibold text-starlight-100 hover:bg-abyss-800 transition cursor-pointer flex items-center justify-center gap-1';
  }

  const customBtn = document.getElementById('sidebarModeCustomBtn');
  if (customBtn) {
    customBtn.className = mode === 'custom'
      ? 'py-1.5 px-2 rounded-lg text-xs font-bold bg-starlight-300 text-abyss-950 shadow transition cursor-pointer'
      : 'py-1.5 px-2 rounded-lg text-xs font-semibold text-starlight-100 hover:bg-abyss-800 transition cursor-pointer';
  }

  if (mode === 'bookmarks') renderBookmarksView();
}

function renderGameFilterCheckboxes() {
  const container = document.getElementById('gameFilterCheckboxes');
  const countLabel = document.getElementById('selectedGameCountLabel');
  if (countLabel) countLabel.textContent = String(state.selectedSearchGames.size);

  const advGameSel = document.getElementById('advGameSelect');
  if (advGameSel) {
    advGameSel.innerHTML = `<option value="">All Checked Active Games (${state.selectedSearchGames.size})</option>` +
      ALL_SUPPORTED_GAMES.map(g => `<option value="${g.id}">${escapeXml(g.fullName)} [${g.id}]</option>`).join('');
  }

  if (!container) return;
  container.innerHTML = ALL_SUPPORTED_GAMES.map(src => {
    const checked = state.selectedSearchGames.has(src.id);
    return `
      <button type="button" data-toggle-game="${src.id}" title="${escapeXml(src.fullName)}" style="${checked ? src.badgeStyle : ''}" class="px-2 py-0.5 rounded text-[10px] font-mono font-bold border transition cursor-pointer flex items-center gap-1 ${
        checked ? 'shadow-sm' : 'bg-abyss-950 text-slate-400 border-abyss-700 hover:text-starlight-100'
      }">
        <span>${checked ? '✓' : '+'}</span>
        <span class="inline-flex items-center gap-1">
          ${renderGameLogo(src.id)}
          <span>${escapeXml(src.label)}</span>
        </span>
      </button>
    `;
  }).join('');

  container.querySelectorAll('[data-toggle-game]').forEach(btn => {
    btn.addEventListener('click', () => {
      const gid = btn.dataset.toggleGame;
      if (state.selectedSearchGames.has(gid)) state.selectedSearchGames.delete(gid);
      else state.selectedSearchGames.add(gid);
      renderGameFilterCheckboxes();
    });
  });
}

function showCustomDialog({ title, message = '', defaultValue = '', showInput = true, confirmText = 'Confirm' }) {
  return new Promise((resolve) => {
    const modal = document.getElementById('customDialogModal');
    const titleEl = document.getElementById('dialogTitle');
    const msgEl = document.getElementById('dialogMessage');
    const inputEl = document.getElementById('dialogInput');
    const cancelBtn = document.getElementById('dialogCancelBtn');
    const confirmBtn = document.getElementById('dialogConfirmBtn');
    if (!modal || !titleEl || !msgEl || !inputEl || !cancelBtn || !confirmBtn) {
      resolve(null);
      return;
    }

    titleEl.textContent = title;
    confirmBtn.textContent = confirmText;

    if (message) { msgEl.textContent = message; msgEl.classList.remove('hidden'); }
    else msgEl.classList.add('hidden');

    if (showInput) { inputEl.value = defaultValue; inputEl.classList.remove('hidden'); }
    else inputEl.classList.add('hidden');

    modal.classList.remove('hidden');
    modal.classList.add('flex');
    if (showInput) inputEl.focus();

    const cleanup = (res) => {
      modal.classList.add('hidden');
      modal.classList.remove('flex');
      cancelBtn.onclick = null;
      confirmBtn.onclick = null;
      inputEl.onkeydown = null;
      resolve(res);
    };

    cancelBtn.onclick = () => cleanup(null);
    confirmBtn.onclick = () => cleanup(showInput ? inputEl.value.trim() : true);
    inputEl.onkeydown = (e) => {
      if (e.key === 'Enter') cleanup(inputEl.value.trim());
      if (e.key === 'Escape') cleanup(null);
    };
  });
}

function formatFirebaseAuthError(err) {
  const code = err?.code || '';
  if (code.includes('api-key-not-valid') || code === 'auth/invalid-api-key') {
    return 'Firebase rejected this app’s web API key. In Firebase Console → Project settings → General, copy the current apiKey from the web app configuration into this file. Check that the key is active and allowed to use Identity Toolkit; Google and email sign-in will both fail until it is corrected.';
  }
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
    return 'Incorrect email or password. Please check your credentials and try again.';
  }
  if (code === 'auth/email-already-in-use') {
    return 'An account with this email already exists. Switch to Sign In instead.';
  }
  if (code === 'auth/weak-password') {
    return 'Password must be at least 6 characters long.';
  }
  if (code === 'auth/popup-closed-by-user') {
    return 'Google sign-in popup was closed before completing.';
  }
  if (code === 'auth/operation-not-allowed') {
    return 'This sign-in provider is not enabled yet in Firebase Console → Authentication → Sign-in method.';
  }
  if (code === 'auth/unauthorized-domain') {
    return 'This domain is not yet authorized in Firebase Authentication → Settings → Authorized domains.';
  }
  return err?.message || 'Authentication failed. Please try again.';
}

function activateDeckslot(deckId) {
  if (!state.decks.some(deck => deck.id === deckId)) {
    showToast('That deckslot no longer exists.', 'error');
    return false;
  }
  if (state.sharedViewData) {
    state.sharedViewData = null;
    document.getElementById('sharedDeckBanner')?.classList.add('hidden');
    window.history.replaceState({}, document.title, window.location.pathname);
  }
  state.activeDeckId = deckId;
  state.activeTagFilter = '';
  state.sampleHandCards = [];
  document.getElementById('sampleHandDrawer')?.classList.add('hidden');
  return true;
}

function bindEvents() {
  if (typeof bindCloudRecoveryEvents === 'function') bindCloudRecoveryEvents();
  const on = (id, event, handler) => {
    const el = document.getElementById(id);
    if (el) el.addEventListener(event, handler);
    return el;
  };

  // =====================================================================
  // FIREBASE AUTH MODAL &amp; ACCOUNT EVENTS
  // =====================================================================
  let authMode = 'signin';
  const authModal = document.getElementById('authModal');
  const authErrorBox = document.getElementById('authErrorBox');
  const authDisplayNameField = document.getElementById('authDisplayNameField');
  const authSubmitBtn = document.getElementById('authSubmitBtn');
  const authTabSignInBtn = document.getElementById('authTabSignInBtn');
  const authTabRegisterBtn = document.getElementById('authTabRegisterBtn');

  const setAuthModalMode = (mode) => {
    authMode = mode;
    if (authErrorBox) authErrorBox.classList.add('hidden');
    const usernameInput = document.getElementById('authDisplayNameInput');
    if (mode === 'signin') {
      if (authDisplayNameField) authDisplayNameField.classList.add('hidden');
      if (usernameInput) usernameInput.required = false;
      if (authSubmitBtn) authSubmitBtn.textContent = 'Sign In to Cloud Account';
      if (authTabSignInBtn) authTabSignInBtn.className = 'py-1.5 rounded-lg text-xs font-bold bg-starlight-300 text-abyss-950 shadow cursor-pointer';
      if (authTabRegisterBtn) authTabRegisterBtn.className = 'py-1.5 rounded-lg text-xs font-semibold text-starlight-100 hover:bg-abyss-800 cursor-pointer';
    } else {
      if (authDisplayNameField) authDisplayNameField.classList.remove('hidden');
      if (usernameInput) usernameInput.required = true;
      if (authSubmitBtn) authSubmitBtn.textContent = 'Create Cloud Account';
      if (authTabRegisterBtn) authTabRegisterBtn.className = 'py-1.5 rounded-lg text-xs font-bold bg-starlight-300 text-abyss-950 shadow cursor-pointer';
      if (authTabSignInBtn) authTabSignInBtn.className = 'py-1.5 rounded-lg text-xs font-semibold text-starlight-100 hover:bg-abyss-800 cursor-pointer';
    }
  };

  on('openAuthModalBtn', 'click', () => {
    setAuthModalMode('signin');
    if (authModal) {
      authModal.classList.remove('hidden');
      authModal.classList.add('flex');
    }
  });
  on('toggleThemeBtn', 'click', () => {
    state.theme = state.theme === 'dark' ? 'light' : 'dark';
    applyTheme();
    try {
      localStorage.setItem(STORAGE_THEME_KEY, state.theme);
    } catch (error) {
      console.warn('Theme preference could not be saved:', error);
    }
  });

  const closeAuthModal = () => {
    if (authModal) {
      authModal.classList.add('hidden');
      authModal.classList.remove('flex');
    }
  };
  on('closeAuthModalBtn', 'click', closeAuthModal);
  if (authModal) authModal.addEventListener('click', (e) => { if (e.target === authModal) closeAuthModal(); });
  if (authTabSignInBtn) authTabSignInBtn.addEventListener('click', () => setAuthModalMode('signin'));
  if (authTabRegisterBtn) authTabRegisterBtn.addEventListener('click', () => setAuthModalMode('register'));

  on('googleSignInBtn', 'click', async () => {
    if (authErrorBox) authErrorBox.classList.add('hidden');
    try {
      await signInWithPopup(auth, googleProvider);
      closeAuthModal();
      showToast('Signed in with Google!', 'success');
    } catch (err) {
      if (authErrorBox) {
        authErrorBox.textContent = formatFirebaseAuthError(err);
        authErrorBox.classList.remove('hidden');
      }
    }
  });

  on('emailAuthForm', 'submit', async (e) => {
    e.preventDefault();
    if (authErrorBox) authErrorBox.classList.add('hidden');
    const email = document.getElementById('authEmailInput')?.value.trim() || '';
    const password = document.getElementById('authPasswordInput')?.value || '';
    const displayName = document.getElementById('authDisplayNameInput')?.value.trim() || '';

    if (authSubmitBtn) authSubmitBtn.disabled = true;
    try {
      if (authMode === 'signin') {
        await signInWithEmailAndPassword(auth, email, password);
        closeAuthModal();
        showToast('Signed in to Eclectica Cloud!', 'success');
      } else {
        if (!displayName) throw new Error('Choose a username to create your account.');
        const cred = await createUserWithEmailAndPassword(auth, email, password);
        if (cred.user) {
          await updateProfile(cred.user, { displayName });
        }
        closeAuthModal();
        showToast('Account created &amp; synced to cloud!', 'success');
      }
    } catch (err) {
      if (authErrorBox) {
        authErrorBox.textContent = formatFirebaseAuthError(err);
        authErrorBox.classList.remove('hidden');
      }
    } finally {
      if (authSubmitBtn) authSubmitBtn.disabled = false;
    }
  });

  on('authResetPasswordBtn', 'click', async () => {
    const email = document.getElementById('authEmailInput')?.value.trim() || '';
    if (!email) {
      if (authErrorBox) {
        authErrorBox.textContent = 'Enter your email address above first, then click Forgot password.';
        authErrorBox.classList.remove('hidden');
      }
      return;
    }
    try {
      await sendPasswordResetEmail(auth, email);
      showToast(`Password reset email sent to ${email}`, 'info');
    } catch (err) {
      if (authErrorBox) {
        authErrorBox.textContent = formatFirebaseAuthError(err);
        authErrorBox.classList.remove('hidden');
      }
    }
  });

  on('signOutBtn', 'click', async () => {
    await signOut(auth);
    showToast('Signed out. Switched to local browser cache.', 'info');
  });

  // =====================================================================
  // SHARE DECK MODAL &amp; SHARED DECK CLONING EVENTS
  // =====================================================================
  const shareModal = document.getElementById('shareDeckModal');
  const closeShareModal = () => {
    if (shareModal) {
      shareModal.classList.add('hidden');
      shareModal.classList.remove('flex');
    }
  };
  on('closeShareDeckModalBtn', 'click', closeShareModal);
  if (shareModal) shareModal.addEventListener('click', (e) => { if (e.target === shareModal) closeShareModal(); });

  on('openShareDeckModalBtn', 'click', () => {
    const deck = getActiveDeck();
    if (!deck || !shareModal) return;
    const nameEl = document.getElementById('shareModalDeckName');
    if (nameEl) nameEl.textContent = deck.name;
    shareModal.classList.remove('hidden');
    shareModal.classList.add('flex');

    const reqAuth = document.getElementById('shareRequiresAuthNotice');
    const signedInCtrls = document.getElementById('shareSignedInControls');

    if (!state.currentUser) {
      if (reqAuth) reqAuth.classList.remove('hidden');
      if (signedInCtrls) signedInCtrls.classList.add('hidden');
    } else {
      if (reqAuth) reqAuth.classList.add('hidden');
      if (signedInCtrls) signedInCtrls.classList.remove('hidden');
      const linkBox = document.getElementById('shareLinkBox');
      const statusDesc = document.getElementById('shareStatusDesc');
      const urlInput = document.getElementById('shareDeckUrlInput');
      if (deck.isPublic && deck.shareId) {
        if (statusDesc) statusDesc.textContent = 'Public — anyone with the link below can view &amp; clone';
        if (linkBox) linkBox.classList.remove('hidden');
        if (urlInput) urlInput.value = buildShareUrl(state.currentUser.uid, deck.shareId);
      } else {
        if (statusDesc) statusDesc.textContent = 'Private — only visible on your signed-in devices';
        if (linkBox) linkBox.classList.add('hidden');
      }
    }
  });

  on('sharePromptSignInBtn', 'click', () => {
    closeShareModal();
    setAuthModalMode('signin');
    if (authModal) {
      authModal.classList.remove('hidden');
      authModal.classList.add('flex');
    }
  });

  on('toggleDeckPublicBtn', 'click', async () => {
    const url = await publishActiveDeckToCloud();
    if (url) {
      const statusDesc = document.getElementById('shareStatusDesc');
      const linkBox = document.getElementById('shareLinkBox');
      const inp = document.getElementById('shareDeckUrlInput');
      if (statusDesc) statusDesc.textContent = 'Public — anyone with the link below can view &amp; clone';
      if (linkBox) linkBox.classList.remove('hidden');
      if (inp) inp.value = url;
      await copyTextSafely(url);
      syncAllViews();
      showToast('Published deck &amp; copied share link!', 'success');
    }
  });

  on('copyShareDeckUrlBtn', 'click', async () => {
    const inp = document.getElementById('shareDeckUrlInput');
    if (inp) await copyTextSafely(inp.value);
    showToast('Shareable deck URL copied!', 'success');
  });

  on('unpublishDeckBtn', 'click', async () => {
    await unpublishActiveDeckFromCloud();
    const statusDesc = document.getElementById('shareStatusDesc');
    const linkBox = document.getElementById('shareLinkBox');
    if (statusDesc) statusDesc.textContent = 'Private — only visible on your signed-in devices';
    if (linkBox) linkBox.classList.add('hidden');
    syncAllViews();
    showToast('Deck is now private.', 'info');
  });

  on('cloneSharedDeckBtn', 'click', () => {
    if (!state.sharedViewData) return;
    const clonedDeck = {
      id: `cloned_${Date.now()}`,
      name: `${state.sharedViewData.deckName} (Clone)`,
      isPublic: false,
      shareId: '',
      primaryOrientations: Array.isArray(state.sharedViewData.primaryOrientations) ? [...state.sharedViewData.primaryOrientations] : [],
      secondaryOrientations: Array.isArray(state.sharedViewData.secondaryOrientations) ? [...state.sharedViewData.secondaryOrientations] : [],
      cards: JSON.parse(JSON.stringify(state.sharedViewData.cards || []))
    };
    state.decks.push(clonedDeck);
    state.activeDeckId = clonedDeck.id;
    state.sharedViewData = null;
    document.getElementById('sharedDeckBanner')?.classList.add('hidden');
    window.history.replaceState({}, document.title, window.location.pathname);
    saveAllStateToStorage();
    syncAllViews();
    showToast(`Cloned "${clonedDeck.name}" into your deckslots!`, 'success');
  });

  on('exitSharedDeckBtn', 'click', () => {
    state.sharedViewData = null;
    document.getElementById('sharedDeckBanner')?.classList.add('hidden');
    window.history.replaceState({}, document.title, window.location.pathname);
    syncAllViews();
  });

  // =====================================================================
  // NAVIGATION, HOMEPAGE, PLAYTEST, SEARCH, &amp; DECK EVENTS
  // =====================================================================
  on('brandHomeBtn', 'click', () => switchTopPage('home'));
  document.querySelectorAll('.nav-tab-btn').forEach(btn => {
    btn.addEventListener('click', () => switchTopPage(btn.dataset.page));
  });
  on('reshuffleCollageBtn', 'click', drawLiveRandomCollage);
  on('homeEnterDeckbuilderBtn', 'click', () => switchTopPage('studio'));
  on('deckToPlaytestBtn', 'click', () => switchTopPage('playtest'));

  on('toggleSampleHandBtn', 'click', () => {
    const drawer = document.getElementById('sampleHandDrawer');
    if (!drawer) return;
    if (drawer.classList.contains('hidden')) {
      drawSampleOpeningHand(true);
    } else {
      drawer.classList.add('hidden');
    }
  });
  on('drawNewSampleHandBtn', 'click', () => drawSampleOpeningHand(true));
  on('drawExtraSampleCardBtn', 'click', () => drawSampleOpeningHand(false));
  on('closeSampleHandBtn', 'click', () => {
    document.getElementById('sampleHandDrawer')?.classList.add('hidden');
  });

  on('ptLifePlusBtn', 'click', () => { state.playtest.life++; renderPlaytestBoard(); });
  on('ptLifeMinusBtn', 'click', () => { state.playtest.life--; renderPlaytestBoard(); });
  on('ptManaPlusBtn', 'click', () => { state.playtest.mana++; renderPlaytestBoard(); });
  on('ptManaMinusBtn', 'click', () => { state.playtest.mana = Math.max(0, state.playtest.mana - 1); renderPlaytestBoard(); });
  on('ptUntapAllBtn', 'click', () => {
    state.playtest.battlefield.forEach(c => { c.tapped = false; });
    logPlaytestAction('Untapped all permanents');
    renderPlaytestBoard();
  });
  on('ptNextTurnBtn', 'click', () => {
    state.playtest.turn++;
    state.playtest.mana = state.playtest.turn;
    state.playtest.battlefield.forEach(c => { c.tapped = false; });
    if (state.playtest.library.length > 0) {
      const drawn = state.playtest.library.shift();
      state.playtest.hand.push(drawn);
      logPlaytestAction(`Turn ${state.playtest.turn}: Untapped all &amp; drew ${drawn.name}`);
    } else {
      logPlaytestAction(`Turn ${state.playtest.turn}: Library empty!`);
    }
    renderPlaytestBoard();
  });
  on('ptResetGameBtn', 'click', initPlaytestFromActiveDeck);
  on('ptDraw1Btn', 'click', () => {
    if (state.playtest.library.length > 0) {
      const drawn = state.playtest.library.shift();
      state.playtest.hand.push(drawn);
      logPlaytestAction(`Drew ${drawn.name}`);
      renderPlaytestBoard();
    }
  });
  on('ptDraw7Btn', 'click', () => {
    const all = [...state.playtest.library, ...state.playtest.hand];
    const shuffled = shuffleArray(all);
    state.playtest.hand = shuffled.slice(0, 7);
    state.playtest.library = shuffled.slice(7);
    logPlaytestAction('Mulliganed &amp; drew new 7-card hand');
    renderPlaytestBoard();
  });
  on('ptShuffleBtn', 'click', () => {
    state.playtest.library = shuffleArray(state.playtest.library);
    logPlaytestAction('Shuffled library');
    renderPlaytestBoard();
  });
  on('ptMill1Btn', 'click', () => {
    if (state.playtest.library.length > 0) {
      const milled = state.playtest.library.shift();
      state.playtest.graveyard.unshift(milled);
      logPlaytestAction(`Milled ${milled.name}`);
      renderPlaytestBoard();
    }
  });
  on('ptScry3Btn', 'click', () => {
    const box = document.getElementById('ptScryBox');
    const scryList = document.getElementById('ptScryCardsList');
    if (!box || !scryList) return;
    box.classList.remove('hidden');
    const top3 = state.playtest.library.slice(0, 3);
    scryList.innerHTML = top3.length === 0
      ? '<div>Library empty</div>'
      : top3.map((c, idx) => `
          <div>
            <span>${idx + 1}. ${escapeXml(c.name)}</span>
            
          </div>
        `).join('');
    scryList.querySelectorAll('[data-scry-bottom-idx]').forEach(btn => {
      btn.addEventListener('click', () => {
        const [moved] = state.playtest.library.splice(Number(btn.dataset.scryBottomIdx), 1);
        if (moved) {
          state.playtest.library.push(moved);
          logPlaytestAction(`Scry: Put ${moved.name} on bottom of library`);
          document.getElementById('ptScry3Btn')?.click();
          renderPlaytestBoard();
        }
      });
    });
  });
  on('ptCloseScryBtn', 'click', () => {
    document.getElementById('ptScryBox')?.classList.add('hidden');
  });

  on('sidebarModeSearchBtn', 'click', () => setSidebarMode('search'));
  on('sidebarModeBookmarksBtn', 'click', () => setSidebarMode('bookmarks'));
  on('sidebarModeCustomBtn', 'click', () => setSidebarMode('custom'));

  on('clearAllBookmarksBtn', 'click', async () => {
    if (state.bookmarkedCards.length === 0) return;
    const ok = await showCustomDialog({ title: 'Clear All Bookmarks?', message: 'Remove all bookmarked cards from your saved bookmarks list?', showInput: false, confirmText: 'Clear Bookmarks' });
    if (!ok) return;
    state.bookmarkedCards = [];
    saveAllStateToStorage();
    renderBookmarksView();
    if (state.searchResults.length > 0) renderSearchResults();
    showToast('Cleared all bookmarked cards.', 'info');
  });

  on('selectAllGamesBtn', 'click', () => {
    ALL_SUPPORTED_GAMES.forEach(s => state.selectedSearchGames.add(s.id));
    renderGameFilterCheckboxes();
  });

  on('clearGamesBtn', 'click', () => {
    state.selectedSearchGames.clear();
    renderGameFilterCheckboxes();
  });

  on('toggleAdvancedSearchBtn', 'click', () => {
    document.getElementById('advancedSearchDrawer')?.classList.toggle('hidden');
  });

  on('resetAdvancedFiltersBtn', 'click', () => {
    const advGameSelect = document.getElementById('advGameSelect');
    const advExclude = document.getElementById('advExcludeParasiticCards');
    if (advGameSelect) advGameSelect.value = '';
    if (advExclude) advExclude.checked = false;
    ['advSubtype', 'advRulesText', 'advColorText', 'advCostMin', 'advCostMax', 'advAtkMin', 'advDefMin', 'advSetRarity'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.value = '';
    });
  });

  on('applyAdvancedSearchBtn', 'click', () => {
    const searchInput = document.getElementById('cardSearchInput');
    if (!searchInput) return;
    const parts = [];
    const existingBase = searchInput.value.replace(/\b(g|t|o|c|s|cost|pow|hp):[^\s]+/gi, '').trim();
    if (existingBase) parts.push(existingBase);

    const gVal = document.getElementById('advGameSelect')?.value || '';
    if (gVal) parts.push(`g:${gVal.toLowerCase()}`);

    const tVal = document.getElementById('advSubtype')?.value.trim() || '';
    if (tVal) parts.push(tVal.includes(' ') ? `t:"${tVal}"` : `t:${tVal}`);

    const oVal = document.getElementById('advRulesText')?.value.trim() || '';
    if (oVal) parts.push(oVal.includes(' ') ? `o:"${oVal}"` : `o:${oVal}`);

    const cVal = document.getElementById('advColorText')?.value.trim() || '';
    if (cVal) parts.push(cVal.includes(' ') ? `c:"${cVal}"` : `c:${cVal}`);

    const cMin = document.getElementById('advCostMin')?.value ?? '';
    if (cMin !== '') parts.push(`cost>=${cMin}`);

    const cMax = document.getElementById('advCostMax')?.value ?? '';
    if (cMax !== '') parts.push(`cost<=${cMax}`);

    const aMin = document.getElementById('advAtkMin')?.value ?? '';
    if (aMin !== '') parts.push(`pow>=${aMin}`);

    const dMin = document.getElementById('advDefMin')?.value ?? '';
    if (dMin !== '') parts.push(`hp>=${dMin}`);

    const srVal = document.getElementById('advSetRarity')?.value.trim() || '';
    if (srVal) parts.push(`s:${srVal}`);

    searchInput.value = parts.join(' ');
    executeMultiverseSearch();
  });

  on('cardSearchForm', 'submit', (e) => {
    e.preventDefault();
    executeMultiverseSearch();
  });

  on('searchLoadMoreBtn', 'click', async () => {
    const nextPage = state.searchResults.slice(state.searchVisibleCount, state.searchVisibleCount + 30);
    await Promise.all(nextPage.filter(card => card.sourceGame === 'MTG').map(ensureOriginalSearchPrinting));
    state.searchVisibleCount += 30;
    renderSearchResults();
  });

  document.querySelectorAll('.quick-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      const searchInput = document.getElementById('cardSearchInput');
      if (searchInput) searchInput.value = chip.dataset.quickTerm;
      executeMultiverseSearch();
    });
  });

  on('customCardForm', 'submit', (e) => {
    e.preventDefault();
    const nameEl = document.getElementById('customName');
    const gameTagEl = document.getElementById('customGameTag');
    const name = nameEl?.value.trim() || '';
    const gameTag = (gameTagEl?.value.trim() || 'CUSTOM').toUpperCase();
    if (!name) return;

    const yearVal = Number(document.getElementById('customYear')?.value) || 2023;
    const costVal = Number(document.getElementById('customCost')?.value) || 0;
    const cardObj = {
      id: `custom_${gameTag.toLowerCase()}_${Date.now()}`,
      sourceGame: gameTag,
      name,
      category: document.getElementById('customCategory')?.value || 'Creature / Entity',
      colorText: document.getElementById('customColorText')?.value.trim() || 'Neutral',
      rarity: 'Custom',
      numericCost: Math.max(0, costVal),
      originalYear: yearVal,
      isDigitalOnly: document.getElementById('customIsDigital')?.value === 'true',
      typeLine: document.getElementById('customTypeLine')?.value.trim() || `${gameTag} Card`,
      statsText: document.getElementById('customStats')?.value.trim() || `Cost ${costVal}`,
      rulesText: document.getElementById('customRules')?.value.trim() || 'Custom ECG card.',
      selectedVersionIdx: 0,
      versions: [{ label: `1st: Original Printing (${yearVal})`, setInfo: `${gameTag} Original`, year: yearVal, imageUrl: document.getElementById('customImageUrl')?.value.trim() || '' }]
    };

    state.customCardPool.unshift(cardObj);
    addCardToDeck(cardObj, 1);
    showToast(`Created &amp; added "${name}" [${gameTag}]`, 'gold');
    if (nameEl) nameEl.value = '';
    const imgEl = document.getElementById('customImageUrl');
    const rulesEl = document.getElementById('customRules');
    if (imgEl) imgEl.value = '';
    if (rulesEl) rulesEl.value = '';
  });

  on('deckSortSelect', 'change', (e) => {
    state.deckSortBy = e.target.value;
    renderDeckWorkspace();
  });

  on('groupBySelect', 'change', (e) => {
    state.groupBy = e.target.value;
    renderDeckWorkspace();
  });

  document.querySelectorAll('.view-mode-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      state.viewMode = btn.dataset.view;
      document.querySelectorAll('.view-mode-btn').forEach(b => {
        b.className = b.dataset.view === state.viewMode
          ? 'view-mode-btn active px-2.5 py-1 rounded-lg text-xs font-semibold bg-abyss-700 text-starlight-300 shadow transition cursor-pointer'
          : 'view-mode-btn px-2.5 py-1 rounded-lg text-xs font-semibold text-starlight-100 hover:bg-abyss-800 transition cursor-pointer';
      });
      renderDeckWorkspace();
    });
  });

  on('toggleOverlayBadgesBtn', 'click', () => {
    state.showOverlayBadges = !state.showOverlayBadges;
    const labelEl = document.getElementById('overlayBadgesStateLabel');
    if (labelEl) labelEl.textContent = state.showOverlayBadges ? 'Shown' : 'Clean Art';
    renderDeckWorkspace();
  });

  on('cardSizeSlider', 'input', (e) => {
    state.cardSize = Number(e.target.value);
    const labels = { 1: 'Sml', 2: 'Med', 3: 'Lrg', 4: 'XL' };
    const sizeLabel = document.getElementById('cardSizeLabel');
    if (sizeLabel) sizeLabel.textContent = labels[state.cardSize] || 'Med';
    renderDeckWorkspace();
  });

  on('activeFormatSelector', 'change', (e) => {
    state.activeFormatId = e.target.value;
    state.selectedFormatEditorId = e.target.value;
    saveAllStateToStorage();
    syncAllViews();
  });

  on('toggleFormatAuditBtn', 'click', () => {
    document.getElementById('formatAuditDrawer')?.classList.toggle('hidden');
  });

  on('jumpToFormatsEditorBtn', 'click', () => {
    state.selectedFormatEditorId = state.activeFormatId;
    state.formatPageOpen = true;
    renderFormatsStudio();
    switchTopPage(document.getElementById('pageInformation') ? 'information' : 'formats');
  });

  on('createNewFormatBtn', 'click', async () => {
    const name = await showCustomDialog({ title: 'Create New ECG Format', defaultValue: `Custom Format #${state.formats.length + 1}`, confirmText: 'Create' });
    if (!name) return;
    const newFmt = JSON.parse(JSON.stringify(getActiveFormat()));
    newFmt.id = 'fmt_' + Date.now();
    newFmt.name = name;
    newFmt.isCoreProtected = false;
    state.formats.push(newFmt);
    state.selectedFormatEditorId = newFmt.id;
    state.formatPageOpen = true;
    state.activeFormatId = newFmt.id;
    saveAllStateToStorage();
    syncAllViews();
  });

  on('deckSelector', 'change', (e) => {
    if (!activateDeckslot(e.target.value)) {
      renderDeckSelector();
      return;
    }
    saveAllStateToStorage();
    syncAllViews();
  });
  on('activeDeckZoneSelect', 'change', (e) => {
    state.activeDeckZone = e.target.value;
    state.activeTagFilter = '';
    syncAllViews();
  });

  const addNewDeckslotAction = () => {
    const nextIdx = state.decks.length + 1;
    const newDeck = {
      id: `ecg_slot_${nextIdx}_${Date.now()}`,
      name: `ECG deck #${nextIdx}`,
      isPublic: false,
      shareId: '',
      primaryOrientations: [],
      secondaryOrientations: [],
      cards: []
    };
    state.decks.push(newDeck);
    activateDeckslot(newDeck.id);
    saveAllStateToStorage();
    syncAllViews();
    showToast(`Added "${newDeck.name}"`, 'success');
  };

  on('newDeckBtn', 'click', addNewDeckslotAction);
  on('vaultAddSlotBtn', 'click', addNewDeckslotAction);

  on('deckVaultFolderFilter', 'change', (event) => {
    state.deckVaultFolderFilter = event.target.value;
    renderDeckVault();
  });

  on('createDeckFolderBtn', 'click', async () => {
    const name = await showCustomDialog({ title: 'Create Deck Folder', defaultValue: '', confirmText: 'Create Folder' });
    if (!name) return;
    if (state.deckFolders.some(folder => folder.name.toLowerCase() === name.toLowerCase())) {
      showToast('A folder with that name already exists.', 'error');
      return;
    }
    let id;
    do {
      id = `ecg_folder_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    } while (state.deckFolders.some(folder => folder.id === id));
    state.deckFolders.push({ id, name });
    state.deckVaultFolderFilter = 'all';
    saveAllStateToStorage();
    syncAllViews();
    showToast(`Created folder "${name}".`, 'success');
  });

  on('renameDeckFolderBtn', 'click', async () => {
    const folder = state.deckFolders.find(item => item.id === state.deckVaultFolderFilter);
    if (!folder) return;
    const name = await showCustomDialog({ title: 'Rename Deck Folder', defaultValue: folder.name, confirmText: 'Save' });
    if (!name || name === folder.name) return;
    if (state.deckFolders.some(item => item.id !== folder.id && item.name.toLowerCase() === name.toLowerCase())) {
      showToast('A folder with that name already exists.', 'error');
      return;
    }
    folder.name = name;
    saveAllStateToStorage();
    syncAllViews();
    showToast(`Renamed folder to "${name}".`, 'success');
  });

  on('deleteDeckFolderBtn', 'click', async () => {
    const folder = state.deckFolders.find(item => item.id === state.deckVaultFolderFilter);
    if (!folder) return;
    const confirmed = await showCustomDialog({
      title: 'Delete Deck Folder?',
      message: `Delete "${folder.name}"? Deckslots in it will become unfiled.`,
      showInput: false,
      confirmText: 'Delete Folder'
    });
    if (!confirmed) return;
    state.deckFolders = state.deckFolders.filter(item => item.id !== folder.id);
    state.decks.forEach(deck => {
      deck.folderIds = (deck.folderIds || []).filter(id => id !== folder.id);
    });
    state.deckVaultFolderFilter = 'all';
    saveAllStateToStorage();
    syncAllViews();
    showToast(`Deleted folder "${folder.name}".`, 'success');
  });

  on('renameDeckBtn', 'click', async () => {
    const deck = getActiveDeck();
    if (!deck || deck.isReadOnlyShared) return;
    const name = await showCustomDialog({ title: 'Rename Deckslot', defaultValue: deck.name, confirmText: 'Save' });
    if (!name) return;
    deck.name = name;
    saveAllStateToStorage();
    syncAllViews();
  });

  on('roadmapFilterInput', 'input', (e) => renderRoadmapPage(e.target.value));

  on('closeInspectorBtn', 'click', () => {
    const modal = document.getElementById('cardInspectorModal');
    if (modal) {
      modal.classList.add('hidden');
      modal.classList.remove('flex');
    }
  });
  on('cardInspectorModal', 'click', (e) => {
    if (e.target.id === 'cardInspectorModal') {
      const modal = document.getElementById('cardInspectorModal');
      if (modal) {
        modal.classList.add('hidden');
        modal.classList.remove('flex');
      }
    }
  });

  const bulkModal = document.getElementById('bulkImportModal');
  on('openBulkImportBtn', 'click', () => {
    if (bulkModal) {
      bulkModal.classList.remove('hidden');
      bulkModal.classList.add('flex');
    }
  });
  const closeBulk = () => {
    if (bulkModal) {
      bulkModal.classList.add('hidden');
      bulkModal.classList.remove('flex');
    }
  };
  on('closeBulkImportBtn', 'click', closeBulk);
  on('cancelBulkImportBtn', 'click', closeBulk);
  if (bulkModal) bulkModal.addEventListener('click', (e) => { if (e.target === bulkModal) closeBulk(); });

  on('fillSampleBulkBtn', 'click', () => {
    const textarea = document.getElementById('bulkImportTextarea');
    if (textarea) {
      textarea.value = [
        '1 [MTG] Lightning Bolt',
        '1 [YGO] Blue-Eyes White Dragon',
        '1 [SWU] Darth Vader, Commanding the First Legion',
        '1 [CHAOTIC] Arias',
        '1 [GWENT] Geralt of Rivia'
      ].join('\n');
    }
  });
  on('runBulkImportBtn', 'click', processBulkImportWithStrictValidation);

  const exportModal = document.getElementById('exportModal');
  on('openExportModalBtn', 'click', () => {
    const deck = getActiveDeck();
    if (!deck || !exportModal) return;
    const area = document.getElementById('exportTextArea');
    if (area) area.value = (deck.cards || []).map(c => `${c.quantity} [${c.sourceGame}] ${c.name}`).join('\n');
    exportModal.classList.remove('hidden');
    exportModal.classList.add('flex');
  });
  const closeExport = () => {
    if (exportModal) {
      exportModal.classList.add('hidden');
      exportModal.classList.remove('flex');
    }
  };
  on('closeExportModalBtn', 'click', closeExport);
  if (exportModal) exportModal.addEventListener('click', (e) => { if (e.target === exportModal) closeExport(); });

  on('copyTextDecklistBtn', 'click', async () => {
    const textarea = document.getElementById('exportTextArea');
    if (textarea) await copyTextSafely(textarea.value);
    showToast('Copied decklist to clipboard!', 'success');
  });

  const downloadTextFile = (fileName, text) => {
    const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(url);
  };
  const deckFileName = deck => String(deck.name || 'deck').toLowerCase().replace(/[^a-z0-9]+/g, '_');
  [
    ['downloadNamesTxtBtn', '_names', buildNamesDecklist],
    ['downloadNamesByGameTxtBtn', '_names_by_game', buildNamesByGameDecklist],
    ['downloadTransferTxtBtn', '_ecg_full', buildDeckTransferText]
  ].forEach(([buttonId, suffix, build]) => {
    on(buttonId, 'click', () => {
      const deck = getActiveDeck();
      if (deck) downloadTextFile(`${deckFileName(deck)}${suffix}.txt`, build(deck));
    });
  });
  on('exportSpoilerPdfBtn', 'click', () => {
    const deck = getActiveDeck();
    if (!deck) return;
    closeExport();
    openDeckSpoiler(deck);
  });
  on('importDeckTxtInput', 'change', async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const imported = importDeckTransferText(await file.text());
      closeExport();
      showToast(`Imported "${imported.name}" as a new deck`, 'success');
    } catch (error) {
      console.error('Full deck import failed:', error);
      showToast(`Could not import deck: ${error.message}`, 'error');
    }
  });

  on('downloadJsonBtn', 'click', () => {
    const deck = getActiveDeck();
    if (!deck) return;
    const blob = new Blob([JSON.stringify(deck, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${deck.name.toLowerCase().replace(/[^a-z0-9]+/g, '_')}.json`;
    a.click();
    URL.revokeObjectURL(url);
  });

  on('downloadAllDecksJsonBtn', 'click', () => {
    const blob = new Blob([JSON.stringify({
      activeDeckId: state.activeDeckId,
      decks: state.decks,
      deckFolders: state.deckFolders,
      activeFormatId: state.activeFormatId,
      formats: state.formats,
      customCardPool: state.customCardPool,
      customCardVersions: state.customCardVersions,
      preferredVersions: state.preferredVersions,
      orientationMetronSettings: state.orientationMetronSettings,
      recordPointConfig: state.recordPointConfig,
      bookmarkedCards: state.bookmarkedCards
    }, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ecg_full_studio_backup.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Exported full ECG Studio backup!', 'success');
  });

  on('uploadJsonInput', 'change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (ev) => {
      try {
        const imported = JSON.parse(ev.target.result);
        if (Array.isArray(imported.decks)) {
          state.deckFolders = normalizeDeckFolders(imported.deckFolders);
          state.decks = imported.decks
            .map(normalizeDeck)
            .map(deck => normalizeDeckFolderMemberships(deck, state.deckFolders));
          if (state.decks.length === 0) state.decks = buildInitialDeckslots();
          state.deckVaultFolderFilter = 'all';
          state.activeDeckId = imported.activeDeckId && state.decks.some(deck => deck.id === imported.activeDeckId)
            ? imported.activeDeckId
            : state.decks[0]?.id;
          if (Array.isArray(imported.formats)) {
            state.formats = withBuiltInFormats(
              mergeImportedFormats(state.formats, imported.formats.map(normalizeFormat))
            );
            state.activeFormatId = imported.activeFormatId && state.formats.some(format => format.id === imported.activeFormatId)
              ? imported.activeFormatId
              : state.formats[0]?.id;
          }
          if (Array.isArray(imported.customCardPool)) state.customCardPool = imported.customCardPool;
          if (Array.isArray(imported.bookmarkedCards)) state.bookmarkedCards = imported.bookmarkedCards;
          if (imported.customCardVersions && typeof imported.customCardVersions === 'object' && !Array.isArray(imported.customCardVersions)) {
            state.customCardVersions = imported.customCardVersions;
          }
          if (imported.preferredVersions) state.preferredVersions = imported.preferredVersions;
          if (isAdministrator() && imported.orientationMetronSettings && typeof imported.orientationMetronSettings === 'object' && !Array.isArray(imported.orientationMetronSettings)) {
            state.orientationMetronSettings = imported.orientationMetronSettings;
          }
          if (isAdministrator() && imported.recordPointConfig && typeof imported.recordPointConfig === 'object') {
            state.recordPointConfig = normalizeRecordPointConfig(imported.recordPointConfig);
            try {
              await publishRecordPointConfig(state.recordPointConfig);
            } catch (error) {
              console.error('Restored Record/Points config could not be published:', error);
              showToast(`Restored locally, but could not publish Record/Points defaults: ${error.message}`, 'error');
            }
          }
          saveAllStateToStorage();
          syncAllViews();
          closeExport();
          showToast('Restored ECG Studio backup!', 'success');
        }
      } catch (err) {
        showToast('Invalid JSON backup file.', 'error');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  });
}

// =========================================================================
Object.assign(window, {
  ensureInspectorAccessibilityPanel,
  renderInspectorAccessibilityDetails,
  openCardInspector,
  renderDeckVault,
  renderRoadmapPage,
  renderSupportedGameOrientationsSection,
  renderOrientationCombinationTester,
  switchTopPage,
  setSidebarMode,
  renderGameFilterCheckboxes,
  showCustomDialog,
  formatFirebaseAuthError,
  bindEvents
});
