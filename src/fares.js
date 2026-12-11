const { normalize, stationId } = require('./catalog');

const periods = [
    { from: '2026-02-01', values: { single: 450, g: 300 } },
    { from: '2025-01-05', values: { single: 430, g: 290 } },
    { from: '2024-03-03', values: { single: 410, g: 270 } },
    { from: '2022-02-13', values: { a: 410, b: 560, g: 270 } }
];
const optional2026 = {
    '041': 580, '064': 870, '072': 870, '160': 870, '191': 1540,
    '195': 2250, '214': 870, '224': 870, '229': 870, '342': 870
};
const dateInRecife = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Recife' });
const unavailable = { amountCents: null, status: 'unavailable' };

function ringFare(category, date) {
    const period = periods.find(item => date >= item.from);
    if (!period) return null;
    if (period.values.single != null && ['a', 'b'].includes(category)) return period.values.single;
    return period.values[category] ?? null;
}

function stepsOf(route) {
    return (route.legs ?? []).flatMap(leg => leg.steps ?? []);
}

function boarding(step, now) {
    const details = step.transitDetails;
    const line = details?.transitLine;
    const stops = details?.stopDetails;
    const departure = Date.parse(stops?.departureTime);
    const date = dateInRecife.format(new Date(Number.isFinite(departure) ? departure : now));
    const lineCode = [line?.nameShort, line?.name]
        .map(name => String(name ?? '').match(/^\s*(\d{1,4})(?=$|\s|-)/)?.[1])
        .find(Boolean)?.padStart(3, '0');
    const label = normalize([line?.name, line?.nameShort].join(' '));
    const metro = ['SUBWAY', 'METRO'].includes(line?.vehicle?.type);
    const metropolitan = line?.agencies?.some(agency =>
        normalize(agency.name).includes('grande recife') ||
        /^https?:\/\/([a-z0-9-]+\.)?granderecife\.pe\.gov\.br(?:\/|$)/i.test(agency.uri ?? '')
    );
    const category = label.match(/\banel ([abg])\b/)?.[1];
    let cents = null;

    if (metro) cents = 425;
    else if (optional2026[lineCode] != null && date >= '2026-02-01' && (metropolitan || /\b(opcional|porto de galinhas|paiva)\b/.test(label))) {
        cents = optional2026[lineCode];
    } else if (category) cents = ringFare(category, date);
    else if ((metropolitan || lineCode === '065' && /\bprazeres\b/.test(label)) &&
        lineCode && !optional2026[lineCode] && !/\b(opcional|especial|bacurau)\b/.test(label)) {
        cents = ringFare('single', date);
    }

    return {
        cents, metro, lineCode, departure, date,
        from: stationId(stops?.departureStop?.name),
        to: stationId(stops?.arrivalStop?.name)
    };
}

function integratesAtPrazeres(first, second) {
    if (first.date < '2026-07-14' || first.to !== 'prazeres' || second.from !== 'prazeres') return false;
    const minutes = (second.departure - first.departure) / 60000;
    return minutes >= 0 && minutes <= 120 &&
        (first.metro && second.lineCode === '065' || first.lineCode === '065' && second.metro);
}

function transitFare(route, payment, now) {
    const steps = stepsOf(route);
    const rides = steps.filter(step => step.travelMode === 'TRANSIT').map(step => boarding(step, now));
    if (rides.length && rides.every(ride => ride.cents !== null)) {
        // The verified pair covers a two-boarding journey. Other combinations use boarding estimates.
        const integrated = payment === 'vem' && rides.length === 2 && integratesAtPrazeres(...rides);
        const amountCents = integrated ? Math.max(...rides.map(ride => ride.cents)) :
            rides.reduce((total, ride) => total + ride.cents, 0);
        return { amountCents, status: 'estimated', basis: integrated ? 'vemIntegration' :
            payment === 'vem' && rides.length > 1 ? 'withoutIntegration' : 'boardings' };
    }
    if (!rides.length && steps.length && steps.every(step => step.travelMode === 'WALK')) {
        return { amountCents: 0, status: 'calculated' };
    }

    const fare = route.travelAdvisory?.transitFare;
    const cents = Number(fare?.units ?? 0) * 100 + Math.round((fare?.nanos ?? 0) / 1e7);
    if (fare?.currencyCode === 'BRL' && Number.isSafeInteger(cents) && cents >= 0) {
        return { amountCents: cents, status: 'estimated', basis: 'provider' };
    }
    return unavailable;
}

function estimateFare(route, mode, payment, now = Date.now()) {
    if (mode === 'TRANSIT') return transitFare(route, payment, now);
    if (mode === 'DRIVE') {
        if (!Number.isFinite(route.distanceMeters)) return unavailable;
        return { amountCents: 500 + Math.round(route.distanceMeters * 0.18), status: 'estimated' };
    }
    return { amountCents: 0, status: 'calculated' };
}

module.exports = { estimateFare, ringFare, stepsOf };