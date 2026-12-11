const byId = id => document.getElementById(id);
const pointById = new Map();
const stationById = new Map();
const money = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const localTime = new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Recife'
});
const profiles = {
    eco: [0.1, 0.2, 1.5, 3],
    bike: [1, 1.5, 0, 3],
    economica: [0.3, 0.5, 3, 0.5],
    rapida: [0.5, 3, 0.5, 0.2]
};
const weightNames = ['distancia', 'tempo', 'custo', 'co2'];
const fareLabels = {
    boardings: 'Estimativa por embarque',
    withoutIntegration: 'Estimativa sem desconto de integração',
    vemIntegration: 'Estimativa com integração VEM',
    provider: 'Estimativa do provedor de rotas'
};
const modeLabels = { TRANSIT: 'Transporte público', BICYCLE: 'Bicicleta', DRIVE: 'Carro' };
let map;
let markers = [];
let currentPolyline;
let reportMarker;
let pickingOnMap = false;
let candidates = [];
let routeRequest = 0;
let reportRequest = 0;

async function request(url, data, method = 'POST') {
    const response = await fetch(url, data === undefined ? undefined : {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'Não foi possível concluir a solicitação.');
    return result;
}

function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    if (className) node.className = className;
    return node;
}

function setTheme(theme) {
    document.documentElement.dataset.theme = theme;
    byId('theme-toggle').textContent = theme === 'light' ? '☀️' : '🌙';
}

setTheme(localStorage.getItem('theme') || 'light');
byId('theme-toggle').addEventListener('click', () => {
    const theme = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
    setTheme(theme);
    localStorage.setItem('theme', theme);
});

async function loadCatalog() {
    try {
        const { points, stations } = await request('/api/catalog');
        const groups = new Map();
        for (const point of points) {
            pointById.set(point.id, point);
            if (!groups.has(point.municipality)) {
                const group = document.createElement('optgroup');
                group.label = point.municipality;
                groups.set(point.municipality, group);
            }
            const caption = point.name === 'Centro' ? `Centro de ${point.municipality}` : point.name;
            groups.get(point.municipality).append(new Option(caption, point.id));
        }
        for (const [id, initial] of [['origem', 'se_olinda'], ['destino', 'piedade_jaboatao']]) {
            const select = byId(id);
            select.replaceChildren(...Array.from(groups.values(), group => group.cloneNode(true)));
            select.value = initial;
            select.disabled = false;
        }
        byId('report-station').add(new Option('Selecione a estação', ''));
        for (const station of stations) {
            stationById.set(station.id, station);
            byId('report-station').add(new Option(station.name, station.id));
        }
        byId('btn-calcular').disabled = false;
        byId('report-submit').disabled = false;
        updateReportFields();
        updateMarkers();
    } catch {
        byId('route-status').textContent = 'Não foi possível carregar os pontos. Recarregue a página para tentar novamente.';
    }
}

