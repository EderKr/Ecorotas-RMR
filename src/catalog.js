const sources = {
    region: 'https://cf.pe.gov.br/observatorio/mapas/regioes/regioes-metropolitanas',
    terminals: 'https://www.granderecife.pe.gov.br/transporte/sistema-estrutural-integrado/terminais/',
    metro: 'https://www.gov.br/cbtu/pt-br/acesso-a-informacao/acoes-e-programas-1/copy_of_CARTA_AO_CIDADO_DIGITAL__Verso_311.pdf#page=23'
};

const points = [
    ['ti_abreu', 'Terminal Integrado Abreu e Lima', 'Abreu e Lima', 'terminal', -7.92192, -34.89531,
        { osmFeature: 'way/647459584', routeByAddress: true }],
    ['centro_aracoiaba', 'Centro', 'Araçoiaba', 'reference', -7.7857, -35.0899,
        { osmFeature: 'node/3428985386', routeByAddress: true }],
    ['ti_cabo', 'Terminal Integrado Cabo', 'Cabo de Santo Agostinho', 'terminal', -8.28492, -35.03251,
        { osmFeature: 'way/683614635', routeByAddress: true }],
    ['est_camaragibe', 'Estação Camaragibe', 'Camaragibe', 'metro', -8.02463, -34.99533,
        { osmFeature: 'node/5279927406', routeByAddress: true }],
    ['ti_igarassu', 'Terminal Integrado Igarassu', 'Igarassu', 'terminal', -7.83289, -34.91196,
        { osmFeature: 'way/540826081', routeByAddress: true }],
    ['centro_itamaraca', 'Centro', 'Ilha de Itamaracá', 'reference', -7.74594, -34.82405,
        { osmFeature: 'node/5438871291', routeByAddress: true }],
    ['centro_ipojuca', 'Centro', 'Ipojuca', 'reference', -8.3981, -35.0611,
        { osmFeature: 'node/415522127', routeByAddress: true }],
    ['centro_itapissuma', 'Centro', 'Itapissuma', 'reference', -7.768, -34.8971,
        { osmFeature: 'node/415521421', routeByAddress: true }],
    ['piedade_jaboatao', 'Igrejinha de Piedade', 'Jaboatão dos Guararapes', 'reference', -8.1691, -34.9161],
    ['est_prazeres', 'Estação Prazeres', 'Jaboatão dos Guararapes', 'metro', -8.1611, -34.92677,
        { osmFeature: 'node/5280081370', routeByAddress: true }],
    ['centro_moreno', 'Centro', 'Moreno', 'reference', -8.1186, -35.10244,
        { osmFeature: 'way/490748948', routeByAddress: true }],
    ['se_olinda', 'Igreja da Sé', 'Olinda', 'reference', -8.0142, -34.8491],
    ['ti_rio_doce', 'Terminal Integrado Rio Doce', 'Olinda', 'terminal', -7.96075, -34.8511,
        { osmFeature: 'way/681001020', routeByAddress: true }],
    ['ti_pelopidas', 'Terminal Integrado Pelópidas Silveira', 'Paulista', 'terminal', -7.94631, -34.87792,
        { osmFeature: 'node/5512877739', routeByAddress: true }],
    ['ti_central', 'Terminal Integrado Recife', 'Recife', 'terminal', -8.06848, -34.88436,
        { osmFeature: 'way/629225681', routeByAddress: true }],
    ['est_recife', 'Estação Recife', 'Recife', 'metro', -8.0672, -34.8815],
    ['est_joana', 'Estação Joana Bezerra', 'Recife', 'metro', -8.0722, -34.8942],
    ['ti_aeroporto', 'Terminal Integrado Aeroporto', 'Recife', 'terminal', -8.13409, -34.91504,
        { osmFeature: 'way/633417133', routeByAddress: true }],
    ['centro_sao_lourenco', 'Centro', 'São Lourenço da Mata', 'reference', -7.996, -35.0393,
        { osmFeature: 'node/415522140', routeByAddress: true }]
].map(([id, name, municipality, type, lat, lng, { osmFeature, routeByAddress } = {}]) => ({
    id, name, municipality, type,
    source: type === 'terminal' ? sources.terminals : sources[type] || sources.region,
    mapPosition: { lat, lng },
    ...(osmFeature ? { mapSource: `https://www.openstreetmap.org/${osmFeature}` } : {}),
    ...(routeByAddress ? { address: `${name}, ${municipality}, PE, Brasil` } : { lat, lng })
}));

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
