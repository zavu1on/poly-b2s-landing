const player = GameStore.getPlayer();
const last = GameStore.getLast();

const STATUS = {
  victory: { title: "Дело раскрыто", stamp: "Раскрыто", kind: "ok" },
  fail: { title: "Экспертиза провалена", stamp: "Провал", kind: "fail" },
  quit: { title: "Расследование прервано", stamp: "Прервано", kind: "fail" },
};

function el(tag, className, text) {
  const node = document.createElement(tag);
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function formatDuration(seconds) {
  const m = Math.floor(seconds / 60);
  const s = String(seconds % 60).padStart(2, "0");
  return `${m}:${s}`;
}

function formatDate(iso) {
  return new Date(iso).toLocaleString("ru-RU", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

// Счетчик очков «докручивается» от нуля до итогового значения
// Ширина под итоговое число резервируется заранее, чтобы штамп и кнопки не сдвигались во время счета
function countUp(node, target) {
  node.style.minWidth = `${String(target).length}ch`;
  const start = performance.now();
  const duration = 1200;
  const step = (now) => {
    const t = Math.min(1, (now - start) / duration);
    node.textContent = Math.round(target * (1 - (1 - t) ** 3));
    if (t < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

function renderVerdict() {
  const title = document.querySelector(".verdict__title");
  const who = document.querySelector(".verdict__player");
  const facts = document.querySelector(".verdict__facts");

  if (!player) {
    title.textContent = "Следователь не назначен";
    who.textContent = "Представьтесь на заставке, чтобы открыть дело.";
    document.querySelector(".verdict__score").hidden = true;
    return;
  }

  who.textContent = `Следователь: ${player}`;

  if (!last || last.name !== player) {
    title.textContent = "Дел пока нет";
    document.querySelector(".verdict__score").hidden = true;
    return;
  }

  const status = STATUS[last.status] || STATUS.fail;
  title.textContent = status.title;
  countUp(document.querySelector(".verdict__score-value"), last.score);

  const mark = el("span", `stamp stamp--${status.kind} verdict__stamp`, status.stamp);
  document.querySelector(".verdict__score").append(mark);

  const answers = last.correct + last.wrong;
  const accuracy = answers ? Math.round((last.correct / answers) * 100) : 0;
  const rows = [
    ["Пройдено уровней", `${last.levelsPassed} из 3`],
    ["Верных ответов", last.correct],
    ["Ошибок", last.wrong],
    ["Точность", `${accuracy}%`],
    ["Время расследования", formatDuration(last.duration)],
    ["Дата", formatDate(last.date)],
  ];
  facts.replaceChildren(
    ...rows.map(([term, value]) => {
      const row = el("div", "verdict__fact");
      row.append(el("dt", "verdict__term", term), el("dd", "verdict__value", value));
      return row;
    }),
  );
}

function renderHistory() {
  const list = document.querySelector(".history__list");
  const games = GameStore.getHistory(player).slice(0, 5);
  if (!games.length) {
    document.querySelector(".history").hidden = true;
    return;
  }
  list.replaceChildren(
    ...games.map((g) => {
      const item = el("li", "history__item");
      item.append(
        el("span", "history__date", formatDate(g.date)),
        el("span", "history__levels", `ур. ${g.levelsPassed}/3`),
        el("span", "history__score", `${g.score} очк.`),
      );
      return item;
    }),
  );
}

function renderRating() {
  const rating = GameStore.getRating().slice(0, 10);
  const body = document.querySelector(".rating__body");
  if (!rating.length) {
    document.querySelector(".rating__table").hidden = true;
    document.querySelector(".rating__empty").hidden = false;
    return;
  }
  body.replaceChildren(
    ...rating.map((r, i) => {
      const row = el("tr", "rating__row");
      if (r.name === player) row.classList.add("rating__row--me");
      row.style.setProperty("--i", i);
      row.append(
        el("td", "rating__cell rating__cell--place", i + 1),
        el("td", "rating__cell rating__cell--name", r.name),
        el("td", "rating__cell rating__cell--num", `${r.levelsPassed}/3`),
        el("td", "rating__cell rating__cell--num rating__cell--score", r.score),
      );
      return row;
    }),
  );
}

renderVerdict();
renderHistory();
renderRating();