async function loadMap() {
    try {
        const { key } = await request('/api/maps-key');
        if (!key || key === 'SUA_CHAVE_AQUI') return;
        window.initMap = () => {
            map = new google.maps.Map(byId('map'), {
                zoom: 12, center: { lat: -8.09, lng: -34.885 }
            });
            byId('report-use-map').disabled = false;
            map.addListener('click', event => {
                if (!pickingOnMap) return;
                pickingOnMap = false;
                setReportLocation(event.latLng.lat(), event.latLng.lng());
                byId('report-location').focus();
            });
            updateMarkers();
            const selected = candidates[Number(byId('route-choice').value)];
            if (selected) drawRoute(selected);
        };
        const script = document.createElement('script');
        script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}&libraries=geometry&loading=async&callback=initMap`;
        script.async = true;
        document.head.append(script);
    } catch (error) {
        console.warn('Mapa indisponível.', error);
    }
}

function updateMarkers() {
    if (!map) return;
    markers.forEach(marker => marker.setMap(null));
    const points = ['origem', 'destino'].map(id => ({ id, point: pointById.get(byId(id).value) }))
        .filter(({ point }) => Number.isFinite(point?.mapPosition?.lat) && Number.isFinite(point.mapPosition.lng));
    const bounds = new google.maps.LatLngBounds();
    markers = points.map(({ id, point }) => {
        const position = point.mapPosition;
        bounds.extend(position);
        return new google.maps.Marker({
            position,
            map,
            title: `${point.name} (${point.municipality})`,
            icon: {
                path: 'M 0 0 C -3 -5 -10 -12 -10 -20 A 10 10 0 0 1 10 -20 C 10 -12 3 -5 0 0 Z',
                fillColor: id === 'origem' ? '#1565c0' : '#d93025',
                fillOpacity: 1,
                strokeColor: '#000000',
                strokeWeight: 1,
                anchor: new google.maps.Point(0, 0)
            }
        });
    });
    if (points.length > 1) map.fitBounds(bounds);
    else if (points.length === 1) {
        map.setCenter(points[0].point.mapPosition);
        map.setZoom(13);
    }
}

function updateProfile(profile) {
    const weights = profiles[profile];
    weightNames.forEach((name, index) => {
        const input = byId(`prioridade-${name}`);
        input.disabled = Boolean(weights);
        if (weights) input.value = weights[index];
        byId(`val-${name}`).textContent = Number(input.value).toFixed(1);
    });
    byId('payment').disabled = profile === 'bike' || profile === 'rapida';
}

function measure(route, mode) {
    const distance = route.distanceMeters / 1000;
    const duration = Number.parseFloat(route.duration) / 60;
    if (!Number.isFinite(distance) || !Number.isFinite(duration)) return null;
    return {
        route, mode, distance, duration, fare: route.fare,
        co2: mode === 'DRIVE' ? Math.round(distance * 120) : 0
    };
}

function compareRoutes(profile, weights) {
    return (a, b) => {
        const knownA = Number.isFinite(a.fare.amountCents);
        const knownB = Number.isFinite(b.fare.amountCents);
        if (profile === 'economica' || profile === 'personalizada' && weights[2] > 0) {
            if (knownA !== knownB) return Number(knownB) - Number(knownA);
            if (profile === 'economica') {
                return (knownA ? a.fare.amountCents - b.fare.amountCents : 0) || a.duration - b.duration;
            }
        }
        const score = item => weights[0] * item.distance + weights[1] * item.duration +
            weights[2] * ((item.fare.amountCents ?? 0) / 100) + weights[3] * (item.co2 / 100);
        return profile === 'personalizada' ? score(a) - score(b) : 0;
    };
}

function clearRoute() {
    routeRequest++;
    candidates = [];
    currentPolyline?.setMap(null);
    byId('route-alternatives').hidden = true;
    byId('accessibility-summary').hidden = true;
    byId('fare-status').textContent = '';
    byId('res-tempo').textContent = '-- min';
    byId('res-custo').textContent = 'R$ --';
    byId('res-distancia').textContent = '-- km';
    byId('res-co2').textContent = '-- g';
    byId('res-impacto').textContent = '0 g';
    byId('itinerario-conteudo').replaceChildren(element('p', 'Calcule a rota para ver o itinerário.', 'itinerary-empty'));
    byId('route-status').textContent = '';
    byId('btn-calcular').disabled = !pointById.size;
}

async function calculateRoute() {
    clearRoute();
    const originId = byId('origem').value;
    const destinationId = byId('destino').value;
    if (originId === destinationId) {
        byId('route-status').textContent = 'Escolha uma origem e um destino diferentes.';
        byId('destino').focus();
        return;
    }
    const profile = document.querySelector('input[name="perfil"]:checked').value;
    const modes = {
        personalizada: ['TRANSIT', 'DRIVE', 'BICYCLE'], bike: ['BICYCLE'], rapida: ['DRIVE']
    }[profile] ?? ['TRANSIT'];
    const weights = weightNames.map(name => Number(byId(`prioridade-${name}`).value));
    const payment = byId('payment').value;
    const attempt = routeRequest;
    byId('btn-calcular').disabled = true;
    byId('route-status').textContent = 'Buscando itinerários…';
    const results = await Promise.allSettled(modes.map(async travelMode => {
        const { routes } = await request('/api/route', { originId, destinationId, travelMode, payment });
        return routes.map(route => measure(route, travelMode)).filter(Boolean);
    }));
    if (attempt !== routeRequest) return;
    byId('btn-calcular').disabled = false;
    const failed = results.some(result => result.status === 'rejected');
    candidates = results.flatMap(result => result.status === 'fulfilled' ? result.value : []);
    if (!candidates.length) {
        byId('route-status').textContent = failed ? 'O serviço de rotas está indisponível. Tente novamente.' :
            'Sem itinerário disponível para estes pontos e este perfil.';
        return;
    }
    candidates.sort(compareRoutes(profile, weights));
    showChoices(0);
    byId('route-status').textContent = failed ? 'Rota exibida. Alguns modos de transporte ficaram indisponíveis.' : 'Rota exibida.';
    showRoute(candidates[0]);
}

function showChoices(selected) {
    byId('route-choice').replaceChildren(...candidates.map((item, index) => {
        const count = countAlerts(item.route);
        const cost = item.fare.amountCents === null ? 'tarifa indisponível' : money.format(item.fare.amountCents / 100);
        const alerts = count ? ` · ${count} ${count === 1 ? 'alerta' : 'alertas'}` : '';
        return new Option(`${modeLabels[item.mode]} · ${Math.round(item.duration)} min · ${cost}${alerts}`, index);
    }));
    byId('route-choice').value = selected;
    byId('route-alternatives').hidden = candidates.length < 2;
}

function drawRoute({ route, mode }) {
    if (!map || !route.polyline?.encodedPolyline) return;
    currentPolyline?.setMap(null);
    const path = google.maps.geometry.encoding.decodePath(route.polyline.encodedPolyline);
    if (!path.length) return;
    const colors = { TRANSIT: '#2e7d32', DRIVE: '#1565c0', BICYCLE: '#00838f' };
    currentPolyline = new google.maps.Polyline({ path, map, strokeWeight: 6, strokeColor: colors[mode] });
    const bounds = new google.maps.LatLngBounds();
    path.forEach(point => bounds.extend(point));
    map.fitBounds(bounds);
}

function countAlerts(route) {
    return new Set(route.alerts.map(alert => alert.id)).size;
}

function showRoute(candidate) {
    const { route, distance, duration, fare, co2, mode } = candidate;
    drawRoute(candidate);
    byId('res-tempo').textContent = `${Math.round(duration)} min`;
    byId('res-distancia').textContent = `${distance.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} km`;
    byId('res-custo').textContent = fare.amountCents === null ? 'Indisponível' : money.format(fare.amountCents / 100);
    byId('fare-status').textContent = fareLabels[fare.basis] || (fare.status === 'estimated' ? 'Valor estimado' : '');
    byId('res-co2').textContent = `${co2} g`;
    byId('res-impacto').textContent = `${Math.max(0, Math.round(distance * 120) - co2)} g`;
    const count = countAlerts(route);
    const summary = byId('accessibility-summary');
    summary.hidden = mode !== 'TRANSIT';
    summary.textContent = count ? `${count} ${count === 1 ? 'ocorrência no itinerário' : 'ocorrências no itinerário'}. Confira os trechos afetados.` :
        'Nenhum relato encontrado neste itinerário. A acessibilidade do percurso ainda precisa ser verificada.';
    const steps = (route.legs ?? []).flatMap(leg => leg.steps ?? []);
    byId('itinerario-conteudo').replaceChildren(...steps.map((step, index) =>
        itineraryStep(step, route.alerts.filter(alert => alert.stepIndex === index))));
}

function itineraryStep(step, alerts) {
    const line = step.transitDetails?.transitLine;
    const stops = step.transitDetails?.stopDetails;
    const metro = ['SUBWAY', 'METRO'].includes(line?.vehicle?.type);
    const labels = { WALK: ['walk', '🚶', 'Caminhada'], BICYCLE: ['bike', '🚲', 'Bicicleta'], DRIVE: ['app', '🚗', 'Carro'] };
    const [className, icon, label] = step.travelMode === 'TRANSIT' ?
        (metro ? ['metro', '🚇', 'Metrô'] : ['bus', '🚌', 'Ônibus']) :
        labels[step.travelMode] ?? ['walk', '•', 'Deslocamento'];
    const title = line ? `${label} · ${line.nameShort || line.name || 'Linha sem identificação'}` :
        step.navigationInstruction?.instructions || label;
    const iconNode = element('div', icon, `step-icon ${className}`);
    iconNode.setAttribute('aria-hidden', 'true');
    const details = element('div', '', 'step-details');
    details.append(element('div', title, 'step-title'));
    if (stops?.departureStop?.name) details.append(element('div', `Embarque em ${stops.departureStop.name}`, 'step-meta'));
    if (stops?.arrivalStop?.name) details.append(element('div', `Desembarque em ${stops.arrivalStop.name}`, 'step-meta'));
    const metrics = [];
    if (step.distanceMeters) metrics.push(`${step.distanceMeters} m`);
    if (step.staticDuration) metrics.push(`${Math.round(Number.parseFloat(step.staticDuration) / 60)} min`);
    if (metrics.length) details.append(element('div', metrics.join(' · '), 'step-meta'));
    for (const alert of alerts) {
        const notice = element('div', '', 'route-alert');
        notice.append(element('strong', reportTitle(alert)), element('div', reportObservation(alert), 'sub'));
        details.append(notice);
    }
    const item = element('div', '', 'itinerary-step');
    item.append(iconNode, details);
    return item;
}

function updateReportFields() {
    const elevator = byId('report-type').value === 'elevator';
    byId('report-station-group').hidden = !elevator;
    byId('report-station').disabled = !elevator || !stationById.size;
    byId('report-coordinates').hidden = elevator;
    byId('report-coordinates').disabled = elevator;
    byId('report-location-label').textContent = elevator ? 'Acesso ou plataforma afetada' : 'Local e lado da calçada';
    if (elevator) {
        pickingOnMap = false;
        reportMarker?.setMap(null);
    }
}

function setReportLocation(lat, lng) {
    const form = byId('report-form');
    form.elements.lat.value = lat.toFixed(6);
    form.elements.lng.value = lng.toFixed(6);
    if (map) {
        reportMarker?.setMap(null);
        reportMarker = new google.maps.Marker({ position: { lat, lng }, map, title: 'Local da ocorrência' });
    }
    byId('report-status').textContent = 'Local marcado. Descreva onde está o obstáculo.';
}

function reportTitle(report) {
    if (report.type === 'elevator') {
        const station = report.stationName || stationById.get(report.station)?.name || report.station;
        return `Elevador fora de serviço · ${station} · ${report.location}`;
    }
    return `Possível obstáculo em calçada · ${report.location}`;
}

function reportObservation(report) {
    const time = localTime.format(new Date(report.lastObservedAt));
    return report.status === 'confirmed' ? `Confirmado pela comunidade em ${time}` : `Relato da comunidade em ${time}`;
}

function reportButton(report, action, caption) {
    const button = element('button', caption, 'secondary-btn');
    button.type = 'button';
    button.addEventListener('click', async () => {
        button.disabled = true;
        try {
            await request(`/api/accessibility/reports/${report.id}`, { action }, 'PATCH');
            byId('report-status').textContent = action === 'resolve' ? 'Ocorrência marcada como resolvida.' : 'Ocorrência confirmada.';
            await loadReports(report.id);
        } catch (error) {
            byId('report-status').textContent = error.message;
            button.disabled = false;
        }
    });
    return button;
}

async function loadReports(focusId) {
    const attempt = ++reportRequest;
    try {
        const reports = await request('/api/accessibility/reports');
        if (attempt !== reportRequest) return;
        const active = new Map(reports.map(report => [report.id, report]));
        const selected = Number(byId('route-choice').value);
        if (candidates[selected]) {
            for (const candidate of candidates) {
                candidate.route.alerts = candidate.route.alerts
                    .filter(alert => active.has(alert.id)).map(alert => ({ ...alert, ...active.get(alert.id) }));
            }
            showChoices(selected);
            showRoute(candidates[selected]);
        }
        const rows = reports.reverse().map(report => {
            const row = element('li', '', 'report-row');
            row.dataset.id = report.id;
            const actions = element('div', '', 'report-location-actions');
            actions.append(reportButton(report, 'confirm', 'Ainda está assim'), reportButton(report, 'resolve', 'Marcar como resolvido'));
            row.append(element('strong', reportTitle(report)), element('div', reportObservation(report), 'sub'), actions);
            return row;
        });
        byId('report-list').replaceChildren(...rows);
        byId('report-list-status').textContent = rows.length ? '' : 'Nenhum relato ativo.';
        if (focusId) (rows.find(row => row.dataset.id === focusId)?.querySelector('button') || byId('report-refresh')).focus();
    } catch {
        if (attempt === reportRequest) byId('report-list-status').textContent = 'Não foi possível carregar os relatos.';
    }
}

byId('report-form').addEventListener('submit', async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const { type, station, lat, lng, location } = Object.fromEntries(new FormData(form));
    byId('report-submit').disabled = true;
    try {
        const body = type === 'elevator' ? { type, station, location } :
            { type, lat: Number(lat), lng: Number(lng), location };
        await request('/api/accessibility/reports', body);
        form.reset();
        updateReportFields();
        byId('report-status').textContent = candidates.length ?
            'Relato publicado. Calcule a rota novamente para verificar se o trecho foi afetado.' : 'Relato publicado.';
        await loadReports();
    } catch (error) {
        byId('report-status').textContent = error.message;
    } finally {
        byId('report-submit').disabled = false;
    }
});

byId('report-type').addEventListener('change', updateReportFields);
byId('report-refresh').addEventListener('click', () => loadReports());
byId('report-use-location').addEventListener('click', () => {
    const unavailable = () => {
        byId('report-status').textContent = 'Localização indisponível. Você pode indicar o ponto no mapa ou pelas coordenadas.';
    };
    if (!navigator.geolocation) return unavailable();
    pickingOnMap = false;
    navigator.geolocation.getCurrentPosition(
        ({ coords }) => setReportLocation(coords.latitude, coords.longitude), unavailable, { timeout: 8000 }
    );
});
byId('report-use-map').addEventListener('click', () => {
    pickingOnMap = true;
    byId('report-status').textContent = 'Selecione o ponto da ocorrência no mapa.';
    byId('map').scrollIntoView({ block: 'center' });
});

for (const id of ['origem', 'destino', 'payment']) byId(id).addEventListener('change', () => {
    clearRoute();
    if (id !== 'payment') updateMarkers();
});
document.querySelectorAll('input[name="perfil"]').forEach(input => input.addEventListener('change', () => {
    updateProfile(input.value);
    clearRoute();
}));
for (const name of weightNames) {
    byId(`prioridade-${name}`).addEventListener('input', event => {
        byId(`val-${name}`).textContent = Number(event.target.value).toFixed(1);
        clearRoute();
    });
}
byId('btn-calcular').addEventListener('click', calculateRoute);
byId('route-choice').addEventListener('change', event => showRoute(candidates[Number(event.target.value)]));

updateProfile(document.querySelector('input[name="perfil"]:checked').value);
loadCatalog().then(() => loadReports());
loadMap();
