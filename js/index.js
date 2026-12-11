const classic = new URLSearchParams(location.search).get("design") === "classic";
document.body.classList.toggle("classic", classic);
if (classic) {
  document.querySelector("h1").textContent = "О методике Сюцай";
  document.querySelector(".intro p").textContent =
    "Сюцай — методика интерпретации даты рождения. Александр Грицких собрал здесь материалы, калькуляторы и информацию о консультациях.";
}

const get = id => document.getElementById(id);
const form = get("birth-form");
const dateError = get("date-error");
const results = get("consultation");
const resultHeading = get("result-title");
const copyStatus = get("copy-status");
const wordInput = get("word-input");
const wordResult = get("word-result");
const wordMeanings = [...get("word-meanings").children];
const dayField = form.elements.namedItem("day");
const descriptions = {
  chs: { file: "chsDescription", values: () => chsDescription, number: "consciousness" },
  triggers: { file: "triggers", values: () => triggers, number: "consciousness" },
  mission: { file: "missionDescription", values: () => missionDescription, number: "mission" },
  task: { file: "taskDescription", values: () => taskDescription, number: "consciousness" },
  year: { file: "yearDescription", values: () => yearDescription, number: "year" },
};
const files = new Map();
const descriptionsURL = new URL("descriptions/", document.currentScript.src);
let calculation;

function loadDescription(file) {
  if (!files.has(file)) {
    const script = document.createElement("script");
    script.src = new URL(`${file}.js`, descriptionsURL).href;
    files.set(file, new Promise((resolve, reject) => {
      script.onload = resolve;
      script.onerror = () => {
        files.delete(file);
        script.remove();
        reject(new Error("Не удалось загрузить описание"));
      };
      document.head.append(script);
    }));
  }
  return files.get(file);
}

async function descriptionText(key, current) {
  const { file, values, number } = descriptions[key];
  await loadDescription(file);
  return values()[current.numbers[number] - 1].trim();
}

async function showDescription(details) {
  const current = calculation;
  const output = details.querySelector(".description");
  output.textContent = "Загружаем описание…";
  try {
    const text = await descriptionText(details.dataset.description, current);
    if (calculation === current) output.textContent = text;
  } catch {
    if (calculation === current) output.textContent = "Не удалось загрузить описание. Закройте и снова откройте раздел.";
  }
}

form.addEventListener("input", () => {
  dayField.removeAttribute("aria-invalid");
  dayField.removeAttribute("aria-describedby");
  dateError.hidden = true;
});

form.addEventListener("submit", event => {
  event.preventDefault();
  const data = new FormData(form);
  const day = Number(data.get("day"));
  const month = Number(data.get("month"));
  const year = Number(data.get("year"));
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCDate() !== day || date.getUTCMonth() !== month - 1) {
    dateError.textContent = "Проверьте дату: в этом месяце нет такого дня.";
    dateError.hidden = false;
    dayField.setAttribute("aria-invalid", "true");
    dayField.setAttribute("aria-describedby", "date-error");
    dayField.focus();
    return;
  }

  showCalculation(date, data.get("name").trim());
});

function calculationSteps(digits) {
  let number = digits;
  const steps = [];
  while (number.length > 1) {
    const parts = [...number];
    number = String(parts.reduce((sum, digit) => sum + Number(digit), 0));
    steps.push(`${parts.join(" + ")} = ${number}`);
  }
  return steps.join(" → ") || number;
}

