(() => {
  "use strict";

const HOTEL_DATA = window.ZatishnaOselya.data;
const { formatCurrency, formatNights, initCalculator } = window.ZatishnaOselya.calculator;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_PATTERN = /^\+380\d{9}$/;

function getLocalDateValue(date = new Date()) {
  const year = String(date.getFullYear()).padStart(4, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function setInlineError(field, errorElement, message) {
  if (!field || !errorElement) {
    return;
  }

  errorElement.textContent = message;
  errorElement.hidden = !message;
  if (message) {
    field.setAttribute("aria-invalid", "true");
    const describedBy = new Set(
      (field.getAttribute("aria-describedby") || "").split(/\s+/).filter(Boolean)
    );
    describedBy.add(errorElement.id);
    field.setAttribute("aria-describedby", [...describedBy].join(" "));
    return;
  }

  field.removeAttribute("aria-invalid");
  const describedBy = (field.getAttribute("aria-describedby") || "")
    .split(/\s+/)
    .filter((id) => id && id !== errorElement.id);
  if (describedBy.length > 0) {
    field.setAttribute("aria-describedby", describedBy.join(" "));
  } else {
    field.removeAttribute("aria-describedby");
  }
}

function initThemeToggle() {
  const button = document.querySelector("#theme-toggle");
  if (!button) {
    return;
  }

  function updateButton(isDark) {
    button.setAttribute("aria-pressed", String(isDark));
    button.setAttribute(
      "aria-label",
      isDark ? "Увімкнути світлу тему" : "Увімкнути темну тему"
    );
  }

  const isDark = document.documentElement.classList.contains("dark");
  updateButton(isDark);

  button.addEventListener("click", () => {
    const nextIsDark = !document.documentElement.classList.contains("dark");
    document.documentElement.classList.toggle("dark", nextIsDark);
    updateButton(nextIsDark);

    try {
      localStorage.setItem("cozy-home-theme", nextIsDark ? "dark" : "light");
    } catch (error) {
      console.error("Не вдалося зберегти вибрану тему.", error);
    }
  });
}

function initMobileMenu() {
  const button = document.querySelector("#menu-toggle");
  const menu = document.querySelector("#mobile-menu");
  if (!button || !menu) {
    return;
  }

  function closeMenu(returnFocus = false) {
    menu.hidden = true;
    button.setAttribute("aria-expanded", "false");
    if (returnFocus) {
      button.focus();
    }
  }

  button.addEventListener("click", () => {
    const isOpen = button.getAttribute("aria-expanded") === "true";
    menu.hidden = isOpen;
    button.setAttribute("aria-expanded", String(!isOpen));
    if (isOpen) {
      button.focus();
    }
  });

  menu.addEventListener("click", (event) => {
    if (event.target.closest("a")) {
      closeMenu();
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && button.getAttribute("aria-expanded") === "true") {
      closeMenu(true);
    }
  });
}

function initPriceLabels() {
  document.querySelectorAll("[data-room-price]").forEach((element) => {
    const room = HOTEL_DATA.rooms[element.dataset.roomPrice];
    if (room) {
      element.textContent = formatCurrency(room.pricePerNight);
    }
  });
}

function initQuickCalculator() {
  const form = document.querySelector("#quick-calculator");
  if (!form) {
    return;
  }

  const checkin = form.elements.namedItem("checkin");
  const checkout = form.elements.namedItem("checkout");
  const guests = form.elements.namedItem("guests");
  const fields = [
    { field: checkin, error: document.querySelector("#quick-checkin-error") },
    { field: checkout, error: document.querySelector("#quick-checkout-error") },
    { field: guests, error: document.querySelector("#quick-guests-error") }
  ];

  function updateDateBounds() {
    const today = getLocalDateValue();
    checkin.min = today;
    const baseDate = checkin.value > today ? checkin.value : today;
    const nextDay = new Date(`${baseDate}T00:00:00`);
    nextDay.setDate(nextDay.getDate() + 1);
    checkout.min = getLocalDateValue(nextDay);
  }

  function getMessages() {
    const messages = new Map();
    const today = getLocalDateValue();
    if (!checkin.value) {
      messages.set(checkin, "Оберіть дату заїзду.");
    } else if (checkin.value < today) {
      messages.set(checkin, "Дата заїзду не може бути в минулому.");
    }
    if (!checkout.value) {
      messages.set(checkout, "Оберіть дату виїзду.");
    } else if (checkin.value && checkout.value <= checkin.value) {
      messages.set(checkout, "Дата виїзду має бути пізніше за дату заїзду.");
    }
    const guestCount = Number(guests.value);
    if (!guests.value.trim()) {
      messages.set(guests, "Вкажіть кількість гостей.");
    } else if (!Number.isSafeInteger(guestCount) || guestCount < 1 || guestCount > 5) {
      messages.set(guests, "Вкажіть від 1 до 5 гостей.");
    }
    return messages;
  }

  form.addEventListener("input", updateDateBounds);
  form.addEventListener("change", updateDateBounds);
  updateDateBounds();

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const messages = getMessages();
    fields.forEach(({ field, error }) => {
      setInlineError(field, error, messages.get(field) || "");
    });

    const status = document.querySelector("#quick-calculator-status");
    if (messages.size > 0) {
      status.textContent = "Перевірте дані, позначені повідомленнями про помилки.";
      fields.find(({ field }) => messages.has(field))?.field.focus();
      return;
    }

    const params = new URLSearchParams({
      checkin: checkin.value,
      checkout: checkout.value,
      guests: guests.value
    });
    window.location.href = `booking.html?${params.toString()}`;
  });
}

function initRoomFilter() {
  const filter = document.querySelector("#guest-filter");
  const status = document.querySelector("#room-filter-status");
  const cards = [...document.querySelectorAll("[data-room-card]")];
  if (!filter || !status || cards.length === 0) {
    return;
  }

  filter.addEventListener("change", () => {
    const guests = Number(filter.value);
    let visibleCount = 0;
    cards.forEach((card) => {
      const visible = filter.value === "all" || Number(card.dataset.maxGuests) >= guests;
      card.hidden = !visible;
      visibleCount += Number(visible);
    });
    status.textContent = `Показано категорій: ${visibleCount}.`;
  });
}

function initMobileSummaryVisibility() {
  const summary = document.querySelector("#stay-summary");
  const section = document.querySelector("#stay-calculator-section");
  if (!summary || !section) {
    return;
  }

  function updateVisibility() {
    if (!window.matchMedia("(max-width: 767px)").matches) {
      summary.classList.remove("hidden");
      return;
    }

    const bounds = section.getBoundingClientRect();
    summary.classList.toggle(
      "hidden",
      bounds.bottom <= 0 || bounds.top >= window.innerHeight
    );
  }

  window.addEventListener("scroll", updateVisibility, { passive: true });
  window.addEventListener("resize", updateVisibility);
  updateVisibility();
}

function createFormValidator(form, rules) {
  const touched = new Set();
  const fields = rules.map((rule) => ({
    ...rule,
    field: form.elements.namedItem(rule.name),
    errorElement: document.getElementById(rule.errorId)
  }));

  function getMessage(fieldRule) {
    return fieldRule.validate(fieldRule.field.value.trim());
  }

  function validateField(fieldRule) {
    setInlineError(
      fieldRule.field,
      fieldRule.errorElement,
      getMessage(fieldRule)
    );
  }

  form.addEventListener("input", (event) => {
    const fieldRule = fields.find(({ field }) => field === event.target);
    if (fieldRule && touched.has(fieldRule.name)) {
      validateField(fieldRule);
    }
  });

  form.addEventListener("focusout", (event) => {
    const fieldRule = fields.find(({ field }) => field === event.target);
    if (fieldRule) {
      touched.add(fieldRule.name);
      validateField(fieldRule);
    }
  });

  return {
    validateAll() {
      let firstInvalid = null;
      fields.forEach((fieldRule) => {
        touched.add(fieldRule.name);
        validateField(fieldRule);
        if (!firstInvalid && getMessage(fieldRule)) {
          firstInvalid = fieldRule.field;
        }
      });
      return { valid: !firstInvalid, firstInvalid };
    }
  };
}

function initDemoBookingForm(calculator) {
  const form = document.querySelector("#booking-request");
  if (!form) {
    return;
  }

  const validator = createFormValidator(form, [
    {
      name: "name",
      errorId: "booking-name-error",
      validate: (value) => value.length >= 2 ? "" : "Вкажіть ім’я (не менше 2 символів)."
    },
    {
      name: "phone",
      errorId: "booking-phone-error",
      validate: (value) => PHONE_PATTERN.test(value) ? "" : "Введіть номер у форматі +380XXXXXXXXX."
    },
    {
      name: "email",
      errorId: "booking-email-error",
      validate: (value) => EMAIL_PATTERN.test(value) ? "" : "Введіть коректну електронну адресу."
    }
  ]);
  const status = document.querySelector("#booking-request-status");

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const validation = validator.validateAll();
    const calculation = calculator?.getResult();

    if (!calculation?.valid) {
      calculator?.revealErrors();
      calculator?.focusFirstInvalid();
      status.textContent = "Спочатку перевірте параметри проживання в калькуляторі.";
      return;
    }
    if (!validation.valid) {
      validation.firstInvalid?.focus();
      status.textContent = "Перевірте поля форми, позначені повідомленнями про помилки.";
      return;
    }

    const bathSessions = calculation.bath / HOTEL_DATA.services.bathPerSession;
    const bathSessionUnit = bathSessions === 1
      ? "сеанс"
      : bathSessions < 5
        ? "сеанси"
        : "сеансів";
    const selectedServices = [
      calculation.breakfast > 0 && "сніданок",
      calculation.parking > 0 && "паркування",
      calculation.pet > 0 && "проживання з твариною",
      calculation.bath > 0 && `лазня — ${bathSessions} ${bathSessionUnit}`,
      calculation.transfer > 0 && "трансфер"
    ].filter(Boolean);
    const servicesSummary = selectedServices.length > 0
      ? selectedServices.join(", ")
      : "без додаткових послуг";

    status.textContent =
      `ДЕМОНСТРАЦІЙНА заявка: заїзд ${calculation.checkin}, виїзд ${calculation.checkout}; `
      + `${calculation.room.name}, ${formatNights(calculation.nights)}, `
      + `кількість гостей: ${calculation.guests}; `
      + `послуги: ${servicesSummary}; орієнтовна сума ${formatCurrency(calculation.total)}. `
      + "Дані нікуди не надсилаються.";
  });
}

