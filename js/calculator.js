(() => {
  "use strict";

const HOTEL_DATA = window.ZatishnaOselya.data;

const DAY_MS = 24 * 60 * 60 * 1000;
const MONEY_FORMATTER = new Intl.NumberFormat("uk-UA", {
  style: "currency",
  currency: "UAH",
  maximumFractionDigits: 0
});

const ERROR_IDS = Object.freeze({
  checkin: "checkin-error",
  checkout: "checkout-error",
  guests: "guests-error",
  room: "room-error",
  bathSessions: "bath-sessions-error"
});

function getLocalDateValue(date) {
  const year = String(date.getFullYear()).padStart(4, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function parseDateValue(value) {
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

function dateValueFromTimestamp(timestamp) {
  const date = new Date(timestamp);
  const year = String(date.getUTCFullYear()).padStart(4, "0");
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatCurrency(amount) {
  return MONEY_FORMATTER.format(amount);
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

function calculateStay(values) {
  const errors = {};
  const todayTimestamp = parseDateValue(getLocalDateValue(new Date()));
  const checkinTimestamp = parseDateValue(values.checkin);
  const checkoutTimestamp = parseDateValue(values.checkout);
  const room = Object.prototype.hasOwnProperty.call(HOTEL_DATA.rooms, values.room)
    ? HOTEL_DATA.rooms[values.room]
    : null;
  const maxGuests = room
    ? room.maxGuests
    : Math.max(...Object.values(HOTEL_DATA.rooms).map(({ maxGuests: max }) => max));
  let nights = null;

  if (!values.checkin) {
    errors.checkin = "Оберіть дату заїзду.";
  } else if (checkinTimestamp === null) {
    errors.checkin = "Перевірте дату заїзду.";
  } else if (checkinTimestamp < todayTimestamp) {
    errors.checkin = "Дата заїзду не може бути в минулому.";
  }

  if (!values.checkout) {
    errors.checkout = "Оберіть дату виїзду.";
  } else if (checkoutTimestamp === null) {
    errors.checkout = "Перевірте дату виїзду.";
  } else if (checkinTimestamp !== null && checkoutTimestamp <= checkinTimestamp) {
    errors.checkout = "Дата виїзду має бути пізніше за дату заїзду.";
  }

  if (
    checkinTimestamp !== null
    && checkoutTimestamp !== null
    && checkoutTimestamp > checkinTimestamp
  ) {
    nights = (checkoutTimestamp - checkinTimestamp) / DAY_MS;
    if (!Number.isSafeInteger(nights) || nights < 1) {
      errors.checkout = "Перевірте вибрані дати.";
      nights = null;
    }
  }

  if (!room) {
    errors.room = "Оберіть категорію номера.";
  }

  const guestText = String(values.guests ?? "").trim();
  const guests = Number(guestText);
  if (!guestText) {
    errors.guests = "Вкажіть кількість гостей.";
  } else if (
    !Number.isSafeInteger(guests)
    || guests < 1
    || guests > maxGuests
  ) {
    errors.guests = `Кількість гостей має бути цілим числом від 1 до ${maxGuests}.`;
  }

  const bathSessions = Number(values.bathSessions);
  if (values.bath && (
    !Number.isSafeInteger(bathSessions)
    || bathSessions < 1
    || bathSessions > HOTEL_DATA.services.maxBathSessions
  )) {
    errors.bathSessions =
      `Оберіть від 1 до ${HOTEL_DATA.services.maxBathSessions} сеансів лазні.`;
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors, nights };
  }

  const lodging = room.pricePerNight * nights;
  const extraGuestCount = Math.max(0, guests - room.baseGuests);
  const extraGuests = extraGuestCount * HOTEL_DATA.extraGuestPerNight * nights;
  const discountRule = HOTEL_DATA.discounts.longStay.minNights <= nights
    ? HOTEL_DATA.discounts.longStay
    : HOTEL_DATA.discounts.mediumStay.minNights <= nights
      ? HOTEL_DATA.discounts.mediumStay
      : null;
  const discount = discountRule
    ? Math.round((lodging + extraGuests) * discountRule.rate)
    : 0;
  const breakfast = values.breakfast
    ? HOTEL_DATA.services.breakfastPerGuestNight * guests * nights
    : 0;
  const parking = values.parking
    ? HOTEL_DATA.services.parkingPerNight * nights
    : 0;
  const pet = values.pet ? HOTEL_DATA.services.petPerNight * nights : 0;
  const bath = values.bath ? HOTEL_DATA.services.bathPerSession * bathSessions : 0;
  const transfer = values.transfer ? HOTEL_DATA.services.transferPerStay : 0;
  const services = breakfast + parking + pet + bath + transfer;
  const total = lodging + extraGuests - discount + services;
  const amounts = [lodging, extraGuests, discount, breakfast, parking, pet, bath, transfer, services, total];

  if (amounts.some((amount) => !Number.isSafeInteger(amount) || amount < 0)) {
    return {
      valid: false,
      errors: { form: "Не вдалося розрахувати вартість. Перевірте параметри проживання." },
      nights
    };
  }

  return {
    valid: true,
    errors: {},
    checkin: values.checkin,
    checkout: values.checkout,
    room,
    guests,
    nights,
    lodging,
    extraGuests,
    discount,
    breakfast,
    parking,
    pet,
    bath,
    transfer,
    services,
    total,
    perGuest: Math.round(total / guests)
  };
}

function initCalculator() {
  const form = document.querySelector("#stay-calculator");
  if (!form) {
    return null;
  }

  const fields = {
    checkin: form.elements.namedItem("checkin"),
    checkout: form.elements.namedItem("checkout"),
    guests: form.elements.namedItem("guests"),
    room: form.elements.namedItem("room"),
    breakfast: form.elements.namedItem("breakfast"),
    parking: form.elements.namedItem("parking"),
    pet: form.elements.namedItem("pet"),
    bath: form.elements.namedItem("bath"),
    bathSessions: form.elements.namedItem("bathSessions"),
    transfer: form.elements.namedItem("transfer")
  };
  const touched = new Set();
  let latestResult = null;

  function readValues() {
    return {
      checkin: fields.checkin.value,
      checkout: fields.checkout.value,
      guests: fields.guests.value,
      room: fields.room.value,
      breakfast: fields.breakfast.checked,
      parking: fields.parking.checked,
      pet: fields.pet.checked,
      bath: fields.bath.checked,
      bathSessions: fields.bathSessions.value,
      transfer: fields.transfer.checked
    };
  }

  function updateDateBounds() {
    const today = getLocalDateValue(new Date());
    fields.checkin.min = today;
    const checkinTimestamp = parseDateValue(fields.checkin.value);
    const todayTimestamp = parseDateValue(today);
    const earliestCheckout = checkinTimestamp === null
      ? todayTimestamp
      : Math.max(todayTimestamp, checkinTimestamp + DAY_MS);
    fields.checkout.min = dateValueFromTimestamp(earliestCheckout);
  }

  function setFieldError(name, message) {
    const field = fields[name];
    const error = document.getElementById(ERROR_IDS[name]);
    if (!field || !error) {
      return;
    }

    error.textContent = message;
    error.hidden = !message;
    if (message) {
      field.setAttribute("aria-invalid", "true");
      const describedBy = new Set(
        (field.getAttribute("aria-describedby") || "").split(/\s+/).filter(Boolean)
      );
      describedBy.add(error.id);
      field.setAttribute("aria-describedby", [...describedBy].join(" "));
      return;
    }

    field.removeAttribute("aria-invalid");
    const describedBy = (field.getAttribute("aria-describedby") || "")
      .split(/\s+/)
      .filter((id) => id && id !== error.id);
    if (describedBy.length > 0) {
      field.setAttribute("aria-describedby", describedBy.join(" "));
    } else {
      field.removeAttribute("aria-describedby");
    }
  }

  function render() {
    updateDateBounds();
    const values = readValues();
    const selectedRoom = HOTEL_DATA.rooms[values.room];
    fields.guests.min = "1";
    fields.guests.max = String(
      selectedRoom
        ? selectedRoom.maxGuests
        : Math.max(...Object.values(HOTEL_DATA.rooms).map(({ maxGuests }) => maxGuests))
    );
    latestResult = calculateStay(values);

    Object.keys(ERROR_IDS).forEach((name) => {
      const message = touched.has(name)
        ? latestResult.errors[name] || ""
        : "";
      setFieldError(name, message);
    });

    const nightsOutput = document.getElementById("stay-nights");
    if (nightsOutput) {
      nightsOutput.textContent = latestResult.nights
        ? formatNights(latestResult.nights)
        : "Визначиться після вибору дат";
    }

    const setSummary = (id, value) => {
      const output = document.getElementById(id);
      if (output) {
        output.textContent = value;
      }
    };

    if (!latestResult.valid) {
      setSummary("summary-lodging", "—");
      setSummary("summary-extra-guests", "—");
      setSummary("summary-discount", "—");
      setSummary("summary-services", "—");
      setSummary("summary-per-guest", "—");
      setSummary(
        "summary-total",
        latestResult.errors.form || "Заповніть параметри, щоб побачити вартість."
      );
      return;
    }

    setSummary("summary-lodging", formatCurrency(latestResult.lodging));
    setSummary("summary-extra-guests", formatCurrency(latestResult.extraGuests));
    setSummary("summary-discount", `−${formatCurrency(latestResult.discount)}`);
    setSummary("summary-services", formatCurrency(latestResult.services));
    setSummary("summary-per-guest", formatCurrency(latestResult.perGuest));
    setSummary("summary-total", formatCurrency(latestResult.total));
  }

  function handleChange(event) {
    const name = event.target.dataset.validationName;
    if (name) {
      touched.add(name);
    }
    fields.bathSessions.disabled = !fields.bath.checked;
    render();
  }

  form.addEventListener("input", handleChange);
  form.addEventListener("change", handleChange);
  form.addEventListener("focusout", (event) => {
    const name = event.target.dataset.validationName;
    if (name) {
      touched.add(name);
      render();
    }
  });

  const params = new URLSearchParams(window.location.search);
  const room = params.get("room");
  if (room && Object.prototype.hasOwnProperty.call(HOTEL_DATA.rooms, room)) {
    fields.room.value = room;
    touched.add("room");
  }
  ["checkin", "checkout", "guests"].forEach((name) => {
    const value = params.get(name);
    if (value !== null) {
      fields[name].value = value;
      touched.add(name);
    }
  });

  fields.bathSessions.disabled = !fields.bath.checked;
  render();

  return {
    getResult: () => latestResult,
    revealErrors() {
      Object.keys(ERROR_IDS).forEach((name) => touched.add(name));
      render();
      return latestResult;
    },
    focusFirstInvalid() {
      const result = latestResult;
      if (!result) {
        return;
      }
      const firstInvalid = Object.keys(ERROR_IDS).find((name) => result.errors[name]);
      if (firstInvalid) {
        fields[firstInvalid].focus();
      }
    }
  };
}

window.ZatishnaOselya.calculator = Object.freeze({
  calculateStay,
  formatCurrency,
  formatNights,
  initCalculator
});
})();
