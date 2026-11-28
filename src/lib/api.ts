import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

// Aceita a URL com ou sem barra final e com ou sem "/api" no fim: as rotas já somam "/api" abaixo,
// e um "/api/api/..." cairia no middleware de token (erro "Token ausente") em vez do login.
const BASE_URL = (process.env.EXPO_PUBLIC_API_URL ?? '').trim().replace(/\/+$/, '').replace(/\/api$/i, '');
/** Mesma origem da API; usada para abrir páginas web (ex.: autorização do Mercado Livre). */
export const WEB_BASE_URL = BASE_URL;
const TOKEN_KEY = 'mh_token';

export const tokenStore = {
  async get() {
    if (Platform.OS === 'web') return globalThis.sessionStorage?.getItem(TOKEN_KEY) ?? null;
    return SecureStore.getItemAsync(TOKEN_KEY);
  },
  async set(token: string) {
    if (Platform.OS === 'web') {
      globalThis.sessionStorage.setItem(TOKEN_KEY, token);
      return;
    }
    await SecureStore.setItemAsync(TOKEN_KEY, token);
  },
  async clear() {
    if (Platform.OS === 'web') {
      globalThis.sessionStorage?.removeItem(TOKEN_KEY);
      return;
    }
    await SecureStore.deleteItemAsync(TOKEN_KEY);
  },
};

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

