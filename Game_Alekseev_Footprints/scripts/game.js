const player = GameStore.getPlayer();
if (!player) window.location.replace("../index.html");

// Параметры уровней: от уровня к уровню растут шум, число улик, множитель очков и скорость
const LEVELS = [
  {
    title: "Опознание",
    rounds: 4,
    cards: 6, // число карточек-улик на столе
    noise: 3, // количество перекрашенных клеток у верного следа
    time: 90,
    maxErrors: 5,
    mult: 1, // множитель победных очков и штрафа
    rules: [
      "Слева лежит образец из картотеки, справа разложены улики.",
      "Задание меняется от раунда к раунду: нужно найти либо следы образца, либо подделки.",
      "Настоящие следы бывают повернуты на 90° или 180°, сдвинуты и испачканы, а зеркальная копия считается подделкой.",
      "Чтобы отметить улику, щелкните по ней дважды.",
    ],
  },
  {
    title: "Маска",
    rounds: 4,
    cards: 8,
    noise: 4,
    time: 120,
    maxErrors: 5,
    mult: 2,
    maskDensity: 0.25, // вероятность закрашивания одной клетки
    drift: 7, // период дрейфа карточек в первом раунде
    rules: [
      "Улики закрыты маской-помехой и медленно дрейфуют по столу, причем с каждым раундом быстрее.",
      "Наведите курсор на улику, и лупа снимет маску в этом месте.",
      "Перетащите в лоток все следы образца. Если в лоток попадет чужой след, вы получите штраф.",
    ],
  },
  {
    title: "Сортировка",
    rounds: 3,
    prints: 6, // всего падающих следов
    decoys: 2, // число подделок из prints
    noise: 4,
    time: 170,
    maxErrors: 5,
    mult: 3,
    fallTime: 9, // время падения первого следа
    rules: [
      "Сверху стоят три эталона и ящик для брака, а новые следы падают в картотеку по одному.",
      "Клавиши ← и → сдвигают след между колонками, клавиши 1–4 перебрасывают его сразу, а щелчок по колонке делает то же мышью.",
      "Клавиша ↓ ускоряет падение, пробел сбрасывает след мгновенно.",
      "Следы, не похожие ни на один эталон, отправляйте в брак. Скорость растет с каждым следом.",
    ],
  },
];

const POINTS = 10;
const PENALTY = 5;

const elements = {
  playerName: document.querySelector(".header__player-name"),
  levelNum: document.querySelector(".hud__level-num"),
  levelTitle: document.querySelector(".hud__level-title"),
  steps: document.querySelector(".hud__steps"),
  round: document.querySelector(".hud__round"),
  score: document.querySelector(".hud__score"),
  errors: document.querySelector(".hud__errors"),
  time: document.querySelector(".hud__time"),
  timer: document.querySelector(".hud__timer"),
  timerFill: document.querySelector(".hud__timer-fill"),
  skip: document.querySelector(".hud__skip"),
  quit: document.querySelector(".hud__quit"),
  task: document.querySelector(".task"),
  stage: document.querySelector(".stage"),
  modal: document.querySelector(".modal"),
  modalLabel: document.querySelector(".modal__label"),
  modalTitle: document.querySelector(".modal__title"),
  modalContent: document.querySelector(".modal__content"),
  modalActions: document.querySelector(".modal__actions"),
};

const state = {
  levelIndex: 0,
  round: 0, // номер раунда в текущем уровне (считая с 0)
  outcomes: [], // итог каждого уровня: "done" — пройден, "skipped" — пропущен

  score: 0, // счет за всю партию
  correct: 0, // число верных ответов за всю игру
  wrong: 0, // число ошибок за всю игру

  errors: 0, // ошибки текущего уровня, влияет на то, будет ли уровень провален

  timeLeft: 0, // оставшееся время уровня в секундах
  lastTick: performance.now(),
  startedAt: Date.now(),

  active: false, // идет ли раунд: принимается ввод игрока и идет время
  pending: null, // отложенный переход между раундами
  snapshot: null, // состояние на начало уровня для повтора
};

let controller = null;

function randInt(min, max) {
  return min + Prints.random(max - min + 1);
}