function showCalculation(date, name, example = false) {
  const day = date.getUTCDate();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const year = date.getUTCFullYear();
  const currentYear = new Date().getFullYear();
  const formattedDate = new Intl.DateTimeFormat("ru-RU", { timeZone: "UTC" }).format(date);
  const title = example ? "Пример расчёта" : "Ваш расчёт";
  const inputs = {
    consciousness: String(day),
    mission: `${String(day).padStart(2, "0")}${month}${year}`,
    year: `${String(day).padStart(2, "0")}${month}${currentYear}`,
  };
  calculation = {
    title,
    person: name ? `${name} · ${formattedDate}` : formattedDate,
    numbers: Object.fromEntries(Object.entries(inputs).map(([key, digits]) => [key, simplify(digits)])),
  };
  resultHeading.textContent = title;
  get("result-person").textContent = calculation.person;
  for (const [key, digits] of Object.entries(inputs)) {
    get(`number-${key}`).textContent = calculation.numbers[key];
    get(`formula-${key}`).textContent = calculationSteps(digits);
  }
  get("discuss-result").hidden = example;
  copyStatus.textContent = "";
  results.hidden = false;
  for (const details of results.querySelectorAll("details[open]")) showDescription(details);
  resultHeading.focus();
}

form.querySelector('button[type="submit"]').disabled = false;
const exampleButton = get("show-example");
exampleButton.addEventListener("click", () => showCalculation(new Date(Date.UTC(1992, 2, 24)), "", true));
exampleButton.hidden = false;

for (const details of results.querySelectorAll("details")) {
  details.addEventListener("toggle", () => {
    if (details.open && calculation) showDescription(details);
  });
}

results.addEventListener("click", async event => {
  const button = event.target.closest("[data-copy]");
  if (!button || !calculation || button.getAttribute("aria-disabled") === "true") return;
  const current = calculation;
  const key = button.dataset.copy;
  button.setAttribute("aria-disabled", "true");
  copyStatus.textContent = "Готовим текст…";
  try {
    let text;
    if (key === "all") {
      const { consciousness, mission, year } = current.numbers;
      const sections = await Promise.all(Object.keys(descriptions).map(async item => {
        return `${get(item).querySelector("summary").textContent}\n${await descriptionText(item, current)}`;
      }));
      text = [`${current.title} Сюцай\n${current.person}\nЧисло сознания: ${consciousness}. Миссия: ${mission}. Личный год: ${year}`, ...sections].join("\n\n");
    } else {
      text = await descriptionText(key, current);
    }
    if (calculation !== current) return;
    await copyText(text);
    if (calculation === current) copyStatus.textContent = "Текст скопирован.";
  } catch {
    if (calculation === current) copyStatus.textContent = "Не удалось скопировать текст. Повторите попытку.";
  } finally {
    button.removeAttribute("aria-disabled");
  }
});

async function copyText(text) {
  if (navigator.clipboard) {
    try {
      await navigator.clipboard.writeText(text);
      return;
    } catch {
      // Some browsers require a fresh click after the descriptions resolve.
    }
  }
  const field = document.createElement("textarea");
  field.value = text;
  field.readOnly = true;
  field.style.cssText = "position:fixed;left:0;top:0;opacity:0;pointer-events:none";
  const previous = document.activeElement;
  document.body.append(field);
  field.select();
  try {
    if (!document.execCommand("copy")) throw new Error("Буфер обмена недоступен");
  } finally {
    field.remove();
    previous?.focus();
  }
}

wordInput.addEventListener("input", () => {
  const value = wordInput.value.trim();
  if (value && !/[a-z\d]/i.test(value)) {
    wordResult.dataset.text = "";
    wordResult.textContent = "Введите латинские буквы или цифры.";
    return;
  }
  delete wordResult.dataset.text;
  const number = simplify(calculateLetterToNumber(value));
  wordResult.textContent = !value ? "—" : number
    ? `${number} · ${wordMeanings[number - 1].textContent}`
    : "0";
  if (number) wordResult.dataset.text = "";
});

const invite = get("invite-details");
invite.addEventListener("toggle", async () => {
  const text = get("inviteText");
  if (!invite.open || text.dataset.loaded) return;
  text.textContent = "Загружаем…";
  try {
    await loadDescription("inviteDescription");
    text.textContent = inviteDescription.trim();
    text.dataset.loaded = "true";
  } catch {
    text.textContent = "Не удалось загрузить текст. Закройте и снова откройте раздел.";
  }
});
