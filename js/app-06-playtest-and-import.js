'use strict';
// 15. INTERACTIVE GOLDFISH PLAYTEST ENGINE
    // =========================================================================
    function logPlaytestAction(msg) {
      state.playtest.log.unshift(`[T${state.playtest.turn}] ${msg}`);
      if (state.playtest.log.length > 35) state.playtest.log.pop();
    }

    function movePlaytestCard(sourceZone, targetZone, index) {
      const pt = state.playtest;
      const source = pt[sourceZone];
      const target = pt[targetZone];
      if (!Array.isArray(source) || !Array.isArray(target) || sourceZone === targetZone) return;
      const [card] = source.splice(index, 1);
      if (!card) return;
      if (sourceZone === 'battlefield') {
        card.tapped = false;
        card.counters = 0;
      }
      if (targetZone === 'battlefield') {
        card.tapped = false;
        card.counters = 0;
      }
      if (targetZone === 'library' || targetZone === 'graveyard' || targetZone === 'exile') {
        target.unshift(card);
      } else {
        target.push(card);
      }
      const labels = { library: 'Library', hand: 'Hand', battlefield: 'Battlefield', graveyard: 'Graveyard', exile: 'Exile' };
      logPlaytestAction(`Moved ${card.name} from ${labels[sourceZone]} to ${labels[targetZone]}`);
      renderPlaytestBoard();
    }

    function initPlaytestFromActiveDeck() {
      const deck = getActiveDeck();
      if (!deck) return;
      document.getElementById('playtestDeckName').textContent = deck.name;

      const flatCards = [];
      let uidCounter = 1;
      getDeckZoneCards(deck, 'main').forEach(c => {
        for (let i = 0; i < c.quantity; i++) {
          flatCards.push({
            ...JSON.parse(JSON.stringify(c)),
            instanceId: `pt_${uidCounter++}_${Date.now()}`,
            tapped: false,
            counters: 0
          });
        }
      });

      const shuffled = shuffleArray(flatCards);
      state.playtest = {
        turn: 1,
        life: 30,
        mana: 1,
        hand: shuffled.slice(0, 7),
        library: shuffled.slice(7),
        battlefield: [],
        graveyard: [],
        exile: [],
        log: [`Started playtest with "${deck.name}" (${flatCards.length} cards). Drew opening 7.`]
      };
      renderPlaytestBoard();
    }

    function renderPlaytestBoard() {
      const pt = state.playtest;
      document.getElementById('ptTurnVal').textContent = String(pt.turn);
      document.getElementById('ptLifeVal').textContent = String(pt.life);
      document.getElementById('ptManaVal').textContent = String(pt.mana);
      document.getElementById('ptLibraryCountBadge').textContent = `${pt.library.length} cards`;
      document.getElementById('ptGraveCountBadge').textContent = String(pt.graveyard.length);
      document.getElementById('ptExileCountBadge').textContent = String(pt.exile.length);
      document.getElementById('ptBoardCount').textContent = String(pt.battlefield.length);
      document.getElementById('ptHandCount').textContent = String(pt.hand.length);

      document.getElementById('ptActionLog').innerHTML = pt.log.map(entry => `<div>• ${escapeXml(entry)}</div>`).join('');

      const boardGrid = document.getElementById('ptBattlefieldGrid');
      if (pt.battlefield.length === 0) {
        boardGrid.innerHTML = `<div class="col-span-full text-center text-xs text-slate-400 py-12">Battlefield is empty. Click any card in your Hand below to play it here.</div>`;
      } else {
        boardGrid.innerHTML = pt.battlefield.map((c, idx) => `
          <div class="group relative flex flex-col items-center">
            <div data-pt-tap-idx="${idx}" title="Click to Tap / Untap" class="relative w-full tcg-aspect rounded-xl overflow-hidden bg-transparent border-2 ${c.tapped ? 'border-amber-400' : 'border-emerald-400/70'} shadow-lg cursor-pointer transition-all duration-200">
              ${renderCardVisualHtml(c)}
              ${c.counters !== 0 ? `<span class="absolute top-1.5 right-1.5 px-2 py-0.5 rounded-full bg-purple-600 text-white font-mono text-xs font-extrabold shadow">${c.counters > 0 ? '+' : ''}${c.counters}</span>` : ''}
            </div>
            <div class="flex flex-wrap justify-center items-center gap-1 mt-1.5 text-[10px]">
              <button type="button" data-pt-cnt-plus="${idx}" title="+1 Counter" class="px-1.5 py-0.5 rounded bg-abyss-800 hover:bg-purple-600 text-starlight-100 font-mono font-bold cursor-pointer">+1</button>
              <button type="button" data-pt-cnt-minus="${idx}" title="-1 Counter" class="px-1.5 py-0.5 rounded bg-abyss-800 hover:bg-purple-600 text-starlight-100 font-mono font-bold cursor-pointer">-1</button>
              <button type="button" data-pt-transfer-index="${idx}" data-pt-transfer-target="graveyard" title="Move to Graveyard" class="px-1.5 py-0.5 rounded bg-abyss-800 hover:bg-rose-600 text-rose-200 cursor-pointer">GY</button>
              <button type="button" data-pt-transfer-index="${idx}" data-pt-transfer-target="hand" title="Move to Hand" class="px-1.5 py-0.5 rounded bg-abyss-800 hover:bg-sky-600 text-sky-200 cursor-pointer">Hand</button>
              <button type="button" data-pt-transfer-index="${idx}" data-pt-transfer-target="exile" title="Move to Exile" class="px-1.5 py-0.5 rounded bg-abyss-800 hover:bg-amber-600 text-amber-200 cursor-pointer">Ex</button>
              <button type="button" data-pt-transfer-index="${idx}" data-pt-transfer-target="library" title="Put on top of Library" class="px-1.5 py-0.5 rounded bg-abyss-800 hover:bg-indigo-600 text-indigo-200 cursor-pointer">Deck</button>
            </div>
          </div>
        `).join('');
      }

      const handGrid = document.getElementById('ptHandGrid');
      if (pt.hand.length === 0) {
        handGrid.innerHTML = `<div class="col-span-full text-center text-xs text-slate-400 py-8">Your hand is empty. Click "Draw 1" or "Next Turn" to draw cards.</div>`;
      } else {
        handGrid.innerHTML = pt.hand.map((c, idx) => `
          <div class="group relative rounded-xl overflow-hidden bg-transparent border border-sky-400/50 hover:border-starlight-300 shadow-md flex flex-col">
            <div data-pt-play-idx="${idx}" title="Click to Play onto Battlefield" class="relative tcg-aspect w-full cursor-pointer overflow-hidden">
              ${renderCardVisualHtml(c)}
              <div class="absolute inset-x-0 bottom-0 p-1.5 bg-abyss-950/90 opacity-0 group-hover:opacity-100 transition flex items-center justify-between gap-1 text-[10px]">
                <button type="button" class="flex-1 py-1 rounded bg-emerald-500 text-abyss-950 font-bold cursor-pointer">Play</button>
                <button type="button" data-pt-transfer-index="${idx}" data-pt-transfer-target="graveyard" class="px-1.5 py-1 rounded bg-rose-600 text-white font-bold cursor-pointer">GY</button>
                <button type="button" data-pt-transfer-index="${idx}" data-pt-transfer-target="exile" class="px-1.5 py-1 rounded bg-amber-600 text-white font-bold cursor-pointer">Ex</button>
                <button type="button" data-pt-transfer-index="${idx}" data-pt-transfer-target="library" class="px-1.5 py-1 rounded bg-indigo-600 text-white font-bold cursor-pointer">Deck</button>
              </div>
            </div>
          </div>
        `).join('');
      }

      document.getElementById('ptGraveyardList').innerHTML = pt.graveyard.length === 0
        ? '<div class="text-slate-500 italic">Empty</div>'
        : pt.graveyard.map((c, idx) => `
            <div class="flex items-center justify-between gap-1 bg-abyss-950 px-2 py-1 rounded border border-abyss-800">
              <span class="truncate text-starlight-100">${escapeXml(c.name)}</span>
              <div class="flex gap-1 shrink-0">
                <button type="button" data-pt-transfer-index="${idx}" data-pt-transfer-target="hand" class="text-[10px] text-sky-300 hover:underline cursor-pointer">Hand</button>
                <button type="button" data-pt-transfer-index="${idx}" data-pt-transfer-target="battlefield" class="text-[10px] text-emerald-300 hover:underline cursor-pointer">Board</button>
                <button type="button" data-pt-transfer-index="${idx}" data-pt-transfer-target="exile" class="text-[10px] text-amber-300 hover:underline cursor-pointer">Exile</button>
                <button type="button" data-pt-transfer-index="${idx}" data-pt-transfer-target="library" class="text-[10px] text-indigo-300 hover:underline cursor-pointer">Deck</button>
              </div>
            </div>
          `).join('');

      document.getElementById('ptExileList').innerHTML = pt.exile.length === 0
        ? '<div class="text-slate-500 italic">Empty</div>'
        : pt.exile.map((c, idx) => `
            <div class="flex items-center justify-between gap-1 bg-abyss-950 px-2 py-1 rounded border border-abyss-800">
              <span class="truncate text-amber-200">${escapeXml(c.name)}</span>
              <div class="flex gap-1 shrink-0">
                <button type="button" data-pt-transfer-index="${idx}" data-pt-transfer-target="hand" class="text-[10px] text-sky-300 hover:underline cursor-pointer">Hand</button>
                <button type="button" data-pt-transfer-index="${idx}" data-pt-transfer-target="battlefield" class="text-[10px] text-emerald-300 hover:underline cursor-pointer">Board</button>
                <button type="button" data-pt-transfer-index="${idx}" data-pt-transfer-target="graveyard" class="text-[10px] text-rose-300 hover:underline cursor-pointer">GY</button>
                <button type="button" data-pt-transfer-index="${idx}" data-pt-transfer-target="library" class="text-[10px] text-indigo-300 hover:underline cursor-pointer">Deck</button>
              </div>
            </div>
          `).join('');

      boardGrid.querySelectorAll('[data-pt-tap-idx]').forEach(el => {
        el.addEventListener('click', () => {
          const card = pt.battlefield[Number(el.dataset.ptTapIdx)];
          if (card) {
            card.tapped = !card.tapped;
            logPlaytestAction(`${card.tapped ? 'Tapped' : 'Untapped'} ${card.name}`);
            renderPlaytestBoard();
          }
        });
      });
      boardGrid.querySelectorAll('[data-pt-cnt-plus]').forEach(btn => {
        btn.addEventListener('click', () => {
          pt.battlefield[Number(btn.dataset.ptCntPlus)].counters += 1;
          renderPlaytestBoard();
        });
      });
      boardGrid.querySelectorAll('[data-pt-cnt-minus]').forEach(btn => {
        btn.addEventListener('click', () => {
          pt.battlefield[Number(btn.dataset.ptCntMinus)].counters -= 1;
          renderPlaytestBoard();
        });
      });
      handGrid.querySelectorAll('[data-pt-play-idx]').forEach(el => {
        el.addEventListener('click', (e) => {
          e.stopPropagation();
          const [card] = pt.hand.splice(Number(el.dataset.ptPlayIdx), 1);
          if (card) { pt.battlefield.push(card); logPlaytestAction(`Played ${card.name}`); }
          renderPlaytestBoard();
        });
      });
      [
        [boardGrid, 'battlefield'],
        [handGrid, 'hand'],
        [document.getElementById('ptGraveyardList'), 'graveyard'],
        [document.getElementById('ptExileList'), 'exile']
      ].forEach(([container, sourceZone]) => {
        container.querySelectorAll('[data-pt-transfer-index]').forEach(button => {
          button.addEventListener('click', event => {
            event.stopPropagation();
            movePlaytestCard(sourceZone, button.dataset.ptTransferTarget, Number(button.dataset.ptTransferIndex));
          });
        });
      });
    }

    // =========================================================================
    // 16. BULK IMPORT WITH STRICT ENTRY-SPEC VALIDATION & ERROR REPORTING
    // =========================================================================
    function parseBulkLineStrict(rawLine) {
      const trimmed = rawLine.trim();
      if (!trimmed || trimmed.startsWith('//') || trimmed.startsWith('#')) return { skip: true };

      const match = trimmed.match(/^(?:(\d+)\s*[xX]?\s+)?(?:\[([A-Za-z0-9_-]+)\]\s*)?(.+)$/);
      if (!match) {
        return {
          valid: false,
          raw: trimmed,
          reason: 'Malformed line. Use [optional quantity] [optional game code] card name.'
        };
      }

      const quantity = match[1] ? Math.max(1, parseInt(match[1], 10)) : 1;
      const gameCode = match[2] ? match[2].toUpperCase() : '';
      const cardName = match[3].trim();

      const validGameCodes = new Set(ALL_SUPPORTED_GAMES.map(g => g.id));
      if (!cardName || (gameCode && !validGameCodes.has(gameCode))) {
        return {
          valid: false,
          raw: trimmed,
          gameCode: gameCode || undefined,
          cardName,
          reason: gameCode
            ? `Unsupported game prefix [${gameCode}]. Supported codes: ${Array.from(validGameCodes).join(', ')}.`
            : 'A card name is required.'
        };
      }

      return { valid: true, raw: trimmed, quantity, gameCode, cardName };
    }

    async function processBulkImportWithStrictValidation() {
      const rawText = document.getElementById('bulkImportTextarea').value;
      const rawLines = rawText.split(/\r?\n/);
      const parsedLines = rawLines.map(parseBulkLineStrict).filter(p => !p.skip);

      if (parsedLines.length === 0) {
        showToast('Enter at least one card line to import.', 'error');
        return;
      }

      const progressBox = document.getElementById('bulkImportProgress');
      const progressLabel = document.getElementById('bulkProgressLabel');
      const progressCount = document.getElementById('bulkProgressCount');
      const progressBar = document.getElementById('bulkProgressBar');
      const errorsPanel = document.getElementById('bulkImportErrorsPanel');
      const errorsList = document.getElementById('bulkImportErrorsList');
      const runBtn = document.getElementById('runBulkImportBtn');

      progressBox.classList.remove('hidden');
      errorsPanel.classList.add('hidden');
      errorsList.innerHTML = '';
      runBtn.disabled = true;

      let addedCount = 0;
      const rejectedEntries = [];

      for (let i = 0; i < parsedLines.length; i++) {
        const entry = parsedLines[i];
        progressLabel.textContent = `Validating (${i + 1}/${parsedLines.length})...`;
        progressCount.textContent = `${i + 1} / ${parsedLines.length}`;
        progressBar.style.width = `${Math.round(((i + 1) / parsedLines.length) * 100)}%`;

        if (!entry.valid) {
          rejectedEntries.push(entry);
          continue;
        }

        const customMatch = state.customCardPool.find(c =>
          (!entry.gameCode || c.sourceGame.toUpperCase() === entry.gameCode) &&
          c.name.toLowerCase() === entry.cardName.toLowerCase()
        );
        if (customMatch) {
          addCardToDeck(customMatch, entry.quantity);
          addedCount++;
          continue;
        }

        if (entry.gameCode === 'CUSTOM') {
          rejectedEntries.push({
            raw: entry.raw,
            gameCode: 'CUSTOM',
            cardName: entry.cardName,
            reason: `Custom card "${entry.cardName}" does not exist yet in your Custom Card Studio.`
          });
          continue;
        }

        const exactClauses = [{ op: 'NAME', negated: false, val: entry.cardName.toLowerCase() }];
        const targetGames = entry.gameCode
          ? [entry.gameCode]
          : Array.from(state.selectedSearchGames).filter(gameId => gameId !== 'CUSTOM');
        const gameResults = await Promise.allSettled(targetGames.map(async gameId => ({
          gameId,
          cards: await querySingleGameSource(gameId, exactClauses, entry.cardName, true)
        })));
        const exactCard = gameResults
          .filter(result => result.status === 'fulfilled')
          .flatMap(result => result.value.cards)
          .find(card => card.name.toLowerCase() === entry.cardName.toLowerCase());

        if (exactCard) {
          addCardToDeck(exactCard, entry.quantity);
          addedCount++;
        } else {
          rejectedEntries.push({
            raw: entry.raw,
            gameCode: entry.gameCode,
            cardName: entry.cardName,
            reason: entry.gameCode
              ? `Card "${entry.cardName}" was not found in the [${entry.gameCode}] database.`
              : `Card "${entry.cardName}" was not found in the selected game databases${gameResults.some(result => result.status === 'rejected') ? ` (some databases failed to load; check the console)` : ''}. Add a [GAME_CODE] to narrow the search.`
          });
        }
      }

      runBtn.disabled = false;
      progressLabel.textContent = `Completed: ${addedCount} valid card(s) added · ${rejectedEntries.length} rejected.`;

      if (rejectedEntries.length > 0) {
        errorsPanel.classList.remove('hidden');
        errorsList.innerHTML = rejectedEntries.map((rej, idx) => `
          <div class="bg-abyss-900 border border-rose-500/40 rounded-lg p-2.5 flex flex-wrap items-center justify-between gap-2">
            <div class="space-y-0.5 flex-1 min-w-[200px]">
              <div class="font-mono text-rose-200 font-bold">Could not import: "${escapeXml(rej.raw)}"</div>
              <div class="text-[11px] text-slate-300">${escapeXml(rej.reason)} Revise to a supported card or enter as a Custom Card.</div>
            </div>
            <button type="button" data-send-custom-idx="${idx}" class="px-2.5 py-1.5 rounded-lg bg-starlight-300 hover:bg-starlight-200 text-abyss-950 font-bold text-[11px] shrink-0 cursor-pointer">
              Enter as Custom Card →
            </button>
          </div>
        `).join('');

        errorsList.querySelectorAll('[data-send-custom-idx]').forEach(btn => {
          btn.addEventListener('click', () => {
            const rej = rejectedEntries[Number(btn.dataset.sendCustomIdx)];
            document.getElementById('bulkImportModal').classList.add('hidden');
            document.getElementById('bulkImportModal').classList.remove('flex');
            switchTopPage('studio');
            setSidebarMode('custom');
            document.getElementById('customGameTag').value = rej.gameCode || 'CUSTOM';
            document.getElementById('customName').value = rej.cardName || rej.raw;
            document.getElementById('customName').focus();
            showToast('Pre-filled Custom Card Studio from rejected line', 'gold');
          });
        });
      }

      if (addedCount > 0) {
        showToast(`Added ${addedCount} validated card(s) to deck`, 'success');
      }
    }

    // =========================================================================

Object.assign(window, {
  logPlaytestAction,
  movePlaytestCard,
  initPlaytestFromActiveDeck,
  renderPlaytestBoard,
  parseBulkLineStrict,
  processBulkImportWithStrictValidation,
});
