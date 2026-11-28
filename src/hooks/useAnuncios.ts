import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { api, type AnunciosParams } from '@/lib/api';

/** Lista paginada de anúncios (GET /api/anuncios) com busca, ordenação e filtro. */
export function useAnuncios(params: Omit<AnunciosParams, 'page'>) {
  return useInfiniteQuery({
    queryKey: ['anuncios', params],
    queryFn: ({ pageParam, signal }) => api.anuncios({ ...params, page: pageParam }, signal),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.page < last.totalPages ? last.page + 1 : undefined),
    placeholderData: keepPreviousData, // evita a lista "piscar" a cada letra digitada
  });
}

export function useAnuncio(mlb: string) {
  return useQuery({
    queryKey: ['anuncios', 'detalhes', mlb],
    queryFn: async ({ signal }) => {
      let page = 1;
      while (true) {
        const res = await api.anuncios({ search: mlb, page }, signal);
        const anuncio = res.items.find((item) => item.mlb.toUpperCase() === mlb.toUpperCase());
        if (anuncio) return anuncio;
        if (page >= res.totalPages) return null;
        page += 1;
      }
    },
  });
}
