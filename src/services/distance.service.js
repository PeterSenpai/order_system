const { config } = require("../config");
const { AppError } = require("../errors");

const ROUTES_URL = "https://routes.googleapis.com/directions/v2:computeRoutes";
const REQUEST_TIMEOUT_MS = 5000;
const FAKE_DISTANCE_METERS = 1000;

const toWaypoint = ({ lat, lng }) => ({
    location: {
        latLng: { latitude: Number(lat), longitude: Number(lng) },
    },
});

const requestRoute = async (origin, destination) => {
    const response = await fetch(ROUTES_URL, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "X-Goog-Api-Key": config.googleMapsApiKey,
            // Required by the API: return only the distance.
            "X-Goog-FieldMask": "routes.distanceMeters",
        },
        body: JSON.stringify({
            origin: toWaypoint(origin),
            destination: toWaypoint(destination),
            travelMode: "DRIVE",
        }),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });

    if (!response.ok) {
        const body = await response.text();
        throw new Error(`Google responded ${response.status}: ${body}`);
    }

    return response.json();
};

const getDistance = async (origin, destination) => {
    // No key: use a fake distance so the API can be tried without Google.
    if (!config.googleMapsApiKey) {
        console.warn(
            `GOOGLE_MAPS_API_KEY is not set, using a fake distance of ${FAKE_DISTANCE_METERS} m`,
        );
        return FAKE_DISTANCE_METERS;
    }

    const startedAt = Date.now();

    let data;
    try {
        data = await requestRoute(origin, destination);
    } catch (error) {
        console.error("Google Routes API request failed:", error);
        throw new AppError(502, "Failed to get distance from Google Maps");
    }

    const elapsed = Date.now() - startedAt;

    // No drivable route: Google answers 200 with no routes at all.
    const route = data.routes && data.routes[0];
    if (!route) {
        console.log(`Google Routes API: no route found (${elapsed} ms)`);
        throw new AppError(
            422,
            "No route found between origin and destination",
        );
    }

    // Google leaves distanceMeters out when it is 0 (same origin and destination).
    const distance = route.distanceMeters || 0;
    console.log(`Google Routes API: ${distance} m (${elapsed} ms)`);

    return distance;
};

module.exports = { getDistance };
