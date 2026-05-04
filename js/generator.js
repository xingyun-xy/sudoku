// Sudoku puzzle generator and solver
const Generator = (() => {
  function shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  function isValid(board, pos, num) {
    const row = Math.floor(pos / 9);
    const col = pos % 9;
    for (let i = 0; i < 9; i++) {
      if (board[row * 9 + i] === num) return false;
      if (board[i * 9 + col] === num) return false;
    }
    const br = Math.floor(row / 3) * 3;
    const bc = Math.floor(col / 3) * 3;
    for (let r = br; r < br + 3; r++) {
      for (let c = bc; c < bc + 3; c++) {
        if (board[r * 9 + c] === num) return false;
      }
    }
    return true;
  }

  // Fill board with a random complete solution
  function fillBoard(board) {
    const empty = board.indexOf(0);
    if (empty === -1) return true;
    const nums = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    for (const num of nums) {
      if (isValid(board, empty, num)) {
        board[empty] = num;
        if (fillBoard(board)) return true;
        board[empty] = 0;
      }
    }
    return false;
  }

  // Count solutions up to `limit` (stops early for performance)
  function countSolutions(board, limit = 2) {
    const empty = board.indexOf(0);
    if (empty === -1) return 1;
    let count = 0;
    for (let num = 1; num <= 9; num++) {
      if (isValid(board, empty, num)) {
        board[empty] = num;
        count += countSolutions(board, limit);
        board[empty] = 0;
        if (count >= limit) return count;
      }
    }
    return count;
  }

  function generate(difficulty) {
    // Build a complete valid solution
    const solution = Array(81).fill(0);
    fillBoard(solution);

    // Remove cells while preserving unique solution
    const removals = { easy: 38, medium: 46, hard: 52 };
    const target = removals[difficulty] ?? 46;

    const puzzle = [...solution];
    const positions = shuffle([...Array(81).keys()]);
    let removed = 0;

    for (const pos of positions) {
      if (removed >= target) break;
      const backup = puzzle[pos];
      puzzle[pos] = 0;
      if (countSolutions([...puzzle]) === 1) {
        removed++;
      } else {
        puzzle[pos] = backup;
      }
    }

    return { puzzle, solution };
  }

  return { generate, isValid };
})();
