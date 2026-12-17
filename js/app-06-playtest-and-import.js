'use strict';

// =========================================================================
// 15. INTERACTIVE GOLDFISH PLAYTEST ENGINE
// =========================================================================
function logPlaytestAction(msg) {
  if (!state.playtest || !Array.isArray(state.playtest.log)) return;
  state.playtest.log.unshift(`[T${state.playtest.turn}] ${msg}`);
  if (state.playtest.log.length &gt; 35) state.playtest.log.pop();
}

function movePlaytestCard(sourceZone, targetZone, index) {
  const pt = state.playtest;
  const source = pt?.[sourceZone];
  const target = pt?.[targetZone];
  if (!Array.isArray(source) || !Array.isArray(target) || sourceZone === targetZone) return;
  const [card] = source.splice(index, 1);
  if (!card) return;
  if (sourceZone === 'battlefield' || targetZone === 'battlefield') {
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

function evaluatePlaytestHandCardStatus(card, deck, format) {
  if (typeof canPlayCardAtTime !== 'function') {
    return { playable: true, reasons: [], ambimetronicTax: 0 };
  }
  const pt = state.playtest || {};
  try {
    const res = canPlayCardAtTime(card, {
      deck,
      format,
      availableMetrons: Number(pt.mana) || 0,
      battlefield: pt.battlefield || [],
      hand: pt.hand || [],
      graveyard: pt.graveyard || [],
      exile: pt.exile || []
    });
    return {
      playable: res?.playable !== false,
      reasons: Array.isArray(res?.reasons) ? res.reasons : [],
      ambimetronicTax: Number(res?.ambimetronicTax) || 0
    };
  } catch (err) {
    console.warn('Playtest playability check skipped:', err);
    return { playable: true, reasons: [], ambimetronicTax: 0 };
  }
}

function initPlaytestFromActiveDeck() {
  const deck = getActiveDeck();
  if (!deck) return;
  const nameEl = document.getElementById('playtestDeckName');
  if (nameEl) nameEl.textContent = deck.name;

  const flatCards = [];
  let uidCounter = 1;
  getDeckZoneCards(deck, 'main').forEach(c =&gt; {
    const qty = Math.max(1, Math.ceil(Number(c.quantity) || 1));
    for (let i = 0; i &lt; qty; i++) {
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
  if (!pt) return;
  const activeDeck = getActiveDeck();
  const activeFormat = typeof getActiveFormat === 'function' ? getActiveFormat() : null;

  const setText = (id, value) =&gt; {
    const el = document.getElementById(id);
    if (el) el.textContent = String(value);
  };
  setText('ptTurnVal', pt.turn);
  setText('ptLifeVal', pt.life);
  setText('ptManaVal', pt.mana);
  setText('ptLibraryCountBadge', `${pt.library.length} cards`);
  setText('ptGraveCountBadge', pt.graveyard.length);
  setText('ptExileCountBadge', pt.exile.length);
  setText('ptBoardCount', pt.battlefield.length);
  setText('ptHandCount', pt.hand.length);

  const logEl = document.getElementById('ptActionLog');
  if (logEl) {
    logEl.innerHTML = pt.log.map(entry =&gt; `<div>• ${escapeXml(entry)}</div>`).join('');
  }

  const boardGrid = document.getElementById('ptBattlefieldGrid');
  if (boardGrid) {
    if (pt.battlefield.length === 0) {
      boardGrid.innerHTML = `<div>Battlefield is empty. Click any card in your Hand below to play it here.</div>`;
    } else {
      boardGrid.innerHTML = pt.battlefield.map((c, idx) =&gt; `
        <div>
          <div title="Click to Tap / Untap">
            ${renderCardVisualHtml(c)}
            ${c.counters !== 0 ? `<span>${c.counters &gt; 0 ? '+' : ''}${c.counters}</span>` : ''}
          </div>
          <div>
            
            
            
            
            
            
          </div>
        </div>
      `).join('');
    }
  }

  const handGrid = document.getElementById('ptHandGrid');
  if (handGrid) {
    if (pt.hand.length === 0) {
      handGrid.innerHTML = `<div>Your hand is empty. Click "Draw 1" or "Next Turn" to draw cards.</div>`;
    } else {
      handGrid.innerHTML = pt.hand.map((c, idx) =&gt; {
        const playStatus = evaluatePlaytestHandCardStatus(c, activeDeck, activeFormat);
        const statusBadge = !playStatus.playable
          ? `<span title="${escapeXml(playStatus.reasons.join(' '))}">Unmet Req</span>`
          : (playStatus.ambimetronicTax &gt; 0
            ? `<span title="Ambimetronic tax: +${playStatus.ambimetronicTax} metrons">+${playStatus.ambimetronicTax} Tax</span>`
            : '');
        return `
          <div>
            <div title="${playStatus.playable ? 'Click to Play onto Battlefield' : escapeXml(playStatus.reasons.join(' ') || 'Requirements unmet at this time (click to goldfish anyway)')}">
              ${renderCardVisualHtml(c)}
              ${statusBadge}
              <div>
                
                
                
                
              </div>
            </div>
          </div>
        `;
      }).join('');
    }
  }

  const graveList = document.getElementById('ptGraveyardList');
  if (graveList) {
    graveList.innerHTML = pt.graveyard.length === 0
      ? '<div>Empty</div>'
      : pt.graveyard.map((c, idx) =&gt; `
          <div>
            <span>${escapeXml(c.name)}</span>
            <div>
              
              
              
              
            </div>
          </div>
        `).join('');
  }

  const exileList = document.getElementById('ptExileList');
  if (exileList) {
    exileList.innerHTML = pt.exile.length === 0
      ? '<div>Empty</div>'
      : pt.exile.map((c, idx) =&gt; `
          <div>
            <span>${escapeXml(c.name)}</span>
            <div>
              
              
              
              
            </div>
          </div>
        `).join('');
  }

  if (boardGrid) {
    boardGrid.querySelectorAll('[data-pt-tap-idx]').forEach(el =&gt; {
      el.addEventListener('click', () =&gt; {
        const card = pt.battlefield[Number(el.dataset.ptTapIdx)];
        if (card) {
          card.tapped = !card.tapped;
          logPlaytestAction(`${card.tapped ? 'Tapped' : 'Untapped'} ${card.name}`);
          renderPlaytestBoard();
        }
      });
    });
    boardGrid.querySelectorAll('[data-pt-cnt-plus]').forEach(btn =&gt; {
      btn.addEventListener('click', () =&gt; {
        const card = pt.battlefield[Number(btn.dataset.ptCntPlus)];
        if (card) {
          card.counters = (Number(card.counters) || 0) + 1;
          renderPlaytestBoard();
        }
      });
    });
    boardGrid.querySelectorAll('[data-pt-cnt-minus]').forEach(btn =&gt; {
      btn.addEventListener('click', () =&gt; {
        const card = pt.battlefield[Number(btn.dataset.ptCntMinus)];
        if (card) {
          card.counters = (Number(card.counters) || 0) - 1;
          renderPlaytestBoard();
        }
      });
    });
  }

  if (handGrid) {
    handGrid.querySelectorAll('[data-pt-play-idx]').forEach(el =&gt; {
      el.addEventListener('click', (e) =&gt; {
        e.stopPropagation();
        const idx = Number(el.dataset.ptPlayIdx);
        const targetCard = pt.hand[idx];
        const playStatus = targetCard ? evaluatePlaytestHandCardStatus(targetCard, activeDeck, activeFormat) : { playable: true, reasons: [], ambimetronicTax: 0 };
        const [card] = pt.hand.splice(idx, 1);
        if (card) {
          card.tapped = false;
          card.counters = 0;
          pt.battlefield.push(card);
          const note = !playStatus.playable
            ? ` (Goldfish override — ${playStatus.reasons.join('; ')})`
            : (playStatus.ambimetronicTax &gt; 0 ? ` (+${playStatus.ambimetronicTax} ambimetronic tax)` : '');
          logPlaytestAction(`Played ${card.name}${note}`);
        }
        renderPlaytestBoard();
      });
    });
  }

  [
    [boardGrid, 'battlefield'],
    [handGrid, 'hand'],
    [graveList, 'graveyard'],
    [exileList, 'exile']
  ].forEach(([container, sourceZone]) =&gt; {
    if (!container) return;
    container.querySelectorAll('[data-pt-transfer-index]').forEach(button =&gt; {
      button.addEventListener('click', event =&gt; {
        event.stopPropagation();
        movePlaytestCard(sourceZone, button.dataset.ptTransferTarget, Number(button.dataset.ptTransferIndex));
      });
    });
  });
}

// =========================================================================
// 16. BULK IMPORT WITH STRICT ENTRY-SPEC VALIDATION &amp; ERROR REPORTING
// =========================================================================
function parseBulkLineStrict(rawLine) {
  const trimmed = String(rawLine || '').trim();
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

  const validGameCodes = new Set(ALL_SUPPORTED_GAMES.map(g =&gt; g.id));
  if (!cardName || (gameCode &amp;&amp; !validGameCodes.has(gameCode))) {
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
  const textarea = document.getElementById('bulkImportTextarea');
  if (!textarea) return;
  const rawText = textarea.value;
  const rawLines = rawText.split(/\r?\n/);
  const parsedLines = rawLines.map(parseBulkLineStrict).filter(p =&gt; !p.skip);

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

  if (progressBox) progressBox.classList.remove('hidden');
  if (errorsPanel) errorsPanel.classList.add('hidden');
  if (errorsList) errorsList.innerHTML = '';
  if (runBtn) runBtn.disabled = true;

  let addedCount = 0;
  const rejectedEntries = [];

  for (let i = 0; i &lt; parsedLines.length; i++) {
    const entry = parsedLines[i];
    if (progressLabel) progressLabel.textContent = `Validating (${i + 1}/${parsedLines.length})...`;
    if (progressCount) progressCount.textContent = `${i + 1} / ${parsedLines.length}`;
    if (progressBar) progressBar.style.width = `${Math.round(((i + 1) / parsedLines.length) * 100)}%`;

    if (!entry.valid) {
      rejectedEntries.push(entry);
      continue;
    }

    const customMatch = state.customCardPool.find(c =&gt;
      (!entry.gameCode || (c.sourceGame || '').toUpperCase() === entry.gameCode) &amp;&amp;
      (c.name || '').toLowerCase() === entry.cardName.toLowerCase()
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
      : Array.from(state.selectedSearchGames).filter(gameId =&gt; gameId !== 'CUSTOM');
    const gameResults = await Promise.allSettled(targetGames.map(async gameId =&gt; ({
      gameId,
      cards: await querySingleGameSource(gameId, exactClauses, entry.cardName, true)
    })));
    const exactCard = gameResults
      .filter(result =&gt; result.status === 'fulfilled')
      .flatMap(result =&gt; result.value.cards)
      .find(card =&gt; (card.name || '').toLowerCase() === entry.cardName.toLowerCase());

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
          : `Card "${entry.cardName}" was not found in the selected game databases${gameResults.some(result =&gt; result.status === 'rejected') ? ' (some databases failed to load; check the console)' : ''}. Add a [GAME_CODE] to narrow the search.`
      });
    }
  }

  if (runBtn) runBtn.disabled = false;
  if (progressLabel) progressLabel.textContent = `Completed: ${addedCount} valid card(s) added · ${rejectedEntries.length} rejected.`;

  if (rejectedEntries.length &gt; 0 &amp;&amp; errorsPanel &amp;&amp; errorsList) {
    errorsPanel.classList.remove('hidden');
    errorsList.innerHTML = rejectedEntries.map((rej, idx) =&gt; `
      <div>
        <div>
          <div>Could not import: "${escapeXml(rej.raw)}"</div>
          <div>${escapeXml(rej.reason)} Revise to a supported card or enter as a Custom Card.</div>
        </div>
        
      </div>
    `).join('');

    errorsList.querySelectorAll('[data-send-custom-idx]').forEach(btn =&gt; {
      btn.addEventListener('click', () =&gt; {
        const rej = rejectedEntries[Number(btn.dataset.sendCustomIdx)];
        if (!rej) return;
        const bulkModal = document.getElementById('bulkImportModal');
        if (bulkModal) {
          bulkModal.classList.add('hidden');
          bulkModal.classList.remove('flex');
        }
        switchTopPage('studio');
        setSidebarMode('custom');
        const customGameTag = document.getElementById('customGameTag');
        const customName = document.getElementById('customName');
        if (customGameTag) customGameTag.value = rej.gameCode || 'CUSTOM';
        if (customName) {
          customName.value = rej.cardName || rej.raw;
          customName.focus();
        }
        showToast('Pre-filled Custom Card Studio from rejected line', 'gold');
      });
    });
  }

  if (addedCount &gt; 0) {
    showToast(`Added ${addedCount} validated card(s) to deck`, 'success');
  }
}

// =========================================================================
Object.assign(window, {
  logPlaytestAction,
  movePlaytestCard,
  evaluatePlaytestHandCardStatus,
  initPlaytestFromActiveDeck,
  renderPlaytestBoard,
  parseBulkLineStrict,
  processBulkImportWithStrictValidation
});