function initContactForm() {
  const form = document.querySelector("#contact-form");
  if (!form) {
    return;
  }

  const validator = createFormValidator(form, [
    {
      name: "name",
      errorId: "contact-name-error",
      validate: (value) => value.length >= 2 ? "" : "Вкажіть ім’я (не менше 2 символів)."
    },
    {
      name: "email",
      errorId: "contact-email-error",
      validate: (value) => EMAIL_PATTERN.test(value) ? "" : "Введіть коректну електронну адресу."
    },
    {
      name: "message",
      errorId: "contact-message-error",
      validate: (value) => value.length >= 10 ? "" : "Повідомлення має містити щонайменше 10 символів."
    }
  ]);
  const status = document.querySelector("#contact-form-status");

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const validation = validator.validateAll();
    if (!validation.valid) {
      validation.firstInvalid?.focus();
      status.textContent = "Перевірте поля форми, позначені повідомленнями про помилки.";
      return;
    }
    status.textContent =
      "Дякуємо! Це демонстраційне повідомлення: дані нікуди не надсилаються.";
  });
}

initThemeToggle();
initMobileMenu();
initPriceLabels();
initQuickCalculator();
initRoomFilter();
const stayCalculator = initCalculator();
initMobileSummaryVisibility();
initDemoBookingForm(stayCalculator);
initContactForm();

if (window.lucide && typeof window.lucide.createIcons === "function") {
  window.lucide.createIcons();
}
})();
