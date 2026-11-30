"use strict";

const center = { lat: 49.8397, lon: 24.0297 };
const placeTypes = ["hotel", "hostel", "guest_house", "apartment", "motel"];
const placeSelectors = placeTypes
  .flatMap((type) => ["node", "way", "relation"].map((elementType) =>
    `${elementType}["tourism"="${type}"](around:7000,${center.lat},${center.lon});`
  ))
  .join("\n");
const overpassQuery = `
  [out:json][timeout:20];
  (
    ${placeSelectors}
  );
  out center;
`;

module.exports = async function handler(request, response) {
  if (request.method !== "GET") {
    response.setHeader("Allow", "GET");
    return response.status(405).json({ error: "Method not allowed" });
  }

  const url = new URL("https://overpass-api.de/api/interpreter");
  url.searchParams.set("data", overpassQuery);

  try {
    const upstream = await fetch(url, {
      headers: {
        Accept: "application/json",
        "User-Agent": "CozyHomePlacesMap/1.0 (https://cozyhome-cyan.vercel.app/)"
      },
      signal: AbortSignal.timeout(20_000)
    });
    if (!upstream.ok) {
      throw new Error(`OpenStreetMap request failed with status ${upstream.status}`);
    }

    const result = await upstream.json();
    if (!result || !Array.isArray(result.elements)) {
      throw new TypeError("OpenStreetMap response has an invalid format");
    }

    response.setHeader("Cache-Control", "public, s-maxage=3600, stale-while-revalidate=86400");
    return response.status(200).json({ elements: result.elements });
  } catch (error) {
    console.error("OpenStreetMap places proxy failed.", error);
    response.setHeader("Cache-Control", "no-store");
    return response.status(502).json({ error: "Unable to load OpenStreetMap places" });
  }
};
