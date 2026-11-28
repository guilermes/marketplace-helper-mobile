import { useLocalSearchParams } from 'expo-router';
import { AtualizarMedidasScreen } from '@/screens/AnuncioDetalhesScreen';

export default function AtualizarMedidasRoute() {
  const { mlb } = useLocalSearchParams<{ mlb: string }>();
  return <AtualizarMedidasScreen mlb={mlb} />;
}
