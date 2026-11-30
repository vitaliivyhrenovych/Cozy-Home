(() => {
  "use strict";

  const mapElement = document.querySelector("#places-map");
  const categoryFilter = document.querySelector("#places-category");
  const status = document.querySelector("#places-map-status");
  const retryButton = document.querySelector("#places-map-retry");

  if (!mapElement || !categoryFilter || !status || !retryButton) {
    return;
  }

  if (!window.L) {
    status.textContent = "Карта тимчасово недоступна. Оновіть сторінку, щоб спробувати ще раз.";
    return;
  }

  const L = window.L;
  const center = { lat: 49.8397, lon: 24.0297 };
  const typeLabels = {
    hotel: "Готель",
    hostel: "Хостел",
    guest_house: "Гостьовий будинок",
    apartment: "Апартаменти",
    motel: "Мотель"
  };
  const placeSelectors = Object.keys(typeLabels)
    .flatMap((type) => ["node", "way", "relation"].map((elementType) =>
      `${elementType}["tourism"="${type}"](around:7000,${center.lat},${center.lon});`
    ))
    .join("\n");
  const query = `
    [out:json][timeout:25];
    (
      ${placeSelectors}
    );
    out center;
  `;
  const map = L.map(mapElement).setView([center.lat, center.lon], 12);
  const placeMarkers = L.layerGroup().addTo(map);
  let places = [];
  let hasLoadedPlaces = false;

  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
  }).addTo(map);

  function getPlace(element) {
    if (!element || !element.tags || !typeLabels[element.tags.tourism]) {
      return null;
    }

    const lat = Number(element.lat ?? element.center?.lat);
    const lon = Number(element.lon ?? element.center?.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
      return null;
    }

    return {
      lat,
      lon,
      type: element.tags.tourism,
      name: element.tags["name:uk"] || element.tags.name || element.tags["name:en"] || "Заклад розміщення"
    };
  }

  function updatePlaces() {
    map.closePopup();
    placeMarkers.clearLayers();
    const selectedType = categoryFilter.value;
    const visiblePlaces = places.filter((place) =>
      selectedType === "all" || place.type === selectedType
    );

    visiblePlaces.forEach((place) => {
      const marker = L.marker([place.lat, place.lon], {
        title: place.name,
        alt: `${place.name} — ${typeLabels[place.type]}`
      });
      const popup = document.createElement("div");
      const name = document.createElement("strong");
      const type = document.createElement("p");
      name.textContent = place.name;
      type.textContent = typeLabels[place.type];
      popup.append(name, type);
      marker.bindPopup(popup).addTo(placeMarkers);
    });

    if (visiblePlaces.length > 0) {
      status.textContent = `Показано закладів: ${visiblePlaces.length}. Дані з OpenStreetMap.`;
    } else if (places.length === 0) {
      status.textContent = "Даних про заклади в цій області OpenStreetMap не містить.";
    } else {
      status.textContent = "Для цього типу закладів даних не знайдено.";
    }
  }

  async function loadPlaces() {
    retryButton.disabled = true;
    retryButton.hidden = true;
    status.textContent = "Завантажуємо заклади з OpenStreetMap…";

    try {
      const requestUrl = new URL("https://overpass-api.de/api/interpreter");
      requestUrl.searchParams.set("data", query);
      const response = await fetch(requestUrl, {
        headers: { Accept: "application/json" }
      });
      if (!response.ok) {
        throw new Error(`OpenStreetMap request failed with status ${response.status}`);
      }

      const result = await response.json();
      if (!result || !Array.isArray(result.elements)) {
        throw new TypeError("OpenStreetMap response has an invalid format");
      }

      places = result.elements.map(getPlace).filter(Boolean);
      hasLoadedPlaces = true;
      updatePlaces();
    } catch (error) {
      console.error("Не вдалося завантажити заклади з OpenStreetMap.", error);
      status.textContent = "Не вдалося завантажити список закладів. Перевірте з’єднання та спробуйте ще раз.";
      retryButton.hidden = false;
    } finally {
      retryButton.disabled = false;
    }
  }

  categoryFilter.addEventListener("change", () => {
    if (hasLoadedPlaces) {
      updatePlaces();
    }
  });
  retryButton.addEventListener("click", loadPlaces);
  loadPlaces();
})();
