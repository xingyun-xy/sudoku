// Game history stored in localStorage
const History = (() => {
  const KEY = 'sudoku-history';
  const MAX = 100;

  function load() {
    try {
      return JSON.parse(localStorage.getItem(KEY)) || [];
    } catch {
      return [];
    }
  }

  function save(record) {
    const records = load();
    records.unshift(record);
    if (records.length > MAX) records.length = MAX;
    localStorage.setItem(KEY, JSON.stringify(records));
  }

  function getStats() {
    const records = load();
    const difficulties = ['easy', 'medium', 'hard'];
    const best = {};
    const count = { easy: 0, medium: 0, hard: 0 };

    for (const r of records) {
      count[r.difficulty] = (count[r.difficulty] || 0) + 1;
      if (best[r.difficulty] === undefined || r.time < best[r.difficulty]) {
        best[r.difficulty] = r.time;
      }
    }

    return { total: records.length, count, best, recent: records.slice(0, 30) };
  }

  return { save, load, getStats };
})();
