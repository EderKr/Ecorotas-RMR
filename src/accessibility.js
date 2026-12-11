const { randomUUID } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { normalize, stationId, stations } = require('./catalog');
const { stepsOf } = require('./fares');

const stationById = new Map(stations.map(station => [station.id, station]));
const reportLifetime = { elevator: 2 * 86400000, sidewalk: 7 * 86400000 };

function requestError(message, status = 400) {
    return Object.assign(new Error(message), { status });
}

function coordinatesInRegion(lat, lng) {
    return Number.isFinite(lat) && lat >= -8.65 && lat <= -7.65 &&
        Number.isFinite(lng) && lng >= -35.45 && lng <= -34.75;
}

function validateReport(body) {
    const { type, location, station, lat, lng } = body ?? {};
    if (typeof location !== 'string' || !location.trim() || location.length > 160) {
        throw requestError('Informe o local ou o acesso afetado em até 160 caracteres.');
    }
    if (type === 'elevator' && stationById.has(station)) {
        return { type, station, location: location.trim() };
    }
    if (type === 'sidewalk' && coordinatesInRegion(lat, lng)) {
        return { type, lat, lng, location: location.trim() };
    }
    throw requestError('Selecione uma estação ou indique um ponto na região metropolitana.');
}

function reportStatus(report, now) {
    if (report.resolvedAt) return 'resolved';
    if (now - Date.parse(report.lastObservedAt) >= reportLifetime[report.type]) return 'expired';
    return report.confirmed ? 'confirmed' : 'reported';
}

function createReportStore(file) {
    function read(now) {
        try {
            return JSON.parse(fs.readFileSync(file, 'utf8')).map(report => ({
                ...report, status: reportStatus(report, now)
            }));
        } catch (error) {
            if (error.code === 'ENOENT') return [];
            throw error;
        }
    }

    function save(reports) {
        fs.mkdirSync(path.dirname(file), { recursive: true });
        const tempFile = `${file}.tmp`;
        fs.writeFileSync(tempFile, JSON.stringify(reports), 'utf8');
        fs.renameSync(tempFile, file);
    }

    return {
        active(now = Date.now()) {
            return read(now).filter(report => ['reported', 'confirmed'].includes(report.status));
        },
        create(body, now = Date.now()) {
            const input = validateReport(body);
            const active = this.active(now);
            const exists = active.some(report => report.type === input.type &&
                normalize(report.location) === normalize(input.location) &&
                (input.type === 'elevator' ? report.station === input.station :
                    withinSegment(input, report, report, 15)));
            if (exists) throw requestError('Já existe um relato ativo nesse local. Você pode confirmá-lo.', 409);
            const timestamp = new Date(now).toISOString();
            const report = {
                ...input, id: randomUUID(), source: 'community',
                createdAt: timestamp, lastObservedAt: timestamp, status: 'reported'
            };
            save([...active, report]);
            return report;
        },
        update(id, action, now = Date.now()) {
            if (!['confirm', 'resolve'].includes(action)) throw requestError('Ação inválida.');
            const active = this.active(now);
            const report = active.find(item => item.id === id);
            if (!report) throw requestError('Este relato já saiu da lista de ocorrências ativas.', 404);
            const timestamp = new Date(now).toISOString();
            if (action === 'resolve') {
                report.resolvedAt = timestamp;
                report.status = 'resolved';
            } else {
                report.lastObservedAt = timestamp;
                report.confirmed = true;
                report.status = 'confirmed';
            }
            save(active);
            return report;
        }
    };
}

function decodePolyline(encoded = '') {
    let index = 0;
    let lat = 0;
    let lng = 0;
    function delta() {
        let value = 0;
        let shift = 0;
        while (index < encoded.length && shift < 30) {
            const chunk = encoded.charCodeAt(index++) - 63;
            if (chunk < 0 || chunk > 63) break;
            value |= (chunk & 31) << shift;
            if (chunk < 32) return value & 1 ? ~(value >> 1) : value >> 1;
            shift += 5;
        }
        return NaN;
    }

    const points = [];
    while (index < encoded.length) {
        lat += delta();
        lng += delta();
        if (!Number.isFinite(lat + lng)) return [];
        points.push({ lat: lat / 1e5, lng: lng / 1e5 });
    }
    return points;
}

function withinSegment(point, from, to, meters) {
    const lngScale = 111320 * Math.cos(point.lat * Math.PI / 180);
    const x = (point.lng - from.lng) * lngScale;
    const y = (point.lat - from.lat) * 111320;
    const dx = (to.lng - from.lng) * lngScale;
    const dy = (to.lat - from.lat) * 111320;
    const lengthSquared = dx ** 2 + dy ** 2;
    const fraction = lengthSquared ? Math.max(0, Math.min(1, (x * dx + y * dy) / lengthSquared)) : 0;
    return Math.hypot(x - fraction * dx, y - fraction * dy) <= meters;
}

function routeAlerts(route, reports) {
    const alerts = [];
    stepsOf(route).forEach((step, stepIndex) => {
        const transit = step.transitDetails;
        if (step.travelMode === 'TRANSIT' && ['SUBWAY', 'METRO'].includes(transit?.transitLine?.vehicle?.type)) {
            const stops = transit.stopDetails;
            const stationIds = [stops?.departureStop, stops?.arrivalStop].map(stop => stationId(stop?.name));
            for (const report of reports) {
                if (report.type === 'elevator' && stationIds.includes(report.station)) {
                    alerts.push({ ...report, stepIndex, stationName: stationById.get(report.station)?.name });
                }
            }
        }
        if (step.travelMode === 'WALK') {
            const points = decodePolyline(step.polyline?.encodedPolyline);
            for (const report of reports) {
                if (report.type === 'sidewalk' && points.some((point, index) =>
                    index > 0 && withinSegment(report, points[index - 1], point, 25))) {
                    alerts.push({ ...report, stepIndex });
                }
            }
        }
    });
    return alerts;
}

module.exports = { coordinatesInRegion, createReportStore, routeAlerts, requestError };