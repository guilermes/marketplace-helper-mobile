# Marketplace Helper Mobile

O **Marketplace Helper Mobile** é a versão móvel do **Marketplace Helper**, desenvolvida como projeto acadêmico. O aplicativo ajuda vendedores do Mercado Livre a acompanhar preços, custos e margens, comparar o frete cobrado com o custo real e simular o frete a partir das medidas e do peso da embalagem.

O aplicativo usa a API do Marketplace Helper para autenticação, sincronização dos anúncios e cálculo de frete. A autorização da conta do Mercado Livre é feita pelo navegador a partir da tela **Configurações**.

## Funcionalidades

| Tela | O que é possível fazer |
| --- | --- |
| **Home** | Acompanhar o ticket médio, os anúncios em prejuízo ou de alto desempenho e as principais divergências de frete. |
| **Anúncios** | Buscar anúncios por título ou código MLB, aplicar filtros e consultar preço, comissão, frete, lucro e margem. |
| **Insights** | Comparar o frete cobrado com o real por SKU, editar o custo do produto e solicitar uma classificação quando o modelo estiver disponível na API. |
| **Simular frete** | Medir a embalagem em duas fotos, obter o peso registrado por uma balança integrada e consultar a estimativa de frete. As medidas podem ser salvas no produto. |
| **Configurações** | Conectar a conta do Mercado Livre, sincronizar anúncios e ajustar o CEP e as regras usadas nos cálculos. |

## Como executar

### Pré-requisitos

- Node.js 24 LTS e npm.
- Acesso a uma instância da API do Marketplace Helper.
- Para rodar no Android ou iOS, um dispositivo ou emulador com um [build de desenvolvimento do app](https://docs.expo.dev/develop/development-builds/introduction/).

### Instalação e configuração

```bash
git clone https://github.com/guilermes/mh-mobile.git
cd mh-mobile
npm ci
cp .env.example .env
```

No arquivo `.env`, informe a URL base do Marketplace Helper. Substitua o domínio de exemplo pelo endereço da sua instância.

```dotenv
EXPO_PUBLIC_API_URL=https://api.exemplo.com
```

O endereço precisa estar acessível a partir do dispositivo. Se o backend estiver rodando no computador, use um endereço de rede que o celular consiga acessar. Variáveis com o prefixo `EXPO_PUBLIC_` ficam disponíveis no aplicativo e devem conter apenas valores públicos. [Documentação de variáveis de ambiente do Expo](https://docs.expo.dev/guides/environment-variables/).

### Execução

Use o servidor do Expo para abrir o projeto em um build de desenvolvimento no celular ou emulador.

```bash
npx expo start --dev-client
```

O comando abaixo abre a versão web durante o desenvolvimento.

```bash
npm run web
```

## Simulação de frete

1. Imprima o [marcador ArUco ID 0](assets/aruco-marker-id0-50mm.svg) em tamanho real. O quadrado preto externo deve medir **50 × 50 mm**.
2. Em **Simular frete**, toque em **Medir caixa (2 fotos)**. Fotografe ou selecione uma vista superior e uma lateral, com o marcador sobre a face fotografada. Marque os quatro cantos da face em cada imagem.
3. Informe o mesmo SKU no app e na balança integrada. Toque em **Conectar à balança** antes de pesar.
4. Informe o preço de venda para consultar a estimativa. Se quiser registrar as dimensões e o peso no produto, toque em **Salvar medidas no SKU**.

A medição é feita no próprio app e depende da escala da impressão, do posicionamento do marcador e da marcação dos cantos. A balança envia o peso à API, e o app identifica uma nova pesagem quando o valor registrado para o SKU muda. Uma leitura com o mesmo peso da anterior não é detectada.

Consulte o [guia de impressão e posicionamento](docs/measurement-marker.md) e a [documentação técnica da medição](docs/measurement-implementation.md).

## Tecnologias e estrutura

O app usa **Expo SDK 58**, **React Native** e **TypeScript**. O **Expo Router** organiza a navegação, o **TanStack Query** gerencia as consultas e o **js-aruco2** identifica o marcador nas fotos. [Referência do Expo SDK 58](https://docs.expo.dev/versions/v58.0.0/).

| Caminho | Responsabilidade |
| --- | --- |
| [`src/app/`](src/app/) | Rotas de autenticação e navegação por abas. |
| [`src/screens/`](src/screens/) e [`src/components/`](src/components/) | Telas, formulários e fluxo de medição. |
| [`src/hooks/`](src/hooks/) e [`src/lib/`](src/lib/) | Consultas, mutações e comunicação com a API. |
| [`src/services/`](src/services/) | Medição por fotos, leitura do peso e simulação de frete. |

## Verificação

```bash
npm run lint
npx tsc --noEmit
```

Para gerar novamente o SVG do marcador, execute `npm run generate:aruco-marker`.

## Licença

Consulte o arquivo [LICENSE](LICENSE) para o texto da licença MIT e o aviso de copyright.
