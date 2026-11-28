// Заставка: миниавторизация и анимированная «улика»
const form = document.querySelector(".login");
const input = document.querySelector(".login__input");
const error = document.querySelector(".login__error");
const known = document.querySelector(".login__known");
const frame = document.querySelector(".exhibit__frame");
const caption = document.querySelector(".exhibit__caption");
const exhibitIndex = document.querySelector(".exhibit__index");

const NAME_PATTERN = /^[A-Za-zА-Яа-яЁё0-9 _-]{2,20}$/;

// Если игрок уже заходил, подставляем имя и показываем лучший результат
const savedName = GameStore.getPlayer();
if (savedName) {
  input.value = savedName;
  const best = GameStore.getRating().find((r) => r.name === savedName);
  if (best) {
    known.textContent = `С возвращением, ${savedName}. Ваш лучший результат: ${best.score} очк.`;
    known.hidden = false;
  }
}

document.querySelector(".intro__case-id").textContent = 1000 + Prints.random(9000);

input.addEventListener("input", () => {
  error.textContent = "";
  input.classList.remove("login__input--invalid");
});

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const name = input.value.trim().replace(/\s+/g, " ");
  if (!NAME_PATTERN.test(name)) {
    error.textContent =
      "Имя должно содержать от 2 до 20 букв, цифр, пробелов, дефисов или подчёркиваний.";
    input.classList.add("login__input--invalid");
    input.focus();
    return;
  }
  GameStore.setPlayer(name);
  window.location.href = "pages/game.html";
});

// Улика на заставке: эталоны по очереди проявляются пиксель за пикселем
let exhibit = Prints.random(Prints.ETALONS.length);

function showExhibit() {
  const etalon = Prints.ETALONS[exhibit];
  frame.replaceChildren(Prints.render(etalon.grid, { animated: true }));
  caption.textContent = `Образец из картотеки: ${etalon.name.toLowerCase()}`;
  exhibitIndex.textContent = exhibit + 1;
  exhibit = (exhibit + 1) % Prints.ETALONS.length;
}

showExhibit();
setInterval(showExhibit, 4200);
