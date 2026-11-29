(() => {
  "use strict";

  const validators = {
    username: validateUsername,
    email: validateEmail,
    phone: validatePhone,
    message: validateMessage,
    agreement: validateAgreement
  };

  function validateUsername(field) {
    return field.value.trim().length >= 2
      ? ""
      : "Введіть ім’я, використовуючи щонайменше 2 символи.";
  }

  function validateEmail(field) {
    const email = field.value.trim();
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    return emailPattern.test(email)
      ? ""
      : "Перевірте адресу електронної пошти. Наприклад: name@example.com.";
  }

  function validatePhone(field) {
    const phonePattern = /^\+380[0-9]{9}$/;

    return phonePattern.test(field.value)
      ? ""
      : "Введіть номер у форматі +380501234567: код +380 і 9 цифр, без пробілів.";
  }

  function validateMessage(field) {
    return field.value.trim().length >= 10
      ? ""
      : "Напишіть повідомлення довжиною щонайменше 10 символів.";
  }

  function validateAgreement(field) {
    return field.checked
      ? ""
      : "Підтвердьте згоду на обробку персональних даних.";
  }

  function initializeValidation() {
    const form = document.getElementById("feedbackForm");

    if (!form) {
      console.error('Форму з id="feedbackForm" не знайдено.');
      return;
    }

    const successDialog = document.getElementById("feedback-success-dialog");
    const closeDialogButton = document.getElementById("feedback-success-close");

    if (!(successDialog instanceof HTMLDialogElement) || !closeDialogButton) {
      console.error("Не знайдено модальне вікно або кнопку його закриття.");
      return;
    }

    const fields = {
      username: document.getElementById("username"),
      email: document.getElementById("email"),
      phone: document.getElementById("phone"),
      message: document.getElementById("message"),
      agreement: document.getElementById("agreement")
    };

    const missingFields = Object.keys(fields).filter((id) => !fields[id]);
    if (missingFields.length > 0) {
      console.error(`Не знайдено поля форми: ${missingFields.join(", ")}.`);
      return;
    }

    let returnFocusElement = null;

    closeDialogButton.addEventListener("click", () => {
      successDialog.close();
    });

    successDialog.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        successDialog.close();
      }
    });

    successDialog.addEventListener("close", () => {
      if (returnFocusElement instanceof HTMLElement && returnFocusElement.isConnected) {
        returnFocusElement.focus();
      }
    });

    // Вимикає браузерні підказки, щоб показувати власні повідомлення біля полів.
    form.noValidate = true;
    let statusElement = form.querySelector("#feedback-status");
    if (!statusElement) {
      statusElement = document.createElement("p");
      statusElement.id = "feedback-status";
      statusElement.className = "text-sm text-[#3F5E4A]";
      statusElement.setAttribute("role", "status");
      statusElement.setAttribute("aria-live", "polite");
      form.append(statusElement);
    }

    Object.values(fields).forEach((field) => {
      const eventName = field.type === "checkbox" ? "change" : "input";

      field.addEventListener("blur", () => {
        statusElement.textContent = "";
        validateAndRender(field);
      });

      field.addEventListener(eventName, () => {
        statusElement.textContent = "";
        validateAndRender(field);
      });
    });

    form.addEventListener("submit", (event) => {
      event.preventDefault();
      statusElement.textContent = "";

      const invalidFields = [];

      Object.values(fields).forEach((field) => {
        if (!validateAndRender(field)) {
          invalidFields.push(field);
        }
      });

      if (invalidFields.length > 0) {
        invalidFields[0].focus();
        statusElement.textContent = "Перевірте поля, позначені помилками.";
        return;
      }

      statusElement.textContent = "";
      returnFocusElement = document.activeElement;
      successDialog.showModal();
      closeDialogButton.focus();
    });

    function validateAndRender(field) {
      const errorMessage = validators[field.id](field);
      const errorElement = getErrorElement(field);

      errorElement.textContent = errorMessage;
      errorElement.classList.toggle("hidden", !errorMessage);

      field.setAttribute("aria-invalid", String(Boolean(errorMessage)));
      field.classList.remove("border-red-500", "border-green-500");
      field.classList.add(errorMessage ? "border-red-500" : "border-green-500");

      return errorMessage === "";
    }

    function getErrorElement(field) {
      const errorId = `${field.id}-error`;
      let errorElement = document.getElementById(errorId);

      if (!errorElement) {
        errorElement = document.createElement("p");
        errorElement.id = errorId;
        errorElement.className = "mt-1 hidden text-sm text-red-600";
        errorElement.setAttribute("aria-live", "polite");
        errorElement.setAttribute("aria-atomic", "true");

        const errorContainer = field.closest("[data-error-container]");

        if (errorContainer) {
          errorContainer.append(errorElement);
        } else {
          field.insertAdjacentElement("afterend", errorElement);
        }
      }

      const describedBy = (field.getAttribute("aria-describedby") || "")
        .split(/\s+/)
        .filter(Boolean);

      if (!describedBy.includes(errorId)) {
        describedBy.push(errorId);
        field.setAttribute("aria-describedby", describedBy.join(" "));
      }

      return errorElement;
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initializeValidation, { once: true });
  } else {
    initializeValidation();
  }
})();
