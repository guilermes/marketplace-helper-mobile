import { useMutation } from '@tanstack/react-query';
import { api, ApiError, type ClassificacaoFeatures } from '@/lib/api';

export function useClassificarAnuncio() {
  return useMutation({
    mutationFn: async (features: ClassificacaoFeatures) => {
      try {
        return await api.classificarAnuncio(features);
      } catch (error) {
        if (error instanceof ApiError && error.status === 503) {
          throw new Error('Modelo de IA ainda não disponível no servidor.');
        }
        throw error;
      }
    },
  });
}
