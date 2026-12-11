function waypoint(point) {
    if (point.address) return { address: point.address };
    return { location: { latLng: { latitude: point.lat, longitude: point.lng } } };
}

async function calculateRoute({ origin, destination, travelMode }) {
    const url = 'https://routes.googleapis.com/directions/v2:computeRoutes';
    const requestBody = {
        origin: waypoint(origin),
        destination: waypoint(destination),
        travelMode: travelMode,
        computeAlternativeRoutes: travelMode === 'TRANSIT',
        languageCode: "pt-BR",
        units: "METRIC"
    };

    const response = await fetch(url, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'X-Goog-Api-Key': process.env.GOOGLE_API_KEY,
            'X-Goog-FieldMask': 'routes.duration,routes.distanceMeters,routes.polyline.encodedPolyline,routes.legs' +
                (travelMode === 'TRANSIT' ? ',routes.travelAdvisory.transitFare' : '')
        },
        body: JSON.stringify(requestBody),
        signal: AbortSignal.timeout(12000)
    });

    if (!response.ok) {
        throw new Error('Falha ao calcular rota com Google Routes API');
    }

    return await response.json();
}

module.exports = { calculateRoute };