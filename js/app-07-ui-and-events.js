'use strict';
// 17. CARD INSPECTOR MODAL, VAULT, ROADMAP, AUTH MODAL, & EVENT WIRING
    // =========================================================================
    async function openCardInspector(card) {
      applyCustomVersionsToCard(card);
      const modal = document.getElementById('cardInspectorModal');
      const theme = getBadgeStyleForGame(card.sourceGame);
      let selectedFaceIdx = 0;

      modal.classList.remove('hidden');
      modal.classList.add('flex');

      const renderModalContents = () => {
        const ver = getActiveVersion(card);
        const versions = card.versions || [ver];
        const activeIdx = getPreferredVersionIdx(card);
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
        badge.textContent = card.sourceGame;
        badge.setAttribute('style', theme.badgeStyle);
        badge.className = 'px-2.5 py-0.5 rounded-md text-xs font-mono font-extrabold uppercase tracking-wider border shadow';

        document.getElementById('inspectorCardName').textContent = selectedFace?.name || card.name;
        document.getElementById('inspectorCategory').textContent = card.category || 'Universal Card';
        document.getElementById('inspectorOriginalYear').textContent = String(card.originalYear || ver.year || '—');
        document.getElementById('inspectorStats').textContent = selectedFace?.statsText || card.statsText || '—';
        document.getElementById('inspectorTypeLine').textContent = selectedFace?.typeLine || card.typeLine || '—';
        document.getElementById('inspectorSetInfo').textContent = ver.setInfo || '';
        document.getElementById('inspectorOracleText').textContent = selectedFace?.rulesText || card.rulesText || 'No rules text.';

        document.getElementById('inspectorImageContainer').innerHTML = `
          <div class="tcg-aspect w-full">${renderCardVisualHtml(card, '', null, selectedFaceIdx)}</div>
        `;
        const faceControls = document.getElementById('inspectorCardFaceControls');
        faceControls.classList.toggle('hidden', !faces || faces.length < 2);
        faceControls.innerHTML = faces && faces.length > 1
          ? faces.map((face, idx) => `<button type="button" data-inspector-face="${idx}" class="px-3 py-1.5 rounded-lg border text-xs font-bold cursor-pointer ${idx === selectedFaceIdx ? 'bg-starlight-300 text-abyss-950 border-starlight-300' : 'bg-abyss-950 text-starlight-100 border-abyss-600'}">${escapeXml(face.label || (idx === 0 ? 'Front' : `Side ${idx + 1}`))}</button>`).join('')
          : '';
        faceControls.querySelectorAll('[data-inspector-face]').forEach(button => {
          button.addEventListener('click', () => {
            selectedFaceIdx = Number(button.dataset.inspectorFace);
            renderModalContents();
          });
        });

        // Bookmark button state inside Card Inspector
        const bmBtn = document.getElementById('inspectorBookmarkBtn');
        const bmIcon = document.getElementById('inspectorBookmarkIcon');
        const bmLabel = document.getElementById('inspectorBookmarkLabel');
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

        // Preferred Version FOR THIS SPECIFIC DECK
        const activeDeckObj = getActiveDeck();
        const deckVerBox = document.getElementById('inspectorDeckSpecificVersionBox');
        const deckVerSelect = document.getElementById('inspectorDeckVersionSelect');
        if (activeDeckObj && !state.sharedViewData) {
          deckVerBox.classList.remove('hidden');
          const key = getCardPreferenceKey(card);
          const hasDeckOverride = activeDeckObj.deckPreferredVersions && activeDeckObj.deckPreferredVersions[key] !== undefined;
          const deckOverrideIdx = hasDeckOverride ? getPreferredVersionIdx(card, activeDeckObj) : -1;

          const globalIdx = getPreferredVersionIdx(card, { deckPreferredVersions: {} });
          deckVerSelect.innerHTML = `<option value="-1" ${!hasDeckOverride ? 'selected' : ''}>Use Global Default (${escapeXml(versions[globalIdx]?.label || '1st Printing')})</option>` +
            versions.map((v, idx) =>
              `<option value="${idx}" ${idx === deckOverrideIdx ? 'selected' : ''}>This Deck Only: ${escapeXml(v.label)}</option>`
            ).join('');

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

        document.getElementById('inspectorVersionCountBadge').textContent = `${versions.length} Printing(s)`;
        const verSelect = document.getElementById('inspectorVersionSelect');
        const globalIdx = getPreferredVersionIdx(card, { deckPreferredVersions: {} });
        verSelect.innerHTML = versions.map((v, idx) =>
          `<option value="${idx}" ${idx === globalIdx ? 'selected' : ''}>${escapeXml(v.label)}</option>`
        ).join('');

        verSelect.onchange = (e) => {
          setPreferredVersionForCard(card, Number(e.target.value));
          syncAllViews();
          renderModalContents();
          showToast('Saved global default printing for this card', 'gold');
        };

        const galleryEl = document.getElementById('inspectorPrintingsGallery');
        const customVersionForm = document.getElementById('inspectorCustomVersionForm');
        customVersionForm.classList.toggle('hidden', Boolean(state.sharedViewData));
        customVersionForm.onsubmit = async (event) => {
          event.preventDefault();
          const fileInput = document.getElementById('inspectorCustomVersionFile');
          const submitButton = customVersionForm.querySelector('button[type="submit"]');
          const file = fileInput.files?.[0];
          if (!file) {
            showToast('Choose an image for the custom version.', 'error');
            return;
          }

          submitButton.disabled = true;
          try {
            const imageUrl = await optimizeCustomVersionImage(file);
            const label = document.getElementById('inspectorCustomVersionLabel').value.trim();
            const setInfo = document.getElementById('inspectorCustomVersionSet').value.trim();
            const year = Number(document.getElementById('inspectorCustomVersionYear').value) || new Date().getFullYear();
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
            submitButton.disabled = false;
          }
        };
        galleryEl.innerHTML = versions.map((v, idx) => {
          const isSelected = idx === activeIdx;
          return `
            <button type="button" data-gallery-ver-idx="${idx}" title="${escapeXml(v.label)}" class="relative tcg-aspect rounded-lg overflow-hidden border-2 transition cursor-pointer ${
              isSelected ? 'border-starlight-300 ring-2 ring-starlight-300/60 scale-105 z-10' : 'border-abyss-700 hover:border-starlight-200 opacity-80 hover:opacity-100'
            }">
              ${renderCardVisualHtml(card, '', idx)}
              <span class="absolute bottom-0 inset-x-0 bg-abyss-950/90 text-[8px] font-mono text-center text-starlight-100 truncate px-0.5">
                ${escapeXml(v.year || '')}
              </span>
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

        const deckZoneBox = document.getElementById('inspectorDeckZoneBox');
        const tagsSection = document.getElementById('inspectorDeckTagsSection');
        const zoneActions = document.getElementById('inspectorDeckZoneActions');
        if (getActiveDeck() && !state.sharedViewData) {
          deckZoneBox.classList.remove('hidden');
          zoneActions.innerHTML = DECK_ZONES.map(zone => {
            const entry = getDeckZoneCards(getActiveDeck(), zone.id).find(item => item.id === card.id);
            const quantity = Number(entry?.quantity) || 0;
            return `
              <div class="flex items-center justify-between gap-2">
                <span class="text-[11px] text-starlight-100">${escapeXml(zone.label)} <span class="font-mono text-emerald-200">(${quantity})</span></span>
                <div class="flex gap-1">
                  <button type="button" data-zone-add="${zone.id}" class="px-2 py-1 rounded bg-emerald-700 hover:bg-emerald-600 text-white text-[10px] font-bold cursor-pointer">Add</button>
                  <button type="button" data-zone-remove="${zone.id}" ${quantity === 0 ? 'disabled' : ''} class="px-2 py-1 rounded bg-rose-900/70 hover:bg-rose-800 text-rose-100 text-[10px] font-bold disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer">Remove</button>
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

          const deckEntry = getDeckZoneCards(getActiveDeck()).find(entry => entry.id === card.id);
          if (deckEntry) {
            tagsSection.classList.remove('hidden');
            const tags = deckEntry.tags || [];
            document.getElementById('inspectorTagsChips').innerHTML = tags.length > 0
              ? tags.map(t => `
                  <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-sky-500/20 border border-sky-400/50 text-sky-200 font-mono text-xs">
                    #${escapeXml(t)}
                    <button type="button" data-insp-del-tag="${escapeXml(t)}" class="hover:text-rose-300 cursor-pointer">×</button>
                  </span>
                `).join('')
              : '<span class="text-[11px] text-slate-400">No tags assigned to this card yet.</span>';

            document.querySelectorAll('[data-insp-del-tag]').forEach(btn => {
              btn.addEventListener('click', () => {
                removeTagFromDeckCard(deckEntry.id, btn.dataset.inspDelTag);
                renderModalContents();
              });
            });

            document.getElementById('inspectorAddTagBtn').onclick = () => {
              const inp = document.getElementById('inspectorNewTagInput');
              if (inp.value.trim()) {
                addTagToDeckCard(deckEntry.id, inp.value.trim());
                inp.value = '';
                renderModalContents();
              }
            };
          } else {
            tagsSection.classList.add('hidden');
          }
        } else {
          deckZoneBox.classList.add('hidden');
          tagsSection.classList.add('hidden');
        }

        const activeFmt = getActiveFormat();
        const recordInput = document.getElementById('inspectorRecordInput');
        const globalPointInput = document.getElementById('inspectorGlobalPointInput');
        const saveGlobalValuesBtn = document.getElementById('inspectorSaveGlobalValuesBtn');
        const clearValueOverridesBtn = document.getElementById('inspectorClearValueOverridesBtn');
        recordInput.value = resolveCardRecordValue(card) ?? '';
        globalPointInput.value = resolveCardPointsValue(card, activeFmt);
        recordInput.disabled = !isAdministrator();
        globalPointInput.disabled = !isAdministrator();
        saveGlobalValuesBtn.disabled = !isAdministrator();
        clearValueOverridesBtn.disabled = !isAdministrator();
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

        document.getElementById('inspectorFormatName').textContent = activeFmt.name;
        document.getElementById('inspectorFormatPointCostBox').classList.toggle('hidden', activeFmt.id === 'ouroboros');
        const currentPts = activeFmt.cardPointOverrides?.[card.id] !== undefined
          ? activeFmt.cardPointOverrides[card.id]
          : 0;
        document.getElementById('inspectorPointInput').value = currentPts;
        const canEditPoints = activeFmt.id !== 'ouroboros' || isAdministrator();
        document.getElementById('inspectorPointInput').disabled = !canEditPoints;
        document.getElementById('inspectorSavePointBtn').disabled = !canEditPoints;

        document.getElementById('inspectorSavePointBtn').onclick = async () => {
          if (activeFmt.id === 'ouroboros' && !isAdministrator()) {
            showToast('Only administrators can edit Ouroboros.', 'error');
            return;
          }
          const val = Math.max(0, Number(document.getElementById('inspectorPointInput').value) || 0);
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

        const isManuallyBanned = (activeFmt.manualBannedCards || []).some(entry => entry.id === card.id);
        const banButton = document.getElementById('inspectorBanToggleBtn');
        document.getElementById('inspectorBanFormatName').textContent = activeFmt.name;
        document.getElementById('inspectorBanStatus').textContent = isManuallyBanned ? 'This card is manually banned.' : 'This card is not manually banned.';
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
      const validFilters = new Set(['all', 'unfiled', ...state.deckFolders.map(folder => folder.id)]);
      if (!validFilters.has(state.deckVaultFolderFilter)) state.deckVaultFolderFilter = 'all';
      folderFilter.innerHTML = [
        '<option value="all">All folders</option>',
        '<option value="unfiled">Unfiled</option>',
        ...state.deckFolders.map(folder => `<option value="${escapeXml(folder.id)}">${escapeXml(folder.name)}</option>`)
      ].join('');
      folderFilter.value = state.deckVaultFolderFilter;
      const selectedFolder = state.deckFolders.find(folder => folder.id === state.deckVaultFolderFilter);
      document.getElementById('renameDeckFolderBtn').disabled = !selectedFolder;
      document.getElementById('deleteDeckFolderBtn').disabled = !selectedFolder;
      const visibleDecks = state.decks.filter(deck => {
        if (state.deckVaultFolderFilter === 'unfiled') return !deck.folderId;
        if (state.deckVaultFolderFilter === 'all') return true;
        return deck.folderId === state.deckVaultFolderFilter;
      });
      grid.innerHTML = visibleDecks.length ? visibleDecks.map(deck => {
        const idx = state.decks.indexOf(deck);
        const isCurrent = deck.id === state.activeDeckId;
        const totalCards = deck.cards.reduce((s, c) => s + (Number(c.quantity) || 1), 0);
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
        const gameSet = Array.from(new Set(deck.cards.map(c => c.sourceGame)));

        return `
          <div data-vault-deck-id="${escapeXml(deck.id)}" class="vault-deck-slot bg-abyss-900 border ${isCurrent ? 'border-starlight-300 ring-1 ring-starlight-300/40' : 'border-abyss-700 hover:border-abyss-600'} rounded-2xl p-4 flex flex-col justify-between gap-3 shadow-lg transition">
            <div>
              <div class="flex items-center justify-between gap-2 mb-1.5">
                <div class="flex items-center gap-2">
                  <span class="font-mono text-[11px] text-slate-400">SLOT #${idx + 1}</span>
                  <button type="button" draggable="true" data-vault-drag-handle="${escapeXml(deck.id)}" title="Drag this handle to reorder decks" aria-label="Drag to reorder deckslots" class="px-2 py-0.5 rounded bg-abyss-800 hover:bg-abyss-700 border border-abyss-600 text-slate-300 cursor-grab active:cursor-grabbing">↕</button>
                </div>
                <div class="flex items-center gap-1">
                  ${deck.isPublic ? '<span class="px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 font-mono text-[10px] font-bold">PUBLIC</span>' : ''}
                  ${isCurrent ? '<span class="px-2 py-0.5 rounded-full bg-starlight-300/20 text-starlight-300 font-mono text-[10px] font-bold">ACTIVE</span>' : ''}
                </div>
              </div>
              <h3 class="font-display text-sm font-bold text-starlight-50 truncate">${escapeXml(deck.name)}</h3>
              <label class="flex items-center gap-2 mt-2 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Folder
                <select data-deck-folder-select="${escapeXml(deck.id)}" class="min-w-0 flex-1 rounded-lg border border-abyss-700 bg-abyss-950 px-2 py-1 text-[11px] normal-case tracking-normal text-starlight-100">
                  <option value="" ${deck.folderId ? '' : 'selected'}>Unfiled</option>
                  ${state.deckFolders.map(folder => `<option value="${escapeXml(folder.id)}" ${deck.folderId === folder.id ? 'selected' : ''}>${escapeXml(folder.name)}</option>`).join('')}
                </select>
              </label>
              <div class="flex items-center gap-1.5 flex-wrap mt-1">
                <span class="text-xs font-mono text-starlight-300 font-semibold">${totalCards} cards</span>
                <span class="text-[10px] font-mono text-amber-200">${exemplarCard ? 'Exemplar set' : 'No exemplar'} · ${sampleFeatureCards.length}/16 samples</span>
                ${gameSet.map(g => `<span class="px-1.5 py-0.2 rounded text-[10px] font-mono bg-abyss-800 text-starlight-100">${escapeXml(g)}</span>`).join('')}
              </div>

              <div class="mt-3 h-28 relative rounded-xl border border-abyss-800 bg-abyss-950 overflow-hidden">
                ${renderDeckSlotFan(exemplarCard, sampleFeatureCards, deck)}
                ${!exemplarCard && sampleFeatureCards.length === 0
                  ? `<span class="absolute inset-0 flex items-center justify-center text-[11px] text-slate-300">${deck.cards.length > 0 ? 'Choose an exemplar and sample cards' : 'Empty Deckslot'}</span>`
                  : ''}
                ${exemplarCard ? '<span class="absolute bottom-1 left-1 z-30 rounded bg-amber-300/90 px-1.5 py-0.5 text-[8px] font-mono font-bold text-abyss-950">EXEMPLAR</span>' : ''}
              </div>
            </div>

            <div class="flex items-center gap-1.5 pt-2 border-t border-abyss-800">
              <button type="button" data-open-vault-deck="${escapeXml(deck.id)}" class="flex-1 py-1.5 px-2.5 rounded-lg bg-starlight-300 hover:bg-starlight-200 text-abyss-950 font-bold text-xs transition cursor-pointer">
                Open Slot
              </button>
              <button type="button" data-del-vault-deck="${escapeXml(deck.id)}" class="p-1.5 rounded-lg bg-abyss-800 hover:bg-rose-600 text-starlight-100 hover:text-white text-xs transition cursor-pointer">
                Remove
              </button>
            </div>
          </div>
        `;
      }).join('') : '<div class="col-span-full rounded-xl border border-dashed border-abyss-700 p-8 text-center text-sm text-slate-400">No deckslots in this folder yet.</div>';

      grid.querySelectorAll('[data-vault-drag-handle]').forEach(handle => {
        handle.addEventListener('dragstart', (event) => {
          event.dataTransfer.setData('text/plain', handle.dataset.vaultDragHandle);
          event.dataTransfer.effectAllowed = 'move';
          handle.closest('[data-vault-deck-id]').classList.add('opacity-50');
        });
        handle.addEventListener('dragend', () => {
          const slot = handle.closest('[data-vault-deck-id]');
          slot.classList.remove('opacity-50');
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
          state.activeDeckId = btn.dataset.openVaultDeck;
          saveAllStateToStorage();
          syncAllViews();
          switchTopPage('studio');
        });
      });

      grid.querySelectorAll('[data-deck-folder-select]').forEach(select => {
        select.addEventListener('change', () => {
          const deck = state.decks.find(item => item.id === select.dataset.deckFolderSelect);
          if (!deck) return;
          deck.folderId = select.value;
          saveAllStateToStorage();
          syncAllViews();
        });
      });

      grid.querySelectorAll('[data-del-vault-deck]').forEach(btn => {
        btn.addEventListener('click', () => {
          if (state.decks.length <= 1) {
            showToast('At least 1 deckslot must remain.', 'error');
            return;
          }
          state.decks = state.decks.filter(d => d.id !== btn.dataset.delVaultDeck);
          if (state.activeDeckId === btn.dataset.delVaultDeck) state.activeDeckId = state.decks[0].id;
          saveAllStateToStorage();
          syncAllViews();
        });
      });
    }

    function renderRoadmapPage(filterText = '') {
      const container = document.getElementById('roadmapCategoriesContainer');
      const pillsContainer = document.getElementById('roadmapSubcategoryPills');
      const query = filterText.trim().toLowerCase();

      pillsContainer.innerHTML = TO_BE_SUPPORTED_SUBCATEGORIES.map(sub => `
        <a href="#subcat_${escapeXml(sub.id)}" class="px-2.5 py-1 rounded-lg bg-abyss-950 hover:bg-abyss-800 border border-abyss-700 text-[11px] font-semibold text-starlight-100 hover:text-starlight-300 transition">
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
          <section id="subcat_${escapeXml(sub.id)}" class="bg-abyss-900/60 border border-abyss-700 rounded-2xl p-4 sm:p-6 space-y-4">
            <div class="border-b border-abyss-700 pb-3">
              <div class="flex items-center gap-2.5">
                <h3 class="font-display text-base sm:text-lg font-bold text-starlight-200">${escapeXml(sub.title)}</h3>
                <span class="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-200 font-mono text-xs font-bold">${filteredGames.length}</span>
              </div>
              <p class="text-xs text-slate-300 mt-0.5">${escapeXml(sub.subtitle)}</p>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
              ${filteredGames.map((game, gIdx) => `
                <div class="bg-abyss-950 border border-abyss-700 hover:border-starlight-300/60 rounded-xl p-3.5 flex flex-col justify-between gap-2.5 transition">
                  <div>
                    <div class="flex items-center justify-between gap-2 mb-2">
                      ${buildVectorGameLogoSvg(game, gIdx + 500)}
                      <span class="text-[10px] font-mono text-amber-300">Pending Online DB</span>
                    </div>
                    <div class="text-sm font-bold text-starlight-50">${escapeXml(game.name)}</div>
                    <div class="text-[11px] text-slate-400 mt-0.5">${escapeXml(game.era)}</div>
                  </div>
                  <button type="button" data-create-for-game="${escapeXml(game.tag)}" class="w-full py-1.5 px-2.5 rounded-lg bg-abyss-850 hover:bg-starlight-300 hover:text-abyss-950 border border-abyss-600 text-starlight-100 font-semibold text-[11px] transition cursor-pointer">
                    + Add Custom Card for ${escapeXml(game.tag)}
                  </button>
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
          document.getElementById('customGameTag').value = tag;
          document.getElementById('customName').focus();
        });
      });
    }

    function switchTopPage(pageId) {
      state.activePage = pageId;
      const signOutButton = document.getElementById('signOutBtn');
      if (signOutButton) signOutButton.classList.toggle('hidden', pageId !== 'home');
      if (pageId === 'vault') state.deckVaultFanOrder = {};
      document.getElementById('pageHome').classList.toggle('hidden', pageId !== 'home');
      document.getElementById('pageStudio').classList.toggle('hidden', pageId !== 'studio');
      if (pageId === 'studio') document.getElementById('pageStudio').classList.add('flex');
      else document.getElementById('pageStudio').classList.remove('flex');

      document.getElementById('pagePlaytest').classList.toggle('hidden', pageId !== 'playtest');
      if (pageId === 'playtest') initPlaytestFromActiveDeck();

      document.getElementById('pageVault').classList.toggle('hidden', pageId !== 'vault');
      if (pageId === 'vault') renderDeckVault();
      document.getElementById('pageFormats').classList.toggle('hidden', pageId !== 'formats');
      document.getElementById('pageRoadmap').classList.toggle('hidden', pageId !== 'roadmap');

      document.querySelectorAll('.nav-tab-btn').forEach(btn => {
        const isTarget = btn.dataset.page === pageId;
        btn.className = isTarget
          ? 'nav-tab-btn px-3 py-1.5 rounded-lg text-xs font-bold bg-starlight-300 text-abyss-950 shadow transition cursor-pointer flex items-center gap-1.5'
          : 'nav-tab-btn px-3 py-1.5 rounded-lg text-xs font-semibold text-starlight-100 hover:bg-abyss-800 transition cursor-pointer flex items-center gap-1.5';
      });
    }

    function setSidebarMode(mode) {
      state.sidebarMode = mode;
      document.getElementById('sidebarSearchSection').classList.toggle('hidden', mode !== 'search');
      document.getElementById('sidebarBookmarksSection').classList.toggle('hidden', mode !== 'bookmarks');
      document.getElementById('sidebarCustomSection').classList.toggle('hidden', mode !== 'custom');

      document.getElementById('sidebarModeSearchBtn').className = mode === 'search'
        ? 'py-1.5 px-2 rounded-lg text-xs font-bold bg-starlight-300 text-abyss-950 shadow transition cursor-pointer'
        : 'py-1.5 px-2 rounded-lg text-xs font-semibold text-starlight-100 hover:bg-abyss-800 transition cursor-pointer';

      document.getElementById('sidebarModeBookmarksBtn').className = mode === 'bookmarks'
        ? 'py-1.5 px-2 rounded-lg text-xs font-bold bg-starlight-300 text-abyss-950 shadow transition cursor-pointer flex items-center justify-center gap-1'
        : 'py-1.5 px-2 rounded-lg text-xs font-semibold text-starlight-100 hover:bg-abyss-800 transition cursor-pointer flex items-center justify-center gap-1';

      document.getElementById('sidebarModeCustomBtn').className = mode === 'custom'
        ? 'py-1.5 px-2 rounded-lg text-xs font-bold bg-starlight-300 text-abyss-950 shadow transition cursor-pointer'
        : 'py-1.5 px-2 rounded-lg text-xs font-semibold text-starlight-100 hover:bg-abyss-800 transition cursor-pointer';

      if (mode === 'bookmarks') renderBookmarksView();
    }

    function renderGameFilterCheckboxes() {
      const container = document.getElementById('gameFilterCheckboxes');
      document.getElementById('selectedGameCountLabel').textContent = String(state.selectedSearchGames.size);

      const advGameSel = document.getElementById('advGameSelect');
      advGameSel.innerHTML = `<option value="">All Checked Active Games (${state.selectedSearchGames.size})</option>` +
        ALL_SUPPORTED_GAMES.map(g => `<option value="${g.id}">${escapeXml(g.fullName)} [${g.id}]</option>`).join('');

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

    function bindEvents() {
      bindCloudRecoveryEvents();
      // =====================================================================
      // FIREBASE AUTH MODAL & ACCOUNT EVENTS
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
        authErrorBox.classList.add('hidden');
        const usernameInput = document.getElementById('authDisplayNameInput');
        if (mode === 'signin') {
          authDisplayNameField.classList.add('hidden');
          usernameInput.required = false;
          authSubmitBtn.textContent = 'Sign In to Cloud Account';
          authTabSignInBtn.className = 'py-1.5 rounded-lg text-xs font-bold bg-starlight-300 text-abyss-950 shadow cursor-pointer';
          authTabRegisterBtn.className = 'py-1.5 rounded-lg text-xs font-semibold text-starlight-100 hover:bg-abyss-800 cursor-pointer';
        } else {
          authDisplayNameField.classList.remove('hidden');
          usernameInput.required = true;
          authSubmitBtn.textContent = 'Create Cloud Account';
          authTabRegisterBtn.className = 'py-1.5 rounded-lg text-xs font-bold bg-starlight-300 text-abyss-950 shadow cursor-pointer';
          authTabSignInBtn.className = 'py-1.5 rounded-lg text-xs font-semibold text-starlight-100 hover:bg-abyss-800 cursor-pointer';
        }
      };

      document.getElementById('openAuthModalBtn').addEventListener('click', () => {
        setAuthModalMode('signin');
        authModal.classList.remove('hidden');
        authModal.classList.add('flex');
      });
      document.getElementById('toggleThemeBtn').addEventListener('click', () => {
        state.theme = state.theme === 'dark' ? 'light' : 'dark';
        applyTheme();
        try {
          localStorage.setItem(STORAGE_THEME_KEY, state.theme);
        } catch (error) {
          console.warn('Theme preference could not be saved:', error);
        }
      });

      const closeAuthModal = () => {
        authModal.classList.add('hidden');
        authModal.classList.remove('flex');
      };
      document.getElementById('closeAuthModalBtn').addEventListener('click', closeAuthModal);
      authModal.addEventListener('click', (e) => { if (e.target === authModal) closeAuthModal(); });
      authTabSignInBtn.addEventListener('click', () => setAuthModalMode('signin'));
      authTabRegisterBtn.addEventListener('click', () => setAuthModalMode('register'));

      document.getElementById('googleSignInBtn').addEventListener('click', async () => {
        authErrorBox.classList.add('hidden');
        try {
          await signInWithPopup(auth, googleProvider);
          closeAuthModal();
          showToast('Signed in with Google!', 'success');
        } catch (err) {
          authErrorBox.textContent = formatFirebaseAuthError(err);
          authErrorBox.classList.remove('hidden');
        }
      });

      document.getElementById('emailAuthForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        authErrorBox.classList.add('hidden');
        const email = document.getElementById('authEmailInput').value.trim();
        const password = document.getElementById('authPasswordInput').value;
        const displayName = document.getElementById('authDisplayNameInput').value.trim();

        authSubmitBtn.disabled = true;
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
            showToast('Account created & synced to cloud!', 'success');
          }
        } catch (err) {
          authErrorBox.textContent = formatFirebaseAuthError(err);
          authErrorBox.classList.remove('hidden');
        } finally {
          authSubmitBtn.disabled = false;
        }
      });

      document.getElementById('authResetPasswordBtn').addEventListener('click', async () => {
        const email = document.getElementById('authEmailInput').value.trim();
        if (!email) {
          authErrorBox.textContent = 'Enter your email address above first, then click Forgot password.';
          authErrorBox.classList.remove('hidden');
          return;
        }
        try {
          await sendPasswordResetEmail(auth, email);
          showToast(`Password reset email sent to ${email}`, 'info');
        } catch (err) {
          authErrorBox.textContent = formatFirebaseAuthError(err);
          authErrorBox.classList.remove('hidden');
        }
      });

      document.getElementById('signOutBtn').addEventListener('click', async () => {
        await signOut(auth);
        showToast('Signed out. Switched to local browser cache.', 'info');
      });

      // =====================================================================
      // SHARE DECK MODAL & SHARED DECK CLONING EVENTS
      // =====================================================================
      const shareModal = document.getElementById('shareDeckModal');
      const closeShareModal = () => {
        shareModal.classList.add('hidden');
        shareModal.classList.remove('flex');
      };
      document.getElementById('closeShareDeckModalBtn').addEventListener('click', closeShareModal);
      shareModal.addEventListener('click', (e) => { if (e.target === shareModal) closeShareModal(); });

      document.getElementById('openShareDeckModalBtn').addEventListener('click', () => {
        const deck = getActiveDeck();
        if (!deck) return;
        document.getElementById('shareModalDeckName').textContent = deck.name;
        shareModal.classList.remove('hidden');
        shareModal.classList.add('flex');

        const reqAuth = document.getElementById('shareRequiresAuthNotice');
        const signedInCtrls = document.getElementById('shareSignedInControls');

        if (!state.currentUser) {
          reqAuth.classList.remove('hidden');
          signedInCtrls.classList.add('hidden');
        } else {
          reqAuth.classList.add('hidden');
          signedInCtrls.classList.remove('hidden');
          const linkBox = document.getElementById('shareLinkBox');
          const statusDesc = document.getElementById('shareStatusDesc');
          if (deck.isPublic && deck.shareId) {
            statusDesc.textContent = 'Public — anyone with the link below can view & clone';
            linkBox.classList.remove('hidden');
            document.getElementById('shareDeckUrlInput').value = buildShareUrl(state.currentUser.uid, deck.shareId);
          } else {
            statusDesc.textContent = 'Private — only visible on your signed-in devices';
            linkBox.classList.add('hidden');
          }
        }
      });

      document.getElementById('sharePromptSignInBtn').addEventListener('click', () => {
        closeShareModal();
        setAuthModalMode('signin');
        authModal.classList.remove('hidden');
        authModal.classList.add('flex');
      });

      document.getElementById('toggleDeckPublicBtn').addEventListener('click', async () => {
        const url = await publishActiveDeckToCloud();
        if (url) {
          document.getElementById('shareStatusDesc').textContent = 'Public — anyone with the link below can view & clone';
          document.getElementById('shareLinkBox').classList.remove('hidden');
          const inp = document.getElementById('shareDeckUrlInput');
          inp.value = url;
          await copyTextSafely(url);
          syncAllViews();
          showToast('Published deck & copied share link!', 'success');
        }
      });

      document.getElementById('copyShareDeckUrlBtn').addEventListener('click', async () => {
        const inp = document.getElementById('shareDeckUrlInput');
        await copyTextSafely(inp.value);
        showToast('Shareable deck URL copied!', 'success');
      });

      document.getElementById('unpublishDeckBtn').addEventListener('click', async () => {
        await unpublishActiveDeckFromCloud();
        document.getElementById('shareStatusDesc').textContent = 'Private — only visible on your signed-in devices';
        document.getElementById('shareLinkBox').classList.add('hidden');
        syncAllViews();
        showToast('Deck is now private.', 'info');
      });

      document.getElementById('cloneSharedDeckBtn').addEventListener('click', () => {
        if (!state.sharedViewData) return;
        const clonedDeck = {
          id: `cloned_${Date.now()}`,
          name: `${state.sharedViewData.deckName} (Clone)`,
          isPublic: false,
          shareId: '',
          cards: JSON.parse(JSON.stringify(state.sharedViewData.cards))
        };
        state.decks.push(clonedDeck);
        state.activeDeckId = clonedDeck.id;
        state.sharedViewData = null;
        document.getElementById('sharedDeckBanner').classList.add('hidden');
        window.history.replaceState({}, document.title, window.location.pathname);
        saveAllStateToStorage();
        syncAllViews();
        showToast(`Cloned "${clonedDeck.name}" into your deckslots!`, 'success');
      });

      document.getElementById('exitSharedDeckBtn').addEventListener('click', () => {
        state.sharedViewData = null;
        document.getElementById('sharedDeckBanner').classList.add('hidden');
        window.history.replaceState({}, document.title, window.location.pathname);
        syncAllViews();
      });

      // =====================================================================
      // NAVIGATION, HOMEPAGE, PLAYTEST, SEARCH, & DECK EVENTS
      // =====================================================================
      document.getElementById('brandHomeBtn').addEventListener('click', () => switchTopPage('home'));
      document.querySelectorAll('.nav-tab-btn').forEach(btn => {
        btn.addEventListener('click', () => switchTopPage(btn.dataset.page));
      });
      document.getElementById('reshuffleCollageBtn').addEventListener('click', drawLiveRandomCollage);
      document.getElementById('homeEnterDeckbuilderBtn').addEventListener('click', () => switchTopPage('studio'));
      document.getElementById('deckToPlaytestBtn').addEventListener('click', () => switchTopPage('playtest'));

      document.getElementById('toggleSampleHandBtn').addEventListener('click', () => {
        const drawer = document.getElementById('sampleHandDrawer');
        if (drawer.classList.contains('hidden')) {
          drawSampleOpeningHand(true);
        } else {
          drawer.classList.add('hidden');
        }
      });
      document.getElementById('drawNewSampleHandBtn').addEventListener('click', () => drawSampleOpeningHand(true));
      document.getElementById('drawExtraSampleCardBtn').addEventListener('click', () => drawSampleOpeningHand(false));
      document.getElementById('closeSampleHandBtn').addEventListener('click', () => {
        document.getElementById('sampleHandDrawer').classList.add('hidden');
      });

      document.getElementById('ptLifePlusBtn').addEventListener('click', () => { state.playtest.life++; renderPlaytestBoard(); });
      document.getElementById('ptLifeMinusBtn').addEventListener('click', () => { state.playtest.life--; renderPlaytestBoard(); });
      document.getElementById('ptManaPlusBtn').addEventListener('click', () => { state.playtest.mana++; renderPlaytestBoard(); });
      document.getElementById('ptManaMinusBtn').addEventListener('click', () => { state.playtest.mana = Math.max(0, state.playtest.mana - 1); renderPlaytestBoard(); });
      document.getElementById('ptUntapAllBtn').addEventListener('click', () => {
        state.playtest.battlefield.forEach(c => c.tapped = false);
        logPlaytestAction('Untapped all permanents');
        renderPlaytestBoard();
      });
      document.getElementById('ptNextTurnBtn').addEventListener('click', () => {
        state.playtest.turn++;
        state.playtest.mana = state.playtest.turn;
        state.playtest.battlefield.forEach(c => c.tapped = false);
        if (state.playtest.library.length > 0) {
          const drawn = state.playtest.library.shift();
          state.playtest.hand.push(drawn);
          logPlaytestAction(`Turn ${state.playtest.turn}: Untapped all & drew ${drawn.name}`);
        } else {
          logPlaytestAction(`Turn ${state.playtest.turn}: Library empty!`);
        }
        renderPlaytestBoard();
      });
      document.getElementById('ptResetGameBtn').addEventListener('click', initPlaytestFromActiveDeck);
      document.getElementById('ptDraw1Btn').addEventListener('click', () => {
        if (state.playtest.library.length > 0) {
          const drawn = state.playtest.library.shift();
          state.playtest.hand.push(drawn);
          logPlaytestAction(`Drew ${drawn.name}`);
          renderPlaytestBoard();
        }
      });
      document.getElementById('ptDraw7Btn').addEventListener('click', () => {
        const all = [...state.playtest.library, ...state.playtest.hand];
        const shuffled = shuffleArray(all);
        state.playtest.hand = shuffled.slice(0, 7);
        state.playtest.library = shuffled.slice(7);
        logPlaytestAction('Mulliganed & drew new 7-card hand');
        renderPlaytestBoard();
      });
      document.getElementById('ptShuffleBtn').addEventListener('click', () => {
        state.playtest.library = shuffleArray(state.playtest.library);
        logPlaytestAction('Shuffled library');
        renderPlaytestBoard();
      });
      document.getElementById('ptMill1Btn').addEventListener('click', () => {
        if (state.playtest.library.length > 0) {
          const milled = state.playtest.library.shift();
          state.playtest.graveyard.unshift(milled);
          logPlaytestAction(`Milled ${milled.name}`);
          renderPlaytestBoard();
        }
      });
      document.getElementById('ptScry3Btn').addEventListener('click', () => {
        const box = document.getElementById('ptScryBox');
        box.classList.remove('hidden');
        const top3 = state.playtest.library.slice(0, 3);
        document.getElementById('ptScryCardsList').innerHTML = top3.length === 0
          ? '<div class="text-slate-400">Library empty</div>'
          : top3.map((c, idx) => `
              <div class="flex items-center justify-between gap-1 bg-abyss-900 px-2 py-1 rounded border border-abyss-700">
                <span class="truncate text-starlight-50">${idx + 1}. ${escapeXml(c.name)}</span>
                <button type="button" data-scry-bottom-idx="${idx}" class="text-[10px] text-amber-300 hover:underline shrink-0 cursor-pointer">Put Bottom</button>
              </div>
            `).join('');
        document.querySelectorAll('[data-scry-bottom-idx]').forEach(btn => {
          btn.addEventListener('click', () => {
            const [moved] = state.playtest.library.splice(Number(btn.dataset.scryBottomIdx), 1);
            if (moved) {
              state.playtest.library.push(moved);
              logPlaytestAction(`Scry: Put ${moved.name} on bottom of library`);
              document.getElementById('ptScry3Btn').click();
              renderPlaytestBoard();
            }
          });
        });
      });
      document.getElementById('ptCloseScryBtn').addEventListener('click', () => {
        document.getElementById('ptScryBox').classList.add('hidden');
      });

      document.getElementById('sidebarModeSearchBtn').addEventListener('click', () => setSidebarMode('search'));
      document.getElementById('sidebarModeBookmarksBtn').addEventListener('click', () => setSidebarMode('bookmarks'));
      document.getElementById('sidebarModeCustomBtn').addEventListener('click', () => setSidebarMode('custom'));

      document.getElementById('clearAllBookmarksBtn').addEventListener('click', async () => {
        if (state.bookmarkedCards.length === 0) return;
        const ok = await showCustomDialog({ title: 'Clear All Bookmarks?', message: 'Remove all bookmarked cards from your saved bookmarks list?', showInput: false, confirmText: 'Clear Bookmarks' });
        if (!ok) return;
        state.bookmarkedCards = [];
        saveAllStateToStorage();
        renderBookmarksView();
        if (state.searchResults.length > 0) renderSearchResults();
        showToast('Cleared all bookmarked cards.', 'info');
      });

      document.getElementById('selectAllGamesBtn').addEventListener('click', () => {
        ALL_SUPPORTED_GAMES.forEach(s => state.selectedSearchGames.add(s.id));
        renderGameFilterCheckboxes();
      });

      document.getElementById('clearGamesBtn').addEventListener('click', () => {
        state.selectedSearchGames.clear();
        renderGameFilterCheckboxes();
      });

      document.getElementById('toggleAdvancedSearchBtn').addEventListener('click', () => {
        document.getElementById('advancedSearchDrawer').classList.toggle('hidden');
      });

      document.getElementById('resetAdvancedFiltersBtn').addEventListener('click', () => {
        document.getElementById('advGameSelect').value = '';
        document.getElementById('advExcludeParasiticCards').checked = false;
        ['advSubtype', 'advRulesText', 'advColorText', 'advCostMin', 'advCostMax', 'advAtkMin', 'advDefMin', 'advSetRarity'].forEach(id => {
          document.getElementById(id).value = '';
        });
      });

      document.getElementById('applyAdvancedSearchBtn').addEventListener('click', () => {
        const parts = [];
        const existingBase = document.getElementById('cardSearchInput').value.replace(/\b(g|t|o|c|s|cost|pow|hp):[^\s]+/gi, '').trim();
        if (existingBase) parts.push(existingBase);

        const gVal = document.getElementById('advGameSelect').value;
        if (gVal) parts.push(`g:${gVal.toLowerCase()}`);

        const tVal = document.getElementById('advSubtype').value.trim();
        if (tVal) parts.push(tVal.includes(' ') ? `t:"${tVal}"` : `t:${tVal}`);

        const oVal = document.getElementById('advRulesText').value.trim();
        if (oVal) parts.push(oVal.includes(' ') ? `o:"${oVal}"` : `o:${oVal}`);

        const cVal = document.getElementById('advColorText').value.trim();
        if (cVal) parts.push(cVal.includes(' ') ? `c:"${cVal}"` : `c:${cVal}`);

        const cMin = document.getElementById('advCostMin').value;
        if (cMin !== '') parts.push(`cost>=${cMin}`);

        const cMax = document.getElementById('advCostMax').value;
        if (cMax !== '') parts.push(`cost<=${cMax}`);

        const aMin = document.getElementById('advAtkMin').value;
        if (aMin !== '') parts.push(`pow>=${aMin}`);

        const dMin = document.getElementById('advDefMin').value;
        if (dMin !== '') parts.push(`hp>=${dMin}`);

        const srVal = document.getElementById('advSetRarity').value.trim();
        if (srVal) parts.push(`s:${srVal}`);

        document.getElementById('cardSearchInput').value = parts.join(' ');
        executeMultiverseSearch();
      });

      document.getElementById('cardSearchForm').addEventListener('submit', (e) => {
        e.preventDefault();
        executeMultiverseSearch();
      });

      document.getElementById('searchLoadMoreBtn').addEventListener('click', async () => {
        const nextPage = state.searchResults.slice(state.searchVisibleCount, state.searchVisibleCount + 30);
        await Promise.all(nextPage.filter(card => card.sourceGame === 'MTG').map(ensureOriginalSearchPrinting));
        state.searchVisibleCount += 30;
        renderSearchResults();
      });

      document.querySelectorAll('.quick-chip').forEach(chip => {
        chip.addEventListener('click', () => {
          document.getElementById('cardSearchInput').value = chip.dataset.quickTerm;
          executeMultiverseSearch();
        });
      });

      document.getElementById('customCardForm').addEventListener('submit', (e) => {
        e.preventDefault();
        const name = document.getElementById('customName').value.trim();
        const gameTag = (document.getElementById('customGameTag').value.trim() || 'CUSTOM').toUpperCase();
        if (!name) return;

        const yearVal = Number(document.getElementById('customYear').value) || 2023;
        const cardObj = {
          id: `custom_${gameTag.toLowerCase()}_${Date.now()}`,
          sourceGame: gameTag,
          name,
          category: document.getElementById('customCategory').value,
          colorText: document.getElementById('customColorText').value.trim() || 'Neutral',
          rarity: 'Custom',
          numericCost: Math.max(0, Number(document.getElementById('customCost').value) || 0),
          originalYear: yearVal,
          isDigitalOnly: document.getElementById('customIsDigital').value === 'true',
          typeLine: document.getElementById('customTypeLine').value.trim() || `${gameTag} Card`,
          statsText: document.getElementById('customStats').value.trim() || `Cost ${document.getElementById('customCost').value || 0}`,
          rulesText: document.getElementById('customRules').value.trim() || 'Custom ECG card.',
          selectedVersionIdx: 0,
          versions: [{ label: `1st: Original Printing (${yearVal})`, setInfo: `${gameTag} Original`, year: yearVal, imageUrl: document.getElementById('customImageUrl').value.trim() }]
        };

        state.customCardPool.unshift(cardObj);
        addCardToDeck(cardObj, 1);
        showToast(`Created & added "${name}" [${gameTag}]`, 'gold');
        document.getElementById('customName').value = '';
        document.getElementById('customImageUrl').value = '';
        document.getElementById('customRules').value = '';
      });

      document.getElementById('deckSortSelect').addEventListener('change', (e) => {
        state.deckSortBy = e.target.value;
        renderDeckWorkspace();
      });

      document.getElementById('groupBySelect').addEventListener('change', (e) => {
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

      document.getElementById('toggleOverlayBadgesBtn').addEventListener('click', () => {
        state.showOverlayBadges = !state.showOverlayBadges;
        document.getElementById('overlayBadgesStateLabel').textContent = state.showOverlayBadges ? 'Shown' : 'Clean Art';
        renderDeckWorkspace();
      });

      document.getElementById('cardSizeSlider').addEventListener('input', (e) => {
        state.cardSize = Number(e.target.value);
        const labels = { 1: 'Sml', 2: 'Med', 3: 'Lrg', 4: 'XL' };
        document.getElementById('cardSizeLabel').textContent = labels[state.cardSize] || 'Med';
        renderDeckWorkspace();
      });

      document.getElementById('activeFormatSelector').addEventListener('change', (e) => {
        state.activeFormatId = e.target.value;
        state.selectedFormatEditorId = e.target.value;
        saveAllStateToStorage();
        syncAllViews();
      });

      document.getElementById('toggleFormatAuditBtn').addEventListener('click', () => {
        document.getElementById('formatAuditDrawer').classList.toggle('hidden');
      });

      document.getElementById('jumpToFormatsEditorBtn').addEventListener('click', () => {
        state.selectedFormatEditorId = state.activeFormatId;
        state.formatPageOpen = true;
        renderFormatsStudio();
        switchTopPage('formats');
      });

      document.getElementById('createNewFormatBtn').addEventListener('click', async () => {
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

      document.getElementById('deckSelector').addEventListener('change', (e) => {
        state.activeDeckId = e.target.value;
        saveAllStateToStorage();
        syncAllViews();
      });
      document.getElementById('activeDeckZoneSelect').addEventListener('change', (e) => {
        state.activeDeckZone = e.target.value;
        state.activeTagFilter = '';
        syncAllViews();
      });

      const addNewDeckslotAction = () => {
        const nextIdx = state.decks.length + 1;
        const newDeck = { id: `ecg_slot_${nextIdx}_${Date.now()}`, name: `ECG deck #${nextIdx}`, isPublic: false, shareId: '', cards: [] };
        state.decks.push(newDeck);
        state.activeDeckId = newDeck.id;
        saveAllStateToStorage();
        syncAllViews();
        showToast(`Added "${newDeck.name}"`, 'success');
      };

      document.getElementById('newDeckBtn').addEventListener('click', addNewDeckslotAction);
      document.getElementById('vaultAddSlotBtn').addEventListener('click', addNewDeckslotAction);

      document.getElementById('deckVaultFolderFilter').addEventListener('change', (event) => {
        state.deckVaultFolderFilter = event.target.value;
        renderDeckVault();
      });

      document.getElementById('createDeckFolderBtn').addEventListener('click', async () => {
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
        state.deckVaultFolderFilter = id;
        saveAllStateToStorage();
        syncAllViews();
        showToast(`Created folder "${name}".`, 'success');
      });

      document.getElementById('renameDeckFolderBtn').addEventListener('click', async () => {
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

      document.getElementById('deleteDeckFolderBtn').addEventListener('click', async () => {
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
          if (deck.folderId === folder.id) deck.folderId = '';
        });
        state.deckVaultFolderFilter = 'all';
        saveAllStateToStorage();
        syncAllViews();
        showToast(`Deleted folder "${folder.name}".`, 'success');
      });

      document.getElementById('renameDeckBtn').addEventListener('click', async () => {
        const deck = getActiveDeck();
        if (!deck || deck.isReadOnlyShared) return;
        const name = await showCustomDialog({ title: 'Rename Deckslot', defaultValue: deck.name, confirmText: 'Save' });
        if (!name) return;
        deck.name = name;
        saveAllStateToStorage();
        syncAllViews();
      });

      document.getElementById('clearDeckBtn').addEventListener('click', async () => {
        const deck = getActiveDeck();
        if (!deck || deck.isReadOnlyShared || deck.cards.length === 0) return;
        const ok = await showCustomDialog({ title: 'Empty This Deckslot?', message: `Remove all cards from "${deck.name}"?`, showInput: false, confirmText: 'Empty Slot' });
        if (!ok) return;
        deck.cards = [];
        deck.exemplarFeatureId = null;
        deck.sampleFeatureCardIds = [];
        saveAllStateToStorage();
        syncAllViews();
      });

      document.getElementById('roadmapFilterInput').addEventListener('input', (e) => renderRoadmapPage(e.target.value));

      document.getElementById('closeInspectorBtn').addEventListener('click', () => {
        document.getElementById('cardInspectorModal').classList.add('hidden');
        document.getElementById('cardInspectorModal').classList.remove('flex');
      });
      document.getElementById('cardInspectorModal').addEventListener('click', (e) => {
        if (e.target.id === 'cardInspectorModal') {
          document.getElementById('cardInspectorModal').classList.add('hidden');
          document.getElementById('cardInspectorModal').classList.remove('flex');
        }
      });

      const bulkModal = document.getElementById('bulkImportModal');
      document.getElementById('openBulkImportBtn').addEventListener('click', () => {
        bulkModal.classList.remove('hidden');
        bulkModal.classList.add('flex');
      });
      const closeBulk = () => { bulkModal.classList.add('hidden'); bulkModal.classList.remove('flex'); };
      document.getElementById('closeBulkImportBtn').addEventListener('click', closeBulk);
      document.getElementById('cancelBulkImportBtn').addEventListener('click', closeBulk);
      bulkModal.addEventListener('click', (e) => { if (e.target === bulkModal) closeBulk(); });

      document.getElementById('fillSampleBulkBtn').addEventListener('click', () => {
        document.getElementById('bulkImportTextarea').value = [
          '1 [MTG] Lightning Bolt',
          '1 [YGO] Blue-Eyes White Dragon',
          '1 [SWU] Darth Vader, Commanding the First Legion',
          '1 [CHAOTIC] Arias',
          '1 [GWENT] Geralt of Rivia'
        ].join('\n');
      });
      document.getElementById('runBulkImportBtn').addEventListener('click', processBulkImportWithStrictValidation);

      const exportModal = document.getElementById('exportModal');
      document.getElementById('openExportModalBtn').addEventListener('click', () => {
        const deck = getActiveDeck();
        if (!deck) return;
        document.getElementById('exportTextArea').value = deck.cards.map(c => `${c.quantity} [${c.sourceGame}] ${c.name}`).join('\n');
        exportModal.classList.remove('hidden');
        exportModal.classList.add('flex');
      });
      const closeExport = () => { exportModal.classList.add('hidden'); exportModal.classList.remove('flex'); };
      document.getElementById('closeExportModalBtn').addEventListener('click', closeExport);
      exportModal.addEventListener('click', (e) => { if (e.target === exportModal) closeExport(); });

      document.getElementById('copyTextDecklistBtn').addEventListener('click', async () => {
        const textarea = document.getElementById('exportTextArea');
        await copyTextSafely(textarea.value);
        showToast('Copied decklist to clipboard!', 'success');
      });

      document.getElementById('downloadJsonBtn').addEventListener('click', () => {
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

      document.getElementById('downloadAllDecksJsonBtn').addEventListener('click', () => {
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

      document.getElementById('uploadJsonInput').addEventListener('change', (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = async (ev) => {
          try {
            const imported = JSON.parse(ev.target.result);
            if (Array.isArray(imported.decks)) {
              state.deckFolders = normalizeDeckFolders(imported.deckFolders);
              state.decks = imported.decks.map(normalizeDeck);
              const validFolderIds = new Set(state.deckFolders.map(folder => folder.id));
              state.decks.forEach(deck => {
                if (deck.folderId && !validFolderIds.has(deck.folderId)) deck.folderId = '';
              });
              if (state.decks.length === 0) state.decks = buildInitialDeckslots();
              state.deckVaultFolderFilter = 'all';
              state.activeDeckId = imported.activeDeckId && state.decks.some(deck => deck.id === imported.activeDeckId)
                ? imported.activeDeckId
                : state.decks[0]?.id;
              if (Array.isArray(imported.formats)) {
                if (isAdministrator()) {
                  state.formats = imported.formats.map(normalizeFormat);
                } else {
                  const currentCoreFormat = state.formats.find(format => format.id === 'ouroboros');
                  state.formats = imported.formats.filter(format => format.id !== 'ouroboros').map(normalizeFormat);
                  if (currentCoreFormat) state.formats.unshift(currentCoreFormat);
                }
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
  openCardInspector,
  renderDeckVault,
  renderRoadmapPage,
  switchTopPage,
  setSidebarMode,
  renderGameFilterCheckboxes,
  showCustomDialog,
  formatFirebaseAuthError,
  bindEvents,
});