function pick(list) {
  return list[Prints.random(list.length)];
}

function shuffle(list) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Prints.random(i + 1);
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function level() {
  return LEVELS[state.levelIndex];
}

function renderSteps() {
  elements.steps.replaceChildren(
    ...LEVELS.map((cfg, i) => {
      const item = el("li", "hud__step", ["I", "II", "III"][i]);
      item.title = cfg.title;
      if (state.outcomes[i] === "done") item.classList.add("hud__step--done");
      if (state.outcomes[i] === "skipped") {
        item.classList.add("hud__step--skipped");
        item.title += " (пропущен)";
      }
      if (i === state.levelIndex) item.classList.add("hud__step--current");
      return item;
    }),
  );
}

// Перерисовывает панель состояния игры
function updateHud() {
  const cfg = level();
  elements.levelNum.textContent = state.levelIndex + 1;
  elements.levelTitle.textContent = cfg.title;
  elements.round.textContent = `${Math.min(state.round + 1, cfg.rounds)}/${cfg.rounds}`;
  elements.score.textContent = state.score;
  elements.errors.textContent = `${state.errors}/${cfg.maxErrors}`;
  elements.time.textContent = Math.ceil(state.timeLeft);
  const share = state.timeLeft / cfg.time;
  elements.timerFill.style.transform = `scaleX(${share})`;
  elements.timer.classList.toggle("hud__timer--low", share < 0.2);
  elements.quit.disabled = !state.active;
  elements.skip.disabled = !state.active;
}

function isLastLevel() {
  return state.levelIndex === LEVELS.length - 1;
}

function levelsPassed() {
  return state.outcomes.filter((outcome) => outcome === "done").length;
}

function setTask(text) {
  elements.task.textContent = text;
  elements.task.classList.remove("task--fresh");
  // Перезапуск анимации появления текста задания
  void elements.task.offsetWidth;
  elements.task.classList.add("task--fresh");
}

// Всплывающая надпись «+10» или «−5» над элементом
function popScore(target, delta) {
  const rect = target.getBoundingClientRect();
  const pop = el(
    "span",
    `score-pop ${delta > 0 ? "score-pop--plus" : "score-pop--minus"}`,
    delta > 0 ? `+${delta}` : `−${-delta}`,
  );
  pop.style.left = `${rect.left + rect.width / 2}px`;
  pop.style.top = `${rect.top + rect.height / 3}px`;
  document.body.append(pop);
  pop.addEventListener("animationend", () => pop.remove());
}

function stamp(target, kind, text) {
  const mark = el("span", `stamp stamp--${kind}`, text);
  mark.style.setProperty("--stamp-angle", `${randInt(-18, 8)}deg`);
  target.append(mark);
}

function award(target) {
  const delta = POINTS * level().mult;
  state.score += delta;
  state.correct++;
  popScore(target, delta);
  updateHud();
}

// Возвращает true, если ошибка оказалась последней допустимой и уровень провален
function penalize(target) {
  const delta = PENALTY * level().mult;
  state.score -= delta;
  state.wrong++;
  state.errors++;
  popScore(target, -delta);
  updateHud();
  if (state.errors >= level().maxErrors) {
    failLevel("Допущено слишком много ошибок: экспертиза признана недостоверной.");
    return true;
  }
  return false;
}

// Кнопки открытого окна и выбранная из них; первая кнопка всегда безопасная
let modalButtons = [];
let modalChoice = null;

function showModal({ label, title, paragraphs, list = [], actions }) {
  elements.modalLabel.textContent = label;
  elements.modalTitle.textContent = title;
  const content = paragraphs.map((p) => el("p", "modal__text", p));
  if (list.length) {
    const ul = el("ul", "modal__list");
    ul.append(...list.map((item) => el("li", "", item)));
    content.push(ul);
  }
  elements.modalContent.replaceChildren(...content);
  modalButtons = actions;
  modalChoice = null;
  elements.modalActions.replaceChildren(
    ...actions.map((action) => {
      const button = el("button", `button ${action.kind || ""}`, action.text);
      button.type = "button";
      button.addEventListener("click", () => {
        modalChoice = action;
        elements.modal.close();
      });
      return button;
    }),
  );
  elements.modal.showModal();
  elements.modalActions.querySelector("button").focus();
}

