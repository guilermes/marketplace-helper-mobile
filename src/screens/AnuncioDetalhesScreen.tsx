import { Link, useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, Text } from 'react-native';
import { DetailPage, DetailSection } from '@/components/DetailPage';
import { useTheme } from '@/context/ThemeContext';
import { useAnuncio } from '@/hooks/useAnuncios';
import type { AnuncioItem } from '@/lib/api';
import { brl } from '@/utils/format';
import { SimularFreteScreen } from './SimularFreteScreen';

const numberFormat = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 3 });

function numero(value?: number | null, unit = '') {
  return value == null || !Number.isFinite(value) ? '—' : `${numberFormat.format(value)}${unit}`;
}

function tipoAnuncio(tipo?: string | null) {
  switch (tipo?.toUpperCase()) {
    case 'PREMIUM': return 'Premium';
    case 'CLASSICO': return 'Clássico';
    case 'GRATIS': return 'Grátis';
    case 'NAO IDENTIFICADO': return 'Não identificado';
    default: return tipo || '—';
  }
}

function AnuncioData({ mlb, title, children }: {
  mlb: string;
  title: string;
  children: (anuncio: AnuncioItem) => ReactNode;
}) {
  const { colors, components, typography } = useTheme();
  const { data, isPending, isError, error, refetch } = useAnuncio(mlb);

  if (data) return children(data);

  return (
    <DetailPage title={title} subtitle={mlb}>
      {isPending ? <ActivityIndicator color={colors.primary} /> : isError ? (
        <>
          <Text style={[typography.small, { color: colors.danger }]}>{error.message}</Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => { void refetch(); }}
            style={components.buttonOutline}
          >
            <Text style={components.buttonOutlineText}>Tentar novamente</Text>
          </Pressable>
        </>
      ) : <Text style={typography.small}>Anúncio não encontrado.</Text>}
    </DetailPage>
  );
}

export function AnuncioDetalhesScreen({ mlb }: { mlb: string }) {
  return (
    <AnuncioData mlb={mlb} title="Detalhes do anúncio">
      {(anuncio) => (
        <DetailPage title="Detalhes do anúncio" subtitle={`${anuncio.titulo} · ${anuncio.mlb}`}>
          <DetailSection title="Mercado Livre" fields={[
            { label: 'Preço', value: brl(anuncio.precoPor > 0 ? anuncio.precoPor : anuncio.precoDe) },
            { label: 'Tipo de anúncio', value: tipoAnuncio(anuncio.tipoAnuncio) },
            { label: 'Frete cobrado', value: brl(anuncio.frete) },
            { label: 'Vendas', value: numero(anuncio.vendas) },
            { label: 'Visualizações', value: numero(anuncio.visitas) },
          ]} />
        </DetailPage>
      )}
    </AnuncioData>
  );
}

export function ProdutoDetalhesScreen({ mlb }: { mlb: string }) {
  const { components, typography } = useTheme();

  return (
    <AnuncioData mlb={mlb} title="Detalhes do produto">
      {(anuncio) => (
        <DetailPage title="Detalhes do produto" subtitle={anuncio.titulo}>
          <DetailSection title="Preços e custos" fields={[
            { label: 'SKU', value: anuncio.sku?.trim() || '—' },
            { label: 'Preço de', value: brl(anuncio.precoDe) },
            { label: 'Preço por', value: brl(anuncio.precoPor > 0 ? anuncio.precoPor : null) },
            { label: 'Custo do produto', value: brl(anuncio.custoProduto) },
            { label: 'Impostos', value: brl(anuncio._calc.impostos) },
          ]} />
          <DetailSection title="Peso e medidas" fields={[
            { label: 'Altura', value: numero(anuncio.altura, ' cm') },
            { label: 'Largura', value: numero(anuncio.largura, ' cm') },
            { label: 'Comprimento', value: numero(anuncio.comprimento, ' cm') },
            { label: 'Peso', value: numero(anuncio.pesoReal, ' kg') },
          ]} />
          {anuncio.sku?.trim() ? (
            <Link href={{ pathname: '/produtos/[mlb]/medidas', params: { mlb } }} asChild>
              <Pressable style={components.buttonPrimary}>
                <Text style={components.buttonPrimaryText}>Atualizar peso e medidas</Text>
              </Pressable>
            </Link>
          ) : <Text style={typography.small}>Cadastre um SKU no anúncio para atualizar peso e medidas.</Text>}
        </DetailPage>
      )}
    </AnuncioData>
  );
}

export function AtualizarMedidasScreen({ mlb }: { mlb: string }) {
  const router = useRouter();
  const { typography } = useTheme();
  const voltar = () => router.dismissTo({ pathname: '/produtos/[mlb]', params: { mlb } });

  return (
    <AnuncioData mlb={mlb} title="Atualizar peso e medidas">
      {(anuncio) => {
        const sku = anuncio.sku?.trim();
        if (!sku) {
          return (
            <DetailPage title="Atualizar peso e medidas" subtitle={anuncio.titulo}>
              <Text style={typography.small}>Este produto está sem SKU.</Text>
            </DetailPage>
          );
        }

        return (
          <SimularFreteScreen
            key={anuncio.mlb}
            produto={{
              sku,
              medidas: {
                altura: anuncio.altura ?? undefined,
                largura: anuncio.largura ?? undefined,
                comprimento: anuncio.comprimento ?? undefined,
                peso: anuncio.pesoReal ?? undefined,
              },
              voltar,
            }}
          />
        );
      }}
    </AnuncioData>
  );
}
