// Game state and logic
const Game = (() => {
  const state = {
    puzzle: [],
    solution: [],
    given: [],      // true = pre-filled, cannot edit
    input: [],      // current board values (includes given + user input)
    notes: [],      // array of Set, pencil marks per cell
    selected: null,
    notesMode: false,
    difficulty: 'medium',
    timer: 0,
    timerInterval: null,
    complete: false,
  };

  function newGame(difficulty) {
    clearInterval(state.timerInterval);
    state.difficulty = difficulty;

    const { puzzle, solution } = Generator.generate(difficulty);
    state.puzzle = puzzle;
    state.solution = solution;
    state.given = puzzle.map(v => v !== 0);
    state.input = [...puzzle];
    state.notes = Array(81).fill(null).map(() => new Set());
    state.selected = null;
    state.notesMode = false;
    state.timer = 0;
    state.complete = false;

    state.started = false;
    state.paused = false;
  }

  function startTimer() {
    if (state.started || state.complete) return;
    state.started = true;
    state.timerInterval = setInterval(() => {
      state.timer++;
      UI.updateTimer(state.timer);
    }, 1000);
  }

  function selectCell(index) {
    state.selected = index;
  }

  function getPeers(pos) {
    const peers = new Set();
    const row = Math.floor(pos / 9);
    const col = pos % 9;
    for (let i = 0; i < 9; i++) {
      peers.add(row * 9 + i);
      peers.add(i * 9 + col);
    }
    const br = Math.floor(row / 3) * 3;
    const bc = Math.floor(col / 3) * 3;
    for (let r = br; r < br + 3; r++) {
      for (let c = bc; c < bc + 3; c++) {
        peers.add(r * 9 + c);
      }
    }
    peers.delete(pos);
    return peers;
  }

  function clearPeerNotes(pos, num) {
    for (const p of getPeers(pos)) {
      state.notes[p].delete(num);
    }
  }

  function inputNumber(num) {
    const i = state.selected;
    if (i === null || state.given[i] || state.complete) return;

    if (num === 0) {
      state.input[i] = 0;
      state.notes[i].clear();
    } else if (state.notesMode && state.input[i] === 0) {
      state.notes[i].has(num) ? state.notes[i].delete(num) : state.notes[i].add(num);
    } else {
      state.input[i] = num;
      state.notes[i].clear();
      clearPeerNotes(i, num);
      checkComplete();
    }
  }

  // Returns set of cell indices that have conflicting values
  function getErrors() {
    const errors = new Set();
    for (let i = 0; i < 81; i++) {
      const val = state.input[i];
      if (val === 0 || state.given[i]) continue;
      for (const p of getPeers(i)) {
        if (state.input[p] === val) {
          errors.add(i);
          break;
        }
      }
    }
    return errors;
  }

  function checkComplete() {
    if (state.input.some(v => v === 0)) return;
    if (getErrors().size === 0) {
      state.complete = true;
      clearInterval(state.timerInterval);
      History.save({
        id: Date.now(),
        date: new Date().toISOString(),
        difficulty: state.difficulty,
        time: state.timer,
      });
      setTimeout(() => UI.showWin(state.timer), 400);
    }
  }

  function applyHint() {
    if (state.complete) return;
    // Prefer the selected empty cell, otherwise pick a random one
    let pos = null;
    if (state.selected !== null && state.input[state.selected] === 0) {
      pos = state.selected;
    } else {
      const empties = [];
      for (let i = 0; i < 81; i++) {
        if (state.input[i] === 0) empties.push(i);
      }
      if (empties.length === 0) return;
      pos = empties[Math.floor(Math.random() * empties.length)];
    }
    state.input[pos] = state.solution[pos];
    state.notes[pos].clear();
    clearPeerNotes(pos, state.solution[pos]);
    state.selected = pos;
    checkComplete();
  }

  function togglePause() {
    if (!state.started || state.complete) return false;
    state.paused = !state.paused;
    if (state.paused) {
      clearInterval(state.timerInterval);
      state.timerInterval = null;
    } else {
      state.timerInterval = setInterval(() => {
        state.timer++;
        UI.updateTimer(state.timer);
      }, 1000);
    }
    return state.paused;
  }

  function toggleNotesMode() {
    state.notesMode = !state.notesMode;
    return state.notesMode;
  }

  function getState() {
    return state;
  }

  return { newGame, startTimer, selectCell, inputNumber, togglePause, toggleNotesMode, applyHint, getErrors, getPeers, getState };
})();
