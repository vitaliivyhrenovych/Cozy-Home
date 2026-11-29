window.ZatishnaOselya = window.ZatishnaOselya || {};
window.ZatishnaOselya.data = Object.freeze({
  rooms: Object.freeze({
    standard: Object.freeze({
      name: "Стандарт",
      pricePerNight: 1800,
      baseGuests: 2,
      maxGuests: 3
    }),
    comfort: Object.freeze({
      name: "Комфорт",
      pricePerNight: 2600,
      baseGuests: 2,
      maxGuests: 4
    }),
    lux: Object.freeze({
      name: "Люкс",
      pricePerNight: 3900,
      baseGuests: 2,
      maxGuests: 5
    })
  }),
  extraGuestPerNight: 400,
  discounts: Object.freeze({
    mediumStay: Object.freeze({ minNights: 3, maxNights: 6, rate: 0.05 }),
    longStay: Object.freeze({ minNights: 7, rate: 0.1 })
  }),
  services: Object.freeze({
    breakfastPerGuestNight: 250,
    parkingPerNight: 100,
    petPerNight: 300,
    bathPerSession: 1200,
    transferPerStay: 600,
    maxBathSessions: 5
  }),
  checkInTime: "15:00",
  checkOutTime: "11:00",
  phone: "+380 00 000 00 00",
  email: "hello@zatishna-oselia.ua",
  socialLinks: Object.freeze({
    instagram: "https://www.instagram.com/",
    facebook: "https://www.facebook.com/"
  })
});
