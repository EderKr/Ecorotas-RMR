const sources = {
    region: 'https://cf.pe.gov.br/observatorio/mapas/regioes/regioes-metropolitanas',
    terminals: 'https://www.granderecife.pe.gov.br/transporte/sistema-estrutural-integrado/terminais/',
    metro: 'https://www.gov.br/cbtu/pt-br/acesso-a-informacao/acoes-e-programas-1/copy_of_CARTA_AO_CIDADO_DIGITAL__Verso_311.pdf#page=23'
};

// Display coordinates for points routed by address. The route provider still resolves the address.
const mapCoordinates = {
    ti_abreu: [-7.92192, -34.89531, 'way/647459584'],
    centro_aracoiaba: [-7.7857, -35.0899, 'node/3428985386'],
    ti_cabo: [-8.28492, -35.03251, 'way/683614635'],
    est_camaragibe: [-8.02463, -34.99533, 'node/5279927406'],
    ti_igarassu: [-7.83289, -34.91196, 'way/540826081'],
    centro_itamaraca: [-7.74594, -34.82405, 'node/5438871291'],
    centro_ipojuca: [-8.3981, -35.0611, 'node/415522127'],
    centro_itapissuma: [-7.768, -34.8971, 'node/415521421'],
    est_prazeres: [-8.1611, -34.92677, 'node/5280081370'],
    centro_moreno: [-8.1186, -35.10244, 'way/490748948'],
    ti_rio_doce: [-7.96075, -34.8511, 'way/681001020'],
    ti_pelopidas: [-7.94631, -34.87792, 'node/5512877739'],
    ti_central: [-8.06848, -34.88436, 'way/629225681'],
    ti_aeroporto: [-8.13409, -34.91504, 'way/633417133'],
    centro_sao_lourenco: [-7.996, -35.0393, 'node/415522140']
};

const points = [
    ['ti_abreu', 'Terminal Integrado Abreu e Lima', 'Abreu e Lima', 'terminal'],
    ['centro_aracoiaba', 'Centro', 'Araçoiaba', 'reference'],
    ['ti_cabo', 'Terminal Integrado Cabo', 'Cabo de Santo Agostinho', 'terminal'],
    ['est_camaragibe', 'Estação Camaragibe', 'Camaragibe', 'metro'],
    ['ti_igarassu', 'Terminal Integrado Igarassu', 'Igarassu', 'terminal'],
    ['centro_itamaraca', 'Centro', 'Ilha de Itamaracá', 'reference'],
    ['centro_ipojuca', 'Centro', 'Ipojuca', 'reference'],
    ['centro_itapissuma', 'Centro', 'Itapissuma', 'reference'],
    ['piedade_jaboatao', 'Igrejinha de Piedade', 'Jaboatão dos Guararapes', 'reference', -8.1691, -34.9161],
    ['est_prazeres', 'Estação Prazeres', 'Jaboatão dos Guararapes', 'metro'],
    ['centro_moreno', 'Centro', 'Moreno', 'reference'],
    ['se_olinda', 'Igreja da Sé', 'Olinda', 'reference', -8.0142, -34.8491],
    ['ti_rio_doce', 'Terminal Integrado Rio Doce', 'Olinda', 'terminal'],
    ['ti_pelopidas', 'Terminal Integrado Pelópidas Silveira', 'Paulista', 'terminal'],
    ['ti_central', 'Terminal Integrado Recife', 'Recife', 'terminal'],
    ['est_recife', 'Estação Recife', 'Recife', 'metro', -8.0672, -34.8815],
    ['est_joana', 'Estação Joana Bezerra', 'Recife', 'metro', -8.0722, -34.8942],
    ['ti_aeroporto', 'Terminal Integrado Aeroporto', 'Recife', 'terminal'],
    ['centro_sao_lourenco', 'Centro', 'São Lourenço da Mata', 'reference']
].map(([id, name, municipality, type, lat, lng]) => {
    const [mapLat, mapLng, osmFeature] = mapCoordinates[id] ?? [lat, lng];
    return {
        id, name, municipality, type,
        source: type === 'terminal' ? sources.terminals : sources[type] || sources.region,
        mapPosition: { lat: mapLat, lng: mapLng },
        ...(osmFeature ? { mapSource: `https://www.openstreetmap.org/${osmFeature}` } : {}),
        ...(lat !== undefined ? { lat, lng } : { address: `${name}, ${municipality}, PE, Brasil` })
    };
});

const stations = [
    'Afogados', 'Aeroporto', 'Alto do Céu', 'Antônio Falcão', 'Barro', 'Cajueiro Seco',
    'Camaragibe', 'Cavaleiro', 'Coqueiral', 'Cosme e Damião', 'Curado', 'Engenho Velho',
    'Floriano', 'Imbiribeira', 'Ipiranga', 'Jaboatão', 'Joana Bezerra', 'Largo da Paz',
    'Mangueira', 'Monte dos Guararapes', 'Porta Larga', 'Prazeres', 'Recife', 'Rodoviária',
    'Santa Luzia', 'Shopping', 'Tancredo Neves', 'Tejipió', 'Werneck'
];

function normalize(value) {
    return String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        .toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

function stationId(name) {
    return normalize(name)
        .replace(/^(?:(?:terminal integrado|terminal|estacao|metro|ti|de|do|da) )+/, '')
        .replace(/ (?:metro|estacao)$/, '').replace(/ /g, '-');
}

module.exports = {
    points,
    stations: stations.map(name => ({ id: stationId(name), name, source: sources.metro })),
    normalize,
    stationId
};
