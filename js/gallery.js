(() => {
  "use strict";

  const gallerySelector = '[data-fancybox="gallery"]';
  const galleryImages = document.querySelectorAll(gallerySelector);

  if (galleryImages.length === 0) {
    console.error(`Елементи галереї "${gallerySelector}" не знайдено.`);
    return;
  }

  if (!window.Fancybox || typeof window.Fancybox.bind !== "function") {
    console.error("Fancybox не завантажився. Перевірте підключення бібліотеки.");
    return;
  }

  window.Fancybox.bind(gallerySelector, {
    Carousel: {
      transition: "fade"
    },
    fadeEffect: true,
    zoomEffect: true
  });
})();
