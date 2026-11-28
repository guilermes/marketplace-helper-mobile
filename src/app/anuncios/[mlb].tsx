import { useLocalSearchParams } from 'expo-router';
import { AnuncioDetalhesScreen } from '@/screens/AnuncioDetalhesScreen';

export default function AnuncioDetalhesRoute() {
  const { mlb } = useLocalSearchParams<{ mlb: string }>();
  return <AnuncioDetalhesScreen mlb={mlb} />;
}
