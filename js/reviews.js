(() => {
  "use strict";

  const slider = document.querySelector(".reviews-swiper");
  if (!slider) {
    console.error('Слайдер відгуків з класом "reviews-swiper" не знайдено.');
    return;
  }

  if (typeof window.Swiper !== "function") {
    console.error("Swiper.js не завантажився. Перевірте підключення бібліотеки.");
    return;
  }

  const previousButton = slider.querySelector(".swiper-button-prev");
  const nextButton = slider.querySelector(".swiper-button-next");
  const pagination = slider.querySelector(".swiper-pagination");
  const autoplayToggle = slider.querySelector("[data-reviews-autoplay-toggle]");
  const slides = slider.querySelectorAll(".swiper-slide");

  if (!previousButton || !nextButton || !pagination || !autoplayToggle || slides.length === 0) {
    console.error("Для слайдера відгуків не знайдено елементи керування.");
    return;
  }

  const maxVisibleSlides = Math.max(1, slides.length - 1);
  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const autoplayEnabled = slides.length > 1 && !prefersReducedMotion;

  const swiper = new window.Swiper(slider, {
    slidesPerView: 1,
    spaceBetween: 16,
    loop: slides.length > 1,
    autoplay: autoplayEnabled
      ? {
          delay: 3500,
          disableOnInteraction: false,
          pauseOnMouseEnter: true
        }
      : false,
    breakpoints: {
      768: {
        slidesPerView: Math.min(2, maxVisibleSlides),
        spaceBetween: 24
      },
      1024: {
        slidesPerView: Math.min(3, maxVisibleSlides),
        spaceBetween: 24
      }
    },
    navigation: {
      prevEl: previousButton,
      nextEl: nextButton
    },
    pagination: {
      el: pagination,
      clickable: true,
      renderBullet(index, className) {
        return `<button class="${className} !h-3 !w-3 !border-0 !p-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B4532F] focus-visible:ring-offset-2" type="button" aria-label="Перейти до відгуку ${index + 1}"></button>`;
      }
    },
    a11y: {
      enabled: true,
      prevSlideMessage: "Попередній відгук",
      nextSlideMessage: "Наступний відгук",
      paginationBulletMessage: "Перейти до відгуку {{index}}"
    }
  });

  function updateAutoplayToggle() {
    const isRunning = swiper.autoplay.running;
    autoplayToggle.textContent = isRunning ? "Пауза" : "Продовжити";
    autoplayToggle.setAttribute(
      "aria-label",
      isRunning ? "Призупинити автоматичне прокручування" : "Продовжити автоматичне прокручування"
    );
  }

  updateAutoplayToggle();

  autoplayToggle.addEventListener("click", () => {
    if (swiper.autoplay.running) {
      swiper.autoplay.stop();
    } else {
      swiper.autoplay.start();
    }

    updateAutoplayToggle();
  });
})();