// Окно закрывается кнопкой или клавишей Escape; Escape равносилен первой (безопасной) кнопке
elements.modal.addEventListener("close", () => {
  const action = modalChoice || modalButtons[0];
  modalChoice = null;
  action.onClick();
});

// Образец из картотеки
function renderReference(etalon) {
  const box = el("aside", "reference");
  box.append(el("span", "reference__tag", "Образец"));
  const frame = el("div", "reference__frame");
  frame.append(Prints.render(etalon.grid, { animated: true }));
  box.append(frame, el("p", "reference__name", etalon.name));
  return box;
}

// Карточка-улика
function renderEvidence(grid, index, extraClass = "") {
  const card = el("div", `evidence ${extraClass}`.trim());
  card.style.setProperty("--tilt", `${randInt(-4, 4)}deg`);
  card.style.setProperty("--delay", `${index * 70}ms`);
  const frame = el("div", "evidence__frame");
  frame.append(Prints.render(grid));
  card.append(frame, el("span", "evidence__number", `№ ${index + 1}`));
  return card;
}

// Таймер

setInterval(() => {
  const now = performance.now();
  const dt = (now - state.lastTick) / 1000;
  state.lastTick = now;
  if (!state.active) return;
  state.timeLeft = Math.max(0, state.timeLeft - dt);
  updateHud();
  if (state.timeLeft === 0) failLevel("Время вышло: следы затоптаны, дело ушло в архив.");
}, 100);

function startLevel(index) {
  state.levelIndex = index;
  const cfg = level();
  state.round = 0;
  state.errors = 0;
  state.timeLeft = cfg.time;
  state.snapshot = { score: state.score, correct: state.correct, wrong: state.wrong };
  controller = CONTROLLERS[index];
  elements.stage.replaceChildren();
  elements.task.textContent = "";
  renderSteps();
  updateHud();

  showModal({
    label: `Уровень ${index + 1} из 3`,
    title: cfg.title,
    paragraphs: [
      `Раундов: ${cfg.rounds}. Время: ${cfg.time} с. Допустимых ошибок: ${cfg.maxErrors - 1}.`,
      `Верный ответ приносит ${POINTS * cfg.mult} очк., ошибка отнимает ${PENALTY * cfg.mult}.`,
    ],
    list: cfg.rules,
    actions: [
      {
        text: "Приступить",
        onClick: () => {
          controller.setup();
          beginRound();
        },
      },
    ],
  });
}

function beginRound() {
  controller.round();
  state.active = true;
  updateHud();
}

function roundComplete() {
  state.active = false;
  elements.stage.classList.add("stage--solved");
  updateHud();
  state.pending = setTimeout(() => {
    state.pending = null;
    elements.stage.classList.remove("stage--solved");
    state.round++;
    if (state.round < level().rounds) beginRound();
    else completeLevel();
  }, 1100);
}

function endLevel() {
  state.active = false;
  clearTimeout(state.pending);
  state.pending = null;
  controller.teardown();
  updateHud();
}

function completeLevel() {
  endLevel();
  const cfg = level();
  const seconds = Math.ceil(state.timeLeft);
  const bonus = seconds * cfg.mult;
  state.score += bonus;
  state.outcomes[state.levelIndex] = "done";
  renderSteps();
  updateHud();

  const isLast = isLastLevel();
  showModal({
    label: `Уровень ${state.levelIndex + 1} пройден`,
    title: isLast ? "Дело раскрыто" : "Экспертиза принята",
    paragraphs: [
      `Бонус за оставшееся время: +${bonus} очк. (${seconds} с × ${cfg.mult}).`,
      `Ошибок на уровне: ${state.errors}. Всего очков: ${state.score}.`,
    ],
    actions: isLast
      ? [{ text: "К итогам", onClick: () => finishGame("victory") }]
      : [
          { text: "Следующий уровень", onClick: () => startLevel(state.levelIndex + 1) },
          { text: "Закончить игру", kind: "button--ghost", onClick: () => finishGame("quit") },
        ],
  });
}

