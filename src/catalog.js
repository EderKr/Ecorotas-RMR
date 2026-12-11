const sources = {
    region: 'https://cf.pe.gov.br/observatorio/mapas/regioes/regioes-metropolitanas',
    terminals: 'https://www.granderecife.pe.gov.br/transporte/sistema-estrutural-integrado/terminais/',
    metro: 'https://www.gov.br/cbtu/pt-br/acesso-a-informacao/acoes-e-programas-1/copy_of_CARTA_AO_CIDADO_DIGITAL__Verso_311.pdf#page=23'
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
].map(([id, name, municipality, type, lat, lng]) => ({
    id, name, municipality, type,
    source: type === 'terminal' ? sources.terminals : sources[type] || sources.region,
    ...(lat !== undefined ? { lat, lng } : { address: `${name}, ${municipality}, PE, Brasil` })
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