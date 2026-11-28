function randomColor() {
  return `hsl(${Math.floor(Math.random() * 360)}, 65%, 68%)`;
}

const form = document.querySelector(".words__controls");
const input = document.querySelector(".words__input");
const source = document.querySelector(".words__source");
const field = document.querySelector(".words__field");
const output = document.querySelector(".words__output");

const baseColor = randomColor();

let items = {};
let dragKey = null;
let dragOffset = { x: 0, y: 0 };
let topZ = 1;

const alphabet = "абвгдеёжзийклмнопрстуфхцчшщъыьэюяabcdefghijklmnopqrstuvwxyz";

function letterIndex(char) {
  return alphabet.indexOf(char.toLowerCase());
}

function compareWords(a, b) {
  const length = Math.min(a.length, b.length);

  for (let i = 0; i < length; i++) {
    const diff = letterIndex(a[i]) - letterIndex(b[i]);
    if (diff < 0) return -1;
    if (diff > 0) return 1;
  }

  return a.length - b.length;
}

function parse(text) {
  const words = text
    .split("-")
    .map((w) => w.trim())
    .filter(Boolean);

  const isNumber = (w) => Number.isInteger(Number(w));
  const isUpper = (w) => w[0] !== w[0].toLowerCase();

  const lower = words.filter((w) => !isNumber(w) && !isUpper(w)).sort(compareWords);
  const upper = words.filter((w) => !isNumber(w) && isUpper(w)).sort(compareWords);
  const numbers = words.filter(isNumber).sort((a, b) => Number(a) - Number(b));

  const result = {};

  const add = (prefix, list) => {
    list.forEach((word, i) => {
      result[`${prefix}${i + 1}`] = {
        word,
        location: "source",
        fieldColor: null,
        returned: false,
        x: 0,
        y: 0,
      };
    });
  };

  add("a", lower);
  add("b", upper);
  add("n", numbers);

  return result;
}

function createElement(key) {
  const item = items[key];
  const el = document.createElement("div");

  el.className = "word";
  el.draggable = true;
  el.dataset.key = key;
  el.textContent = `${key} ${item.word}`;

  el.addEventListener("dragstart", (e) => {
    dragKey = key;
    const rect = el.getBoundingClientRect();
    dragOffset = { x: e.clientX - rect.left, y: e.clientY - rect.top };

    e.dataTransfer.setData("text/plain", key);
    e.dataTransfer.effectAllowed = "move";

    setTimeout(() => el.classList.add("word--dragging"), 0);
  });

  el.addEventListener("dragend", () => {
    el.classList.remove("word--dragging");
    dragKey = null;
  });

  el.addEventListener("click", () => {
    if (items[key].location === "field") addOutputWord(key);
  });
  return el;
}

function addOutputWord(key) {
  const span = document.createElement("span");
  span.className = "words__output-word";
  span.textContent = items[key].word;
  span.style.color = items[key].fieldColor;
  output.append(span);
}

function render() {
  source.replaceChildren();
  field.replaceChildren();

  for (const key of Object.keys(items)) {
    const item = items[key];
    const el = createElement(key);

    if (item.location === "source") {
      el.style.setProperty("--word-bg", baseColor);
      if (item.returned) el.style.setProperty("--word-border", item.fieldColor);

      source.append(el);
    } else {
      el.classList.add("word--in-field");

      el.style.setProperty("--word-bg", item.fieldColor);
      el.style.left = `${item.x}px`;
      el.style.top = `${item.y}px`;
      el.style.zIndex = item.z ?? 1;

      field.append(el);
    }
  }
}

function allowDrop(zone) {
  zone.addEventListener("dragover", (e) => {
    if (!dragKey) return;
    e.preventDefault();
    zone.classList.add(`${zone.classList[0]}--over`);
  });

  zone.addEventListener("dragleave", (e) => {
    zone.classList.remove(`${zone.classList[0]}--over`);
  });
}

allowDrop(field);
allowDrop(source);

field.addEventListener("drop", (e) => {
  e.preventDefault();
  field.classList.remove("words__field--over");

  const item = items[dragKey];
  if (!item) return;

  const rect = field.getBoundingClientRect();
  const dragged = document.querySelector(`.word[data-key="${dragKey}"]`);
  const width = dragged.offsetWidth;
  const height = dragged.offsetHeight;

  const maxX = field.clientWidth - width;
  const maxY = field.clientHeight - height;

  item.x = Math.min(Math.max(e.clientX - rect.left - dragOffset.x, 0), maxX);
  item.y = Math.min(Math.max(e.clientY - rect.top - dragOffset.y, 0), maxY);
  item.z = ++topZ;

  if (item.location === "source") {
    item.location = "field";
    item.fieldColor = randomColor();
    item.returned = false;
  }

  render();
});

source.addEventListener("drop", (e) => {
  e.preventDefault();
  source.classList.remove("words__source--over");

  const item = items[dragKey];
  if (!item || item.location === "source") return;

  item.location = "source";
  item.returned = true;

  render();
});

form.addEventListener("submit", (e) => {
  e.preventDefault();

  items = parse(input.value);
  output.replaceChildren();

  render();
});

form.requestSubmit();