function failLevel(reason, status = "fail") {
  endLevel();
  showModal({
    label: `Уровень ${state.levelIndex + 1} не пройден`,
    title: "Провал экспертизы",
    paragraphs: [
      reason,
      "Переход на следующий уровень возможен только после успешного прохождения этого.",
    ],
    actions: [
      {
        text: "Повторить уровень",
        onClick: () => {
          Object.assign(state, state.snapshot);
          startLevel(state.levelIndex);
        },
      },
      {
        text: "Завершить игру",
        kind: "button--ghost",
        onClick: () => {
          // Непройденный уровень не засчитывается: очки и ошибки за него сгорают
          Object.assign(state, state.snapshot);
          finishGame(status);
        },
      },
    ],
  });
}

// Досрочное завершение уровня с подтверждением; пока раунд не идет, кнопка заблокирована
elements.quit.addEventListener("click", () => {
  state.active = false;
  updateHud();
  showModal({
    label: "Подтверждение",
    title: "Завершить уровень?",
    paragraphs: ["Уровень не будет засчитан, а очки за него сгорят."],
    actions: [
      {
        text: "Вернуться к делу",
        onClick: () => {
          state.active = true;
          updateHud();
        },
      },
      {
        text: "Завершить уровень",
        kind: "button--danger",
        onClick: () => failLevel("Уровень завершен досрочно по решению следователя.", "quit"),
      },
    ],
  });
});

// Пропуск уровня с подтверждением: очки уровня сохраняются, но уровень не засчитывается
elements.skip.addEventListener("click", () => {
  const isLast = isLastLevel();
  state.active = false;
  updateHud();
  showModal({
    label: "Служебная записка",
    title: "Пропустить уровень?",
    paragraphs: [
      isLast
        ? "Дело будет передано в архив без заключения эксперта. Это последний уровень, поэтому расследование завершится и откроется страница итогов."
        : "Дело будет передано в архив без заключения эксперта, а расследование продолжится со следующего уровня.",
      `Набранные на этом уровне очки (${state.score - state.snapshot.score}) сохранятся, но бонус за оставшееся время не начислится, и уровень не засчитается как пройденный.`,
    ],
    actions: [
      {
        text: "Вернуться к делу",
        onClick: () => {
          state.active = true;
          updateHud();
        },
      },
      {
        text: isLast ? "К итогам" : "К следующему уровню",
        kind: "button--ghost",
        onClick: skipLevel,
      },
    ],
  });
});

function skipLevel() {
  endLevel();
  state.outcomes[state.levelIndex] = "skipped";
  // После последнего уровня продолжать некуда: партия считается прерванной, но очки сохраняются
  if (isLastLevel()) finishGame("quit");
  else startLevel(state.levelIndex + 1);
}

function finishGame(status) {
  GameStore.saveResult({
    name: player,
    score: state.score,
    levelsPassed: levelsPassed(),
    correct: state.correct,
    wrong: state.wrong,
    status,
    duration: Math.round((Date.now() - state.startedAt) / 1000),
    date: new Date().toISOString(),
  });
  window.location.href = "rating.html";
}

// Уровень 1: опознание двойным кликом

