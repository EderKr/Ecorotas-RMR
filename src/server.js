require('dotenv').config();
const express = require('express');
const path = require('node:path');
const routeService = require('./route-service');
const { points, stations } = require('./catalog');
const { estimateFare } = require('./fares');
const { createReportStore, routeAlerts, requestError } = require('./accessibility');

const pointsById = new Map(points.map(point => [point.id, point]));

function routePoint(id, coordinates) {
    if (id !== undefined) return pointsById.get(id);
    if (Number.isFinite(coordinates?.lat) && Math.abs(coordinates.lat) <= 90 &&
        Number.isFinite(coordinates?.lng) && Math.abs(coordinates.lng) <= 180) return coordinates;
    return undefined;
}

function createApp({
    calculateRoute = routeService.calculateRoute,
    reportFile = process.env.REPORT_FILE || path.join(__dirname, '../data/reports.json')
} = {}) {
    const app = express();
    const reports = createReportStore(reportFile);

    app.use(express.json());
    app.use(express.static(path.join(__dirname, '../public')));
    app.get('/api/maps-key', (req, res) => {
        res.json({ key: process.env.GOOGLE_MAPS_BROWSER_KEY || process.env.GOOGLE_API_KEY });
    });
    app.get('/api/catalog', (req, res) => res.json({ points, stations }));
    app.get('/api/accessibility/reports', (req, res) => {
        res.set('Cache-Control', 'no-store').json(reports.active());
    });
    app.post('/api/accessibility/reports', (req, res) => {
        res.status(201).json(reports.create(req.body));
    });
    app.patch('/api/accessibility/reports/:id', (req, res) => {
        res.json(reports.update(req.params.id, req.body?.action));
    });
    app.post('/api/route', async (req, res, next) => {
        const { originId, destinationId, travelMode, payment = 'cash' } = req.body ?? {};
        const origin = routePoint(originId, req.body?.origin);
        const destination = routePoint(destinationId, req.body?.destination);
        if (!origin || !destination || origin === destination ||
            !['TRANSIT', 'BICYCLE', 'DRIVE'].includes(travelMode) || !['cash', 'vem'].includes(payment)) {
            return next(requestError('Confira a origem, o destino e a forma de pagamento.'));
        }
        try {
            const data = await calculateRoute({
                origin: origin.address && pointsById.has(originId) ? origin : { lat: origin.lat, lng: origin.lng },
                destination: destination.address && pointsById.has(destinationId) ?
                    destination : { lat: destination.lat, lng: destination.lng },
                travelMode
            });
            const active = travelMode === 'TRANSIT' ? reports.active() : [];
            const routes = (data.routes ?? []).map(route => ({
                ...route,
                fare: estimateFare(route, travelMode, payment),
                alerts: routeAlerts(route, active)
            }));
            res.json({ ...data, routes });
        } catch (error) {
            next(error);
        }
    });
    app.use((error, req, res, next) => {
        const status = error.status || 500;
        if (status >= 500) console.error(error.message);
        const message = status >= 500 ? 'O serviço está temporariamente indisponível.' : error.message;
        res.status(status).json({ error: message });
    });
    return app;
}

if (require.main === module) {
    const port = process.env.PORT || 3000;
    createApp().listen(port, () => console.log(`EcoRota RMR em http://localhost:${port}`));
}

module.exports = { createApp };