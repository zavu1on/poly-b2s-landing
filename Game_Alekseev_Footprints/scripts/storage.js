const GameStore = (() => {
  const KEY_PLAYER = "footprints.player";
  const KEY_RESULTS = "footprints.results";
  const KEY_LAST = "footprints.last";

  function read(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function write(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
  }

  function getPlayer() {
    return read(KEY_PLAYER, null);
  }

  function setPlayer(name) {
    write(KEY_PLAYER, name);
  }

  function getResults() {
    return read(KEY_RESULTS, []);
  }

  // Сохраняем партию в общую историю и отдельно как «последнюю» для страницы итогов
  function saveResult(result) {
    const results = getResults();
    results.push(result);
    write(KEY_RESULTS, results);
    write(KEY_LAST, result);
  }

  function getLast() {
    return read(KEY_LAST, null);
  }

  // Рейтинг: лучшая партия каждого игрока, по убыванию очков
  function getRating() {
    const best = new Map();
    for (const r of getResults()) {
      const prev = best.get(r.name);
      if (!prev || r.score > prev.score) best.set(r.name, r);
    }
    return [...best.values()].sort((a, b) => b.score - a.score);
  }

  function getHistory(name) {
    return getResults()
      .filter((r) => r.name === name)
      .reverse();
  }

  return { getPlayer, setPlayer, saveResult, getLast, getRating, getHistory };
})();