const identifyLevel = {
  setup() {
    elements.stage.className = "stage stage--identify";
  },

  round() {
    const cfg = level();
    const etalon = pick(Prints.ETALONS);
    this.mode = Math.random() < 0.5 ? "match" : "fake";
    this.targets = randInt(2, 3);
    this.found = 0;
    const matches = this.mode === "match" ? this.targets : cfg.cards - this.targets;

    const items = [];
    for (let i = 0; i < cfg.cards; i++) {
      const isMatch = i < matches;
      const grid = isMatch
        ? Prints.makeMatch(etalon.grid, cfg.noise)
        : Prints.makeDecoy(etalon.grid, cfg.noise);
      items.push({ grid, isTarget: isMatch === (this.mode === "match") });
    }
    shuffle(items);

    setTask(
      this.mode === "match"
        ? `Найдите все следы образца «${etalon.name}». Их ${this.targets}, отмечайте двойным кликом.`
        : `Среди улик ${this.targets} подделки. Найдите их двойным кликом.`,
    );

    const board = el("div", "board");
    items.forEach((item, i) => {
      const card = renderEvidence(item.grid, i);
      card.addEventListener("dblclick", () => this.check(card, item.isTarget));
      board.append(card);
    });
    elements.stage.replaceChildren(renderReference(etalon), board);
  },

  check(card, isTarget) {
    if (!state.active || card.dataset.checked) return;
    card.dataset.checked = "true";
    if (isTarget) {
      card.classList.add("evidence--right");
      stamp(card, "ok", this.mode === "match" ? "Совпадение" : "Подделка");
      award(card);
      this.found++;
      if (this.found === this.targets) roundComplete();
    } else {
      card.classList.add("evidence--wrong");
      stamp(card, "fail", "Ошибка");
      penalize(card);
    }
  },

  teardown() {},
};

// Уровень 2: маска, лупа и перетаскивание

const maskLevel = {
  setup() {
    elements.stage.className = "stage stage--mask";
  },

  round() {
    const cfg = level();
    const etalon = pick(Prints.ETALONS);
    this.targets = randInt(2, 3);
    this.found = 0;

    const items = [];
    for (let i = 0; i < cfg.cards; i++) {
      const isMatch = i < this.targets;
      const grid = isMatch
        ? Prints.makeMatch(etalon.grid, cfg.noise)
        : Prints.makeDecoy(etalon.grid, cfg.noise);
      items.push({ grid, isMatch });
    }
    shuffle(items);

    setTask(
      `Перетащите в лоток все следы образца «${etalon.name}» (${this.targets} шт.). Наведите курсор, чтобы снять маску.`,
    );

    const side = el("div", "stage__side");
    this.tray = el("div", "tray");
    this.trayCount = el("span", "tray__count", `0/${this.targets}`);
    const trayHead = el("p", "tray__title", "Лоток совпадений ");
    trayHead.append(this.trayCount);
    this.trayItems = el("div", "tray__items");
    this.tray.append(trayHead, this.trayItems);
    side.append(renderReference(etalon), this.tray);

    const field = el("div", "field");
    elements.stage.replaceChildren(side, field);

    // Случайная раскладка: улики занимают перемешанные ячейки сетки 4 × 2 со смещением
    const slots = shuffle([...Array(cfg.cards).keys()]);
    const driftTime = Math.max(2.5, cfg.drift - state.round * 1.4);
    items.forEach((item, i) => {
      const card = renderEvidence(item.grid, i, "evidence--masked");
      const frame = card.querySelector(".evidence__frame");
      frame.append(Prints.renderMask(cfg.maskDensity));

      const col = slots[i] % 4;
      const row = Math.floor(slots[i] / 4);
      card.style.left = `calc(${(col + 0.5) * 25}% - var(--card-size) / 2 + ${randInt(-18, 18)}px)`;
      card.style.top = `calc(${(row + 0.5) * 50}% - var(--card-size) / 2 + ${randInt(-24, 24)}px)`;
      card.style.setProperty("--drift-x", `${randInt(-22, 22)}px`);
      card.style.setProperty("--drift-y", `${randInt(-18, 18)}px`);
      card.style.setProperty(
        "--drift-time",
        `${(driftTime * (0.8 + Math.random() * 0.4)).toFixed(2)}s`,
      );
      card.style.setProperty("--drift-delay", `${(-Math.random() * driftTime).toFixed(2)}s`);

      this.bindCard(card, item);
      field.append(card);
    });
  },

  // Лупа и перетаскивание через Pointer Events
  bindCard(card, item) {
    const frame = card.querySelector(".evidence__frame");
    let drag = null;

    const moveLens = (event) => {
      const rect = frame.getBoundingClientRect();
      const x = ((event.clientX - rect.left) / rect.width) * 100;
      const y = ((event.clientY - rect.top) / rect.height) * 100;
      card.style.setProperty("--lx", `${x}%`);
      card.style.setProperty("--ly", `${y}%`);
    };

    card.addEventListener("pointerenter", moveLens);

    card.addEventListener("pointerdown", (event) => {
      if (!state.active || card.dataset.checked) return;
      event.preventDefault();
      card.setPointerCapture(event.pointerId);
      const rect = card.getBoundingClientRect();
      drag = {
        dx: event.clientX - rect.left,
        dy: event.clientY - rect.top,
        left: card.style.left,
        top: card.style.top,
      };
      card.classList.add("evidence--dragging");
      card.style.left = `${rect.left}px`;
      card.style.top = `${rect.top}px`;
    });

    card.addEventListener("pointermove", (event) => {
      moveLens(event);
      if (!drag) return;
      card.style.left = `${event.clientX - drag.dx}px`;
      card.style.top = `${event.clientY - drag.dy}px`;
      this.tray.classList.toggle("tray--hover", this.isOverTray(event));
    });

    const release = (event, cancelled) => {
      if (!drag) return;
      const home = drag;
      drag = null;
      card.classList.remove("evidence--dragging");
      this.tray.classList.remove("tray--hover");
      card.style.left = home.left;
      card.style.top = home.top;
      if (cancelled || !state.active || !this.isOverTray(event)) return;
      this.drop(card, item);
    };

    card.addEventListener("pointerup", (event) => release(event, false));
    card.addEventListener("pointercancel", (event) => release(event, true));
  },

  isOverTray(event) {
    const rect = this.tray.getBoundingClientRect();
    return (
      event.clientX >= rect.left &&
      event.clientX <= rect.right &&
      event.clientY >= rect.top &&
      event.clientY <= rect.bottom
    );
  },

  drop(card, item) {
    card.dataset.checked = "true";
    if (item.isMatch) {
      card.classList.add("evidence--filed");
      card.style.left = "";
      card.style.top = "";
      this.trayItems.append(card);
      stamp(card, "ok", "Есть");
      award(card);
      this.found++;
      this.trayCount.textContent = `${this.found}/${this.targets}`;
      if (this.found === this.targets) roundComplete();
    } else {
      card.classList.add("evidence--wrong");
      stamp(card, "fail", "Чужой");
      this.tray.classList.add("tray--reject");
      setTimeout(() => this.tray.classList.remove("tray--reject"), 400);
      penalize(card);
    }
  },

  teardown() {},
};

