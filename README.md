# EcoRota RMR - Navegação Multimodal Sustentável

Aplicação **Full-Stack** desenvolvida como projeto acadêmico para a disciplina de Análise, Projeto e Complexidade de Algoritmos (**APCA**), com foco na otimização de rotas multimodais na Região Metropolitana do Recife (RMR) e incentivo ao uso de meios de transporte sustentáveis.

---

## 🌟 Principais Funcionalidades

1. **Arquitetura Full-Stack Segura**: 
   - **Backend (Node.js + Express)**: Gerencia as requisições, protege as credenciais sensíveis e comunica-se de forma segura com os serviços da Google.
   - **Frontend (HTML5, CSS3, JavaScript)**: Interface responsiva. O navegador obtém a chave do mapa em `/api/maps-key`.
2. **Modo Claro / Escuro (Dark/Light Mode)**: 
   - Botão de alternância instantânea no canto superior direito do cabeçalho.
   - Preferência de tema salva automaticamente no navegador (`localStorage`).
3. **Acessibilidade para Idosos (Design Inclusivo)**:
   - Tipografia ampliada (fontes base de 18px a 32px), contraste otimizado em ambos os temas e botões/elementos de toque maiores para facilitar a usabilidade.
4. **Integração com Google Maps Routes API v2**:
   - Traçado real sobre as vias, avenidas, e linhas de transporte da RMR com cálculo preciso de distância e tempo.
   - Decodificação dos passos multimodais (`steps` e `transitDetails`), indicando pontos exatos de embarque, desembarque e baldeações (ônibus, metrô, BRT e caminhada).
5. **Modelagem Ecológica Avançada (Emissão Marginal Zero)**:
   - Considera que o transporte público (ônibus e metrô) possui **emissão marginal nula** para o passageiro (o veículo roda independentemente da presença do usuário), não adicionando $\text{CO}_2$ extra em comparação ao transporte individual.
   - **Opção de Bicicleta**: Modo ativo com custo financeiro zero (`R$ 0,00`) e emissão zero.
   - **Comparativo de Impacto**: Cálculo em tempo real da quantidade em gramas de $\text{CO}_2$ evitada em comparação com um veículo particular a gasolina (~120g $\text{CO}_2$/km).
6. **Perfis de Otimização e Pesos Personalizados**:
   - Alternância entre perfis pré-configurados (*Transporte Público*, *Bicicleta*, *Econômica*, *Mais Rápida*) ou *Personalizada* (com *sliders* interativos para ajustar os pesos de Distância, Tempo, Custo e Pegada de Carbono).

---

## 📂 Estrutura do Projeto

```text
Rotas RMR/
│
├── public/                # Frontend estático
│   ├── css/
│   │   └── styles.css     # Estilos globais e variáveis CSS para Modo Claro/Escuro
│   ├── js/
│   │   └── app.js         # Lógica de interface, eventos, requisições e integração Leaflet/Google
│   └── index.html         # Página principal da aplicação
│
├── src/                   # Backend Node.js
│   ├── route-service.js   # Comunicação via Fetch com a Google Routes API v2
│   └── server.js          # Servidor Express, rotas da API e entrega segura de ativos
│
├── .env.example           # Modelo de variáveis de ambiente
├── .gitignore             # Arquivos ignorados pelo Git (incluindo .env e node_modules)
└── package.json           # Dependências e scripts do projeto
```

---

## ⚙️ Pré-requisitos e Instalação

Certifique-se de ter o **Node.js (versão 18 ou superior)** instalado em sua máquina.

1. Clone o repositório ou extraia a pasta do projeto.
2. Abra o terminal na raiz do projeto e instale as dependências:
   ```bash
   npm install
   ```
