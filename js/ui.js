// UI rendering and event handling
const UI = (() => {
  const boardEl = document.getElementById('board');
  const boardStart = document.getElementById('board-start');
  const btnStart = document.getElementById('btn-start');
  const timerEl = document.getElementById('timer');
  const btnNew = document.getElementById('btn-new');
  const btnRecords = document.getElementById('btn-records');
  const recordsOverlay = document.getElementById('records-overlay');
  const recordsBody = document.getElementById('records-body');
  const btnRecordsClose = document.getElementById('btn-records-close');
  const btnHelp = document.getElementById('btn-help');
  const helpOverlay = document.getElementById('help-overlay');
  const btnHelpClose = document.getElementById('btn-help-close');
  const btnPause = document.getElementById('btn-pause');
  const btnNotes = document.getElementById('btn-notes');
  const btnHint = document.getElementById('btn-hint');
  const btnVim = document.getElementById('btn-vim');
  const vimIndicator = document.getElementById('vim-indicator');
  const diffSelect = document.getElementById('difficulty');

  // Vim mode state (UI-only, no game logic involved)
  let vimMode = false;
  let vimInsert = false;
  let pendingG = false;  // true after pressing 'g', waiting for 'g' to complete 'gg'

  function init() {
    btnNew.addEventListener('click', startNewGame);

    btnStart.addEventListener('click', () => {
      Game.startTimer();
      boardStart.hidden = true;
    });

    btnRecords.addEventListener('click', () => {
      renderRecords();
      recordsOverlay.hidden = false;
    });
    btnRecordsClose.addEventListener('click', () => recordsOverlay.hidden = true);
    recordsOverlay.addEventListener('click', e => {
      if (e.target === recordsOverlay) recordsOverlay.hidden = true;
    });

    btnHelp.addEventListener('click', () => helpOverlay.hidden = false);
    btnHelpClose.addEventListener('click', () => helpOverlay.hidden = true);
    helpOverlay.addEventListener('click', e => {
      if (e.target === helpOverlay) helpOverlay.hidden = true;
    });

    btnPause.addEventListener('click', () => {
      const paused = Game.togglePause();
      btnPause.textContent = paused ? '▶' : '⏸';
      boardEl.classList.toggle('paused', paused);
    });

    btnNotes.addEventListener('click', () => {
      const on = Game.toggleNotesMode();
      btnNotes.classList.toggle('active', on);
      render();
    });

    btnHint.addEventListener('click', () => {
      Game.applyHint();
      render();
    });

    btnVim.addEventListener('click', () => {
      vimMode = !vimMode;
      btnVim.classList.toggle('active', vimMode);
      if (vimMode) {
        // Select first cell if nothing selected so hjkl works immediately
        if (Game.getState().selected === null) {
          Game.selectCell(0);
          render();
        }
        setVimInsert(false);
      } else {
        setVimInsert(false);
      }
    });

    document.querySelectorAll('.num-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        if (Game.getState().paused) return;
        Game.inputNumber(parseInt(btn.dataset.num));
        render();
      });
    });

    document.addEventListener('keydown', onKey);

    // Register service worker for PWA
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('./service-worker.js').catch(() => {});
    }

    startNewGame();
  }

  function startNewGame() {
    boardEl.classList.add('loading');
    // Defer heavy generation so the browser can repaint first
    setTimeout(() => {
      Game.newGame(diffSelect.value);
      btnNotes.classList.remove('active');
      btnPause.textContent = '⏸';
      boardEl.classList.remove('paused');
      pendingG = false;
      setVimInsert(false);
      timerEl.textContent = '00:00';
      boardStart.hidden = false;
      render();
      boardEl.classList.remove('loading');
    }, 30);
  }

  function render() {
    const state = Game.getState();
    const errors = Game.getErrors();
    const sel = state.selected;
    const selVal = sel !== null ? state.input[sel] : 0;
    const peers = sel !== null ? Game.getPeers(sel) : new Set();

    const fragments = [];

    for (let i = 0; i < 81; i++) {
      const row = Math.floor(i / 9);
      const col = i % 9;
      const val = state.input[i];
      const isGiven = state.given[i];
      const isSelected = i === sel;
      const isError = errors.has(i);
      const isSameNum = selVal !== 0 && val === selVal && !isSelected;
      const isPeer = peers.has(i) && !isSelected;

      const classes = ['cell'];
      if (isGiven) classes.push('given');
      else if (val !== 0) classes.push('user-input');

      if (isSelected) classes.push('selected');
      else if (isSameNum) classes.push('same-num');
      else if (isPeer) classes.push('highlight');

      if (isError) classes.push('error');

      let inner = '';
      if (val !== 0) {
        inner = val;
      } else if (state.notes[i].size > 0) {
        inner = '<div class="notes-grid">';
        for (let n = 1; n <= 9; n++) {
          inner += `<div class="note">${state.notes[i].has(n) ? n : ''}</div>`;
        }
        inner += '</div>';
      }

      fragments.push(
        `<div class="${classes.join(' ')}" data-index="${i}" data-row="${row}" data-col="${col}">${inner}</div>`
      );
    }

    boardEl.innerHTML = fragments.join('');

    // Attach cell tap events
    boardEl.querySelectorAll('.cell').forEach(cell => {
      cell.addEventListener('click', () => {
        if (!Game.getState().started) {
          Game.startTimer();
          boardStart.hidden = true;
        }
        Game.selectCell(parseInt(cell.dataset.index));
        render();
      });
    });
  }

  function updateTimer(seconds) {
    const m = String(Math.floor(seconds / 60)).padStart(2, '0');
    const s = String(seconds % 60).padStart(2, '0');
    timerEl.textContent = `${m}:${s}`;
  }

  function fmtTime(seconds) {
    const m = String(Math.floor(seconds / 60)).padStart(2, '0');
    const s = String(seconds % 60).padStart(2, '0');
    return `${m}:${s}`;
  }

  function fmtDate(isoString) {
    return new Date(isoString).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  }

  function renderRecords() {
    const { total, count, best, recent } = History.getStats();
    const difficulties = ['easy', 'medium', 'hard'];

    const bestCards = difficulties.map(d => `
      <div class="best-card">
        <div class="best-label">${d.charAt(0).toUpperCase() + d.slice(1)}</div>
        <div class="best-time">${best[d] !== undefined ? fmtTime(best[d]) : '--:--'}</div>
        <div class="best-count">${count[d] || 0} games</div>
      </div>
    `).join('');

    const recentRows = recent.length === 0
      ? '<div class="no-records">No games yet</div>'
      : recent.map(r => `
        <div class="record-row">
          <span class="record-diff ${r.difficulty}">${r.difficulty}</span>
          <span class="record-time">${fmtTime(r.time)}</span>
          <span class="record-date">${fmtDate(r.date)}</span>
        </div>
      `).join('');

    recordsBody.innerHTML = `
      <section>
        <h3>Best Times</h3>
        <div class="best-cards">${bestCards}</div>
      </section>
      <section>
        <h3>Total Completed</h3>
        <div class="total-stat">${total} games</div>
      </section>
      <section>
        <h3>Recent Games</h3>
        <div class="record-list">${recentRows}</div>
      </section>
    `;
  }

  function showWin(seconds) {
    const overlay = document.createElement('div');
    overlay.id = 'win-overlay';
    overlay.innerHTML = `
      <div id="win-card">
        <h2>Puzzle Complete!</h2>
        <p>Time: ${fmtTime(seconds)}</p>
        <div id="win-actions">
          <button id="btn-again">Play Again</button>
          <button id="btn-see-records">Records</button>
        </div>
      </div>
    `;
    document.body.appendChild(overlay);

    overlay.querySelector('#btn-again').addEventListener('click', () => {
      overlay.remove();
      startNewGame();
    });
    overlay.querySelector('#btn-see-records').addEventListener('click', () => {
      overlay.remove();
      renderRecords();
      recordsOverlay.hidden = false;
    });
  }

  function setVimInsert(on) {
    vimInsert = on;
    if (!vimMode) {
      vimIndicator.textContent = '';
      vimIndicator.className = '';
      return;
    }
    vimIndicator.textContent = vimInsert ? '-- INSERT --' : '-- NORMAL --';
    vimIndicator.className = vimInsert ? 'insert' : 'normal';
  }

  function moveCell(sel, key) {
    if (sel === null) return 0;
    const row = Math.floor(sel / 9);
    const col = sel % 9;
    if (key === 'ArrowUp'    || key === 'k') return row > 0 ? sel - 9 : sel;
    if (key === 'ArrowDown'  || key === 'j') return row < 8 ? sel + 9 : sel;
    if (key === 'ArrowLeft'  || key === 'h') return col > 0 ? sel - 1 : sel;
    if (key === 'ArrowRight' || key === 'l') return col < 8 ? sel + 1 : sel;
    return sel;
  }

  // Extended vim motions (NORMAL mode only)
  function vimMotion(key, sel) {
    const row = Math.floor(sel / 9);
    const col = sel % 9;

    switch (key) {
      case '0': return row * 9;                          // start of row
      case '$': return row * 9 + 8;                      // end of row
      case 'G': return 72 + col;                         // last row, same col
      case 'H': return col;                              // first row, same col  (High)
      case 'M': return 36 + col;                         // row 4, same col     (Middle)
      case 'L': return 72 + col;                         // last row, same col  (Low)
      case 'w': {                                        // next 3-col block start (word forward)
        const nextCol = Math.floor(col / 3) * 3 + 3;
        if (nextCol > 8) return row < 8 ? (row + 1) * 9 : sel;
        return row * 9 + nextCol;
      }
      case 'b': {                                        // prev 3-col block start (word back)
        const blockStart = Math.floor(col / 3) * 3;
        if (col === blockStart) {
          if (blockStart === 0) return row > 0 ? (row - 1) * 9 + 6 : sel;
          return row * 9 + blockStart - 3;
        }
        return row * 9 + blockStart;
      }
      case '}': {                                        // next 3-row block start (paragraph down)
        const nextRow = Math.floor(row / 3) * 3 + 3;
        return nextRow > 8 ? sel : nextRow * 9 + col;
      }
      case '{': {                                        // prev 3-row block start (paragraph up)
        const blockRow = Math.floor(row / 3) * 3;
        if (row === blockRow) {
          if (blockRow === 0) return sel;
          return (blockRow - 3) * 9 + col;
        }
        return blockRow * 9 + col;
      }
      default: return sel;
    }
  }

  const MOTION_KEYS = new Set(['0', '$', 'G', 'H', 'M', 'L', 'w', 'b', '{', '}']);

  function ensureStarted() {
    if (!Game.getState().started) {
      Game.startTimer();
      boardStart.hidden = true;
    }
  }

  function onKey(e) {
    if (e.key === 'Escape') {
      if (!recordsOverlay.hidden) { recordsOverlay.hidden = true; return; }
      if (!helpOverlay.hidden) { helpOverlay.hidden = true; return; }
    }
    const state = Game.getState();
    if (state.paused) return;
    const sel = state.selected;

    if (vimMode) {
      onVimKey(e, sel);
    } else {
      onDefaultKey(e, sel);
    }
  }

  function onVimKey(e, sel) {
    ensureStarted();
    if (vimInsert) {
      // INSERT mode
      if (e.key === 'Escape') {
        setVimInsert(false);
      } else if ('123456789'.includes(e.key) && e.key.length === 1) {
        Game.inputNumber(parseInt(e.key));
        render();
      } else if (e.key === 'Backspace' || e.key === '0') {
        Game.inputNumber(0);
        render();
      } else if (['h','j','k','l','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key)) {
        e.preventDefault();
        const next = moveCell(Game.getState().selected ?? 0, e.key);
        Game.selectCell(next);
        render();
      }
    } else {
      // NORMAL mode
      const cur = sel ?? 0;

      // Handle pending 'g' → waiting for second 'g' to form 'gg'
      if (pendingG) {
        pendingG = false;
        if (e.key === 'g') {
          e.preventDefault();
          Game.selectCell(0);
          render();
        }
        return;
      }

      if (e.key === 'g') {
        pendingG = true;
      } else if (e.key === 'i') {
        if (sel !== null && !Game.getState().given[sel]) setVimInsert(true);
      } else if (e.key === 'x') {
        Game.inputNumber(0);
        render();
      } else if (['h','j','k','l','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key)) {
        e.preventDefault();
        Game.selectCell(moveCell(cur, e.key));
        render();
      } else if (MOTION_KEYS.has(e.key)) {
        e.preventDefault();
        Game.selectCell(vimMotion(e.key, cur));
        render();
      }
    }
  }

  function onDefaultKey(e, sel) {
    ensureStarted();
    if ('123456789'.includes(e.key) && e.key.length === 1) {
      Game.inputNumber(parseInt(e.key));
      render();
    } else if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') {
      Game.inputNumber(0);
      render();
    } else if (e.key === 'n' || e.key === 'N') {
      const on = Game.toggleNotesMode();
      btnNotes.classList.toggle('active', on);
      render();
    } else if (sel !== null && ['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key)) {
      e.preventDefault();
      Game.selectCell(moveCell(sel, e.key));
      render();
    }
  }

  return { init, render, updateTimer, showWin };
})();

document.addEventListener('DOMContentLoaded', () => UI.init());
