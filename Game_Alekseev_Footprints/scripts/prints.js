const Prints = (() => {
  const SIZE = 12;
  const SVG_NS = "http://www.w3.org/2000/svg";

  // Эталоны нарисованы символами: «#» — черный пиксель, «.» — белый
  const SOURCES = [
    {
      id: "human",
      name: "Ступня человека",
      rows: [
        "............",
        ".##.##.#.#..",
        ".##.##.#.#..",
        "............",
        "..######....",
        ".########...",
        ".########...",
        "..#######...",
        "...#####....",
        "...######...",
        "...######...",
        "....####....",
      ],
    },
    {
      id: "bird",
      name: "Птица",
      rows: [
        "............",
        ".#....#....#",
        "..#...#...#.",
        "...#..#..#..",
        "....#.#.#...",
        ".....###....",
        "......#.....",
        "......#.....",
        "......#.....",
        ".....##.....",
        "....##......",
        "............",
      ],
    },
    {
      id: "cat",
      name: "Кошачья лапа",
      rows: [
        "............",
        "...##..##...",
        "...##..##...",
        ".##......##.",
        ".##......##.",
        "............",
        "....####....",
        "...######...",
        "..########..",
        "..########..",
        "...######...",
        "............",
      ],
    },
    {
      id: "hoof",
      name: "Подкова",
      rows: [
        "............",
        "....####....",
        "..########..",
        ".###....###.",
        ".##......##.",
        ".##......##.",
        ".##......##.",
        ".##......##.",
        "..##....##..",
        "..##....##..",
        "............",
        "............",
      ],
    },
    {
      id: "alien",
      name: "Пришелец",
      rows: [
        "............",
        ".###....###.",
        ".#.#....#.#.",
        ".###....###.",
        "............",
        ".....##.....",
        "....####....",
        ".....##.....",
        "............",
        "....####....",
        "....#..#....",
        "....####....",
      ],
    },
    {
      id: "snake",
      name: "Змея",
      rows: [
        "............",
        ".....###....",
        "......##....",
        "......##....",
        "......##....",
        ".....##.....",
        "....##......",
        "...##.......",
        "..##........",
        "..###.......",
        "...######...",
        "....#####...",
      ],
    },
    {
      id: "boot",
      name: "Протектор ботинка",
      rows: [
        "...######...",
        "..#.#.#.##..",
        "..########..",
        "..#.#.#.#...",
        "...######...",
        "............",
        "............",
        "...#####....",
        "..#.#.#.#...",
        "..#######...",
        "...#####....",
        "............",
      ],
    },
    {
      id: "dino",
      name: "Ящер",
      rows: [
        "#....##....#",
        "##...##...##",
        ".##..##..##.",
        "..##.##.##..",
        "...######...",
        "...######...",
        "....####....",
        "....####....",
        ".....##.....",
        "............",
        "............",
        "............",
      ],
    },
    {
      id: "tentacle",
      name: "Щупальце",
      rows: [
        "........##..",
        ".......#..#.",
        "........##..",
        "....##......",
        "...#..#.....",
        "....##......",
        ".##.........",
        "#..#........",
        ".##.........",
        ".....##.....",
        "....#..#....",
        ".....##.....",
      ],
    },
  ];

  // Перевод строкового рисунка в цифровую матрицу
  function parse(rows) {
    return rows.map((row) => [...row].map((ch) => (ch === "#" ? 1 : 0)));
  }

  const ETALONS = SOURCES.map((src) => ({ id: src.id, name: src.name, grid: parse(src.rows) }));

  function random(n) {
    return Math.floor(Math.random() * n);
  }

  function empty() {
    return Array.from({ length: SIZE }, () => new Array(SIZE).fill(0));
  }

  function clone(g) {
    return g.map((row) => row.slice());
  }

  // Поворот на 90° по часовой стрелке
  function rotate(g) {
    const r = empty();
    for (let y = 0; y < SIZE; y++) {
      for (let x = 0; x < SIZE; x++) {
        r[y][x] = g[SIZE - 1 - x][y];
      }
    }
    return r;
  }

  function rotateTimes(g, k) {
    let r = g;
    for (let i = 0; i < k; i++) r = rotate(r);
    return r;
  }

  // Зеркальное отражение по горизонтали
  function mirror(g) {
    return g.map((row) => row.slice().reverse());
  }

  // Сдвиг рисунка; клетки, ушедшие за край, теряются
  function shift(g, dx, dy) {
    const r = empty();
    for (let y = 0; y < SIZE; y++) {
      for (let x = 0; x < SIZE; x++) {
        const nx = x + dx;
        const ny = y + dy;
        if (g[y][x] && nx >= 0 && ny >= 0 && nx < SIZE && ny < SIZE) r[ny][nx] = 1;
      }
    }
    return r;
  }

  function count(g) {
    return g.reduce((sum, row) => sum + row.reduce((a, b) => a + b, 0), 0);
  }

  // Случайный сдвиг на 0–1 клетку без потери пикселей: сдвигаем только к свободному краю
  function randomShift(g) {
    const dxs = [0];
    const dys = [0];
    if (!g.some((row) => row[0])) dxs.push(-1);
    if (!g.some((row) => row[SIZE - 1])) dxs.push(1);
    if (!g[0].includes(1)) dys.push(-1);
    if (!g[SIZE - 1].includes(1)) dys.push(1);
    return shift(g, dxs[random(dxs.length)], dys[random(dys.length)]);
  }

  // Возвращает количество различных ячеек у двух матриц
  function hamming(a, b) {
    let d = 0;
    for (let y = 0; y < SIZE; y++) {
      for (let x = 0; x < SIZE; x++) {
        if (a[y][x] !== b[y][x]) d++;
      }
    }
    return d;
  }

  // Расстояние «с точностью до поворота и сдвига»: минимум расстояния Хэмминга
  // по всем четырем поворотам эталона и сдвигам до двух клеток
  function distance(candidate, etalon) {
    let best = Number.POSITIVE_INFINITY;
    for (let k = 0; k < 4; k++) {
      const turned = rotateTimes(etalon, k);
      for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          best = Math.min(best, hamming(candidate, shift(turned, dx, dy)));
        }
      }
    }
    return best;
  }

  // «Замусоривание»: случайные пятна грязи и стертые пиксели
  function addNoise(g, amount) {
    const r = clone(g);
    let flips = 0;
    for (let guard = 0; flips < amount && guard < 500; guard++) {
      const x = random(SIZE);
      const y = random(SIZE);
      const addDirt = Math.random() < 0.7;
      if (addDirt && !r[y][x]) {
        r[y][x] = 1;
        flips++;
      } else if (!addDirt && r[y][x] && count(r) > 12) {
        r[y][x] = 0;
        flips++;
      }
    }
    return r;
  }

  // Случайный «органический» отпечаток: клеточный автомат сглаживает белый шум
  function randomBlob() {
    let g = empty();
    for (let y = 1; y < SIZE - 1; y++) {
      for (let x = 1; x < SIZE - 1; x++) g[y][x] = Math.random() < 0.46 ? 1 : 0;
    }
    for (let step = 0; step < 3; step++) {
      const next = empty();
      for (let y = 1; y < SIZE - 1; y++) {
        for (let x = 1; x < SIZE - 1; x++) {
          let n = 0;
          for (let j = -1; j <= 1; j++) {
            for (let i = -1; i <= 1; i++) n += g[y + j][x + i];
          }
          next[y][x] = n >= 5 ? 1 : 0;
        }
      }
      g = next;
    }
    return g;
  }

  // Минимальное отличие мутанта от эталона, заметное глазу, а не только алгоритму
  const MUTANT_MIN = 16;

  // Порог однозначности: на таком расстоянии след не спутать с эталоном даже с учетом шума
  function separation(noise) {
    return noise * 2 + 4;
  }

  // Случайный эталон, отличный от данного
  function otherEtalon(g) {
    const others = ETALONS.filter((e) => e.grid !== g);
    return others[random(others.length)].grid;
  }

  // Случайная клетка, удовлетворяющая условию, или null
  function randomCell(test) {
    const cells = [];
    for (let y = 0; y < SIZE; y++) {
      for (let x = 0; x < SIZE; x++) {
        if (test(x, y)) cells.push({ x, y });
      }
    }
    return cells.length ? cells[random(cells.length)] : null;
  }

  // Пуст ли квадрат вместе с отступом margin вокруг
  function areaIsEmpty(g, ax, ay, size, margin) {
    for (let y = ay - margin; y < ay + size + margin; y++) {
      for (let x = ax - margin; x < ax + size + margin; x++) {
        if (y >= 0 && x >= 0 && y < SIZE && x < SIZE && g[y][x]) return false;
      }
    }
    return true;
  }

  // Стирает заметную часть фигуры и дорисовывает лишний фрагмент на пустом месте
  function cutAndGraft(g) {
    const r = clone(g);
    const size = 3 + random(2);
    // Стираемый блок ищем там, где он заденет больше всего черных клеток:
    // из нескольких случайных мест на фигуре берем самое «плотное»
    let cut;
    let cutCount = 0;
    for (let i = 0; i < 12; i++) {
      const c = randomCell((x, y) => g[y][x] === 1);
      const ex = Math.min(Math.max(c.x - 1, 0), SIZE - size);
      const ey = Math.min(Math.max(c.y - 1, 0), SIZE - size);
      let n = 0;
      for (let y = ey; y < ey + size; y++) {
        for (let x = ex; x < ex + size; x++) n += g[y][x];
      }
      if (n > cutCount) {
        cut = { ex, ey };
        cutCount = n;
      }
    }
    for (let y = cut.ey; y < cut.ey + size; y++) {
      for (let x = cut.ex; x < cut.ex + size; x++) r[y][x] = 0;
    }
    // Лишний фрагмент ставим на пустое место, лучше с зазором от фигуры, чтобы он
    // не сливался с ней, как грязь; у плотных эталонов зазора может не найтись,
    // но без зазора место есть всегда: хотя бы только что стертый блок
    const fits = (margin) => (x, y) =>
      x <= SIZE - size && y <= SIZE - size && areaIsEmpty(r, x, y, size, margin);
    const spot = randomCell(fits(1)) || randomCell(fits(0));
    for (let y = spot.y; y < spot.y + size; y++) {
      for (let x = spot.x; x < spot.x + size; x++) {
        if (Math.random() < 0.85) r[y][x] = 1;
      }
    }
    return r;
  }

  // Мутация эталона: вырезанный и лишний фрагменты, зеркало или «гибрид»
  function mutate(g) {
    const kinds = ["hybrid", "graft", "graft"];
    // Зеркало годится в подделку, только если заметно отличается от оригинала:
    // у симметричных эталонов (лапа, подкова, ботинок) оно почти неотличимо
    if (distance(mirror(g), g) >= MUTANT_MIN) kinds.push("mirror");
    const kind = kinds[random(kinds.length)];
    if (kind === "mirror") return mirror(g);
    if (kind === "graft") return cutAndGraft(g);
    // «Гибрид»: нижняя половина взята от другого эталона
    const r = clone(g);
    const other = otherEtalon(g);
    for (let y = SIZE / 2; y < SIZE; y++) r[y] = other[y].slice();
    return r;
  }

  // Создает верный вариант: эталон, повернутый, сдвинутый и замусоренный
  function makeMatch(etalon, noise, rivals = []) {
    const limit = separation(noise);
    let candidate;
    for (let attempt = 0; attempt < 40; attempt++) {
      candidate = addNoise(randomShift(rotateTimes(etalon, random(4))), noise);
      // Верный след не должен оказаться похожим на чужой эталон
      if (rivals.every((rival) => distance(candidate, rival) >= limit)) return candidate;
    }
    return candidate;
  }

  // Ложный вариант с проверкой на однозначность: его расстояние до каждого
  // защищаемого эталона должно быть не меньше 2*шум + 4
  function makeDecoy(etalon, noise, protectedList = [etalon]) {
    const limit = separation(noise);
    for (let attempt = 0; attempt < 80; attempt++) {
      const roll = Math.random();
      let base;
      if (roll < 0.45) {
        base = mutate(etalon);
        // Мутант должен отличаться от эталона по форме еще до замусоривания
        if (distance(base, etalon) < MUTANT_MIN) continue;
      } else if (roll < 0.8) {
        base = otherEtalon(etalon);
      } else {
        base = randomBlob();
      }
      if (count(base) < 12) continue;
      const candidate = addNoise(randomShift(rotateTimes(base, random(4))), noise);
      if (protectedList.every((p) => distance(candidate, p) >= limit)) return candidate;
    }
    // Запасной вариант: случайный отпечаток почти всегда далек от эталонов
    return randomBlob();
  }

  // Выбор набора эталонов, попарно хорошо различимых
  function pickDistinct(n, noise) {
    const limit = separation(noise);
    for (let attempt = 0; attempt < 100; attempt++) {
      const pool = ETALONS.slice().sort(() => Math.random() - 0.5);
      const set = [];
      for (const e of pool) {
        if (set.every((s) => distance(e.grid, s.grid) >= limit)) set.push(e);
        if (set.length === n) return set;
      }
    }
    return ETALONS.slice(0, n);
  }

  function svgRoot(className) {
    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("viewBox", `0 0 ${SIZE} ${SIZE}`);
    svg.setAttribute("class", className);
    svg.setAttribute("aria-hidden", "true");
    return svg;
  }

  // Один path на все отмеченные клетки — дешевле, чем сотня rect
  function cellsPath(test, className) {
    let d = "";
    for (let y = 0; y < SIZE; y++) {
      for (let x = 0; x < SIZE; x++) {
        if (test(x, y)) d += `M${x} ${y}h1v1h-1z`;
      }
    }
    const path = document.createElementNS(SVG_NS, "path");
    path.setAttribute("d", d);
    path.setAttribute("class", className);
    return path;
  }

  // Отрисовка следа в SVG; animated — пиксели проявляются по одному,
  // step — шаг между пикселями (мс, по умолчанию 28), delay — общая задержка начала (мс)
  function render(g, { animated = false, step = 28, delay = 0 } = {}) {
    const svg = svgRoot("print");

    const bg = document.createElementNS(SVG_NS, "rect");
    bg.setAttribute("width", SIZE);
    bg.setAttribute("height", SIZE);
    bg.setAttribute("class", "print__paper");
    svg.append(bg);

    if (animated) {
      if (step !== 28) svg.style.setProperty("--step", `${step}ms`);
      if (delay) svg.style.setProperty("--base", `${delay}ms`);
      let i = 0;
      for (let y = 0; y < SIZE; y++) {
        for (let x = 0; x < SIZE; x++) {
          if (!g[y][x]) continue;
          const cell = document.createElementNS(SVG_NS, "rect");
          cell.setAttribute("x", x);
          cell.setAttribute("y", y);
          cell.setAttribute("width", 1);
          cell.setAttribute("height", 1);
          cell.setAttribute("class", "print__cell print__cell--animated");
          cell.style.setProperty("--i", i++);
          svg.append(cell);
        }
      }
      return svg;
    }

    svg.append(cellsPath((x, y) => g[y][x], "print__cell"));
    return svg;
  }

  // Маска-помеха: хаотичные клетки и штрихи поверх следа
  function renderMask(density) {
    const svg = svgRoot("print-mask");
    svg.append(cellsPath(() => Math.random() < density, "print-mask__cells"));

    for (let i = 0; i < 4; i++) {
      const line = document.createElementNS(SVG_NS, "line");
      line.setAttribute("x1", random(SIZE));
      line.setAttribute("y1", 0);
      line.setAttribute("x2", random(SIZE));
      line.setAttribute("y2", SIZE);
      line.setAttribute("class", "print-mask__line");
      svg.append(line);
    }
    return svg;
  }

  return {
    ETALONS,
    random,
    makeMatch,
    makeDecoy,
    pickDistinct,
    render,
    renderMask,
  };
})();
