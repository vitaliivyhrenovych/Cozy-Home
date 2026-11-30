(() => {
  "use strict";

  const form = document.getElementById("stay-calculator");
  if (!form) {
    console.error('Калькулятор з id="stay-calculator" не знайдено.');
    return;
  }

  const fields = {
    checkin: document.getElementById("stay-checkin"),
    checkinError: document.getElementById("stay-checkin-error"),
    checkout: document.getElementById("stay-checkout"),
    checkoutError: document.getElementById("stay-checkout-error"),
    guests: document.getElementById("stay-guests"),
    guestsError: document.getElementById("stay-guests-error"),
    room: document.getElementById("stay-room-category"),
    roomError: document.getElementById("stay-room-category-error"),
    sauna: document.getElementById("stay-addon-sauna"),
    hotTub: document.getElementById("stay-addon-hot-tub"),
    breakfast: document.getElementById("stay-addon-breakfast"),
    nightsOutput: document.getElementById("stay-nights"),
    totalOutput: document.getElementById("stay-total"),
    calculationErrorOutput: document.getElementById("stay-total-error")
  };

  const missingFields = Object.entries(fields)
    .filter(([, field]) => !field)
    .map(([name]) => name);

  if (missingFields.length > 0) {
    console.error(`Не знайдено елементи калькулятора: ${missingFields.join(", ")}.`);
    return;
  }

  const DAY_IN_MILLISECONDS = 24 * 60 * 60 * 1000;
  const MIN_GUESTS = 1;
  const MAX_NIGHTS = 365;
  const MAX_GUESTS = 5;
  const EXTRA_GUEST_RATE_PER_NIGHT = 500;
  const ROOM_CATEGORIES = {
    standard: {
      label: "Стандарт",
      ratePerNight: 2400,
      includedGuests: 2,
      maxGuests: 2
    },
    comfort: {
      label: "Комфорт",
      ratePerNight: 3200,
      includedGuests: 2,
      maxGuests: 3
    },
    family: {
      label: "Сімейний номер",
      ratePerNight: 4800,
      includedGuests: 4,
      maxGuests: 5
    }
  };
  const ADD_ON_RATES = {
    saunaPerStay: 900,
    hotTubPerStay: 1400,
    breakfastPerGuestNight: 350
  };
  const currencyFormatter = new Intl.NumberFormat("uk-UA", {
    style: "currency",
    currency: "UAH",
    maximumFractionDigits: 0
  });
  const VALID_FOCUS_CLASSES = [
    "focus-visible:border-[#3F5E4A]",
    "focus-visible:ring-[#3F5E4A]/30"
  ];
  const INVALID_CLASSES = [
    "border-red-600",
    "focus-visible:border-red-700",
    "focus-visible:ring-red-300"
  ];

  function getLocalDateValue(date) {
    const year = String(date.getFullYear()).padStart(4, "0");
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }

  function parseDate(value) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    if (!match) {
      return null;
    }

    const date = new Date(0);
    date.setUTCHours(0, 0, 0, 0);
    date.setUTCFullYear(Number(match[1]), Number(match[2]) - 1, Number(match[3]));

    const timestamp = date.getTime();
    if (!Number.isFinite(timestamp) || date.toISOString().slice(0, 10) !== value) {
      return null;
    }

    return timestamp;
  }

  function getRoomCategory() {
    return ROOM_CATEGORIES[fields.room.value] || null;
  }

  function updateDateBounds() {
    const today = getLocalDateValue(new Date());
    fields.checkin.min = today;

    const checkinTimestamp = parseDate(fields.checkin.value);
    const todayTimestamp = parseDate(today);
    const earliestCheckoutTimestamp = checkinTimestamp === null
      ? todayTimestamp
      : Math.max(todayTimestamp, checkinTimestamp + DAY_IN_MILLISECONDS);

    fields.checkout.min = new Date(earliestCheckoutTimestamp).toISOString().slice(0, 10);
  }

  function updateGuestMaximum(room) {
    fields.guests.min = String(MIN_GUESTS);
    fields.guests.max = String(room ? room.maxGuests : MAX_GUESTS);
  }

  function formatNights(nights) {
    const lastTwoDigits = nights % 100;
    const lastDigit = nights % 10;

    if (lastTwoDigits >= 11 && lastTwoDigits <= 14) {
      return `${nights} ночей`;
    }
    if (lastDigit === 1) {
      return `${nights} ніч`;
    }
    if (lastDigit >= 2 && lastDigit <= 4) {
      return `${nights} ночі`;
    }
    return `${nights} ночей`;
  }

  function setFieldValidity(field, errorElement, message) {
    const isInvalid = Boolean(message);
    errorElement.textContent = message;
    errorElement.hidden = !isInvalid;

    if (isInvalid) {
      field.setAttribute("aria-invalid", "true");
      const describedBy = new Set(
        (field.getAttribute("aria-describedby") || "").split(/\s+/).filter(Boolean)
      );
      describedBy.add(errorElement.id);
      field.setAttribute("aria-describedby", [...describedBy].join(" "));
      field.classList.remove(...VALID_FOCUS_CLASSES);
      field.classList.add(...INVALID_CLASSES);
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
    field.classList.remove(...INVALID_CLASSES);
    field.classList.add(...VALID_FOCUS_CLASSES);
  }

  function updateCalculator() {
    const room = getRoomCategory();
    updateGuestMaximum(room);

    fields.calculationErrorOutput.textContent = "";
    fields.calculationErrorOutput.hidden = true;

    const errors = [];
    const fieldErrors = new Map();

    function addError(field, message) {
      errors.push(message);
      fieldErrors.set(field, message);
    }

    const checkinTimestamp = parseDate(fields.checkin.value);
    const checkoutTimestamp = parseDate(fields.checkout.value);
    const todayTimestamp = parseDate(getLocalDateValue(new Date()));
    let nights = null;

    if (!fields.checkin.value) {
      addError(fields.checkin, "Оберіть дату заїзду.");
    } else if (checkinTimestamp === null) {
      addError(fields.checkin, "Перевірте дату заїзду.");
    } else if (checkinTimestamp < todayTimestamp) {
      addError(fields.checkin, "Дата заїзду не може бути в минулому.");
    }

    if (!fields.checkout.value) {
      addError(fields.checkout, "Оберіть дату виїзду.");
    } else if (checkoutTimestamp === null) {
      addError(fields.checkout, "Перевірте дату виїзду.");
    }

    if (checkinTimestamp !== null && checkoutTimestamp !== null) {
      if (checkoutTimestamp <= checkinTimestamp) {
        addError(fields.checkout, "Дата виїзду має бути пізніше за дату заїзду.");
      } else {
        const nightsDifference = (checkoutTimestamp - checkinTimestamp) / DAY_IN_MILLISECONDS;
        if (!Number.isSafeInteger(nightsDifference)) {
          addError(fields.checkout, "Перевірте вибрані дати.");
        } else {
          nights = nightsDifference;
          if (nights > MAX_NIGHTS) {
            addError(fields.checkout, `Максимальна тривалість проживання — ${MAX_NIGHTS} ночей.`);
          }
        }
      }
    }

    if (!room) {
      addError(fields.room, "Оберіть категорію номера.");
    }

    const guestValue = fields.guests.value.trim();
    const guestCount = fields.guests.valueAsNumber;
    const guestMaximum = Number(fields.guests.max);

    if (!guestValue) {
      addError(fields.guests, "Вкажіть кількість гостей.");
    } else if (
      !Number.isFinite(guestCount)
      || !Number.isSafeInteger(guestCount)
      || guestCount < MIN_GUESTS
      || guestCount > guestMaximum
    ) {
      addError(
        fields.guests,
        `Кількість гостей має бути цілим числом від ${MIN_GUESTS} до ${guestMaximum} для вибраної категорії.`
      );
    }

    const validationFields = [
      [fields.checkin, fields.checkinError],
      [fields.checkout, fields.checkoutError],
      [fields.guests, fields.guestsError],
      [fields.room, fields.roomError]
    ];

    validationFields.forEach(([field, errorElement]) => {
      setFieldValidity(field, errorElement, fieldErrors.get(field) || "");
    });

    if (nights !== null) {
      fields.nightsOutput.textContent = formatNights(nights);
    } else if (fields.checkin.value || fields.checkout.value) {
      fields.nightsOutput.textContent = "Перевірте вибрані дати";
    } else {
      fields.nightsOutput.textContent = "Визначиться після вибору дат";
    }

    if (errors.length > 0) {
      fields.totalOutput.textContent = "Перевірте дані, щоб побачити розрахунок.";
      return;
    }

    const roomCost = room.ratePerNight * nights;
    const extraGuests = Math.max(0, guestCount - room.includedGuests);
    const extraGuestCost = extraGuests * EXTRA_GUEST_RATE_PER_NIGHT * nights;
    const saunaCost = fields.sauna.checked ? ADD_ON_RATES.saunaPerStay : 0;
    const hotTubCost = fields.hotTub.checked ? ADD_ON_RATES.hotTubPerStay : 0;
    const breakfastCost = fields.breakfast.checked
      ? ADD_ON_RATES.breakfastPerGuestNight * guestCount * nights
      : 0;
    const total = roomCost + extraGuestCost + saunaCost + hotTubCost + breakfastCost;
    const amounts = [roomCost, extraGuestCost, saunaCost, hotTubCost, breakfastCost, total];

    if (amounts.some((amount) => !Number.isSafeInteger(amount) || amount < 0)) {
      fields.totalOutput.textContent = "Вартість наразі недоступна.";
      fields.calculationErrorOutput.textContent =
        "Не вдалося оновити вартість. Перевірте дати й категорію номера або спробуйте ще раз.";
      fields.calculationErrorOutput.hidden = false;
      console.error("Калькулятор отримав недопустиму суму.");
      return;
    }

    const breakdown = [`${formatNights(nights)} × ${currencyFormatter.format(room.ratePerNight)} за ніч`];
    if (extraGuestCost > 0) {
      breakdown.push(`доплата за гостей: ${currencyFormatter.format(extraGuestCost)}`);
    }
    if (saunaCost > 0) {
      breakdown.push(`сауна: ${currencyFormatter.format(saunaCost)}`);
    }
    if (hotTubCost > 0) {
      breakdown.push(`чан: ${currencyFormatter.format(hotTubCost)}`);
    }
    if (breakfastCost > 0) {
      breakdown.push(`сніданки: ${currencyFormatter.format(breakfastCost)}`);
    }

    fields.totalOutput.textContent =
      `Орієнтовно ${currencyFormatter.format(total)}. ${breakdown.join("; ")}.`;
  }

  updateDateBounds();
  updateGuestMaximum(null);

  form.addEventListener("input", updateCalculator);
  form.addEventListener("change", () => {
    updateDateBounds();
    updateCalculator();
  });
})();