// O AuthContext registra aqui o que fazer quando a API responder 401 (token expirado/inválido).
let onUnauthorized: (() => void) | null = null;
export const setUnauthorizedHandler = (fn: (() => void) | null) => {
  onUnauthorized = fn;
};

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const requiresAuth = path !== '/login' && path !== '/register';
  const token = requiresAuth ? await tokenStore.get() : null;

  const res = await fetch(`${BASE_URL}/api${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });

  if (!res.ok) {
    let message = `Erro ${res.status}`;
    try {
      const body = await res.json();
      message = body.erro ?? body.error ?? body.message ?? message;
    } catch {
      /* resposta sem JSON */
    }
    // 401 em rota protegida = sessão inválida. No /login, 401 é só senha errada.
    if (res.status === 401 && token && token === await tokenStore.get()) {
      await tokenStore.clear();
      onUnauthorized?.();
    }
    throw new ApiError(res.status, message);
  }

  return res.json() as Promise<T>;
}

// ⚠️ Ajuste os tipos/nomes de campos conforme /api/docs (Swagger) ou /api/openapi.json.
export type User = {
  id: number;
  email: string;
  storeName?: string | null;
  whatsapp?: string | null;
};
export type AuthResponse = { token: string; user: User };

export type MeResponse = {
  user: User;
  mercadoLivre: { authenticated: boolean };
};

export type Medidas = {
  largura: number;
  altura: number;
  comprimento: number; // no app aparece como "profundidade"
  peso: number;
};

/** Resposta de GET /api/frete/estimar. */
export type FreteEstimado = {
  /** Peso cúbico em kg (volume ÷ 6000) */
  cubagem: number;
  /** Peso usado na tarifa: o maior entre o peso real e a cubagem, em kg */
  considerado: number;
  /** true quando a tarifa usou a cubagem (e não o peso real) */
  usaCubagem: boolean;
  /** Frete estimado em R$ */
  frete: number;
};

export type DivergenteTop = {
  mlb: string;
  titulo: string;
  freteCobrado: number;
  freteReal: number;
  /** freteReal − freteCobrado */
  delta: number;
};

export type DashboardResponse = {
  prejuizo: number;
  altoDesempenho: number;
  freteDivergente: number;
  ticketMedio: number;
  divergentesTop: DivergenteTop[];
};

export type AnuncioItem = {
  mlb: string;
  titulo: string;
  sku?: string | null;
  precoDe: number;
  precoPor: number;
  custoProduto?: number | null;
  largura?: number | null;
  altura?: number | null;
  comprimento?: number | null;
  pesoReal?: number | null;
  tipoAnuncio?: string | null;
  vendas?: number | null;
  visitas?: number | null;
  /** R$ — pode ser nulo antes da primeira sincronização */
  frete: number | null;
  /** R$ (custoML = frete + comissao) */
  comissao: number | null;
  _calc: {
    base: number;
    lucro: number | null;
    margem: number | null;
    custoML: number | null;
    impostos?: number | null;
  };
};

export type AnunciosResponse = {
  total: number;
  page: number;
  totalPages: number;
  filterLabel: string;
  items: AnuncioItem[];
};

export type AnunciosParams = {
  search?: string;
  sort?: string;
  dir?: 'asc' | 'desc';
  filter?: string;
  page?: number;
};

export type Produto = {
  sku: string;
  nome: string;
  qtd: number;
  /** nulo enquanto nenhum custo foi definido */
  custo: number | null;
  largura: number | null;
  altura: number | null;
  comprimento: number | null;
  pesoReal: number | null;
  /** nulos quando o produto ainda não tem medidas ou frete para comparar */
  freteCobrado: number | null;
  freteReal: number | null;
  /** freteReal − freteCobrado */
  delta: number | null;
  divergente: boolean;
};

export type ProdutosResponse = {
  total: number;
  page: number;
  totalPages: number;
  products: Produto[];
};

export type ConfigResponse = { zipCode: string; lastSyncAt: string | null };

export type SyncStatus = {
  running: boolean;
  phase: string;
  processed: number;
  totalIds: number;
  novos: number;
  atualizados: number;
};

export type Regras = { icms: number; ipi: number; difal: number; custoOperacional: number };

export type ClasseAnuncio = 'Bom' | 'Mediano' | 'Ruim';

export type ClassificacaoFeatures = {
  // Numéricas
  preco_venda?: number | null;
  preco_custo?: number | null;
  margem_pct?: number | null;
  margem_rs?: number | null;
  comissao_pct?: number | null;
  custo_frete?: number | null;
  frete_sobre_preco?: number | null;
  peso_kg?: number | null;
  cubagem_m3?: number | null;
  frete_gratis?: 0 | 1 | boolean | null;
  qtd_fotos?: number | null;
  tamanho_titulo?: number | null;
  qtd_concorrentes?: number | null;
  preco_relativo_mediana?: number | null;
  preco_relativo_menor?: number | null;
  reputacao_vendedor?: number | null;
  mes?: number | null;
  // Categóricas
  categoria?: string | null;
  tipo_anuncio?: string | null;
  condicao?: string | null;
};

export type ClassificacaoResponse = {
  classe: ClasseAnuncio;
  probabilidades: Record<ClasseAnuncio, number>;
  versao: string;
};

export type ModeloMlInfo = {
  versao: string;
  classes: ClasseAnuncio[];
  treinado_em: string;
  metricas: {
    f1_macro: number;
    erro_grave: number;
    ordem: ClasseAnuncio[];
    matriz_confusao: number[][];
  };
  linhas: number;
};

export function featuresFromProduto(p: Produto, extra?: Partial<ClassificacaoFeatures>): ClassificacaoFeatures {
  const custoFrete = p.freteReal ?? p.freteCobrado ?? null;
  const cubagemM3 =
    p.largura !== null && p.altura !== null && p.comprimento !== null
      ? (p.largura * p.altura * p.comprimento) / 1_000_000
      : null;

  return {
    preco_custo: p.custo,
    custo_frete: custoFrete,
    peso_kg: p.pesoReal,
    cubagem_m3: cubagemM3,
    frete_gratis: custoFrete !== null && custoFrete > 0 ? 1 : 0,
    tamanho_titulo: p.nome ? p.nome.trim().length : null,
    mes: new Date().getMonth() + 1,
    ...extra,
  };
}

export function buildFeaturesFromAnuncio(
  item: AnuncioItem,
  produto?: Partial<Produto>,
  extra?: Partial<ClassificacaoFeatures>,
): ClassificacaoFeatures {
  const precoVenda = item.precoPor || item.precoDe || 0;
  const custoFrete = item.frete ?? produto?.freteReal ?? null;
  const comissaoPct =
    item.comissao != null && precoVenda > 0
      ? Number(((item.comissao / precoVenda) * 100).toFixed(2))
      : null;

  const cubagemM3 =
    produto?.largura && produto?.altura && produto?.comprimento
      ? (produto.largura * produto.altura * produto.comprimento) / 1_000_000 // cm³ -> m³
      : null;

  return {
    preco_venda: precoVenda,
    preco_custo: produto?.custo ?? null,
    margem_pct: item._calc.margem ?? null,
    margem_rs: item._calc.lucro ?? null,
    comissao_pct: comissaoPct,
    custo_frete: custoFrete,
    frete_sobre_preco:
      custoFrete != null && precoVenda > 0 ? Number((custoFrete / precoVenda).toFixed(4)) : null,
    peso_kg: produto?.pesoReal ?? null,
    cubagem_m3: cubagemM3,
    frete_gratis: custoFrete != null && custoFrete > 0 ? 1 : 0,
    tamanho_titulo: item.titulo ? item.titulo.trim().length : null,
    mes: new Date().getMonth() + 1,
    ...extra,
  };
}

const qs = (params: Record<string, string | number>) =>
  new URLSearchParams(Object.entries(params).map(([k, v]) => [k, String(v)])).toString();

export const api = {
  login: (email: string, password: string) =>
    request<AuthResponse>('/login', { method: 'POST', body: JSON.stringify({ email, password }) }),
  register: (body: { name?: string; email: string; password: string }) =>
    request<AuthResponse>('/register', { method: 'POST', body: JSON.stringify(body) }),
  me: () => request<MeResponse>('/me'),

  dashboard: () => request<DashboardResponse>('/dashboard'),
  anuncios: (p: AnunciosParams, signal?: AbortSignal) => {
    const clean = Object.fromEntries(
      Object.entries(p).filter(([, v]) => v !== undefined && v !== ''),
    ) as Record<string, string | number>;
    return request<AnunciosResponse>(`/anuncios?${qs(clean)}`, { signal });
  },
  produtos: (page = 1, search = '', signal?: AbortSignal) =>
    request<ProdutosResponse>(`/produtos?${qs(search ? { page, search } : { page })}`, { signal }),
  setCusto: (sku: string, custo: number) =>
    request(`/produtos/${encodeURIComponent(sku)}/custo`, { method: 'POST', body: JSON.stringify({ custo }) }),
  setMedidas: (sku: string, m: Partial<Medidas>) =>
    // O backend lê o peso em `pesoReal` (e não em `peso`, que é o nome usado só no /frete/estimar).
    request<{ afetados: number }>(`/produtos/${encodeURIComponent(sku)}/medidas`, {
      method: 'POST',
      body: JSON.stringify({
        largura: m.largura,
        altura: m.altura,
        comprimento: m.comprimento,
        pesoReal: m.peso,
      }),
    }),

  // O backend exige também o preço de venda (a tarifa do Mercado Livre depende dele).
  estimarFrete: (m: Medidas, preco: number) =>
    request<FreteEstimado>(`/frete/estimar?${qs({ ...m, preco })}`),

  regras: () => request<Regras>('/regras'),
  saveRegras: (r: Regras) => request('/regras', { method: 'PUT', body: JSON.stringify(r) }),
  config: () => request<ConfigResponse>('/config'),
  // ⚠️ confirme no Swagger o nome do campo do corpo (aqui: zipCode, igual ao GET /config)
  saveCep: (zipCode: string) =>
    request('/config/cep', { method: 'PUT', body: JSON.stringify({ zipCode }) }),
  sync: () => request('/sync', { method: 'POST' }),
  syncStatus: () => request<SyncStatus>('/sync/status'),

  classificarAnuncio: (features: ClassificacaoFeatures) =>
    request<ClassificacaoResponse>('/anuncios/classificar', {
      method: 'POST',
      body: JSON.stringify(features),
    }),

  modeloInfo: () => request<ModeloMlInfo>('/ml/modelo'),
};