// Уровень 3: падающие следы и клавиатура

const sortLevel = {
  setup() {
    elements.stage.className = "stage stage--sort";
    this.onKeyDown = (event) => this.keyDown(event);
    this.onKeyUp = (event) => {
      if (event.key === "ArrowDown") this.fast = false;
    };
    document.addEventListener("keydown", this.onKeyDown);
    document.addEventListener("keyup", this.onKeyUp);
  },

  round() {
    const cfg = level();
    const set = Prints.pickDistinct(3, cfg.noise);
    const grids = set.map((e) => e.grid);

    // Очередь: совпадения с каждым из эталонов и несколько подделок
    const queue = [];
    for (let i = 0; i < cfg.prints - cfg.decoys; i++) {
      const target = i < 3 ? i : Prints.random(3);
      const rivals = grids.filter((_, k) => k !== target);
      queue.push({ grid: Prints.makeMatch(grids[target], cfg.noise, rivals), target });
    }
    for (let i = 0; i < cfg.decoys; i++) {
      queue.push({ grid: Prints.makeDecoy(pick(grids), cfg.noise, grids), target: 3 });
    }
    this.queue = shuffle(queue);
    this.index = 0;

    setTask(
      `Раунд ${state.round + 1}: разложите ${cfg.prints} следов по эталонам. Подделки отправляйте в брак.`,
    );

    const sorter = el("div", "sorter");
    const heads = el("div", "sorter__heads");
    set.forEach((etalon, i) => {
      const head = el("div", "sorter__head");
      head.append(el("kbd", "sorter__key", String(i + 1)));
      const frame = el("div", "sorter__etalon");
      frame.append(Prints.render(etalon.grid, { animated: true }));
      head.append(frame, el("span", "sorter__name", etalon.name));
      heads.append(head);
    });
    const reject = el("div", "sorter__head sorter__head--reject");
    reject.append(el("kbd", "sorter__key", "4"), el("span", "sorter__reject", "Брак"));
    heads.append(reject);

    this.lanesBox = el("div", "sorter__lanes");
    this.lanes = [0, 1, 2, 3].map((i) => {
      const lane = el("div", `sorter__lane${i === 3 ? " sorter__lane--reject" : ""}`);
      lane.append(el("div", "sorter__pile"));
      lane.addEventListener("click", () => this.moveTo(i));
      this.lanesBox.append(lane);
      return lane;
    });

    sorter.append(heads, this.lanesBox);
    elements.stage.replaceChildren(sorter);
    this.spawnTimer = setTimeout(() => this.spawn(), 500);
  },

  spawn() {
    const cfg = level();
    const item = this.queue[this.index];
    // Ускорение: каждый следующий след и каждый раунд падают быстрее
    const fallTime = Math.max(3, cfg.fallTime - state.round * 1.5 - this.index * 0.25);
    this.col = Prints.random(4);
    this.y = 0;
    this.fast = false;
    this.falling = el("div", "falling");
    this.falling.append(Prints.render(item.grid));
    this.lanesBox.append(this.falling);
    this.maxY = this.lanesBox.clientHeight - this.falling.offsetHeight - 10;
    this.speed = this.maxY / fallTime;
    this.place();
    this.last = performance.now();
    this.frame = requestAnimationFrame((now) => this.tick(now));
  },

  tick(now) {
    const dt = (now - this.last) / 1000;
    this.last = now;
    if (state.active) {
      this.y += this.speed * dt * (this.fast ? 5 : 1);
      if (this.y >= this.maxY) {
        this.land();
        return;
      }
      this.falling.style.top = `${this.y}px`;
    }
    this.frame = requestAnimationFrame((t) => this.tick(t));
  },

  place() {
    this.falling.style.setProperty("--col", this.col);
    this.lanes.forEach((lane, i) => {
      lane.classList.toggle("sorter__lane--current", i === this.col);
    });
  },

  moveTo(col) {
    if (!this.falling || !state.active) return;
    this.col = Math.max(0, Math.min(3, col));
    this.place();
  },

  keyDown(event) {
    if (!this.falling || !state.active) return;
    const digit = Number(event.key);
    if (event.key === "ArrowLeft") this.moveTo(this.col - 1);
    else if (event.key === "ArrowRight") this.moveTo(this.col + 1);
    else if (event.key === "ArrowDown") this.fast = true;
    else if (event.key === " ") this.y = this.maxY;
    else if (digit >= 1 && digit <= 4) this.moveTo(digit - 1);
    else if (event.key === "0") this.moveTo(3);
    else return;
    event.preventDefault();
  },

  land() {
    const item = this.queue[this.index];
    const lane = this.lanes[this.col];
    const ok = this.col === item.target;
    this.falling.remove();
    this.falling = null;
    for (const l of this.lanes) l.classList.remove("sorter__lane--current");

    const thumb = el("div", `sorter__thumb sorter__thumb--${ok ? "ok" : "fail"}`);
    thumb.append(Prints.render(item.grid));
    lane.querySelector(".sorter__pile").prepend(thumb);

    if (ok) {
      award(lane);
    } else {
      // Подсвечиваем колонку, куда след нужно было отправить
      const right = this.lanes[item.target];
      right.classList.add("sorter__lane--hint");
      setTimeout(() => right.classList.remove("sorter__lane--hint"), 700);
      if (penalize(lane)) return;
    }

    this.index++;
    if (this.index < this.queue.length) {
      this.spawnTimer = setTimeout(() => this.spawn(), 350);
    } else {
      roundComplete();
    }
  },

  teardown() {
    cancelAnimationFrame(this.frame);
    clearTimeout(this.spawnTimer);
    this.falling = null;
    document.removeEventListener("keydown", this.onKeyDown);
    document.removeEventListener("keyup", this.onKeyUp);
  },
};

const CONTROLLERS = [identifyLevel, maskLevel, sortLevel];

// Запуск

if (player) {
  elements.playerName.textContent = player;
  startLevel(0);
}