3. Crie um arquivo chamado `.env` na raiz do projeto (baseando-se no `.env.example`) e insira a sua chave da Google Cloud:
   ```env
   GOOGLE_API_KEY=sua_chave_aqui_da_google_cloud
   PORT=3000
   ```
   Para o servidor, habilite a **Routes API**. Para o mapa da interface, habilite a **Maps JavaScript API** e configure `GOOGLE_MAPS_BROWSER_KEY` com restrição por domínio. Se essa variável estiver ausente, o navegador recebe `GOOGLE_API_KEY` para compatibilidade com a configuração local anterior.

---

## 🚀 Como Executar

Para iniciar o servidor localmente, execute o comando:

```bash
npm start
```

O servidor será iniciado na porta configurada (padrão `3000`). Abra o seu navegador e acesse:

```text
http://localhost:3000
```

---

## 🔒 Segurança no Controle de Chaves (GitHub Safe)

O projeto foi estruturado seguindo boas práticas de segurança de software:
- Mantenha o arquivo `.env` fora do Git. O endpoint `/api/maps-key` entrega ao navegador a chave de mapa configurada. Use uma chave de navegador separada em instalações compartilhadas para que a chave da Routes API permaneça no servidor.

## Cobertura, tarifas e acessibilidade

- `src/catalog.js` é a fonte dos seletores de origem e destino. Cobre os 14 municípios da RMR. Terminais e estações possuem referências oficiais. Pontos chamados **Centro** são referências municipais resolvidas por endereço na Google Routes API. Todos os pontos têm coordenadas para exibir marcadores antes da consulta, com a fonte cartográfica dos novos pontos indicada no catálogo. A disponibilidade de itinerários depende do provedor e do horário consultado. [Mapa oficial da RMR](https://cf.pe.gov.br/observatorio/mapas/regioes/regioes-metropolitanas) · [© Colaboradores do OpenStreetMap](https://www.openstreetmap.org/copyright)
- `src/fares.js` usa o horário local do Recife e aplica as tarifas conhecidas em centavos. Os anéis A e B são históricos e viraram Bilhete Único em 3 de março de 2024. A tabela prevê Bilhete Único, Anel G e linhas especiais ou opcionais identificadas. O Anel G depende de identificação na resposta do provedor. A estimativa VEM com desconto cobre a conexão linha 065–metrô no TI Prazeres, dentro da janela de duas horas. As demais conexões identificadas usam a soma das passagens, sinalizada como estimativa sem desconto. Se faltarem dados, o app usa a estimativa em reais da Google, quando existir, ou exibe **Indisponível**. O perfil Econômica compara os itinerários de transporte público retornados, priorizando tarifas disponíveis. [Resoluções do CSTM](https://www.granderecife.pe.gov.br/institucional/cstm/resolucoes-cstm/) · [Tabela da ARPE](https://www.arpe.pe.gov.br/tarifas2/transporte) · [Integração temporal](https://www.granderecife.pe.gov.br/servicos/integracao-temporal/) · [TI Prazeres](https://www.granderecife.pe.gov.br/2026/07/14/__trashed-20/)
- Na seção **Ocorrências de acessibilidade**, selecione uma estação para registrar um elevador ou marque a localização de um obstáculo em calçada. O itinerário exibe os relatos de elevador nas estações de embarque ou desembarque e possíveis obstáculos a até 25 m de um trecho a pé. **Atualizar relatos** atualiza a lista e o estado dos avisos exibidos. Calcule a rota novamente para verificar novas ocorrências ao longo do trajeto. Os relatos são anônimos e comunitários, com confirmação e resolução pela comunidade. Elevadores expiram em 48 horas e obstáculos em sete dias sem reconfirmação. Os dados ficam em `data/reports.json` fora do Git, com gravação atômica para uma instância do servidor. Use `REPORT_FILE` para indicar outro arquivo.

## Verificação e piloto SUS

Execute `npm test` para verificar vigência das tarifas, integração VEM, catálogo e ciclo de vida dos alertas com itinerários simulados. O [protocolo do piloto SUS](docs/piloto-sus.md) descreve a sessão com pessoas idosas, os cenários, os dados a registrar e a pontuação.
