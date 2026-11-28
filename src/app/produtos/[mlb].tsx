import { useLocalSearchParams } from 'expo-router';
import { ProdutoDetalhesScreen } from '@/screens/AnuncioDetalhesScreen';

export default function ProdutoDetalhesRoute() {
  const { mlb } = useLocalSearchParams<{ mlb: string }>();
  return <ProdutoDetalhesScreen mlb={mlb} />;
}
