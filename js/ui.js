// UI rendering and event handling
const UI = (() => {
  const boardEl = document.getElementById('board');
  const timerEl = document.getElementById('timer');
  const btnNew = document.getElementById('btn-new');
  const btnPause = document.getElementById('btn-pause');
  const btnNotes = document.getElementById('btn-notes');
  const btnHint = document.getElementById('btn-hint');
  const diffSelect = document.getElementById('difficulty');

  function init() {
    btnNew.addEventListener('click', startNewGame);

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

  function showWin(seconds) {
    const m = String(Math.floor(seconds / 60)).padStart(2, '0');
    const s = String(seconds % 60).padStart(2, '0');

    const overlay = document.createElement('div');
    overlay.id = 'win-overlay';
    overlay.innerHTML = `
      <div id="win-card">
        <h2>Puzzle Complete!</h2>
        <p>Time: ${m}:${s}</p>
        <button id="btn-again">Play Again</button>
      </div>
    `;
    document.body.appendChild(overlay);

    overlay.querySelector('#btn-again').addEventListener('click', () => {
      overlay.remove();
      startNewGame();
    });
  }

  function onKey(e) {
    const state = Game.getState();
    if (state.paused) return;
    const sel = state.selected;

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
    } else if (sel !== null) {
      let next = sel;
      if (e.key === 'ArrowUp') next = Math.max(0, sel - 9);
      else if (e.key === 'ArrowDown') next = Math.min(80, sel + 9);
      else if (e.key === 'ArrowLeft') next = Math.max(0, sel - 1);
      else if (e.key === 'ArrowRight') next = Math.min(80, sel + 1);
      else return;
      e.preventDefault();
      Game.selectCell(next);
      render();
    }
  }

  return { init, render, updateTimer, showWin };
})();

document.addEventListener('DOMContentLoaded', () => UI.init());
